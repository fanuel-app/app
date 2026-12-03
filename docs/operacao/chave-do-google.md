# Criar a chave do Google para as planilhas conectadas

> Para a manutenção técnica. Os nomes dos menus do Google podem mudar (**a validar** na primeira vez).

Use a conta do Fanuel ou da Crisma. Se criar em outra, inclua a conta do Fanuel como **Proprietário** do projeto (IAM).

1. Entre em https://console.cloud.google.com e crie um projeto (ex.: `fanuel-app`). Não é preciso cadastrar cartão (**a validar**).
2. Em **APIs e serviços › Biblioteca**, procure **Google Sheets API** e toque em **Ativar**.
3. Em **IAM e administrador › Contas de serviço**, crie uma conta (ex.: `planilhas`). **Não dê nenhum papel a ela.**
4. Abra a conta, vá em **Chaves › Adicionar chave › Criar nova chave › JSON**. O arquivo é baixado.
5. Em cada planilha, toque em **Compartilhar** e inclua o e-mail da conta como **Leitor**. Só as planilhas necessárias, nunca a pasta inteira.
6. No app, em **Pessoas › Planilhas conectadas**, escolha o arquivo. Depois apague-o da pasta Downloads e esvazie a lixeira.

Se aparecer que a criação de chaves está bloqueada, é uma regra da organização do Google: peça a quem administra a conta ou crie o projeto numa conta sem organização.

## Cuidados
- Uma chave por aparelho, em no máximo 2 aparelhos de confiança.
- Nunca mande a chave por mensagem, e-mail ou chat (nem para o Claude), nunca a guarde no Drive compartilhado e nunca a coloque no GitHub.
- **Vazou ou perdeu o aparelho?** Apague a chave em **Contas de serviço › Chaves**. Ela para de valer. Depois crie outra.
- Anote em [contas-e-acessos.md](contas-e-acessos.md) quantas chaves existem e em que aparelho está cada uma (sem o conteúdo).
- Na virada do ano, tire o compartilhamento das planilhas antigas e troque a chave.
