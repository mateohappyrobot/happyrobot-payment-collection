import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const invoices = await db.getAllInvoices();
    return NextResponse.json({ invoices });
  } catch (error) {
    console.error('[API] Error fetching invoices:', error);
    return NextResponse.json(
      { error: 'Failed to fetch invoices' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    await db.clearAll();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API] Error clearing invoices:', error);
    return NextResponse.json(
      { error: 'Failed to clear invoices' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
