import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { checkDomainOwnership } from "@/lib/server/domain-verification";
import { jsonError, verifyCsrfOrigin } from "@/lib/server/security";
import { checkSharedRateLimit } from "@/lib/server/shared-rate-limit";

/** Triggers a real DNS TXT or well-known file ownership verification check. */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; domainId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId, domainId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const rl = await checkSharedRateLimit(`domain-verify:${access.tenantId}`, 15, 60_000);
  if (!rl.allowed) return jsonError(429, "Too many verification checks. Wait a minute and retry.");

  const domain = await prisma.allowedDomain.findFirst({
    where: { id: domainId, tenantId: access.tenantId },
    include: { verifications: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!domain) return jsonError(404, "Domain not found.");

  const verification = domain.verifications[0];
  if (!verification) return jsonError(400, "No verification challenge exists for this domain.");

  if (domain.status === "VERIFIED") {
    return NextResponse.json({ verified: true, domain });
  }

  const check = await checkDomainOwnership(domain, verification);
  const now = new Date();

  if (check.verified) {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.domainVerification.update({
        where: { id: verification.id },
        data: { status: "VERIFIED", lastCheckedAt: now, lastError: null, verifiedAt: now },
      });
      return tx.allowedDomain.update({
        where: { id: domain.id },
        data: { status: "VERIFIED", verifiedAt: now },
        include: { verifications: { orderBy: { createdAt: "desc" }, take: 1 } },
      });
    });
    return NextResponse.json({ verified: true, domain: updated });
  }

  await prisma.domainVerification.update({
    where: { id: verification.id },
    data: { status: "FAILED", lastCheckedAt: now, lastError: check.error ?? "Verification failed." },
  });

  return NextResponse.json(
    { verified: false, error: check.error ?? "Verification failed." },
    { status: 400 },
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; domainId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId, domainId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const existing = await prisma.allowedDomain.findFirst({
    where: { id: domainId, tenantId: access.tenantId },
    select: { id: true },
  });
  if (!existing) return jsonError(404, "Domain not found.");

  await prisma.allowedDomain.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
