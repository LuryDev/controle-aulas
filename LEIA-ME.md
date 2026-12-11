# Melhorias: cursos, vínculos, plano de aulas, painel, modo escuro e desempenho

Este pacote é o projeto completo (código + migrações do banco). **Nada foi publicado no `main` nem na Vercel**: primeiro você aplica as migrações, depois publica.

## O que mudou

| # | Mudança | Onde ver |
|---|---------|----------|
| 1 | **Catálogo de cursos** (nome, descrição, aulas, horas, valor, parcelas, valor da parcela e valor/hora calculados, cor do selo, ativo, ordem). Seis cursos já vêm cadastrados. Criar, editar, desativar; não exclui curso que tenha aluno. Faixa visual por curso + faixa do catálogo (mín–máx) no topo. | menu **Cursos** |
| 2 | **Vínculo aluno–curso**: um aluno pode ter vários cursos; cada um guarda início, valor combinado, parcelas e nº de aulas. Selo do curso na ficha e na lista. Ao cadastrar, escolher o curso preenche valor/parcelas/aulas (editáveis). Filtro por curso em **Alunos** e no **Painel**. | **Alunos**, ficha do aluno |
| 3 | **Aulas**: nova aula já nasce *Agendada*; **Excluir** (com confirmação) é botão principal, *Cancelar* continua; o lote respeita o início do curso (avisa e bloqueia datas anteriores; o campo já abre na data certa). | aba **Aulas**, **Agenda** |
| 4 | **Plano de aulas**: modelo por curso (nº, título, objetivo, conteúdo, exercício, tarefa) e cópia individual por aluno, editável sem mexer no modelo. | **Cursos → curso**, aba **Plano de aulas** |
| 5 | **Materiais**: além de arquivo (até 10 MB, inclui planilha .xlsx), agora **link** e **nota de texto**; todos com título, descrição, pasta e aula opcional. Área exclusiva do aluno mantida. | aba **Materiais** |
| 6 | **Painel**: gráfico mensal (recebido × a receber, 12 meses), aulas da semana, próximas aulas, alunos ativos por curso, horas extras não cobradas, parcelas atrasadas, filtro por curso. | **Painel** |
| 7 | **Modo escuro**: botão no cabeçalho, preferência salva no navegador, usa a do sistema na primeira visita. | cabeçalho |
| 8 | **Desempenho**: ver abaixo. | — |

## Migrações do banco (obrigatório, nesta ordem)

Rode no **SQL Editor do Supabase**, um arquivo por vez, em `supabase/migrations/`:

| Ordem | Aplicar (up) | Desfazer (down) | Faz |
|-------|--------------|-----------------|-----|
| 1 | `0001_cursos.up.sql` | `0001_cursos.down.sql` | cria `cursos` e `curso_aulas`; cadastra os 6 cursos |
| 2 | `0002_vinculos.up.sql` | `0002_vinculos.down.sql` | cria `vinculos` e `plano_aulas`; **cada aluno existente ganha 1 vínculo "plano personalizado" com os dados do plano atual**; `parcelas` e `aulas` passam a apontar para o vínculo; parcelas passam a ser geradas pelo vínculo |
| 3 | `0003_materiais_tipos.up.sql` | `0003_materiais_tipos.down.sql` | `materiais` ganha `tipo` (arquivo/link/nota), `url`, `texto` |
| 4 | `0004_indices.up.sql` | `0004_indices.down.sql` | índices novos |
| 5 | `0005_vinculo_sem_data.up.sql` | `0005_vinculo_sem_data.down.sql` | o curso do aluno pode ser cadastrado **sem data de início**; as parcelas são geradas quando a data for definida |
| 6 | `0006_plano_base.up.sql` | `0006_plano_base.down.sql` | cadastra as aulas-modelo (só títulos) dos 6 cursos, acrescenta "(básico)" em Back-end, Ciência de dados e Multiplataforma e liga cada cópia de aluno à aula-modelo de origem |

- **Nenhum dado é apagado** pelos `up`. As colunas antigas de plano em `alunos` ficam (apenas deixam de ser obrigatórias).
- **Para desfazer**, rode os `down` na ordem **inversa** (4, 3, 2, 1). Atenção: o `down` da 0003 **apaga links e notas** (a tabela antiga só guarda arquivos); o da 0002 volta o plano para `alunos` usando o primeiro vínculo de cada aluno e **perde vínculos extras, o curso escolhido e o plano individual**. **Cada `up` deve rodar uma única vez** (rodar de novo dá erro de "já existe"). O `supabase/aplicar-tudo.sql` junta os 6 `up` e serve só para banco novo ou ainda sem nenhuma migração; quem já rodou parte deve rodar só os arquivos que faltam.
- Projeto novo (sem dados): rode `supabase/schema.sql` e depois os seis `up`.
- **Faça um backup antes** (Table Editor → Export, ou plano pago).
- Os `up`/`down` foram testados com dados antigos num Postgres em memória: aplicar → conferir dados → desfazer → conferir estrutura → aplicar de novo (`tests/migracoes.test.ts`).

### Ordem de publicação

1. Faça backup. 2. Rode as 6 migrações. 3. Só então faça o deploy (`git push`). O site antigo **não** cria aluno nem aula depois da migração 0002, e o novo **não** funciona antes dela.

### Plano base: como a edição se propaga

Em **Cursos → curso → Plano de aulas (modelo)**, ao adicionar, editar ou excluir uma aula você escolhe:
- **Só para novos alunos** (padrão): mexe só no modelo; as cópias dos alunos ficam como estão.
- **Também para alunos que já receberam o plano**: aplica nas cópias ligadas àquela aula. Na edição, **sobrescreve** o que foi alterado naquela aula do aluno; na inclusão, só entra para quem já tem cópia do plano; na exclusão, apaga a aula das cópias.

Vale só para cópias feitas pelo sistema (as de antes da 0006 são ligadas ao modelo pelo mesmo curso, número e título). O plano base traz só os **títulos**; objetivo, conteúdo, exercício e tarefa ficam em branco para você preencher.

## Desempenho (antes × depois)

Medido localmente contra um Supabase simulado com **50 ms por chamada** (aproxima uma ida e volta à rede), mediana de 3 rodadas, `next start`:

| Página | Antes (ms) | Depois (ms) | Consultas antes → depois |
|--------|-----------:|------------:|-------------------------|
| Painel | 206 | 186 | 4 → 7 (em paralelo; agora traz gráfico, semana, cursos…) |
| Alunos (lista) | 196 | 184 | 1 → 2 |
| Ficha do aluno | 262 | 197 | 3 → 4 |
| Ficha › Aulas | 255 | 203 | 3 → 4 |
| Ficha › Horas | 247 | 194 | 3 → 4 |
| Ficha › Materiais | 320 | 256 | 5 → 6 |
| Agenda | 184 | 185 | 2 → 2 |

O ganho veio de **tirar esperas em fila**: verificação de acesso (`tem_acesso`) agora roda junto com a página em vez de antes dela; cabeçalho e aba da ficha buscam ao mesmo tempo, compartilhando uma única leitura do aluno (`cache`); cliente Supabase criado uma vez por requisição; sessão checada com `getClaims()` (sem ir ao Supabase quando a chave é assimétrica). Sobraram 2 chamadas de auth em projetos com chave antiga (HS256) — em chaves novas (ES256) a verificação é local, com a chave pública guardada em cache.

Índices (16 mil aulas, 400 alunos, `EXPLAIN ANALYZE`): parcelas do aluno 0,24 → 0,05 ms (deixou de varrer a tabela); vínculo do aluno 1,8 → 0,09 ms; demais já usavam índice. Em valores absolutos é pouco: com uma professora e poucas centenas de alunos o banco nunca foi o gargalo — as idas e voltas é que contavam. Esses números vêm de um simulador local, **não da produção**; confirme no site publicado.

## Como rodar

```bash
npm install
cp .env.example .env.local   # preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (chave pública/publishable)
npm run dev                  # http://localhost:3000
npm test                     # regras + schema + migrações (up/down/up com dados antigos)
npm run build && npm run typecheck
```

Nunca coloque a chave `service_role`/`sb_secret_` no projeto ou na Vercel; o sistema só usa a chave pública.

## O que você precisa testar (no site com o banco real)

1. Depois das migrações, abrir **Alunos**: cada aluno existente aparece com selo *Plano personalizado*, mesmas parcelas pagas/pendentes e mesmo progresso de aulas.
2. Cadastrar aluno escolhendo um curso: valor, parcelas e aulas vêm preenchidos; conferir as parcelas geradas (última com a diferença de centavos).
3. Ficha de aluno com 2 cursos: **Adicionar curso**, parcelas agrupadas por curso, progresso separado.
4. Aula: criar (deve ficar *Agendada*), **Excluir** com confirmação, **Cancelar**. Lote com início anterior ao do curso deve ser recusado.
5. Plano de aulas: criar aulas no modelo de um curso, matricular aluno com "copiar plano", editar no aluno e ver que o modelo não muda.
6. Materiais: enviar uma planilha .xlsx, salvar um link e uma nota; baixar o arquivo.
7. Painel: gráfico, filtro por curso, aulas da semana.
8. Modo escuro: alternar, recarregar, e olhar todas as telas no celular.

## Pendências / decisões em aberto

- **Conteúdo das aulas é texto simples** (quebras de linha preservadas); markdown é guardado mas **não é renderizado** (negrito, listas, títulos aparecem como símbolos).
- Seguem pendentes do deploy anterior: apagar a chave `sb_secret_` que foi colada no chat; desligar "Allow new users to sign up"; liberar seu usuário em `acesso`; e o erro `permission denied for table aulas` visto em produção, ainda sem causa confirmada (rode os SQLs de diagnóstico que enviei).
- Não consegui reproduzir aula criada como "Cancelada": o código e o banco já usavam *agendada*. Agora o lote grava `agendada` explicitamente e há teste. Se acontecer de novo, me diga por qual tela.
- Descrição dos cursos do seed é minha (curtas e genéricas); ajuste na tela Cursos.
