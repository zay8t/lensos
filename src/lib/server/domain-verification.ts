import dns from "node:dns/promises";
import { BlockList, isIPv4 } from "node:net";
import type { AllowedDomain, DomainVerification } from "@prisma/client";

export interface DomainVerificationCheckResult {
  verified: boolean;
  error?: string;
}

const PRIVATE_ADDRESSES = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3],
] as const) {
  PRIVATE_ADDRESSES.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) {
  PRIVATE_ADDRESSES.addSubnet(net, prefix, "ipv6");
}

/** True for loopback, private, link-local and other addresses a public website cannot have. */
export function isPrivateAddress(address: string): boolean {
  return PRIVATE_ADDRESSES.check(address, isIPv4(address) ? "ipv4" : "ipv6");
}

/**
 * Verifies domain ownership via either DNS TXT record or `/.well-known/lensos-verification.txt`.
 * Rejects private/loopback targets for HTTP fetch checks to mitigate SSRF.
 */
export async function checkDomainOwnership(
  domain: Pick<AllowedDomain, "hostname" | "scheme">,
  verification: Pick<DomainVerification, "method" | "token" | "expectedRecord">,
): Promise<DomainVerificationCheckResult> {
  const bareHost = domain.hostname.split(":")[0]!;

  if (
    bareHost === "localhost" ||
    bareHost === "127.0.0.1" ||
    bareHost === "[::1]"
  ) {
    return {
      verified: false,
      error:
        "Localhost loopback hosts cannot be verified via public DNS or well-known file lookup.",
    };
  }

  if (verification.method === "DNS_TXT") {
    try {
      // A domain without any TXT record throws ENODATA; the subdomain may still have ours.
      const records = await dns.resolveTxt(bareHost).catch(() => []);
      const flattened = records.map((chunks) => chunks.join("").trim());
      if (flattened.some((txt) => txt === verification.expectedRecord)) {
        return { verified: true };
      }

      // Also check `_lensos-verify.<domain>` subdomain convention.
      const subRecords = await dns.resolveTxt(`_lensos-verify.${bareHost}`).catch(() => []);
      const subFlat = subRecords.map((chunks) => chunks.join("").trim());
      if (subFlat.some((txt) => txt === verification.expectedRecord)) {
        return { verified: true };
      }

      return {
        verified: false,
        error: `TXT record "${verification.expectedRecord}" was not found on ${bareHost} or _lensos-verify.${bareHost}. DNS changes may take a few minutes to propagate.`,
      };
    } catch {
      return {
        verified: false,
        error: `Could not query DNS TXT records for ${bareHost}. Confirm the domain resolves publicly and try again.`,
      };
    }
  }

  // WELL_KNOWN_FILE check over HTTPS/HTTP with strict 5s timeout & no redirects to private hosts.
  const addresses = await dns.lookup(bareHost, { all: true }).catch(() => []);
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    return { verified: false, error: `${bareHost} does not point to a public website.` };
  }

  const url = `${domain.scheme}://${domain.hostname}/.well-known/lensos-verification.txt`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: { "User-Agent": "LensOS-DomainVerifier/1.0" },
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return {
        verified: false,
        error: `Expected HTTP 200 from ${url}, received HTTP ${res.status}.`,
      };
    }

    const body = (await res.text()).slice(0, 1024).trim();
    if (body === verification.expectedRecord || body === verification.token) {
      return { verified: true };
    }

    return {
      verified: false,
      error: `Verification file was reachable, but its contents did not match "${verification.expectedRecord}".`,
    };
  } catch {
    return {
      verified: false,
      error: `Could not fetch ${url}. Make sure the file is publicly accessible without authentication.`,
    };
  }
}
