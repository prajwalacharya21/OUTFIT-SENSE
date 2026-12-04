import type { AccountRole, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/server/repositories/db';

export interface AuditLogInput {
  actorUserId: string | null;
  actorRole: AccountRole | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAuditLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? getDb();
  await client.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      metadataJson: input.metadata,
    },
  });
}
