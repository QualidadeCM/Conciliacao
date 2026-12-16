/* ============================================================================
   reprocessar-ncs.js — Aplica o modelo "NC = tipo × documento" (16/12/2026)
   nas análises JÁ GRAVADAS, para o histórico refletir o número correto de NCs.

   O que faz em cada análise (só as feitas pela plataforma; as manuais ficam
   como estão):
     • classifica cada apontamento (documento + tipo de NC);
     • junta o mesmo tipo no mesmo documento numa NC só (com as ocorrências);
     • tira "código fora da Ficha" repetido e reconhece "etiqueta trocada";
     • renumera NC-xx / R-xx e ajusta os números no texto do parecer.
   NÃO muda o resultado do lote (conforme / NC / ressalva), nem datas, nem
   correções enviadas. Ressalvas já justificadas não são juntadas a outras.

   Usa as MESMAS funções da plataforma (lidas do plataforma.html), então o
   resultado é idêntico ao de uma análise nova.

   Uso (na pasta do serviço, onde está o .env):
     node reprocessar-ncs.js                       → SIMULA (não grava nada) e gera o relatório
     node reprocessar-ncs.js --executar            → grava (gera antes a cópia para desfazer)
     node reprocessar-ncs.js --so-contagem         → só as análises cujo NÚMERO de NCs muda
     node reprocessar-ncs.js --reverter "<pasta>\originais.json"   → desfaz uma execução
   Opções: --html "C:\conciliacao\plataforma.html"   --saida "C:\pasta\do\relatorio"

   Saída (pasta reprocessamento-ncs-AAAA-MM-DD_HHMM):
     relatorio.csv    — uma linha por análise alterada (antes × depois)
     originais.json   — cópia do que existia antes (para --reverter)
   ============================================================================ */

const fs = require('fs');
const path = require('path');
require('dotenv').config();
if (!process.env.SUPABASE_URL) {
  for (const alt of ['C:/conversor-pdf-local/.env', 'C:/conciliacao/conversor-pdf-local/.env']) {
    if (fs.existsSync(alt)) { require('dotenv').config({ path: alt }); break; }
  }
}
const { createClient } = require('@supabase/supabase-js');

const args = process.argv.slice(2);
const tem = (f) => args.includes(f);
const valor = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const EXECUTAR = tem('--executar');
const SO_CONTAGEM = tem('--so-contagem');
const REVERTER = valor('--reverter');

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) { console.error('ERRO: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não encontrados no .env.'); process.exit(1); }
const supabase = createClient(URL, KEY, { auth: { persistSession: false } });

// ---- Motor da plataforma (mesmas funções da análise) ----
function carregarMotor() {
  const candidatos = [valor('--html'), process.env.PLATAFORMA_HTML, path.join(__dirname, '..', 'plataforma.html'), 'C:/conciliacao/plataforma.html'].filter(Boolean);
  const arq = candidatos.find((p) => fs.existsSync(p));
  if (!arq) { console.error('ERRO: não achei o plataforma.html. Informe com --html "C:\\conciliacao\\plataforma.html".'); process.exit(1); }
  const src = fs.readFileSync(arq, 'utf8');
  const ini = src.indexOf('@@MOTOR_RELATORIO_INICIO'), fim = src.indexOf('/* @@MOTOR_RELATORIO_FIM');
  if (ini < 0 || fim < 0) { console.error('ERRO: bloco do motor não encontrado no plataforma.html (faça git pull).'); process.exit(1); }
  const codigo = src.slice(src.indexOf('*/', ini) + 2, fim);
  // eslint-disable-next-line no-new-func
  const M = new Function(codigo + '\nreturn { consolidarApontamentos: typeof consolidarApontamentos === "function" ? consolidarApontamentos : null };')();
  if (!M.consolidarApontamentos) { console.error('ERRO: este plataforma.html ainda não tem a consolidação de NCs (faça git pull).'); process.exit(1); }
  console.log(`Motor carregado de: ${arq}`);
  return M;
}

async function baixarAnalises() {
  const out = []; let de = 0, pag = 100;
  for (;;) {
    const { data, error } = await supabase.from('analises')
      .select('id, numero_op, numero_serie, status, origem_analise, created_at, parecer_resumo, parecer_completo')
      .order('id', { ascending: true }).range(de, de + pag - 1);
    if (error) {
      if (/timeout|canceling statement/i.test(error.message || '') && pag > 10) { pag = Math.max(10, Math.floor(pag / 4)); continue; }
      throw error;
    }
    out.push(...(data || []));
    process.stdout.write(`\r  lendo análises: ${out.length}…`);
    if (!data || data.length < pag) break;
    de += pag;
  }
  process.stdout.write('\n');
  return out;
}

// Ajusta os números de NC/ressalva no texto do parecer (o resto do texto não muda).
function ajustarTexto(txt, nNC, nR, nDocs) {
  if (!txt) return txt;
  return String(txt)
    .replace(/com \d+ N[ÃA]O CONFORMIDADE\(S\) CR[ÍI]TICA\(S\)( em \d+ documento\(s\))? e \d+ ressalva\(s\)/, `com ${nNC} NÃO CONFORMIDADE(S) CRÍTICA(S)${nDocs ? ` em ${nDocs} documento(s)` : ''} e ${nR} ressalva(s)`)
    .replace(/com \d+ ressalva\(s\) menor\(es\)/, `com ${nR} ressalva(s) menor(es)`)
    .replace(/mas \d+ ressalva\(s\) menor\(es\)/, `mas ${nR} ressalva(s) menor(es)`)
    .replace(/apresenta \d+ N[ÃA]O CONFORMIDADE\(S\) CR[ÍI]TICA\(S\)/, `apresenta ${nNC} NÃO CONFORMIDADE(S) CRÍTICA(S)`)
    .replace(/Adicionalmente, \d+ ressalva\(s\)/, `Adicionalmente, ${nR} ressalva(s)`);
}

const linhaTabela = (analiseId, ap, i) => ({
  analise_id: analiseId, ordem: i + 1, codigo: ap.codigo, severidade: ap.severidade, camada: ap.camada ?? null,
  documento_afetado: ap.documento_afetado ?? null, referencia_normativa: ap.referencia_normativa ?? null,
  descricao: ap.descricao ?? null, recomendacao: ap.recomendacao ?? null,
  justificativa: ap.justificativa ?? null, justificada_em: ap.justificada_em ?? null, justificada_por: ap.justificada_por ?? null,
});

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };

async function reverter(arquivo) {
  const orig = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  console.log(`Revertendo ${orig.length} análise(s) a partir de ${arquivo}…`);
  let ok = 0, erros = 0;
  for (const o of orig) {
    try {
      const { data: atual, error: e1 } = await supabase.from('analises').select('parecer_completo').eq('id', o.id).single();
      if (e1) throw e1;
      const pc = { ...(atual.parecer_completo || {}), apontamentos: o.apontamentos, parecer_resumo: o.pc_resumo, parecer_tecnico: o.pc_tecnico };
      const { error: e2 } = await supabase.from('analises').update({ parecer_completo: pc, parecer_resumo: o.parecer_resumo }).eq('id', o.id);
      if (e2) throw e2;
      if (Array.isArray(o.tabela) && o.tabela.length) {
        await supabase.from('apontamentos').delete().eq('analise_id', o.id);
        const { error: e3 } = await supabase.from('apontamentos').insert(o.tabela);
        if (e3) throw e3;
      }
      ok++;
    } catch (e) { erros++; console.log(`  ERRO na análise ${o.id} (OP ${o.numero_op}): ${e.message || e}`); }
  }
  console.log(`Revertidas: ${ok}. Com erro: ${erros}.`);
}

(async () => {
  if (REVERTER) { await reverter(REVERTER); return; }
  const M = carregarMotor();
  console.log(EXECUTAR ? 'MODO: EXECUTAR (vai gravar no banco)' : 'MODO: SIMULAÇÃO (não grava nada)');
  const analises = await baixarAnalises();

  const saida = valor('--saida') || path.join(__dirname, `reprocessamento-ncs-${stamp()}`);
  fs.mkdirSync(saida, { recursive: true });
  const linhas = [['OP', 'Série', 'Status', 'Data', 'NC antes', 'NC depois', 'Ressalvas antes', 'Ressalvas depois', 'Mudou a contagem', 'NCs depois (documento — tipo)'].map(csv).join(';')];
  const originais = [];
  const resumo = { lidas: analises.length, manuais: 0, semApontamento: 0, jaNoModelo: 0, alteradas: 0, contagemMudou: 0, soTipo: 0, ncAntes: 0, ncDepois: 0, erros: 0 };

  for (const r of analises) {
    const pc = r.parecer_completo || {};
    const aps = Array.isArray(pc.apontamentos) ? pc.apontamentos : [];
    if (!aps.length) { resumo.semApontamento++; continue; }
    if (r.origem_analise === 'manual' || pc.origem === 'manual') { resumo.manuais++; continue; }
    const novos = M.consolidarApontamentos(aps);
    const assin = (l) => JSON.stringify(l.map((a) => [a.severidade, a.descricao, a.documento_afetado, a.codigo]));
    const mudouConteudo = assin(novos) !== assin(aps);
    const faltavaTipo = aps.some((a) => !a.tipo_nc);
    if (!mudouConteudo && !faltavaTipo) { resumo.jaNoModelo++; continue; }
    const nNCa = aps.filter((a) => a.severidade === 'nao_conforme').length, nRa = aps.filter((a) => a.severidade === 'ressalva').length;
    const nNCd = novos.filter((a) => a.severidade === 'nao_conforme').length, nRd = novos.filter((a) => a.severidade === 'ressalva').length;
    const contagemMudou = nNCa !== nNCd || nRa !== nRd;
    if (SO_CONTAGEM && !contagemMudou) continue;
    resumo.alteradas++; if (contagemMudou) resumo.contagemMudou++; else resumo.soTipo++;
    resumo.ncAntes += nNCa; resumo.ncDepois += nNCd;
    linhas.push([r.numero_op, r.numero_serie, r.status, (r.created_at || '').slice(0, 10), nNCa, nNCd, nRa, nRd, contagemMudou ? 'sim' : 'não',
      novos.filter((a) => a.severidade === 'nao_conforme').map((a) => `${a.codigo} ${a.doc_rotulo} — ${a.tipo_nome}`).join(' | ')].map(csv).join(';'));

    if (!EXECUTAR) continue;
    try {
      const { data: tabela } = await supabase.from('apontamentos').select('*').eq('analise_id', r.id).order('ordem');
      originais.push({ id: r.id, numero_op: r.numero_op, apontamentos: aps, parecer_resumo: r.parecer_resumo, pc_resumo: pc.parecer_resumo, pc_tecnico: pc.parecer_tecnico, tabela: tabela || [] });
      // grava a cópia a cada análise (se algo cair no meio, dá para desfazer o que já foi feito)
      fs.writeFileSync(path.join(saida, 'originais.json'), JSON.stringify(originais), 'utf8');
      const nDocs = new Set(novos.filter((a) => a.severidade === 'nao_conforme').map((a) => `${a.doc_chave}|${a.doc_ref}`)).size;
      const novoPc = { ...pc, apontamentos: novos, parecer_resumo: ajustarTexto(pc.parecer_resumo, nNCd, nRd, nDocs), parecer_tecnico: ajustarTexto(pc.parecer_tecnico, nNCd, nRd, nDocs) };
      const { error: e1 } = await supabase.from('analises').update({ parecer_completo: novoPc, parecer_resumo: ajustarTexto(r.parecer_resumo, nNCd, nRd, nDocs) }).eq('id', r.id);
      if (e1) throw e1;
      if (tabela && tabela.length) {
        const { error: e2 } = await supabase.from('apontamentos').delete().eq('analise_id', r.id);
        if (e2) throw e2;
        const { error: e3 } = await supabase.from('apontamentos').insert(novos.map((ap, i) => linhaTabela(r.id, ap, i)));
        if (e3) { await supabase.from('apontamentos').insert(tabela); throw e3; } // volta a tabela como estava
      }
      process.stdout.write(`\r  gravadas: ${resumo.alteradas}…`);
    } catch (e) {
      resumo.erros++;
      console.log(`\n  ERRO na OP ${r.numero_op} / ${r.numero_serie}: ${e.message || e}`);
    }
  }

  fs.writeFileSync(path.join(saida, 'relatorio.csv'), '\uFEFF' + linhas.join('\r\n'), 'utf8');
  console.log('\n');
  console.log(`Análises lidas: ${resumo.lidas} (manuais, não mexidas: ${resumo.manuais}; sem apontamento: ${resumo.semApontamento}; já no modelo novo: ${resumo.jaNoModelo})`);
  console.log(`${EXECUTAR ? 'Alteradas' : 'Seriam alteradas'}: ${resumo.alteradas} — com mudança no número de NCs/ressalvas: ${resumo.contagemMudou}; só classificação (tipo/documento): ${resumo.soTipo}`);
  console.log(`NCs nessas análises: ${resumo.ncAntes} → ${resumo.ncDepois}`);
  if (resumo.erros) console.log(`Com erro: ${resumo.erros} (ver mensagens acima)`);
  console.log(`Relatório: ${path.join(saida, 'relatorio.csv')}`);
  if (EXECUTAR) console.log(`Para desfazer: node reprocessar-ncs.js --reverter "${path.join(saida, 'originais.json')}"`);
  else console.log('Nada foi gravado. Confira o relatório e, se estiver certo, rode de novo com --executar.');
})();
