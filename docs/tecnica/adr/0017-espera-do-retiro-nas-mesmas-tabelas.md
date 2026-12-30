# ADR-0017: Espera do retiro nas mesmas tabelas da espera da turma

- **Data:** 2026-12-30
- **Status:** aceita
- **Decidido por:** Laura (Fanuel)

## Contexto
Os retiros da Persê e do Goff lotam. Quem fica de fora responde um formulário separado, mais curto. Chama-se na ordem, mas olhando o gênero, porque as camas são por quarto. Quem é chamado preenche a inscrição normal. É o mesmo caminho da espera da turma ([ADR-0013](0013-lista-de-espera-da-turma.md)).

## Decisão
`lista_espera` e `lista_espera_config` ganham `evento_id`: vazio é a turma do ano; preenchido, aquele retiro. A espera guarda o gênero, e as vagas podem ser divididas entre meninas e meninos (`vagas_femininas`). A tela é a mesma nos dois lugares. O grupo liga a função em `grupos.config` (`retiro_com_vagas`).

O app só conta e avisa: nunca passa alguém da espera para os inscritos.

Para a vaga não abrir no credenciamento, vale a data: do primeiro dia do retiro em diante, ninguém é chamado.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| `participacoes.status_inscricao = 'lista_espera'` | Exigiria uma ficha para quem só respondeu o formulário curto |
| Tabelas próprias do retiro | Repetiria leitura, fila e tela |
| Guardar em cada cancelamento se foi no credenciamento | Mais um dado para manter; a data já responde |
| `eventos.vagas` | As vagas ficam junto do resto da configuração da espera; a coluna continua sem uso |

## Consequências
- **Positivas:** outro grupo passa a ter vagas mudando só a configuração.
- **Negativas / riscos:** se o credenciamento for num dia anterior ao primeiro dia do retiro, um cancelamento nele ainda abre vaga. Conectar de novo a planilha de inscrição relê todas as respostas e pode avisar, sem necessidade, que alguém cancelado se inscreveu de novo.
- **A validar:** os títulos das perguntas do formulário da espera e se ele pergunta o gênero.

## Como reverter
Tirar `retiro_com_vagas` da configuração. As colunas podem ficar sem uso.
