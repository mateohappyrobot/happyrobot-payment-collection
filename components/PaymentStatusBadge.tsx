interface PaymentStatusBadgeProps {
  status: string;
}

const styleMap: Record<string, { backgroundColor: string; color: string; borderColor: string }> = {
  'Pendiente': { backgroundColor: '#F5F5F5', color: '#112B42', borderColor: '#E0DDCD' },
  'Vencida': { backgroundColor: '#FEF3C7', color: '#92400E', borderColor: '#FCD34D' },
  'En gestión': { backgroundColor: '#112B42', color: '#FFFFFF', borderColor: '#112B42' },
  'Link enviado': { backgroundColor: '#E0DDCD', color: '#112B42', borderColor: '#A9C59D' },
  'Cobrada': { backgroundColor: '#A9C59D', color: '#0E0D0C', borderColor: '#A9C59D' },
  'Impagada': { backgroundColor: '#FEE2E2', color: '#DC2626', borderColor: '#FCA5A5' },
  'No contesta': { backgroundColor: '#F5F5F5', color: '#112B42', borderColor: '#E0DDCD' },
};

const defaultStyle = { backgroundColor: '#F5F5F5', color: '#112B42', borderColor: '#E0DDCD' };

export function PaymentStatusBadge({ status }: PaymentStatusBadgeProps) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap"
      style={styleMap[status] || defaultStyle}
    >
      {status}
    </span>
  );
}
