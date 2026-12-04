/* Projetos Industriais — app de celular (Android via Capacitor e iPhone como web app).
   Os dados vêm de data/app.json no GitHub, gerado todo dia pela pesquisa automática.
   O app baixa o arquivo ao abrir (no máximo a cada 6 h) ou quando se toca em "Atualizar". */
(() => {
  'use strict';
  const REMOTO = 'https://raw.githubusercontent.com/lucianos221/painel-novos-projetos/HEAD/data/app.json';
  const EMBUTIDO = 'dados.json';
  const INTERVALO_MS = 6 * 60 * 60 * 1000;
  const K = { dados: 'pp-dados', verif: 'pp-verificado-em', vistos: 'pp-vistos', filtros: 'pp-filtros', moeda: 'pp-moeda' };

  const ls = {
    get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: segue sem cache */ } },
  };

  // ---------- utilidades ----------
  const $ = (s) => document.querySelector(s);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const fmt = new Intl.NumberFormat('pt-BR');
  const fmt1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
  const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lista = (v) => { if (Array.isArray(v)) return v; if (typeof v === 'string' && v.trim().startsWith('[')) { try { return JSON.parse(v); } catch { return []; } } return v ? [v] : []; };
  const dinheiro = (mi, moeda) => {
    if (mi === null || mi === undefined) return '—';
    const s = moeda === 'BRL' ? 'R$' : 'US$';
    if (Math.abs(mi) >= 1000) return `${s} ${fmt1.format(mi / 1000)} bi`;
    return Math.abs(mi) < 10 ? `${s} ${fmt1.format(mi)} mi` : `${s} ${fmt.format(Math.round(mi))} mi`;
  };
  const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
  const okUrl = (u) => /^https?:\/\//i.test(String(u || ''));
  const link = (url, txt) => {
    if (!okUrl(url)) return mk('span', null, txt);
    const a = mk('a', null, txt); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
  };
  const UF = { 'Acre': 'AC', 'Alagoas': 'AL', 'Amapá': 'AP', 'Amazonas': 'AM', 'Bahia': 'BA', 'Ceará': 'CE', 'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO', 'Maranhão': 'MA', 'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG', 'Pará': 'PA', 'Paraíba': 'PB', 'Paraná': 'PR', 'Pernambuco': 'PE', 'Piauí': 'PI', 'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS', 'Rondônia': 'RO', 'Roraima': 'RR', 'Santa Catarina': 'SC', 'São Paulo': 'SP', 'Sergipe': 'SE', 'Tocantins': 'TO' };
  const estadoRot = (e) => (UF[e] ? `${e} (${UF[e]})` : e);
  const conf = (s) => (s === 'Contratado' ? 'Confirmado' : s === 'Perdeu' ? 'Perdeu' : 'Não confirmado');
  const classe = (c) => (c === 'Confirmado' ? 'conf' : c === 'Perdeu' ? 'lost' : 'nconf');
  const ORDEM_CONF = ['Confirmado', 'Não confirmado', 'Perdeu'];
  // Checagem: cada projeto novo só entra depois de confirmado em fontes independentes; os antigos são checados aos poucos.
  const statusVerif = (r) => { let v = r && r.verificacao; if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = null; } } return v && typeof v === 'object' ? String(v.status || '') : ''; };
  const rotVerif = (r) => (statusVerif(r) === 'verificado' ? 'Verificado' : 'Em verificação');
  const reprovado = (r) => statusVerif(r) === 'reprovado';

  // ---------- estado ----------
  let dados = null;
  let novos = new Set();
  const F0 = { pais: [], estado: [], setor: [], tipo: [], status: [], uf_forn: [], verif: [], periodo: '', busca: '' };
  const PERIODOS = ['', '30', '90', '180', '365'];
  const limparFiltros = (x) => {
    const o = x && typeof x === 'object' ? x : {};
    const f = { ...F0 };
    for (const k of ['pais', 'estado', 'setor', 'tipo', 'status', 'uf_forn', 'verif']) f[k] = Array.isArray(o[k]) ? o[k].filter((v) => typeof v === 'string') : [];
    f.periodo = PERIODOS.includes(String(o.periodo ?? '')) ? String(o.periodo ?? '') : '';
    f.busca = typeof o.busca === 'string' ? o.busca : '';
    return f;
  };
  let F = limparFiltros(ls.get(K.filtros, {}));
  let aba = 'projetos';
  let grp = 'setor';
  const salvarFiltros = () => ls.set(K.filtros, F);

  const aviso = (txt) => {
    const el = $('#aviso'); el.textContent = txt; el.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => { el.hidden = true; }, 3500);
  };

  // ---------- dados ----------
  const valido = (d) => !!d && Array.isArray(d.projetos) && Array.isArray(d.fornecedores) && d.projetos.length > 0;
  const aplicarDados = (d, origem) => {
    if (!valido(d)) return false;
    if (!Array.isArray(d.atualizacoes)) d.atualizacoes = [];
    dados = d;
    const vistos = ls.get(K.vistos, null);
    const ids = d.projetos.map((p) => p.id);
    if (vistos === null) { ls.set(K.vistos, ids); novos = new Set(); }
    else { const v = new Set(vistos); novos = new Set(ids.filter((i) => !v.has(i))); }
    if (origem === 'remoto' && novos.size) aviso(`${novos.size} ${novos.size === 1 ? 'projeto novo' : 'projetos novos'} desde a última vez`);
    render();
    return true;
  };

  const textoAtualizado = () => {
    const at = (dados && dados.atualizacoes || []).slice().sort((a, b) => String(b.quando).localeCompare(String(a.quando)))[0];
    const verif = ls.get(K.verif, 0);
    const partes = [];
    if (at) { const t = new Date(at.quando); partes.push(`Pesquisa de ${isNaN(t) ? at.quando : t.toLocaleDateString('pt-BR')}`); }
    if (verif) partes.push(`verificado ${new Date(verif).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`);
    $('#atualizado').textContent = dados ? (partes.join(' · ') || '—') : 'Sem dados ainda — conecte-se à internet e toque em Atualizar.';
  };

  async function baixar(forcar) {
    const ultimo = ls.get(K.verif, 0);
    if (!forcar && Date.now() - ultimo < INTERVALO_MS) return;
    const b = $('#btn-atualizar'); b.classList.add('girando');
    try {
      const r = await fetch(`${REMOTO}?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      if (!valido(d)) throw new Error('dados inválidos');
      ls.set(K.verif, Date.now());
      const mudou = !dados || JSON.stringify(d) !== JSON.stringify(dados);
      if (mudou) { ls.set(K.dados, d); aplicarDados(d, 'remoto'); } else if (forcar) aviso('Você já está com os dados mais recentes.');
    } catch (e) {
      if (forcar) aviso(dados ? 'Não foi possível atualizar agora. Mostrando os dados salvos no aparelho.' : 'Sem conexão. Conecte-se à internet e toque em Atualizar.');
    } finally {
      b.classList.remove('girando'); textoAtualizado();
    }
  }

  async function iniciar() {
    const cache = ls.get(K.dados, null);
    if (!(cache && aplicarDados(cache, 'cache'))) {
      try { const r = await fetch(EMBUTIDO); aplicarDados(await r.json(), 'embutido'); } catch { /* sem dados embutidos */ }
    }
    if (!dados) { const l = $('#lista'); l.replaceChildren(mk('p', 'vazio', 'Ainda não há projetos salvos no aparelho. Conecte-se à internet e toque em Atualizar (↻).')); }
    textoAtualizado();
    baixar(false);
  }

  // ---------- filtros e cálculos ----------
  // Valores em dólares por padrão; o botão R$ converte tudo para reais. O valor original fica como referência.
  const reaisDe = (o) => { const b = num(o.valor_brl_mi); if (b !== null) return b; const u = num(o.valor_usd_mi); return u === null ? null : Math.round(u * 54) / 10; };
  let MOEDA = ls.get(K.moeda, 'USD') === 'BRL' ? 'BRL' : 'USD';
  const valorDe = (o) => (MOEDA === 'BRL' ? reaisDe(o) : num(o.valor_usd_mi));
  function calcular() {
    const projetos = dados.projetos.filter((p) => !reprovado(p)).map((p) => ({ ...p, estados: lista(p.estados), fontes_extra: lista(p.fontes_extra) }));
    const porProjeto = Object.create(null);
    for (const f of dados.fornecedores) (porProjeto[f.projeto_id] = porProjeto[f.projeto_id] || []).push(f);
    const termos = sem(F.busca).split(/\s+/).filter(Boolean);
    let limite = '';
    { const d = new Date(); d.setDate(d.getDate() - (Number(F.periodo) || 730)); limite = d.toISOString().slice(0, 10); } // o app acompanha os últimos 24 meses
    const filtrados = projetos.filter((r) => {
      const fs = porProjeto[r.id] || [];
      if (F.pais.length && !F.pais.includes(r.pais_nome)) return false;
      if (F.estado.length && !r.estados.some((e) => F.estado.includes(e))) return false;
      if (F.setor.length && !F.setor.includes(r.setor)) return false;
      if (F.tipo.length && !F.tipo.includes(r.tipo)) return false;
      if (F.status.length && !F.status.includes(r.status)) return false;
      if (F.uf_forn.length && !fs.some((f) => F.uf_forn.includes(f.unidade_estado))) return false;
      if (F.verif.length && !F.verif.includes(rotVerif(r))) return false;
      if (limite && (r.data || F.periodo) && String(r.data || '') < limite) return false;
      if (termos.length) {
        const alvo = sem([r.titulo, r.nome_planta, r.empresa, r.local, r.pais_nome, r.estados.join(' '), r.setor, r.resumo,
          fs.map((f) => `${f.empresa} ${f.escopo} ${f.unidade || ''} ${f.unidade_cidade || ''}`).join(' ')].join(' '));
        if (!termos.every((t) => alvo.includes(t))) return false;
      }
      return true;
    }).map((r) => ({ ...r, valor: valorDe(r), n_forn: (porProjeto[r.id] || []).length }));
    const reais = MOEDA === 'BRL';
    const vt = (r) => valorDe(r);
    const proj = Object.create(null); for (const r of filtrados) proj[r.id] = r;
    const contratos = dados.fornecedores.filter((f) => proj[f.projeto_id] && (!F.uf_forn.length || F.uf_forn.includes(f.unidade_estado))).map((f) => {
      const p = proj[f.projeto_id]; const v = valorDe(f);
      const loc = [f.unidade_cidade, f.unidade_estado ? (UF[f.unidade_estado] || f.unidade_estado) : null, f.unidade_pais !== p.pais_nome ? f.unidade_pais : null].filter(Boolean).join(', ');
      return { ...f, confirmacao: conf(f.status), projeto: p.nome_planta || p.titulo, setor: p.setor, pais_nome: p.pais_nome, local: p.local,
        unidade_txt: [f.unidade, loc].filter(Boolean).join(' · '), valor_txt: v === null ? (f.valor_texto || '') : dinheiro(v, MOEDA),
        original: v !== null && f.moeda && f.moeda !== MOEDA && f.valor_texto ? f.valor_texto : '' };
    });
    const somaPor = (chaveFn) => {
      const m = Object.create(null);
      for (const r of filtrados) for (const k of [].concat(chaveFn(r))) { const g = (m[k] = m[k] || { k, valor: 0, n: 0 }); g.n += 1; g.valor += vt(r) || 0; }
      return Object.values(m);
    };
    const umPais = F.pais.length === 1;
    const topEmp = Object.create(null);
    for (const r of filtrados) {
      const v = vt(r);
      if (!v || /contratante|prefeitura|governo|aneel|ex[eé]rcito|metr[oô] de/i.test(r.empresa)) continue;
      const n = String(r.empresa).replace(/\s*\(.*\)\s*$/, '');
      const g = (topEmp[n] = topEmp[n] || { k: n, valor: 0, n: 0 }); g.valor += v; g.n += 1;
    }
    const venc = Object.create(null);
    for (const c of contratos) {
      if (c.status === 'Perdeu') continue;
      const n = String(c.empresa).replace(/\s*\((cons[oó]rcio|l[ií]der).*\)\s*$/i, '');
      const g = (venc[n] = venc[n] || { k: n, conf: 0, nconf: 0 });
      if (c.confirmacao === 'Confirmado') g.conf += 1; else g.nconf += 1;
    }
    const fset = Object.create(null);
    for (const c of contratos) {
      const g = (fset[c.setor] = fset[c.setor] || { k: c.setor, conf: 0, nconf: 0, lost: 0 });
      g[classe(c.confirmacao)] += 1;
    }
    return {
      filtrados, contratos, reais, moeda: reais ? 'BRL' : 'USD',
      total: filtrados.reduce((s, r) => s + (vt(r) || 0), 0), comValor: filtrados.filter((r) => vt(r) !== null).length,
      empregos: filtrados.reduce((s, r) => s + (Number(r.empregos) || 0), 0),
      topProj: filtrados.map((r) => ({ k: r.id, rot: r.nome_planta || r.titulo, valor: vt(r), r })).filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, 10),
      topEmp: Object.values(topEmp).sort((a, b) => b.valor - a.valor).slice(0, 10),
      porSetor: somaPor((r) => r.setor).sort((a, b) => b.valor - a.valor || b.n - a.n),
      porLocal: somaPor((r) => (umPais ? (r.estados.length ? r.estados : ['Não informado']) : r.pais_nome)).sort((a, b) => b.n - a.n || b.valor - a.valor),
      umPais,
      venc: Object.values(venc).map((g) => ({ ...g, t: g.conf + g.nconf })).sort((a, b) => b.t - a.t || b.conf - a.conf || a.k.localeCompare(b.k)).slice(0, 12),
      fset: Object.values(fset).map((g) => ({ ...g, t: g.conf + g.nconf + g.lost })).sort((a, b) => b.t - a.t),
    };
  }

  // ---------- gráficos de barras ----------
  function barras(el, linhas, cfg) {
    el.replaceChildren();
    const tot = (r) => cfg.segs.reduce((s, g) => s + (Number(r[g.c]) || 0), 0);
    linhas = linhas.filter((r) => tot(r) > 0);
    if (!linhas.length) { el.append(mk('p', 'vazio', 'Sem dados para esses filtros.')); return; }
    const max = Math.max(...linhas.map(tot));
    for (const r of linhas) {
      const b = mk('button', 'barra' + (cfg.ativo && cfg.ativo(r) ? ' on' : ''));
      const l = mk('span', 'bl', cfg.rot ? cfg.rot(r) : r.k); if (cfg.sub) l.append(mk('small', null, cfg.sub(r)));
      const t = mk('span', 'bt');
      for (const g of cfg.segs) { const v = Number(r[g.c]) || 0; if (!v) continue; const i = mk('i'); i.style.width = `${(v / max) * 100}%`; i.style.background = g.cor; t.append(i); }
      b.append(l, t, mk('span', 'bv', cfg.val(r)));
      b.setAttribute('aria-label', `${cfg.rot ? cfg.rot(r) : r.k}: ${cfg.val(r)}`);
      if (cfg.clique) b.addEventListener('click', () => cfg.clique(r));
      el.append(b);
    }
  }
  const ajustarEstados = () => {
    if (!F.pais.length || !F.estado.length || !dados) return;
    const ok = new Set(); for (const p of dados.projetos) if (F.pais.includes(p.pais_nome)) for (const e of lista(p.estados)) ok.add(e);
    F.estado = F.estado.filter((e) => ok.has(e));
  };
  const alterna = (chave, v) => { F[chave] = F[chave].includes(v) ? F[chave].filter((x) => x !== v) : [...F[chave], v]; if (chave === 'pais') ajustarEstados(); salvarFiltros(); render(); };
  const buscar = (txt) => { F.busca = txt; $('#busca').value = txt; salvarFiltros(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  // ---------- fornecedor ----------
  function cartao(c, comProjeto) {
    const k = classe(c.confirmacao);
    const d = mk('div', `forn ${k}`);
    if (c.valor_txt) { const fv = mk('span', 'fv', c.valor_txt); if (c.original) fv.append(mk('small', null, `original: ${c.original}`)); d.append(fv); }
    const e = mk('span', 'fe', c.empresa); d.append(e);
    const b = mk('span', 'fb'); b.append(mk('i', `ponto ${k}`), mk('span', null, c.confirmacao === 'Não confirmado' ? (c.status || 'Não confirmado') : c.confirmacao)); d.append(b);
    d.append(mk('div', null, c.escopo || '—'));
    const m = mk('div', 'fm');
    const partes = [];
    if (comProjeto) partes.push(`${c.projeto} (${c.pais_nome})`);
    if (c.unidade_txt) partes.push(`Unidade: ${c.unidade_txt}`);
    m.append(mk('span', null, partes.join(' · ') + (partes.length ? ' · ' : '')), link(c.fonte_url, c.fonte_nome || 'fonte'));
    d.append(m);
    return d;
  }

  // ---------- telas ----------
  function render() {
    if (!dados) return;
    try { desenhar(); } catch (e) { $('#lede').textContent = 'Erro ao mostrar os dados. Toque em Atualizar (↻) para baixar de novo.'; }
  }
  function desenhar() {
    const R = calcular();
    renderChips();
    $('#n-filtros').hidden = !nFiltros(); $('#n-filtros').textContent = nFiltros();
    const conf_ = R.contratos.filter((c) => c.confirmacao === 'Confirmado').length;
    const nconf_ = R.contratos.filter((c) => c.confirmacao === 'Não confirmado').length;
    const perd_ = R.contratos.length - conf_ - nconf_;

    const kp = $('#kpis'); kp.replaceChildren();
    const kpi = (l, v, n) => { const d = mk('div', 'kpi'); d.append(mk('p', 'l', l), mk('p', 'v', v), mk('p', 'n', n)); kp.append(d); };
    kpi('Projetos', fmt.format(R.filtrados.length), ((n) => `${n} ${n === 1 ? 'país' : 'países'}`)(new Set(R.filtrados.map((r) => r.pais_nome)).size));
    kpi('Valor anunciado', R.comValor ? dinheiro(R.total, R.moeda) : '—', R.reais ? 'em reais' : 'em dólares');
    kpi('Fornecimentos', fmt.format(R.contratos.length), `${conf_} confirmados · ${nconf_} não${perd_ ? ` · ${perd_} perdidos` : ''}`);
    kpi('Empregos', R.empregos ? fmt.format(R.empregos) : '—', 'quando informados');
    const frase = [R.porSetor[0] && R.porSetor[0].valor ? `${R.porSetor[0].k} lidera em valor` : '', R.topProj[0] ? `o maior projeto é ${R.topProj[0].rot}` : ''].filter(Boolean).join('; ');
    $('#lede').textContent = !R.filtrados.length ? 'Nenhum projeto com esses filtros.'
      : frase ? `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.` : `${R.filtrados.length} ${R.filtrados.length === 1 ? 'projeto' : 'projetos'}, sem valor informado.`;
    $('#moeda-txt').textContent = R.reais ? 'em reais' : 'em dólares';

    barras($('#g-top-proj'), R.topProj, { segs: [{ c: 'valor', cor: 'var(--barra)' }], rot: (r) => r.rot, val: (r) => dinheiro(r.valor, R.moeda), clique: (r) => buscar(String(r.r.nome_planta || r.r.titulo || r.r.empresa)) });
    barras($('#g-top-emp'), R.topEmp, { segs: [{ c: 'valor', cor: 'var(--barra)' }], sub: (r) => `${r.n}`, val: (r) => dinheiro(r.valor, R.moeda), clique: (r) => buscar(r.k) });
    barras($('#g-setor'), R.porSetor, { segs: [{ c: 'valor', cor: 'var(--barra)' }], sub: (r) => `${r.n}`, val: (r) => dinheiro(r.valor, R.moeda), ativo: (r) => F.setor.includes(r.k), clique: (r) => alterna('setor', r.k) });
    $('#t-local').textContent = R.umPais ? `Projetos por estado · ${F.pais[0]}` : 'Projetos por país';
    barras($('#g-local'), R.porLocal, { segs: [{ c: 'n', cor: 'var(--barra)' }], rot: (r) => (R.umPais ? estadoRot(r.k) : r.k), val: (r) => fmt.format(r.n),
      ativo: (r) => (R.umPais ? F.estado : F.pais).includes(r.k), clique: (r) => { if (r.k !== 'Não informado') alterna(R.umPais ? 'estado' : 'pais', r.k); } });

    renderLista(R);
    barras($('#g-venc'), R.venc, { segs: [{ c: 'conf', cor: 'var(--conf)' }, { c: 'nconf', cor: 'var(--nconf)' }], val: (r) => `${r.t}`, clique: (r) => buscar(r.k) });
    barras($('#g-forn-setor'), R.fset, { segs: [{ c: 'conf', cor: 'var(--conf)' }, { c: 'nconf', cor: 'var(--nconf)' }, { c: 'lost', cor: 'var(--lost)' }], val: (r) => `${r.t}`, ativo: (r) => F.setor.includes(r.k), clique: (r) => alterna('setor', r.k) });
    renderGrupos(R);
  }

  function renderLista(R) {
    $('#contagem').textContent = `${R.filtrados.length} de ${dados.projetos.filter((p) => !reprovado(p)).length}`;
    const el = $('#lista'); el.replaceChildren();
    if (!R.filtrados.length) { el.append(mk('p', 'vazio', 'Nenhum projeto com esses filtros.')); return; }
    const porProj = Object.create(null); for (const c of R.contratos) (porProj[c.projeto_id] = porProj[c.projeto_id] || []).push(c);
    const ordem = $('#ordem').value;
    const ord = R.filtrados.slice().sort((a, b) => {
      if (ordem === 'valor') return (num(b.valor_usd_mi) ?? -1) - (num(a.valor_usd_mi) ?? -1);
      if (ordem === 'forn') return (porProj[b.id] || []).length - (porProj[a.id] || []).length || String(b.data || '').localeCompare(String(a.data || ''));
      return String(b.data || '').localeCompare(String(a.data || ''));
    });
    for (const r of ord) {
      const c = mk('article', 'proj');
      const meta = mk('div', 'proj-meta');
      if (novos.has(r.id)) meta.append(mk('span', 'tag novo', 'Novo'));
      meta.append(statusVerif(r) === 'verificado' ? mk('span', 'tag verif', 'Verificado ✓') : mk('span', 'tag pend', 'Em verificação'));
      meta.append(mk('span', null, dataBR(r.data)), mk('span', 'tag', r.tipo), mk('span', 'tag', r.status), mk('span', null, r.setor));
      c.append(meta, mk('h3', null, r.nome_planta || r.titulo));
      const onde = [...new Set([r.local, r.estados.length ? r.estados.map((e) => UF[e] || e).join('/') : null, r.pais_nome].filter(Boolean))].join(', ');
      c.append(mk('p', 'sub', [r.empresa, onde].filter(Boolean).join(' · ')));
      const v = mk('p', 'val', dinheiro(r.valor, MOEDA));
      if (r.valor_texto && r.valor === null) v.append(mk('small', null, r.valor_texto));
      else if (r.valor_texto && r.moeda && r.moeda !== MOEDA) v.append(mk('small', null, `original: ${r.valor_texto}`));
      if (num(r.empregos)) v.append(mk('small', null, `${fmt.format(r.empregos)} empregos`));
      c.append(v);
      if (r.nome_planta && r.titulo) c.append(mk('p', 'res', r.titulo));
      if (r.resumo) c.append(mk('p', 'res', r.resumo));
      const extras = [r.inicio_operacao ? `Início de operação: ${r.inicio_operacao}` : null, r.capacidade ? `Capacidade: ${r.capacidade}` : null].filter(Boolean).join(' · ');
      if (extras) c.append(mk('p', 'sub', extras));
      const fo = mk('p', 'fontes'); fo.append(mk('span', null, 'Fontes: '), link(r.fonte_url, r.fonte_nome || 'link'));
      for (const x of r.fontes_extra) if (x && okUrl(x.url)) fo.append(mk('span', null, ' · '), link(x.url, x.nome || 'link'));
      c.append(fo);
      const fs = (porProj[r.id] || []).sort((a, b) => ORDEM_CONF.indexOf(a.confirmacao) - ORDEM_CONF.indexOf(b.confirmacao));
      const det = mk('details', 'sups');
      const nc = fs.filter((x) => x.confirmacao === 'Confirmado').length;
      det.append(mk('summary', null, fs.length ? `Quem fornece o quê · ${fs.length} (${nc} confirmado${nc === 1 ? '' : 's'})` : 'Nenhum fornecedor público ainda'));
      fs.forEach((x) => det.append(cartao(x, false)));
      c.append(det);
      el.append(c);
    }
  }

  function renderGrupos(R) {
    $('#contagem-forn').textContent = `${R.contratos.length}`;
    const el = $('#grupos'); el.replaceChildren();
    if (!R.contratos.length) { el.append(mk('p', 'vazio', 'Nenhum fornecimento para esses filtros.')); return; }
    const chave = { setor: (c) => c.setor, empresa: (c) => String(c.empresa).replace(/\s*\((cons[oó]rcio|l[ií]der).*\)\s*$/i, ''), uf: (c) => (c.unidade_estado ? estadoRot(c.unidade_estado) : 'Estado não informado') }[grp];
    const g = Object.create(null); for (const c of R.contratos) (g[chave(c)] = g[chave(c)] || []).push(c);
    Object.keys(g).sort((a, b) => g[b].length - g[a].length || a.localeCompare(b, 'pt-BR')).forEach((k, i) => {
      const cs = g[k];
      const d = mk('details', 'grp'); d.open = i < 2 && k !== 'Estado não informado';
      const s = mk('summary');
      const qc = cs.filter((x) => x.confirmacao === 'Confirmado').length, qn = cs.filter((x) => x.confirmacao === 'Não confirmado').length, qp = cs.length - qc - qn;
      const mini = mk('div', 'mini');
      [[qc, 'conf'], [qn, 'nconf'], [qp, 'lost']].forEach(([q, c]) => { if (!q) return; const x = mk('i'); x.style.width = `${(q / cs.length) * 100}%`; x.style.background = `var(--${c})`; mini.append(x); });
      s.append(mk('div', 'grp-t', k), mk('div', 'grp-n', `${cs.length} fornecimentos · ${qc} confirmados · ${qn} não confirmados${qp ? ` · ${qp} ${qp === 1 ? 'perdido' : 'perdidos'}` : ''}`), mini);
      d.append(s);
      if (grp === 'empresa') cs.forEach((c) => d.append(cartao(c, true)));
      else {
        const pp = Object.create(null); for (const c of cs) (pp[c.projeto_id] = pp[c.projeto_id] || []).push(c);
        for (const id of Object.keys(pp)) {
          const b = mk('div', 'gproj'); const p0 = pp[id][0];
          b.append(mk('h4', null, p0.projeto), mk('p', null, [p0.local, p0.pais_nome, grp === 'uf' ? p0.setor : null].filter(Boolean).join(' · ')));
          pp[id].sort((a, b2) => ORDEM_CONF.indexOf(a.confirmacao) - ORDEM_CONF.indexOf(b2.confirmacao)).forEach((c) => b.append(cartao(c, false)));
          d.append(b);
        }
      }
      el.append(d);
    });
  }

  // ---------- folha de filtros ----------
  const ROT = { pais: 'País', estado: 'Estado do projeto', setor: 'Segmento', tipo: 'Tipo', status: 'Status', uf_forn: 'Estado do fornecedor', verif: 'Checagem' };
  const nFiltros = () => Object.keys(ROT).reduce((s, k) => s + F[k].length, 0) + (F.periodo ? 1 : 0);
  function opcoes(k) {
    const cont = Object.create(null), grupo = Object.create(null);
    const add = (v, gr) => { if (!v) return; cont[v] = (cont[v] || 0) + 1; if (gr) grupo[v] = gr; };
    const ativos = dados.projetos.filter((p) => !reprovado(p));
    if (k === 'verif') for (const p of ativos) add(rotVerif(p));
    else if (k === 'uf_forn') for (const f of dados.fornecedores) add(f.unidade_estado, f.unidade_pais);
    else if (k === 'estado') { for (const p of ativos) if (!F.pais.length || F.pais.includes(p.pais_nome)) for (const e of lista(p.estados)) add(e, p.pais_nome); }
    else { const c = { pais: 'pais_nome', setor: 'setor', tipo: 'tipo', status: 'status' }[k]; for (const p of ativos) add(p[c]); }
    const vals = Object.keys(cont).sort((a, b) => (grupo[a] || '').localeCompare(grupo[b] || '', 'pt-BR') || a.localeCompare(b, 'pt-BR'));
    return { vals, cont, grupo };
  }
  function renderFolha() {
    const el = $('#grupos-filtro'); el.replaceChildren();
    for (const k of Object.keys(ROT)) {
      const o = opcoes(k);
      const g = mk('div', 'fgrupo');
      const h = mk('h3', null, ROT[k]);
      const lim = mk('button', 'link', 'limpar'); lim.onclick = () => { F[k] = []; if (k === 'pais') ajustarEstados(); salvarFiltros(); renderFolha(); render(); };
      if (F[k].length) h.append(lim);
      g.append(h);
      const ops = mk('div', 'opcoes');
      const multi = new Set(Object.values(o.grupo)).size > 1;
      let atual = null;
      for (const v of o.vals) {
        if (multi && o.grupo[v] !== atual) { atual = o.grupo[v]; ops.append(mk('div', 'subgrupo', atual || 'Outros')); }
        const b = mk('button', 'op', k === 'estado' || k === 'uf_forn' ? estadoRot(v) : v);
        b.append(mk('small', null, fmt.format(o.cont[v])));
        b.setAttribute('aria-pressed', String(F[k].includes(v)));
        b.onclick = () => { alterna(k, v); renderFolha(); };
        ops.append(b);
      }
      if (!o.vals.length) ops.append(mk('p', 'vazio', 'Nenhuma opção.'));
      g.append(ops); el.append(g);
    }
    const g = mk('div', 'fgrupo'); g.append(mk('h3', null, 'Período'));
    const ops = mk('div', 'opcoes');
    [['', '24 meses'], ['30', '30 dias'], ['90', '90 dias'], ['180', '6 meses'], ['365', '12 meses']].forEach(([v, t]) => {
      const b = mk('button', 'op', t); b.setAttribute('aria-pressed', String(F.periodo === v));
      b.onclick = () => { F.periodo = v; salvarFiltros(); renderFolha(); render(); };
      ops.append(b);
    });
    g.append(ops); el.append(g);
  }
  function renderChips() {
    const el = $('#chips'); el.replaceChildren();
    for (const k of Object.keys(ROT)) for (const v of F[k]) {
      const b = mk('button', 'chip', `${k === 'estado' || k === 'uf_forn' ? estadoRot(v) : v} ✕`);
      b.setAttribute('aria-label', `Remover ${ROT[k]} ${v}`);
      b.onclick = () => alterna(k, v);
      el.append(b);
    }
  }

  // ---------- eventos ----------
  let tBusca;
  $('#busca').value = F.busca;
  $('#busca').addEventListener('input', (e) => { clearTimeout(tBusca); tBusca = setTimeout(() => { F.busca = e.target.value.trim(); salvarFiltros(); render(); }, 250); });
  try { const o = localStorage.getItem('pp-ordem'); if (o && [...$('#ordem').options].some((x) => x.value === o)) $('#ordem').value = o; } catch { /* sem armazenamento */ }
  $('#ordem').addEventListener('change', () => { try { localStorage.setItem('pp-ordem', $('#ordem').value); } catch { /* ok */ } if (dados) render(); });
  const marcarMoeda = () => document.querySelectorAll('#moeda button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.moeda === MOEDA)));
  document.querySelectorAll('#moeda button').forEach((b) => b.addEventListener('click', () => {
    MOEDA = b.dataset.moeda === 'BRL' ? 'BRL' : 'USD'; ls.set(K.moeda, MOEDA); marcarMoeda(); if (dados) render();
  }));
  marcarMoeda();
  $('#btn-atualizar').addEventListener('click', () => baixar(true));
  $('#btn-filtros').addEventListener('click', () => { if (!dados) return; renderFolha(); $('#folha').hidden = false; });
  document.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', () => { $('#folha').hidden = true; }));
  $('#btn-limpar').addEventListener('click', () => { F = { ...F0 }; $('#busca').value = ''; salvarFiltros(); renderFolha(); render(); });
  document.querySelectorAll('.abas button').forEach((b) => b.addEventListener('click', () => {
    aba = b.dataset.aba;
    document.querySelectorAll('.abas button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $('#aba-projetos').hidden = aba !== 'projetos'; $('#aba-fornecedores').hidden = aba !== 'fornecedores';
    window.scrollTo({ top: 0 });
  }));
  document.querySelectorAll('.segmentado button').forEach((b) => b.addEventListener('click', () => {
    grp = b.dataset.grp;
    document.querySelectorAll('.segmentado button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (dados) renderGrupos(calcular());
  }));
  // Ao voltar para o app, confere se há dados novos; ao ver os projetos, marca-os como vistos.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') baixar(false);
    else if (dados && Date.now() - abertoEm > 60000) { ls.set(K.vistos, dados.projetos.map((p) => p.id)); }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const abertoEm = Date.now();
  iniciar();
})();
