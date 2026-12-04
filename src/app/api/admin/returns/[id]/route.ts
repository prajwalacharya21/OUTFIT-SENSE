import { NextResponse } from 'next/server';
import { returnActionSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { processReturnRequestAction } from '@/server/services/returns';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('returns:manage');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const input = returnActionSchema.parse(await request.json());
    const updated = await processReturnRequestAction({
      returnRequestId: id,
      nextStatus: input.status,
      staffNotes: input.staffNotes,
      restockReturnedItems: input.restockReturnedItems,
      dispatchExchangeVariant: input.dispatchExchangeVariant,
      actor: auth.user,
    });

    return NextResponse.json({ returnRequest: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
