import './ShopPage.css'
import './Dashboard.css'
import { LOW_STOCK_LIMIT, summarizeInventory } from '../../types/product'
import type { ShopView } from '../../types/product'
import { useProducts } from '../../hooks/useProducts'

interface DashboardProps {
  onNavigate: (view: ShopView) => void
}

interface QuickLink {
  view: ShopView
  title: string
  description: string
  action: string
}

const quickLinks: QuickLink[] = [
  { view: 'catalog', title: 'Catálogo', description: 'Consulta prendas, calzado\ny accesorios.', action: 'Abrir catálogo' },
  { view: 'product-new', title: 'Registrar producto', description: 'Agrega un producto nuevo\na la boutique.', action: 'Registrar producto' },
  { view: 'sale', title: 'Nueva venta', description: 'Registra una venta\nen la tienda.', action: 'Iniciar venta' },
]

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function percentage(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0
}

function Dashboard({ onNavigate }: DashboardProps) {
  const [result] = useProducts()
  const summary = summarizeInventory(result.data)
  const needAttention = summary.low + summary.out

  return (
    <div className="page-content shop-page shop-dashboard">
      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Consulta el inventario y accede a las tareas de tu boutique.</p>
        </div>
        <button className="button button-primary" onClick={() => onNavigate('sale')}>
          <span aria-hidden="true">+</span> Nueva venta
        </button>
      </div>

      {result.error && <p className="notice error-notice shop-notice" role="alert">{result.error}</p>}
      {!result.error && summary.total === 0 && (
        <p className="notice local-notice shop-notice">
          Aún no hay productos registrados. Registra el primero para ver el resumen de tu inventario.{' '}
          <button className="text-button" onClick={() => onNavigate('product-new')}>Registrar producto</button>
        </p>
      )}

      <section className="dash-stats" aria-label="Indicadores del inventario">
        <article className="dash-stat">
          <span>Productos disponibles</span>
          <strong>{summary.available}</strong>
          <small>Incluye {countLabel(summary.low, 'producto', 'productos')} con stock bajo.</small>
        </article>
        <article className="dash-stat">
          <span>Stock bajo</span>
          <strong>{summary.low}</strong>
          <small>Productos con 1 a {LOW_STOCK_LIMIT} unidades.</small>
        </article>
        <article className="dash-stat">
          <span>Agotados</span>
          <strong>{summary.out}</strong>
          <small>Productos sin unidades disponibles.</small>
        </article>
      </section>

      <div className="dash-overview">
        <section className="panel dash-summary">
          <h2>Resumen del inventario</h2>
          <p>{countLabel(summary.total, 'producto registrado', 'productos registrados')} en la boutique.</p>
          <div
            className="dash-bar"
            role="img"
            aria-label={`Stock suficiente: ${summary.sufficient}. Stock bajo: ${summary.low}. Agotados: ${summary.out}.`}
          >
            <span className="dash-bar-ok" style={{ width: `${percentage(summary.sufficient, summary.total)}%` }} />
            <span className="dash-bar-low" style={{ width: `${percentage(summary.low, summary.total)}%` }} />
            <span className="dash-bar-out" style={{ width: `${percentage(summary.out, summary.total)}%` }} />
          </div>
          <dl className="dash-legend">
            <div className="dash-legend-ok"><dt>Stock suficiente</dt><dd>{summary.sufficient}</dd></div>
            <div className="dash-legend-low"><dt>Stock bajo</dt><dd>{summary.low}</dd></div>
            <div className="dash-legend-out"><dt>Agotados</dt><dd>{summary.out}</dd></div>
          </dl>
          <small className="dash-note">Disponible = stock suficiente + stock bajo.</small>
        </section>

        <aside className="dash-review">
          <h2>Por revisar</h2>
          <p>
            {needAttention === 0
              ? 'No hay productos que necesiten atención.'
              : `${countLabel(needAttention, 'producto necesita', 'productos necesitan')} atención.`}
          </p>
          <strong>{summary.low} con stock bajo</strong>
          <p>Revisa las unidades antes de vender.</p>
          <strong>{countLabel(summary.out, 'agotado', 'agotados')}</strong>
          <button className="button button-outline full-button" onClick={() => onNavigate('catalog')}>
            Revisar en el catálogo <span aria-hidden="true">→</span>
          </button>
        </aside>
      </div>

      <section aria-labelledby="dash-quick-title">
        <h2 className="dash-section-title" id="dash-quick-title">Accesos rápidos</h2>
        <p className="dash-section-copy">Elige una tarea para continuar.</p>
        <div className="dash-quick-grid">
          {quickLinks.map((link) => (
            <article className="dash-quick-card" key={link.view}>
              <h3>{link.title}</h3>
              <p>{link.description}</p>
              <button className="text-button" onClick={() => onNavigate(link.view)}>
                {link.action} <span aria-hidden="true">→</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      <p className="dash-footer">BellasBotique · Gestión interna de productos, inventario y ventas presenciales.</p>
    </div>
  )
}

export default Dashboard
