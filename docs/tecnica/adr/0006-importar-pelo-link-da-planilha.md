# ADR-0006: Importar pelo link da planilha, sem abrir a planilha

- **Data:** 2026-11-29
- **Status:** substituída pela [ADR-0007](0007-planilhas-conectadas-com-conta-de-servico.md)
- **Decidido por:** manutenção técnica

## Contexto
Importar colando o link é mais fácil do que achar o menu de download. O app não tem login nem servidor, e as planilhas têm CPF e dados de menores.

## Opções
1. **Ler direto pelo link.** O Google permite (o endereço `export?format=csv` responde com CORS liberado; testado com a planilha pública de exemplo do Google em 2026-11-29), mas só sem login, ou seja, com a planilha aberta para qualquer pessoa com o link. **Recusada.**
2. **Link de download.** O app monta o endereço e o navegador baixa com o login do Google de quem já tem acesso. A pessoa escolhe o arquivo baixado.
3. **Login do Google no app** (Google Picker com o escopo `drive.file`): lê a planilha escolhida sem baixar. Precisa do projeto no Google Cloud.

## Decisão
Opção 2 agora (`app/src/core/importacao/linkGoogle.ts`). Opção 3 na fase B, junto com o "Entrar com Google".

## Consequências
- **Positivas:** nenhuma planilha precisa ser compartilhada. Só aceitamos links de `docs.google.com/spreadsheets`; o link não é guardado.
- **Negativas:** ainda são dois passos e o arquivo baixado fica na pasta Downloads, com dados pessoais.
- **A validar:** planilha privada com o login do grupo; celular com o app Google Planilhas instalado; várias contas Google no mesmo navegador; exigências do escopo `drive.file`. O CSV sai no formato de data da planilha: com a configuração regional dos Estados Unidos, dia e mês vêm trocados.
