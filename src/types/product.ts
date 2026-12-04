export type ProductStatus = 'Activo' | 'Inactivo'

/** Una fila de "Variantes e inventario": combinación de color y talla con su propio stock. */
export interface ProductVariant {
  color: string
  size: string
  stock: number
}

export interface Product {
  id: string
  /** Código visible del producto, por ejemplo BB-001. */
  code: string
  name: string
  description: string
  /** Precio de venta en colones (CRC). */
  price: number
  /** Precio de compra en colones (CRC). Opcional. */
  purchasePrice?: number | undefined
  /** Stock total: suma del stock de todas las variantes. */
  stock: number
  category: string
  supplier: string
  sizes: string[]
  colors: string[]
  /** Detalle de stock por color y talla. Los productos guardados antes de este campo no lo tienen. */
  variants?: ProductVariant[]
  /** URL o data URL de la imagen. Cadena vacía si el producto no tiene imagen. */
  image: string
  status: ProductStatus
  createdAt: string
  updatedAt: string
}

/** Datos que se capturan al registrar un producto; el id y las fechas los asigna shopStorage. */
export type NewProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>

/** Pantallas de la tienda que se suman a las vistas de cuenta existentes (AccountView). */
export type ShopView = 'dashboard' | 'catalog' | 'product-detail' | 'product-new' | 'sale' | 'cart' | 'payment'

export const PRODUCT_CATEGORIES = ['Ropa', 'Calzado', 'Accesorios']

export type StockLevel = 'sufficient' | 'low' | 'out'

/** Un producto tiene stock bajo cuando le quedan de 1 a LOW_STOCK_LIMIT unidades. */
export const LOW_STOCK_LIMIT = 5

export interface InventorySummary {
  total: number
  sufficient: number
  low: number
  out: number
  /** Disponible = stock suficiente + stock bajo. */
  available: number
}

export function getStockLevel(stock: number): StockLevel {
  if (stock <= 0) return 'out'
  if (stock <= LOW_STOCK_LIMIT) return 'low'
  return 'sufficient'
}

/**
 * Nivel de stock de un producto. Además del total, revisa cada variante: si alguna tiene de 1 a LOW_STOCK_LIMIT
 * unidades el producto cuenta como "stock bajo" aunque la suma de todas las variantes sea mayor.
 * Solo es "agotado" cuando no queda ninguna unidad en total.
 */
export function getProductStockLevel(product: Pick<Product, 'stock' | 'variants'>): StockLevel {
  const level = getStockLevel(product.stock)
  if (level !== 'sufficient') return level
  return product.variants?.some((variant) => getStockLevel(variant.stock) === 'low') ? 'low' : 'sufficient'
}

/** Resume el inventario de los productos activos. */
export function summarizeInventory(products: Product[]): InventorySummary {
  const summary: InventorySummary = { total: 0, sufficient: 0, low: 0, out: 0, available: 0 }

  for (const product of products) {
    if (product.status !== 'Activo') continue
    const level = getProductStockLevel(product)
    summary.total += 1
    if (level === 'sufficient') summary.sufficient += 1
    else if (level === 'low') summary.low += 1
    else summary.out += 1
  }

  summary.available = summary.sufficient + summary.low
  return summary
}

/** Formato de precio de la tienda: ₡ 30.900 (colones, sin decimales, punto como separador de miles). */
export function formatPrice(price: number): string {
  return `₡ ${Math.round(price).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
}

/** Convierte "30900", "30.900" o "30,900" en 30900. Devuelve null si el texto no es un monto entero válido. */
export function parseAmount(text: string): number | null {
  const value = text.trim()
  if (/^\d+$/.test(value)) return Number(value)
  if (/^\d{1,3}([.,\s]\d{3})+$/.test(value)) return Number(value.replace(/[.,\s]/g, ''))
  return null
}

/** Variante (color + talla) elegida por quien compra o vende. */
export interface VariantChoice {
  color: string
  size: string
}

export function findVariant(variants: ProductVariant[], color: string, size: string): ProductVariant | undefined {
  return variants.find((variant) => variant.color === color && variant.size === size)
}

/** Primera variante con stock; si todas están agotadas, la primera de la lista. */
export function pickDefaultVariant(variants: ProductVariant[]): ProductVariant | undefined {
  return variants.find((variant) => variant.stock > 0) ?? variants[0]
}

/** Al cambiar de color: la primera talla de ese color que tenga stock (o la primera si no hay). */
export function pickVariantForColor(variants: ProductVariant[], color: string): ProductVariant | undefined {
  const ofColor = variants.filter((variant) => variant.color === color)
  return ofColor.find((variant) => variant.stock > 0) ?? ofColor[0]
}
