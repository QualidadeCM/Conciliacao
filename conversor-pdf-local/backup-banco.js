/* ============================================================================
   backup-banco.js — Backup completo das tabelas do Supabase para uma pasta.
   Criado em 28/08/2026 (Maria Luiza), para o backup antes das férias.

   Usa a MESMA chave service_role que o serviço já tem no .env, então não
   precisa instalar nada novo: as dependências (@supabase/supabase-js, dotenv,
   adm-zip) já estão na pasta conversor-pdf-local.

   Uso:
     node backup-banco.js "\\\\192.168.20.252\\qualidade\\...\\Backups Plataforma"

   Sem argumento, grava em .\backups dentro da própria pasta do serviço.

   O que gera na pasta de destino:
     backup-conciliacao-AAAA-MM-DD_HHMM.zip
       ├── _MANIFESTO.json      (data, contagem de linhas por tabela, erros)
       ├── analises.json
       ├── produtos.json
       └── ... uma linha por tabela

   Cada .json é um array com TODAS as linhas da tabela (paginado de 1000 em
   1000 — o PostgREST corta em 1000 por requisição).

   Atualizado em 04/12/2026 (preparação da migração para o SCM): descobre todas
   as tabelas sozinho, confere a contagem de linhas com o banco, inclui a lista
   de usuários do login (auth_usuarios.json), o bucket form-templates e a
   descrição das colunas (_estrutura_openapi.json).

   NÃO inclui os arquivos do bucket pacotes-analise (ZIPs e documentos
   originais, que pesam muito): para esses use arquivar-storage.js.
   A estrutura completa (índices, regras, funções) vem do SQL
   sql/backup/extrair-estrutura-banco.sql, rodado no SQL Editor do Supabase.
   ============================================================================ */

const fs = require('fs');
const path = require('path');
const os = require('os');

// .env: tenta a pasta atual e, se não achar, o caminho antigo do serviço.
require('dotenv').config();
if (!process.env.SUPABASE_URL) {
  for (const alt of ['C:/conversor-pdf-local/.env', 'C:/conciliacao/conversor-pdf-local/.env']) {
    if (fs.existsSync(alt)) { require('dotenv').config({ path: alt }); break; }
  }
}

const { createClient } = require('@supabase/supabase-js');
const AdmZip = require('adm-zip');

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !KEY) {
  console.error('ERRO: SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY não encontrados.');
  console.error('Rode este script dentro da pasta conversor-pdf-local (onde está o .env),');
  console.error('ou defina as variáveis antes de rodar.');
  process.exit(1);
}

// Lista de reserva (usada só se não for possível descobrir as tabelas sozinho).
// Atualizada em 04/12/2026: inclui correcoes_solicitadas.
const TABELAS_RESERVA = [
  'analises',
  'apontamentos',
  'produtos',
  'fichas_mestres',
  'fichas_mestres_versoes',
  'acessorios_aplicaveis',
  'operadores',
  'operacoes_livres',
  'tempos_estagio',
  'nfs_venda',
  'nfs_venda_falhas',
  'envios_pacote',
  'correcoes_solicitadas',
  'melhorias_regulatorias',
  'worklist_ops',
  'solicitacoes',
  'perfis',
  'convites',
  'config_app',
  'logs_atividade',
];

// Buckets pequenos que devem ir junto no backup (template do FORM-GQ-0047 etc.).
// Os ZIPs dos pacotes (bucket pacotes-analise) NÃO entram aqui: use arquivar-storage.js.
const BUCKETS_PEQUENOS = ['form-templates'];

const supabase = createClient(URL, KEY, { auth: { persistSession: false } });

// Descobre TODAS as tabelas do schema public e a estrutura (colunas/tipos) pela
// descrição OpenAPI que o próprio Supabase expõe. Assim nenhuma tabela nova fica de fora.
async function descobrirEstrutura() {
  try {
    const r = await fetch(`${URL}/rest/v1/`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const doc = await r.json();
    const tabelas = Object.keys(doc.paths || {})
      .filter((p) => p !== '/' && !p.startsWith('/rpc/'))
      .map((p) => p.slice(1));
    if (!tabelas.length) throw new Error('nenhuma tabela encontrada');
    return { tabelas, doc };
  } catch (e) {
    console.log(`  (não consegui descobrir as tabelas automaticamente: ${e?.message || e}; usando a lista de reserva)`);
    return { tabelas: TABELAS_RESERVA, doc: null };
  }
}

// Usuários do login (Auth): necessários para o de-para com o SCM (quem fez cada ação).
// Não traz senha (o Supabase não expõe o hash por esta API).
async function baixarUsuariosAuth() {
  const out = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const us = data?.users || [];
    out.push(...us.map((u) => ({
      id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at,
      email_confirmed_at: u.email_confirmed_at, banned_until: u.banned_until || null,
      user_metadata: u.user_metadata || {}, app_metadata: u.app_metadata || {},
    })));
    if (us.length < 1000) break;
  }
  return out;
}

// Copia os arquivos de um bucket pequeno (primeiro nível) para a pasta temporária.
async function baixarBucket(bucket, pastaDestino) {
  const { data: lista, error } = await supabase.storage.from(bucket).list('', { limit: 1000 });
  if (error) throw error;
  fs.mkdirSync(pastaDestino, { recursive: true });
  let n = 0;
  for (const f of (lista || []).filter((x) => x.id)) {   // x.id vazio = subpasta
    const { data, error: eDl } = await supabase.storage.from(bucket).download(f.name);
    if (eDl) throw eDl;
    fs.writeFileSync(path.join(pastaDestino, f.name), Buffer.from(await data.arrayBuffer()));
    n++;
  }
  return n;
}

// Baixa a tabela inteira, paginando. Tabelas com linhas grandes (ex.: analises, que
// guarda o parecer completo em jsonb) estouram o tempo limite do Supabase com 1000
// linhas por vez: nesse caso reduz o tamanho da página automaticamente (1000 → 10).
// Ordena por "id" (quando existe) para a paginação não repetir nem pular linhas.
async function baixarTabela(tabela) {
  let pag = 1000;
  let de = 0;
  let ordenar = true;
  const out = [];
  for (;;) {
    let q = supabase.from(tabela).select('*');
    if (ordenar) q = q.order('id', { ascending: true });
    const { data, error } = await q.range(de, de + pag - 1);
    if (error) {
      const msg = String(error.message || '');
      if (ordenar && /column .*id.* does not exist|could not find/i.test(msg)) { ordenar = false; continue; }
      if (/timeout|canceling statement/i.test(msg) && pag > 10) {
        pag = Math.max(10, Math.floor(pag / 4));
        process.stdout.write(`\r  ${tabela}: lento, reduzindo para ${pag} linhas por vez…`.padEnd(70));
        continue;
      }
      throw error;
    }
    out.push(...(data || []));
    if (!data || data.length < pag) break;
    de += pag;
    process.stdout.write(`\r  ${tabela}: ${out.length} linhas…`);
  }
  return out;
}

(async () => {
  const destino = process.argv[2] || path.join(__dirname, 'backups');
  const agora = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${agora.getFullYear()}-${p2(agora.getMonth() + 1)}-${p2(agora.getDate())}_${p2(agora.getHours())}${p2(agora.getMinutes())}`;
  const nomeZip = `backup-conciliacao-${stamp}.zip`;

  // Trabalha primeiro numa pasta temporária local (rede pode ser lenta/instável).
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-conc-'));

  console.log(`Backup da base: ${URL}`);
  console.log(`Destino: ${destino}`);
  console.log('');

  const manifesto = { gerado_em: agora.toISOString(), supabase_url: URL, tabelas: {}, conferencia: {}, erros: {}, extras: {} };

  const { tabelas: TABELAS, doc } = await descobrirEstrutura();
  if (doc) {
    fs.writeFileSync(path.join(tmp, '_estrutura_openapi.json'), JSON.stringify(doc.definitions || doc, null, 1), 'utf8');
  }
  console.log(`${TABELAS.length} tabela(s) encontrada(s).`);

  for (const t of TABELAS) {
    try {
      const linhas = await baixarTabela(t);
      fs.writeFileSync(path.join(tmp, `${t}.json`), JSON.stringify(linhas), 'utf8');
      manifesto.tabelas[t] = linhas.length;
      // Conferência: contagem no banco × linhas baixadas.
      const { count } = await supabase.from(t).select('*', { count: 'exact', head: true });
      manifesto.conferencia[t] = { baixadas: linhas.length, no_banco: count ?? null, confere: count == null ? null : count === linhas.length };
      const marca = count != null && count !== linhas.length ? 'DIFERENTE' : 'OK';
      console.log(`\r  ${marca}  ${t}: ${linhas.length} linha(s)${count != null ? ` (banco: ${count})` : ''}`.padEnd(70));
    } catch (e) {
      const msg = e?.message || String(e);
      manifesto.erros[t] = msg;
      console.log(`\r  --  ${t}: ${msg}`.padEnd(70));
    }
  }

  // Usuários do login (para o de-para com o SCM)
  try {
    const us = await baixarUsuariosAuth();
    fs.writeFileSync(path.join(tmp, 'auth_usuarios.json'), JSON.stringify(us, null, 1), 'utf8');
    manifesto.extras.auth_usuarios = us.length;
    console.log(`  OK  auth_usuarios: ${us.length} usuário(s)`);
  } catch (e) {
    manifesto.erros.auth_usuarios = e?.message || String(e);
    console.log(`  --  auth_usuarios: ${manifesto.erros.auth_usuarios}`);
  }

  // Buckets pequenos (template do FORM etc.)
  for (const b of BUCKETS_PEQUENOS) {
    try {
      const n = await baixarBucket(b, path.join(tmp, `storage_${b}`));
      manifesto.extras[`storage_${b}`] = n;
      console.log(`  OK  bucket ${b}: ${n} arquivo(s)`);
    } catch (e) {
      manifesto.erros[`storage_${b}`] = e?.message || String(e);
      console.log(`  --  bucket ${b}: ${manifesto.erros[`storage_${b}`]}`);
    }
  }

  fs.writeFileSync(path.join(tmp, '_MANIFESTO.json'), JSON.stringify(manifesto, null, 2), 'utf8');

  // Compacta tudo num único arquivo (inclui subpastas dos buckets).
  const zip = new AdmZip();
  for (const f of fs.readdirSync(tmp)) {
    const p = path.join(tmp, f);
    if (fs.statSync(p).isDirectory()) zip.addLocalFolder(p, f); else zip.addLocalFile(p);
  }

  try {
    fs.mkdirSync(destino, { recursive: true });
  } catch (e) {
    console.error(`\nERRO: não foi possível criar/abrir a pasta de destino: ${destino}`);
    console.error(e?.message || e);
    process.exit(1);
  }

  const caminhoFinal = path.join(destino, nomeZip);
  try {
    zip.writeZip(caminhoFinal);
  } catch (e) {
    // Se a rede falhar, salva local para não perder o trabalho.
    const fallback = path.join(__dirname, nomeZip);
    zip.writeZip(fallback);
    console.error(`\nAVISO: falhou gravar na rede (${e?.message || e}).`);
    console.error(`Backup salvo localmente em: ${fallback}`);
    process.exit(1);
  }

  const tamanho = (fs.statSync(caminhoFinal).size / 1048576).toFixed(1);
  const totalLinhas = Object.values(manifesto.tabelas).reduce((s, n) => s + n, 0);
  const comErro = Object.keys(manifesto.erros);

  console.log('');
  console.log(`Backup concluído: ${caminhoFinal}`);
  console.log(`${Object.keys(manifesto.tabelas).length} tabela(s), ${totalLinhas} linha(s), ${tamanho} MB`);
  if (comErro.length) console.log(`Tabelas com erro (ver _MANIFESTO.json): ${comErro.join(', ')}`);

  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
})();
