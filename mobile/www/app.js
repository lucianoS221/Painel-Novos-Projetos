/* Projetos Industriais — app de celular (Android via Capacitor e iPhone como web app).
   Os dados vêm de data/app.json no GitHub, gerado todo dia pela pesquisa automática.
   O app baixa o arquivo ao abrir (no máximo a cada 6 h) ou quando se toca em "Atualizar". */
(() => {
  'use strict';
  const REMOTO = 'https://raw.githubusercontent.com/lucianos221/painel-novos-projetos/HEAD/data/app.json';
  const EMBUTIDO = 'dados.json';
  const MESMO_SITE = 'data/app.json';
  const INTERVALO_MS = 6 * 60 * 60 * 1000;
  const K = { dados: 'pp-dados', verif: 'pp-verificado-em', vistos: 'pp-vistos', filtros: 'pp-filtros', moeda: 'pp-moeda',
    favs: 'pp-salvos', notas: 'pp-notas', interesses: 'pp-interesses', snap: 'pp-salvos-snap', contatos: 'pp-contatos',
    vistosNot: 'pp-vistos-noticias', tipoNot: 'pp-tipo-noticia' };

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
  const clsStatus = (s) => ({ 'Anunciado': 'st-anun', 'Em construção': 'st-obra', 'Em operação': 'st-oper', 'Contratado': 'st-contr' })[s] || '';
  const cancelado = (r) => /cancelad/i.test(String(r && r.status || ''));
  const hojeMenos = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); return d.toISOString().slice(0, 10); };
  // Centro aproximado de cada país, para projetos ainda sem coordenada.
  const CENTRO = { 'Brasil': [-15.8, -47.9], 'México': [19.43, -99.13], 'Argentina': [-34.6, -58.4], 'Chile': [-33.45, -70.65], 'Colômbia': [4.7, -74.07], 'Peru': [-12.05, -77.04],
    'Uruguai': [-34.9, -56.16], 'Paraguai': [-25.3, -57.6], 'Equador': [-0.18, -78.47], 'Bolívia': [-16.5, -68.15], 'Costa Rica': [9.93, -84.08], 'Panamá': [8.98, -79.52],
    'Rep. Dominicana': [18.48, -69.9], 'Guatemala': [14.63, -90.51], 'El Salvador': [13.69, -89.22], 'Honduras': [14.07, -87.19] };
  const coordDe = (r) => {
    const c = lista(r.coord);
    if (c.length === 2 && isFinite(c[0]) && isFinite(c[1]) && Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180) return { c: [Number(c[0]), Number(c[1])], aprox: r.coord_aprox === true };
    return CENTRO[r.pais_nome] ? { c: CENTRO[r.pais_nome], aprox: true } : null;
  };

  // ---------- estado ----------
  let dados = null;
  let novos = new Set();
  let novasNot = new Set(); // notícias da indústria que a pessoa ainda não viu
  let alterados = new Set(); // projetos salvos que mudaram desde a última visita
  let favs = new Set(lista(ls.get(K.favs, [])).filter((v) => typeof v === 'string'));
  let notas = (() => { const n = ls.get(K.notas, {}); const o = Object.create(null); if (n && typeof n === 'object') for (const k of Object.keys(n)) if (typeof n[k] === 'string') o[k] = n[k]; return o; })();
  let interesses = lista(ls.get(K.interesses, [])).filter((v) => typeof v === 'string');
  // Meus contatos: só neste aparelho, por projeto — [{nome, cargo, telefone, email, obs}].
  const CAMPOS_CT = ['nome', 'cargo', 'telefone', 'email', 'obs'];
  let meusContatos = (() => {
    const n = ls.get(K.contatos, {}); const o = Object.create(null);
    if (n && typeof n === 'object') for (const k of Object.keys(n)) {
      const l = lista(n[k]).filter((x) => x && typeof x === 'object').map((x) => Object.fromEntries(CAMPOS_CT.map((c) => [c, typeof x[c] === 'string' ? x[c].slice(0, 300) : ''])));
      if (l.length) o[k] = l;
    }
    return o;
  })();
  // Contatos públicos coletados pela pesquisa: canais oficiais da empresa e pessoas citadas em notícias/comunicados.
  const contatosDe = (r) => {
    let c = r && r.contatos; if (typeof c === 'string') { try { c = JSON.parse(c); } catch { c = null; } }
    if (!c || typeof c !== 'object') return { canais: [], pessoas: [], em: null };
    return { canais: lista(c.canais).filter((x) => x && typeof x === 'object'), pessoas: lista(c.pessoas).filter((x) => x && typeof x === 'object' && x.nome), em: c.em || null };
  };
  const textoContatos = (r) => {
    const c = contatosDe(r);
    return [...c.pessoas.map((p) => `${p.nome} ${p.cargo || ''} ${p.organizacao || ''}`), ...(meusContatos[r.id] || []).map((m) => CAMPOS_CT.map((k) => m[k]).join(' '))].join(' ');
  };
  const okEmail = (e) => /^[^\s@<>()"']+@[^\s@<>()"']+\.[a-z]{2,}$/i.test(String(e || '').trim());
  const telLimpo = (t) => String(t || '').replace(/[^\d+]/g, '');
  const assinatura = (p) => [p.data, p.status, p.valor_usd_mi, statusVerif(p), (dados ? dados.fornecedores.filter((f) => f.projeto_id === p.id).length : 0)].join('|');
  const salvarSnap = () => { if (!dados) return; const s = {}; for (const p of dados.projetos) if (favs.has(p.id)) s[p.id] = assinatura(p); ls.set(K.snap, s); };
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
  let ultimoR = null; // último cálculo (para exportar o que está na tela)
  let mapaSel = null; // ponto escolhido no mapa
  let mapaVB = null;  // enquadramento atual do mapa [x, y, largura, altura]
  let grp = 'setor';
  let abertoContatos = null; // projeto com a seção Contatos aberta (mantém aberta ao redesenhar)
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
    d.noticias = lista(d.noticias).filter((n) => n && typeof n === 'object' && n.id && n.titulo && !reprovado(n));
    dados = d;
    const vistasNot = ls.get(K.vistosNot, null);
    const idsNot = d.noticias.map((n) => n.id);
    if (vistasNot === null) { ls.set(K.vistosNot, idsNot); novasNot = new Set(); }
    else { const v = new Set(vistasNot); novasNot = new Set(idsNot.filter((i) => !v.has(i))); }
    const vistos = ls.get(K.vistos, null);
    const ids = d.projetos.map((p) => p.id);
    if (vistos === null) { ls.set(K.vistos, ids); novos = new Set(); }
    else { const v = new Set(vistos); novos = new Set(ids.filter((i) => !v.has(i))); }
    const snap = ls.get(K.snap, {}) || {};
    alterados = new Set(d.projetos.filter((p) => favs.has(p.id) && typeof snap[p.id] === 'string' && snap[p.id] !== assinatura(p)).map((p) => p.id));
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
      // 1º os dados publicados junto com o app (funciona com o repositório privado, ex.: Cloudflare);
      // 2º o arquivo direto do GitHub (só funciona com o repositório público).
      let d = null;
      for (const url of [MESMO_SITE, REMOTO]) {
        try {
          const r = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
          if (!r.ok) continue;
          const x = await r.json();
          if (valido(x) && (!d || String(x.gerado_em || '') > String(d.gerado_em || ''))) d = x;
        } catch { /* tenta a próxima fonte */ }
      }
      if (!d) throw new Error('sem dados');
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
  const textoForn = (f) => sem(`${f.empresa} ${f.escopo} ${f.unidade || ''} ${f.unidade_cidade || ''}`);
  // Projetos que passam por um conjunto de filtros (Fx). Usado na lista e, sem um dos filtros, para mostrar
  // na folha de filtros só as opções que ainda têm projetos com os outros filtros escolhidos.
  function filtrarProjetos(Fx) {
    const projetos = dados.projetos.filter((p) => !reprovado(p)).map((p) => ({ ...p, estados: lista(p.estados), fontes_extra: lista(p.fontes_extra) }));
    const porProjeto = Object.create(null);
    for (const f of dados.fornecedores) (porProjeto[f.projeto_id] = porProjeto[f.projeto_id] || []).push(f);
    const termos = sem(Fx.busca).split(/\s+/).filter(Boolean);
    let limite = '';
    { const d = new Date(); d.setDate(d.getDate() - (Number(Fx.periodo) || 730)); limite = d.toISOString().slice(0, 10); } // o app acompanha os últimos 24 meses
    const textoProj = (r) => sem([r.titulo, r.nome_planta, r.empresa, r.local, r.pais_nome, r.estados.join(' '), r.setor, r.resumo, notas[r.id] || '', textoContatos(r)].join(' '));
    const F = Fx; // daqui em diante, F são os filtros recebidos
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
        const proprio = textoProj(r);
        if (termos.every((t) => proprio.includes(t))) return true;
        const alvo = `${proprio} ${fs.map(textoForn).join(' ')}`;
        if (!termos.every((t) => alvo.includes(t))) return false;
      }
      return true;
    });
    return { filtrados, porProjeto, termos };
  }
  function calcular() {
    const base = filtrarProjetos(F);
    const { porProjeto, termos } = base;
    const filtrados = base.filtrados.map((r) => ({ ...r, valor: valorDe(r), n_forn: (porProjeto[r.id] || []).length }));
    const reais = MOEDA === 'BRL';
    const vt = (r) => (cancelado(r) ? null : valorDe(r)); // projeto cancelado não entra nas somas
    const proj = Object.create(null); for (const r of filtrados) proj[r.id] = r;
    // Busca pelo nome de um fornecedor: na aba Fornecedores aparecem só os contratos dele, não os dos outros no mesmo projeto.
    const casaForn = (f) => termos.length && termos.every((t) => textoForn(f).includes(t));
    const temFornCasado = new Set(dados.fornecedores.filter((f) => proj[f.projeto_id] && casaForn(f)).map((f) => f.projeto_id));
    const fornBate = (f) => !termos.length || !temFornCasado.has(f.projeto_id) || casaForn(f);
    const contratos = dados.fornecedores.filter((f) => proj[f.projeto_id] && (!F.uf_forn.length || F.uf_forn.includes(f.unidade_estado)) && fornBate(f)).map((f) => {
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
      if (cfg.clique) b.addEventListener('click', () => { guardarEstado(cfg.rot ? cfg.rot(r) : r.k); cfg.clique(r); });
      el.append(b);
    }
  }
  const ajustarEstados = () => {
    if (!F.pais.length || !F.estado.length || !dados) return;
    const ok = new Set(); for (const p of dados.projetos) if (F.pais.includes(p.pais_nome)) for (const e of lista(p.estados)) ok.add(e);
    F.estado = F.estado.filter((e) => ok.has(e));
  };
  // Clique num gráfico filtra tudo; o botão "Voltar" desfaz o clique e devolve o painel ao estado anterior.
  const pilhaVoltar = [];
  const guardarEstado = (rotulo) => { pilhaVoltar.push({ F: JSON.parse(JSON.stringify(F)), rotulo: String(rotulo || '') }); if (pilhaVoltar.length > 20) pilhaVoltar.shift(); };
  const marcarVoltar = () => {
    const b = $('#btn-voltar'); const ult = pilhaVoltar[pilhaVoltar.length - 1];
    b.hidden = !ult; if (ult) $('#voltar-txt').textContent = ult.rotulo ? `Voltar (sair de “${ult.rotulo.length > 26 ? `${ult.rotulo.slice(0, 25)}…` : ult.rotulo}”)` : 'Voltar';
  };
  const voltar = () => { const ult = pilhaVoltar.pop(); if (!ult) return; F = limparFiltros(ult.F); $('#busca').value = F.busca; salvarFiltros(); render(); };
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

    renderNovidades();
    renderLista(R);
    renderSalvos();
    const chaveFiltro = JSON.stringify([F.pais, F.estado, F.setor, F.tipo, F.status, F.uf_forn, F.verif, F.periodo, F.busca]);
    renderMapa(R, chaveFiltro !== desenhar.ultimoFiltro); desenhar.ultimoFiltro = chaveFiltro;
    ultimoR = R;
    barras($('#g-venc'), R.venc, { segs: [{ c: 'conf', cor: 'var(--conf)' }, { c: 'nconf', cor: 'var(--nconf)' }], val: (r) => `${r.t}`, clique: (r) => buscar(r.k) });
    barras($('#g-forn-setor'), R.fset, { segs: [{ c: 'conf', cor: 'var(--conf)' }, { c: 'nconf', cor: 'var(--nconf)' }, { c: 'lost', cor: 'var(--lost)' }], val: (r) => `${r.t}`, ativo: (r) => F.setor.includes(r.k), clique: (r) => alterna('setor', r.k) });
    renderGrupos(R);
    renderContatos(R);
    renderIndustria();
    marcarVoltar();
    const av = $('#aviso-filtro-forn'); const nf = nFiltros() + (F.busca ? 1 : 0);
    av.hidden = !nf;
    if (nf) {
      av.replaceChildren(mk('span', null, `Mesmos filtros da aba Projetos: fornecedores de ${fmt.format(R.filtrados.length)} ${R.filtrados.length === 1 ? 'projeto' : 'projetos'}${F.busca ? ` · busca "${F.busca}"` : ''}.`));
      const lp = mk('button', 'link', 'Limpar filtros'); lp.onclick = () => { $('#btn-limpar').click(); }; av.append(lp);
    }
  }

  // Contratos (fornecedores) prontos para exibir, sem depender dos filtros — usados em Salvos e no Mapa.
  function contratosDe(p) {
    return dados.fornecedores.filter((f) => f.projeto_id === p.id).map((f) => {
      const v = valorDe(f);
      const loc = [f.unidade_cidade, f.unidade_estado ? (UF[f.unidade_estado] || f.unidade_estado) : null, f.unidade_pais !== p.pais_nome ? f.unidade_pais : null].filter(Boolean).join(', ');
      return { ...f, confirmacao: conf(f.status), projeto: p.nome_planta || p.titulo, setor: p.setor, pais_nome: p.pais_nome, local: p.local,
        unidade_txt: [f.unidade, loc].filter(Boolean).join(' · '), valor_txt: v === null ? (f.valor_texto || '') : dinheiro(v, MOEDA),
        original: v !== null && f.moeda && f.moeda !== MOEDA && f.valor_texto ? f.valor_texto : '' };
    });
  }
  const prep = (p) => ({ ...p, estados: lista(p.estados), fontes_extra: lista(p.fontes_extra), valor: valorDe(p) });

  // Linha do tempo: eventos registrados na checagem/atualizações + contratos dos fornecedores + notícia mais recente.
  function linhaDoTempo(r, fs) {
    const ev = [];
    for (const h of lista(r.historico)) if (h && h.data && h.evento) ev.push({ d: String(h.data).slice(0, 10), t: String(h.evento) });
    for (const f of fs) if (f.data) ev.push({ d: String(f.data).slice(0, 10), t: `${f.empresa} — ${f.status || 'fornecedor'}${f.escopo ? `: ${f.escopo}` : ''}` });
    if (r.data) ev.push({ d: String(r.data).slice(0, 10), t: `Notícia mais recente · ${r.status || ''}`.trim() });
    const vistos = new Set();
    return ev.filter((e) => { const k = e.d + e.t; if (vistos.has(k)) return false; vistos.add(k); return true; })
      .sort((a, b) => b.d.localeCompare(a.d)).slice(0, 15);
  }

  function botaoSalvar(r) {
    const b = mk('button', 'estrela', favs.has(r.id) ? '★' : '☆');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(favs.has(r.id)));
    b.setAttribute('aria-label', favs.has(r.id) ? 'Remover dos salvos' : 'Salvar projeto');
    b.addEventListener('click', () => {
      if (favs.has(r.id)) favs.delete(r.id); else favs.add(r.id);
      ls.set(K.favs, [...favs]);
      const snap = ls.get(K.snap, {}) || {}; if (favs.has(r.id)) snap[r.id] = assinatura(r); else delete snap[r.id]; ls.set(K.snap, snap);
      aviso(favs.has(r.id) ? 'Projeto salvo. Veja na aba Salvos.' : 'Removido dos salvos.');
      render();
    });
    return b;
  }

  function cartaoProjeto(r, fsIn) {
    const fs = (fsIn || []).slice().sort((a, b) => ORDEM_CONF.indexOf(a.confirmacao) - ORDEM_CONF.indexOf(b.confirmacao));
    const c = mk('article', 'proj');
    const meta = mk('div', 'proj-meta');
    if (novos.has(r.id)) meta.append(mk('span', 'tag novo', 'Novo'));
    if (alterados.has(r.id)) meta.append(mk('span', 'tag novo', 'Atualizado'));
    meta.append(statusVerif(r) === 'verificado' ? mk('span', 'tag verif', 'Verificado ✓') : mk('span', 'tag pend', 'Em verificação'));
    meta.append(mk('span', null, dataBR(r.data)), mk('span', 'tag', r.tipo), mk('span', cancelado(r) ? 'tag cancel' : `tag ${clsStatus(r.status)}`, r.status), mk('span', null, r.setor));
    const topo = mk('div', 'proj-topo'); topo.append(meta, botaoSalvar(r));
    c.append(topo, mk('h3', null, r.nome_planta || r.titulo));
    const onde = [...new Set([r.local, r.estados.length ? r.estados.map((e) => UF[e] || e).join('/') : null, r.pais_nome].filter(Boolean))].join(', ');
    c.append(mk('p', 'sub', [r.empresa, onde].filter(Boolean).join(' · ')));
    const v = mk('p', cancelado(r) ? 'val riscado' : 'val', dinheiro(r.valor, MOEDA));
    if (r.valor_texto && r.valor === null) v.append(mk('small', null, r.valor_texto));
    else if (r.valor_texto && r.moeda && r.moeda !== MOEDA) v.append(mk('small', null, `original: ${r.valor_texto}`));
    if (cancelado(r)) v.append(mk('small', null, 'cancelado — fora das somas'));
    if (num(r.empregos)) v.append(mk('small', null, `${fmt.format(r.empregos)} empregos`));
    c.append(v);
    if (r.nome_planta && r.titulo) c.append(mk('p', 'res', r.titulo));
    if (r.resumo) c.append(mk('p', 'res', r.resumo));
    const extras = [r.inicio_operacao ? `Início de operação: ${r.inicio_operacao}` : null, r.capacidade ? `Capacidade: ${r.capacidade}` : null].filter(Boolean).join(' · ');
    if (extras) c.append(mk('p', 'sub', extras));
    const fo = mk('p', 'fontes'); fo.append(mk('span', null, 'Fontes: '), link(r.fonte_url, r.fonte_nome || 'link'));
    for (const x of r.fontes_extra) if (x && okUrl(x.url)) fo.append(mk('span', null, ' · '), link(x.url, x.nome || 'link'));
    c.append(fo);
    const det = mk('details', 'sups');
    const nc = fs.filter((x) => x.confirmacao === 'Confirmado').length;
    det.append(mk('summary', null, fs.length ? `Quem fornece o quê · ${fs.length} (${nc} confirmado${nc === 1 ? '' : 's'})` : 'Nenhum fornecedor público ainda'));
    fs.forEach((x) => det.append(cartao(x, false)));
    c.append(det);
    const ev = linhaDoTempo(r, fs);
    if (ev.length > 1) {
      const lt = mk('details', 'sups');
      lt.append(mk('summary', null, `Linha do tempo · ${ev.length}`));
      const ol = mk('ol', 'tempo');
      for (const e of ev) { const li = mk('li'); li.append(mk('time', null, dataBR(e.d)), mk('span', null, e.t)); ol.append(li); }
      lt.append(ol); c.append(lt);
    }
    c.append(secaoContatos(r));
    const dn = mk('details', 'sups notas');
    dn.append(mk('summary', null, notas[r.id] ? 'Minhas notas ✎' : 'Minhas notas'));
    const ta = mk('textarea'); ta.value = notas[r.id] || ''; ta.rows = 3; ta.maxLength = 4000;
    ta.placeholder = 'Ex.: contato do comprador, próxima ação… (fica só neste aparelho)';
    ta.setAttribute('aria-label', `Notas sobre ${r.nome_planta || r.titulo}`);
    let t;
    ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => {
      const txt = ta.value.trim(); if (txt) notas[r.id] = ta.value; else delete notas[r.id];
      ls.set(K.notas, notas); dn.querySelector('summary').textContent = txt ? 'Minhas notas ✎' : 'Minhas notas';
    }, 400); });
    dn.open = !!notas[r.id] && aba === 'salvos';
    dn.append(ta); c.append(dn);
    return c;
  }

  // ---------- aba Contatos: todas as plantas filtradas, com os contatos de cada uma ----------
  let ctSo = 'com';
  function renderContatos(R) {
    const el = $('#lista-contatos'); el.replaceChildren();
    const nDe = (r) => { const c = contatosDe(r); return { canais: c.canais.length, pessoas: c.pessoas.length, meus: (meusContatos[r.id] || []).length }; };
    const todos = R.filtrados.map((r) => ({ r, n: nDe(r) }));
    const com = todos.filter((x) => x.n.canais + x.n.pessoas + x.n.meus);
    const lista = (ctSo === 'com' ? com : todos).sort((a, b) => String(b.r.data || '').localeCompare(String(a.r.data || '')));
    $('#contagem-contatos').textContent = `${com.length} de ${todos.length} com contatos`;
    document.querySelectorAll('#ct-mostrar button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ct === ctSo)));
    if (!lista.length) { el.append(mk('p', 'vazio', 'Nenhuma planta com contatos para esses filtros.')); return; }
    for (const { r, n } of lista) {
      const c = mk('article', 'card ct-planta');
      c.append(mk('h3', null, r.nome_planta || r.titulo));
      c.append(mk('p', 'sub', [r.empresa, r.local, r.pais_nome, r.setor].filter(Boolean).join(' · ')));
      const partes = [n.canais ? `${n.canais} ${n.canais === 1 ? 'canal oficial' : 'canais oficiais'}` : '', n.pessoas ? `${n.pessoas} ${n.pessoas === 1 ? 'pessoa' : 'pessoas'}` : '', n.meus ? `${n.meus} ${n.meus === 1 ? 'meu' : 'meus'}` : ''].filter(Boolean);
      const sec = secaoContatos(r);
      sec.querySelector('summary').textContent = partes.length ? `Ver contatos · ${partes.join(' · ')}` : 'Sem contatos ainda — adicionar o meu';
      c.append(sec); el.append(c);
    }
  }
  document.querySelectorAll('#ct-mostrar button').forEach((b) => b.addEventListener('click', () => { ctSo = b.dataset.ct; if (ultimoR) renderContatos(ultimoR); }));

  // ---------- contatos ----------
  const ES = new Set(['México', 'Argentina', 'Chile', 'Colômbia', 'Peru', 'Uruguai', 'Paraguai', 'Equador', 'Bolívia', 'Costa Rica', 'Panamá', 'Rep. Dominicana', 'Guatemala', 'El Salvador', 'Honduras']);
  function buscasLinkedIn(r) {
    const emp = String(r.empresa || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    const cidade = String(r.local || '').split(',')[0].replace(/\([^)]*\)/g, '').trim();
    const es = ES.has(r.pais_nome);
    const areas = es ? [['Engenharia', 'ingeniería'], ['Compras', 'compras abastecimiento'], ['Gerência do projeto', 'gerente de proyecto']]
      : [['Engenharia', 'engenharia'], ['Suprimentos', 'suprimentos compras'], ['Gerência do projeto', 'gerente de projeto']];
    return areas.map(([rot, termo]) => [rot, `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([emp, termo, cidade].filter(Boolean).join(' '))}`]);
  }
  function linhaCanal(x) {
    const li = mk('li', 'ct-item');
    li.append(mk('strong', null, x.tipo || 'Canal'));
    if (x.descricao) li.append(mk('span', null, ` — ${x.descricao}`));
    const acoes = mk('div', 'ct-acoes');
    if (okUrl(x.url)) acoes.append(link(x.url, 'Abrir site'));
    if (okEmail(x.email)) { const a = mk('a', null, String(x.email).trim()); a.href = `mailto:${String(x.email).trim()}`; acoes.append(a); }
    if (telLimpo(x.telefone).length >= 8) { const a = mk('a', null, String(x.telefone)); a.href = `tel:${telLimpo(x.telefone)}`; acoes.append(a); }
    if (acoes.childNodes.length) li.append(acoes);
    if (okUrl(x.fonte_url) && x.fonte_url !== x.url) { const s = mk('small', 'ct-fonte'); s.append(link(x.fonte_url, 'fonte')); li.append(s); }
    return li;
  }
  function linhaPessoa(p) {
    const li = mk('li', 'ct-item');
    li.append(mk('strong', null, p.nome));
    const papel = [p.cargo, p.organizacao].filter(Boolean).join(' · ');
    if (papel) li.append(mk('span', null, ` — ${papel}`));
    const s = mk('small', 'ct-fonte');
    s.append(mk('span', null, 'citado em '), link(p.fonte_url, p.fonte_nome || 'fonte'));
    if (p.data) s.append(mk('span', null, ` (${dataBR(p.data)})`));
    li.append(s);
    return li;
  }
  function secaoContatos(r) {
    const ct = contatosDe(r); const meus = meusContatos[r.id] || [];
    const det = mk('details', 'sups contatos');
    const n = ct.canais.length + ct.pessoas.length + meus.length;
    const sum = mk('summary', null, n ? `Contatos · ${n}` : 'Contatos');
    det.append(sum);
    const corpo = mk('div', 'ct-corpo');
    const grupo = (titulo, itens, fn, vazio) => {
      const g = mk('div', 'ct-grupo'); g.append(mk('h4', null, titulo));
      if (itens.length) { const ul = mk('ul', 'ct-lista'); itens.forEach((x) => ul.append(fn(x))); g.append(ul); }
      else g.append(mk('p', 'mudo', vazio));
      return g;
    };
    const pesquisado = !!ct.em;
    corpo.append(grupo('Canais oficiais', ct.canais, linhaCanal, pesquisado ? 'Nenhum canal oficial encontrado.' : 'Ainda não pesquisado — a pesquisa diária preenche aos poucos.'));
    corpo.append(grupo('Pessoas citadas publicamente', ct.pessoas, linhaPessoa, pesquisado ? 'Ninguém citado nas fontes encontradas.' : 'Ainda não pesquisado.'));
    const li = mk('div', 'ct-grupo'); li.append(mk('h4', null, 'Procurar no LinkedIn'));
    const bt = mk('div', 'ct-linkedin');
    for (const [rot, url] of buscasLinkedIn(r)) { const a = link(url, rot); a.className = 'pilula-link'; bt.append(a); }
    li.append(bt, mk('p', 'mudo', 'Abre a busca de pessoas já filtrada pela empresa e cidade (precisa estar logado no LinkedIn).'));
    corpo.append(li);
    // Meus contatos (só neste aparelho)
    const mg = mk('div', 'ct-grupo'); mg.append(mk('h4', null, 'Meus contatos'));
    const ul = mk('ul', 'ct-lista');
    meus.forEach((m, i) => {
      const item = mk('li', 'ct-item ct-meu');
      const txt = mk('div');
      txt.append(mk('strong', null, m.nome || '(sem nome)'));
      if (m.cargo) txt.append(mk('span', null, ` — ${m.cargo}`));
      const acoes = mk('div', 'ct-acoes');
      if (okEmail(m.email)) { const a = mk('a', null, m.email.trim()); a.href = `mailto:${m.email.trim()}`; acoes.append(a); }
      if (telLimpo(m.telefone).length >= 8) { const a = mk('a', null, m.telefone); a.href = `tel:${telLimpo(m.telefone)}`; acoes.append(a); }
      if (acoes.childNodes.length) txt.append(acoes);
      if (m.obs) txt.append(mk('small', 'ct-fonte', m.obs));
      const del = mk('button', 'ct-del', 'Remover'); del.type = 'button'; del.setAttribute('aria-label', `Remover ${m.nome || 'contato'}`);
      del.addEventListener('click', () => {
        if (!confirm(`Remover ${m.nome || 'este contato'}?`)) return;
        const l = (meusContatos[r.id] || []).slice(); l.splice(i, 1);
        if (l.length) meusContatos[r.id] = l; else delete meusContatos[r.id];
        ls.set(K.contatos, meusContatos); abertoContatos = r.id; render();
      });
      item.append(txt, del); ul.append(item);
    });
    if (meus.length) mg.append(ul);
    const form = mk('form', 'ct-form');
    const rot = { nome: 'Nome', cargo: 'Cargo / área', telefone: 'Telefone', email: 'E-mail', obs: 'Observação' };
    const tipos = { telefone: 'tel', email: 'email' };
    for (const k of CAMPOS_CT) {
      const lab = mk('label'); lab.append(mk('span', null, rot[k]));
      const inp = mk('input'); inp.name = k; inp.type = tipos[k] || 'text'; inp.maxLength = 300; inp.autocomplete = 'off';
      if (k === 'nome') inp.required = true;
      lab.append(inp); form.append(lab);
    }
    const add = mk('button', 'btn-ct', 'Adicionar contato'); add.type = 'submit'; form.append(add);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const novo = Object.fromEntries(CAMPOS_CT.map((k) => [k, String(form.elements[k].value || '').trim().slice(0, 300)]));
      if (!novo.nome) return;
      meusContatos[r.id] = [...(meusContatos[r.id] || []), novo];
      ls.set(K.contatos, meusContatos); abertoContatos = r.id; aviso('Contato salvo neste aparelho.'); render();
    });
    const novo = mk('details', 'ct-novo'); novo.append(mk('summary', null, '+ Adicionar contato'), form);
    if (!meus.length) mg.append(mk('p', 'mudo', 'Nenhum contato seu ainda.'));
    mg.append(novo, mk('p', 'mudo', 'Fica só neste aparelho, como as notas. Entra na planilha exportada.'));
    corpo.append(mg);
    if (ct.em) corpo.append(mk('p', 'mudo', `Contatos públicos pesquisados em ${dataBR(ct.em)}. Confira a fonte antes de usar.`));
    det.append(corpo);
    det.open = abertoContatos === r.id;
    det.addEventListener('toggle', () => { if (det.open) abertoContatos = r.id; else if (abertoContatos === r.id) abertoContatos = null; });
    return det;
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
    for (const r of ord) el.append(cartaoProjeto(r, porProj[r.id] || []));
  }

  // ---------- novidades e resumo da semana ----------
  function renderNovidades() {
    const el = $('#novidades'); el.replaceChildren();
    const ativos = dados.projetos.filter((p) => !reprovado(p));
    const porId = Object.create(null); for (const p of ativos) porId[p.id] = p;
    const interessa = (p) => !interesses.length || interesses.includes(p.setor);
    const nov = ativos.filter((p) => novos.has(p.id));
    const novInt = nov.filter(interessa);
    const alt = [...alterados].map((i) => porId[i]).filter(Boolean);
    const limite = hojeMenos(7);
    const semana = ativos.filter((p) => String(p.data || '') >= limite && interessa(p));
    const notNovas = dados.noticias.filter((n) => novasNot.has(n.id) && interessa(n));
    if (!nov.length && !alt.length && !semana.length && !notNovas.length) { el.hidden = true; return; }
    el.hidden = false;
    if (notNovas.length) {
      el.append(mk('h2', null, `${notNovas.length} ${notNovas.length === 1 ? 'notícia nova' : 'notícias novas'} da indústria`));
      notNovas.slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))).slice(0, 3).forEach((n) => {
        const b = mk('button', 'nov-item'); b.type = 'button';
        b.append(mk('span', 'nov-t', n.titulo), mk('span', 'nov-s', [n.tipo, n.setor, dataBR(n.data)].filter(Boolean).join(' · ')));
        b.addEventListener('click', () => irPara('industria'));
        el.append(b);
      });
    }
    const item = (p, extra) => {
      const b = mk('button', 'nov-item'); b.type = 'button';
      b.append(mk('span', 'nov-t', p.nome_planta || p.titulo), mk('span', 'nov-s', [p.empresa, p.pais_nome, extra].filter(Boolean).join(' · ')));
      b.addEventListener('click', () => buscar(String(p.nome_planta || p.titulo || p.empresa)));
      return b;
    };
    if (nov.length) {
      el.append(mk('h2', null, `${nov.length} ${nov.length === 1 ? 'projeto novo' : 'projetos novos'} desde sua última visita`));
      if (interesses.length) el.append(mk('p', 'mudo', `${novInt.length} nos seus setores de interesse`));
      (interesses.length ? novInt : nov).slice(0, 5).forEach((p) => el.append(item(p, p.setor)));
    }
    if (alt.length) {
      el.append(mk('h2', null, `${alt.length} ${alt.length === 1 ? 'salvo mudou' : 'salvos mudaram'}`));
      alt.slice(0, 5).forEach((p) => el.append(item(p, `agora: ${p.status}`)));
    }
    if (semana.length) {
      const soma = semana.reduce((s, p) => s + (cancelado(p) ? 0 : (valorDe(p) || 0)), 0);
      el.append(mk('h2', null, `Resumo dos últimos 7 dias${interesses.length ? ' (seus setores)' : ''}`));
      const set = Object.create(null); for (const p of semana) set[p.setor] = (set[p.setor] || 0) + 1;
      const top = Object.entries(set).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} (${n})`).join(', ');
      el.append(mk('p', 'res', `${semana.length} ${semana.length === 1 ? 'projeto com notícia' : 'projetos com notícias'}${soma ? `, somando ${dinheiro(soma, MOEDA)}` : ''}. Mais ativos: ${top}.`));
      semana.slice().sort((a, b) => (valorDe(b) || 0) - (valorDe(a) || 0)).slice(0, 3).forEach((p) => el.append(item(p, valorDe(p) ? dinheiro(valorDe(p), MOEDA) : null)));
    }
  }

  // ---------- aba Indústria: notícias diárias dos segmentos (fechamentos, paralisações, retomadas, M&A…) ----------
  let tipoNot = ls.get(K.tipoNot, '');
  const NEG = /fecha|desativ|encerr|paralis|demiss|greve|acidente|recupera|fal[eê]ncia|suspens/i;
  const POS = /retomad|reativ|amplia|contrata|investiment|reabert|licen[cç]a concedida|aprova/i;
  const clsImpacto = (n) => (n.impacto === 'negativo' || (!n.impacto && NEG.test(n.tipo || '')) ? 'imp-neg' : n.impacto === 'positivo' || (!n.impacto && POS.test(n.tipo || '')) ? 'imp-pos' : '');
  function noticiasFiltradas() {
    const termos = sem(F.busca).split(/\s+/).filter(Boolean);
    const lim = hojeMenos(Math.min(Number(F.periodo) || 183, 183)); // notícias: histórico de 6 meses
    return dados.noticias.filter((n) => {
      const est = lista(n.estados);
      if (F.pais.length && !F.pais.includes(n.pais_nome)) return false;
      if (F.estado.length && !est.some((e) => F.estado.includes(e))) return false;
      if (F.setor.length && !F.setor.includes(n.setor)) return false;
      if (String(n.data || '') < lim) return false;
      if (termos.length) { const t = sem([n.titulo, n.resumo, n.empresa, n.local, n.pais_nome, est.join(' '), n.setor, n.tipo].join(' ')); if (!termos.every((x) => t.includes(x))) return false; }
      return true;
    });
  }
  function renderIndustria() {
    const base = noticiasFiltradas();
    const nNovas = dados.noticias.filter((n) => novasNot.has(n.id)).length;
    const bn = $('#n-not'); bn.hidden = !nNovas; bn.textContent = nNovas;
    const cont = Object.create(null); for (const n of base) cont[n.tipo || 'Outros'] = (cont[n.tipo || 'Outros'] || 0) + 1;
    if (tipoNot && !cont[tipoNot]) tipoNot = '';
    const tp = $('#tipos-not'); tp.replaceChildren();
    const botao = (v, rot, n) => {
      const b = mk('button', 'op', rot); b.type = 'button'; b.append(mk('small', null, fmt.format(n)));
      b.setAttribute('aria-pressed', String(tipoNot === v));
      b.onclick = () => { tipoNot = v; ls.set(K.tipoNot, v); renderIndustria(); };
      tp.append(b);
    };
    if (base.length) { botao('', 'Todas', base.length); Object.keys(cont).sort((a, b) => cont[b] - cont[a] || a.localeCompare(b, 'pt-BR')).forEach((k) => botao(k, k, cont[k])); }
    const ns = base.filter((n) => !tipoNot || (n.tipo || 'Outros') === tipoNot).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')) || String(b.id).localeCompare(String(a.id)));
    $('#contagem-not').textContent = `${ns.length} de ${dados.noticias.length}`;
    const el = $('#lista-not'); el.replaceChildren();
    if (!dados.noticias.length) { el.append(mk('p', 'vazio', 'Ainda não há notícias. A pesquisa diária traz as novidades toda manhã.')); return; }
    if (!ns.length) { el.append(mk('p', 'vazio', 'Nenhuma notícia com esses filtros.')); return; }
    const porId = Object.create(null); for (const p of dados.projetos) porId[p.id] = p;
    for (const n of ns.slice(0, 80)) {
      const c = mk('article', `proj noticia ${clsImpacto(n)}`);
      const meta = mk('div', 'proj-meta');
      if (novasNot.has(n.id)) meta.append(mk('span', 'tag novo', 'Novo'));
      meta.append(mk('span', null, dataBR(n.data)), mk('span', `tag ${clsImpacto(n)}`, n.tipo || 'Outros'), mk('span', null, n.setor));
      if (statusVerif(n) === 'verificado') meta.append(mk('span', 'tag verif', 'Verificado ✓'));
      else if (statusVerif(n) === 'nao_confirmado') meta.append(mk('span', 'tag nconf-tag', 'Não confirmado'));
      c.append(meta, mk('h3', null, n.titulo));
      const ufs = lista(n.estados).map((e) => UF[e] || e).join('/');
      const onde = [n.local, ufs && !new RegExp(`\\b${ufs.replace(/[^\w/]/g, '')}$`).test(String(n.local || '')) ? ufs : null, n.pais_nome].filter(Boolean).join(', ');
      c.append(mk('p', 'sub', [n.empresa, onde].filter(Boolean).join(' · ')));
      if (n.resumo) c.append(mk('p', 'res', n.resumo));
      if (n.empregos_afetados) c.append(mk('p', 'sub', `${fmt.format(n.empregos_afetados)} empregos afetados (informado)`));
      const fo = mk('p', 'fontes'); fo.append(mk('span', null, 'Fontes: '), link(n.fonte_url, n.fonte_nome || 'link'));
      for (const x of lista(n.fontes_extra)) if (x && okUrl(x.url)) fo.append(mk('span', null, ' · '), link(x.url, x.nome || 'link'));
      c.append(fo);
      const pr = n.projeto_id && porId[n.projeto_id];
      if (pr && !reprovado(pr)) {
        const b = mk('button', 'link ver-proj', `Ver projeto: ${pr.nome_planta || pr.titulo}`); b.type = 'button';
        b.onclick = () => { irPara('projetos'); buscar(String(pr.nome_planta || pr.titulo || pr.empresa)); };
        c.append(b);
      }
      el.append(c);
    }
    if (ns.length > 80) el.append(mk('p', 'mudo', `Mostrando as 80 mais recentes de ${ns.length}. Use os filtros ou a busca para ver as outras.`));
  }
  const marcarNoticiasVistas = () => { if (!dados) return; ls.set(K.vistosNot, dados.noticias.map((n) => n.id)); };

  // ---------- salvos ----------
  function renderSalvos() {
    const el = $('#salvos'); el.replaceChildren();
    const ps = dados.projetos.filter((p) => favs.has(p.id) && !reprovado(p)).map(prep)
      .sort((a, b) => (alterados.has(b.id) - alterados.has(a.id)) || String(b.data || '').localeCompare(String(a.data || '')));
    $('#contagem-salvos').textContent = ps.length ? `${ps.length}` : '';
    const n = $('#n-salvos'); n.hidden = !alterados.size; n.textContent = alterados.size;
    if (!ps.length) el.append(mk('p', 'vazio', 'Nenhum projeto salvo ainda. Toque na estrela ☆ de um projeto para acompanhá-lo aqui.'));
    for (const p of ps) el.append(cartaoProjeto(p, contratosDe(p)));
    const it = $('#interesses'); it.replaceChildren();
    const setores = [...new Set(dados.projetos.map((p) => p.setor).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    for (const s of setores) {
      const b = mk('button', 'op', s); b.type = 'button'; b.setAttribute('aria-pressed', String(interesses.includes(s)));
      b.addEventListener('click', () => { interesses = interesses.includes(s) ? interesses.filter((x) => x !== s) : [...interesses, s]; ls.set(K.interesses, interesses); render(); });
      it.append(b);
    }
  }

  // ---------- exportar (CSV para Excel/Planilhas) ----------
  const celula = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita fórmulas ao abrir no Excel
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  function csvDe(ps) {
    const cab = ['Projeto', 'Empresa', 'País', 'Local', 'Segmento', 'Tipo', 'Status', 'Checagem', 'Valor (US$ mi)', 'Valor (R$ mi)', 'Valor original', 'Data da notícia', 'Empregos', 'Fornecedores', 'Fonte', 'Minhas notas', 'Canais oficiais', 'Pessoas citadas', 'Meus contatos'];
    const linhas = [cab];
    for (const p of ps) {
      const fs = dados.fornecedores.filter((f) => f.projeto_id === p.id).map((f) => `${f.empresa} (${f.status || '—'})`).join(' | ');
      linhas.push([p.nome_planta || p.titulo, p.empresa, p.pais_nome, p.local, p.setor, p.tipo, p.status, rotVerif(p),
        num(p.valor_usd_mi) === null ? '' : fmt1.format(num(p.valor_usd_mi)), reaisDe(p) === null ? '' : fmt1.format(reaisDe(p)), p.valor_texto || '',
        dataBR(p.data), num(p.empregos) ?? '', fs, okUrl(p.fonte_url) ? p.fonte_url : '', notas[p.id] || '',
        ...(() => {
          const ct = contatosDe(p);
          const canais = ct.canais.map((x) => [x.tipo, x.descricao, okUrl(x.url) ? x.url : '', okEmail(x.email) ? x.email : '', x.telefone || ''].filter(Boolean).join(' – ')).join(' | ');
          const pessoas = ct.pessoas.map((x) => `${x.nome}${x.cargo ? ` (${x.cargo})` : ''}${x.organizacao ? ` – ${x.organizacao}` : ''}`).join(' | ');
          const meus = (meusContatos[p.id] || []).map((m) => CAMPOS_CT.map((k) => m[k]).filter(Boolean).join(' – ')).join(' | ');
          return [canais, pessoas, meus];
        })()]);
    }
    return '﻿' + linhas.map((l) => l.map(celula).join(';')).join('\r\n');
  }
  async function exportar(ps, nome) {
    if (!ps.length) { aviso('Nada para exportar com esses filtros.'); return; }
    const texto = csvDe(ps);
    const arq = `${nome}-${new Date().toISOString().slice(0, 10)}.csv`;
    try {
      const P = window.Capacitor && window.Capacitor.Plugins;
      if (P && P.Filesystem && P.Share) { // app Android
        const w = await P.Filesystem.writeFile({ path: arq, data: texto, directory: 'CACHE', encoding: 'utf8' });
        await P.Share.share({ title: 'Projetos industriais', url: w.uri, dialogTitle: 'Enviar planilha' });
        return;
      }
      const file = typeof File === 'function' ? new File([texto], arq, { type: 'text/csv' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Projetos industriais' }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' })); a.download = arq;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      aviso(`Planilha com ${ps.length} projetos gerada.`);
    } catch (e) {
      if (!(e && (e.name === 'AbortError' || /cancel/i.test(String(e.message))))) aviso('Não foi possível exportar agora.');
    }
  }

  // ---------- mapa (offline: contornos embutidos em mapa-dados.js) ----------
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const projetar = ([lat, lon]) => { const M = window.MAPA; return [(lon - M.lon0) * M.k * M.cosk, (M.lat1 - lat) * M.k]; };
  let mapaPontos = [];
  function enquadrar(pts) {
    const M = window.MAPA;
    if (!pts.length) return [0, 0, M.w, M.h];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const w = Math.max(x1 - x0, 60) * 1.25, h = Math.max(y1 - y0, 60) * 1.25;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function aplicarVB() { if (mapaVB) $('#mapa').setAttribute('viewBox', mapaVB.map((n) => n.toFixed(1)).join(' ')); desenharPontos(); }
  function desenharPontos() {
    const g = $('#mapa').querySelector('#pontos'); if (!g) return;
    g.replaceChildren();
    // Tamanho dos pontos em pixels de tela, qualquer que seja o zoom.
    const box = $('#mapa').getBoundingClientRect();
    const vb = mapaVB || [0, 0, window.MAPA.w, window.MAPA.h];
    const pxPorUnid = box.width ? Math.min(box.width / vb[2], box.height / vb[3]) : 360 / vb[2];
    const esc = 1 / pxPorUnid;
    for (const p of mapaPontos) {
      const r = esc * (6 + Math.sqrt(p.ps.length - 1) * 3.5);
      const c = svgEl('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: r.toFixed(2), class: `pt${p.aprox ? ' aprox' : ''}${mapaSel === p.k ? ' sel' : ''}`, tabindex: '0', role: 'button',
        'stroke-width': (esc * 1.5).toFixed(2), 'aria-label': `${p.ps.length} ${p.ps.length === 1 ? 'projeto' : 'projetos'} em ${p.rot}` });
      const abrir = () => { mapaSel = p.k; desenharPontos(); renderMapaSel(); };
      c.addEventListener('click', abrir);
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
      g.append(c);
      if (p.ps.length > 1) { const t = svgEl('text', { x: p.x.toFixed(1), y: (p.y + r * 0.36).toFixed(1), 'font-size': (r * 1.05).toFixed(2), class: 'pt-n' }); t.textContent = p.ps.length; g.append(t); }
    }
  }
  function renderMapaSel() {
    const el = $('#mapa-sel'); el.replaceChildren();
    const p = mapaPontos.find((x) => x.k === mapaSel);
    if (!p) return;
    el.append(mk('h2', 'mapa-sel-t', `${p.rot} · ${p.ps.length} ${p.ps.length === 1 ? 'projeto' : 'projetos'}${p.aprox ? ' (local aproximado)' : ''}`));
    for (const r of p.ps) el.append(cartaoProjeto(r, contratosDe(r)));
  }
  function renderMapa(R, reenquadrar) {
    const svg = $('#mapa'); const M = window.MAPA;
    if (!M) { svg.replaceWith(mk('p', 'vazio', 'Mapa indisponível.')); return; }
    if (!svg.querySelector('#paises')) {
      const gp = svgEl('g', { id: 'paises' });
      for (const p of M.paises) { const e = svgEl('path', { d: p.d, class: 'pais' }); const tt = svgEl('title', {}); tt.textContent = p.n; e.append(tt); gp.append(e); }
      svg.append(gp, svgEl('g', { id: 'pontos' }));
    }
    const grupos = new Map();
    for (const r of R.filtrados) {
      const co = coordDe(r); if (!co) continue;
      const k = `${co.c[0].toFixed(1)},${co.c[1].toFixed(1)}`;
      if (!grupos.has(k)) { const [x, y] = projetar(co.c); grupos.set(k, { k, x, y, aprox: co.aprox, ps: [], rot: co.aprox ? r.pais_nome : String(r.local || r.pais_nome).split(/[,(–]/)[0].trim() }); }
      const g = grupos.get(k); g.ps.push(r); if (!co.aprox) g.aprox = false;
    }
    mapaPontos = [...grupos.values()].sort((a, b) => b.ps.length - a.ps.length); // os maiores ficam por baixo
    $('#mapa-n').textContent = `${R.filtrados.length} projetos em ${mapaPontos.length} locais`;
    if (reenquadrar || !mapaVB) mapaVB = enquadrar(mapaPontos);
    if (mapaSel && !grupos.has(mapaSel)) mapaSel = null;
    aplicarVB(); renderMapaSel();
  }
  const zoom = (f) => { if (!mapaVB) return; const [x, y, w, h] = mapaVB; const nw = Math.min(Math.max(w * f, 25), window.MAPA.w * 1.5), nh = h * (nw / w); mapaVB = [x + (w - nw) / 2, y + (h - nh) / 2, nw, nh]; aplicarVB(); };
  (() => { // arrastar o mapa com o dedo/mouse
    const svg = $('#mapa'); let ini = null;
    svg.addEventListener('pointerdown', (e) => { if (e.target.closest('.pt')) return; ini = { x: e.clientX, y: e.clientY, vb: mapaVB && mapaVB.slice() }; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove', (e) => {
      if (!ini || !ini.vb) return; const box = svg.getBoundingClientRect(); const s = Math.max(ini.vb[2] / box.width, ini.vb[3] / box.height);
      mapaVB = [ini.vb[0] - (e.clientX - ini.x) * s, ini.vb[1] - (e.clientY - ini.y) * s, ini.vb[2], ini.vb[3]];
      svg.setAttribute('viewBox', mapaVB.map((n) => n.toFixed(1)).join(' '));
    });
    const fim = () => { ini = null; };
    svg.addEventListener('pointerup', fim); svg.addEventListener('pointercancel', fim);
    svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  })();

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
    // Só as opções que ainda têm projetos com os OUTROS filtros escolhidos (e a busca e o período).
    const ativos = filtrarProjetos({ ...F, [k]: [] }).filtrados;
    if (k === 'verif') for (const p of ativos) add(rotVerif(p));
    else if (k === 'uf_forn') { const ids = new Set(ativos.map((p) => p.id)); for (const f of dados.fornecedores) if (ids.has(f.projeto_id)) add(f.unidade_estado, f.unidade_pais); }
    else if (k === 'estado') { for (const p of ativos) for (const e of p.estados) add(e, p.pais_nome); }
    else { const c = { pais: 'pais_nome', setor: 'setor', tipo: 'tipo', status: 'status' }[k]; for (const p of ativos) add(p[c]); }
    for (const v of F[k]) if (!cont[v]) cont[v] = 0; // escolhido, mas sem projetos agora: continua visível para poder desmarcar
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
  $('#btn-limpar').addEventListener('click', () => { pilhaVoltar.length = 0; F = { ...F0 }; $('#busca').value = ''; salvarFiltros(); renderFolha(); render(); });
  document.querySelectorAll('.abas button').forEach((b) => b.addEventListener('click', () => {
    const antes = aba;
    aba = b.dataset.aba;
    document.querySelectorAll('.abas button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    for (const s of ['projetos', 'industria', 'fornecedores', 'contatos', 'mapa', 'salvos']) $(`#aba-${s}`).hidden = aba !== s;
    if (antes === 'industria' && aba !== 'industria' && novasNot.size) { marcarNoticiasVistas(); novasNot = new Set(); if (dados) render(); } // notícias já vistas
    if (antes === 'salvos' && aba !== 'salvos' && alterados.size) { salvarSnap(); alterados = new Set(); if (dados) render(); } // mudanças já vistas
    else if (aba === 'salvos' && dados) renderSalvos();
    if (aba === 'mapa' && dados) aplicarVB(); // agora o mapa tem tamanho na tela: redesenha os pontos
    window.scrollTo({ top: 0 });
  }));
  const irPara = (nome) => { const b = document.querySelector(`.abas button[data-aba="${nome}"]`); if (b && aba !== nome) b.click(); };
  $('#btn-voltar').addEventListener('click', voltar);
  $('#btn-exportar').addEventListener('click', () => { if (ultimoR) exportar(ultimoR.filtrados, 'projetos'); });
  $('#btn-exportar-salvos').addEventListener('click', () => { if (dados) exportar(dados.projetos.filter((p) => favs.has(p.id) && !reprovado(p)), 'projetos-salvos'); });
  $('#zoom-mais').addEventListener('click', () => zoom(1 / 1.5));
  $('#zoom-menos').addEventListener('click', () => zoom(1.5));
  $('#zoom-ajustar').addEventListener('click', () => { mapaVB = enquadrar(mapaPontos); aplicarVB(); });
  document.querySelectorAll('.segmentado button').forEach((b) => b.addEventListener('click', () => {
    grp = b.dataset.grp;
    document.querySelectorAll('.segmentado button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (dados) renderGrupos(calcular());
  }));
  // Ao voltar para o app, confere se há dados novos; ao ver os projetos, marca-os como vistos.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') baixar(false);
    else if (dados && Date.now() - abertoEm > 60000) { ls.set(K.vistos, dados.projetos.map((p) => p.id)); if (aba === 'industria') marcarNoticiasVistas(); }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Gráficos em faixa: desliza para o lado, com pontinhos que mostram em qual gráfico você está.
  function ativarCarrossel(el) {
    const slides = [...el.children];
    if (slides.length < 2) return;
    const pts = mk('div', 'pontos-car');
    const bts = slides.map((sl, i) => {
      const b = mk('button', 'ponto-car'); b.type = 'button';
      const t = sl.querySelector('h2');
      b.setAttribute('aria-label', `Gráfico ${i + 1} de ${slides.length}${t ? `: ${t.firstChild ? t.firstChild.textContent.trim() : ''}` : ''}`);
      b.addEventListener('click', () => el.scrollTo({ left: sl.offsetLeft - slides[0].offsetLeft, behavior: 'smooth' }));
      pts.append(b); return b;
    });
    const marcar = () => {
      const passo = slides[1].offsetLeft - slides[0].offsetLeft || 1;
      const i = Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / passo)));
      bts.forEach((b, j) => b.setAttribute('aria-current', String(i === j)));
    };
    let pend = false;
    el.addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; marcar(); }); } }, { passive: true });
    el.after(pts); marcar();
  }
  document.querySelectorAll('.carrossel').forEach(ativarCarrossel);
  const abertoEm = Date.now();
  iniciar();
})();
