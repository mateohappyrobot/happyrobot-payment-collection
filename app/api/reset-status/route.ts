import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST() {
  try {
    const invoices = await db.getAllInvoices();
    const now = new Date().toISOString();

    for (const invoice of invoices) {
      await db.upsertInvoice({
        ...invoice,
        call_status: 'Pendiente',
        payment_status: 'Pendiente',
        current_status: 'Factura registrada',
        call_transcript: undefined,
        payment_link: undefined,
        status_history: [{
          status: 'Factura registrada',
          timestamp: now,
          details: `${invoice.invoice_number} — ${invoice.amount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}`,
        }],
      });
    }

    return NextResponse.json({ success: true, count: invoices.length });
  } catch (error) {
    console.error('[API] Error resetting status:', error);
    return NextResponse.json({ error: 'Failed to reset' }, { status: 500 });
  }
}
