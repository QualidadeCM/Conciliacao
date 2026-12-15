-- ============================================================================
-- Conferir o prefixo da série: Catálogo (produtos) × Ficha Mestre — 15/12/2026
--
-- A análise valida a série da OP/etiqueta/FORM pelo CÓDIGO DE REFERÊNCIA do
-- PRODUTO (Cadastro → Catálogo → "Código de referência"), e não pela
-- "Convenção do Nº de Série" da Ficha. Se o código do produto estiver diferente
-- do prefixo real da série (ex.: "HIS" em vez de "HIS66"), a análise aponta NC
-- falsa: 'Número de série "HIS66-202612-1" não segue a convenção ("HIS-AAAAMM-N")'.
--
-- Além disso, até 15/12/2026 o "Importar de documentos" da Ficha gravava só as
-- LETRAS do início da série como convenção (HIS66-… virava HIS-AAAAMM-N,
-- CM32FC-… virava CM-AAAAMM-N). Já corrigido no código; as Fichas importadas
-- antes disso podem ter a convenção cadastrada errada (campo informativo).
--
-- SOMENTE LEITURA. Para corrigir, edite o produto no Catálogo (Código de
-- referência) ou use o UPDATE comentado no final.
-- ============================================================================

-- 1) Produtos de histeroscopia (HIS...) e o código de referência cadastrado
select p.id, p.equipamento, p.modelo, p.codigo_referencia, p.codigo_sapiens
  from produtos p
 where p.codigo_referencia ilike 'HIS%' or p.equipamento ilike '%histero%'
 order by p.codigo_referencia, p.modelo;

-- 2) Fichas cuja "Convenção do Nº de Série" não bate com o código do produto
select p.equipamento, p.modelo, p.codigo_referencia as codigo_do_produto,
       f.derivacao, f.convencao_nro_serie as convencao_da_ficha, f.exemplo_nro_serie
  from fichas_mestres f
  join produtos p on p.id = f.produto_id
 where coalesce(f.convencao_nro_serie, '') <> p.codigo_referencia || '-AAAAMM-N'
 order by p.equipamento, p.modelo, f.derivacao;

-- 3) Séries das análises que viraram NC por "fora da convenção" (para reanalisar depois de corrigir)
select a.numero_op, a.numero_serie, a.status, a.created_at,
       ap->>'descricao' as apontamento
  from analises a
  cross join lateral jsonb_array_elements(a.parecer_completo->'apontamentos') ap
 where ap->>'descricao' ilike '%não segue a convenção da Ficha Mestre%'
   and not exists (select 1 from analises r where r.analise_origem_id = a.id)  -- só a vigente
 order by a.created_at;

-- 4) ALINHAR as Fichas ao código do produto (rode ANTES de usar a regra nova —
--    a partir de 15/12/2026 a análise valida a série pela convenção da FICHA).
--    Mantém o comportamento que a análise já tinha (que usava o código do produto)
--    e corrige as convenções cortadas pela importação. Confira o bloco 2 antes.
-- update fichas_mestres f
--    set convencao_nro_serie = p.codigo_referencia || '-AAAAMM-N'
--   from produtos p
--  where p.id = f.produto_id
--    and p.codigo_referencia is not null and p.codigo_referencia <> ''
--    and coalesce(f.convencao_nro_serie, '') <> p.codigo_referencia || '-AAAAMM-N';

-- 5) Correção de um produto (exemplo — troque o modelo e o código antes de rodar):
-- update produtos set codigo_referencia = 'HIS66' where modelo = 'CM-OTC00XXH';
