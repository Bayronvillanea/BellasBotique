import { useState } from 'react'
import type { FormEvent } from 'react'

function Encuesta() {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [message, setMessage] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (rating === 0) {
      setMessage('Selecciona una calificación.')
      return
    }
    setRating(0)
    setComment('')
    setMessage('Gracias por tu participación. Formulario de demostración completado.')
  }

  return (
    <article className="support-card">
      <h2>Encuesta de satisfacción</h2>
      <form onSubmit={submit}>
        <fieldset>
          <legend>¿Cómo calificas nuestro servicio?</legend>
          <div className="support-rating">
            {[1, 2, 3, 4, 5].map(value => (
              <label key={value}>
                <input type="radio" name="rating" required checked={rating === value} onChange={() => setRating(value)} />
                {value}
              </label>
            ))}
          </div>
          <small>1: Muy insatisfecho · 5: Muy satisfecho</small>
        </fieldset>
        <label>Comentarios (opcional)
          <textarea maxLength={1000} value={comment} onChange={event => setComment(event.target.value)} />
        </label>
        <button className="invoice-primary" type="submit">Enviar encuesta</button>
        <p role="status">{message}</p>
      </form>
    </article>
  )
}

export default Encuesta
