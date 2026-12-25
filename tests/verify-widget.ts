import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_LENS_RATE_SHEET,
  isValidWidgetKeyFormat,
  listDemoWidgetKeys,
  resolveWidgetEntry,
  validateHostOrigin,
} from "../src/core";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
}

// 1. Key format & prototype-pollution safety
check("Widget key validation rejects missing, malformed, and prototype keys", () => {
  assert.equal(isValidWidgetKeyFormat("demo_public_key"), true);
  assert.equal(isValidWidgetKeyFormat("demo_usd_key"), true);
  assert.equal(isValidWidgetKeyFormat(""), false);
  assert.equal(isValidWidgetKeyFormat("ab"), false);
  assert.equal(isValidWidgetKeyFormat("bad!"), false);
  assert.equal(isValidWidgetKeyFormat("../admin"), false);
  assert.equal(resolveWidgetEntry(null), null);
  assert.equal(resolveWidgetEntry("unknown_tenant_key"), null);
  assert.equal(resolveWidgetEntry("__proto__"), null);
  assert.equal(resolveWidgetEntry("constructor"), null);
  assert.equal(resolveWidgetEntry("toString"), null);
});

// 2. Public demo tenants resolve properly & PKR rate sheet is untouched
check("Demo registry resolves PKR and sample USD tenants independently", () => {
  assert.deepEqual(listDemoWidgetKeys(), ["demo_public_key", "demo_usd_key"]);

  const pkrEntry = resolveWidgetEntry("demo_public_key");
  assert.ok(pkrEntry);
  assert.equal(pkrEntry.isDemo, true);
  assert.equal(pkrEntry.tenant.currency, "PKR");
  assert.deepEqual(pkrEntry.tenant.rateSheet, DEFAULT_LENS_RATE_SHEET);

  const usdEntry = resolveWidgetEntry("demo_usd_key");
  assert.ok(usdEntry);
  assert.equal(usdEntry.isDemo, true);
  assert.equal(usdEntry.tenant.currency, "USD");
  assert.notEqual(usdEntry.tenant.id, pkrEntry.tenant.id);
});

// 3. Strict origin validation (no wildcard, no non-http(s) schemes)
check("validateHostOrigin permits only allowlisted http/https origins", () => {
  const allowed = ["http://localhost:3000", "http://127.0.0.1:3000"];
  assert.equal(validateHostOrigin("http://localhost:3000", allowed), "http://localhost:3000");
  assert.equal(validateHostOrigin("http://localhost:3000/some/path", allowed), "http://localhost:3000");
  assert.equal(validateHostOrigin("http://127.0.0.1:3000", allowed), "http://127.0.0.1:3000");
  assert.equal(validateHostOrigin("https://evil.example", allowed), null);
  assert.equal(validateHostOrigin("javascript:alert(1)", allowed), null);
  assert.equal(validateHostOrigin("*", allowed), null);
  assert.equal(validateHostOrigin("not-a-url", allowed), null);
  assert.equal(validateHostOrigin(null, allowed), null);
});

// 4. Static security audit of public/widget.js
check("widget.js enforces origin check, source check, instanceId matching, and height clamp", () => {
  const script = readFileSync(resolve("public/widget.js"), "utf8");
  assert.match(script, /event\.origin\s*!==\s*instance\.origin/);
  assert.match(script, /event\.source\s*!==\s*instance\.iframe\.contentWindow/);
  assert.match(script, /data\.instanceId/);
  assert.match(script, /KEY_PATTERN/);
  assert.match(script, /sandbox/);
  assert.match(script, /clampHeight/);
  assert.doesNotMatch(script, /myeyes|MY EYES|shopify/i);
});

console.log(`PASS: ${passed} widget registry, origin validation, and loader security checks passed.`);
