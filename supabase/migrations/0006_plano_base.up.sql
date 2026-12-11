-- 0006: plano base de cada curso (aulas-modelo iniciais), nomes "(básico)" e ligação cópia -> modelo.
-- Pode ser repetida sem efeito: só preenche o que falta.

-- cada aula do plano do aluno lembra de qual aula-modelo veio (para propagar edições do plano base)
alter table public.plano_aulas
  add column if not exists modelo_id uuid references public.curso_aulas (id) on delete set null;
create index if not exists plano_aulas_modelo_idx on public.plano_aulas (modelo_id);

-- nomes do catálogo (só se ainda não tiverem o sufixo)
update public.cursos c set nome = c.nome || ' (básico)'
where c.nome in ('Back-end com Python', 'Ciência de dados', 'Desenvolvimento multiplataforma')
  and not exists (select 1 from public.cursos x where x.nome = c.nome || ' (básico)');

-- aulas-modelo: só em curso que ainda não tem nenhuma
with plano (curso, numero, titulo) as (values
  ('Informática básica e Office', 1, 'Sistema operacional e atalhos'),
  ('Informática básica e Office', 2, 'Introdução à internet'),
  ('Informática básica e Office', 3, 'Word, parte 1'),
  ('Informática básica e Office', 4, 'Word, parte 2'),
  ('Informática básica e Office', 5, 'Excel, parte 1'),
  ('Informática básica e Office', 6, 'Excel, parte 2'),
  ('Informática básica e Office', 7, 'Introdução à programação web (HTML)'),
  ('Informática básica e Office', 8, 'Portfólio digital'),

  ('Cibersegurança (nível básico)', 1, 'Como se comportar na internet'),
  ('Cibersegurança (nível básico)', 2, 'Sites confiáveis e como verificar um site'),
  ('Cibersegurança (nível básico)', 3, 'Como os dados são coletados (cookies e rastreamento)'),
  ('Cibersegurança (nível básico)', 4, 'Para onde seus dados vão (políticas de privacidade e vazamentos)'),
  ('Cibersegurança (nível básico)', 5, 'Ataques comuns (phishing, golpes e malware)'),
  ('Cibersegurança (nível básico)', 6, 'Proteção prática (senhas, verificação em duas etapas e atualizações)'),

  ('Desenvolvimento web (HTML, CSS e JavaScript)', 1, 'Estrutura do HTML'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 2, 'Textos, links e imagens'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 3, 'Formulários e tabelas'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 4, 'CSS: cores, fontes e espaçamento'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 5, 'CSS: layout com flexbox'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 6, 'CSS: site responsivo (celular e computador)'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 7, 'JavaScript: variáveis, condições e funções'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 8, 'JavaScript: eventos e manipulação da página'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 9, 'JavaScript: formulários e validação'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 10, 'Projeto: portfólio digital'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 11, 'Projeto: site institucional'),
  ('Desenvolvimento web (HTML, CSS e JavaScript)', 12, 'Projeto: pequeno sistema sem banco de dados (ex.: lista de tarefas salva no navegador)'),

  ('Back-end com Python (básico)', 1, 'O que é back-end e como um site conversa com o servidor'),
  ('Back-end com Python (básico)', 2, 'Python: variáveis, textos e números'),
  ('Back-end com Python (básico)', 3, 'Python: condições e repetições'),
  ('Back-end com Python (básico)', 4, 'Python: funções simples'),
  ('Back-end com Python (básico)', 5, 'Python: listas e dicionários'),
  ('Back-end com Python (básico)', 6, 'Python: lendo e salvando um arquivo de texto'),
  ('Back-end com Python (básico)', 7, 'Introdução ao Flask: criando uma página'),
  ('Back-end com Python (básico)', 8, 'Flask: mais de uma página (rotas)'),
  ('Back-end com Python (básico)', 9, 'Flask: formulário simples enviado ao servidor'),
  ('Back-end com Python (básico)', 10, 'Dados guardados em arquivo (sem banco de dados)'),
  ('Back-end com Python (básico)', 11, 'Revisão e dúvidas'),
  ('Back-end com Python (básico)', 12, 'Projeto final: um pequeno sistema com 2 ou 3 páginas'),

  ('Ciência de dados (básico)', 1, 'O que é ciência de dados e para que serve'),
  ('Ciência de dados (básico)', 2, 'Tipos de dados e onde encontrá-los'),
  ('Ciência de dados (básico)', 3, 'Organizando dados em planilha'),
  ('Ciência de dados (básico)', 4, 'Limpeza simples dos dados'),
  ('Ciência de dados (básico)', 5, 'Médias, totais e agrupamentos'),
  ('Ciência de dados (básico)', 6, 'Gráficos básicos'),
  ('Ciência de dados (básico)', 7, 'Power BI: abrindo e importando dados'),
  ('Ciência de dados (básico)', 8, 'Power BI: criando gráficos e um painel simples'),
  ('Ciência de dados (básico)', 9, 'Tomada de decisão com base em dados'),
  ('Ciência de dados (básico)', 10, 'Análise de um conjunto de dados fornecido por um cliente'),
  ('Ciência de dados (básico)', 11, 'Como apresentar os resultados'),
  ('Ciência de dados (básico)', 12, 'Projeto final: um painel com a análise de um conjunto de dados'),

  ('Desenvolvimento multiplataforma (básico)', 1, 'Revisão de JavaScript básico'),
  ('Desenvolvimento multiplataforma (básico)', 2, 'O que é Node.js e como instalar'),
  ('Desenvolvimento multiplataforma (básico)', 3, 'Primeiros scripts com Node.js'),
  ('Desenvolvimento multiplataforma (básico)', 4, 'Revisão de HTML e CSS responsivos'),
  ('Desenvolvimento multiplataforma (básico)', 5, 'JavaScript na página: botões e eventos'),
  ('Desenvolvimento multiplataforma (básico)', 6, 'Guardando dados no navegador'),
  ('Desenvolvimento multiplataforma (básico)', 7, 'O que é um WebApp e um PWA'),
  ('Desenvolvimento multiplataforma (básico)', 8, 'Criando o arquivo de instalação do PWA'),
  ('Desenvolvimento multiplataforma (básico)', 9, 'Instalando o WebApp no celular'),
  ('Desenvolvimento multiplataforma (básico)', 10, 'PWA: funcionamento sem internet (introdução)'),
  ('Desenvolvimento multiplataforma (básico)', 11, 'Revisão e dúvidas'),
  ('Desenvolvimento multiplataforma (básico)', 12, 'Projeto final: um WebApp PWA simples')
)
insert into public.curso_aulas (curso_id, numero, titulo)
select c.id, p.numero, p.titulo
from plano p
join public.cursos c on c.nome = p.curso
where not exists (select 1 from public.curso_aulas m where m.curso_id = c.id);

-- cópias que já existiam ficam ligadas ao modelo de mesmo curso, número e título
update public.plano_aulas p set modelo_id = m.id
from public.vinculos v, public.curso_aulas m
where p.modelo_id is null and v.id = p.vinculo_id
  and m.curso_id = v.curso_id and m.numero = p.numero and m.titulo = p.titulo;
