import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import {
  generateDomainVerificationToken,
  jsonError,
  normalizeAllowedDomain,
  readBoundedText,
  verifyCsrfOrigin,
} from "@/lib/server/security";
import { domainCreateSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const domains = await prisma.allowedDomain.findMany({
    where: { tenantId: access.tenantId },
    include: {
      verifications: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ domains, role: access.role });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 4_096);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = domainCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid domain.");
  }

  const normalized = normalizeAllowedDomain(parsed.data.domain);
  if (!normalized) {
    return jsonError(
      400,
      "Invalid domain. Enter a valid hostname without wildcards (e.g. https://shop.example.com).",
    );
  }

  const existing = await prisma.allowedDomain.findUnique({
    where: {
      tenantId_hostname: { tenantId: access.tenantId, hostname: normalized.hostname },
    },
    select: { id: true },
  });
  if (existing) {
    return jsonError(409, `${normalized.hostname} is already registered for this store.`);
  }

  const token = generateDomainVerificationToken();
  const expectedRecord = `lensos-verify=${token}`;

  const created = await prisma.allowedDomain.create({
    data: {
      tenantId: access.tenantId,
      hostname: normalized.hostname,
      scheme: normalized.scheme,
      status: "PENDING",
      isDemoAllowed: false,
      verifications: {
        create: {
          method: parsed.data.method,
          token,
          expectedRecord,
          status: "PENDING",
        },
      },
    },
    include: { verifications: { orderBy: { createdAt: "desc" }, take: 1 } },
  });

  return NextResponse.json({ domain: created }, { status: 201 });
}
