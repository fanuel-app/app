# ADR-0012: Inscrições conferidas antes da turma

- **Data:** 2026-12-18
- **Status:** aceita.
- **Decidido por:** Laura

## Contexto
Na Crisma, toda resposta da planilha virava ficha e matrícula na hora, a não ser quando parecia ser alguém que já existe. Idade fora da regra, CPF errado ou celular incompleto entravam na turma e só eram notados depois. Faltava também um jeito de dizer "esta inscrição não foi aceita" sem apagar nada e sem a pessoa voltar na próxima leitura da planilha.

Quando a tela chegou, já havia uma turma inteira importada de uma planilha conectada no aparelho: essa turma não podia mudar.

## Decisão
1. **Tela Inscrições**, ligada por configuração do grupo (`modulos: ['inscricoes']` em `base.ts`). Hoje só a Crisma.
2. **Quem tem problema não tem ficha nem matrícula.** Espera na tabela `inscricoes`, com o que respondeu. Assim não aparece em turma, chamada, faltas, painel, carômetro ou Pessoas sem precisar de filtro em cada tela.
3. **A situação é calculada, não gravada.** Quem está na turma e não tem linha em `inscricoes` é uma inscrição confirmada; os problemas saem de funções puras (`modulos/inscricoes/regras.ts`). Só se grava o que alguém decidiu ou o que não dá para recalcular (o texto que não deu para ler, as respostas anteriores).
4. **A migration só cria.** Nenhuma ficha, matrícula ou planilha muda. A turma antiga aparece em Confirmadas; a planilha já conectada é relida uma vez para achar dados errados, sem tirar ninguém da turma.
5. **Não aceitar** apaga a matrícula por `deleted_at` e guarda motivo e data. A pessoa continua com a ficha (se tinha) e não volta por importação.
6. **Apagar de vez é exceção ao soft delete** (regra 5 do `CLAUDE.md`): apaga de verdade os dados da pessoa (LGPD). Fica só a linha em `inscricoes` sem dado nenhum, com a impressão digital da resposta, para ela não voltar da planilha.
7. **Desfazer** restaura as linhas como estavam (cópia das linhas afetadas, devolvida pela própria operação).
8. A regra de idade fica em `regras_inscricao`, por grupo e ano. `inscricoes` e `regras_inscricao` têm `evento_id` opcional para um dia servirem a retiros; nenhuma tela usa.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Criar a ficha e a matrícula e marcar como "pendente" | Toda consulta de turma, chamada, faltas, painel e carômetro teria de lembrar de excluir os pendentes |
| Gravar a situação de todo mundo em `inscricoes` (preencher as antigas na migration) | Mexe em 300+ linhas reais de uma vez, e a situação gravada fica velha quando a ficha ou a regra muda |
| Regra de idade em `grupos.config` | Muda de ano para ano e precisa de histórico; aparelho com dados antigos guarda a configuração antiga |

## Consequências
- **Positivas:** turma limpa desde a entrada; a turma antiga não muda; outros grupos ligam a tela só com configuração.
- **Negativas / riscos:**
  - uma pessoa esperando não existe em **Pessoas**: quem procurar por lá não acha;
  - a comparação "parece a mesma pessoa" roda ao abrir a tela e o Início (cerca de 650 fichas: sem demora percebida no teste; **a validar** em celular antigo);
  - cópia exportada antes desta versão não tem as tabelas novas (entra normalmente, sem inscrições guardadas).
- **A validar:** por quanto tempo guardar os dados de quem não foi aceito ([nota de LGPD](../../acessos/inscricoes-lgpd.md)).

## Como reverter
Tirar `'inscricoes'` dos módulos da Crisma: a tela some e a planilha volta a entrar direto. Quem estiver esperando fica guardado em `inscricoes` e precisa ser importado de novo (ou a tela ligada de volta).
