/** Página de ajuda. Os artigos do manual (docs/manual/) entram aqui a partir do P1. */
export function Ajuda() {
  return (
    <div className="tela">
      <h1 className="titulo-1" style={{ margin: 0 }}>Ajuda</h1>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>O que é este protótipo</h2>
        <p className="apoio">Uma demonstração do app do Fanuel. Use para ver como cada pessoa vai enxergar o app: coordenação geral (que faz parte do Núcleo), coordenação geral do Fanuel ou secretaria.</p>
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Instalar como aplicativo</h2>
        <p className="apoio"><strong>No computador (Chrome ou Edge):</strong> clique no ícone de instalar na barra de endereço.</p>
        <p className="apoio"><strong>No Android:</strong> menu ⋮ do Chrome → "Instalar app".</p>
        <p className="apoio"><strong>No iPhone:</strong> botão Compartilhar do Safari → "Adicionar à Tela de Início".</p>
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Onde ficam os dados</h2>
        <p className="apoio">Só neste aparelho. Nada é enviado para a internet. Se você limpar os dados do navegador, eles somem. É só carregar os dados fictícios de novo em "Dados".</p>
      </section>
    </div>
  );
}
