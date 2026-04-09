import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { invoice_id } = await request.json();

    if (!invoice_id) {
      return NextResponse.json({ error: 'Missing invoice_id' }, { status: 400 });
    }

    const invoice = await db.getInvoice(invoice_id);
    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    const history = invoice.status_history || [];
    await db.upsertInvoice({
      ...invoice,
      payment_status: 'Vencida',
      current_status: 'Factura vencida — pendiente de gestión',
      status_history: [...history, {
        status: 'Factura vencida',
        timestamp: new Date().toISOString(),
        details: 'Plazo de pago superado. Se recomienda iniciar gestión de cobro.',
      }],
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API] Error marking overdue:', error);
    return NextResponse.json({ error: 'Failed to mark overdue' }, { status: 500 });
  }
}
