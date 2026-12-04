---
name: documentacao
description: Atualiza a documentação do Sistema Fanuel depois de qualquer mudança (feature, tela, tabela, decisão, procedimento). Use ao terminar uma tarefa, quando pedirem "documente", "atualize a doc", "escreva o manual", "crie uma ADR", ou para checar se a documentação está desatualizada antes de fechar uma versão.
---

# Documentação do Sistema Fanuel

A documentação é um pilar do projeto. Ela é organizada em **6 camadas por público**, e uma mudança só está "pronta" quando todas as camadas afetadas foram atualizadas.

| # | Camada | Público | Pasta | Template |
|---|---|---|---|---|
| 1 | Técnica | Quem desenvolve | `docs/tecnica/` + `app/src/modulos/<m>/README.md` | `docs/templates/adr.md`, `docs/templates/readme-modulo.md` |
| 2 | Operação | Manutenção técnica, Núcleo | `docs/operacao/` | (passo a passo numerado) |
| 3 | Manual de uso | Coordenações, ministérios, servos | `docs/manual/` | `docs/templates/artigo-manual.md` |
| 4 | Visual e resumida | Todos | `docs/visual/` | `docs/templates/guia-rapido.md` (skill `guia-visual`, quando existir) |
| 5 | Vídeos | Todos | `docs/videos/` | `docs/templates/roteiro-video.md` (skill `roteiro-video`, quando existir) |
| 6 | Acessos | Núcleo, coordenações | `docs/acessos/` | — |

Sempre: `docs/CHANGELOG.md` (duas partes: "Para quem usa" e "Técnico") e `docs/glossario.md` quando surgir um termo novo.

## Passo 1: descobrir o que mudou
Rode `git diff --stat` (ou revise os arquivos alterados na conversa) e classifique cada mudança:

| Se mudou... | Atualize |
|---|---|
| Decisão de arquitetura, biblioteca, serviço, regra estrutural | **Nova ADR** (próximo número) + índice em `docs/tecnica/adr/README.md` |
| Tabela, coluna, view, política | `docs/tecnica/dados/modelo.md` (+ camada 6 se mudou quem vê o quê) |
| Módulo novo ou regra de negócio | README do módulo |
| Tela nova ou alterada | Artigos do manual cujo `telas:` inclui a rota, os guias rápidos e os vídeos com essa rota (ver passo 2) |
| Procedimento de deploy, backup, contas | `docs/operacao/` |
| Algo visível para o usuário | CHANGELOG → "Para quem usa" |

## Passo 2: mapa tela ↔ documentação
Os artigos de manual, guias rápidos e roteiros de vídeo têm `telas: [...]` no frontmatter. Os artigos do manual aparecem dentro do app (página **Ajuda** e botão **?**): artigo novo entra na lista do `docs/manual/README.md`, numa seção `###`, e `telas:` precisa ser uma rota que existe em `App.tsx` (o teste `modulos/ajuda/ajuda.test.ts` confere). Para cada rota alterada:
```bash
grep -rl "telas:.*<rota>" docs/manual docs/visual docs/videos
```
- Artigo/guia afetado: atualize o texto, regenere os prints com `npm run prints` (em `app/`; roteiro em `app/e2e/prints.spec.ts`; tela nova ganha um passo lá; cada print entra no artigo logo abaixo do passo que mostra, como `![descrição](img/<artigo>-<número>.jpg)`), e atualize `atualizado_em`.
- Vídeo afetado por mudança **visual ou de fluxo**: mude `status` para `regravar` e atualize a tabela em `docs/videos/README.md`. Não marque se a mudança não aparece no vídeo.

## Passo 3: escrever com a linguagem certa para o público
- **Camadas 1–2:** técnica e precisa. Cite arquivos (`caminho:linha`). Diga o **porquê**. Marque o que não foi confirmado como **"a validar"**.
- **Camadas 3–4–5:** para quem **não é técnico**.
  - Frases curtas, um passo por linha, sempre o nome exato do botão em **negrito**.
  - Nunca use: registro, banco de dados, sincronizar, upload, erro 500, admin, deletar.
  - Use os termos do `docs/glossario.md` (ex.: "Núcleo", "Ficha da pessoa", "Chamada").
  - Diga o resultado esperado ("Pronto! O nome fica verde.") e como resolver os problemas comuns.
- **Camada 6:** simples, mas exata sobre quem vê o quê.

## Passo 4: regras de segurança (repositório público)
- Prints, exemplos e vídeos usam **somente dados fictícios** (gerados por `app/src/core/dados/seed-ficticio.ts`). Nunca use nomes, telefones ou fotos reais.
- Nunca escreva senhas, chaves, códigos de recuperação ou strings de conexão em nenhum documento.

## Passo 5: fechar
- Atualize `docs/CHANGELOG.md` em `[Não lançado]`.
- Se o roadmap mudou, atualize `docs/roadmap.md` e registre o motivo numa ADR.
- Informe ao usuário, em uma lista curta, quais documentos foram atualizados e quais vídeos ficaram com `regravar`.

## Checagem de fim de versão
Quando pedirem para fechar uma versão:
1. Rode o passo 2 para **todas** as rotas alteradas desde a última tag.
2. Confirme que não sobrou `TODO`/`a escrever` em artigos de telas já entregues.
3. Mova `[Não lançado]` do CHANGELOG para a versão, com data.
