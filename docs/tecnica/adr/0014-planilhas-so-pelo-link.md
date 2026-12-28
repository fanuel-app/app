# ADR-0014: Planilhas entram só pelo link do Google

- **Data:** 2026-12-28
- **Status:** aceita (substitui a [ADR-0005](0005-leitura-de-planilhas-sem-biblioteca.md) na leitura de arquivos)
- **Decidido por:** Laura

## Contexto
Havia dois caminhos para trazer uma planilha: baixar e escolher o arquivo, ou conectar pelo link ([ADR-0007](0007-planilhas-conectadas-com-conta-de-servico.md)). Com o link, o caminho do arquivo não tem uso previsto, e ter os dois confundia.

## Decisão
O app lê planilhas só pelo link. **Conectar planilha** continua acompanhando; **Trazer histórico** lê uma vez só, inclusive a turma de um ano anterior. A leitura de CSV e XLSX saiu do código. Continuam o CSV que o app gera (listas e planilha modelo) e a cópia de tudo (`.json`).

## Consequências
- **Positivas:** um caminho só, menos telas e menos código.
- **Negativas:** sem a chave do Google no aparelho, nenhuma planilha entra. Um Excel guardado no Drive precisa antes ser salvo como Planilhas Google.
- Para voltar a ler arquivos, recuperar `lerArquivo` do histórico do git.
