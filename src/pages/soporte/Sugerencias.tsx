import { useState } from 'react'
import type { FormEvent } from 'react'

function Sugerencias() {
  const [comment, setComment] = useState('')
  const [message, setMessage] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!comment.trim()) {
      setMessage('Escribe una sugerencia antes de continuar.')
      return
    }
    setComment('')
    setMessage('Gracias por tu participación. Formulario de demostración completado.')
  }

  return (
    <article className="support-card">
      <h2>Sugerencias</h2>
      <form onSubmit={submit}>
        <label>¿Cómo podemos mejorar?
          <textarea required maxLength={1000} value={comment} onChange={event => setComment(event.target.value)} placeholder="Escribe tu sugerencia" />
        </label>
        <button className="invoice-primary" type="submit">Enviar sugerencia</button>
        <p role="status">{message}</p>
      </form>
    </article>
  )
}

export default Sugerencias
