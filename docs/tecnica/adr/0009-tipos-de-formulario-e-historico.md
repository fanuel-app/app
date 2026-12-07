# ADR-0009: Tipo de formulário na importação e histórico em modelos fixos

- **Data:** 2026-12-03
- **Status:** aceita. Complementa a importação guiada (P1) e as planilhas conectadas ([ADR-0007](0007-planilhas-conectadas-com-conta-de-servico.md)).
- **Decidido por:** Laura

## Contexto
1. Há mais de um formulário de inscrição: no grupo (turma do ano), em retiro e de servos. Cada um tem perguntas diferentes e leva a pessoa para um lugar diferente. A importação só sabia pôr na turma (arquivo) ou na turma/retiro (planilha conectada), e mostrava os mesmos campos para todos.
2. A Crisma tem dados de 2025 e 2026 em planilhas diversas, já tratadas à mão, que não estão no formato de formulário (casas, presenças, saídas, crismados, retiros). Depois deles, só entram planilhas de formulário.

## Decisão
- **A importação começa por "Que formulário é este?"**: inscrição no grupo (`turma`), num retiro (`retiro`) ou de servos (`servos`). O tipo decide para onde a pessoa vai (`crisma_matriculas`/`grupo_participantes`, `participacoes` ou `equipe_membros` com papel `servo` e sem ministério) e quais campos da ficha aparecem (`camposDoTipo`: sacramentos e ano escolar só na turma; nos outros, viram resposta da inscrição).
- **Retiro que ainda não está no app** é criado junto com a importação (`PedidoImportacao.retiroNovo`) e apagado se ela for desfeita.
- **Um modelo de formulário de retiro, o mesmo para todos os grupos** (`modulos/pessoas/modelo-retiro.ts`, manual `modelo-formulario-retiro.md`). Um teste garante que o app reconhece cada pergunta do modelo.
- **Histórico em lugar à parte** (`/g/:grupo/pessoas/historico`), com **modelos fixos** de planilha, um por tipo de informação: casas e salinhas, quem saiu e quem crismou, presenças (uma coluna por encontro, com a data no título) e retiros passados. A turma do ano entra antes pela importação normal; os outros modelos acham a pessoa pelo nome (e pelo nascimento) entre quem está na turma daquele ano. Retiros procuram em todo o app e criam ficha mínima para quem não está.
- O histórico **não muda a ficha**, só os vínculos do ano. Usa as mesmas tabelas `importacoes`/`importacao_itens` e o mesmo "Desfazer" (com `antes.reativar` para o que foi apagado e `antes.voltar` para a situação na turma).
- Chamada já feita no app vale mais que a planilha de presenças.

## Alternativas consideradas
- **Passar o histórico pela importação de formulário:** ela é "uma linha por pessoa que se inscreveu" e não sabe gravar casa, presença, saída nem retiro de anos passados.
- **Script fora do app:** exigiria alguém técnico para rodar, sem "Desfazer" e sem conferência de nomes parecidos.
- **Mapeamento livre de colunas no histórico:** mais flexível, mas é uma tela a mais para algo usado poucas vezes. Os modelos fixos são mais simples de explicar e de manter.

## Consequências
- **Positivas:** um caminho só para cada tipo de formulário; os retiros de todos os grupos podem usar o mesmo Form; o histórico entra uma vez, com conferência e "Desfazer", sem código fora do app.
- **Negativas:** quem tem o histórico precisa reorganizar as planilhas nos modelos. Nome escrito de outro jeito na planilha antiga fica de fora até ser corrigido.
- **A validar:** os títulos e o texto das autorizações do modelo de retiro, com as coordenações e com a assessoria jurídica (a pergunta sobre saúde é dado sensível). O modelo de formulário de servos ainda não existe.

## Atualização (2026-12-07)
As planilhas reais da Crisma não seguem os modelos à risca. O app passou a aceitá-las como estão (título em cima, chamada com datas e temas em duas linhas, listas sem "Situação") em vez de pedir que a pessoa as reorganize. O modelo "casas e salinhas" virou "salinhas e células": a casa não entra no histórico.
