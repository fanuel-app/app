# ADR-0016: Criar planilhas no Google Drive de quem usa o app

- **Data:** 2026-12-30
- **Status:** aceita
- **Decidido por:** Laura e manutenção técnica

## Contexto
No credenciamento do retiro, várias pessoas de fora do grupo marcam ao mesmo tempo, e o app ainda não tem servidor. A planilha do Google resolve isso e serve de plano B. Ela precisa de uma aba por mesa, e baixar um arquivo para depois importar é trabalhoso.

## Decisão
O app monta um .xlsx e o envia para o Drive da própria pessoa, que o Google transforma em planilha (`app/src/core/google/criarPlanilha.ts`). A entrada usa o Google Identity Services, direto do navegador, com o escopo `drive.file`: o app só alcança os arquivos que ele mesmo criou. O acesso dura cerca de uma hora, fica só na memória e nunca é guardado.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Copiar e colar | Cai tudo em uma aba só |
| Baixar o .xlsx e importar | Muitos passos, pior no celular |
| Conta de serviço (ADR-0007) | A chave fica em 1 ou 2 aparelhos, só lê, e a planilha não seria da pessoa |

## Consequências
- **Positivas:** um toque; a planilha é de quem criou, que decide com quem compartilhar; sem segredo no código.
- **Negativas / riscos:** a tela do credenciamento carrega um programa do Google. Nomes de participantes vão para o Drive da pessoa: por isso a planilha não leva telefone nem dados de saúde. É uma cópia: o que for marcado nela não volta para o app.
- **Validado em 2026-12-30:** com uma conta real, no computador, no modo de teste do Google.
- **A validar:** no iPhone e com o app instalado. Pela documentação do Google, `drive.file` não é sensível e dispensa a tela de "app não verificado".

## Como reverter
Apagar `criarPlanilha.ts`, `cliente.ts` e o botão, e excluir o cliente no Google Cloud.
