import { calculateTotals, cartLineKey, getRemainingUnits, hasVariant, resolveCartLines, variantLabel } from '../types/cart'
import type { CartItem, Order, OrderLine, PaymentMethod } from '../types/cart'
import type { NewProductInput, Product, ProductStatus, ProductVariant } from '../types/product'

// Claves propias de la tienda: no se mezclan con accountStorage.ts.
export const PRODUCTS_STORAGE_KEY = 'bellasbotique-products-v1'
export const CART_STORAGE_KEY = 'bellasbotique-cart-v1'
export const ORDERS_STORAGE_KEY = 'bellasbotique-orders-v1'

export interface StorageReadResult<T> {
  data: T
  error: string | null
}

export interface AddToCartResult {
  ok: boolean
  message: string
}

const productStatuses: ProductStatus[] = ['Activo', 'Inactivo']

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isVariant(value: unknown): value is ProductVariant {
  if (typeof value !== 'object' || value === null) return false
  const variant = value as Record<string, unknown>
  return typeof variant.color === 'string' && typeof variant.size === 'string' && typeof variant.stock === 'number'
}

function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null) return false
  const product = value as Record<string, unknown>
  return (
    typeof product.id === 'string' &&
    typeof product.code === 'string' &&
    typeof product.name === 'string' &&
    typeof product.description === 'string' &&
    typeof product.price === 'number' &&
    typeof product.stock === 'number' &&
    typeof product.category === 'string' &&
    typeof product.supplier === 'string' &&
    isStringList(product.sizes) &&
    isStringList(product.colors) &&
    (product.variants === undefined || (Array.isArray(product.variants) && product.variants.every(isVariant))) &&
    (product.purchasePrice === undefined || typeof product.purchasePrice === 'number') &&
    typeof product.image === 'string' &&
    typeof product.status === 'string' &&
    productStatuses.includes(product.status as ProductStatus) &&
    typeof product.createdAt === 'string' &&
    typeof product.updatedAt === 'string'
  )
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.productId === 'string' &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 &&
    (item.color === undefined || typeof item.color === 'string') &&
    (item.size === undefined || typeof item.size === 'string')
  )
}

function isOrder(value: unknown): value is Order {
  if (typeof value !== 'object' || value === null) return false
  const order = value as Record<string, unknown>
  return (
    typeof order.id === 'string' &&
    typeof order.createdAt === 'string' &&
    typeof order.method === 'string' &&
    Array.isArray(order.lines) &&
    typeof order.subtotal === 'number' &&
    typeof order.tax === 'number' &&
    typeof order.total === 'number'
  )
}

function readList<T>(key: string, isItem: (value: unknown) => value is T, label: string): StorageReadResult<T[]> {
  try {
    const saved = window.localStorage.getItem(key)
    if (saved === null) return { data: [], error: null }

    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed) || !parsed.every(isItem)) {
      return { data: [], error: `Los datos guardados de ${label} tienen un formato inválido.` }
    }
    return { data: parsed, error: null }
  } catch {
    return { data: [], error: `No se pudieron leer los datos guardados de ${label} en el navegador.` }
  }
}

function writeList(key: string, list: unknown[], label: string): string | null {
  try {
    window.localStorage.setItem(key, JSON.stringify(list))
    return null
  } catch {
    return `No se pudieron guardar los datos de ${label} en el almacenamiento local del navegador.`
  }
}

// Productos de demostración para un navegador sin catálogo guardado.
const demoProducts: Product[] = [
  { id: 'demo-1', code: 'BB-001', name: 'Blusa de lino', description: 'Blusa casual de lino.', price: 12900, stock: 12, category: 'Ropa', supplier: 'BellasBotique', sizes: ['M'], colors: ['Beige'], image: '', status: 'Activo', createdAt: '2026-12-03', updatedAt: '2026-12-03' },
  { id: 'demo-2', code: 'BB-002', name: 'Vestido midi floral', description: 'Vestido floral de corte midi.', price: 24900, stock: 8, category: 'Ropa', supplier: 'BellasBotique', sizes: ['M'], colors: ['Rosa'], image: '', status: 'Activo', createdAt: '2026-12-03', updatedAt: '2026-12-03' },
  { id: 'demo-3', code: 'BB-003', name: 'Bolso de mano', description: 'Bolso casual para uso diario.', price: 15900, stock: 3, category: 'Accesorios', supplier: 'BellasBotique', sizes: [], colors: ['Negro'], image: '', status: 'Activo', createdAt: '2026-12-03', updatedAt: '2026-12-03' },
]

export function loadProducts(): StorageReadResult<Product[]> {
  const result = readList(PRODUCTS_STORAGE_KEY, isProduct, 'productos')
  if (!result.error && result.data.length === 0) {
    const error = saveProducts(demoProducts)
    return { data: error ? [] : demoProducts, error }
  }
  return result
}

/** Guarda la lista completa de productos. Devuelve un mensaje de error o null si todo salió bien. */
export function saveProducts(products: Product[]): string | null {
  return writeList(PRODUCTS_STORAGE_KEY, products, 'productos')
}

function createProductId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function hasCode(products: Product[], code: string, exceptId?: string): boolean {
  const wanted = code.trim().toLowerCase()
  return products.some((product) => product.id !== exceptId && product.code.trim().toLowerCase() === wanted)
}

/**
 * Registra un producto nuevo y devuelve la lista resultante.
 * Si algo falla (código repetido, almacenamiento lleno...), `data` conserva la lista anterior y `error` explica el motivo.
 */
export function createProduct(input: NewProductInput): StorageReadResult<Product[]> {
  const current = loadProducts()
  if (current.error) return current
  if (hasCode(current.data, input.code)) {
    return { data: current.data, error: `Ya existe un producto con el código ${input.code}.` }
  }

  const now = new Date().toISOString()
  const updated = [...current.data, { ...input, id: createProductId(), createdAt: now, updatedAt: now }]
  const error = saveProducts(updated)
  return { data: error ? current.data : updated, error }
}

/**
 * Actualiza un producto y devuelve la lista resultante.
 * Si algo falla, `data` conserva la lista anterior y `error` explica el motivo.
 */
export function updateProduct(
  productId: string,
  changes: Partial<Omit<Product, 'id' | 'createdAt' | 'updatedAt'>>,
): StorageReadResult<Product[]> {
  const current = loadProducts()
  if (current.error) return current
  if (!current.data.some((product) => product.id === productId)) {
    return { data: current.data, error: 'El producto ya no existe.' }
  }
  if (changes.code !== undefined && hasCode(current.data, changes.code, productId)) {
    return { data: current.data, error: `Ya existe un producto con el código ${changes.code}.` }
  }

  const updatedAt = new Date().toISOString()
  const updated = current.data.map((product) => (product.id === productId ? { ...product, ...changes, updatedAt } : product))
  const error = saveProducts(updated)
  return { data: error ? current.data : updated, error }
}

export function loadCart(): StorageReadResult<CartItem[]> {
  return readList(CART_STORAGE_KEY, isCartItem, 'el carrito')
}

export function saveCart(items: CartItem[]): string | null {
  return writeList(CART_STORAGE_KEY, items, 'el carrito')
}

/** Agrega unidades de un producto (o de una variante) al carrito sin superar las existencias. */
export function addToCart(product: Product, quantity = 1, variant?: { color: string; size: string }): AddToCartResult {
  const name = variant && variantLabel(variant.color, variant.size) ? `${product.name} (${variantLabel(variant.color, variant.size)})` : product.name
  if (product.status !== 'Activo' || product.stock <= 0) {
    return { ok: false, message: `${product.name} no tiene unidades disponibles para la venta.` }
  }

  const cart = loadCart()
  if (cart.error) return { ok: false, message: cart.error }

  const wanted: CartItem = variant ? { productId: product.id, quantity, color: variant.color, size: variant.size } : { productId: product.id, quantity }
  const key = cartLineKey(wanted)
  const existing = cart.data.find((item) => cartLineKey(item) === key)
  const inCart = existing?.quantity ?? 0

  const remaining = getRemainingUnits(cart.data, product, variant)

  if (remaining <= 0) {
    return { ok: false, message: inCart > 0 ? `Ya agregaste todas las unidades disponibles de ${name}.` : `${name} no tiene unidades disponibles.` }
  }
  if (quantity > remaining) {
    return { ok: false, message: `Solo puedes agregar ${remaining} ${remaining === 1 ? 'unidad más' : 'unidades más'} de ${name}.` }
  }

  const items = existing
    ? cart.data.map((item) => (cartLineKey(item) === key ? { ...item, quantity: item.quantity + quantity } : item))
    : [...cart.data, wanted]
  const error = saveCart(items)
  if (error) return { ok: false, message: error }

  return { ok: true, message: `${name} se agregó al carrito (${inCart + quantity} en total).` }
}

function changeCart(change: (items: CartItem[]) => CartItem[]): StorageReadResult<CartItem[]> {
  const current = loadCart()
  if (current.error) return current
  const updated = change(current.data)
  const error = saveCart(updated)
  return { data: error ? current.data : updated, error }
}

/** Cambia la cantidad de una línea del carrito (mínimo 1). */
export function updateCartLine(key: string, quantity: number): StorageReadResult<CartItem[]> {
  if (!Number.isInteger(quantity) || quantity < 1) return { data: loadCart().data, error: 'La cantidad debe ser un número entero mayor que cero.' }
  return changeCart((items) => items.map((item) => (cartLineKey(item) === key ? { ...item, quantity } : item)))
}

export function removeCartLine(key: string): StorageReadResult<CartItem[]> {
  return changeCart((items) => items.filter((item) => cartLineKey(item) !== key))
}

export function clearCart(): StorageReadResult<CartItem[]> {
  return changeCart(() => [])
}

export function loadOrders(): StorageReadResult<Order[]> {
  return readList(ORDERS_STORAGE_KEY, isOrder, 'las compras')
}

export function saveOrders(orders: Order[]): string | null {
  return writeList(ORDERS_STORAGE_KEY, orders, 'las compras')
}

export function createOrderId(): string {
  return `CP-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`
}

export interface PurchaseInput {
  /** Identifica el intento de compra: si ya existe una compra con este id no se procesa de nuevo. */
  orderId: string
  method: PaymentMethod
  channel: Order['channel']
  /** Resultado simulado del cobro. */
  approved: boolean
  /** Solo para efectivo. */
  amountReceived?: number | undefined
  reference?: string | undefined
  /** Cliente que compra (compras en línea). */
  clientId?: string | undefined
  clientName?: string | undefined
  /** Personal que realiza la venta en tienda. */
  sellerId?: string | undefined
  sellerName?: string | undefined
  clientEmail?: string | undefined
  /** true para emitir una factura digital con la venta; exige clientId. */
  digitalInvoice?: boolean | undefined
}

export interface PurchaseResult {
  ok: boolean
  message: string
  order?: Order
}

/** Siguiente número de factura digital del año: BB-FAC-AAAA-000001. */
function nextInvoiceId(orders: Order[]): string {
  const prefix = `BB-FAC-${new Date().getFullYear()}-`

  let highest = 0
  for (const id of orders.map((order) => order.invoiceId ?? '')) {
    if (!id.startsWith(prefix)) continue
    const number = Number(id.slice(prefix.length))
    if (Number.isInteger(number) && number > highest) highest = number
  }
  return `${prefix}${String(highest + 1).padStart(6, '0')}`
}

/** Descuenta las unidades de las líneas de un producto: primero las de variante y luego las que no eligieron variante. */
function deductStock(product: Product, items: CartItem[]): Product {
  const variants = product.variants ? product.variants.map((variant) => ({ ...variant })) : undefined
  const ordered = [...items].sort((a, b) => Number(hasVariant(b)) - Number(hasVariant(a)))
  let stock = product.stock

  for (const item of ordered) {
    let pending = item.quantity
    stock -= item.quantity
    if (!variants) continue
    if (hasVariant(item)) {
      const target = variants.find((variant) => variant.color === (item.color ?? '') && variant.size === (item.size ?? ''))
      if (target) target.stock -= pending
      continue
    }
    for (const variant of variants) {
      const taken = Math.min(variant.stock, pending)
      variant.stock -= taken
      pending -= taken
    }
  }

  if (variants) stock = variants.reduce((total, variant) => total + variant.stock, 0)
  return { ...product, stock, ...(variants ? { variants } : {}), updatedAt: new Date().toISOString() }
}

/**
 * Confirma una compra simulada: revisa carrito, existencias y pago; si todo es válido descuenta el inventario,
 * registra la compra y vacía el carrito. Si el pago falla no cambia nada.
 */
export function completePurchase(input: PurchaseInput): PurchaseResult {
  const orders = loadOrders()
  if (orders.error) return { ok: false, message: orders.error }
  if (orders.data.some((order) => order.id === input.orderId)) {
    return { ok: false, message: 'Esta compra ya fue procesada.' }
  }

  if (input.digitalInvoice && !input.clientId) {
    return { ok: false, message: 'La factura digital necesita un cliente.' }
  }

  const cart = loadCart()
  if (cart.error) return { ok: false, message: cart.error }
  if (cart.data.length === 0) return { ok: false, message: 'El carrito está vacío.' }

  const products = loadProducts()
  if (products.error) return { ok: false, message: products.error }

  const lines = resolveCartLines(cart.data, products.data)
  const invalid = lines.find((line) => !line.valid)
  if (invalid) {
    const label = invalid.product ? invalid.product.name : 'Un producto del carrito'
    return { ok: false, message: `${label}: ${invalid.message} Ajusta la cantidad antes de pagar.` }
  }

  const totals = calculateTotals(lines)
  let change: number | undefined
  if (input.method === 'Efectivo') {
    const received = input.amountReceived
    if (received === undefined || !Number.isFinite(received) || received < totals.total) {
      return { ok: false, message: 'El monto recibido es menor que el total a pagar.' }
    }
    change = received - totals.total
  }
  if (!input.approved) {
    return { ok: false, message: 'El pago fue rechazado. No se descontó el inventario y el carrito se conserva.' }
  }

  const unitsByProduct = new Map<string, CartItem[]>()
  for (const item of cart.data) unitsByProduct.set(item.productId, [...(unitsByProduct.get(item.productId) ?? []), item])
  const nextProducts = products.data.map((product) => {
    const items = unitsByProduct.get(product.id)
    return items ? deductStock(product, items) : product
  })

  const orderLines: OrderLine[] = lines.map((line) => ({
    productId: line.item.productId,
    code: line.product?.code ?? '',
    name: line.product?.name ?? '',
    color: line.item.color ?? '',
    size: line.item.size ?? '',
    quantity: line.item.quantity,
    unitPrice: line.unitPrice,
    subtotal: line.subtotal,
  }))
  const order: Order = {
    id: input.orderId,
    createdAt: new Date().toISOString(),
    method: input.method,
    channel: input.channel,
    lines: orderLines,
    subtotal: totals.subtotal,
    tax: totals.tax,
    total: totals.total,
    amountReceived: input.method === 'Efectivo' ? input.amountReceived : undefined,
    change,
    reference: input.reference?.trim() ? input.reference.trim() : undefined,
    clientId: input.clientId,
    clientName: input.clientName,
    sellerId: input.sellerId,
    sellerName: input.sellerName,
    clientEmail: input.clientEmail,
    invoiceId: input.digitalInvoice ? nextInvoiceId(orders.data) : undefined,
  }

  const productsError = saveProducts(nextProducts)
  if (productsError) return { ok: false, message: productsError }
  const ordersError = saveOrders([...orders.data, order])
  if (ordersError) {
    saveProducts(products.data)
    return { ok: false, message: ordersError }
  }
  const cartError = saveCart([])
  if (cartError) return { ok: true, message: 'La compra se registró, pero no se pudo vaciar el carrito.', order }

  return { ok: true, message: 'Compra registrada correctamente.', order }
}
