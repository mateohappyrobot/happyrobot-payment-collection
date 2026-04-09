import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { Invoice } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customer_name, customer_phone, invoice_number, amount, concept, creditor, due_date } = body;

    if (!customer_name || !customer_phone || !invoice_number || !amount || !concept || !creditor || !due_date) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const id = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const now = new Date().toISOString();

    const invoice: Invoice = {
      id,
      customer_name,
      customer_phone,
      invoice_number,
      amount: parseFloat(amount),
      concept,
      creditor,
      due_date,
      call_status: 'Pendiente',
      payment_status: 'Pendiente',
      current_status: 'Factura registrada',
      status_history: [{
        status: 'Factura registrada',
        timestamp: now,
        details: `${invoice_number} — ${parseFloat(amount).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}`,
      }],
      created_at: now,
      updated_at: now,
    };

    await db.upsertInvoice(invoice);

    return NextResponse.json({ success: true, invoice });
  } catch (error) {
    console.error('[API] Error adding invoice:', error);
    return NextResponse.json(
      { error: 'Failed to add invoice' },
      { status: 500 }
    );
  }
}
