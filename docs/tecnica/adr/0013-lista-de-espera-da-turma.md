# ADR-0013: Lista de espera da turma, fora das inscrições

- **Data:** 2026-12-28
- **Status:** aceita
- **Decidido por:** Laura (Fanuel)

## Contexto
Com as vagas da Crisma preenchidas, o formulário principal é fechado e outro formulário recebe a lista de espera, com poucos campos (nome, telefone, nascimento, nome e telefone do responsável). Quando abre vaga, a pessoa é chamada e se inscreve pelo formulário principal.

## Decisão
A lista de espera tem tabelas próprias (`lista_espera` e `lista_espera_config`) e leitura própria da aba. A tela fica em **Inscrições**; a conexão, em **Planilhas conectadas**, junto com as outras planilhas. Quem espera não tem ficha nem inscrição. O app reconhece a inscrição de quem foi chamado comparando com as inscrições do ano, como nos convites.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Guardar em `inscricoes` com uma situação "espera" | A inscrição de verdade vem depois, por outro formulário com mais dados; a conferência trataria as duas como resposta repetida |
| Guardar a conexão em `planilhas_conectadas` e usar a mesma sincronização | Ela cria fichas e põe na turma; a espera não faz nenhum dos dois |
| Mandar sozinho para a espera quem chega com a turma cheia | A fila vem de um formulário separado |

## Consequências
- **Positivas:** nada do que já existe muda; a turma, a chamada e o painel não precisam saber da espera.
- **Negativas / riscos:** se a pessoa corrigir o nascimento no formulário da espera, aparece duas vezes (dá para tirar uma).
- **A validar:** leitura de uma planilha do Google real e os títulos das colunas do formulário da espera.

## Como reverter
Tirar o quadro da tela. As tabelas podem ficar sem uso.
