export interface StatusUpdate {
  status: string;
  timestamp: string;
  details?: string;
}

export interface Invoice {
  id: string;
  customer_name: string;
  customer_phone: string;
  invoice_number: string;
  amount: number;
  concept: string;
  creditor: string;
  due_date: string;
  call_status: string;
  payment_status: string;
  current_status?: string;
  status_history?: StatusUpdate[];
  call_summary?: string;
  call_transcript?: string;
  payment_link?: string;
  created_at: string;
  updated_at: string;
}
