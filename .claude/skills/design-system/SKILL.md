---
name: design-system
description: Regras de interface, usabilidade e design system do Sistema Fanuel (tokens, componentes, padrões de tela, textos em PT-BR para público não técnico). Use ao criar ou alterar qualquer tela, componente, formulário, tabela, gráfico ou texto de interface, e para revisar a usabilidade.
---

# Design system e usabilidade

O público é majoritariamente **não técnico**. Na dúvida, escolha o mais simples e o mais enxuto, sem deixar o uso mais difícil.

## Fonte da verdade

O design system publicado é o artefato **Design System Fanuel**: https://claude.ai/artifact/2QjymJ5ofYseu7t82Nb68Z. Ele tem a brand book (README), os `tokens.json`, os componentes de referência (prévias + diretrizes) e os logos. Antes de criar ou mudar uma tela, leia o `project/README.md` dele (Artifact `read` com `path`). O `app/src/design-system/tokens.json` do app é cópia do `project/tokens.json` do artefato. Se um token mudar lá, atualize aqui, e vice-versa.

No artefato, o grupo **"Telas do app (atual)"** mostra prints reais do app (celular, dados fictícios; imagens no grupo de recursos "Telas"). O grupo **"Telas propostas"** mostra o que ainda vai ser feito, com a versão do roadmap em que chega. Quando uma tela do app mudar, troque o print correspondente; quando uma tela proposta for entregue, ela passa para "Telas do app (atual)".

Resumo das regras do artefato:
- **Base Fanuel** em todas as telas (`page`, `surface`, `ink`, ação em `fanuel-azul`).
- **Camada do grupo** só no CabecalhoGrupo, nas etiquetas, na inicial da ficha e nos gráficos do grupo (`grupo-*`). A fonte do grupo aparece só no nome do grupo.
- `fanuel-vermelho` é marca, não erro. Erro é `danger`, com ícone e palavra.
- Os tons dos grupos mudam a cada ano. Atualize só os tokens.

## Onde fica
Em `app/src/design-system/` (sem Tailwind, shadcn/ui ou Storybook: [ADR-0004](../../../docs/tecnica/adr/0004-interface-sem-framework-de-css.md)):
- `tokens.json`: cores, tipografia, espaçamento, raios e sombras. `npm run tokens` gera o `tokens.css`, que não se edita à mão. **Nunca use cor ou tamanho "solto" num componente.** Use o token.
- `componentes.tsx`: os componentes React (`Botao`, `Aviso`, `Carregando`, `EstadoVazio`, `CartaoNumero`, `EtiquetaGrupo`, `CabecalhoGrupo`, `Seletor`, `CampoBusca`, `Filtros`, `AvisoDesfazer`...). `componentes.css` é a cópia dos estilos do artefato (classes `fnl-*`).
- `icones.tsx` e `graficos.tsx`: ícones, colunas e barras.
- `avisoTemporario.ts`: o aviso que some sozinho depois de uma ação.

Fora dali: `CabecalhoPagina` e a moldura das páginas em `app/src/core/layout/`; estilos das telas em `app/src/index.css` ou num `.css` do módulo. O catálogo, com prévias e estados, é o artefato.

## Telas enxutas (vale para toda tela nova ou alterada)
Pedido da coordenação: os botões costumavam ser grandes demais e as páginas, poluídas. O meio-termo é **o mais enxuto possível, sem dificultar o uso e sem perder função**.
- **Só o necessário à vista.** O resto fica recolhido (`Filtros`, `MaisOpcoes`), numa parte da tela (`ChaveVista`) ou em outra tela. Nada some: precisa dar para achar.
- **Botões pequenos.** Altura do token `controle` (44px), largura do texto. Largura total só para a ação principal no celular. Ação menos usada vira link ou vai para **Mais opções**.
- **Texto explicativo só quando sem ele a pessoa erra.** Uma frase curta. O resto fica no artigo do **?**.
- **Não repita** a mesma informação nem o mesmo caminho na tela. Antes de criar uma aba no menu, veja se cabe dentro de uma que já existe.
- **O destaque é um só:** o que a pessoa veio ver (no encontro, o tema e quem conduz).
- Mudança de tamanho ou espaço vale no design system, não tela por tela.

## Regras de usabilidade (inegociáveis)
1. **Uma ação principal por tela**, visualmente destacada. As ações secundárias ficam discretas.
2. **Alvos de toque ≥ 44×44px.** Fonte base ≥ 16px. No celular, a ação principal fica ao alcance do polegar.
3. **Desfazer em vez de confirmar.** Depois de excluir ou alterar em massa, mostre "Desfazer" por alguns segundos. Peça confirmação só quando a ação for irreversível.
4. **Estados sempre desenhados:**
   - vazio: explica e oferece a próxima ação ("Nenhum crismando ainda. **Importar inscrições**");
   - carregando;
   - erro: diz o que fazer, nunca mostra código de erro.
5. **Formulários:**
   - rótulo visível (nunca só placeholder);
   - `type` certo (tel, email, date) para abrir o teclado adequado;
   - erro ao lado do campo, em linguagem simples;
   - salvar sem perder o que foi digitado.
6. **Busca tolerante:** ignora acentos e maiúsculas e encontra por apelido.
7. **Tabelas no PC, cartões/listas no celular**, definido pelo tamanho da tela, não pelo tipo de aparelho. No celular, ofereça "ver versão completa".
8. **Contexto sempre visível:** grupo e ano atuais no topo, e o aviso de "Modo demonstração" no protótipo.
9. **Ajuda à mão:** botão **?** em cada tela, ligado ao artigo do manual com aquela rota em `telas:`.
10. **Acessibilidade:** contraste AA, foco visível, navegação por teclado no PC, sem nenhuma informação transmitida só por cor (ex.: presença = ícone + cor + texto).

## Textos de interface (PT-BR)
- Use o vocabulário de `docs/glossario.md`: "Núcleo" (nunca "admin"), "Ficha da pessoa", "Chamada", "Importar respostas".
- Botões com verbo + objeto: "Salvar ficha", "Fazer chamada", "Importar respostas". Nunca só "OK" ou "Enviar".
- Proibido na tela: registro, entidade, sincronizar, upload, deletar, erro 500, null, ID.
- Mensagens de sucesso dizem o que aconteceu: "Chamada salva: 312 presentes".

## Gráficos e painéis
- Cada indicador tem um título em forma de pergunta ou afirmação ("Presença por semana") e uma frase explicando como ler.
- Use a paleta de gráficos dos tokens (validada para daltonismo), com rótulos diretos em vez de legenda quando possível.
- Números grandes (KPI) sempre com comparação ou contexto ("312 · 48% da turma").

## Criar componente novo?
Antes de criar, verifique se um componente ou padrão existente resolve. Crie um novo só se ele for se repetir em 2 ou mais telas. Sempre com tokens, a prévia no artefato e a conferência de acessibilidade à mão (contraste, foco visível, teclado).

## Revisão rápida (antes de entregar uma tela)
- [ ] Testada em 375px e em 1280px
- [ ] Ação principal clara, alvos ≥ 44px
- [ ] Tela enxuta: tirei ou recolhi o que não precisa estar à vista, sem perder função
- [ ] Estados vazio, carregando e erro
- [ ] Textos seguem o glossário, sem jargão
- [ ] Botão **?** ligado a um artigo (ou artigo criado via skill `documentacao`)
- [ ] Só tokens (sem cores/tamanhos soltos)
