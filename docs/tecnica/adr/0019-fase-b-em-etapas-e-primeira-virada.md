# ADR-0019: Fase B em etapas, com Crisma, equipes e retiros na primeira virada

- **Data:** 2026-12-30
- **Status:** aceita
- **Decidido por:** a usuária (quem cuida do sistema)

## Contexto
A fase B (login e dados compartilhados) vem antes de Financeiro e Células. Faltava definir a ordem do trabalho, o que entra no primeiro uso real e quem dá acesso a quem. O plano gratuito do Supabase não faz backup, e os dados incluem saúde e menores de idade.

## Decisão
1. **Primeira virada:** Crisma (inscrições, turma e chamada), equipes de servos de todos os grupos e retiros. Os convites são por partes: primeiro a Crisma, depois os outros grupos.
2. **A Acolhida entra na primeira virada**, porque monta famílias e escalas nos retiros. Ela não vê o celular, e o RLS esconde linhas, não colunas. Por isso, os contatos vão para uma tabela separada, antes de haver dado real.
3. **O perfil vem da equipe do ano** (`equipe_membros`), encontrado pelo e-mail Google. Ninguém escolhe o próprio perfil. O banco confere o papel a cada pedido, então uma mudança vale na hora.
4. **Só a coordenação geral do Fanuel torna alguém coordenação geral de um grupo**, porque esse papel vê todos os grupos. A coordenação geral de cada grupo cuida do resto da própria equipe. No protótipo, a do grupo também pode: muda na etapa 2.
5. **Backup restaurado antes do primeiro dado real.**
6. **O modo local continua:** localhost e demonstração com dados fictícios e "Ver como".
7. **Depois da virada:** retiro de servos, links de convidado, planilhas lidas pelo servidor, telas de uso e saúde técnica, código por e-mail, Financeiro e Células.

As etapas e como saber que cada uma está pronta ficam no [roadmap](../../roadmap.md#fase-b-produção).

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Só as equipes primeiro | Menos risco, mas pouca gente usaria e a Crisma continuaria em um computador só |
| Crisma e a equipe dela primeiro | Era a recomendação inicial. A usuária preferiu levar todos os grupos de uma vez |
| Retiros depois da virada | A usuária quer os retiros já na primeira |
| Acolhida depois | Ela faria falta nos retiros, e separar os contatos com dados reais no banco é mais delicado |

## Consequências
- **Positivas:** uma virada só; as mudanças delicadas no banco são feitas antes de haver dado real; as telas continuam podendo ser simuladas no localhost.
- **Negativas / riscos:**
  - a primeira virada fica maior e demora mais;
  - o app mantém dois modos, o local e o compartilhado;
  - depois da virada, mudar uma tabela com dados pede backup, conversão e ensaio no banco de testes.
- **A validar:**
  - manter o PGlite como cópia local e enviar só as linhas mudadas por uma função no servidor, em vez de reescrever cerca de 100 operações. A etapa 4a existe para provar isso. Se não der, as etapas 4b e 4c crescem bastante;
  - "Apagar de vez" (ADR-0012) apaga linhas de verdade e precisa de tratamento próprio na cópia dos outros aparelhos.

## Como reverter
Até a virada, nada muda para quem usa o protótipo. Se a primeira virada ficar grande demais, dá para tirar os retiros (etapa 4c) e a Acolhida e fazer uma segunda virada.

## Atualização (2026-12-30): celular não é dado restrito
A usuária decidiu que o celular da pessoa não precisa ser tratado como dado sensível. Quem vê a ficha vê o celular, inclusive a Acolhida do próprio grupo. Muda o item 2 da decisão: a separação em outra tabela passa a valer só para endereço, sacramentos e contato dos responsáveis (o CPF já fica separado). O app muda na etapa 2.

## Atualização (2026-12-30): a pessoa pede acesso
A coordenação não digita e-mails. A pessoa entra com o Google, o pedido aparece para a coordenação, que escolhe quem é na equipe e libera. Até a liberação, ela não vê nada. Completa o item 3 da decisão. O e-mail já vem confirmado pelo Google, e não há erro de digitação. O cuidado é conferir se quem pediu é mesmo a pessoa: a tela mostra o nome e o e-mail da conta.
