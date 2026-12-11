# Controle de Aulas

Sistema pessoal para gerenciar aulas particulares de informática: alunos, parcelas, agenda, horas extras e materiais.

Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Postgres, Auth, Storage), com deploy na Vercel.

## 1. Criar o projeto no Supabase

1. Em [supabase.com](https://supabase.com), crie um projeto. Região recomendada: **South America (São Paulo)**.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
   O arquivo cria as tabelas, as regras, o RLS, o bucket privado `materiais` e as políticas do Storage.
   Em seguida, rode **na ordem** os arquivos `supabase/migrations/000N_*.up.sql` (cursos, vínculos, tipos de material, índices, plano base). Veja o [LEIA-ME](LEIA-ME.md).
3. Em **Authentication → Sign In / Providers**, **desligue "Allow new users to sign up"**. Não há cadastro público.
4. Em **Authentication → Users → Add user → Create new user**, informe seu e-mail e uma senha forte e marque **Auto Confirm User**.
5. De volta ao **SQL Editor**, libere esse usuário (troque o e-mail):

   ```sql
   insert into public.acesso (user_id) select id from auth.users where email = 'SEU_EMAIL';
   ```

   Só quem está na tabela `acesso` enxerga os dados, mesmo que uma outra conta venha a existir.

## 2. Variáveis de ambiente

| Variável | Onde achar no Supabase |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API Keys → `anon public` (ou a chave `publishable`) |

O sistema **não usa** a chave `service_role` / `secret`. Não a coloque em lugar nenhum.

## 3. Rodar localmente

Requer Node.js 22.18 ou mais novo.

```bash
npm install
cp .env.example .env.local   # no PowerShell: Copy-Item .env.example .env.local
# preencha o .env.local
npm run dev
```

Abra <http://localhost:3000>.

## 4. Deploy na Vercel

1. Em [vercel.com](https://vercel.com), **Add New → Project** e importe o repositório `LuryDev/controle-aulas`.
   O framework (Next.js) é detectado sozinho e o branch `main` é a produção.
2. Em **Settings → Environment Variables**, cadastre as duas variáveis acima (Production e Preview).
3. Faça um **Redeploy** (Deployments → ⋯ → Redeploy). As variáveis `NEXT_PUBLIC_*` são gravadas no build,
   então mudar o valor só vale depois de um novo deploy.

Cada `git push` no `main` publica automaticamente. As funções rodam em São Paulo (`vercel.json`).

## Dados de teste (opcional)

[`supabase/seed.sql`](supabase/seed.sql) cria dois alunos fictícios com nomes começando em `[TESTE]`.
Rode no SQL Editor depois do schema e das migrações. As instruções para apagar estão no fim do arquivo.

## Testes e verificação

```bash
npm test          # regras de datas/valores e o schema.sql num Postgres em memória (RLS inclusive)
npm run typecheck # depois de um build
npm run build
```

## Como funciona

- **Curso e plano**: cada aluno tem um ou mais *vínculos* com cursos do catálogo (ou um plano personalizado). O vínculo guarda
  início, valor combinado, nº de parcelas e nº de aulas. As parcelas são geradas pelo banco, uma por mês; a última absorve os centavos.
  Valor, parcelas e início ficam fixos depois; para ajustar, edite as parcelas.
- **Total de aulas do vínculo**: vem do curso e é editável. É o "Y" de "X de Y aulas dadas".
- **Parcela atrasada**: não é gravada; é toda parcela pendente com vencimento anterior a hoje (fuso America/Sao_Paulo).
- **Aulas em lote**: gera aulas semanais (sempre "Agendada") até completar o total do curso, nunca antes da data de início dele. Canceladas não contam.
- **A receber (painel)**: todas as parcelas pendentes, menos as ainda não vencidas de alunos encerrados.
- **Excluir aluno**: o banco recusa se houver parcela paga ou aula dada. Nesse caso, use **Encerrar**.
- **Materiais**: bucket privado, caminho `alunos/{aluno_id}/{uuid}.{ext}`, até 10 MB, download por link assinado de 60 s.
  Chaves compostas no banco impedem ligar um material à pasta ou aula de outro aluno.

## Backup

O plano gratuito do Supabase não mantém backups para restauração e pausa projetos sem uso por cerca de uma semana.
Exporte seus dados de tempos em tempos (Table Editor → Export) ou use um plano pago.

## Estrutura

```
supabase/          schema.sql (base), migrations/ (up/down) e seed.sql (opcional)
src/proxy.ts       exige sessão em todas as rotas, menos /login
src/app/           telas: painel, login, alunos, cursos, agenda e download de materiais
src/components/    formulários e peças de interface
src/lib/           ações no servidor, validação (Zod), regras e clientes Supabase
tests/             testes das regras e do banco
```
