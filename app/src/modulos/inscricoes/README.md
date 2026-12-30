# Módulo Inscrições

## Para que serve
Conferir quem se inscreveu antes de entrar na turma: quem não tem problema entra direto; quem tem espera com o motivo. A **lista de espera** guarda quem aguarda abrir vaga.

## Grupos que usam
Os que têm `'inscricoes'` em `modulos` (`core/dados/base.ts`): hoje só a Crisma. `conferir_inscricoes_desde` diz a partir de que ano quem já está na turma também é conferido (dado faltando e ficha repetida); a idade é conferida em qualquer ano que tenha regra.

## Telas
| Rota | Tela | Quem acessa | Manual |
|---|---|---|---|
| `/g/:grupo/inscricoes` | `Inscricoes.tsx` | secretaria e coordenação geral do grupo, coordenação geral do Fanuel | [conferir-inscricoes.md](../../../../docs/manual/conferir-inscricoes.md) e [lista-de-espera.md](../../../../docs/manual/lista-de-espera.md) |

O Início do grupo avisa quantas esperam. A aba **Salinhas** (`/g/:grupo/inscricoes/salinhas`) é do módulo [salinhas](../salinhas/README.md).

## Arquivos
- `regras.ts`: funções puras (problemas, listas, efeito da regra, convites, mensagens).
- `carregar.ts`: junta os dados e põe na turma quem ficou sem problema (`confirmarProntas`, chamada depois de cada decisão, mudança de regra e leitura da planilha).
- `triagem.ts`: separa as respostas da planilha (conectada ou arquivo) em quem entra e quem espera; relê uma vez as planilhas antigas.
- `core/dados/pglite-inscricoes.ts`: SQL (ler, decidir, desfazer, apagar de vez, convites).
- Lista de espera: `ListaEspera.tsx` e `espera.css` (tela), `PlanilhaEspera.tsx` e `atualizarEspera.ts` (conexão), `espera.ts` (ler a aba, fila, vagas, mensagem), `core/dados/tipos-espera.ts` e `pglite-espera.ts`.

## Regras de negócio
- **Problemas:** idade fora da regra; data, celular ou CPF que não deu para ler (resolvido quando o campo é preenchido); sem nascimento; sem celular nenhum (da pessoa ou do responsável); respondeu de novo com dados diferentes; parece (ou é) alguém que já existe. CPF em branco não segura.
- **Mesma pessoa** sem nada diferente: o app junta sozinho. Com dúvida, é preciso responder antes de aceitar como exceção.
- **Correções** feitas no app não são desfeitas pela planilha: resposta já tratada não é lida de novo, e campo que repete o que a pessoa tinha respondido não conta como novidade.
- **Não aceitar** não apaga; a pessoa sai de turma, chamada, faltas, painel e carômetro e não volta por importação.
- **Regra de idade:** ninguém sai da turma sozinho quando ela muda. Decisões feitas à mão não mudam. No ano novo o app sugere a do ano anterior, sem salvar.
- **Convidar:** não aceitos no ano anterior por serem novos demais, que cabem na regra do ano. Quem já se inscreveu (antes ou depois do convite, reconhecido como a mesma pessoa) aparece como **Já se inscreveu**, no fim, e não conta no número. O app não envia nada.

## Lista de espera (ADR-0013)
- Vem de um formulário próprio, numa aba de planilha com nome, telefone, nascimento e nome e telefone do responsável. Conecta em **Planilhas conectadas** (destino **Lista de espera**) e atualiza junto com as outras, sem passar pela importação: ninguém ganha ficha nem entra na turma.
- **Ordem:** a linha da planilha. Sem prioridades. Fora da regra de idade, sem nascimento legível ou já inscrito vai para o fim, sem número.
- **Desistência antes de começar:** botão **Desistiu** em Confirmadas. É um `nao_aceitar` com motivo `desistiu`: tira da turma (não conta como saída) e conta à parte.
- **Repetidos:** a resposta idêntica (mesmo nome e nascimento) é juntada na leitura. Nome um pouco diferente, com mesmo nascimento ou celular: a segunda sai da fila como **parece repetida de…**. Só o nome igual, com outros dados: fica na fila, com aviso para conferir.
- **Vagas:** o total é escrito à mão. Dá para chamar: total menos quem está na turma (sem quem saiu) menos quem já foi chamado e ainda não se inscreveu, até o tamanho da fila. Quem está em **Para conferir** sem ter entrado na turma não ocupa vaga.
- **Chamar:** WhatsApp com o link do formulário principal; **Marcar que chamei** guarda o dia. Sem prazo. A resposta chega pela planilha das inscrições e segue a conferência de sempre.
- Ler de novo não duplica (mesmo nome e nascimento), não perde a chamada e não traz quem foi tirado da lista. Linha apagada na planilha continua no app.

## Testes
`espera.test.ts` (fila, vagas, mensagem e banco), `regras.test.ts` e `core/dados/pglite-inscricoes.test.ts` (inclui abrir um banco anterior à tela com 320 inscrições inventadas).

## Pendências
- Pagamento, retiros e outros grupos: fora do escopo (a lista de espera do retiro usa a mesma `ListaEspera.tsx`; ver [retiros](../retiros/README.md)).
- Lista de espera: não há **Apagar de vez** (quem é tirado fica guardado, escondido), e a leitura com planilha do Google real está **a validar**.
- Duas fichas na turma, as duas com história: o app não junta sozinho.
- **A validar:** tempo de guarda dos não aceitos; regra de acesso no banco (fase B).
