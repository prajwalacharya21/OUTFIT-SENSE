import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = getServerEnv();
  let databaseStatus: 'connected' | 'unreachable' = 'unreachable';

  try {
    await getDb().$queryRaw`SELECT 1`;
    databaseStatus = 'connected';
  } catch {
    databaseStatus = 'unreachable';
  }

  return NextResponse.json(
    {
      status: databaseStatus === 'connected' ? 'ok' : 'degraded',
      service: 'outfit-sense',
      phase: 'phase-1-setup',
      environment: env.NODE_ENV,
      database: databaseStatus,
      features: {
        gstInvoicingEnabled: env.GST_INVOICING_ENABLED,
        paymentGatewayMode: env.PAYMENT_GATEWAY_MODE,
      },
      timestamp: new Date().toISOString(),
    },
    { status: databaseStatus === 'connected' ? 200 : 503 },
  );
}
