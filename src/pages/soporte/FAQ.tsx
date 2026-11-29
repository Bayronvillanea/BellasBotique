const questions = [
  { question: '¿Dónde puedo consultar mis facturas?', answer: 'En el menú Historial de compras puedes consultar el detalle de tus facturas.' },
  { question: '¿Cómo actualizo mis datos?', answer: 'Ingresa a Información personal desde el menú de tu cuenta.' },
  { question: '¿Cómo cambio mi contraseña?', answer: 'Puedes cambiarla desde Información personal.' },
  { question: '¿Cómo envío una sugerencia?', answer: 'Completa el formulario de sugerencias de esta pantalla.' },
]

function FAQ() {
  return (
    <article className="support-card">
      <h2>Preguntas frecuentes</h2>
      {questions.map(item => (
        <details key={item.question}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </article>
  )
}

export default FAQ
