import { useProducts } from '../../hooks/useProducts'
import { formatPrice as money } from '../../types/product'
import { useState } from 'react'
import type { AccountUser } from '../../types/account'
import type { Invoice, InvoiceItem } from '../../types/invoice'
import { loadInvoices, saveInvoice } from '../../utils/invoiceStorage'

interface FacturaProps {
  users: AccountUser[]
  currentUser: AccountUser
}




function Factura({ users, currentUser }: FacturaProps) {
  const [catalog] = useProducts()
  const products = catalog.data.filter(product => product.status === 'Activo' && product.stock > 0)
  const [clientId, setClientId] = useState('')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<InvoiceItem[]>([])
  const [created, setCreated] = useState<Invoice | null>(null)
  const [error, setError] = useState('')

  const clients = users.filter(user => user.role === 'Lector' && user.status === 'Activo')
  const client = clients.find(user => user.id === clientId)
  const filteredProducts = products.filter(product => {
    const description = `${product.name} ${product.code}`.toLowerCase()
    return description.includes(query.toLowerCase())
  })

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = Math.round(subtotal * 0.13)
  const total = subtotal + tax
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0)

  function addProduct(code: string) {
    const product = products.find(product => product.code === code)
    if (!product) return

    setItems(previousItems => {
      const existingProduct = previousItems.find(item => item.code === code)
      if (!existingProduct) {
        return [...previousItems, { code: product.code, name: product.name, price: product.price, category: product.category, quantity: 1 }]
      }

      return previousItems.map(item => {
        if (item.code === code) {
          return { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
        }
        return item
      })
    })
    setQuery('')
  }

  function changeQuantity(code: string, value: string) {
    let quantity = Math.floor(Number(value) || 1)
    if (quantity < 1) quantity = 1
    const product = products.find(product => product.code === code)
    if (product && quantity > product.stock) quantity = product.stock

    setItems(previousItems => previousItems.map(item => {
      if (item.code === code) {
        return { ...item, quantity }
      }
      return item
    }))
  }

  function removeProduct(code: string) {
    setItems(previousItems => previousItems.filter(item => item.code !== code))
  }

  function generateInvoice() {
    if (!client || items.length === 0 || currentUser.role === 'Lector') return

    try {
      const year = new Date().getFullYear()
      const existingInvoices = loadInvoices()
      let number = existingInvoices.length + 1
      let invoiceId = `BB-FAC-${year}-${String(number).padStart(6, '0')}`

      // Verificar que el número de factura no esté repetido.
      while (existingInvoices.some(invoice => invoice.id === invoiceId)) {
        number++
        invoiceId = `BB-FAC-${year}-${String(number).padStart(6, '0')}`
      }

      const invoice: Invoice = {
        id: invoiceId,
        clientId: client.id,
        clientName: `${client.firstName} ${client.lastName}`,
        sellerId: currentUser.id,
        date: new Date().toISOString(),
        items,
        subtotal,
        tax,
        total,
      }

      saveInvoice(invoice)
      setCreated(invoice)
      setItems([])
      setClientId('')
      setError('')
    } catch {
      setError('No se pudo guardar la factura.')
    }
  }

  if (currentUser.role === 'Lector') {
    return <p>No tienes permiso para generar facturas.</p>
  }

  return (
    <section className="invoice-page">
      <h1>Generación de facturas digitales.</h1>
      <p>Asocia un cliente, agrega los productos y revisa los importes antes de generar la factura.</p>

      <div className="invoice-grid">
        <div>
          <article>
            <h2>Cliente de la factura</h2>
            <label>
              Cliente *
              <select value={clientId} onChange={event => setClientId(event.target.value)}>
                <option value="">Seleccionar cliente</option>
                {clients.map(user => (
                  <option key={user.id} value={user.id}>
                    {user.firstName} {user.lastName}
                  </option>
                ))}
              </select>
            </label>
            {client && <p>Correo electrónico: {client.email}</p>}
          </article>

          <article>
            <h2>Productos de la compra</h2>
            {catalog.error && <p role="alert">{catalog.error}</p>}
            {!catalog.error && products.length === 0 && <p>No hay productos disponibles.</p>}
            <input
              aria-label="Buscar producto"
              placeholder="Buscar por nombre o código"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />

            {filteredProducts.map(product => (
              <div className="invoice-line" key={product.code}>
                <span>{product.name} · {money(product.price)}</span>
                <button onClick={() => addProduct(product.code)}>+ Agregar</button>
              </div>
            ))}

            <div className="invoice-table">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Precio unit.</th>
                    <th>Cant.</th>
                    <th>Importe</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={item.code}>
                      <td>{item.name}</td>
                      <td>{money(item.price)}</td>
                      <td>
                        <input
                          aria-label={`Cantidad de ${item.name}`}
                          type="number"
                          min="1"
                          max="999"
                          value={item.quantity}
                          onChange={event => changeQuantity(item.code, event.target.value)}
                        />
                      </td>
                      <td>{money(item.price * item.quantity)}</td>
                      <td>
                        <button
                          aria-label={`Eliminar ${item.name}`}
                          onClick={() => removeProduct(item.code)}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{totalUnits} unidades en la compra.</p>
          </article>
        </div>

        <article>
          <h2>Resumen de la factura</h2>
          <p>ID único de factura: Se asigna al generar</p>
          <p>Fecha de emisión: {new Date().toLocaleDateString('es-CR')}</p>
          <div className="invoice-line">
            <span>Subtotal</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <div className="invoice-line">
            <span>Impuesto (13%)</span>
            <strong>{money(tax)}</strong>
          </div>
          <div className="invoice-total">
            Total de la compra<strong>{money(total)} CRC</strong>
          </div>
          <button
            className="invoice-primary"
            disabled={!client || items.length === 0}
            onClick={generateInvoice}
          >
            Generar factura
          </button>
          {error && <p role="alert">{error}</p>}
        </article>
      </div>

      {created && (
        <div className="invoice-overlay">
          <article role="dialog" aria-modal="true" aria-label="Factura generada">
            <h2>Factura generada correctamente</h2>
            <p>{created.id}</p>
            <p>{created.clientName}</p>
            <strong>Total: {money(created.total)} CRC</strong>
            <button className="invoice-primary" onClick={() => setCreated(null)}>
              Entendido
            </button>
          </article>
        </div>
      )}
    </section>
  )
}

export default Factura
