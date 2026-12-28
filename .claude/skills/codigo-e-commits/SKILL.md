---
name: codigo-e-commits
description: Boas práticas para escrever código e fazer commits no Sistema Fanuel (reaproveitar antes de criar, nada de código morto ou repetido, nomes no vocabulário do grupo, checagens antes de commitar, commits pequenos com mensagem padronizada, e-mail privado, nada de dado real). Use ao escrever ou revisar código, antes de qualquer commit ou push, e quando pedirem "commita", "faz o commit", "revisa o código" ou "limpa o código".
---

# Código e commits

O repositório é público e quem vai manter o projeto no futuro pode ser outro voluntário. O código precisa ser **pequeno, previsível e fácil de ler** por quem não estava aqui.

## Parte 1: escrever código

### Antes de criar, procure
Antes de escrever um componente, função ou estilo novo, procure se já existe:

| Precisa de... | Já existe em |
|---|---|
| Botão, seletor, campo de busca, aviso, cartão de número, estado vazio, logo | `app/src/design-system/componentes.tsx` |
| Ícone | `app/src/design-system/icones.tsx` |
| Buscar os dados da tela, com "Carregando…" e aviso de falha | `app/src/core/useBusca.ts` + `Carregando` (`componentes.tsx`) |
| Texto de erro para a tela | `app/src/core/erros.ts` (`textoDoErro`) |
| Aviso com "Desfazer" depois de uma ação | `useAvisoTemporario` (`avisoTemporario.ts`) + `AvisoDesfazer` (`componentes.tsx`) |
| Data por extenso, hoje, porcentagem | `app/src/core/datas.ts` (`dataEscrita`, `hojeIso`, `porcentagem`) |
| Título da página, com a explicação embaixo | `app/src/core/layout/CabecalhoPagina.tsx` |
| "1 pessoa", "3 pessoas" | `app/src/core/plural.ts` (`plural`) |
| Telefone, nascimento formatados | `app/src/modulos/pessoas/formato.ts` |
| Busca por nome, sem acento e com letra errada | `app/src/core/importacao/texto.ts` (`normalizar`, `buscaCombina`) |
| Quem pode o quê | `app/src/core/permissoes/perfis.ts` |
| Ler ou gravar dados | `RepositorioDados` (`app/src/core/dados/repositorio.ts`) |
| Regra de um grupo | `grupos.config` (padrões em `app/src/core/dados/base.ts`) |

```bash
grep -rn "nomeParecido" app/src
```

Se a mesma coisa aparecer em **2 ou mais lugares**, ela vira uma função ou componente compartilhado. Copiar e colar entre telas não é permitido.

### Regras
1. **Camadas:**
   - As telas falam só com `useApp().dados`, nunca com o PGlite.
   - O SQL fica nos adaptadores (`pglite-*.ts`) e nas migrations.
   - As regras de negócio ficam em funções puras e testáveis (ex.: `semelhantes.ts`), fora do componente.
2. **Nomes em português, com o vocabulário do grupo** (`docs/glossario.md`): `pessoa`, `servo`, `encontro`, `chamada`, `Núcleo`. Use nomes que dizem o que a coisa é (`irmaosConfirmados`), não `dados2` ou `tmp`.
3. **Nada de código morto:**
   - Nada de função, export, CSS, dependência ou arquivo sem uso.
   - Nada de código comentado "para depois": o histórico do git guarda o que foi apagado.
   - Exporte só o que outro arquivo usa.
4. **Tipos de verdade:**
   - Nada de `any`, e `!` só quando for óbvio pelo contexto.
   - Dados que vêm de fora (planilha, arquivo) passam por um schema Zod.
5. **Sem cor ou tamanho solto.** Use só os tokens do design system (skill `design-system`).
6. **Textos de tela em PT-BR simples.** Erros dizem o que fazer, sem jargão técnico.
7. **Comentários dizem o porquê**, não o quê. Uma linha `/** ... */` em cima de cada componente ou função exportada.
8. **Teste ao lado do código** (`*.test.ts`) para toda regra de negócio e para todo bug corrigido. O teste roda o SQL de verdade no PGlite.
9. **Mudança no banco = migration nova.** Nunca edite uma migration que já foi publicada (skill `migration-sql`). Depois de criar uma, reinicie o servidor de dev.
10. **Simples primeiro.** Não crie abstração "para o futuro". Prefira três linhas claras a um helper genérico usado uma vez só.

## Parte 2: antes de commitar

Rode em `app/` (Node 22: `export PATH=/opt/homebrew/opt/node@22/bin:$PATH`):

```bash
npx tsc -b && npx eslint src && npx vitest run && npm run build
```

Tudo precisa passar. O eslint pode ter só avisos já conhecidos (hoje, um em `core/contexto.tsx`), nunca erros.

Depois, confira o que vai entrar:

```bash
git status --short
git diff --staged
```

**Checklist de segurança (repositório público):**
- [ ] Nenhum dado real: nome, telefone, CPF, e-mail ou endereço de pessoa de verdade, em código, teste, seed, doc ou print.
- [ ] Nenhum CSV, XLSX ou exportação do app (`*.zip`, `*.json` de backup).
- [ ] Nenhum segredo: chave, token, senha, string de conexão, `.env`.
- [ ] Nenhum caminho pessoal (`/Users/...`) em docs ou código.
- [ ] Nenhum arquivo local: `.claude/launch.json`, `node_modules`, `dist`.

```bash
git diff --staged | grep -nEi "senha|password|secret|token|api[_-]?key|/Users/|@gmail|\b[0-9]{3}\.?[0-9]{3}\.?[0-9]{3}-?[0-9]{2}\b"
```

Um resultado nesse grep não é proibido por si só (testes usam CPF fictício, por exemplo), mas cada linha precisa ser conferida.

**Documentação:** se a mudança é visível para quem usa, ou se mexeu em dados ou decisões, rode a skill `documentacao` antes. O CHANGELOG vai no mesmo commit da mudança.

## Parte 3: fazer o commit

### Um commit = uma mudança
- Cada commit faz **uma coisa** e deixa o app funcionando (checagens passando).
- Não misture assuntos. Uma correção de bug e uma tela nova são dois commits.
- Refatoração ou limpeza vai em commit separado da funcionalidade.
- Adicione os arquivos pelo nome (`git add caminho/arquivo`), nunca `git add -A` ou `git add .` às cegas.

### Mensagem
Em português, no imperativo, com a **área** na frente:

```
<área>: <o que muda, em até ~60 caracteres>

<Por que mudou e o que a pessoa vai notar. Opcional quando o título
já diz tudo. Linhas de até ~72 caracteres.>

Co-Authored-By: ...
```

| Área | Quando |
|---|---|
| `pessoas`, `chamada`, `servos`, `retiros`, `painel`, `inicio`... | O módulo em `app/src/modulos/` |
| `design-system` | Tokens, componentes, ícones |
| `dados` | `core/dados`, adaptadores, interface |
| `banco` | Migrations em `db/` |
| `importacao` | Assistente de importação |
| `docs` | Só documentação |
| `ci` | `.github/workflows` |
| `projeto` | Configuração, dependências, CLAUDE.md, skills |

Exemplos bons:
```
pessoas: confirmar irmãos na conferência
dados: buscarPorCondicoes não repete a mesma pessoa
banco: tipo "irmaos" em pares_conferidos
projeto: remover dependências sem uso
```

Exemplos ruins: `ajustes`, `wip`, `fix`, `atualizações`, `commit final`.

Escreva a mensagem com heredoc, para não quebrar acentos e quebras de linha:

```bash
git commit -F - <<'EOF'
pessoas: confirmar irmãos na conferência

Facilita falar com a família numa ligação só.

Co-Authored-By: ...
EOF
```

### Autoria
- O e-mail do commit é o **noreply do GitHub** (`...@users.noreply.github.com`), configurado só neste repositório (`git config user.email`, sem `--global`). Nunca o e-mail pessoal.
- Antes do primeiro commit da sessão, confira: `git config user.email`.

## Parte 4: push

- **Push na `main` publica o site** (`.github/workflows/publicar.yml` → GitHub Pages). Só faça push com as checagens passando.
- **Nunca faça push sem a pessoa pedir ou confirmar.** O push torna o código público.
- Nunca use `--force` na `main`, nunca reescreva commits já enviados e nunca pule hooks (`--no-verify`).
- Depois do push, confira se a Action passou (`gh run list --limit 1`) e se o site abriu.
- Mudança grande ou arriscada vai numa branch com Pull Request, para revisar antes de publicar.

## Revisão rápida
- [ ] Procurei antes de criar algo novo
- [ ] Nada repetido, nada sem uso, nada comentado
- [ ] Nomes no vocabulário do grupo
- [ ] Teste para a regra ou o bug
- [ ] `tsc`, `eslint`, `vitest` e `build` passando
- [ ] Checklist de segurança conferido
- [ ] Documentação e CHANGELOG atualizados
- [ ] Commit pequeno, com `área: mensagem` e e-mail noreply
