'use client';

import { useState } from 'react';

interface AddInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  onAdded: () => void;
}

export function AddInvoiceModal({ open, onClose, onAdded }: AddInvoiceModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      customer_name: formData.get('customer_name'),
      customer_phone: formData.get('customer_phone'),
      invoice_number: formData.get('invoice_number'),
      amount: formData.get('amount'),
      concept: formData.get('concept'),
      creditor: formData.get('creditor'),
      due_date: formData.get('due_date'),
    };

    try {
      const response = await fetch('/api/add-debtor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        onAdded();
        onClose();
      } else {
        const result = await response.json();
        setError(result.error || 'Error al añadir factura');
      }
    } catch (err) {
      console.error('Error adding invoice:', err);
      setError('Error de conexión');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-lg mx-4 p-6" style={{ borderColor: '#E0DDCD' }}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold" style={{ color: '#0E0D0C' }}>Añadir Factura</h2>
          <button onClick={onClose} className="text-2xl hover:opacity-70" style={{ color: '#112B42' }}>&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Cliente</label>
              <input name="customer_name" required placeholder="Adrián Varez López"
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Teléfono</label>
              <input name="customer_phone" type="tel" required placeholder="+34629779098"
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>N.º Factura</label>
              <input name="invoice_number" required placeholder="FAC-2024-0847"
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Importe</label>
              <input name="amount" type="number" step="0.01" required placeholder="487.15"
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Concepto</label>
              <select name="concept" required
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }}>
                <option value="Tarjeta de crédito">Tarjeta de crédito</option>
                <option value="Préstamo personal">Préstamo personal</option>
                <option value="Factura impagada">Factura impagada</option>
                <option value="Servicios profesionales">Servicios profesionales</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Vencimiento</label>
              <input name="due_date" type="date" required
                className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#0E0D0C' }}>Acreedor</label>
            <input name="creditor" required placeholder="ProCobro" defaultValue="ProCobro"
              className="w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
              style={{ borderColor: '#E0DDCD', color: '#0E0D0C' }} />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
          )}

          <button type="submit" disabled={isSubmitting}
            className="w-full py-3 rounded-lg text-white font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: '#112B42' }}>
            {isSubmitting ? 'Añadiendo...' : 'Añadir Factura'}
          </button>
        </form>
      </div>
    </div>
  );
}
