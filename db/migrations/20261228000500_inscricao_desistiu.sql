-- Desistência antes de a turma começar: mais um motivo na inscrição. Sai da turma como em "Não aceitar", mas conta à parte.
-- Só alarga os valores aceitos; nada do que já está guardado muda.
alter table public.inscricoes drop constraint inscricoes_motivo_check;
alter table public.inscricoes add constraint inscricoes_motivo_check
  check (motivo in ('novo_demais','passou_da_idade','repetida','desistiu','outro'));
