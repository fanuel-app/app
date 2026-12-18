-- Enquadramento da foto: zoom e qual parte aparece (0 a 100, da esquerda/topo à direita/base).
-- A imagem continua no Drive, sem alteração. Nulo = foto como veio, centralizada.
alter table pessoas add column foto_zoom real check (foto_zoom between 1 and 4);
alter table pessoas add column foto_x real check (foto_x between 0 and 100);
alter table pessoas add column foto_y real check (foto_y between 0 and 100);

-- Foto trocada ou removida: o enquadramento da anterior não serve mais.
create function public.limpar_foto_ajuste() returns trigger language plpgsql as $$
begin
  new.foto_zoom := null;
  new.foto_x := null;
  new.foto_y := null;
  return new;
end $$;
create trigger pessoas_foto_ajuste before update on pessoas
  for each row when (new.foto_drive_id is distinct from old.foto_drive_id)
  execute function public.limpar_foto_ajuste();
