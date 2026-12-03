import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from 'react'
import './ShopPage.css'
import './RegistrarProducto.css'
import { useProducts } from '../../hooks/useProducts'
import { PRODUCT_CATEGORIES, parseAmount } from '../../types/product'
import type { NewProductInput, Product, ProductStatus, ProductVariant, ShopView } from '../../types/product'
import { createProduct, updateProduct } from '../../utils/shopStorage'

const NEW_SUPPLIER = '__new__'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_IMAGE_SIDE = 800
const MAX_AMOUNT = 99_999_999
const MAX_STOCK = 100_000
const ACCEPTED_IMAGES = ['image/jpeg', 'image/png']

interface VariantRow {
  key: string
  color: string
  size: string
  stock: string
}

interface FormValues {
  name: string
  code: string
  description: string
  category: string
  supplier: string
  newSupplier: string
  price: string
  purchasePrice: string
  status: ProductStatus
  image: string
  variants: VariantRow[]
}

type ErrorField = 'name' | 'code' | 'description' | 'category' | 'supplier' | 'price' | 'purchasePrice' | 'image'
type FormErrors = Partial<Record<ErrorField, string>>

interface ValidationResult {
  errors: FormErrors
  rowErrors: Record<string, string>
}

function makeKey(): string {
  return Math.random().toString(36).slice(2, 10)
}

function emptyRow(stock = '0'): VariantRow {
  return { key: makeKey(), color: '', size: '', stock }
}

/** Valores iniciales del formulario: vacíos al registrar, o los del producto al editar. */
function initialValues(product?: Product): FormValues {
  if (!product) {
    return { name: '', code: '', description: '', category: '', supplier: '', newSupplier: '', price: '', purchasePrice: '', status: 'Activo', image: '', variants: [emptyRow()] }
  }

  let variants: VariantRow[]
  if (product.variants && product.variants.length > 0) {
    variants = product.variants.map((variant) => ({ key: makeKey(), color: variant.color, size: variant.size, stock: String(variant.stock) }))
  } else {
    // Producto guardado sin detalle por variante: una fila por color/talla, con todo el stock en la primera.
    const colors = product.colors.length > 0 ? product.colors : ['']
    const sizes = product.sizes.length > 0 ? product.sizes : ['']
    variants = colors.flatMap((color) => sizes.map((size) => ({ key: makeKey(), color, size, stock: '0' })))
    variants[0].stock = String(product.stock)
  }

  return {
    name: product.name,
    code: product.code,
    description: product.description,
    category: product.category,
    supplier: product.supplier,
    newSupplier: '',
    price: String(product.price),
    purchasePrice: product.purchasePrice === undefined ? '' : String(product.purchasePrice),
    status: product.status,
    image: product.image,
    variants,
  }
}

function parseStock(text: string): number | null {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : null
}

function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function unique(values: string[]): string[] {
  return values.filter((value, index) => value !== '' && values.findIndex((other) => sameText(other, value)) === index)
}

function unitsText(total: number): string {
  return `${total} ${total === 1 ? 'unidad' : 'unidades'}`
}

function validate(values: FormValues, products: Product[], editingId?: string): ValidationResult {
  const errors: FormErrors = {}
  const rowErrors: Record<string, string> = {}
  const name = values.name.trim()
  const code = values.code.trim()

  if (name === '') errors.name = 'Ingresa el nombre del producto.'
  else if (name.length > 80) errors.name = 'El nombre no puede superar los 80 caracteres.'

  if (code === '') errors.code = 'Ingresa el código o SKU.'
  else if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(code)) errors.code = 'Usa solo letras, números, guiones o puntos.'
  else if (products.some((product) => product.id !== editingId && sameText(product.code, code))) errors.code = 'Ya existe un producto con ese código.'

  if (values.description.length > 500) errors.description = 'La descripción no puede superar los 500 caracteres.'

  if (values.category === '') errors.category = 'Selecciona una categoría.'

  if (values.supplier === NEW_SUPPLIER) {
    if (values.newSupplier.trim() === '') errors.supplier = 'Escribe el nombre del proveedor.'
    else if (values.newSupplier.trim().length > 60) errors.supplier = 'El proveedor no puede superar los 60 caracteres.'
  }

  const price = parseAmount(values.price)
  if (values.price.trim() === '') errors.price = 'Ingresa el precio de venta.'
  else if (price === null) errors.price = 'Ingresa un monto válido, sin decimales ni signos.'
  else if (price <= 0) errors.price = 'El precio de venta debe ser mayor que cero.'
  else if (price > MAX_AMOUNT) errors.price = 'El precio es demasiado alto.'

  if (values.purchasePrice.trim() !== '') {
    const purchasePrice = parseAmount(values.purchasePrice)
    if (purchasePrice === null) errors.purchasePrice = 'Ingresa un monto válido, sin decimales ni signos.'
    else if (purchasePrice <= 0) errors.purchasePrice = 'El precio de compra debe ser mayor que cero.'
    else if (purchasePrice > MAX_AMOUNT) errors.purchasePrice = 'El precio es demasiado alto.'
  }

  values.variants.forEach((row, index) => {
    const stock = parseStock(row.stock)
    if (values.variants.length > 1 && row.color.trim() === '' && row.size.trim() === '') {
      rowErrors[row.key] = 'Indica el color o la talla, o quita esta fila.'
    } else if (stock === null) {
      rowErrors[row.key] = 'El stock debe ser un número entero igual o mayor que 0.'
    } else if (stock > MAX_STOCK) {
      rowErrors[row.key] = `El stock no puede superar ${MAX_STOCK} unidades.`
    } else if (values.variants.slice(0, index).some((other) => sameText(other.color, row.color) && sameText(other.size, row.size))) {
      rowErrors[row.key] = 'Esa combinación de color y talla ya está en otra fila.'
    }
  })

  return { errors, rowErrors }
}

/** Reduce la imagen a un máximo de 800 px y la devuelve como data URL, para que quepa en localStorage. */
function loadImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('No se pudo procesar la imagen en este navegador.'))
        return
      }
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen. Prueba con otro archivo JPG o PNG.'))
    }
    image.src = url
  })
}

interface FieldProps {
  id: string
  label: string
  error?: string | undefined
  hint?: string | undefined
  children: ReactNode
}

function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div className="reg-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <p className="reg-error" id={`${id}-error`} role="alert">{error}</p>}
      {hint && !error && <p className="reg-hint">{hint}</p>}
    </div>
  )
}

interface ProductFormProps {
  product?: Product | undefined
  products: Product[]
  onSaved: (products: Product[], savedName: string) => void
  onCancel: () => void
}

function ProductForm({ product, products, onSaved, onCancel }: ProductFormProps) {
  const editing = product !== undefined
  const [initial] = useState(() => initialValues(product))
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [processingImage, setProcessingImage] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const categories = [...new Set([...PRODUCT_CATEGORIES, ...products.map((item) => item.category), ...(product ? [product.category] : [])])].filter(Boolean)
  const suppliers = [...new Set(products.map((item) => item.supplier.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const totalStock = values.variants.reduce((total, row) => total + (parseStock(row.stock) ?? 0), 0)
  const isDirty = JSON.stringify(values) !== JSON.stringify(initial)

  function clearError(field: ErrorField) {
    setErrors((previous) => {
      if (previous[field] === undefined) return previous
      const next = { ...previous }
      delete next[field]
      return next
    })
  }

  function setField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }))
    setFormError('')
    if (field === 'newSupplier') clearError('supplier')
    else if (field !== 'variants' && field !== 'status') clearError(field as ErrorField)
  }

  function setRowField(key: string, field: 'color' | 'size' | 'stock', value: string) {
    setValues((previous) => ({
      ...previous,
      variants: previous.variants.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    }))
    setRowErrors({})
    setFormError('')
  }

  function addRow() {
    setValues((previous) => ({ ...previous, variants: [...previous.variants, emptyRow()] }))
  }

  function removeRow(key: string) {
    setValues((previous) => ({ ...previous, variants: previous.variants.filter((row) => row.key !== key) }))
    setRowErrors({})
  }

  async function handleImageFile(file: File | undefined) {
    if (!file) return
    if (!ACCEPTED_IMAGES.includes(file.type)) {
      setErrors((previous) => ({ ...previous, image: 'El archivo debe ser una imagen JPG o PNG.' }))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((previous) => ({ ...previous, image: 'La imagen supera el máximo de 5 MB.' }))
      return
    }

    setProcessingImage(true)
    try {
      setField('image', await loadImageAsDataUrl(file))
    } catch (error) {
      setErrors((previous) => ({ ...previous, image: error instanceof Error ? error.message : 'No se pudo cargar la imagen.' }))
    } finally {
      setProcessingImage(false)
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    void handleImageFile(event.target.files?.[0])
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    void handleImageFile(event.dataTransfer.files[0])
  }

  function focusFirstInvalid() {
    window.setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (processingImage) return

    const result = validate(values, products, product?.id)
    setErrors(result.errors)
    setRowErrors(result.rowErrors)
    if (Object.keys(result.errors).length > 0 || Object.keys(result.rowErrors).length > 0) {
      setFormError('')
      focusFirstInvalid()
      return
    }

    const variants: ProductVariant[] = values.variants.map((row) => ({ color: row.color.trim(), size: row.size.trim(), stock: parseStock(row.stock) ?? 0 }))
    const purchasePrice = values.purchasePrice.trim() === '' ? undefined : (parseAmount(values.purchasePrice) ?? undefined)
    const input: NewProductInput = {
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      description: values.description.trim(),
      price: parseAmount(values.price) ?? 0,
      purchasePrice,
      stock: variants.reduce((total, variant) => total + variant.stock, 0),
      category: values.category,
      supplier: values.supplier === NEW_SUPPLIER ? values.newSupplier.trim() : values.supplier,
      sizes: unique(variants.map((variant) => variant.size)),
      colors: unique(variants.map((variant) => variant.color)),
      variants,
      image: values.image,
      status: values.status,
    }

    const saved = product ? updateProduct(product.id, input) : createProduct(input)
    if (saved.error) {
      setFormError(saved.error)
      return
    }
    onSaved(saved.data, input.name)
  }

  function handleCancel() {
    if (isDirty && !window.confirm('Tienes cambios sin guardar. ¿Quieres descartarlos?')) return
    onCancel()
  }

  const describedBy = (field: ErrorField) => (errors[field] ? `reg-${field}-error` : undefined)

  return (
    <form className="reg-form" ref={formRef} onSubmit={handleSubmit} noValidate>
      {formError && <p className="notice error-notice" role="alert">{formError}</p>}

      <div className="reg-grid">
        <section className="reg-card" aria-labelledby="reg-general-title">
          <h2 id="reg-general-title">Información general</h2>
          <div className="reg-fields">
            <div className="reg-row reg-row-name">
              <Field id="reg-name" label="Nombre del producto *" error={errors.name}>
                <input id="reg-name" type="text" placeholder="Ej. Blusa de lino" maxLength={80} autoComplete="off" value={values.name} onChange={(event) => setField('name', event.target.value)} aria-invalid={errors.name ? true : undefined} aria-describedby={describedBy('name')} />
              </Field>
              <Field id="reg-code" label="Código / SKU *" error={errors.code}>
                <input id="reg-code" type="text" placeholder="Ej. BB-007" maxLength={20} autoComplete="off" value={values.code} onChange={(event) => setField('code', event.target.value)} aria-invalid={errors.code ? true : undefined} aria-describedby={describedBy('code')} />
              </Field>
            </div>

            <Field id="reg-description" label="Descripción" error={errors.description}>
              <textarea id="reg-description" placeholder="Describe la prenda, el material y sus características." maxLength={500} value={values.description} onChange={(event) => setField('description', event.target.value)} aria-invalid={errors.description ? true : undefined} aria-describedby={describedBy('description')} />
            </Field>

            <div className="reg-row reg-row-2">
              <Field id="reg-category" label="Categoría *" error={errors.category}>
                <select id="reg-category" value={values.category} onChange={(event) => setField('category', event.target.value)} aria-invalid={errors.category ? true : undefined} aria-describedby={describedBy('category')}>
                  <option value="">Seleccionar categoría</option>
                  {categories.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </Field>
              <Field id="reg-supplier" label="Proveedor" error={errors.supplier}>
                <select id="reg-supplier" value={values.supplier} onChange={(event) => setField('supplier', event.target.value)}>
                  <option value="">Seleccionar proveedor</option>
                  {suppliers.map((name) => <option key={name} value={name}>{name}</option>)}
                  <option value={NEW_SUPPLIER}>+ Agregar proveedor nuevo…</option>
                </select>
                {values.supplier === NEW_SUPPLIER && (
                  <input type="text" aria-label="Nombre del proveedor nuevo" placeholder="Nombre del proveedor" maxLength={60} autoComplete="off" value={values.newSupplier} onChange={(event) => setField('newSupplier', event.target.value)} aria-invalid={errors.supplier ? true : undefined} aria-describedby={describedBy('supplier')} />
                )}
              </Field>
            </div>

            <div className="reg-row reg-row-2">
              <Field id="reg-price" label="Precio de venta (CRC) *" error={errors.price}>
                <div className="reg-money">
                  <span aria-hidden="true">₡</span>
                  <input id="reg-price" type="text" inputMode="numeric" placeholder="0" autoComplete="off" value={values.price} onChange={(event) => setField('price', event.target.value)} aria-invalid={errors.price ? true : undefined} aria-describedby={describedBy('price')} />
                </div>
              </Field>
              <Field id="reg-purchase-price" label="Precio de compra (CRC) · Opcional" error={errors.purchasePrice}>
                <div className="reg-money">
                  <span aria-hidden="true">₡</span>
                  <input id="reg-purchase-price" type="text" inputMode="numeric" placeholder="0" autoComplete="off" value={values.purchasePrice} onChange={(event) => setField('purchasePrice', event.target.value)} aria-invalid={errors.purchasePrice ? true : undefined} aria-describedby={describedBy('purchasePrice')} />
                </div>
              </Field>
            </div>
            <p className="reg-hint">Ingresa los precios en colones costarricenses (CRC).</p>
          </div>
        </section>

        <div className="reg-side">
          <section className="reg-card" aria-labelledby="reg-image-title">
            <h2 id="reg-image-title">Imagen del producto</h2>
            <div
              className={`reg-dropzone ${dragging ? 'reg-dropzone-active' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input ref={fileInputRef} className="reg-file-input" type="file" accept="image/png,image/jpeg" aria-label="Seleccionar imagen del producto" onChange={handleFileInput} />
              {values.image ? (
                <>
                  <img className="reg-preview" src={values.image} alt="Vista previa del producto" />
                  <div className="reg-preview-actions">
                    <button type="button" className="button button-outline" onClick={() => fileInputRef.current?.click()}>Cambiar imagen</button>
                    <button type="button" className="text-button" onClick={() => setField('image', '')}>Quitar imagen</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="reg-dropzone-title">{processingImage ? 'Procesando imagen…' : 'Arrastra una imagen aquí'}</p>
                  <p className="reg-dropzone-text">o selecciona un archivo de tu equipo</p>
                  <button type="button" className="button button-outline" disabled={processingImage} onClick={() => fileInputRef.current?.click()}>Seleccionar imagen</button>
                </>
              )}
              <div>
                <p className="reg-dropzone-note">JPG o PNG · Máximo 5 MB</p>
                <p className="reg-dropzone-note">{values.image ? 'Vista previa de la imagen.' : 'La vista previa aparecerá aquí.'}</p>
              </div>
            </div>
            {errors.image && <p className="reg-error" role="alert" style={{ marginTop: 12 }}>{errors.image}</p>}
          </section>

          <section className="reg-card" aria-labelledby="reg-status-title">
            <h2 id="reg-status-title">Estado</h2>
            <div className="reg-field">
              <select aria-label="Estado del producto" value={values.status} onChange={(event) => setField('status', event.target.value as ProductStatus)}>
                <option value="Activo">Activo</option>
                <option value="Inactivo">Inactivo</option>
              </select>
              <p className="reg-hint">La disponibilidad se calcula según el stock.</p>
            </div>
          </section>
        </div>
      </div>

      <section className="reg-card reg-variants" aria-labelledby="reg-variants-title">
        <h2 id="reg-variants-title">Variantes e inventario</h2>
        <p className="reg-subtitle">Registra una fila por cada combinación de color y talla.</p>

        <div className={`reg-table ${values.variants.length > 1 ? 'reg-table-removable' : ''}`} role="group" aria-label="Variantes del producto">
          <div className="reg-table-head" aria-hidden="true">
            <span>Color / Variante</span>
            <span>Talla</span>
            <span>{editing ? 'Stock *' : 'Stock inicial *'}</span>
            {values.variants.length > 1 && <span />}
          </div>
          {values.variants.map((row, index) => (
            <div className="reg-table-row" key={row.key}>
              <div className="reg-cell">
                <label className="reg-cell-label" htmlFor={`reg-color-${row.key}`}>Color / Variante {index + 1}</label>
                <input id={`reg-color-${row.key}`} type="text" placeholder="Ej. Blanco" maxLength={30} autoComplete="off" value={row.color} onChange={(event) => setRowField(row.key, 'color', event.target.value)} aria-invalid={rowErrors[row.key] ? true : undefined} />
              </div>
              <div className="reg-cell">
                <label className="reg-cell-label" htmlFor={`reg-size-${row.key}`}>Talla {index + 1}</label>
                <input id={`reg-size-${row.key}`} type="text" placeholder="Ej. M, 38 o Única" maxLength={20} autoComplete="off" value={row.size} onChange={(event) => setRowField(row.key, 'size', event.target.value)} aria-invalid={rowErrors[row.key] ? true : undefined} />
              </div>
              <div className="reg-cell">
                <label className="reg-cell-label" htmlFor={`reg-stock-${row.key}`}>{editing ? 'Stock' : 'Stock inicial'} {index + 1}</label>
                <input id={`reg-stock-${row.key}`} type="text" inputMode="numeric" autoComplete="off" value={row.stock} onChange={(event) => setRowField(row.key, 'stock', event.target.value)} aria-invalid={rowErrors[row.key] ? true : undefined} />
              </div>
              {values.variants.length > 1 && (
                <button type="button" className="text-button reg-remove" aria-label={`Quitar variante ${index + 1}`} onClick={() => removeRow(row.key)}>Quitar</button>
              )}
              {rowErrors[row.key] && <p className="reg-error reg-row-error" role="alert">{rowErrors[row.key]}</p>}
            </div>
          ))}
        </div>

        <div className="reg-variant-footer">
          <button type="button" className="button button-outline" onClick={addRow}><span aria-hidden="true">+</span> Agregar variante</button>
          <p className="reg-total">{editing ? 'Stock total' : 'Stock inicial total'}: {unitsText(totalStock)}</p>
        </div>
        <p className="reg-hint">Para productos sin variantes, deja color y talla en blanco e ingresa solo el stock {editing ? '' : 'inicial'}.</p>
      </section>

      <div className="reg-footer">
        <p>Los campos marcados con * son obligatorios.</p>
        <div className="reg-footer-actions">
          <button type="button" className="button button-outline reg-cancel" onClick={handleCancel}>Cancelar</button>
          <button type="submit" className="button button-primary reg-save" disabled={processingImage}>{editing ? 'Guardar cambios' : 'Guardar producto'}</button>
        </div>
      </div>
    </form>
  )
}

interface RegistrarProductoProps {
  /** Id del producto a editar; null para registrar uno nuevo. */
  productId: string | null
  onNavigate: (view: ShopView, productId?: string) => void
}

function RegistrarProducto({ productId, onNavigate }: RegistrarProductoProps) {
  const [result, setResult] = useProducts()
  const [formVersion, setFormVersion] = useState(0)
  const [savedName, setSavedName] = useState<string | null>(null)
  const product = productId ? result.data.find((candidate) => candidate.id === productId) : undefined

  if (productId && !product) {
    return (
      <div className="page-content shop-page shop-register">
        <div className="page-heading">
          <div>
            <h1>Producto no encontrado</h1>
            <p>El producto que intentas editar ya no existe en el catálogo.</p>
          </div>
        </div>
        <button className="text-button" onClick={() => onNavigate('catalog')}>← Volver al catálogo</button>
      </div>
    )
  }

  function handleSaved(products: Product[], name: string) {
    setResult({ data: products, error: null })
    if (productId) {
      onNavigate('catalog')
      return
    }
    // Registro nuevo: se limpia el formulario para poder agregar otro producto.
    setSavedName(name)
    setFormVersion((version) => version + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="page-content shop-page shop-register">
      <div className="page-heading">
        <div>
          <h1>{product ? 'Editar producto' : 'Registrar producto'}</h1>
          <p>
            {product
              ? 'Actualiza los datos del producto. Los cambios se reflejan de inmediato en el catálogo y el inventario.'
              : 'Completa los datos para agregar un nuevo producto al catálogo y al inventario.'}
          </p>
        </div>
        <p className="reg-required-note">* Campos obligatorios</p>
      </div>

      {result.error && <p className="notice error-notice shop-notice" role="alert">{result.error}</p>}
      {savedName && !productId && (
        <p className="notice success-notice shop-notice" role="status">
          «{savedName}» se registró correctamente.
          <button className="text-button" onClick={() => onNavigate('catalog')}>Ver catálogo</button>
        </p>
      )}

      <ProductForm
        key={`${productId ?? 'new'}-${formVersion}`}
        product={product}
        products={result.data}
        onSaved={handleSaved}
        onCancel={() => onNavigate('catalog')}
      />
    </div>
  )
}

export default RegistrarProducto
