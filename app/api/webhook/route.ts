import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { StatusUpdate } from '@/lib/types';

function addStatusUpdate(existing: StatusUpdate[] | undefined, status: string, details?: string): StatusUpdate[] {
  const history = existing || [];
  return [...history, { status, timestamp: new Date().toISOString(), details }];
}

function formatTranscript(raw: string): string {
  try {
    const messages = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(messages)) return raw;

    return messages
      .filter((m: { role: string; content?: string }) => (m.role === 'assistant' || m.role === 'user') && m.content)
      .map((m: { role: string; content: string }) => {
        const label = m.role === 'assistant' ? 'Agente' : 'Cliente';
        return `${label}: ${m.content}`;
      })
      .join('\n\n');
  } catch {
    return typeof raw === 'string' ? raw : JSON.stringify(raw);
  }
}

function buildCallSummary(invoice: { customer_name: string; invoice_number: string; amount: number }, duration: string | undefined, status_history: StatusUpdate[] | undefined): string {
  const durationSecs = duration ? parseInt(duration, 10) : 0;
  const mins = Math.floor(durationSecs / 60);
  const secs = durationSecs % 60;
  const durationStr = durationSecs > 0 ? `${mins}:${secs.toString().padStart(2, '0')} min` : '';

  const history = status_history || [];
  const statuses = history.map(h => h.status.toLowerCase());

  let outcome = 'Gestión completada';
  if (statuses.some(s => s.includes('pago acordado') || s.includes('cobrada'))) {
    outcome = 'El cliente aceptó realizar el pago';
  } else if (statuses.some(s => s.includes('link de pago enviado'))) {
    outcome = 'Se envió link de pago por SMS';
  } else if (statuses.some(s => s.includes('pago rechazado'))) {
    outcome = 'El cliente rechazó el pago';
  } else if (statuses.some(s => s.includes('pago aplazado'))) {
    outcome = 'Se acordó un plan de pagos';
  } else if (statuses.some(s => s.includes('no contesta'))) {
    outcome = 'No se pudo contactar al cliente';
  } else if (statuses.some(s => s.includes('comportamiento inadecuado'))) {
    outcome = 'Llamada terminada por comportamiento inadecuado';
  }

  const amount = invoice.amount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
  const parts = [
    `Llamada${durationStr ? ` de ${durationStr}` : ''} con ${invoice.customer_name}`,
    `Factura ${invoice.invoice_number} por ${amount}`,
    outcome,
  ];

  return parts.join('. ') + '.';
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    console.log('[WEBHOOK] Received:', body);

    const { event, debtor_id, phone, ...data } = body;

    let invoice = debtor_id ? await db.getInvoice(debtor_id) : null;
    if (!invoice && phone) {
      invoice = await db.getInvoiceByPhone(phone);
    }

    if (!invoice) {
      console.error('[WEBHOOK] Invoice not found:', { debtor_id, phone });
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    switch (event) {
      case 'call_started':
        await db.upsertInvoice({
          ...invoice,
          call_status: 'En llamada',
          payment_status: 'En gestión',
          current_status: 'En llamada...',
          status_history: addStatusUpdate(invoice.status_history, 'Llamada iniciada'),
        });
        break;

      case 'payment_link_sent':
        await db.upsertInvoice({
          ...invoice,
          payment_status: 'Link enviado',
          current_status: 'Link de pago enviado',
          payment_link: data.payment_link,
          status_history: addStatusUpdate(invoice.status_history, 'Link de pago enviado', 'SMS enviado con enlace de Stripe'),
        });
        break;

      case 'payment_agreed':
        await db.upsertInvoice({
          ...invoice,
          payment_status: 'Cobrada',
          current_status: 'Pago acordado',
          status_history: addStatusUpdate(invoice.status_history, 'Pago acordado', data.message || 'El cliente ha aceptado pagar'),
        });
        break;

      case 'payment_refused':
        await db.upsertInvoice({
          ...invoice,
          payment_status: 'Impagada',
          current_status: 'Pago rechazado',
          status_history: addStatusUpdate(invoice.status_history, 'Pago rechazado', data.message || 'El cliente rechaza pagar'),
        });
        break;

      case 'call_completed': {
        const rawTranscript = data.transcript || data.call_summary;
        const formatted = rawTranscript ? formatTranscript(rawTranscript) : undefined;
        const updatedHistory = addStatusUpdate(invoice.status_history, 'Llamada finalizada', data.message || 'Gestión completada');
        const summary = buildCallSummary(invoice, data.duration, updatedHistory);
        await db.upsertInvoice({
          ...invoice,
          call_status: 'Completada',
          current_status: data.message || 'Llamada finalizada',
          call_summary: summary,
          call_transcript: formatted,
          status_history: updatedHistory,
        });
        break;
      }

      case 'call_failed':
        await db.upsertInvoice({
          ...invoice,
          call_status: 'No contesta',
          current_status: 'No contesta',
          status_history: addStatusUpdate(invoice.status_history, 'No contesta', data.message || 'No se pudo contactar'),
        });
        break;

      case 'live_update':
        if (data.message) {
          const msg = data.message.toLowerCase();
          const updates: Record<string, string> = {
            current_status: data.message,
          };

          // Map key agent messages to payment_status changes
          if (msg.includes('pago rechazado') || msg.includes('comportamiento inadecuado')) {
            updates.payment_status = 'Impagada';
          } else if (msg.includes('pago acordado') || msg.includes('link de pago enviado')) {
            updates.payment_status = 'Link enviado';
          } else if (msg.includes('pago aplazado')) {
            updates.payment_status = 'Pendiente';
          }

          await db.upsertInvoice({
            ...invoice,
            ...updates,
            status_history: addStatusUpdate(invoice.status_history, data.message, 'Actualización en vivo'),
          });
        }
        break;

      default:
        console.warn('[WEBHOOK] Unknown event type:', event);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[WEBHOOK] Error:', error);
    return NextResponse.json(
      { error: 'Failed to process webhook' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
