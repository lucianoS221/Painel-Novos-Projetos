/* Painel de novos projetos industriais na América Latina */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const estado = { dados: null, ord: { campo: "data", dir: -1 } };
  const fmtInt = new Intl.NumberFormat("pt-BR");
  const fmt1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

  const TIPOS_PADRAO = {
    nova_planta: "Nova planta", ampliacao: "Ampliação",
    investimento: "Investimento", concorrencia: "Concorrência vencida",
  };
  const STATUS = ["Anunciado", "Em construção", "Em operação", "Contratado"];

  // ---------------------------------------------------------------- tema
  function lerTema() { try { return localStorage.getItem("tema"); } catch (e) { return null; } }
  function aplicarTema(t) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }
  aplicarTema(lerTema());
  $("#tema").addEventListener("click", () => {
    const atual = document.documentElement.getAttribute("data-theme") ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const novo = atual === "dark" ? "light" : "dark";
    aplicarTema(novo);
    try { localStorage.setItem("tema", novo); } catch (e) { /* ignora */ }
  });

  // ---------------------------------------------------------------- dados
  async function carregar() {
    if (window.__DADOS_PROJETOS__) return window.__DADOS_PROJETOS__;
    const r = await fetch("data/projetos.json", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  const nomePais = (c) => (estado.dados.paises && estado.dados.paises[c]) || c || "—";
  const nomeTipo = (t) => (estado.dados.tipos && estado.dados.tipos[t]) || TIPOS_PADRAO[t] || t;

  function preencherSelect(sel, valores, rotulo) {
    const el = $(sel);
    valores.forEach((v) => {
      const o = document.createElement("option");
      o.value = v; o.textContent = rotulo ? rotulo(v) : v;
      el.appendChild(o);
    });
  }

  function iniciarFiltros() {
    const ps = estado.dados.projetos;
    const uniq = (k) => [...new Set(ps.map((p) => p[k]).filter(Boolean))];
    preencherSelect("#f-pais", uniq("pais").sort((a, b) => nomePais(a).localeCompare(nomePais(b))), nomePais);
    preencherSelect("#f-setor", uniq("setor").sort());
    preencherSelect("#f-tipo", Object.keys(TIPOS_PADRAO).filter((t) => uniq("tipo").includes(t)), nomeTipo);
    preencherSelect("#f-status", STATUS.filter((s) => uniq("status").includes(s)));

    // estado inicial a partir da URL (links compartilháveis)
    const q = new URLSearchParams(location.search);
    ["busca", "pais", "setor", "tipo", "status", "periodo", "origem"].forEach((k) => {
      if (q.get(k)) $("#f-" + k).value = q.get(k);
    });

    document.querySelectorAll(".filtros input, .filtros select").forEach((el) =>
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", render));
    $("#limpar").addEventListener("click", () => {
      document.querySelectorAll(".filtros input, .filtros select").forEach((el) => (el.value = ""));
      render();
    });
    document.querySelectorAll("th[data-ord]").forEach((th) => {
      th.tabIndex = 0;
      const ordenar = () => {
        const c = th.dataset.ord;
        estado.ord = { campo: c, dir: estado.ord.campo === c ? -estado.ord.dir : (c === "empresa" || c === "pais" || c === "setor" || c === "tipo" ? 1 : -1) };
        render();
      };
      th.addEventListener("click", ordenar);
      th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ordenar(); } });
    });
    $("#csv").addEventListener("click", exportarCSV);
  }

  function filtros() {
    return {
      busca: $("#f-busca").value.trim(), pais: $("#f-pais").value, setor: $("#f-setor").value,
      tipo: $("#f-tipo").value, status: $("#f-status").value, periodo: $("#f-periodo").value,
      origem: $("#f-origem").value,
    };
  }

  const semAcento = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  function filtrar() {
    const f = filtros();
    const termos = semAcento(f.busca).split(/\s+/).filter(Boolean);
    let limite = null;
    if (f.periodo) {
      const d = new Date(); d.setDate(d.getDate() - Number(f.periodo));
      limite = d.toISOString().slice(0, 10);
    }
    return estado.dados.projetos.filter((p) => {
      if (f.pais && p.pais !== f.pais) return false;
      if (f.setor && p.setor !== f.setor) return false;
      if (f.tipo && p.tipo !== f.tipo) return false;
      if (f.status && p.status !== f.status) return false;
      if (f.origem && p.origem !== f.origem) return false;
      if (limite && (p.data || "") < limite) return false;
      if (termos.length) {
        const alvo = semAcento([p.titulo, p.empresa, p.local, p.setor, p.resumo, nomePais(p.pais), p.fonte_nome].join(" "));
        if (!termos.every((t) => alvo.includes(t))) return false;
      }
      return true;
    });
  }

  function ordenar(lista) {
    const { campo, dir } = estado.ord;
    const val = (p) => {
      if (campo === "pais") return nomePais(p.pais);
      if (campo === "tipo") return nomeTipo(p.tipo);
      if (campo === "empresa") return p.empresa || p.titulo || "";
      return p[campo];
    };
    return lista.slice().sort((a, b) => {
      const va = val(a), vb = val(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;           // vazios sempre no fim
      if (vb == null) return -1;
      if (typeof va === "number") return (va - vb) * dir;
      return String(va).localeCompare(String(vb), "pt-BR") * dir;
    });
  }

  // ---------------------------------------------------------------- KPIs
  function fmtUSD(mi) {
    if (mi >= 1000) return "US$ " + fmt1.format(mi / 1000) + " bi";
    return "US$ " + fmtInt.format(Math.round(mi)) + " mi";
  }

  function renderKPIs(lista) {
    const comValor = lista.filter((p) => p.valor_usd_mi != null);
    const total = comValor.reduce((s, p) => s + p.valor_usd_mi, 0);
    const empregos = lista.reduce((s, p) => s + (p.empregos || 0), 0);
    $("#k-qtd").textContent = fmtInt.format(lista.length);
    $("#k-valor").textContent = comValor.length ? fmtUSD(total) : "–";
    $("#k-valor-obs").textContent = lista.length ? `${comValor.length} de ${lista.length} projetos com valor informado` : "";
    $("#k-empregos").textContent = empregos ? fmtInt.format(empregos) : "–";
    $("#k-conc").textContent = fmtInt.format(lista.filter((p) => p.tipo === "concorrencia").length);
  }

  // ---------------------------------------------------------------- gráficos
  const tip = $("#tooltip");
  function mostrarTip(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
  }
  const esconderTip = () => (tip.hidden = true);

  function renderBarras(alvo, linhas, fmtVal, filtroSel, ativo) {
    const el = $(alvo);
    el.innerHTML = "";
    if (!linhas.length) { el.innerHTML = '<div class="sem-dados">Sem dados para estes filtros.</div>'; return; }
    const max = Math.max(...linhas.map((l) => l.valor), 1);
    linhas.forEach((l) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "barra" + (ativo === l.chave ? " ativa" : "");
      b.setAttribute("role", "listitem");
      b.setAttribute("aria-label", `${l.rotulo}: ${fmtVal(l.valor)}. ${l.qtd} projeto(s). Clique para filtrar.`);
      b.innerHTML = `<span class="rot"></span><span class="trilho"><span class="fill"></span><span class="val"></span></span>`;
      b.querySelector(".rot").textContent = l.rotulo;
      b.querySelector(".fill").style.width = `calc(${(l.valor / max) * 100}% * 0.82)`;
      b.querySelector(".val").textContent = fmtVal(l.valor);
      const html = `<b></b>${fmtVal(l.valor)} · ${l.qtd} projeto(s)<br><span style="color:var(--text-2)">Clique para ${ativo === l.chave ? "remover o filtro" : "filtrar"}</span>`;
      b.addEventListener("mousemove", (e) => { mostrarTip(e, html); tip.querySelector("b").textContent = l.rotulo; });
      b.addEventListener("mouseleave", esconderTip);
      b.addEventListener("click", () => {
        const s = $(filtroSel); s.value = s.value === l.chave ? "" : l.chave; esconderTip(); render();
      });
      el.appendChild(b);
    });
  }

  function agrupar(lista, chave, medida) {
    const m = new Map();
    lista.forEach((p) => {
      const k = p[chave]; if (!k) return;
      const g = m.get(k) || { chave: k, valor: 0, qtd: 0 };
      g.qtd += 1; g.valor += medida(p); m.set(k, g);
    });
    return [...m.values()];
  }

  function renderGraficos(lista) {
    const f = filtros();
    const porSetor = agrupar(lista, "setor", (p) => p.valor_usd_mi || 0)
      .filter((g) => g.valor > 0).sort((a, b) => b.valor - a.valor)
      .map((g) => ({ ...g, rotulo: g.chave }));
    renderBarras("#g-setor", porSetor, (v) => fmtInt.format(Math.round(v)), "#f-setor", f.setor);

    const porPais = agrupar(lista, "pais", () => 1).sort((a, b) => b.valor - a.valor)
      .map((g) => ({ ...g, rotulo: nomePais(g.chave) }));
    renderBarras("#g-pais", porPais, (v) => fmtInt.format(v), "#f-pais", f.pais);
  }

  // ---------------------------------------------------------------- tabela
  function td(conteudo, cls, rot) {
    const c = document.createElement("td");
    if (cls) c.className = cls;
    if (rot) c.dataset.rot = rot;
    if (conteudo instanceof Node) c.appendChild(conteudo); else c.textContent = conteudo;
    return c;
  }
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  const fmtData = (d) => (d ? d.split("-").reverse().join("/") : "—");

  function renderTabela(lista) {
    const tb = $("#tabela tbody");
    tb.innerHTML = "";
    document.querySelectorAll("th[data-ord]").forEach((th) => {
      th.setAttribute("aria-sort", th.dataset.ord === estado.ord.campo ? (estado.ord.dir > 0 ? "ascending" : "descending") : "none");
    });
    ordenar(lista).forEach((p) => {
      const tr = document.createElement("tr");
      tr.appendChild(td(fmtData(p.data), "data"));

      const proj = el("div");
      const tit = el("div", "tit");
      const a = el("a", null, p.titulo);
      if (/^https?:\/\//i.test(String(p.fonte_url || ""))) a.href = p.fonte_url; a.target = "_blank"; a.rel = "noopener noreferrer";
      tit.appendChild(a);
      tit.appendChild(el("span", "origem", p.origem === "curado" ? "curado" : "auto"));
      proj.appendChild(tit);
      if (p.empresa) proj.appendChild(el("div", "emp", p.empresa));
      if (p.resumo) proj.appendChild(el("div", "resumo", p.resumo));
      if (p.fonte_nome) proj.appendChild(el("div", "fonte", "Fonte: " + p.fonte_nome));
      tr.appendChild(td(proj));

      const loc = el("div");
      loc.appendChild(el("div", null, nomePais(p.pais)));
      if (p.local) loc.appendChild(el("div", "local", p.local));
      tr.appendChild(td(loc, null, "País"));
      tr.appendChild(td(p.setor || "—", null, "Setor"));

      const ts = el("div");
      ts.appendChild(el("span", "tag " + p.tipo, nomeTipo(p.tipo)));
      ts.appendChild(el("span", "status", p.status || ""));
      tr.appendChild(td(ts));

      const v = td(p.valor_usd_mi != null ? fmtInt.format(Math.round(p.valor_usd_mi)) : "—", "num", "US$ mi");
      if (p.valor_texto) v.title = `Original: ${p.valor_texto}`;
      tr.appendChild(v);
      tr.appendChild(td(p.empregos ? fmtInt.format(p.empregos) : "—", "num", "Empregos"));
      tb.appendChild(tr);
    });
    $("#vazio").hidden = lista.length > 0;
    $("#contagem").textContent = `${fmtInt.format(lista.length)} de ${fmtInt.format(estado.dados.projetos.length)}`;
  }

  // ---------------------------------------------------------------- CSV
  function exportarCSV() {
    const cols = ["data", "titulo", "empresa", "pais", "local", "setor", "tipo", "status", "valor_texto",
      "moeda", "valor_usd_mi", "empregos", "fonte_nome", "fonte_url", "origem"];
    const esc = (v) => {
      let s = v == null ? "" : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // impede fórmulas no Excel
      return /[";,\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const linhas = ordenar(filtrar()).map((p) => cols.map((c) => {
      if (c === "pais") return esc(nomePais(p.pais));
      if (c === "tipo") return esc(nomeTipo(p.tipo));
      return esc(p[c]);
    }).join(";"));
    const csv = "﻿" + cols.join(";") + "\n" + linhas.join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `projetos-latam-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------------------------------------------------------------- render
  function sincronizarURL() {
    const f = filtros(); const q = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && q.set(k, v));
    const nova = location.pathname + (q.toString() ? "?" + q : "");
    try { history.replaceState(null, "", nova); } catch (e) { /* ambiente sem history */ }
  }

  function render() {
    const lista = filtrar();
    renderKPIs(lista);
    renderGraficos(lista);
    renderTabela(lista);
    sincronizarURL();
  }

  carregar().then((d) => {
    estado.dados = d;
    if (d.atualizado_em) {
      $("#atualizado").textContent = "Atualizado em " + new Date(d.atualizado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) + ".";
    }
    iniciarFiltros();
    render();
  }).catch((e) => {
    const aviso = document.createElement("p");
    aviso.className = "vazio";
    aviso.textContent = `Não foi possível carregar data/projetos.json (${e.message}). Abra o painel por um servidor local: python -m http.server.`;
    document.querySelector(".lista").prepend(aviso);
  });
})();
