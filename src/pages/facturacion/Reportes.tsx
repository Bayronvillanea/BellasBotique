import { useProducts } from '../../hooks/useProducts'
import { getStockLevel } from '../../types/product'
import { formatPrice as money } from '../../types/product'
import { useState } from 'react'
import type { Invoice } from '../../types/invoice'
import { loadInvoices } from '../../utils/invoiceStorage'
import './Reportes.css'

interface ProductReport {
  code: string
  name: string
  quantity: number
  amount: number
}



function Reportes() {
  const [catalog] = useProducts()
  const [category, setCategory] = useState('')
  const categories = [...new Set([...catalog.data.map(product => product.category)])]
  const [period, setPeriod] = useState('month')
  const [data] = useState(() => {
    try {
      return { invoices: loadInvoices(), error: '' }
    } catch {
      return { invoices: [] as Invoice[], error: 'No se pudieron leer las facturas.' }
    }
  })
  const now = new Date()
  const periodInvoices = data.invoices.filter(invoice => {
    const date = new Date(invoice.date)
    if (period === 'all') return true
    if (period === 'today') return date.toDateString() === now.toDateString()
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  })
  const invoices = periodInvoices.map(invoice => ({ ...invoice, items: invoice.items.filter(item => !category || (item.category || catalog.data.find(product => product.code === item.code)?.category) === category) })).filter(invoice => invoice.items.length > 0)
  const products: ProductReport[] = []
  for (const invoice of invoices) {
    for (const item of invoice.items) {
      const product = products.find(product => product.code === item.code)
      if (product) {
        product.quantity += item.quantity
        product.amount += item.price * item.quantity
      } else {
        products.push({ code: item.code, name: item.name, quantity: item.quantity, amount: item.price * item.quantity })
      }
    }
  }
  products.sort((a, b) => b.quantity - a.quantity)
  const total = invoices.reduce((sum, invoice) => {
    if (!category) return sum + invoice.total
    const subtotal = invoice.items.reduce((amount, item) => amount + item.price * item.quantity, 0)
    return sum + subtotal + Math.round(subtotal * 0.13)
  }, 0)
  const lowStock = catalog.data.filter(product => product.status === 'Activo' && getStockLevel(product.stock) !== 'sufficient' && (!category || product.category === category))
  const units = products.reduce((sum, product) => sum + product.quantity, 0)

  function exportReport() {
    const rows = [
      ['Periodo', period], ['Categoría', category || 'Todas'],
      ['Facturas', invoices.length], ['Total facturado CRC', total], ['Unidades', units],
      ['Código', 'Producto', 'Unidades', 'Subtotal CRC'],
      ...products.map(product => [product.code, product.name, product.quantity, product.amount]),
      ['Inventario bajo o agotado'], ['Código', 'Producto', 'Existencias'],
      ...lowStock.map(product => [product.code, product.name, product.stock]),
    ]
    const csv = rows.map(row => row.map(value => {
      const cell = String(value)
      const safe = typeof value === 'string' && /^[=+\-@\t\r\n]/.test(cell) ? "'" + cell : cell
      return '"' + safe.replaceAll('"', '""') + '"'
    }).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'reporte-ventas.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="invoice-page reports-page">
      <h1>Reportes administrativos</h1>
      <p>Consulta el rendimiento de las ventas de la boutique.</p>
      {data.error && <p role="alert">{data.error}</p>}
      <article className="report-filters">
        <label>Período
          <select value={period} onChange={event => setPeriod(event.target.value)}>
            <option value="today">Hoy</option>
            <option value="month">Este mes</option>
            <option value="all">Todo el historial</option>
          </select>
        </label>
        <label>Categoría
          <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">Todas</option>
            {categories.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <button className="invoice-primary" disabled={!!data.error || !!catalog.error} onClick={exportReport}>Exportar CSV</button>
      </article>
      <div className="report-metrics">
        <article><p>Total facturado (CRC)</p><h2>{money(total)}</h2></article>
        <article><p>{category ? "Facturas con la categoría" : "Facturas emitidas"}</p><h2>{invoices.length}</h2></article>
        <article><p>Unidades vendidas</p><h2>{units}</h2></article>
      </div>
      <article>
        <h2>Productos más vendidos</h2>
        {products.length === 0 ? <p>No hay ventas en este período.</p> : (
          <div className="invoice-table">
            <table>
              <thead><tr><th>Código</th><th>Producto</th><th>Unidades</th><th>Subtotal (CRC)</th></tr></thead>
              <tbody>
                {products.map(product => (
                  <tr key={product.code}>
                    <td>{product.code}</td><td>{product.name}</td>
                    <td>{product.quantity}</td><td>{money(product.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
      <article>
        <h2>Inventario bajo</h2>
        {catalog.error ? <p role="alert">{catalog.error}</p> : lowStock.length === 0 ? <p>No hay productos con inventario bajo.</p> : lowStock.map(product => (
          <div className="invoice-line" key={product.id}><span>{product.name}</span><strong>{product.stock} unidades</strong></div>
        ))}
      </article>
    </section>
  )
}

export default Reportes
