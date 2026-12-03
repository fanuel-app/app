# Análise das planilhas atuais da Crisma (2025 e 2026)

> Feita em 2026-11-28 a partir das pastas de 2025 e 2026 da conta da Crisma (~180 arquivos: planilhas, Forms, documentos, fotos e comprovantes).
> Lemos só cabeçalhos e poucas linhas, sem copiar dados.
> **Este documento não contém nenhum dado pessoal**: só a estrutura.

## 1. Como as pastas estão organizadas

| Pasta (por ano) | Conteúdo |
|---|---|
| **Inscrições** | Form de inscrição na Crisma + Form da lista de espera e respostas. Abas: Original, Lista de espera, Chamar lista, Saíram, Idade |
| **Secrê** (secretaria) | `Base` (a base mestre do ano), `Chamadas` (presença), `Secrê` (controles diversos), `Células`, `Intensivão`, `Crisma + Acorda`, atas (reunião de pais, pré-retiro) |
| **Células** | `[C26] Células` (distribuição), `Controle Células` (chamadas por dia da semana, **trocas de célula**, apadrinhamento), `Inscrições` de células (Form), `Líderes` (Form + planilha de servos de célula) |
| **Kerigma** (retiro 1, ~maio) | Inscrições de crismandos e de servos (Forms), `Credenciamento`, `Etiquetas`, `Funções de Servos`, `Secrê`, atas de reunião, instruções de credenciamento, **Finanças**, **Acolhida**, Orçamentos |
| **Jovens Sarados** (retiro 2, ~setembro) | Mesma estrutura do Kerigma + **Saco Chorão** (envelopes das famílias), dinâmicas (documentos), declarações, ligações |
| **Celebração** | Form da Celebração (crismandos e **crisma de adultos**), padrinhos, horário de confissão, camisa dos servos, etiquetas, declarações de conclusão |
| **Certidões / Crismandos sem sacramento** | Form de certidão de Batismo e 1ª Eucaristia, Forms de Batismo para quem não é batizado, certidões de nascimento anexadas |
| **Relatório Final** | Documento de fechamento do ano (C25, C26) |

**Padrão de nomes:** `[C26]` = Crisma 2026, `[K26]` = Kerigma 2026, `[JS26]` = Jovens Sarados 2026.

## 2. Estruturas e conceitos encontrados

### 2.1 Inscrição na Crisma (Form principal)
Campos:
- **sacramentos:** batizado? primeira eucaristia? em quais paróquias? certidões anexadas; certidão de nascimento para quem não é batizado;
- **dados do crismando:** nome, celular, **CPF**, nascimento, escola e ano, sexo, **foto (upload)**, bairro, rua e número, **já participou da Persê?**, necessidades especiais;
- **2 responsáveis:** nome, parentesco, celular, e-mail; observações sobre os responsáveis;
- **compromissos (aceites):**
  - limite de **5 faltas**;
  - participar dos **2 retiros**;
  - participar das células semanais;
  - ciência sobre a data da celebração (marcada pela Arquidiocese de BH);
  - responsabilidade pelas certidões;
- **comprovante de pagamento.**

Há **lista de espera** (Form próprio) e uma aba "Chamar lista", para chamar da espera quando abre vaga.

### 2.2 Base do ano (`[2026] Base`)
Uma linha por crismando, com: contato, CPF, nascimento, idade, escola, gênero, Persê (sim/não), responsáveis 1 e 2 (com parentesco e contato), foto, **salinha**, **casa**, **célula**.

Abas derivadas:
- `Saíram`: desistências, com data, observação, casa, salinha e célula;
- `Intercâmbio`: quem volta de intercâmbio, se foi chamado, se foi ao Kerigma, se se inscreveu de novo, quando volta e faltas que tinha;
- `Irmãos`: pares de irmãos;
- `Particularidades`: tópico + situação;
- `Crachás`, `PDF`, `Salinhas pdf`: documentos gerados para impressão;
- `Dados`: totais por gênero, idade, casa e salinha (começo / saíram / atual).

### 2.3 Casas (conceito novo)
A turma é dividida em **4 casas: Eucaristia, Juventude, Cruz, Virgem Maria**. Cada casa tem uma subdivisão **Claro** e **Escuro**.
- Aparecem como **cores**: amarelo, verde, vermelho e roxo, cada uma em C (claro) e E (escuro), nas abas de crachás.
- São usadas no **credenciamento dos retiros** (abas Eucaristia, Juventude, Cruz e Maria, com servos da secretaria por casa) e no **controle de faltas** (uma aba por casa, cada uma com os servos responsáveis).
- O crismando tem, portanto, **3 agrupamentos ao mesmo tempo**: casa (+ subcasa), salinha e célula.

### 2.4 Chamada dos encontros de domingo (`[2026] Chamadas`)
- **Uma coluna por domingo.** Cada coluna registra o **conteúdo** do encontro: "Salinha", o nome de quem pregou, um tema (ex.: "Castidade", "Bioética") ou o retiro ("Kerigma", "JS"). **Os retiros contam como encontro.**
- Três tipos de ausência: **faltas, atrasos e justificadas** (com motivo).
- **Controle por servo da secretaria:** cada servo acompanha um conjunto de crismandos, com as colunas "chamar de novo?", status, faltas, atrasos, justificadas, motivo e observação.
- **Faixas de alerta por casa:** 3 faltas seguidas, 5 faltas, mais de 5, mais de 10. Para cada faixa: "controlado?" e qual servo cuida.
- Aba `10+`: quem passou de 10 faltas, com "chamou o crismando?", "chamou o responsável?" e observação (ex.: "já é crismada, não precisa controlar").

### 2.5 Células (`[C26] Células`, `Controle Células`)
- Numeradas (~35), por **dia da semana** (segunda a quinta) e **região/bairro**, cada uma com de 2 a 4 servos que conduzem (**líderes de célula**, que se inscrevem num Form próprio).
- **Inscrição nas células** por Form e "Cobrança células" (quem ainda não se inscreveu, com o servo responsável).
- **Chamada da célula:** uma aba por dia da semana, colunas por data.
- **Trocas de célula** (planilha própria) e **apadrinhamento de células** (Form).
- Resumo: quantidade, querem sair/entrar, final, inscritos no retiro.
- Links de Google My Maps por dia, com a localização das células.

### 2.6 Retiros (Kerigma e Jovens Sarados)
- **Inscrição do crismando:**
  - nome, celular, nascimento, **CPF, RG**;
  - responsável e celular;
  - **tamanho de camisa, restrição alimentar**, observações;
  - **comprovante de pagamento**;
  - **autorização do responsável**.
- **Inscrição do servo:** os mesmos campos, mais **nome no crachá**, "já participou do Kerigma?", opção de viver uma dinâmica como participante, **brindes** e restrições de dias e horários e remédios.
- **Pagamento:** parcelado, **descontos**, sem comprovante, **lotes** (1º lote, 2º lote), cancelamentos.
- **Credenciamento:** por casa, com servos da secretaria por casa, ajudantes de fila e do braço, e controle de **chegadas e saídas**.
- **Dados do ônibus:** nome, CPF e RG (lista para o transporte).
- **Etiquetas, crachás**, instruções de credenciamento, **funções dos servos** no retiro.
- **Saco Chorão** (Jovens Sarados): envelopes/cartas das famílias. Controle de entrega, atrasados, ligações e mensagens-modelo.
- **Famílias / pais de família:** participação de famílias em momentos do retiro (**a confirmar**).

### 2.7 Finanças de retiro (`[K26] Finanças`)
- **Gastos por ministério** (secretaria, braço, decoração, ...): item, descrição, valor, quem comprou ou a quem pagar, **PIX**, pago?
- **Entradas:** inscrições de crismandos e servos por **lote**, descontos, extras.
- **Resumo:** entradas × saídas, valor na conta, recebido × pago.
- O resumo tem células com erro de fórmula (`#N/A`), o que mostra a fragilidade da planilha.

### 2.8 Celebração do Crisma
- Form com: **data escolhida** (há várias datas ou dias), CPF, **nome da mãe e do pai**, nascimento, **cidade de nascimento**, paróquias do batismo e da primeira comunhão, **padrinho/madrinha** (nome, contato, confirmação de requisitos, presença), observações, camisa, comprovante.
- **Crisma de adultos** (Form próprio).
- Controles de **confissão** (horário, "confessou?"), **camisa** ("pegou camisa?"), **padrinhos por dia**, **cobrança** de pendências, blusas dos líderes e dos servos.
- **Revisão de sacramentos** e **"crismandos sem sacramento"**: quem não é batizado ou não fez a primeira eucaristia, com padrinhos, entrada no grupo, pagamento e forms.
- **Declarações** de participação e de conclusão (documentos gerados).

### 2.9 Outros controles da secretaria (`[2026] Secrê`)
- **Confissões**, **Intensivão** (encontro de reposição para quem tem muitas faltas: foi?, faltas, turno escolhido, confirmação, mensagem ao responsável).
- **Grupo de pais:** se o responsável entrou no grupo de WhatsApp.
- **Carômetro** (por salinha e por célula, com o link da foto).
- **Crisma + Acorda** (ação de caridade com o Acorda).
- **Ajudas SC** (Saco Chorão). Uma aba `2027` (planejamento do ano seguinte).

## 3. Problemas que o sistema resolve

| Problema atual | Como o sistema resolve |
|---|---|
| A mesma informação repetida em dezenas de planilhas (base, chamadas, células, retiros, celebração) | **Ficha única por pessoa.** Retiro, célula e celebração viram vínculos com a ficha |
| Inscrição de retiro e de celebração pede de novo dados que já existem | Formulário reaproveita a ficha (fase C7). Na importação, o CPF liga as respostas à pessoa |
| Status escrito em campos de dado ("saiu" no telefone) | Status próprio na matrícula, com data e motivo |
| Contagens à mão (totais, por casa, salinha, idade, gênero) | **Painéis automáticos** |
| Faixas de faltas (3 seguidas, 5, >5, >10) em abas manuais por casa | **Alertas automáticos por faixa**, com servo responsável e registro de contato |
| Cada servo da secretaria tem uma lista em colunas paralelas | **Carteira de acompanhamento**: cada servo vê os seus crismandos |
| Pendências (inscrição na célula, certidões, pagamento, confissão, camisa, envelope) em abas de "cobrança" | **Pendências** genéricas por evento ou por ano, com lista do que falta e quem cobra |
| Credenciamento e chegadas/saídas em planilha no dia do retiro | **Check-in no celular**, por casa |
| Finanças com erros de fórmula | Lançamentos validados, resumo calculado e reembolsos com status |
| Crachás, etiquetas, carômetro e listas em PDF montados à mão | **Gerar documentos** a partir de filtros (crachá, etiqueta, lista, carômetro, declaração) |

## 4. Pontos de atenção

- **CPF e RG** são coletados em vários Forms, inclusive o RG para o ônibus. Ambos ficam em `pessoas_documentos` (acesso restrito, exibição mascarada). Ver [modelo.md](modelo.md).
- **Dados de saúde** (restrição alimentar, remédios, necessidades especiais) também são sensíveis. Acesso restrito à coordenação, à secretaria e aos responsáveis pelo retiro.
- **Comprovantes de pagamento e certidões** são arquivos anexados no Drive pelo Form. Como as fotos, ficam no Drive. O sistema guarda só o link e o status ("comprovante recebido", "certidão conferida").
- A base `Base fanuel 2025` (de outros grupos) **não é confiável** e não será fonte da importação inicial.
