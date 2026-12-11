// Postgres em memória com o mínimo de auth/storage do Supabase, para testar o SQL de verdade.
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readFileSync, readdirSync } from 'node:fs'

export const DONA = '00000000-0000-0000-0000-000000000001'
export const INTRUSO = '00000000-0000-0000-0000-000000000002'

const raiz = new URL('../', import.meta.url)
export const sql = (arquivo: string) => readFileSync(new URL(arquivo, raiz), 'utf8')
export const migracoes = (sentido: 'up' | 'down') =>
  readdirSync(new URL('supabase/migrations/', raiz))
    .filter((f) => f.endsWith(`.${sentido}.sql`))
    .sort()
    .map((f) => `supabase/migrations/${f}`)

export async function criarBanco() {
  const db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated;
    grant all on storage.objects to anon, authenticated;
    insert into auth.users values ('${DONA}', 'dona@example.com'), ('${INTRUSO}', 'x@example.com');
  `)
  return db
}

export async function como(db: PGlite, usuario: string, papel = 'authenticated') {
  await db.exec(`reset role; set request.jwt.sub = '${usuario}'; set role ${papel};`)
}
