-- Famílias montadas por intervalo de idade: o intervalo fica guardado, para encaixar quem se inscreve depois.
alter table public.retiro_familias add column idade_de int, add column idade_ate int,
  add constraint retiro_familias_idades check ((idade_de is null) = (idade_ate is null) and idade_de <= idade_ate);
