---
titulo: Como importar uma planilha
perfis: [coord_geral, coord_ministerio]
telas: [/g/:grupo/pessoas/importar, /g/:grupo/pessoas/historico]
video: "não tem"
atualizado_em: 2026-12-28
---

# Como importar uma planilha

**Para que serve:** trazer as respostas de um formulário de inscrição para o app, sem digitar: inscrição no grupo, num retiro ou de servos.

**Quem pode fazer:** todas as coordenações gerais (o Núcleo), em qualquer grupo, e a secretaria do grupo.

Para usar só o link, sem baixar, veja [Como conectar uma planilha](conectar-planilha.md). Planilhas de anos anteriores (salinhas e células, quem saiu, presenças, retiros passados) entram por outro caminho: [Como importar o histórico](importar-historico.md).

## Passo a passo

1. Na planilha, vá em **Arquivo › Fazer download › Microsoft Excel (.xlsx)**.
2. No app, abra **Dados** no menu (no celular, fica em **Mais**) e toque em **Importar planilha**. Se você cuida de mais de um grupo, escolha antes o **Grupo**.
3. Em **Que formulário é este?**, escolha:
   - **Inscrição no grupo** (ex.: **Inscrição da Crisma**): cada resposta entra na turma do **Ano** escolhido. Nas inscrições, é o ano da turma nova.
   - **Inscrição num retiro:** escolha **Qual retiro** e **Quem respondeu** (quem vai fazer ou quem vai servir). Se o retiro ainda não está no app, escolha **Outro retiro** e escreva o nome e o primeiro dia. O modelo de perguntas está em **Ver o modelo de formulário para retiros** e em [Modelo de formulário de retiro](modelo-formulario-retiro.md).
   - **Inscrição de servos:** cada resposta entra na equipe do ano, como servo, ainda sem ministério.

![A escolha Que formulário é este?](img/importar-planilha-1.jpg)

4. Toque em **Escolher a planilha**. A planilha pode ter um título em cima das colunas, e a coluna do nome pode se chamar **Crismando**.
5. Confira para onde vai cada coluna e toque em **Continuar**. Nas inscrições de retiro e de servos, os sacramentos e o ano escolar não aparecem como campo: se o formulário perguntar, vira resposta da inscrição.
   - O app escolhe sozinho o que reconhece (nome, nascimento, **Ano escolar**…).
   - **Foto (link do Drive):** a coluna do upload da foto no Form. O app guarda só onde a foto está no Drive e mostra a foto na ficha e no **Carômetro**, para quem tem acesso à pasta de fotos.
   - **Guardar como resposta da inscrição:** a pergunta e a resposta aparecem na ficha, em **Inscrição**. É o que acontece com as perguntas que não são da ficha, como "Já participou do Fanuel?" ou outras observações.
   - **Observações:** respostas que não dizem nada ("não", "não tem", "nada", ".") ficam de fora e não aparecem na ficha.
   - **Não importar:** fica de fora (ex.: carimbo de data/hora, comprovantes, e-mails).

![As colunas da planilha e para onde vai cada uma](img/importar-planilha-2.jpg)

6. Em **Parece ser a mesma pessoa?**, responda os casos de dúvida. Se você não mudar nada, entra uma ficha nova.

![Parece ser a mesma pessoa? com as opções de resposta](img/importar-planilha-3.jpg)

7. Toque em **Continuar** e depois em **Importar agora**.

![O resumo antes de importar, com o botão Importar agora](img/importar-planilha-4.jpg)

![Importação concluída, com o botão Desfazer importação](img/importar-planilha-5.jpg)

O app guarda o endereço, o batismo, a Primeira Comunhão e as respostas da inscrição. E-mails não entram, nem o de quem preencheu nem o dos responsáveis.

**Pronto!** Aparece quantas fichas são novas e quantas foram atualizadas. Na turma da Crisma, quem tem algum problema espera em [Inscrições](conferir-inscricoes.md). Apague o arquivo da pasta Downloads, porque ele tem dados pessoais.

## Como desfazer

Toque em **Desfazer importação**. Depois, também dá em **Dados › Importar planilha › Importações feitas › Desfazer**. Se o retiro foi criado na importação, ele também some. As fichas voltam a como eram antes: o que foi editado nelas depois da importação também se perde.

## Deu algo errado?

| O que aparece | O que fazer |
|---|---|
| "Falta a coluna do nome" | Escolha qual coluna tem o nome completo |
| "Este tipo de arquivo ainda não é aceito" | Baixe de novo como .xlsx ou .csv |
| "Linha sem nome" | Essa linha fica de fora. Corrija na planilha e importe de novo |
