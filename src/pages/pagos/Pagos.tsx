import { useRef, useState } from 'react'
import '../productos/ShopPage.css'
import './Pagos.css'
import { useProducts } from '../../hooks/useProducts'
import type { AccountUser, NewAccountInput } from '../../types/account'
import { calculateTotals, resolveCartLines, variantLabel } from '../../types/cart'
import type { Order, PaymentMethod } from '../../types/cart'
import { formatPrice, parseAmount } from '../../types/product'
import type { Product, ShopView } from '../../types/product'
import { completePurchase, createOrderId, loadCart, loadProducts } from '../../utils/shopStorage'

interface PagosProps {
  /** true para el personal de la tienda (venta presencial); false para clientes. */
  canManage: boolean
  /** Usuario con la sesión activa: queda registrado como vendedor (tienda) o como cliente (compra en línea). */
  currentUser: AccountUser
  /** Cuentas de la tienda; los clientes (rol Lector) se pueden elegir para la factura digital. */
  clients: AccountUser[]
  /** Crea una cuenta de cliente. Devuelve el usuario creado o el motivo del error. */
  onCreateClient: (input: NewAccountInput) => { user: AccountUser | null; error: string | null }
  onNavigate: (view: ShopView) => void
}

interface MethodOption {
  method: PaymentMethod
  description: string
}

interface SummaryLine {
  key: string
  product: Product | undefined
  name: string
  detail: string
  quantity: number
  unitPrice: number
  subtotal: number
}

const staffMethods: MethodOption[] = [
  { method: 'Efectivo', description: 'Recibe el dinero y verifica\nel vuelto antes de confirmar.' },
  { method: 'Tarjeta', description: 'Simulación: valida el cobro\naprobado en el datáfono.' },
  { method: 'SINPE', description: 'Simulación: verifica la recepción\ndel pago en la cuenta de la tienda.' },
  { method: 'Transferencia bancaria', description: 'Simulación: verifica el abono\ny la referencia en la cuenta.' },
]

const clientMethods: MethodOption[] = [
  { method: 'Tarjeta', description: 'Simulación: no se solicitan\nni se guardan datos de tarjeta.' },
  { method: 'SINPE', description: 'Simulación: no se realiza\nningún movimiento de dinero.' },
  { method: 'Transferencia bancaria', description: 'Simulación: no se solicitan\ndatos bancarios.' },
]

const methodTitles: Record<PaymentMethod, string> = {
  Efectivo: 'Pago en efectivo',
  Tarjeta: 'Pago con tarjeta',
  SINPE: 'Pago con SINPE',
  'Transferencia bancaria': 'Pago por transferencia bancaria',
}

function unitsText(units: number): string {
  return `${units} ${units === 1 ? 'unidad' : 'unidades'}`
}

function Thumb({ product }: { product: Product | undefined }) {
  const [failed, setFailed] = useState(false)
  if (!product || !product.image || failed) return <span className="pag-thumb" aria-hidden="true" />
  return <img className="pag-thumb" src={product.image} alt="" loading="lazy" onError={() => setFailed(true)} />
}

const MAX_CLIENT_RESULTS = 5

function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function fullName(user: Pick<AccountUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim()
}

/** Contraseña temporal para un cliente creado desde la venta. */
function createTempPassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const values = crypto.getRandomValues(new Uint32Array(8))
  return `BB-${Array.from(values, (value) => chars.charAt(value % chars.length)).join('')}`
}

interface InvoiceClientPickerProps {
  clients: AccountUser[]
  selected: AccountUser | null
  onSelect: (client: AccountUser | null) => void
  onCreateClient: PagosProps['onCreateClient']
}

/** Buscador de clientes para la factura digital, con la opción de crear un cliente nuevo. */
function InvoiceClientPicker({ clients, selected, onSelect, onCreateClient }: InvoiceClientPickerProps) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '' })
  const [formError, setFormError] = useState('')
  const [tempPassword, setTempPassword] = useState('')

  if (selected) {
    return (
      <div className="pag-invoice-body">
        <div className="pag-client-selected">
          <div><strong>{fullName(selected)}</strong><small>{selected.email}</small></div>
          <button type="button" className="text-button" onClick={() => { onSelect(null); setTempPassword('') }}>Cambiar cliente</button>
        </div>
        {tempPassword && (
          <p className="pag-client-note" role="status">
            Cliente creado. Contraseña temporal: <strong>{tempPassword}</strong>. Entrégasela al cliente; podrá cambiarla en «Información personal».
          </p>
        )}
        <p className="pag-client-note">La factura quedará en el historial de compras del cliente.</p>
      </div>
    )
  }

  const search = normalizeText(query.trim())
  const matches = clients
    .filter((client) => search === '' || normalizeText(`${fullName(client)} ${client.email}`).includes(search))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
  const shown = matches.slice(0, MAX_CLIENT_RESULTS)

  function handleCreate() {
    const firstName = form.firstName.trim()
    const lastName = form.lastName.trim()
    const email = form.email.trim()
    if (!firstName || !lastName) {
      setFormError('Ingresa el nombre y el apellido del cliente.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setFormError('Ingresa un correo electrónico válido.')
      return
    }

    const password = createTempPassword()
    const result = onCreateClient({ firstName, lastName, email, password })
    if (!result.user) {
      setFormError(result.error ?? 'No se pudo crear el cliente.')
      return
    }
    onSelect(result.user)
    setTempPassword(password)
    setCreating(false)
    setForm({ firstName: '', lastName: '', email: '' })
    setFormError('')
  }

  return (
    <div className="pag-invoice-body">
      <label className="pag-client-search">Buscar cliente
        <input type="search" autoComplete="off" placeholder="Nombre o correo electrónico" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>

      {shown.length > 0 ? (
        <ul className="pag-client-list" aria-label="Clientes">
          {shown.map((client) => (
            <li key={client.id}>
              <div><strong>{fullName(client)}</strong><small>{client.email}</small></div>
              <button type="button" className="button button-outline" onClick={() => onSelect(client)}>Seleccionar</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pag-client-note">No se encontró ningún cliente con esa búsqueda.</p>
      )}
      {matches.length > shown.length && <p className="pag-client-note">Mostrando {shown.length} de {matches.length} clientes. Escribe para filtrar.</p>}

      {!creating ? (
        <button type="button" className="text-button pag-client-new" onClick={() => { setCreating(true); setFormError('') }}>+ Crear cliente nuevo</button>
      ) : (
        <fieldset className="pag-client-form">
          <legend>Cliente nuevo</legend>
          <label>Nombre
            <input type="text" autoComplete="off" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
          </label>
          <label>Apellido
            <input type="text" autoComplete="off" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
          </label>
          <label className="pag-client-wide">Correo electrónico
            <input type="email" autoComplete="off" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          {formError && <p className="pag-client-error pag-client-wide" role="alert">{formError}</p>}
          <div className="pag-client-actions pag-client-wide">
            <button type="button" className="button button-outline" onClick={() => { setCreating(false); setFormError('') }}>Cancelar</button>
            <button type="button" className="button button-primary" onClick={handleCreate}>Crear y seleccionar</button>
          </div>
        </fieldset>
      )}
    </div>
  )
}

type StepState = 'done' | 'current' | 'pending'

function Steps({ confirmed }: { confirmed: boolean }) {
  const steps: { title: string; state: StepState; label: string }[] = [
    { title: 'Productos de la venta', state: 'done', label: 'Revisados' },
    { title: 'Método de pago', state: confirmed ? 'done' : 'current', label: confirmed ? 'Completado' : 'Paso actual' },
    { title: 'Confirmación', state: confirmed ? 'done' : 'pending', label: confirmed ? 'Compra registrada' : 'Pendiente' },
  ]

  return (
    <ol className="pag-steps" aria-label="Progreso de la compra">
      {steps.map((step, index) => (
        <li key={step.title} className={`pag-step pag-step-${step.state}`} aria-current={step.state === 'current' ? 'step' : undefined}>
          <span className="pag-step-mark" aria-hidden="true">{step.state === 'done' ? '✓' : index + 1}</span>
          <span><strong>{step.title}</strong><small>{step.label}</small></span>
          {index < steps.length - 1 && <span className="pag-step-arrow" aria-hidden="true">→</span>}
        </li>
      ))}
    </ol>
  )
}

function Pagos({ canManage, currentUser, clients, onCreateClient, onNavigate }: PagosProps) {
  const [productsResult, setProductsResult] = useProducts()
  const [cart, setCart] = useState(loadCart)
  const methods = canManage ? staffMethods : clientMethods
  const [method, setMethod] = useState<PaymentMethod>(methods[0].method)
  const [received, setReceived] = useState('')
  const [reference, setReference] = useState('')
  const [approved, setApproved] = useState(true)
  const [error, setError] = useState('')
  const [order, setOrder] = useState<Order | null>(null)
  const [orderId] = useState(createOrderId)
  const [wantInvoice, setWantInvoice] = useState(false)
  const [invoiceClient, setInvoiceClient] = useState<AccountUser | null>(null)
  const clientOptions = clients.filter((user) => user.role === 'Lector' && user.status === 'Activo')
  const processing = useRef(false)

  const resolved = resolveCartLines(cart.data, productsResult.data)
  const totals = order ? { units: order.lines.reduce((sum, line) => sum + line.quantity, 0), subtotal: order.subtotal, tax: order.tax, total: order.total } : calculateTotals(resolved)
  const summaryLines: SummaryLine[] = order
    ? order.lines.map((line, index) => ({
        key: `${line.productId}-${index}`,
        product: productsResult.data.find((product) => product.id === line.productId),
        name: line.name,
        detail: [line.code, variantLabel(line.color, line.size)].filter(Boolean).join(' · '),
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        subtotal: line.subtotal,
      }))
    : resolved.map((line) => ({
        key: line.key,
        product: line.product,
        name: line.product?.name ?? 'Producto eliminado',
        detail: [line.product?.code, variantLabel(line.item.color, line.item.size)].filter(Boolean).join(' · '),
        quantity: line.item.quantity,
        unitPrice: line.unitPrice,
        subtotal: line.subtotal,
      }))

  const cash = method === 'Efectivo'
  const receivedAmount = received.trim() === '' ? null : parseAmount(received)
  const change = receivedAmount !== null && receivedAmount >= totals.total ? receivedAmount - totals.total : null
  const cartView: ShopView = canManage ? 'sale' : 'cart'

  let status = 'Pendiente de confirmar el pago'
  if (error) status = error
  else if (cash && received.trim() !== '' && receivedAmount === null) status = 'Ingresa un monto válido, sin decimales ni signos.'
  else if (cash && receivedAmount !== null && receivedAmount < totals.total) status = 'El monto recibido es menor que el total a pagar.'

  function selectMethod(next: PaymentMethod) {
    setMethod(next)
    setError('')
  }

  function handleConfirm() {
    if (processing.current || order) return
    if (cash && receivedAmount === null) {
      setError(received.trim() === '' ? 'Ingresa el monto recibido.' : 'Ingresa un monto válido, sin decimales ni signos.')
      return
    }

    if (canManage && wantInvoice && !invoiceClient) {
      setError('Selecciona o crea un cliente para la factura digital.')
      return
    }

    processing.current = true
    const userName = fullName(currentUser)
    const result = completePurchase({
      orderId,
      method,
      channel: canManage ? 'Tienda' : 'Cliente',
      approved: cash ? true : approved,
      amountReceived: cash ? (receivedAmount ?? undefined) : undefined,
      reference: cash ? undefined : reference,
      ...(canManage
        ? {
            sellerId: currentUser.id,
            sellerName: userName,
            ...(wantInvoice && invoiceClient
              ? { clientId: invoiceClient.id, clientName: fullName(invoiceClient), clientEmail: invoiceClient.email, digitalInvoice: true }
              : {}),
          }
        : { clientId: currentUser.id, clientName: userName }),
    })

    if (result.ok && result.order) {
      setOrder(result.order)
      setCart(loadCart())
      setProductsResult(loadProducts())
      setError('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    processing.current = false
    setError(result.message)
  }

  if (!order && resolved.length === 0) {
    return (
      <div className="page-content shop-page shop-payment">
        <div className="page-heading">
          <div>
            <h1>Método de pago</h1>
            <p>{canManage ? 'No hay productos en la venta.' : 'Tu carrito está vacío.'} Agrega productos antes de continuar al pago.</p>
          </div>
        </div>
        <button className="button button-outline" onClick={() => onNavigate(canManage ? 'sale' : 'catalog')}>{canManage ? '← Volver a la venta' : '← Ir al catálogo'}</button>
      </div>
    )
  }

  return (
    <div className="page-content shop-page shop-payment">
      <div className="page-heading">
        <div>
          <h1>{order ? 'Compra registrada' : 'Método de pago'}</h1>
          <p>{order ? 'El pago se confirmó y el inventario se actualizó.' : canManage ? 'Completa el cobro de la venta presencial y verifica el importe recibido.' : 'Elige cómo quieres pagar. El pago es una simulación.'}</p>
        </div>
        <span className="pag-badge">{canManage ? 'Venta en tienda' : 'Compra simulada'}</span>
      </div>

      <Steps confirmed={order !== null} />
      {productsResult.error && <p className="notice error-notice shop-notice" role="alert">{productsResult.error}</p>}

      <div className="pag-grid">
        {order ? (
          <section className="pag-card pag-confirmation" aria-labelledby="pag-confirm-title" role="status">
            <span className="pag-check" aria-hidden="true">✓</span>
            <h2 id="pag-confirm-title">¡Pago confirmado!</h2>
            <p className="pag-sub">Número de compra: <strong>{order.id}</strong></p>
            <dl className="pag-facts">
              <div><dt>Método de pago</dt><dd>{order.method}</dd></div>
              <div><dt>Total pagado</dt><dd>{formatPrice(order.total)}</dd></div>
              {order.amountReceived !== undefined && <div><dt>Monto recibido</dt><dd>{formatPrice(order.amountReceived)}</dd></div>}
              {order.change !== undefined && <div><dt>Vuelto entregado</dt><dd>{formatPrice(order.change)}</dd></div>}
              {order.reference && <div><dt>Referencia</dt><dd>{order.reference}</dd></div>}
              {order.invoiceId && <div><dt>Factura digital</dt><dd>{order.invoiceId}</dd></div>}
              {order.invoiceId && order.clientName && <div><dt>Cliente facturado</dt><dd>{order.clientName}</dd></div>}
            </dl>
            <div className="pag-confirm-actions">
              <button className="button button-primary" onClick={() => onNavigate(canManage ? 'sale' : 'catalog')}>{canManage ? 'Nueva venta' : 'Seguir comprando'}</button>
              {canManage && <button className="button button-outline" onClick={() => onNavigate('catalog')}>Ir al catálogo</button>}
            </div>
          </section>
        ) : (
          <section className="pag-card" aria-labelledby="pag-methods-title">
            <h2 id="pag-methods-title">Selecciona el método de pago</h2>
            <p className="pag-sub">{canManage ? 'Registra cómo recibes el pago del cliente en tienda.' : 'Elige una de las opciones disponibles.'}</p>

            <fieldset className="pag-methods">
              <legend className="sr-only">Método de pago</legend>
              {methods.map((option) => (
                <label key={option.method} className={`pag-method ${method === option.method ? 'pag-method-active' : ''}`}>
                  <input type="radio" name="payment-method" value={option.method} checked={method === option.method} onChange={() => selectMethod(option.method)} />
                  <span className="pag-radio" aria-hidden="true" />
                  <strong>{option.method}</strong>
                  <small>{option.description}</small>
                </label>
              ))}
            </fieldset>

            <div className="pag-detail">
              <h3>{methodTitles[method]}</h3>
              {cash ? (
                <>
                  <p className="pag-sub">Ingresa el monto recibido en colones costarricenses (CRC).</p>
                  <div className="pag-cash">
                    <label>Monto recibido
                      <span className="pag-money"><span aria-hidden="true">₡</span>
                        <input type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={received} aria-invalid={receivedAmount === null && received.trim() !== '' ? true : undefined} onChange={(event) => { setReceived(event.target.value); setError('') }} />
                      </span>
                    </label>
                    <div>
                      <span className="pag-label">Vuelto a entregar</span>
                      <output className="pag-change">{formatPrice(change ?? 0)}</output>
                    </div>
                  </div>
                  <p className="pag-calc">Total: {formatPrice(totals.total)} · Recibido: {formatPrice(receivedAmount ?? 0)} · Vuelto: {formatPrice(change ?? 0)}</p>
                </>
              ) : (
                <>
                  <p className="pag-sub">Simulación del cobro: no se solicitan ni se guardan números de tarjeta, CVV ni datos bancarios.</p>
                  {method !== 'Tarjeta' && (
                    <label className="pag-reference">Número de comprobante (opcional)
                      <input type="text" maxLength={30} autoComplete="off" placeholder="Ej. 2026120301" value={reference} onChange={(event) => setReference(event.target.value)} />
                    </label>
                  )}
                  <fieldset className="pag-result">
                    <legend>Resultado simulado del cobro</legend>
                    <label><input type="radio" name="payment-result" checked={approved} onChange={() => { setApproved(true); setError('') }} /> Aprobado</label>
                    <label><input type="radio" name="payment-result" checked={!approved} onChange={() => { setApproved(false); setError('') }} /> Rechazado</label>
                  </fieldset>
                </>
              )}
              <p className={`pag-status ${error ? 'pag-status-error' : ''}`} role={error ? 'alert' : 'status'}><span aria-hidden="true" />{status}</p>
            </div>

            {canManage && (
              <div className="pag-invoice">
                <label className="pag-invoice-check">
                  <input type="checkbox" checked={wantInvoice} onChange={(event) => { setWantInvoice(event.target.checked); setError('') }} />
                  <span><strong>Factura digital</strong><small>Asocia la venta a un cliente para emitirle su factura.</small></span>
                </label>
                {wantInvoice && (
                  <InvoiceClientPicker
                    clients={clientOptions}
                    selected={invoiceClient}
                    onSelect={(client) => { setInvoiceClient(client); setError('') }}
                    onCreateClient={onCreateClient}
                  />
                )}
              </div>
            )}
          </section>
        )}

        <aside className="pag-card pag-summary" aria-labelledby="pag-summary-title">
          <div className="pag-summary-head">
            <h2 id="pag-summary-title">Resumen de la {canManage ? 'venta' : 'compra'}</h2>
            <span className="pag-chip">CRC</span>
          </div>
          <p className="pag-sub">{summaryLines.length} {summaryLines.length === 1 ? 'producto' : 'productos'} · {unitsText(totals.units)}</p>
          <ul className="pag-lines">
            {summaryLines.map((line) => (
              <li key={line.key}>
                <Thumb product={line.product} />
                <div>
                  <strong>{line.name}</strong>
                  {line.detail && <small>{line.detail}</small>}
                  <span>{line.quantity} × {formatPrice(line.unitPrice)}</span>
                </div>
                <b>{formatPrice(line.subtotal)}</b>
              </li>
            ))}
          </ul>
          <dl className="pag-totals">
            <div><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
            <div><dt>Impuesto (13%)</dt><dd>{formatPrice(totals.tax)}</dd></div>
          </dl>
          <div className="pag-total-box"><span>Total a pagar</span><strong>{formatPrice(totals.total)}</strong></div>
          <p className="pag-note">Precios en CRC · Impuesto calculado sobre el subtotal de los productos.</p>
          <p className="pag-note">{canManage ? 'Venta presencial' : 'Compra simulada'} · Sin cargos de envío</p>
        </aside>
      </div>

      {!order && (
        <section className="pag-card pag-bar" aria-label="Confirmar pago">
          <div>
            <h2>Revisa el cobro antes de confirmar</h2>
            <p>La {canManage ? 'venta' : 'compra'} está pendiente hasta confirmar el pago.</p>
          </div>
          <div className="pag-bar-actions">
            <button className="button button-outline" onClick={() => onNavigate(cartView)}>{canManage ? 'Regresar a la venta' : 'Regresar al carrito'}</button>
            <button className="button button-primary" onClick={handleConfirm}>Confirmar pago</button>
          </div>
        </section>
      )}

      <p className="pag-footer"><span>BellasBoutique · {canManage ? 'Sistema interno de ventas presenciales.' : 'Compra en línea simulada.'}</span><span>Simulación de pago · Sin transacciones reales</span></p>
    </div>
  )
}

export default Pagos
