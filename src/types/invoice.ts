export interface InvoiceItem { code: string; name: string; price: number; quantity: number; category?: string }
export interface Invoice { id: string; clientId: string; clientName: string; sellerId: string; date: string; items: InvoiceItem[]; subtotal: number; tax: number; total: number }
