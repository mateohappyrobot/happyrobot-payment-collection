import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { StatusUpdate } from '@/lib/types';

function addStatusUpdate(existing: StatusUpdate[] | undefined, status: string, details?: string): StatusUpdate[] {
  const history = existing || [];
  return [...history, { status, timestamp: new Date().toISOString(), details }];
}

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

    const webhookUrl = process.env.HAPPYROBOT_WORKFLOW_WEBHOOK_URL;
    if (!webhookUrl) {
      return NextResponse.json({ error: 'Workflow webhook URL not configured' }, { status: 500 });
    }

    // Update invoice status to calling
    await db.upsertInvoice({
      ...invoice,
      call_status: 'En llamada',
      payment_status: 'En gestión',
      current_status: 'Iniciando llamada...',
      status_history: addStatusUpdate(invoice.status_history, 'Iniciando llamada...', 'Conectando con el agente de cobro'),
    });

    // Trigger the HappyRobot workflow
    const payload = {
      debtor_id: invoice.id,
      name: invoice.customer_name,
      phone: invoice.customer_phone,
      debt_amount: invoice.amount,
      debt_reason: invoice.concept,
      creditor: invoice.creditor,
      due_date: invoice.due_date,
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      await db.upsertInvoice({
        ...invoice,
        call_status: 'Pendiente',
        payment_status: 'Pendiente',
        current_status: 'Error al iniciar llamada',
        status_history: addStatusUpdate(invoice.status_history, 'Error al iniciar llamada', `Error: ${response.status}`),
      });
      return NextResponse.json({ error: 'Failed to trigger workflow' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API] Error triggering call:', error);
    return NextResponse.json(
      { error: 'Failed to trigger call' },
      { status: 500 }
    );
  }
}
