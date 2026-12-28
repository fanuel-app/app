---
name: nova-funcionalidade
description: Roteiro para criar um módulo ou funcionalidade nova no Sistema Fanuel (ex. presença da Crisma, equipes, retiros, células, finanças) seguindo o padrão do projeto. Use quando pedirem para implementar uma feature, um módulo, uma tela nova com dados, ou ao começar uma versão do roadmap (P1, P2, C1...).
---

# Nova funcionalidade

Antes de começar, leia `docs/roadmap.md` (em qual versão a funcionalidade está), `docs/glossario.md` e `docs/tecnica/dados/modelo.md`.

## 1. Entender e alinhar
- Escreva em 3 a 5 linhas: **quem** usa (perfis), **qual tarefa** a pessoa faz, e **em qual aparelho** principalmente (PC ou celular).
- Defina o que é configurável por grupo e o que é fixo. Regras específicas de grupo vão para `grupos.config` (padrões em `app/src/core/dados/base.ts`), nunca para `if (grupo === 'x')` nas telas.
- Se a decisão for estrutural, registre uma ADR (skill `documentacao`).

## 2. Dados
Use a skill `migration-sql`: migration, views, permissões por perfil e testes.

## 3. Camada de dados
- Adicione as operações na interface de `app/src/core/dados/`, implementadas **no adaptador local** (e no Supabase, na fase B).
- As telas nunca importam o armazenamento direto.
- Se o módulo tem formulário ou importação, os schemas Zod ficam em `app/src/modulos/<modulo>/schemas.ts` (hoje, só `pessoas`), e os mesmos schemas validam os dois.
- O SQL do adaptador local fica em `app/src/core/dados/pglite-<assunto>.ts`, não no módulo.

## 4. Telas
Use a skill `design-system`. Estrutura do módulo:
```
app/src/modulos/<modulo>/
  NomeDaTela.tsx     uma por tela, direto na pasta (e os componentes que só ela usa)
  regras.ts          cálculos e regras, sem React
  <modulo>.test.ts   testes das regras, ao lado do código
  README.md
```
- A rota entra em `app/src/App.tsx` e o item de menu em `app/src/core/layout/Moldura.tsx`.
- Um `.css` próprio (ex.: `equipe.css`) só quando os estilos são muitos e só do módulo.
- Permissões na tela vêm de `app/src/core/permissoes/` (no protótipo, o perfil vem do "Ver como"). Esconder um botão **não é segurança**. A regra real fica no banco (fase B).
- Telas de celular: uma ação principal, alvos de toque ≥ 44px.
- Tela enxuta: siga "Telas enxutas" da skill `design-system`.

## 5. Dados fictícios
Estenda o gerador em `app/src/core/dados/seed-ficticio.ts` para que a funcionalidade tenha dados realistas na demonstração, nos testes e nos prints.

## 6. Testes
- Vitest para as regras de negócio (ex.: cálculo de "em risco").
- Teste de SQL e permissões (skill `migration-sql`).
- Playwright: hoje só gera os prints do manual (`app/e2e/prints.spec.ts`). Tela com artigo ganha um passo lá. Teste automático do fluxo principal ainda não existe: teste à mão em 375px e 1280px.

## 7. Documentação (obrigatório)
Rode a skill `documentacao`: README do módulo, artigo(s) de manual com `telas:`, CHANGELOG e glossário.

## Checklist final
- [ ] Vocabulário do glossário nas telas e no código
- [ ] Regras de grupo em configuração
- [ ] Soft delete + "Desfazer"
- [ ] Funciona no celular (testado em 375px) e no PC
- [ ] Estados vazio, carregando e erro escritos em linguagem simples
- [ ] Nenhum dado real ou segredo no diff
- [ ] Testes passando
- [ ] Documentação atualizada
