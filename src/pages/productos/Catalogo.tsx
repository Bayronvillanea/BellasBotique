import { useState } from 'react'
import './ShopPage.css'
import './Catalogo.css'
import { useProducts } from '../../hooks/useProducts'
import { PRODUCT_CATEGORIES, findVariant, formatPrice, getProductStockLevel, getStockLevel, pickDefaultVariant, pickVariantForColor } from '../../types/product'
import type { Product, ShopView, StockLevel, VariantChoice } from '../../types/product'
import { addToCart, updateProduct } from '../../utils/shopStorage'

const PAGE_SIZE = 6

type AvailabilityFilter = 'all' | StockLevel | 'inactive'

interface Notice {
  type: 'success' | 'error'
  message: string
  showCartLink?: boolean
}

interface CatalogoProps {
  /** true para el personal de la tienda (Administrador y Editor); false para clientes. */
  canManage: boolean
  onNavigate: (view: ShopView, productId?: string) => void
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function matchesAvailability(product: Product, filter: AvailabilityFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'inactive') return product.status === 'Inactivo'
  return product.status === 'Activo' && getProductStockLevel(product) === filter
}

function listText(values: string[]): string {
  return values.length > 0 ? values.join(' · ') : '—'
}

/** Texto de existencias; con variantes elegidas se pasa el stock de esa variante. */
function stockText(product: Product, stock: number = product.stock): string {
  const units = `${stock} ${stock === 1 ? 'unidad' : 'unidades'}`
  if (product.status === 'Inactivo') return `${units} · De baja`
  const level = getStockLevel(stock)
  if (level === 'low') return `${units} · Stock bajo`
  if (level === 'out') return `${units} · Agotado`
  return units
}

/** Números de página a mostrar; 'gap' representa un salto (…). */
function getPageNumbers(current: number, total: number): (number | 'gap')[] {
  const wanted = total <= 7
    ? Array.from({ length: total }, (_, index) => index + 1)
    : [...new Set([1, current - 1, current, current + 1, total])].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b)

  return wanted.flatMap((page, index) => (index > 0 && page - wanted[index - 1] > 1 ? ['gap' as const, page] : [page]))
}

function ProductImage({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false)

  if (!product.image || failed) return <div className="cat-image-empty">Sin imagen</div>
  return <img src={product.image} alt={product.name} loading="lazy" onError={() => setFailed(true)} />
}

interface ProductCardProps {
  product: Product
  canManage: boolean
  onViewDetails: (product: Product) => void
  onEdit: (product: Product) => void
  onToggleStatus: (product: Product) => void
  onAddToCart: (product: Product, variant?: VariantChoice) => void
}

function ProductCard({ product, canManage, onViewDetails, onEdit, onToggleStatus, onAddToCart }: ProductCardProps) {
  const variants = product.variants ?? []
  const [choice, setChoice] = useState<VariantChoice | null>(null)
  // Variante elegida; los productos sin variantes guardadas se agregan como antes.
  const current = variants.length > 0 ? (choice ? findVariant(variants, choice.color, choice.size) : undefined) ?? pickDefaultVariant(variants) : undefined
  const colors = [...new Set(variants.map((variant) => variant.color))]
  const sizeOptions = current ? variants.filter((variant) => variant.color === current.color) : []
  const showColor = colors.some(Boolean)
  const showSize = variants.some((variant) => Boolean(variant.size))

  const stock = current ? current.stock : product.stock
  const inactive = product.status === 'Inactivo'
  const soldOut = getStockLevel(stock) === 'out'
  const canAdd = !inactive && !soldOut

  let addLabel = canManage ? 'Agregar a venta' : 'Agregar al carrito'
  if (inactive) addLabel = 'Producto dado de baja'
  else if (soldOut && current && product.stock > 0) addLabel = 'Variante agotada'
  else if (soldOut) addLabel = canManage ? 'Sin stock para venta' : 'Sin stock disponible'

  return (
    <article className={`cat-card ${inactive ? 'cat-card-inactive' : ''}`}>
      <div className="cat-image">
        <ProductImage key={product.image} product={product} />
        <span className="cat-chip">{product.category}</span>
      </div>
      <h2>{product.name}</h2>
      <p className="cat-code">Código: {product.code}</p>
      <div className="cat-price-row">
        <strong>{formatPrice(product.price)}</strong>
        <span>{stockText(product, stock)}</span>
      </div>
      {current && (showColor || showSize) ? (
        <div className="cat-variants">
          {showColor && (
            <label className="cat-variant-field">
              <span>Color</span>
              <select
                value={current.color}
                onChange={(event) => {
                  const next = pickVariantForColor(variants, event.target.value)
                  if (next) setChoice({ color: next.color, size: next.size })
                }}
              >
                {colors.map((color) => {
                  const out = variants.filter((variant) => variant.color === color).every((variant) => variant.stock <= 0)
                  return <option key={color} value={color}>{`${color || '—'}${out ? ' (agotado)' : ''}`}</option>
                })}
              </select>
            </label>
          )}
          {showSize && (
            <label className="cat-variant-field">
              <span>Talla</span>
              <select value={current.size} onChange={(event) => setChoice({ color: current.color, size: event.target.value })}>
                {sizeOptions.map((variant, index) => (
                  <option key={`${variant.size}-${index}`} value={variant.size}>{`${variant.size || '—'}${variant.stock <= 0 ? ' (agotado)' : ''}`}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      ) : (
        <>
          <p className="cat-meta">Tallas: {listText(product.sizes)}</p>
          <p className="cat-meta">Colores: {listText(product.colors)}</p>
        </>
      )}
      <div className="cat-actions">
        <button className="text-button" onClick={() => onViewDetails(product)}>Ver detalles</button>
        {canManage && <button className="text-button" onClick={() => onEdit(product)}>Editar</button>}
        {canManage && (
          <button className="text-button" onClick={() => onToggleStatus(product)}>{inactive ? 'Reactivar' : 'Dar de baja'}</button>
        )}
      </div>
      <button className="button button-primary cat-add" disabled={!canAdd} onClick={() => onAddToCart(product, current ? { color: current.color, size: current.size } : undefined)}>
        {canAdd && <span aria-hidden="true">+</span>} {addLabel}
      </button>
    </article>
  )
}

function Catalogo({ canManage, onNavigate }: CatalogoProps) {
  const [result, setResult] = useProducts()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState<AvailabilityFilter>('all')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<Notice | null>(null)

  // Los clientes solo ven productos activos; el personal también ve los dados de baja.
  const products = canManage ? result.data : result.data.filter((product) => product.status === 'Activo')
  const categories = [...new Set([...PRODUCT_CATEGORIES, ...products.map((product) => product.category)])]
  const query = normalize(search.trim())
  const filtered = products.filter(
    (product) =>
      (query === '' || normalize(`${product.name} ${product.code}`).includes(query)) &&
      (category === '' || product.category === category) &&
      matchesAvailability(product, availability),
  )
  const hasFilters = query !== '' || category !== '' || availability !== 'all'

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visibleProducts = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function clearFilters() {
    setSearch('')
    setCategory('')
    setAvailability('all')
    setPage(1)
  }

  function handleAddToCart(product: Product, variant?: VariantChoice) {
    const added = addToCart(product, 1, variant)
    setNotice({ type: added.ok ? 'success' : 'error', message: added.message, showCartLink: added.ok })
  }

  function handleToggleStatus(product: Product) {
    const deactivating = product.status === 'Activo'
    if (deactivating && !window.confirm(`¿Dar de baja "${product.name}"? Dejará de estar disponible para la venta.`)) return

    const updated = updateProduct(product.id, { status: deactivating ? 'Inactivo' : 'Activo' })
    if (updated.error) {
      setNotice({ type: 'error', message: updated.error })
      return
    }
    setResult(updated)
    setNotice({ type: 'success', message: deactivating ? `${product.name} se dio de baja.` : `${product.name} se reactivó.` })
  }

  const cartView: ShopView = canManage ? 'sale' : 'cart'

  return (
    <div className="page-content shop-page shop-catalog">
      <div className="page-heading">
        <div>
          <h1>Catálogo de productos</h1>
          <p>Encuentra productos y consulta su disponibilidad para la venta en tienda.</p>
        </div>
        {canManage && (
          <button className="button button-primary" onClick={() => onNavigate('product-new')}>
            <span aria-hidden="true">+</span> Registrar producto
          </button>
        )}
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

      <form className="cat-filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="cat-field">
          <span>Buscar producto</span>
          <input
            type="search"
            placeholder="Buscar por nombre o código..."
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
        </label>
        <label className="cat-field">
          <span>Categoría</span>
          <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }}>
            <option value="">Todas las categorías</option>
            {categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="cat-field">
          <span>Disponibilidad</span>
          <select value={availability} onChange={(event) => { setAvailability(event.target.value as AvailabilityFilter); setPage(1) }}>
            <option value="all">Todos los estados</option>
            <option value="sufficient">Stock suficiente</option>
            <option value="low">Stock bajo</option>
            <option value="out">Agotado</option>
            {canManage && <option value="inactive">De baja</option>}
          </select>
        </label>
      </form>

      <p className="cat-caption">Productos del catálogo · Precios en CRC</p>

      {visibleProducts.length > 0 ? (
        <section className="cat-grid" aria-label="Productos">
          {visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              canManage={canManage}
              onViewDetails={(selected) => onNavigate('product-detail', selected.id)}
              onEdit={(selected) => onNavigate('product-new', selected.id)}
              onToggleStatus={handleToggleStatus}
              onAddToCart={handleAddToCart}
            />
          ))}
        </section>
      ) : (
        <div className="cat-empty">
          {hasFilters ? (
            <>
              <p>No se encontraron productos con esos filtros.</p>
              <button className="button button-outline" onClick={clearFilters}>Limpiar filtros</button>
            </>
          ) : (
            <>
              <p>Aún no hay productos registrados en el catálogo.</p>
              {canManage && <button className="button button-outline" onClick={() => onNavigate('product-new')}>Registrar producto</button>}
            </>
          )}
        </div>
      )}

      {visibleProducts.length > 0 && (
        <nav className="cat-pagination" aria-label="Paginación del catálogo">
          <span className="cat-page-info">{PAGE_SIZE} productos por página</span>
          <div className="cat-page-controls">
            <button className="button button-outline cat-page-prev" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
              Anterior
            </button>
            {getPageNumbers(currentPage, totalPages).map((item, index) =>
              item === 'gap' ? (
                <span className="cat-page-gap" key={`gap-${index}`} aria-hidden="true">…</span>
              ) : (
                <button
                  key={item}
                  className={`button button-outline cat-page-number ${item === currentPage ? 'cat-page-active' : ''}`}
                  aria-current={item === currentPage ? 'page' : undefined}
                  aria-label={`Página ${item}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              ),
            )}
            <button className="button button-outline cat-page-next" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>
              Siguiente <span aria-hidden="true">→</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  )
}

export default Catalogo
