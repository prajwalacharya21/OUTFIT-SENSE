import { NextResponse } from 'next/server';
import { taxConfigSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET() {
  const auth = await requireStaffApi('invoices:read');
  if (!auth.ok) return auth.response;

  const config = await getDb().taxConfiguration.findUnique({
    where: { id: 'default' },
  });

  return NextResponse.json({
    taxConfig: config ?? {
      id: 'default',
      gstEnabled: false,
      legalBusinessName: null,
      gstin: null,
      stateCode: null,
      defaultHsn: null,
      notes: 'GST invoicing disabled until verified GSTIN and tax configuration are confirmed.',
    },
  });
}

export async function PUT(request: Request) {
  const auth = await requireStaffApi('settings:manage');
  if (!auth.ok) return auth.response;

  try {
    const input = taxConfigSchema.parse(await request.json());
    const saved = await getDb().taxConfiguration.upsert({
      where: { id: 'default' },
      update: {
        gstEnabled: input.gstEnabled,
        legalBusinessName: input.legalBusinessName || null,
        gstin: input.gstin || null,
        stateCode: input.stateCode || null,
        defaultHsn: input.defaultHsn || null,
        notes: input.notes || null,
        updatedByUserId: auth.user.id,
      },
      create: {
        id: 'default',
        gstEnabled: input.gstEnabled,
        legalBusinessName: input.legalBusinessName || null,
        gstin: input.gstin || null,
        stateCode: input.stateCode || null,
        defaultHsn: input.defaultHsn || null,
        notes: input.notes || null,
        updatedByUserId: auth.user.id,
      },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'TAX_CONFIG_UPDATED',
      targetType: 'TaxConfiguration',
      targetId: 'default',
      metadata: {
        gstEnabled: saved.gstEnabled,
        stateCode: saved.stateCode,
        hasGstin: Boolean(saved.gstin),
      },
    });

    return NextResponse.json({ taxConfig: saved });
  } catch (error) {
    return handleApiError(error);
  }
}
