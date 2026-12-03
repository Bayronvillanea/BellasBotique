import { useState } from 'react'
import '../productos/ShopPage.css'
import './Carrito.css'
import { useProducts } from '../../hooks/useProducts'
import { calculateTotals, getRemainingUnits, resolveCartLines, variantLabel } from '../../types/cart'
import type { CartItem, ResolvedLine } from '../../types/cart'
import { PRODUCT_CATEGORIES, formatPrice, getStockLevel } from '../../types/product'
import type { Product, ShopView } from '../../types/product'
import { addToCart, clearCart, loadCart, removeCartLine, updateCartLine } from '../../utils/shopStorage'

interface CarritoProps {
  /** true para el personal de la tienda (Nueva venta); false para clientes (Carrito). */
  canManage: boolean
  onNavigate: (view: ShopView) => void
}

interface Notice {
  type: 'success' | 'error'
  message: string
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function unitsText(units: number): string {
  return `${units} ${units === 1 ? 'unidad' : 'unidades'}`
}

function Thumb({ product }: { product: Product | undefined }) {
  const [failed, setFailed] = useState(false)
  if (!product || !product.image || failed) return <span className="car-thumb car-thumb-empty" aria-hidden="true" />
  return <img className="car-thumb" src={product.image} alt="" loading="lazy" onError={() => setFailed(true)} />
}

interface AddPanelProps {
  products: Product[]
  cart: CartItem[]
  onAdd: (product: Product, quantity: number, variant?: { color: string; size: string }) => string | null
}

/** Panel "Agregar productos" de la venta presencial: buscar, elegir producto y variante, y agregar. */
function AddProductsPanel({ products, cart, onAdd }: AddPanelProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState('')

  const sellable = products.filter((product) => product.status === 'Activo')
  const categories = [...new Set([...PRODUCT_CATEGORIES, ...sellable.map((product) => product.category)])]
  const query = normalize(search.trim())
  const filtered = sellable.filter(
    (product) => (query === '' || normalize(`${product.name} ${product.code}`).includes(query)) && (category === '' || product.category === category),
  )
  const selected = sellable.find((product) => product.id === selectedId)

  const variants = selected?.variants && selected.variants.length > 0 ? selected.variants : null
  const sizes = variants ? [...new Set(variants.map((variant) => variant.size))] : []
  const colors = variants ? [...new Set(variants.filter((variant) => variant.size === size).map((variant) => variant.color))] : []
  const chosen = variants?.find((variant) => variant.size === size && variant.color === color)
  const variantArg = variants ? { color, size } : undefined
  const available = selected ? (variants ? (chosen?.stock ?? 0) : selected.stock) : 0
  const remaining = selected ? getRemainingUnits(cart, selected, variantArg) : 0

  function choose(product: Product) {
    const first = product.variants?.find((variant) => variant.stock > 0) ?? product.variants?.[0]
    setSelectedId(product.id)
    setSize(first?.size ?? '')
    setColor(first?.color ?? '')
    setQuantity('1')
    setError('')
  }

  function changeSize(next: string) {
    const options = variants?.filter((variant) => variant.size === next) ?? []
    setSize(next)
    setColor((options.find((variant) => variant.stock > 0) ?? options[0])?.color ?? '')
    setError('')
  }

  function handleAdd() {
    if (!selected) return
    if (!/^\d+$/.test(quantity.trim()) || Number(quantity) < 1) {
      setError('Ingresa una cantidad entera mayor que cero.')
      return
    }
    const units = Number(quantity)
    if (units > remaining) {
      setError(`Stock insuficiente: solicitaste ${unitsText(units)}.\nSolo hay ${remaining} disponibles. No se agregó el producto.`)
      return
    }
    const failure = onAdd(selected, units, variantArg)
    if (failure) {
      setError(failure)
      return
    }
    setQuantity('1')
    setError('')
  }

  return (
    <section className="car-card car-add" aria-labelledby="car-add-title">
      <div className="car-add-head">
        <h2 id="car-add-title">Agregar productos</h2>
        <p>Selecciona un producto y su variante.</p>
      </div>

      <div className="car-add-grid">
        <input className="car-input car-search" type="search" aria-label="Buscar producto" placeholder="Buscar por nombre o código..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="car-filter">
          <select className="car-input" aria-label="Categoría" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Todas las categorías</option>
            {categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <span>Precios en CRC</span>
        </div>

        <div className="car-pick">
          <table className="car-table">
            <thead><tr><th scope="col">Producto</th><th scope="col">Precio unit.</th><th scope="col">Stock total</th><th scope="col"><span className="sr-only">Acción</span></th></tr></thead>
            <tbody>
              {filtered.map((product) => {
                const soldOut = getStockLevel(product.stock) === 'out'
                return (
                  <tr key={product.id} className={product.id === selectedId ? 'car-row-selected' : ''}>
                    <td><div className="car-product"><Thumb product={product} /><div><strong>{product.name}</strong><small>{product.code}</small></div></div></td>
                    <td>{formatPrice(product.price)}</td>
                    <td className={soldOut ? 'car-stock-out' : 'car-stock'}>{product.stock}</td>
                    <td>
                      {soldOut
                        ? <span className="car-muted">Agotado</span>
                        : <button type="button" className="text-button" aria-pressed={product.id === selectedId} onClick={() => choose(product)}>{product.id === selectedId ? 'Elegido' : 'Elegir'}</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="car-empty-row">{sellable.length === 0 ? 'Aún no hay productos activos para vender.' : 'No se encontraron productos con esos filtros.'}</p>}
        </div>

        <div className="car-variant">
          {selected ? (
            <>
              <h3>{selected.name}</h3>
              <p className="car-variant-sub">{selected.code} · {formatPrice(selected.price)} por unidad</p>
              <div className="car-variant-fields">
                {variants && (
                  <>
                    <label>Talla
                      <select className="car-input" value={size} onChange={(event) => changeSize(event.target.value)}>
                        {sizes.map((value) => <option key={value} value={value}>{value || 'Sin talla'}</option>)}
                      </select>
                    </label>
                    <label>Color
                      <select className="car-input" value={color} onChange={(event) => { setColor(event.target.value); setError('') }}>
                        {colors.map((value) => <option key={value} value={value}>{value || 'Sin color'}</option>)}
                      </select>
                    </label>
                  </>
                )}
                <label className="car-qty-field">Cantidad
                  <input className={`car-input ${error ? 'car-input-error' : ''}`} type="text" inputMode="numeric" value={quantity} aria-invalid={error ? true : undefined} onChange={(event) => { setQuantity(event.target.value); setError('') }} />
                </label>
              </div>
              <p className={`car-variant-stock ${available === 0 ? 'car-text-error' : ''}`}>
                Stock disponible de {variants ? 'esta variante' : 'este producto'}: {unitsText(available)}
                {remaining < available && ` · ya en la venta: ${available - remaining}`}
              </p>
              {error && <p className="car-error-box" role="alert">{error}</p>}
              <button type="button" className="button button-primary car-add-button" disabled={remaining === 0} onClick={handleAdd}><span aria-hidden="true">+</span> Agregar a la venta</button>
            </>
          ) : (
            <p className="car-variant-empty">Elige un producto de la lista para seleccionar su variante y la cantidad.</p>
          )}
        </div>
      </div>
    </section>
  )
}

interface LineRowProps {
  line: ResolvedLine
  onChange: (key: string, quantity: number) => void
  onRemove: (key: string) => void
}

function LineRow({ line, onChange, onRemove }: LineRowProps) {
  const { item, product } = line
  const detail = [variantLabel(item.color, item.size), product?.code].filter(Boolean).join(' · ')

  return (
    <tr>
      <td>
        <div className="car-product car-product-large">
          <Thumb product={product} />
          <div>
            <strong>{product ? product.name : 'Producto eliminado'}</strong>
            {detail && <small>{detail}</small>}
            <span className={line.valid ? 'car-ok' : 'car-text-error'}>{line.message}</span>
          </div>
        </div>
      </td>
      <td>{formatPrice(line.unitPrice)}</td>
      <td>
        <div className="car-stepper">
          <button type="button" aria-label={`Disminuir cantidad de ${product?.name ?? 'producto'}`} disabled={item.quantity <= 1} onClick={() => onChange(line.key, item.quantity - 1)}>−</button>
          <span aria-live="polite">{item.quantity}</span>
          <button type="button" aria-label={`Aumentar cantidad de ${product?.name ?? 'producto'}`} disabled={item.quantity >= line.max} onClick={() => onChange(line.key, item.quantity + 1)}>+</button>
        </div>
      </td>
      <td className="car-subtotal">{formatPrice(line.subtotal)}</td>
      <td><button type="button" className="text-button" aria-label={`Quitar ${product?.name ?? 'producto'}`} onClick={() => onRemove(line.key)}>Quitar</button></td>
    </tr>
  )
}

function Carrito({ canManage, onNavigate }: CarritoProps) {
  const [productsResult] = useProducts()
  const [cart, setCart] = useState(loadCart)
  const [notice, setNotice] = useState<Notice | null>(null)

  const lines = resolveCartLines(cart.data, productsResult.data)
  const totals = calculateTotals(lines)
  const allValid = lines.every((line) => line.valid)
  const productCount = lines.length
  const title = canManage ? 'Nueva venta' : 'Carrito de compras'
  const noun = canManage ? 'venta' : 'compra'

  function apply(result: { data: CartItem[]; error: string | null }) {
    setCart(result)
    setNotice(result.error ? { type: 'error', message: result.error } : null)
  }

  function handleAdd(product: Product, quantity: number, variant?: { color: string; size: string }): string | null {
    const added = addToCart(product, quantity, variant)
    if (!added.ok) return added.message
    setCart(loadCart())
    setNotice({ type: 'success', message: added.message })
    return null
  }

  function handleChange(key: string, quantity: number) {
    apply(updateCartLine(key, quantity))
  }

  function handleRemove(key: string) {
    apply(removeCartLine(key))
  }

  function handleClear() {
    if (lines.length > 0 && !window.confirm(canManage ? '¿Cancelar la venta y quitar todos los productos?' : '¿Vaciar el carrito?')) return
    apply(clearCart())
  }

  return (
    <div className="page-content shop-page shop-cart">
      <div className="page-heading">
        <div>
          <h1>{title}</h1>
          <p>{canManage ? 'Venta presencial · Selecciona los productos, revisa las cantidades y continúa al cobro.' : 'Revisa tus productos, ajusta las cantidades y continúa al pago.'}</p>
        </div>
        {canManage ? <span className="car-badge">En curso · En tienda</span> : <button className="button button-outline" onClick={() => onNavigate('catalog')}>← Seguir comprando</button>}
      </div>

      {(productsResult.error || cart.error) && <p className="notice error-notice shop-notice" role="alert">{productsResult.error ?? cart.error}</p>}
      {notice && <p className={`notice shop-notice ${notice.type === 'success' ? 'success-notice' : 'error-notice'}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.message}</p>}

      {canManage && <AddProductsPanel products={productsResult.data} cart={cart.data} onAdd={handleAdd} />}

      <div className="car-bottom">
        <section className="car-card car-lines" aria-labelledby="car-lines-title">
          <h2 id="car-lines-title">{canManage ? 'Productos de la venta' : 'Productos del carrito'}</h2>
          <p className="car-lines-sub">{productCount} {productCount === 1 ? 'producto' : 'productos'} · {unitsText(totals.units)}</p>

          {lines.length > 0 ? (
            <>
              <div className="car-table-wrap">
                <table className="car-table car-lines-table">
                  <thead><tr><th scope="col">Producto / variante</th><th scope="col">Precio unit.</th><th scope="col">Cantidad</th><th scope="col">Subtotal</th><th scope="col">Acción</th></tr></thead>
                  <tbody>{lines.map((line) => <LineRow key={line.key} line={line} onChange={handleChange} onRemove={handleRemove} />)}</tbody>
                </table>
              </div>
              <p className={`car-banner ${allValid ? '' : 'car-banner-error'}`} role={allValid ? undefined : 'alert'}>
                {allValid ? 'Cantidades dentro del stock disponible por variante.' : 'Hay productos con cantidades que superan el stock disponible. Ajústalas o quítalos para continuar.'}
              </p>
            </>
          ) : (
            <div className="car-empty">
              <p>{canManage ? 'La venta aún no tiene productos.' : 'Tu carrito está vacío.'}</p>
              {!canManage && <button className="button button-outline" onClick={() => onNavigate('catalog')}>Ir al catálogo</button>}
            </div>
          )}
        </section>

        <aside className="car-card car-summary" aria-labelledby="car-summary-title">
          <h2 id="car-summary-title">Resumen de {noun}</h2>
          <p className="car-lines-sub">{canManage ? 'Venta presencial · En curso' : 'Compra en línea · Simulada'}</p>
          <dl>
            <div><dt>Artículos</dt><dd>{unitsText(totals.units)}</dd></div>
            <div><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
            <div><dt>Impuesto (13%)</dt><dd>{formatPrice(totals.tax)}</dd></div>
          </dl>
          <p className="car-total"><span>Total</span><strong>{formatPrice(totals.total)}</strong></p>
          <p className="car-note">Valores en colones costarricenses (CRC)</p>
          <button className="button button-primary" disabled={lines.length === 0 || !allValid} onClick={() => onNavigate('payment')}>Continuar al pago</button>
          <button className="button button-outline" disabled={lines.length === 0} onClick={handleClear}>{canManage ? 'Cancelar venta' : 'Vaciar carrito'}</button>
        </aside>
      </div>

      <p className="car-footer">BellasBoutique · {canManage ? 'Venta presencial atendida por el equipo de tienda.' : 'Compra simulada, sin cobros reales.'}</p>
    </div>
  )
}

export default Carrito
