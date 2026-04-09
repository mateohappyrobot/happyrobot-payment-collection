import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { Invoice } from '@/lib/types';

const FAKE_INVOICES: Omit<Invoice, 'id' | 'created_at' | 'updated_at' | 'call_status' | 'payment_status' | 'current_status' | 'status_history'>[] = [
  {
    customer_name: 'Adrián Varez López',
    customer_phone: '+34629779098',
    invoice_number: 'FAC-2024-0847',
    amount: 487.15,
    concept: 'Tarjeta de crédito',
    creditor: 'ProCobro',
    due_date: '2025-03-15',
  },
  {
    customer_name: 'María García Fernández',
    customer_phone: '+34612345678',
    invoice_number: 'FAC-2024-0923',
    amount: 1250.00,
    concept: 'Préstamo personal',
    creditor: 'ProCobro',
    due_date: '2025-04-01',
  },
  {
    customer_name: 'Carlos Rodríguez Martín',
    customer_phone: '+34698765432',
    invoice_number: 'FAC-2024-1002',
    amount: 320.50,
    concept: 'Factura impagada',
    creditor: 'ProCobro',
    due_date: '2025-04-10',
  },
  {
    customer_name: 'Laura Sánchez Pérez',
    customer_phone: '+34655443322',
    invoice_number: 'FAC-2024-1105',
    amount: 875.00,
    concept: 'Servicios profesionales',
    creditor: 'ProCobro',
    due_date: '2025-04-20',
  },
  {
    customer_name: 'Javier Hernández Ruiz',
    customer_phone: '+34677889900',
    invoice_number: 'FAC-2024-1203',
    amount: 2100.00,
    concept: 'Préstamo personal',
    creditor: 'ProCobro',
    due_date: '2025-05-01',
  },
  {
    customer_name: 'Ana Torres Blanco',
    customer_phone: '+34644556677',
    invoice_number: 'FAC-2024-1298',
    amount: 156.80,
    concept: 'Tarjeta de crédito',
    creditor: 'ProCobro',
    due_date: '2025-05-15',
  },
  {
    customer_name: 'Pablo Moreno Díaz',
    customer_phone: '+34633221100',
    invoice_number: 'FAC-2025-0034',
    amount: 540.00,
    concept: 'Factura impagada',
    creditor: 'ProCobro',
    due_date: '2025-06-01',
  },
  {
    customer_name: 'Elena Jiménez Castro',
    customer_phone: '+34611223344',
    invoice_number: 'FAC-2025-0089',
    amount: 3200.00,
    concept: 'Préstamo personal',
    creditor: 'ProCobro',
    due_date: '2025-06-30',
  },
  {
    customer_name: 'Roberto Navarro Gil',
    customer_phone: '+34622334455',
    invoice_number: 'FAC-2025-0112',
    amount: 780.25,
    concept: 'Tarjeta de crédito',
    creditor: 'ProCobro',
    due_date: '2025-03-01',
  },
  {
    customer_name: 'Isabel Ruiz Ortega',
    customer_phone: '+34666778899',
    invoice_number: 'FAC-2025-0145',
    amount: 1890.00,
    concept: 'Préstamo personal',
    creditor: 'ProCobro',
    due_date: '2025-03-20',
  },
  {
    customer_name: 'Fernando López Vega',
    customer_phone: '+34655112233',
    invoice_number: 'FAC-2025-0178',
    amount: 425.60,
    concept: 'Factura impagada',
    creditor: 'ProCobro',
    due_date: '2025-04-05',
  },
  {
    customer_name: 'Lucía Martín Serrano',
    customer_phone: '+34644998877',
    invoice_number: 'FAC-2025-0203',
    amount: 2450.00,
    concept: 'Servicios profesionales',
    creditor: 'ProCobro',
    due_date: '2025-04-15',
  },
  {
    customer_name: 'Diego Fernández Romero',
    customer_phone: '+34633445566',
    invoice_number: 'FAC-2025-0237',
    amount: 195.90,
    concept: 'Tarjeta de crédito',
    creditor: 'ProCobro',
    due_date: '2025-05-10',
  },
  {
    customer_name: 'Carmen Alonso Prieto',
    customer_phone: '+34611667788',
    invoice_number: 'FAC-2025-0264',
    amount: 1100.00,
    concept: 'Préstamo personal',
    creditor: 'ProCobro',
    due_date: '2025-05-25',
  },
  {
    customer_name: 'Miguel Ángel Ramos Cruz',
    customer_phone: '+34699887766',
    invoice_number: 'FAC-2025-0291',
    amount: 670.40,
    concept: 'Factura impagada',
    creditor: 'ProCobro',
    due_date: '2025-06-10',
  },
];

export async function POST() {
  try {
    const now = new Date().toISOString();

    for (const data of FAKE_INVOICES) {
      const id = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const invoice: Invoice = {
        id,
        ...data,
        call_status: 'Pendiente',
        payment_status: 'Pendiente',
        current_status: 'Factura registrada',
        status_history: [{
          status: 'Factura registrada',
          timestamp: now,
          details: `${data.invoice_number} — ${data.amount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}`,
        }],
        created_at: now,
        updated_at: now,
      };
      await db.upsertInvoice(invoice);
    }

    return NextResponse.json({ success: true, count: FAKE_INVOICES.length });
  } catch (error) {
    console.error('[API] Error seeding:', error);
    return NextResponse.json({ error: 'Failed to seed' }, { status: 500 });
  }
}
