import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_LENS_PACKAGES,
  DEFAULT_LENS_RATE_SHEET,
  rateLensPair,
} from "../src/core";
import {
  exportRateSheetToCsv,
  parseAndValidateRateSheetCsv,
} from "../src/lib/csv/rate-sheet-csv";
import {
  hasRequiredRole,
  hashPassword,
  verifyPassword,
} from "../src/lib/server/auth";
import { isPrivateAddress } from "../src/lib/server/domain-verification";
import { checkRateLimit } from "../src/lib/server/rate-limit";
import {
  generateDomainVerificationToken,
  generatePublicWidgetKey,
  generateSecureToken,
  normalizeAllowedDomain,
  sha256Hex,
  timingSafeEqualStr,
} from "../src/lib/server/security";
import { buildFrameAncestorsCsp } from "../src/lib/server/widget-service";
import {
  brandingSchema,
  lensPackageCreateSchema,
  registerSchema,
  settingsSchema,
} from "../src/lib/server/validation";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
}

async function run() {
  // 1. Password hashing (never plaintext)
  await check("bcryptjs hashes passwords securely and verifies accurately", async () => {
    const plain = "StrongOptics!2026";
    const hash = await hashPassword(plain);
    assert.notEqual(hash, plain);
    assert.match(hash, /^\$2[aby]\$/);
    assert.equal(await verifyPassword(plain, hash), true);
    assert.equal(await verifyPassword("WrongPassword", hash), false);
  });

  // 2. Cryptographic token generation & SHA-256 session hashing
  await check("Session tokens, public widget keys, and verification tokens are unique & strong", () => {
    const t1 = generateSecureToken();
    const t2 = generateSecureToken();
    assert.notEqual(t1, t2);
    assert.equal(sha256Hex(t1).length, 64);
    assert.notEqual(sha256Hex(t1), t1);
    assert.equal(timingSafeEqualStr(sha256Hex(t1), sha256Hex(t1)), true);
    assert.equal(timingSafeEqualStr(sha256Hex(t1), sha256Hex(t2)), false);

    const k1 = generatePublicWidgetKey();
    const k2 = generatePublicWidgetKey();
    assert.match(k1, /^los_pub_[0-9a-f]{24}$/);
    assert.notEqual(k1, k2);
    assert.equal(generateDomainVerificationToken().length, 36);
  });

  await check("Domain checks refuse private and loopback addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) {
      assert.equal(isPrivateAddress(ip), false, ip);
    }
  });

  // 3. RBAC role hierarchy
  await check("Role permissions enforce OWNER > ADMIN > MEMBER hierarchy", () => {
    assert.equal(hasRequiredRole("OWNER", "OWNER"), true);
    assert.equal(hasRequiredRole("OWNER", "ADMIN"), true);
    assert.equal(hasRequiredRole("OWNER", "MEMBER"), true);
    assert.equal(hasRequiredRole("ADMIN", "OWNER"), false);
    assert.equal(hasRequiredRole("ADMIN", "ADMIN"), true);
    assert.equal(hasRequiredRole("ADMIN", "MEMBER"), true);
    assert.equal(hasRequiredRole("MEMBER", "ADMIN"), false);
    assert.equal(hasRequiredRole("MEMBER", "MEMBER"), true);
  });

  // 4. Domain normalization & security rejections
  await check("Domain normalization accepts valid hosts and rejects wildcards/IPs/creds", () => {
    assert.deepEqual(normalizeAllowedDomain("https://Shop.Example.com/eyeglasses"), {
      hostname: "shop.example.com",
      scheme: "https",
      origin: "https://shop.example.com",
    });
    assert.deepEqual(normalizeAllowedDomain("optician.co.uk"), {
      hostname: "optician.co.uk",
      scheme: "https",
      origin: "https://optician.co.uk",
    });
    assert.equal(normalizeAllowedDomain("https://*.example.com"), null);
    assert.equal(normalizeAllowedDomain("http://192.168.1.10"), null);
    assert.equal(normalizeAllowedDomain("javascript:alert(1)"), null);
    assert.equal(normalizeAllowedDomain("https://user:pass@example.com"), null);
    assert.equal(normalizeAllowedDomain("not a domain"), null);
    assert.equal(normalizeAllowedDomain("https://localhost:3000")?.origin, "https://localhost:3000");
  });

  // 5. Dynamic CSP frame-ancestors builder
  await check("CSP frame-ancestors allows self + verified origins only and strips invalid strings", () => {
    assert.equal(buildFrameAncestorsCsp([]), "frame-ancestors 'self';");
    assert.equal(
      buildFrameAncestorsCsp([
        "https://shop.example.com",
        "https://evil.com; script-src 'unsafe-inline'",
        "*",
        "https://shop.example.com",
      ]),
      "frame-ancestors 'self' https://shop.example.com;",
    );
  });

  // 6. Full exact round-trip CSV export -> import of the preserved PKR lab rate sheet
  await check("CSV export and re-import round-trips the EXACT original PKR lab rate sheet 100%", () => {
    const csv = exportRateSheetToCsv(DEFAULT_LENS_RATE_SHEET);
    assert.ok(csv.startsWith("package_slug,vision,polarity,sph_min,sph_max,cyl_min,cyl_max,price\n"));

    const parsed = parseAndValidateRateSheetCsv(csv, {
      version: "roundtrip-check",
      allowedPackageSlugs: DEFAULT_LENS_PACKAGES.map((p) => p.id),
      baseProgressiveRules: DEFAULT_LENS_RATE_SHEET.progressiveRules,
    });

    assert.equal(parsed.ok, true, JSON.stringify(parsed.errors));
    assert.ok(parsed.rateSheet);
    assert.deepEqual(parsed.rateSheet.tables, DEFAULT_LENS_RATE_SHEET.tables);

    // Spot-check pricing engine output on imported rate sheet vs original
    const samples = [
      ["progressive-freeform", "single_vision", { sph: -2.0, cyl: -0.5 }],
      ["sv-156-bluecut", "single_vision", { sph: 2.5, cyl: -2.5 }],
      ["sv-156-photogrey-bluecut", "progressive", { sph: -9.0, cyl: -1.0 }],
      ["sv-167-shmc", "single_vision", { sph: 0, cyl: 0 }],
    ] as const;
    for (const [pkg, vis, eye] of samples) {
      assert.deepEqual(
        rateLensPair(parsed.rateSheet, pkg, vis, eye, eye),
        rateLensPair(DEFAULT_LENS_RATE_SHEET, pkg, vis, eye, eye),
      );
    }
  });

  // 7. CSV rejects invalid inputs with zero partial sheet output
  await check("CSV validator rejects missing columns, negative prices, duplicates, and bad slugs", () => {
    const badHeaders = parseAndValidateRateSheetCsv("a,b,c\n1,2,3", { version: "v1" });
    assert.equal(badHeaders.ok, false);
    assert.equal(badHeaders.rateSheet, null);

    const badRows = [
      "package_slug,vision,polarity,sph_min,sph_max,cyl_min,cyl_max,price",
      "unknown-pkg,single_vision,minus,0,0,0,0,500",
      "sv-156-bluecut,single_vision,minus,0,0,0,0,-100",
      "sv-156-bluecut,bifocal,minus,0,0,0,0,500",
      "sv-156-bluecut,single_vision,minus,4,2,0,0,500",
      "sv-156-bluecut,single_vision,minus,0,0,0,0,1000",
      "sv-156-bluecut,single_vision,minus,0,0,0,0,1200",
    ].join("\n");
    const res = parseAndValidateRateSheetCsv(badRows, {
      version: "v1",
      allowedPackageSlugs: ["sv-156-bluecut"],
    });
    assert.equal(res.ok, false);
    assert.equal(res.rateSheet, null);
    assert.ok(res.errors.length >= 5);
  });

  // 8. Rate limiting
  await check("Rate limiter enforces window cap cleanly", () => {
    const key = `test-bucket-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, false);
  });

  // 9. Zod schema validation
  await check("Zod validation rejects weak passwords, invalid hex colors, and bad currencies", () => {
    assert.equal(registerSchema.safeParse({ name: "A", email: "bad", password: "123", storeName: "S", currency: "PK" }).success, false);
    assert.equal(brandingSchema.safeParse({ businessName: "Ok", headline: "Ok", accentColor: "red", accentHoverColor: "#111111", supportNote: "Note" }).success, false);
    assert.equal(settingsSchema.safeParse({ currency: "usd", locale: "en-US", roundWholePrices: false, deliveryFee: -5, deliveryLabel: "ship", defaultPackageSlug: "a" }).success, false);
    assert.equal(lensPackageCreateSchema.safeParse({ slug: "BAD SLUG!", code: "B1", name: "Test", indexLabel: "1.56", indexNumber: 1.56, badge: "b", description: "desc", idealRange: "r", coating: "c", quoteCoatingLabel: "c", features: ["f"] }).success, false);
  });

  // 10. Prisma migration SQL integrity check
  await check("Generated PostgreSQL migration SQL contains all required SaaS tables", () => {
    const sql = readFileSync(resolve("prisma/migrations/20261219000000_init/migration.sql"), "utf8");
    for (const table of [
      "User",
      "Session",
      "optical_stores",
      "TenantMembership",
      "TenantBranding",
      "TenantSettings",
      "LensPackage",
      "LensRateSheet",
      "Widget",
      "AllowedDomain",
      "DomainVerification",
    ]) {
      assert.ok(sql.includes(`CREATE TABLE "${table}"`), `Missing CREATE TABLE for ${table}`);
    }
  });

  // 11. Client bundle secret & MyEyes cleanliness audit
  await check("No private server imports leak into public widget loader", () => {
    const loader = readFileSync(resolve("public/widget.js"), "utf8");
    assert.doesNotMatch(loader, /DATABASE_URL|prisma|passwordHash|bcrypt|SESSION_COOKIE/i);
  });

  console.log(`PASS: ${passed} Phase 2 security, RBAC, CSV round-trip, CSP, and schema checks passed.`);
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
