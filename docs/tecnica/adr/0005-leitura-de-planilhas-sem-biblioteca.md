# ADR-0005: Ler planilhas sem biblioteca externa

- **Data:** 2026-11-29
- **Status:** substituída pela [ADR-0014](0014-planilhas-so-pelo-link.md) (o app não lê mais arquivos)
- **Decidido por:** manutenção técnica

## Contexto
A importação precisa ler CSV e XLSX no navegador. O roadmap previa Papa Parse e SheetJS. O SheetJS deixou de publicar versões novas no npm e distribui pelo próprio site (**a validar** se ainda é assim), o que complica a atualização. Precisamos só da primeira aba e dos valores.

## Decisão
Leitor próprio em `app/src/core/importacao/planilha.ts`: CSV com aspas e separador detectado; XLSX com `DecompressionStream` e `DOMParser`, nativos do navegador. Para baixar listas, geramos CSV com `;` e BOM.

## Consequências
- **Positivas:** nenhuma dependência nova e pouco código para manter.
- **Negativas:** não lê .xls, .ods, planilha com senha nem zip64; fórmulas valem pelo último resultado salvo; não gera .xlsx. CSV precisa estar em UTF-8.
- **A validar:** arquivos reais do Google Planilhas e do Excel, e navegadores antigos. Se falhar, trocar só este arquivo por uma biblioteca.
