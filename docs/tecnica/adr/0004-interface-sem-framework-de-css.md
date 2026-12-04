# ADR-0004: Interface com o CSS do design system e rotas por hash (ajuste do ADR-0001)

- **Data:** 2026-11-28
- **Status:** aceita. Substitui, no ADR-0001, os itens de UI (shadcn/ui + Tailwind), de rotas (TanStack Router) e o Storybook.
- **Decidido por:** manutenção técnica

## Contexto
O design system foi criado como artefato (**Design System Fanuel**) com tokens e componentes em HTML + CSS puro (classes `fnl-*`). O ADR-0001 previa shadcn/ui + Tailwind, TanStack Router e Storybook. Quem vai manter o projeto no futuro pode ser outro voluntário, com pouca experiência.

## Decisão
- **Estilos:**
  - `app/src/design-system/tokens.css` é gerado do `tokens.json` do artefato (`npm run tokens`);
  - `componentes.css` é a cópia dos estilos dos componentes do artefato;
  - componentes React finos em `componentes.tsx`.
  - Sem Tailwind e sem shadcn/ui por enquanto. Radix (acessibilidade de menus e diálogos) entra quando um componente precisar.
- **Rotas:** `react-router-dom` com `createHashRouter` (versão 6 na decisão; 7 desde dezembro de 2026, por correções de segurança, sem mudar o código). O GitHub Pages só serve arquivos, e o hash evita o truque do `404.html`. O react-router é mais conhecido que o TanStack Router.
- **Catálogo:** o próprio artefato Design System Fanuel faz o papel do Storybook, com prévias, diretrizes e telas de exemplo.

## Consequências
- **Positivas:**
  - Menos dependências e menos ferramentas para aprender.
  - O CSS do app é o mesmo do design system, sem tradução.
- **Negativas:**
  - Componentes complexos (tabelas com ordenação, diálogos acessíveis) precisam ser feitos à mão ou com Radix.
  - Duas cópias dos estilos (artefato e app) precisam ficar em sincronia. A skill `design-system` lembra disso.
- **A rever:** se o app crescer muito, reavaliar Tailwind/shadcn e um catálogo local.

## Atualização (2026-11-29)
Os gráficos do painel também não usam biblioteca (`design-system/graficos.tsx`: colunas e barras de uma série). O roadmap previa Recharts ou ECharts. Se um painel futuro precisar de várias séries, linhas ou mapas, reavaliar.
