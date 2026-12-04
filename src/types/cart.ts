import type { Product } from './product'

/** Una línea del carrito. Si trae color y talla, corresponde a esa variante del producto. */
export interface CartItem {
  productId: string
  quantity: number
  color?: string | undefined
  size?: string | undefined
}

export const TAX_RATE = 0.13

export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'SINPE' | 'Transferencia bancaria'

export interface OrderLine {
  productId: string
  code: string
  name: string
  color: string
  size: string
  quantity: number
  unitPrice: number
  subtotal: number
}

/** Compra simulada registrada localmente. No es una factura. */
export interface Order {
  id: string
  createdAt: string
  method: PaymentMethod
  channel: 'Tienda' | 'Cliente'
  lines: OrderLine[]
  subtotal: number
  tax: number
  total: number
  amountReceived?: number | undefined
  change?: number | undefined
  reference?: string | undefined
  /** Quién compró (cuenta del cliente). Vacío en ventas de tienda sin cliente y en compras guardadas antes de este campo. */
  clientId?: string | undefined
  clientName?: string | undefined
  /** Quién vendió (personal de la tienda). Vacío en compras en línea. */
  sellerId?: string | undefined
  sellerName?: string | undefined
  /** Correo del cliente al que se le emitió la factura digital. */
  clientEmail?: string | undefined
  /** Número de la factura digital, si la venta se facturó a un cliente. Por ejemplo BB-FAC-2026-000001. */
  invoiceId?: string | undefined
}

export interface CartTotals {
  units: number
  subtotal: number
  tax: number
  total: number
}

export interface ResolvedLine {
  item: CartItem
  key: string
  /** undefined si el producto ya no existe. */
  product: Product | undefined
  unitPrice: number
  subtotal: number
  /** Unidades que tiene la variante (o el producto si la línea no eligió variante). */
  available: number
  /** Máximo que esta línea puede tener sin superar las existencias. */
  max: number
  valid: boolean
  message: string
}

export function hasVariant(item: Pick<CartItem, 'color' | 'size'>): boolean {
  return item.color !== undefined || item.size !== undefined
}

export function cartLineKey(item: Pick<CartItem, 'productId' | 'color' | 'size'>): string {
  return `${item.productId}|${item.color ?? '*'}|${item.size ?? '*'}`
}

/** "M · Blanco"; cadena vacía si no hay talla ni color. */
export function variantLabel(color: string | undefined, size: string | undefined): string {
  return [size, color].filter((part): part is string => Boolean(part)).join(' · ')
}

/** Revisa cada línea del carrito contra las existencias actuales de los productos. */
export function resolveCartLines(items: CartItem[], products: Product[]): ResolvedLine[] {
  const byId = new Map(products.map((product) => [product.id, product]))
  const unitsByProduct = new Map<string, number>()
  for (const item of items) unitsByProduct.set(item.productId, (unitsByProduct.get(item.productId) ?? 0) + item.quantity)

  return items.map((item) => {
    const key = cartLineKey(item)
    const product = byId.get(item.productId)
    const base = { item, key, product, unitPrice: 0, subtotal: 0, available: 0, max: 0 }

    if (!product) return { ...base, valid: false, message: 'El producto ya no existe.' }
    if (product.status !== 'Activo') return { ...base, unitPrice: product.price, valid: false, message: 'Producto dado de baja.' }

    const otherUnits = (unitsByProduct.get(item.productId) ?? 0) - item.quantity
    const room = Math.max(0, product.stock - otherUnits)
    let available = product.stock
    if (hasVariant(item)) {
      const variant = product.variants?.find((candidate) => candidate.color === (item.color ?? '') && candidate.size === (item.size ?? ''))
      available = variant ? variant.stock : 0
    }
    const max = Math.min(available, room)
    const valid = item.quantity <= max
    let message = `${available} disponibles · Cantidad válida`
    if (!valid) message = max === 0 ? 'Sin stock disponible' : `Solo hay ${max} disponibles`
    else if (available === 1) message = '1 disponible · Cantidad válida'

    return { ...base, unitPrice: product.price, subtotal: product.price * item.quantity, available, max, valid, message }
  })
}

/** Subtotal = suma de precio × cantidad. Impuesto = subtotal × 13 %. Total = subtotal + impuesto. */
export function calculateTotals(lines: ResolvedLine[]): CartTotals {
  const units = lines.reduce((total, line) => total + line.item.quantity, 0)
  const subtotal = lines.reduce((total, line) => total + line.subtotal, 0)
  const tax = Math.round(subtotal * TAX_RATE)
  return { units, subtotal, tax, total: subtotal + tax }
}

/** Cuántas unidades más se pueden agregar de un producto (o variante) sin superar las existencias. */
export function getRemainingUnits(items: CartItem[], product: Product, variant?: { color: string; size: string }): number {
  const wanted: CartItem = variant ? { productId: product.id, quantity: 0, color: variant.color, size: variant.size } : { productId: product.id, quantity: 0 }
  const key = cartLineKey(wanted)
  const existing = items.find((item) => cartLineKey(item) === key)
  const probe = existing ? items : [...items, wanted]
  const line = resolveCartLines(probe, [product]).find((candidate) => candidate.key === key)
  return Math.max(0, (line?.max ?? 0) - (existing?.quantity ?? 0))
}
