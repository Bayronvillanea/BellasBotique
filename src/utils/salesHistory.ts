import { variantLabel } from '../types/cart'
import type { Order } from '../types/cart'
import { loadOrders } from './shopStorage'

/** Origen de un registro del historial. */
export type HistoryKind = 'Venta en tienda' | 'Compra en línea' | 'Factura digital'

export interface HistoryItem {
  code: string
  name: string
  /** Talla y color, por ejemplo "M · Blanco". Vacío si no hay variante. */
  detail: string
  price: number
  quantity: number
}

/** Registro del historial: una venta confirmada al pagar (con o sin factura digital). */
export interface HistoryEntry {
  id: string
  kind: HistoryKind
  date: string
  clientId: string | undefined
  clientName: string
  sellerId: string | undefined
  sellerName: string | undefined
  paymentMethod: string | undefined
  items: HistoryItem[]
  subtotal: number
  tax: number
  total: number
}

export function entryTitle(entry: Pick<HistoryEntry, 'kind'>): string {
  if (entry.kind === 'Factura digital') return 'Factura'
  return entry.kind === 'Compra en línea' ? 'Compra' : 'Venta'
}

function fromOrder(order: Order): HistoryEntry {
  const online = order.channel === 'Cliente'
  // Una venta con factura digital se muestra con el número de la factura.
  const invoiced = Boolean(order.invoiceId)
  return {
    id: order.invoiceId ?? order.id,
    kind: invoiced ? 'Factura digital' : online ? 'Compra en línea' : 'Venta en tienda',
    date: order.createdAt,
    clientId: order.clientId,
    clientName: order.clientName ?? (online ? 'Cliente' : 'Cliente en tienda'),
    sellerId: order.sellerId,
    sellerName: order.sellerName,
    paymentMethod: order.method,
    items: order.lines.map(line => ({
      code: line.code,
      name: line.name,
      detail: variantLabel(line.color, line.size),
      price: line.unitPrice,
      quantity: line.quantity,
    })),
    subtotal: order.subtotal,
    tax: order.tax,
    total: order.total,
  }
}

/** Ventas registradas al confirmar el pago, en tienda y en línea. */
export function loadSalesHistory(): { entries: HistoryEntry[]; error: string } {
  const orders = loadOrders()
  return { entries: orders.data.map(fromOrder), error: orders.error ?? '' }
}
