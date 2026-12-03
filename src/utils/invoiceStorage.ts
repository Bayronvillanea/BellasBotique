import type { Invoice } from '../types/invoice'
export const INVOICE_STORAGE_KEY = 'bellasbotique-invoices-crc-v1'
export function loadInvoices(): Invoice[] {
  const raw = localStorage.getItem(INVOICE_STORAGE_KEY)
  return raw ? JSON.parse(raw) as Invoice[] : []
}
export function saveInvoice(invoice: Invoice) {
  localStorage.setItem(INVOICE_STORAGE_KEY, JSON.stringify([...loadInvoices(), invoice]))
}
