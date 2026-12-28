---
titulo: Como trazer o histórico (anos anteriores)
perfis: [coord_geral, coord_ministerio]
telas: [/dados/:grupo/historico, /dados/:grupo/historico/turma]
video: "não tem"
atualizado_em: 2026-12-28
---

# Como trazer o histórico (anos anteriores)

**Para que serve:** trazer para o app as planilhas antigas, já organizadas (não de formulário): salinhas e células, quem saiu e quem crismou, presenças e retiros passados. Daqui para frente, as inscrições entram pelos formulários ([Como conectar uma planilha](conectar-planilha.md)).

**Quem pode fazer:** as coordenações gerais (o Núcleo), em qualquer grupo, e a coordenação da secretaria, no próprio grupo.

## Antes: os modelos

Cada tipo de informação tem um modelo. As planilhas da Crisma (base, saíram, chamada e celebração) servem **como estão**: pode ter um título em cima, e o que o app não usa fica de fora. Para as outras, em **Trazer histórico**, escolha o modelo e toque em **Baixar a planilha modelo**: ela vem com pessoas inventadas, para você ver o formato. Copie e cole os seus dados nas colunas certas.

| Modelo | Colunas | Grupos |
|---|---|---|
| **Salinhas e células** | Nome completo, Data de nascimento, Salinha, Célula (o número) | Crisma |
| **Quem saiu e quem crismou** | Nome completo, Data de nascimento, Situação (Saiu, Intercâmbio ou Crismado), Data, Motivo ou Observação | Crisma (nos outros grupos: **Quem saiu**) |
| **Presenças** | Nome completo, Data de nascimento e uma coluna por encontro, com o dia e o mês no título (ex.: 02/03). Em cada encontro: **P** ou **0** (presente); **F** ou **1** (falta); **J** (justificada); **A** (atraso) | Crisma |
| **Retiros passados** | Nome completo, Data de nascimento, Celular, Retiro, Data do retiro, Como (Participante ou Servo), Função | Todos |

A **Data de nascimento** não é obrigatória, mas ajuda o app a achar a pessoa certa quando há nomes iguais. A coluna do nome também pode se chamar **Crismando**.

**Na Crisma, importe cada ano nesta ordem:** a turma (planilha base), **Salinhas e células** (a mesma planilha base), **Presenças** (a chamada), a lista de quem saiu e, por último, a celebração. Assim, quem crismou fica como crismado mesmo que esteja na lista de quem saiu.

## Passo a passo

1. Abra **Dados** e toque em **Trazer histórico**.
2. Escolha o **Ano das planilhas**.
3. **Primeiro, as pessoas da turma daquele ano.** Se o app ainda não tem a turma, toque em **Trazer a turma de 2025** (por exemplo), cole o link da lista (uma linha por pessoa, com nome e o que mais tiver) e toque em **Ler planilha**. Confira as colunas, responda os casos de **Parece ser a mesma pessoa?** e toque em **Importar agora**.

![O ano das planilhas e o botão Trazer a turma de 2025](img/importar-historico-1.jpg)

4. Volte para **Trazer histórico**, escolha o modelo, cole o link da planilha e toque em **Ler planilha** (veja abaixo).

![A escolha do modelo de planilha](img/importar-historico-2.jpg)

5. Se o app perguntar, responda:
   - **Esta lista é de quê?** (lista sem a coluna "Situação"): **De quem saiu** ou **De quem crismou**.
   - **Algum destes dias foi retiro?** (presenças): escolha o dia e escreva o nome do retiro, como "Kerigma". Quem esteve presente fica com o retiro na ficha.
6. Confira o resumo:
   - **Nome parecido:** desmarque quem não for a mesma pessoa. Nos retiros do Perseverança, Goff, Master, Inter e Acorda, quem você desmarca ganha uma ficha separada. Na Crisma, fica de fora.
   - **Ficam de fora:** o app não achou a pessoa na turma daquele ano, ou achou mais de uma com o mesmo nome. Corrija o nome (ou ponha a data de nascimento) e importe de novo.
   - **Fichas novas** (só nos retiros): quem ainda não está no app ganha **uma ficha só**, mesmo aparecendo em vários retiros. Vale o nome, o nascimento e o celular que mais se repetem.
   - **Nas presenças:** confira a conta de presenças e faltas antes de importar.
7. Toque em **Importar**.

**Pronto!** Aparece quantas linhas entraram. Importar a mesma planilha de novo não repete nada: só entra o que faltou.

## O link da planilha

A planilha precisa ser uma planilha do Google, e o aparelho precisa da chave do Google ([Como conectar uma planilha](conectar-planilha.md)).

1. Toque em **Copiar e-mail**.
2. Na planilha do Google, toque em **Compartilhar**, cole o e-mail e escolha **Leitor**.
3. Abra a aba que você quer trazer e copie o endereço lá do alto.
4. No app, cole em **Link da planilha** e toque em **Ler planilha**.

O app lê a planilha só essa vez. O que mudar nela depois não entra sozinho.

## Bom saber

- **Casa:** o histórico não traz a casa.
- **Chamada da Crisma:** o app entende as datas numa linha, o tema na linha de baixo e o nome na coluna antes de **Faltas**.
- **Lista de quem saiu:** se a observação falar em intercâmbio, a pessoa fica como intercâmbio.
- **Retiro na chamada:** marque antes de importar. Se esqueceu, desfaça a importação e importe de novo.
- **Ano:** tudo entra no **Ano das planilhas** que você escolheu. Data escrita com outro ano fica de fora, com aviso.
- **Presenças:** em branco ou "-" fica sem marcação. Símbolos como ✓ e ❌ o app não lê: ele avisa. Cor da célula também não é lida.
- **Presenças:** o que já foi marcado na **Chamada** do app vale mais que a planilha. Encontro que não existe naquele dia é criado.
- **Retiros:** retiro com um nome que o app ainda não tem é criado naquele ano. Escreva o nome do retiro sempre do mesmo jeito.
- **Quem saiu:** quem não está na planilha continua como estava.

## Como desfazer

Toque em **Desfazer importação**, ou depois, em **Trazer histórico › Importações feitas › Desfazer**. Uma turma trazida por engano se desfaz em **Planilhas conectadas › Importações feitas**. Tudo volta a como estava: salinhas e células anteriores, situação na turma, e os encontros, retiros e fichas que a importação criou somem.

## Deu algo errado?

| O que aparece | O que fazer |
|---|---|
| "Esta planilha ainda não foi compartilhada" | Compartilhe a planilha com o e-mail que aparece na tela, como **Leitor** |
| "Este link é de um arquivo do Excel" | Na planilha, use **Arquivo › Salvar como Planilhas Google** e copie o link novo |
| "Esta planilha não está no modelo" | Confira os títulos das colunas: compare com a planilha modelo |
| O botão **Importar** não deixa tocar | Falta o nome de um dos retiros marcados, ou nenhuma linha está pronta |
| "Nenhuma coluna de encontro" | Nas presenças, o título de cada encontro precisa ser o dia e o mês (ex.: 02/03) |
| "As datas dos encontros não são de 2025" | Troque o **Ano das planilhas** |
| "Ninguém na turma de 2025 ainda" | Importe a turma daquele ano primeiro (passo 3) |
| "Não achei a pessoa" | Confira o nome; se tiver, ponha a data de nascimento |
| "Valores não entendidos" | Ex.: "talvez" numa presença. Esse valor fica de fora; o resto da linha entra |
| "Não consegui desfazer a importação" | Nada mudou. Toque em **Desfazer** de novo |
