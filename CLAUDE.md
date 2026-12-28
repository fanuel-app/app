# CLAUDE.md: Sistema Fanuel

Aplicativo web instalável (PWA) para organizar os grupos de jovens do Fanuel (igreja católica). Ele cuida de pessoas, equipes de servos, Crisma, retiros, células, painéis etc.

- **Público:** majoritariamente **não técnico**. A usabilidade é prioridade máxima.
- **Roadmap e decisões:** [docs/roadmap.md](docs/roadmap.md) · ADRs em [docs/tecnica/adr/](docs/tecnica/adr/) · glossário em [docs/glossario.md](docs/glossario.md).

## Fase atual

**Fase A: protótipo.** Não há login nem servidor, e os dados ficam no navegador (IndexedDB). O acesso ao armazenamento passa sempre pela interface em `app/src/core/dados/`, que tem adaptadores (local agora, Supabase na fase B). As telas nunca acessam o armazenamento direto.

## Regras inegociáveis

1. **Nenhum dado real no repositório.** O repositório é público. Seeds, fixtures, prints e vídeos usam só dados **fictícios**. Isso inclui não commitar CSV/XLSX de Forms.
2. **Nenhum segredo no repositório.** Chave secreta, string de conexão e senhas ficam em `.env` (no `.gitignore`) ou em GitHub Secrets. Scripts e Actions nunca imprimem dados nos logs.
3. **Vocabulário do grupo** em telas, código de domínio e documentação. Siga o [glossário](docs/glossario.md): Núcleo (nunca "admin"), Ministério, Célula, Servo, Ficha da pessoa, Chamada.
4. **Interface em PT-BR simples.** Nada de jargão técnico na tela, como "registro", "sincronizar banco" ou "erro 500".
5. **Toda tabela** tem `id uuid` (gerado no cliente), `created_at`, `updated_at`, `deleted_at` (soft delete) e `updated_by`.
6. **Regras de grupo são configuração** (`grupos.config`, com os valores padrão em `app/src/core/dados/base.ts`), não `if (grupo === 'crisma')` espalhado.
7. **Telas enxutas.** Pouca informação à vista e botões pequenos, sem dificultar o uso nem perder função. Vale para toda tela nova ou alterada (skill `design-system`).
8. **"Pronto" inclui documentação.** Ao terminar qualquer mudança, use a skill `documentacao`.

## Skills do projeto (`.claude/skills/`)

| Quando | Skill |
|---|---|
| Fim de qualquer mudança, ou "documente isso" | `documentacao` |
| Criar módulo/funcionalidade nova | `nova-funcionalidade` |
| Criar ou alterar tabela, view ou política | `migration-sql` |
| Criar ou alterar tela ou componente | `design-system` |
| Escrever ou revisar código, antes de commit ou push | `codigo-e-commits` |

## Comandos (em `app/`, Node 22)

- `npm run dev`: app local em http://localhost:5173
- `npm test`: testes (Vitest)
- `npm run build`: build de produção
- `npm run prints`: refaz os prints do manual (`docs/manual/img/`) com o Playwright e os dados fictícios
- `npm run tokens`: regenera `tokens.css` a partir de `src/design-system/tokens.json`

No Mac desta máquina, o Node 22 está em `/opt/homebrew/opt/node@22/bin`, que não está no PATH padrão.

## Estrutura

```
app/src/
  design-system/                 tokens, componentes, ícones, gráficos
  core/{dados, importacao, google, permissoes, layout}
  modulos/<modulo>/              telas, regras, testes e README de cada módulo
db/migrations/                   SQL, em ordem de data
docs/{tecnica, operacao, manual, acessos, templates, visual, videos}
.github/workflows/               publicação no GitHub Pages
```

- Grupos, regras e ministérios padrão: `app/src/core/dados/base.ts`. Dados fictícios: `app/src/core/dados/seed-ficticio.ts`.
- Testes ficam ao lado do código (`*.test.ts`) e rodam o SQL de verdade no PGlite.
- Ainda não existem (chegam com a fase B ou depois): `db/views`, `db/tests` (RLS) e `apps-script/`.

## Postura

- Seja realista. Quando algo não estiver confirmado (limites de serviços, comportamento de bibliotecas), diga que não está e marque **"a validar"**.
- Prefira soluções simples de manter. Quem vai manter o projeto no futuro pode ser outro voluntário.
