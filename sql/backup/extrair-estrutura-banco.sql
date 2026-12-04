-- ============================================================================
-- Extrai a ESTRUTURA do banco (somente leitura) — 04/12/2026
--
-- Para entregar ao P&D junto com os dados (migração para o SCM). Gera UMA linha
-- com um JSON contendo: colunas, chaves/restrições, índices, regras de acesso
-- (RLS/policies), gatilhos (triggers), funções e views do schema public.
--
-- Como usar: Supabase → SQL Editor → cole e rode. No resultado (1 linha), use
-- Export → "Copy as JSON", cole num editor de texto (Bloco de Notas) e salve como
-- estrutura-banco.json. Ele sai no formato [ { "estrutura": { ... } } ].
-- Não altera nada e não traz dados das tabelas.
-- ============================================================================
select (jsonb_build_object(
  'gerado_em', now(),

  'colunas', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'tabela', c.table_name, 'ordem', c.ordinal_position, 'coluna', c.column_name,
             'tipo', c.data_type, 'udt', c.udt_name, 'nulo', c.is_nullable,
             'padrao', c.column_default) order by c.table_name, c.ordinal_position), '[]'::jsonb)
      from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
  ),

  'restricoes', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'tabela', cl.relname, 'nome', co.conname,
             'tipo', case co.contype when 'p' then 'PRIMARY KEY' when 'f' then 'FOREIGN KEY'
                                     when 'u' then 'UNIQUE' when 'c' then 'CHECK' else co.contype::text end,
             'definicao', pg_get_constraintdef(co.oid)) order by cl.relname, co.conname), '[]'::jsonb)
      from pg_constraint co
      join pg_class cl on cl.oid = co.conrelid
      join pg_namespace n on n.oid = cl.relnamespace
     where n.nspname = 'public'
  ),

  'indices', (
    select coalesce(jsonb_agg(jsonb_build_object('tabela', tablename, 'nome', indexname, 'definicao', indexdef)
                              order by tablename, indexname), '[]'::jsonb)
      from pg_indexes where schemaname = 'public'
  ),

  'rls_ativo', (
    select coalesce(jsonb_agg(jsonb_build_object('tabela', c.relname, 'rls', c.relrowsecurity) order by c.relname), '[]'::jsonb)
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
  ),

  'policies', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'tabela', tablename, 'nome', policyname, 'comando', cmd, 'papeis', roles,
             'using', qual, 'with_check', with_check) order by tablename, policyname), '[]'::jsonb)
      from pg_policies where schemaname = 'public'
  ),

  'triggers', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'tabela', cl.relname, 'nome', tg.tgname, 'definicao', pg_get_triggerdef(tg.oid)) order by cl.relname, tg.tgname), '[]'::jsonb)
      from pg_trigger tg
      join pg_class cl on cl.oid = tg.tgrelid
      join pg_namespace n on n.oid = cl.relnamespace
     where n.nspname = 'public' and not tg.tgisinternal
  ),

  'funcoes', (
    select coalesce(jsonb_agg(jsonb_build_object('nome', p.proname, 'definicao', pg_get_functiondef(p.oid)) order by p.proname), '[]'::jsonb)
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
  ),

  'views', (
    select coalesce(jsonb_agg(jsonb_build_object('nome', viewname, 'definicao', definition) order by viewname), '[]'::jsonb)
      from pg_views where schemaname = 'public'
  ),

  'buckets_storage', (
    select coalesce(jsonb_agg(jsonb_build_object('bucket', id, 'publico', public, 'limite_bytes', file_size_limit) order by id), '[]'::jsonb)
      from storage.buckets
  ),

  'tamanho_por_tabela', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'tabela', c.relname, 'linhas_estimadas', c.reltuples::bigint,
             'tamanho', pg_size_pretty(pg_total_relation_size(c.oid))) order by pg_total_relation_size(c.oid) desc), '[]'::jsonb)
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
  )
)) as estrutura;
