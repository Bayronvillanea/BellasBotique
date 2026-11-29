function Chat() {
  return (
    <article className="support-card support-chat">
      <h2>Chat de soporte</h2>
      <p>Vista de demostración · Chat no disponible</p>
      <div className="support-messages">
        <p className="support-bot">¡Hola! Bienvenido a BellasBotique. ¿En qué podemos ayudarte?</p>
        <p className="support-client">Hola, tengo una consulta sobre mi compra.</p>
        <p className="support-bot">Con gusto te ayudaremos.</p>
      </div>
      <div className="support-chat-input">
        <input disabled aria-label="Mensaje de demostración" placeholder="Escribe un mensaje..." />
        <button disabled className="invoice-primary">Enviar</button>
      </div>
    </article>
  )
}

export default Chat
