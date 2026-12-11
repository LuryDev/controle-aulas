-- Desfaz 0003. Links e notas são APAGADOS (a tabela antiga só guarda arquivos). Arquivos não são afetados.
delete from public.materiais where tipo <> 'arquivo';
alter table public.materiais drop constraint if exists materiais_tipo_ok;
alter table public.materiais alter column nome_arquivo set not null;
alter table public.materiais alter column caminho set not null;
alter table public.materiais alter column tamanho set not null;
alter table public.materiais drop column if exists texto, drop column if exists url, drop column if exists tipo;
