# ADR-0015: PDF das escalas gerado no aparelho, com jsPDF

- **Data:** 2026-12-30
- **Status:** proposta
- **Decidido por:** manutenção técnica (a coordenação pediu uma ótima exportação em PDF)

## Contexto
As escalas do retiro vão para a parede e para o WhatsApp. O Carômetro e as salinhas usam a impressão do navegador, que não entrega um arquivo direto no celular e muda de um navegador para outro.

## Decisão
`jspdf` e `jspdf-autotable` montam o arquivo em `app/src/modulos/retiros/pdfEscalas.ts`. O código só é carregado quando alguém baixa. A letra é a Helvetica do próprio PDF, que tem os acentos do português.

## Alternativas consideradas
- Impressão do navegador: sem dependência, mas a pessoa precisa saber salvar como PDF.

## Consequências
- **Positivas:** um toque baixa o arquivo; o cabeçalho e o número da página se repetem; funciona sem internet.
- **Negativas:** duas dependências novas e cerca de 140 kB (compactados) a mais no app, fora as partes opcionais do jsPDF.
- **A validar:** baixar e compartilhar no iPhone, com o app instalado.
