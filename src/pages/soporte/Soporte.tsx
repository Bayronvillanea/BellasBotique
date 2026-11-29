import FAQ from './FAQ'
import Chat from './Chat'
import Sugerencias from './Sugerencias'
import Encuesta from './Encuesta'
import './Soporte.css'

function Soporte() {
  return (
    <section className="invoice-page support-page">
      <h1>Soporte al cliente</h1>
      <p>Estamos aquí para ayudarte y conocer tu opinión.</p>
      <div className="support-grid">
        <FAQ />
        <Chat />
        <Sugerencias />
        <Encuesta />
      </div>
    </section>
  )
}

export default Soporte
