import { useState } from 'react'
import type { AccountUser } from '../../types/account'
import type { Invoice } from '../../types/invoice'
import { loadInvoices } from '../../utils/invoiceStorage'
import './HistorialCompras.css'

interface HistorialVentasProps {
  currentUser: AccountUser
}

function money(value: number) {
  return value.toLocaleString('es-CO', {
    style: 'currency', currency: 'COP', maximumFractionDigits: 0,
  })
}

function HistorialVentas({ currentUser }: HistorialVentasProps) {
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('all')
  const [order, setOrder] = useState('recent')
  const [selected, setSelected] = useState<Invoice | null>(null)
  const [data] = useState(() => {
    try {
      return { invoices: loadInvoices(), error: '' }
    } catch {
      return { invoices: [] as Invoice[], error: 'No se pudieron leer las facturas guardadas.' }
    }
  })

  const sales = data.invoices.filter(invoice => {
    if (currentUser.role === 'Administrador') return true
    return currentUser.role === 'Editor' && invoice.sellerId === currentUser.id
  })
  const search = query.trim().toLowerCase()
  const filtered = sales.filter(invoice => {
    const matchesSearch = invoice.id.toLowerCase().includes(search) ||
      invoice.clientName.toLowerCase().includes(search) ||
      invoice.items.some(item => `${item.name} ${item.code}`.toLowerCase().includes(search))
    if (!matchesSearch) return false
    if (period === 'all') return true

    const date = new Date(invoice.date)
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
      <p>{filtered.length} facturas encontradas · Precios en COP</p>
      {data.error && <p role="alert">{data.error}</p>}
      {!data.error && filtered.length === 0 && <article>No se encontraron ventas.</article>}
      {filtered.map(invoice => (
        <article className="purchase-card" key={invoice.id}>
          <div>
            <h2>Factura {invoice.id}</h2>
            <p>Cliente: {invoice.clientName}</p>
            <p>{new Date(invoice.date).toLocaleDateString('es-CO')} · {invoice.items.reduce((sum, item) => sum + item.quantity, 0)} unidades</p>
            <div className="invoice-table">
              <table>
                <thead><tr><th>Producto / Código</th><th>Cant.</th><th>Importe</th></tr></thead>
                <tbody>
                  {invoice.items.map(item => (
                    <tr key={item.code}>
                      <td>{item.name}<small>{item.code}</small></td>
                      <td>{item.quantity}</td>
                      <td>{money(item.price * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="purchase-summary">
            <span>Total de la factura</span>
            <strong>{money(invoice.total)} COP</strong>
            <p>Incluye {money(invoice.tax)} de impuesto (13%).</p>
            <button className="invoice-primary" onClick={() => setSelected(invoice)}>Ver factura →</button>
          </div>
        </article>
      ))}
      {selected && (
        <div className="invoice-overlay" onClick={() => setSelected(null)}>
          <article className="purchase-detail" role="dialog" aria-modal="true" aria-label="Detalle de factura" onClick={event => event.stopPropagation()}>
            <h2>Factura {selected.id}</h2>
            <p>{selected.clientName} · {new Date(selected.date).toLocaleDateString('es-CO')}</p>
            {selected.items.map(item => (
              <div className="invoice-line" key={item.code}>
                <span>{item.name} × {item.quantity}</span><span>{money(item.price * item.quantity)}</span>
              </div>
            ))}
            <div className="invoice-line"><span>Subtotal</span><span>{money(selected.subtotal)}</span></div>
            <div className="invoice-line"><span>Impuesto (13%)</span><span>{money(selected.tax)}</span></div>
            <div className="invoice-total">Total<strong>{money(selected.total)} COP</strong></div>
            <button autoFocus className="invoice-primary" onClick={() => setSelected(null)} onKeyDown={event => { if (event.key === 'Escape') setSelected(null) }}>Cerrar</button>
          </article>
        </div>
      )}
    </section>
  )
}

export default HistorialVentas
