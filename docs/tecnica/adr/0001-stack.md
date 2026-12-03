# ADR-0001: Stack do aplicativo

- **Data:** 2026-11-28
- **Status:** aceita, com ajustes na [ADR-0004](0004-interface-sem-framework-de-css.md) (UI, rotas, catálogo) e na [ADR-0003](0003-pglite-no-navegador.md) (armazenamento)
- **Decidido por:** manutenção técnica

## Contexto
O sistema precisa de custo zero e rodar nos PCs com Windows (Edge/Chrome) e nos celulares, sem instalar nada. Também precisa consultar dados sem internet. Os usuários são majoritariamente não técnicos. O repositório é público. Quem mantém pode mudar com o tempo, então a stack deve ser popular e bem documentada.

## Decisão
- **App:** PWA estática em React + TypeScript + Vite (`vite-plugin-pwa`), hospedada no **GitHub Pages** com deploy por Action.
- **Rotas:** TanStack Router com **hash history**, porque o Pages só serve arquivos estáticos.
- **Dados na tela:** TanStack Query. Tabelas com TanStack Table. Formulários com React Hook Form + **Zod**, e o mesmo schema valida a importação de planilhas.
- **UI:** shadcn/ui (Radix + Tailwind). Os componentes ficam no repositório, com tema por **design tokens** (CSS variables) e catálogo no **Storybook**.
- **Gráficos:** Recharts ou ECharts (**a decidir no P0**).
- **Planilhas:** Papa Parse (CSV) e SheetJS (XLSX).
- **Armazenamento local:** PGlite ou Dexie. Ver [ADR-0002](0002-prototipo-local-adaptadores.md).
- **Backend (fase B):** Supabase Free (Postgres + Auth + RLS) na região São Paulo, com migrations versionadas.
- **Qualidade:** Vitest, Playwright (que também gera prints e gravações para a documentação), ESLint + Prettier, axe.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Next.js / SSR | Exige servidor. O GitHub Pages só serve arquivos estáticos |
| Vue / Svelte | São boas opções, mas o React tem um ecossistema maior de componentes acessíveis (Radix) e mais gente que sabe manter |
| MUI / Mantine | Mais difíceis de deixar com identidade própria. Com o shadcn, os componentes ficam no repositório e viram o design system |
| Firebase, PocketBase, SQLite em pasta compartilhada | Ver a seção 9 do planejamento de infra (`docs/roadmap.md`) |

## Consequências
- **Positivas:** custo zero, nada para instalar, a mesma base no PC e no celular, e o design system fica sob controle do projeto.
- **Negativas / riscos:** atualizar dependências exige manutenção 1 ou 2 vezes por ano. Os componentes shadcn são copiados para o repositório, então as atualizações não chegam sozinhas.
- **A validar:** o desempenho de tabelas grandes (~700 linhas na chamada, ~20 mil pessoas na busca) em celulares simples.

## Como reverter
Hospedagem: trocar para Cloudflare Pages só muda o workflow. UI: os componentes do design system isolam o resto do app da biblioteca de base.
