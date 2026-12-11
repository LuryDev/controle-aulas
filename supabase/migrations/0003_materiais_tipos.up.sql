-- 0003: materiais passam a ter tipo: arquivo (como antes), link ou nota de texto.
alter table public.materiais
  add column if not exists tipo text not null default 'arquivo' check (tipo in ('arquivo', 'link', 'nota')),
  add column if not exists url text,
  add column if not exists texto text;

alter table public.materiais alter column nome_arquivo drop not null;
alter table public.materiais alter column caminho drop not null;
alter table public.materiais alter column tamanho drop not null;

alter table public.materiais drop constraint if exists materiais_tipo_ok;
alter table public.materiais add constraint materiais_tipo_ok check (
  (tipo = 'arquivo' and caminho is not null and nome_arquivo is not null and tamanho is not null
     and url is null and texto is null)
  or (tipo = 'link' and url ~ '^https?://[^[:space:]]+$' and char_length(url) <= 2000
     and caminho is null and nome_arquivo is null and tamanho is null and texto is null)
  or (tipo = 'nota' and char_length(trim(texto)) > 0 and char_length(texto) <= 20000
     and caminho is null and nome_arquivo is null and tamanho is null and url is null)
);
