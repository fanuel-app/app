# Modelos de formulário

Sugestões de perguntas para cada formulário (Google Forms) que vira dado no app. **Plano futuro:** ter um modelo para todo tipo de planilha que entra. Quando o app passar a ler um tipo, o modelo dele sai daqui e vira artigo do manual.

| Formulário | Situação |
|---|---|
| Inscrição num retiro | Pronto: [modelo no manual](../manual/modelo-formulario-retiro.md) |
| Lista de espera | O app já lê. Precisa de nome, celular e gênero ([manual](../manual/lista-de-espera-do-retiro.md)). Falta escrever o modelo |
| Carro dos servos no retiro | Perguntas aprovadas (abaixo). O app ainda não lê |
| Inscrição num grupo | Falta escrever o modelo |
| Cadastro de servo | Falta escrever o modelo |
| Ação do Acorda | Falta escrever o modelo |

## Regras para qualquer modelo

- Cada pergunta tem um **título diferente**, porque o título vira o nome da coluna na planilha. Se a ida e a volta perguntam a mesma coisa, o título diz qual é.
- O título que o app reconhece não muda. A ordem das perguntas pode mudar.
- **Nome completo** e **Celular com DDD** aparecem em todos, para o app achar a pessoa.
- Não perguntar o que o app já sabe nem o que ninguém vai usar.

## Carro dos servos no retiro

Aprovado pela coordenação em 2026-12-30. Só responde quem vai ou volta de carro: quem não responde conta como ônibus. No Forms, use seções, para cada pessoa ver só as perguntas que valem para ela.

**Parte 1: todos**

| Pergunta | Tipo no Forms | Obrigatória |
|---|---|---|
| Nome completo | Resposta curta | sim |
| Celular com DDD | Resposta curta | sim |
| Como você vai? | Múltipla escolha: Dirigindo / De carona / De ônibus | sim |
| Como você volta? | Múltipla escolha: Dirigindo / De carona / De ônibus | sim |

**Parte 2: a ida, só para quem vai de carro**

| Pergunta | Tipo no Forms | Obrigatória |
|---|---|---|
| Ida: que dia você vai? | Múltipla escolha: Um dia antes / No primeiro dia / Depois do primeiro dia (com a data em cada opção) | sim |
| Ida: a que horas você sai? | Horário | sim |
| Ida: de onde você sai? | Resposta curta (bairro ou ponto de encontro) | sim |
| Ida: se vai dirigir, quantas pessoas pode levar, sem contar você? | Resposta curta (número) | não |
| Ida: já combinou com alguém? Escreva os nomes | Resposta curta | não |

**Parte 3: a volta, só para quem volta de carro**

| Pergunta | Tipo no Forms | Obrigatória |
|---|---|---|
| Volta: que dia você volta? | Múltipla escolha com os dias do retiro | sim |
| Volta: a que horas você sai? | Horário | sim |
| Volta: para onde você vai? | Resposta curta (bairro) | sim |
| Volta: se vai dirigir, quantas pessoas pode levar, sem contar você? | Resposta curta (número) | não |
| Volta: já combinou com alguém? Escreva os nomes | Resposta curta | não |
