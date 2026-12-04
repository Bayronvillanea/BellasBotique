import { formatPrice as money } from '../../types/product'
import { useState } from 'react'
import type { AccountUser } from '../../types/account'
import { entryTitle, loadSalesHistory } from '../../utils/salesHistory'
import type { HistoryEntry } from '../../utils/salesHistory'
import './HistorialCompras.css'

interface HistorialVentasProps {
  currentUser: AccountUser
}

function HistorialVentas({ currentUser }: HistorialVentasProps) {
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('all')
  const [order, setOrder] = useState('recent')
  const [selected, setSelected] = useState<HistoryEntry | null>(null)
  // Ventas registradas (tienda y en línea) más las facturas digitales.
  const [data] = useState(() => {
    const history = loadSalesHistory()
    return { entries: history.entries, error: history.error }
  })

  const sales = data.entries.filter(entry => {
    if (currentUser.role === 'Administrador') return true
    return currentUser.role === 'Editor' && entry.sellerId === currentUser.id
  })
  const search = query.trim().toLowerCase()
  const filtered = sales.filter(entry => {
    const matchesSearch = entry.id.toLowerCase().includes(search) ||
      entry.clientName.toLowerCase().includes(search) ||
      entry.items.some(item => `${item.name} ${item.code}`.toLowerCase().includes(search))
    if (!matchesSearch) return false
    if (period === 'all') return true

    const date = new Date(entry.date)
    const now = new Date()
    if (period === 'month') {
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    }
    return date.toDateString() === now.toDateString()
  })

  filtered.sort((a, b) => {
    const difference = new Date(b.date).getTime() - new Date(a.date).getTime()
    return order === 'recent' ? difference : -difference
  })

  return (
    <section className="invoice-page purchase-page">
      <h1>Historial de ventas</h1>
      <p>Consulta las ventas realizadas y sus facturas.</p>
      <article className="purchase-filters">
        <label>Buscar cliente, factura o producto
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cliente, número de factura o producto" />
        </label>
        <label>Período
          <select value={period} onChange={event => setPeriod(event.target.value)}>
            <option value="all">Todo el historial</option>
            <option value="today">Hoy</option>
            <option value="month">Este mes</option>
          </select>
        </label>
        <label>Ordenar por
          <select value={order} onChange={event => setOrder(event.target.value)}>
            <option value="recent">Más recientes</option>
            <option value="old">Más antiguas</option>
          </select>
        </label>
      </article>
      <h2>{currentUser.role === 'Administrador' ? 'Todas las ventas' : 'Mis ventas'}</h2>
      <p>{filtered.length} {filtered.length === 1 ? 'registro encontrado' : 'registros encontrados'} · Precios en CRC</p>
      {data.error && <p role="alert">{data.error}</p>}
      {!data.error && filtered.length === 0 && <article>No se encontraron ventas.</article>}
      {filtered.map(entry => (
        <article className="purchase-card" key={`${entry.kind}-${entry.id}`}>
          <div>
            <span className="purchase-kind">{entry.kind}</span>
            <h2>{entryTitle(entry)} {entry.id}</h2>
            <p>Cliente: {entry.clientName}</p>
            {entry.sellerName && currentUser.role === 'Administrador' && <p>Vendedor: {entry.sellerName}</p>}
            <p>{new Date(entry.date).toLocaleDateString('es-CR')} · {entry.items.reduce((sum, item) => sum + item.quantity, 0)} unidades{entry.paymentMethod ? ` · Pago: ${entry.paymentMethod}` : ''}</p>
            <div className="invoice-table">
              <table>
                <thead><tr><th>Producto / Código</th><th>Cant.</th><th>Importe</th></tr></thead>
                <tbody>
                  {entry.items.map((item, index) => (
                    <tr key={`${item.code}-${index}`}>
                      <td>{item.name}<small>{[item.code, item.detail].filter(Boolean).join(' · ')}</small></td>
                      <td>{item.quantity}</td>
                      <td>{money(item.price * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="purchase-summary">
            <span>Total</span>
            <strong>{money(entry.total)} CRC</strong>
            <p>Incluye {money(entry.tax)} de impuesto (13%).</p>
            <button className="invoice-primary" onClick={() => setSelected(entry)}>Ver detalle →</button>
          </div>
        </article>
      ))}
      {selected && (
        <div className="invoice-overlay" onClick={() => setSelected(null)}>
          <article className="purchase-detail" role="dialog" aria-modal="true" aria-label="Detalle" onClick={event => event.stopPropagation()}>
            <h2>{entryTitle(selected)} {selected.id}</h2>
            <p>{selected.clientName} · {new Date(selected.date).toLocaleDateString('es-CR')}</p>
            {selected.items.map((item, index) => (
              <div className="invoice-line" key={`${item.code}-${index}`}>
                <span>{item.name}{item.detail ? ` (${item.detail})` : ''} × {item.quantity}</span><span>{money(item.price * item.quantity)}</span>
              </div>
            ))}
            <div className="invoice-line"><span>Subtotal</span><span>{money(selected.subtotal)}</span></div>
            <div className="invoice-line"><span>Impuesto (13%)</span><span>{money(selected.tax)}</span></div>
            <div className="invoice-total">Total<strong>{money(selected.total)} CRC</strong></div>
            <button autoFocus className="invoice-primary" onClick={() => setSelected(null)} onKeyDown={event => { if (event.key === 'Escape') setSelected(null) }}>Cerrar</button>
          </article>
        </div>
      )}
    </section>
  )
}

export default HistorialVentas
