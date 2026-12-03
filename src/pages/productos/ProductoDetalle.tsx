import { useState } from 'react'
import './ShopPage.css'
import './ProductoDetalle.css'
import { useProducts } from '../../hooks/useProducts'
import { LOW_STOCK_LIMIT, formatPrice, getStockLevel } from '../../types/product'
import type { Product, ShopView, StockLevel } from '../../types/product'
import { addToCart } from '../../utils/shopStorage'

interface ProductoDetalleProps {
  productId: string | null
  /** true para el personal de la tienda (Administrador y Editor); false para clientes. */
  canManage: boolean
  onNavigate: (view: ShopView, productId?: string) => void
}

interface Notice {
  type: 'success' | 'error'
  message: string
  showCartLink?: boolean
}

const levelLabels: Record<StockLevel, string> = { sufficient: 'Disponible', low: 'Stock bajo', out: 'Agotado' }

function unitsText(units: number): string {
  return `${units} ${units === 1 ? 'unidad' : 'unidades'}`
}

function productStatusLabel(product: Product): string {
  return product.status === 'Inactivo' ? 'De baja' : levelLabels[getStockLevel(product.stock)]
}

/** Filas de la tabla de existencias. Los productos guardados sin variantes muestran una sola fila con el total. */
function getVariantRows(product: Product) {
  if (product.variants && product.variants.length > 0) return product.variants
  return [{ color: product.colors.join(' / '), size: product.sizes.join(' / '), stock: product.stock }]
}

function ProductImage({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false)

  if (!product.image || failed) return <div className="det-image-empty">Sin imagen</div>
  return <img src={product.image} alt={product.name} onError={() => setFailed(true)} />
}

function ChipList({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="det-chip-row">
      <span>{label}</span>
      <ul>
        {values.length > 0 ? values.map((value) => <li key={value}>{value}</li>) : <li className="det-chip-empty">—</li>}
      </ul>
    </div>
  )
}

function ProductoDetalle({ productId, canManage, onNavigate }: ProductoDetalleProps) {
  const [result] = useProducts()
  const [quantity, setQuantity] = useState('1')
  const [notice, setNotice] = useState<Notice | null>(null)

  const found = result.data.find((candidate) => candidate.id === productId)
  // Los clientes no ven los productos dados de baja.
  const product = found && (canManage || found.status === 'Activo') ? found : undefined

  if (!product) {
    return (
      <div className="page-content shop-page shop-detail">
        <div className="page-heading">
          <div>
            <h1>Producto no encontrado</h1>
            <p>El producto ya no existe en el catálogo.</p>
          </div>
          <button className="button button-outline" onClick={() => onNavigate('catalog')}>← Volver al catálogo</button>
        </div>
      </div>
    )
  }

  const level = getStockLevel(product.stock)
  const inactive = product.status === 'Inactivo'
  const canAdd = !inactive && level !== 'out'
  const cartView: ShopView = canManage ? 'sale' : 'cart'
  const rows = getVariantRows(product)

  let addLabel = canManage ? 'Agregar a venta' : 'Agregar al carrito'
  if (inactive) addLabel = 'Producto dado de baja'
  else if (level === 'out') addLabel = 'Sin stock disponible'

  function changeQuantity(next: number) {
    setQuantity(String(Math.min(Math.max(next, 1), Math.max(product?.stock ?? 1, 1))))
  }

  function handleAdd() {
    if (!product) return
    const units = Number(quantity)
    if (!Number.isInteger(units) || units < 1 || units > product.stock) {
      setNotice({ type: 'error', message: `Selecciona una cantidad entre 1 y ${product.stock}.` })
      return
    }
    const added = addToCart(product, units)
    setNotice({ type: added.ok ? 'success' : 'error', message: added.message, showCartLink: added.ok })
  }

  return (
    <div className="page-content shop-page shop-detail">
      <div className="page-heading">
        <div>
          <h1>Detalle del producto</h1>
          <p>Consulta la información y disponibilidad del producto para la venta en tienda.</p>
        </div>
        <button className="button button-outline" onClick={() => onNavigate('catalog')}><span aria-hidden="true">←</span> Volver al catálogo</button>
      </div>

      {result.error && <p className="notice error-notice shop-notice" role="alert">{result.error}</p>}
      {notice && (
        <p className={`notice shop-notice ${notice.type === 'success' ? 'success-notice' : 'error-notice'}`} role={notice.type === 'error' ? 'alert' : 'status'}>
          {notice.message}
          {notice.showCartLink && (
            <button className="text-button" onClick={() => onNavigate(cartView)}>{canManage ? 'Ver venta' : 'Ver carrito'}</button>
          )}
        </p>
      )}

      <section className="det-card det-main" aria-label="Información del producto">
        <figure className="det-figure">
          <div className="det-image"><ProductImage key={product.image} product={product} /></div>
          <figcaption>Imagen principal</figcaption>
        </figure>

        <div className="det-info">
          <div className="det-title-row">
            <h2>{product.name}</h2>
            <span className={`det-status ${level !== 'sufficient' || inactive ? 'det-status-warn' : ''}`}>{productStatusLabel(product)}</span>
          </div>
          <p className="det-meta">Código: {product.code}</p>
          <p className="det-meta">Categoría: {product.category}</p>
          {product.supplier && <p className="det-meta">Proveedor: {product.supplier}</p>}

          <h3 className="det-label">Descripción</h3>
          <p className="det-description">{product.description || 'Este producto no tiene descripción.'}</p>

          <p className="det-price-label">Precio de venta</p>
          <p className="det-price"><strong>{formatPrice(product.price)}</strong><span>CRC</span></p>

          <div className="det-chips">
            <ChipList label="Colores disponibles" values={[...new Set(product.colors)]} />
            <ChipList label="Tallas disponibles" values={[...new Set(product.sizes)]} />
          </div>
          <p className="det-total">{unitsText(product.stock)} en total</p>

          {canAdd && (
            <div className="det-quantity">
              <label htmlFor="det-quantity-input">Cantidad</label>
              <div className="det-stepper">
                <button type="button" aria-label="Disminuir cantidad" disabled={Number(quantity) <= 1} onClick={() => changeQuantity(Number(quantity) - 1)}>−</button>
                <input
                  id="det-quantity-input"
                  type="text"
                  inputMode="numeric"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value.replace(/\D/g, ''))}
                  onBlur={() => changeQuantity(Number(quantity) || 1)}
                />
                <button type="button" aria-label="Aumentar cantidad" disabled={Number(quantity) >= product.stock} onClick={() => changeQuantity(Number(quantity) + 1)}>+</button>
              </div>
              <span>Máximo {product.stock}</span>
            </div>
          )}

          <div className={`det-actions ${canManage ? '' : 'det-actions-single'}`}>
            {canManage && <button className="button button-outline" onClick={() => onNavigate('product-new', product.id)}>Editar producto</button>}
            <button className="button button-primary" disabled={!canAdd} onClick={handleAdd}>
              {canAdd && <span aria-hidden="true">+</span>} {addLabel}
            </button>
          </div>
        </div>
      </section>

      <section className="det-card det-stock" aria-labelledby="det-stock-title">
        <div className="det-stock-head">
          <h2 id="det-stock-title">Existencias por variante</h2>
          <p>Total: {unitsText(product.stock)}</p>
        </div>
        <p className="det-stock-subtitle">Disponibilidad actual por color y talla.</p>

        <div className="det-table-wrap">
          <table className="det-table">
            <thead>
              <tr><th scope="col">Color</th><th scope="col">Talla</th><th scope="col">Existencias</th><th scope="col">Estado</th></tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.color}-${row.size}-${index}`}>
                  <td>{row.color || '—'}</td>
                  <td>{row.size || '—'}</td>
                  <td>{unitsText(row.stock)}</td>
                  <td className="det-state">{inactive ? 'De baja' : levelLabels[getStockLevel(row.stock)]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="det-note">Stock bajo: de 1 a {LOW_STOCK_LIMIT} unidades por variante.</p>
      </section>
    </div>
  )
}

export default ProductoDetalle
