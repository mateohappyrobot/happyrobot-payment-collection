'use client';

import { useState, useEffect, useRef } from 'react';
import { Invoice } from '@/lib/types';
import { PaymentStatusBadge } from '@/components/PaymentStatusBadge';
import { AddInvoiceModal } from '@/components/AddInvoiceModal';

function daysOverdue(dueDate: string): number {
  const due = new Date(dueDate);
  const now = new Date();
  return Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

export default function Dashboard() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [callingId, setCallingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const prevInvoicesRef = useRef<Invoice[]>([]);
  const selectedIdRef = useRef<string | null>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const wasAtBottomRef = useRef(true);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    selectedIdRef.current = selected?.id ?? null;
    wasAtBottomRef.current = true;
  }, [selected]);

  useEffect(() => {
    const el = timelineContainerRef.current;
    if (!el) return;
    if (wasAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [selected?.status_history?.length]);

  useEffect(() => {
    const el = timelineContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      wasAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [selected?.id]);

  const fetchInvoices = async () => {
    try {
      if (!loading) setIsUpdating(true);
      const response = await fetch('/api/debtors');
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();

      const changed = JSON.stringify(data.invoices) !== JSON.stringify(prevInvoicesRef.current);
      if (changed) {
        setInvoices(data.invoices);
        prevInvoicesRef.current = data.invoices;

        const currentId = selectedIdRef.current;
        if (currentId) {
          const updated = data.invoices.find((i: Invoice) => i.id === currentId);
          if (updated) setSelected(updated);
        }
      }

      setError(null);
    } catch (err) {
      console.error('Error fetching invoices:', err);
      setError('Error al cargar las facturas');
    } finally {
      setLoading(false);
      if (!initialLoadDone) setInitialLoadDone(true);
      setTimeout(() => setIsUpdating(false), 300);
    }
  };

  const handleCall = async (invoiceId: string) => {
    setCallingId(invoiceId);
    try {
      const response = await fetch('/api/trigger-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice_id: invoiceId }),
      });
      if (!response.ok) throw new Error('Failed to trigger call');
      await fetchInvoices();
    } catch (err) {
      console.error('Error triggering call:', err);
      setError('Error al iniciar la llamada');
    } finally {
      setCallingId(null);
    }
  };

  const handleMarkOverdue = async (invoiceId: string) => {
    try {
      const res = await fetch('/api/mark-overdue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice_id: invoiceId }),
      });
      if (!res.ok) throw new Error('Failed to mark overdue');
      await fetchInvoices();
      await handleCall(invoiceId);
    } catch (err) {
      console.error('Error marking overdue:', err);
    }
  };

  const handleSeed = async () => {
    try {
      const response = await fetch('/api/seed', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to seed');
      await fetchInvoices();
    } catch (err) {
      console.error('Error seeding:', err);
    }
  };

  const handleRestart = async () => {
    if (!confirm('¿Borrar todas las facturas? No se puede deshacer.')) return;
    try {
      const response = await fetch('/api/debtors', { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to clear');
      setInvoices([]);
      setSelected(null);
      setError(null);
    } catch (err) {
      console.error('Error clearing invoices:', err);
      setError('Error al borrar las facturas');
    }
  };

  const handleResetStatus = async () => {
    try {
      const response = await fetch('/api/reset-status', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to reset');
      setSelected(null);
      await fetchInvoices();
    } catch (err) {
      console.error('Error resetting status:', err);
    }
  };

  useEffect(() => {
    fetchInvoices();
    const interval = setInterval(fetchInvoices, 500);
    return () => clearInterval(interval);
  }, []);

  const stats = {
    total: invoices.length,
    totalAmount: invoices.reduce((sum, i) => sum + i.amount, 0),
    pending: invoices.filter(i => i.payment_status === 'Pendiente' || i.payment_status === 'Vencida').length,
    inProgress: invoices.filter(i => i.payment_status === 'En gestión' || i.payment_status === 'Link enviado').length,
    collected: invoices.filter(i => i.payment_status === 'Cobrada').length,
    collectedAmount: invoices.filter(i => i.payment_status === 'Cobrada').reduce((sum, i) => sum + i.amount, 0),
    unpaid: invoices.filter(i => i.payment_status === 'Impagada').length,
  };

  const collectionRate = stats.totalAmount > 0 ? (stats.collectedAmount / stats.totalAmount) * 100 : 0;
  const isCallActive = invoices.some(i => i.payment_status === 'En gestión');

  return (
    <div className={`min-h-screen flex flex-col transition-opacity duration-700 ${mounted ? 'opacity-100' : 'opacity-0'}`} style={{ backgroundColor: '#F7F7F5' }}>
      {/* Header */}
      <nav className="bg-white border-b relative shrink-0" style={{ borderColor: '#E0DDCD' }}>
        <div className="px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-5">
              <img src="/images/wordmark.svg" alt="HappyRobot" className="h-6 opacity-0 stagger-in" style={{ animationDelay: '0ms' }} />
              <div className="w-px h-5" style={{ backgroundColor: '#E0DDCD' }} />
              <h1 className="text-base font-semibold tracking-tight opacity-0 stagger-in" style={{ color: '#0E0D0C', animationDelay: '50ms' }}>
                Cuentas por Cobrar
              </h1>
              <div className={`flex items-center gap-2 text-xs transition-all duration-500 ${isUpdating || isCallActive ? 'opacity-100' : 'opacity-0'}`}>
                <div className="relative">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: isCallActive ? '#A9C59D' : '#112B42' }} />
                  {isCallActive && <div className="absolute inset-0 w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: '#A9C59D' }} />}
                </div>
                <span style={{ color: '#112B42' }}>{isCallActive ? 'Llamada activa' : 'Sincronizando'}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-xs px-3 py-1.5 rounded-full opacity-0 stagger-in" style={{ backgroundColor: '#F7F7F5', color: '#112B42', animationDelay: '100ms' }}>
                {stats.total} facturas
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-lg text-white text-sm font-medium transition-all duration-200 hover:shadow-md hover:scale-[1.02] active:scale-[0.98] opacity-0 stagger-in"
                style={{ backgroundColor: '#112B42', animationDelay: '150ms' }}
              >
                + Factura
              </button>
            </div>
          </div>
        </div>
        <div className="absolute top-0 left-0 w-16 h-16 group">
          <button
            onClick={handleResetStatus}
            className="absolute top-2 left-2 px-3 py-1.5 rounded text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50"
            style={{ backgroundColor: '#92400E', color: '#FFFFFF' }}
          >
            Reiniciar
          </button>
        </div>
      </nav>

      {/* Stats */}
      <div className="px-8 pt-6 pb-3 shrink-0">
        <div className="grid grid-cols-5 gap-4">
          {/* Total Debt */}
          <div className="bg-white rounded-xl p-5 border opacity-0 stagger-in hover-lift" style={{ borderColor: '#E0DDCD', animationDelay: '200ms' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.6 }}>Deuda Total</div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#F7F7F5' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#112B42" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              </div>
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: '#0E0D0C' }}>
              {formatCurrency(stats.totalAmount)}
            </div>
            <div className="text-xs mt-2" style={{ color: '#112B42', opacity: 0.5 }}>{stats.total} facturas registradas</div>
          </div>

          {/* Pending */}
          <div className="rounded-xl p-5 border opacity-0 stagger-in hover-lift" style={{ backgroundColor: '#FEFCE8', borderColor: '#FDE68A', animationDelay: '250ms' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#92400E', opacity: 0.7 }}>Pendientes</div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(146, 64, 14, 0.08)' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: '#92400E' }}>{stats.pending}</div>
            <div className="text-xs mt-2" style={{ color: '#92400E', opacity: 0.5 }}>Por gestionar</div>
          </div>

          {/* In Progress */}
          <div className="rounded-xl p-5 border opacity-0 stagger-in hover-lift" style={{ backgroundColor: '#112B42', borderColor: '#112B42', animationDelay: '300ms' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#FFFFFF', opacity: 0.6 }}>En Gestion</div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
                {isCallActive ? (
                  <div className="relative">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A9C59D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                    <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#A9C59D' }} />
                  </div>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                )}
              </div>
            </div>
            <div className="text-2xl font-bold text-white tabular-nums">{stats.inProgress}</div>
            <div className="text-xs mt-2" style={{ color: '#FFFFFF', opacity: 0.4 }}>Llamadas activas</div>
          </div>

          {/* Collected */}
          <div className="rounded-xl p-5 border opacity-0 stagger-in hover-lift" style={{ backgroundColor: '#F0F7EC', borderColor: '#A9C59D', animationDelay: '350ms' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#3D6B2E', opacity: 0.7 }}>Cobrado</div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(61, 107, 46, 0.08)' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3D6B2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: '#3D6B2E' }}>
              {formatCurrency(stats.collectedAmount)}
            </div>
            <div className="text-xs mt-2" style={{ color: '#3D6B2E', opacity: 0.5 }}>{stats.collected} cobradas</div>
          </div>

          {/* Collection Rate */}
          <div className="bg-white rounded-xl p-5 border opacity-0 stagger-in hover-lift" style={{ borderColor: '#E0DDCD', animationDelay: '400ms' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.6 }}>Tasa de Cobro</div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#F7F7F5' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#112B42" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
              </div>
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: '#0E0D0C' }}>
              {collectionRate.toFixed(1)}%
            </div>
            <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#E0DDCD' }}>
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${collectionRate}%`, backgroundColor: '#A9C59D' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Table */}
        <main className={`transition-all duration-300 ease-in-out ${selected ? 'w-[55%]' : 'w-full'} overflow-y-auto px-8 py-4`}>
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4 animate-shake">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: '#E0DDCD' }}>
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4 border-b" style={{ borderColor: '#E0DDCD' }}>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 rounded skeleton-pulse" style={{ width: '40%' }} />
                    <div className="h-3 rounded skeleton-pulse" style={{ width: '25%' }} />
                  </div>
                  <div className="h-4 rounded skeleton-pulse" style={{ width: '80px' }} />
                  <div className="h-6 rounded-full skeleton-pulse" style={{ width: '70px' }} />
                </div>
              ))}
            </div>
          ) : invoices.length === 0 ? (
            <div className="bg-white rounded-xl border p-16 text-center opacity-0 stagger-in" style={{ borderColor: '#E0DDCD', animationDelay: '300ms' }}>
              <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{ backgroundColor: '#F7F7F5' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#112B42" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <h3 className="text-lg font-semibold mb-2" style={{ color: '#0E0D0C' }}>Sin facturas pendientes</h3>
              <p className="mb-6 text-sm" style={{ color: '#112B42', opacity: 0.6 }}>
                Importa facturas o carga datos de ejemplo para empezar.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleSeed}
                  className="text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 hover:shadow-md hover:scale-[1.02] active:scale-[0.98]"
                  style={{ backgroundColor: '#112B42' }}
                >
                  Cargar datos de ejemplo
                </button>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-5 py-2.5 rounded-lg text-sm font-medium border transition-all duration-200 hover:shadow-sm hover:scale-[1.02] active:scale-[0.98]"
                  style={{ borderColor: '#E0DDCD', color: '#112B42' }}
                >
                  + Crear factura
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border overflow-hidden opacity-0 stagger-in" style={{ borderColor: '#E0DDCD', animationDelay: '300ms' }}>
              <div className="px-5 py-3 flex items-center justify-between border-b" style={{ borderColor: '#E0DDCD', backgroundColor: '#FAFAF8' }}>
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>
                  {invoices.length} registros
                </span>
                <span className="text-xs" style={{ color: '#112B42', opacity: 0.4 }}>
                  Ordenado por fecha de vencimiento
                </span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: '#E0DDCD' }}>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Cliente</th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Factura</th>
                    <th className="text-right px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Importe</th>
                    {!selected && (
                      <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Concepto</th>
                    )}
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Vencimiento</th>
                    <th className="text-center px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}>Estado</th>
                    <th className="text-center px-5 py-3 font-medium text-xs uppercase tracking-wider" style={{ color: '#112B42', opacity: 0.5 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice, rowIndex) => {
                    const overdue = daysOverdue(invoice.due_date);
                    const isSelected = selected?.id === invoice.id;
                    const isInCall = invoice.payment_status === 'En gestión';
                    const isNew = !seenIdsRef.current.has(invoice.id);
                    if (isNew) seenIdsRef.current.add(invoice.id);
                    return (
                      <tr
                        key={invoice.id}
                        onClick={() => setSelected(invoice)}
                        className={`border-b cursor-pointer transition-all duration-200 ${isNew && !initialLoadDone ? 'table-row-in' : ''} ${isInCall ? 'active-call-row' : ''}`}
                        style={{
                          borderColor: '#E0DDCD',
                          backgroundColor: isSelected ? '#F5F3EB' : undefined,
                          ...(isNew && !initialLoadDone ? { animationDelay: `${400 + rowIndex * 40}ms` } : {}),
                        }}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ backgroundColor: '#E0DDCD', color: '#112B42' }}>
                              {invoice.customer_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                            </div>
                            <div>
                              <div className="font-medium" style={{ color: '#0E0D0C' }}>{invoice.customer_name}</div>
                              <div className="text-xs" style={{ color: '#112B42', opacity: 0.5 }}>{invoice.customer_phone}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs px-2 py-1 rounded" style={{ backgroundColor: '#F7F7F5', color: '#0E0D0C' }}>
                            {invoice.invoice_number}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums" style={{ color: '#0E0D0C' }}>
                          {formatCurrency(invoice.amount)}
                        </td>
                        {!selected && (
                          <td className="px-5 py-3.5" style={{ color: '#112B42', opacity: 0.7 }}>{invoice.concept}</td>
                        )}
                        <td className="px-5 py-3.5">
                          <div className="text-sm" style={{ color: '#0E0D0C' }}>
                            {new Date(invoice.due_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                          {overdue > 0 && invoice.payment_status !== 'Cobrada' && (
                            <div className="inline-flex items-center gap-1 text-xs font-medium mt-0.5" style={{ color: '#DC2626' }}>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                              {overdue}d
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <PaymentStatusBadge status={invoice.payment_status} />
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {invoice.payment_status === 'Pendiente' ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleMarkOverdue(invoice.id); }}
                              className="px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 hover:shadow-sm hover:scale-[1.03] active:scale-[0.97]"
                              style={{ color: '#92400E', backgroundColor: '#FEF3C7' }}
                            >
                              Gestionar
                            </button>
                          ) : (invoice.payment_status === 'Vencida' || invoice.payment_status === 'No contesta') ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleCall(invoice.id); }}
                              disabled={callingId === invoice.id}
                              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white transition-all duration-200 hover:shadow-sm hover:scale-[1.03] active:scale-[0.97] disabled:opacity-50 disabled:scale-100"
                              style={{ backgroundColor: '#112B42' }}
                            >
                              {callingId === invoice.id ? 'Llamando...' : 'Llamar'}
                            </button>
                          ) : isInCall ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="flex gap-0.5">
                                <div className="w-1 h-3 rounded-full sound-bar" style={{ backgroundColor: '#A9C59D', animationDelay: '0ms' }} />
                                <div className="w-1 h-3 rounded-full sound-bar" style={{ backgroundColor: '#A9C59D', animationDelay: '150ms' }} />
                                <div className="w-1 h-3 rounded-full sound-bar" style={{ backgroundColor: '#A9C59D', animationDelay: '300ms' }} />
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs" style={{ color: '#112B42', opacity: 0.3 }}>--</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </main>

        {/* Detail Panel */}
        {selected && (
          <aside className="w-[45%] bg-white border-l flex flex-col detail-panel-in" style={{ borderColor: '#E0DDCD' }}>
            {/* Panel Header */}
            <div className="border-b px-6 py-4 flex justify-between items-center shrink-0" style={{ borderColor: '#E0DDCD' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: '#112B42', color: '#FFFFFF' }}>
                  {selected.customer_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div>
                  <h2 className="text-base font-semibold" style={{ color: '#0E0D0C' }}>
                    {selected.customer_name}
                  </h2>
                  <p className="text-xs" style={{ color: '#112B42', opacity: 0.6 }}>
                    {selected.invoice_number} &middot; {formatCurrency(selected.amount)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 hover:scale-110"
                style={{ backgroundColor: '#F7F7F5', color: '#112B42' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Current Status */}
              {selected.current_status && (
                <div className="p-4 rounded-xl detail-section-in" style={{ backgroundColor: selected.payment_status === 'En gestión' ? '#112B42' : '#F7F7F5', animationDelay: '100ms' }}>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: '#A9C59D' }} />
                      {selected.payment_status === 'En gestión' && (
                        <div className="absolute inset-0 w-3 h-3 rounded-full animate-ping" style={{ backgroundColor: '#A9C59D' }} />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: selected.payment_status === 'En gestión' ? 'rgba(255,255,255,0.5)' : 'rgba(17,43,66,0.5)' }}>Estado Actual</p>
                      <p className="font-medium" style={{ color: selected.payment_status === 'En gestión' ? '#FFFFFF' : '#0E0D0C' }}>
                        {selected.current_status}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Timeline */}
              {selected.status_history && selected.status_history.length > 0 && (
                <div className="detail-section-in" style={{ animationDelay: '200ms' }}>
                  <h3 className="text-xs font-medium uppercase tracking-wider mb-4" style={{ color: '#112B42', opacity: 0.5 }}>
                    Actividad
                  </h3>
                  <div ref={timelineContainerRef} className="space-y-0 max-h-72 overflow-y-auto pr-2">
                    {selected.status_history.map((update, index) => {
                      const isLast = index === selected.status_history!.length - 1;
                      return (
                        <div key={`${selected.id}-${index}`} className="flex gap-3" style={{ animation: 'timeline-item-in 0.35s ease-out forwards', animationDelay: index < 3 ? `${100 + index * 60}ms` : '0ms', opacity: index < 3 ? 0 : 1 }}>
                          <div className="flex flex-col items-center">
                            <div
                              className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 transition-colors duration-300 ${isLast ? 'ring-4 ring-[rgba(169,197,157,0.2)]' : ''}`}
                              style={{
                                backgroundColor: isLast ? '#A9C59D' : '#E0DDCD',
                              }}
                            />
                            {!isLast && (
                              <div className="w-px flex-1 min-h-[24px]" style={{ backgroundColor: '#E0DDCD' }} />
                            )}
                          </div>
                          <div className="flex-1 pb-4">
                            <p className="text-sm font-medium" style={{ color: '#0E0D0C' }}>{update.status}</p>
                            {update.details && (
                              <p className="text-xs mt-0.5" style={{ color: '#112B42', opacity: 0.6 }}>{update.details}</p>
                            )}
                            <p className="text-xs mt-1 tabular-nums" style={{ color: '#112B42', opacity: 0.35 }}>
                              {new Date(update.timestamp).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Details Grid */}
              <div className="detail-section-in" style={{ animationDelay: '300ms' }}>
                <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: '#112B42', opacity: 0.5 }}>Detalles</h3>
                <div className="grid grid-cols-2 gap-px rounded-xl overflow-hidden" style={{ backgroundColor: '#E0DDCD' }}>
                  {[
                    { label: 'Telefono', value: selected.customer_phone },
                    { label: 'Concepto', value: selected.concept },
                    { label: 'Acreedor', value: selected.creditor },
                    { label: 'Vencimiento', value: new Date(selected.due_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) },
                  ].map((item) => (
                    <div key={item.label} className="p-3" style={{ backgroundColor: '#FAFAF8' }}>
                      <p className="text-xs mb-1" style={{ color: '#112B42', opacity: 0.45 }}>{item.label}</p>
                      <p className="text-sm font-medium" style={{ color: '#0E0D0C' }}>{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Call Summary */}
              {selected.call_summary && (
                <div className="detail-section-in" style={{ animationDelay: '400ms' }}>
                  <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: '#112B42', opacity: 0.5 }}>Resumen de Llamada</h3>
                  <div className="p-4 rounded-xl" style={{ backgroundColor: '#F7F7F5' }}>
                    <p className="text-sm leading-relaxed" style={{ color: '#0E0D0C' }}>{selected.call_summary}</p>
                  </div>
                </div>
              )}

              {/* Transcript */}
              {selected.call_transcript && (
                <div className="detail-section-in" style={{ animationDelay: '450ms' }}>
                  <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: '#112B42', opacity: 0.5 }}>Transcripción</h3>
                  <div className="p-4 rounded-xl max-h-64 overflow-y-auto" style={{ backgroundColor: '#F7F7F5' }}>
                    <p className="text-xs whitespace-pre-wrap leading-relaxed" style={{ color: '#0E0D0C', opacity: 0.8 }}>{selected.call_transcript}</p>
                  </div>
                </div>
              )}

              {/* Payment Link */}
              {selected.payment_link && (
                <div className="p-4 rounded-xl detail-section-in" style={{ backgroundColor: '#F0F7EC', animationDelay: '500ms' }}>
                  <div className="flex items-center gap-2 mb-1">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3D6B2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    <p className="text-sm font-medium" style={{ color: '#3D6B2E' }}>Link de pago enviado</p>
                  </div>
                  <p className="text-xs break-all mt-1" style={{ color: '#3D6B2E', opacity: 0.7 }}>{selected.payment_link}</p>
                </div>
              )}

              {/* Action button */}
              {selected.payment_status === 'Pendiente' && (
                <button
                  onClick={() => handleMarkOverdue(selected.id)}
                  className="w-full py-3 rounded-xl font-medium text-sm transition-all duration-200 hover:shadow-md hover:scale-[1.01] active:scale-[0.99]"
                  style={{ color: '#92400E', backgroundColor: '#FEF3C7' }}
                >
                  Gestionar Cobro
                </button>
              )}
              {(selected.payment_status === 'Vencida' || selected.payment_status === 'No contesta') && (
                <button
                  onClick={() => handleCall(selected.id)}
                  disabled={callingId === selected.id}
                  className="w-full py-3 rounded-xl text-white font-medium text-sm transition-all duration-200 hover:shadow-md hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:scale-100"
                  style={{ backgroundColor: '#112B42' }}
                >
                  {callingId === selected.id ? 'Iniciando llamada...' : 'Iniciar Llamada de Cobro'}
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      <AddInvoiceModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdded={fetchInvoices}
      />

      <style jsx>{`
        @keyframes stagger-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .stagger-in {
          animation: stagger-in 0.5s ease-out forwards;
        }
        @keyframes table-row-in {
          from { opacity: 0; transform: translateX(-8px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .table-row-in {
          opacity: 0;
          animation: table-row-in 0.4s ease-out forwards;
        }
        @keyframes detail-panel-in {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .detail-panel-in {
          animation: detail-panel-in 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes detail-section-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .detail-section-in {
          opacity: 0;
          animation: detail-section-in 0.4s ease-out forwards;
        }
        @keyframes timeline-item-in {
          from { opacity: 0; transform: translateX(-6px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .timeline-item-in {
          opacity: 0;
          animation: timeline-item-in 0.35s ease-out forwards;
        }
        @keyframes sound-bar {
          0%, 100% { transform: scaleY(0.4); }
          50% { transform: scaleY(1); }
        }
        .sound-bar {
          animation: sound-bar 0.8s ease-in-out infinite;
          transform-origin: bottom;
        }
        @keyframes skeleton-pulse {
          0%, 100% { opacity: 0.08; }
          50% { opacity: 0.15; }
        }
        .skeleton-pulse {
          background-color: #112B42;
          animation: skeleton-pulse 1.5s ease-in-out infinite;
        }
        .hover-lift {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .hover-lift:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.06);
        }
        @keyframes active-call-pulse {
          0%, 100% { background-color: transparent; }
          50% { background-color: rgba(169, 197, 157, 0.06); }
        }
        .active-call-row {
          animation: active-call-pulse 2s ease-in-out infinite;
        }
        .active-call-row:hover {
          animation: none;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-out;
        }
        tr:hover td {
          background-color: inherit;
        }
        tbody tr:hover {
          background-color: #FAFAF8 !important;
        }
      `}</style>
    </div>
  );
}
