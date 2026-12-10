-- Intercâmbio: guarda quantas faltas a pessoa tinha até o dia em que saiu (mesma regra da tela Faltas).
-- Serve para quando ela voltar. Nulo = não é intercâmbio, ou a saída veio de planilha do histórico.
alter table crisma_matriculas add column faltas_na_saida int;
