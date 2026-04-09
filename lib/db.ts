import { Invoice } from './types';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

const INVOICES_KEY = 'invoices';

export const db = {
  upsertInvoice: async (invoice: Invoice) => {
    const updated = {
      ...invoice,
      updated_at: new Date().toISOString(),
    };
    await redis.hset(INVOICES_KEY, { [invoice.id]: JSON.stringify(updated) });
    return updated;
  },

  getInvoice: async (id: string): Promise<Invoice | null> => {
    const data = await redis.hget<string>(INVOICES_KEY, id);
    if (!data) return null;
    return typeof data === 'string' ? JSON.parse(data) : data as Invoice;
  },

  getInvoiceByPhone: async (phone: string): Promise<Invoice | null> => {
    const all = await db.getAllInvoices();
    return all.find(i => i.customer_phone === phone) || null;
  },

  getAllInvoices: async (): Promise<Invoice[]> => {
    const data = await redis.hgetall<Record<string, string>>(INVOICES_KEY);
    if (!data) return [];
    const invoices = Object.values(data).map(item => {
      return typeof item === 'string' ? JSON.parse(item) as Invoice : item as Invoice;
    });
    return invoices.sort(
      (a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    );
  },

  deleteInvoice: async (id: string) => {
    await redis.hdel(INVOICES_KEY, id);
  },

  clearAll: async () => {
    await redis.del(INVOICES_KEY);
  },
};
