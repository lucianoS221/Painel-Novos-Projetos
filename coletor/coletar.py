#!/usr/bin/env python3
"""Coletor de projetos industriais na América Latina.

Busca notícias no Google News (RSS) sobre novas plantas, novos investimentos e
concorrências vencidas por fabricantes, classifica cada notícia por país, setor
industrial, tipo e status, extrai valor e empregos quando possível e grava tudo
em data/projetos.json, que é lido pelo painel (index.html).

Usa apenas a biblioteca padrão do Python (3.9+).

Uso:
    python coletor/coletar.py                 # coleta de todos os países
    python coletor/coletar.py --paises BR MX  # apenas alguns países
    python coletor/coletar.py --rss arquivo.xml --pais BR   # processa um RSS local (teste)
"""
from __future__ import annotations

import argparse
import email.utils
import hashlib
import html
import json
import math
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
ARQ_DADOS = RAIZ / "data" / "projetos.json"
ARQ_CURADOS = RAIZ / "data" / "curados.json"
USER_AGENT = "Mozilla/5.0 (compatible; PainelProjetosLatAm/1.0)"

TIPOS = {
    "nova_planta": "Nova planta",
    "ampliacao": "Ampliação",
    "investimento": "Investimento",
    "concorrencia": "Concorrência vencida",
}

# ---------------------------------------------------------------------------
# Utilidades de texto
# ---------------------------------------------------------------------------

def sem_acento(txt: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", txt) if unicodedata.category(c) != "Mn")


def normalizar(txt: str) -> str:
    return re.sub(r"\s+", " ", sem_acento(txt.lower())).strip()


def limpar_html(txt: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", txt or "")
    return re.sub(r"\s+", " ", html.unescape(txt)).strip()


def tokens(txt: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]{3,}", normalizar(txt))}


def contem(texto_norm: str, termo: str) -> bool:
    return normalizar(termo) in texto_norm


# ---------------------------------------------------------------------------
# Extração de valores e empregos
# ---------------------------------------------------------------------------

MOEDA_LOCAL = {"BR": "BRL", "MX": "MXN", "AR": "ARS", "CL": "CLP", "CO": "COP", "PE": "PEN", "UY": "UYU"}

_NUM = r"(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)"
_MULT = (r"(mil\s+millones|billones|bilh(?:ão|ões|ao|oes)|bi\b|bln|"
         r"milh(?:ão|ões|ao|oes)|millones|millón|millon|mi\b|mdd|mdp|mm\b)")
RE_PREFIXO = re.compile(r"(R\$|US\$|U\$S|USD|€|EUR|MXN|\$)\s*" + _NUM + r"\s*" + _MULT + r"?", re.I)
RE_SUFIXO = re.compile(_NUM + r"\s*" + _MULT +
                       r"(?:\s+de)?\s*(d[oó]lares|reais|pesos|euros|soles)?", re.I)
RE_EMPREGOS = re.compile(r"(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(mil\s+)?(?:novos\s+|nuevos\s+)?"
                         r"(empregos|empleos|postos de trabalho|puestos de trabajo|vagas)", re.I)


def para_float(num: str) -> float | None:
    s = num.strip()
    if "," in s and "." in s:
        dec = "," if s.rfind(",") > s.rfind(".") else "."
        mil = "." if dec == "," else ","
        s = s.replace(mil, "").replace(dec, ".")
    elif "," in s:
        partes = s.split(",")
        s = s.replace(",", "") if len(partes[-1]) == 3 and len(partes) > 1 else s.replace(",", ".")
    elif "." in s:
        partes = s.split(".")
        if len(partes[-1]) == 3 and len(partes) > 1:
            s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def multiplicador_em_milhoes(mult: str | None) -> float | None:
    if not mult:
        return None
    m = normalizar(mult)
    if m.startswith("mil millones") or m.startswith("bilh") or m in ("bi", "bln"):
        return 1000.0
    if m.startswith("billones"):  # em espanhol, "billón" = 10^12
        return 1_000_000.0
    return 1.0


def moeda_de(simbolo: str | None, palavra: str | None, mult: str | None, pais: str | None) -> str:
    s = (simbolo or "").upper()
    p = normalizar(palavra or "")
    m = normalizar(mult or "")
    if s == "R$" or p == "reais":
        return "BRL"
    if s in ("US$", "U$S", "USD") or p.startswith("dolar") or m == "mdd":
        return "USD"
    if s in ("€", "EUR") or p == "euros":
        return "EUR"
    if s == "MXN" or m == "mdp":
        return "MXN"
    if p == "soles":
        return "PEN"
    if p == "pesos" or s == "$":
        return MOEDA_LOCAL.get(pais or "", "MXN")
    return MOEDA_LOCAL.get(pais or "", "USD")


def extrair_valor(texto: str, pais: str | None) -> dict | None:
    """Retorna {'texto', 'moeda', 'valor_mi', 'valor_usd_mi'} para o primeiro valor monetário relevante."""
    candidatos = []
    for m in RE_PREFIXO.finditer(texto):
        candidatos.append((m.start(), m.group(0), m.group(1), m.group(2), m.group(3), None))
    for m in RE_SUFIXO.finditer(texto):
        if m.group(2) and normalizar(m.group(2)) in ("mi", "mm") and not m.group(3):
            continue  # "mi" isolado é ambíguo demais
        candidatos.append((m.start(), m.group(0), None, m.group(1), m.group(2), m.group(3)))
    candidatos.sort(key=lambda c: c[0])
    for _, bruto, simb, num, mult, palavra in candidatos:
        valor = para_float(num)
        fator = multiplicador_em_milhoes(mult)
        if valor is None:
            continue
        if fator is None:
            if valor < 1_000_000:  # número sem "milhões" e pequeno: provavelmente não é investimento
                continue
            valor_mi = valor / 1_000_000
        else:
            valor_mi = valor * fator
        moeda = moeda_de(simb, palavra, mult, pais)
        usd = valor_mi * config.CAMBIO_PARA_USD.get(moeda, 1.0)
        if not math.isfinite(usd) or usd < 0.5:
            continue
        return {"texto": bruto.strip(), "moeda": moeda, "valor_mi": round(valor_mi, 2),
                "valor_usd_mi": round(usd, 1)}
    return None


def extrair_empregos(texto: str) -> int | None:
    m = RE_EMPREGOS.search(texto)
    if not m:
        return None
    n = para_float(m.group(1))
    if n is None:
        return None
    if m.group(2):
        n *= 1000
    return int(n) if 5 <= n <= 200_000 else None


# ---------------------------------------------------------------------------
# Classificação
# ---------------------------------------------------------------------------

def classificar_setor(texto_norm: str) -> str | None:
    melhor, pontos = None, 0
    for setor, termos in config.SETORES.items():
        p = sum(1 for t in termos if contem(texto_norm, t))
        if p > pontos:
            melhor, pontos = setor, p
    return melhor


def classificar_pais(texto_norm: str, padrao: str | None) -> str | None:
    pontos = {}
    for cod, pistas in config.PISTAS_PAIS.items():
        p = sum(texto_norm.count(normalizar(x)) for x in pistas)
        if p:
            pontos[cod] = p
    if padrao and padrao in pontos:
        pontos[padrao] += 1  # leve preferência pelo país da busca
    if pontos:
        return max(pontos, key=pontos.get)
    return padrao


def classificar_tipo(texto_norm: str, tipo_busca: str) -> str:
    if re.search(r"licita|concorrencia|adjudic|vence (a )?disputa|gana (la )?disputa|homologad|contrato de (fornecimento|suministro)", texto_norm):
        return "concorrencia"
    if re.search(r"ampliac|ampliar|amplia |expansao|expansion|duplica", texto_norm):
        return "ampliacao"
    if re.search(r"nova fabrica|nueva planta|nova planta|nova unidade|nueva fabrica|primeira fabrica|primera planta|inaugura", texto_norm):
        return "nova_planta"
    return tipo_busca if tipo_busca in TIPOS else "investimento"


def classificar_status(texto_norm: str, tipo: str) -> str:
    if re.search(r"inaugur|inicia (a )?operac|inicio de operac|comeca a produzir|empieza a producir|entra em operac", texto_norm):
        return "Em operação"
    if re.search(r"obras|em construcao|en construccion|construye|lancamento da pedra|primera piedra|pedra fundamental", texto_norm):
        return "Em construção"
    if tipo == "concorrencia":
        return "Contratado"
    return "Anunciado"


VERBOS = (r"anuncia|anunciou|investe|investira|investir|inaugura|inaugurou|vence|venceu|ganha|gana|gano|"
          r"invierte|invertira|abre|abrira|constroi|construye|construira|amplia|confirma|inicia|recebe|"
          r"planeja|prepara|fecha|firma|assina|instalara|instala|aposta|apuesta|llega|chega|e homologada|"
          r"es adjudicada|se adjudica|levara|lleva")
PREFIXOS_GENERICOS = r"^(a|o|la|el|los|las|gigante|empresa|grupo|multinacional|montadora|fabricante|companhia|compania)\b"


def extrair_empresa(titulo: str) -> str | None:
    t = titulo.strip()
    m = re.search(r"adjudic\w*\s+(?:a|à)\s+([A-Z][\w&.\-]+(?:\s+[A-Z][\w&.\-]+){0,3})", t)
    if m:
        return m.group(1)
    tn = sem_acento(t)
    m = re.search(r"\s(" + VERBOS + r")\b", tn, re.I)
    if not m:
        return None
    candidato = t[: m.start()].strip(" :-–,")
    palavras = candidato.split()
    if not palavras or len(palavras) > 6 or not palavras[0][0].isupper():
        return None
    if re.match(PREFIXOS_GENERICOS, normalizar(candidato)) and len(palavras) > 1:
        # "Gigante chinesa BYD" -> mantém só as palavras capitalizadas finais
        cap = [p for p in palavras[1:] if p[:1].isupper()]
        return " ".join(cap) or None
    if normalizar(candidato) in ("governo", "gobierno", "estado", "prefeitura", "presidencia"):
        return None
    return candidato


# ---------------------------------------------------------------------------
# Coleta (Google News RSS)
# ---------------------------------------------------------------------------

def url_google_news(consulta: str, pais: dict) -> str:
    q = f"{consulta} when:{config.JANELA_BUSCA}"
    params = {"q": q, "hl": pais["hl"], "gl": pais["gl"], "ceid": pais["ceid"]}
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode(params)


def baixar(url: str, tentativas: int = 3) -> bytes | None:
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            print(f"  ! falha ({i + 1}/{tentativas}) {e}", file=sys.stderr)
            time.sleep(2 * (i + 1))
    return None


def ler_rss(conteudo: bytes) -> list[dict]:
    itens = []
    try:
        raiz = ET.fromstring(conteudo)
    except ET.ParseError as e:
        print(f"  ! RSS inválido: {e}", file=sys.stderr)
        return itens
    for item in raiz.iter("item"):
        titulo = limpar_html(item.findtext("title", ""))
        fonte_el = item.find("source")
        fonte = fonte_el.text.strip() if fonte_el is not None and fonte_el.text else ""
        if fonte and titulo.endswith(" - " + fonte):
            titulo = titulo[: -len(" - " + fonte)]
        data = None
        pub = item.findtext("pubDate")
        if pub:
            try:
                data = email.utils.parsedate_to_datetime(pub).astimezone(timezone.utc)
            except (TypeError, ValueError):
                pass
        itens.append({
            "titulo": titulo,
            "link": (item.findtext("link") or "").strip(),
            "resumo": limpar_html(item.findtext("description", "")),
            "fonte": fonte,
            "data": data,
        })
    return itens


def montar_projeto(noticia: dict, cod_pais: str | None, tipo_busca: str) -> dict | None:
    texto = f"{noticia['titulo']}. {noticia['resumo']}"
    tn = normalizar(texto)
    if any(contem(tn, x) for x in config.EXCLUIR):
        return None
    setor = classificar_setor(tn)
    industria = any(contem(tn, x) for x in config.PISTAS_INDUSTRIA)
    if not setor or not industria:
        return None  # sem vínculo claro com a indústria
    pais = classificar_pais(tn, cod_pais)
    if pais not in config.PAISES:
        return None
    tipo = classificar_tipo(tn, tipo_busca)
    valor = extrair_valor(noticia["titulo"], pais) or extrair_valor(noticia["resumo"], pais)
    data = noticia["data"] or datetime.now(timezone.utc)
    pid = hashlib.sha1(normalizar(noticia["titulo"])[:120].encode()).hexdigest()[:12]
    return {
        "id": pid,
        "titulo": noticia["titulo"],
        "empresa": extrair_empresa(noticia["titulo"]),
        "pais": pais,
        "local": None,
        "setor": setor,
        "tipo": tipo,
        "status": classificar_status(tn, tipo),
        "valor_texto": valor["texto"] if valor else None,
        "moeda": valor["moeda"] if valor else None,
        "valor_usd_mi": valor["valor_usd_mi"] if valor else None,
        "empregos": extrair_empregos(texto),
        "data": data.date().isoformat(),
        "resumo": None,
        "fonte_nome": noticia["fonte"] or None,
        "fonte_url": noticia["link"],
        "origem": "automatico",
    }


def coletar(paises: list[str], pausa: float = 1.0) -> list[dict]:
    novos = []
    for cod in paises:
        pais = config.PAISES[cod]
        buscas = config.BUSCAS[pais["lang"]]
        print(f"[{cod}] {pais['nome']}")
        for tipo_busca, consultas in buscas.items():
            for consulta in consultas:
                conteudo = baixar(url_google_news(consulta, pais))
                if not conteudo:
                    continue
                itens = ler_rss(conteudo)
                aceitos = [p for p in (montar_projeto(n, cod, tipo_busca) for n in itens) if p]
                print(f"  {consulta!r}: {len(itens)} notícias, {len(aceitos)} industriais")
                novos.extend(aceitos)
                time.sleep(pausa)
    return novos


# ---------------------------------------------------------------------------
# Mesclagem e gravação
# ---------------------------------------------------------------------------

def similar(a: dict, b: dict, limiar: float = 0.6) -> bool:
    ta, tb = tokens(a["titulo"]), tokens(b["titulo"])
    if not ta or not tb:
        return False
    return len(ta & tb) / len(ta | tb) >= limiar


def mesclar(existentes: list[dict], novos: list[dict]) -> tuple[list[dict], int]:
    limite = (datetime.now(timezone.utc) - timedelta(days=config.MAX_IDADE_DIAS)).date().isoformat()
    base = [p for p in existentes if p.get("origem") == "curado" or p.get("data", "") >= limite]
    ids = {p["id"] for p in base}
    urls = {p.get("fonte_url") for p in base}
    adicionados = 0
    for p in sorted(novos, key=lambda x: x["data"], reverse=True):
        if p["id"] in ids or p["fonte_url"] in urls:
            continue
        if any(similar(p, q) for q in base):
            continue
        base.append(p)
        ids.add(p["id"])
        urls.add(p["fonte_url"])
        adicionados += 1
    base.sort(key=lambda x: x.get("data", ""), reverse=True)
    return base, adicionados


def carregar_curados() -> list[dict]:
    """Projetos mantidos à mão em data/curados.json (sempre presentes no painel)."""
    if not ARQ_CURADOS.exists():
        return []
    curados = []
    for p in json.loads(ARQ_CURADOS.read_text(encoding="utf-8")):
        p = dict(p)
        p.setdefault("id", "c-" + hashlib.sha1(normalizar(p["titulo"]).encode()).hexdigest()[:10])
        if p.get("valor_mi") is not None and p.get("moeda"):
            p["valor_usd_mi"] = round(p["valor_mi"] * config.CAMBIO_PARA_USD.get(p["moeda"], 1.0), 1)
        p.setdefault("valor_usd_mi", None)
        p["origem"] = "curado"
        curados.append(p)
    return curados


def carregar() -> list[dict]:
    if ARQ_DADOS.exists():
        return json.loads(ARQ_DADOS.read_text(encoding="utf-8")).get("projetos", [])
    return []


def gravar(projetos: list[dict]) -> None:
    dados = {
        "atualizado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "paises": {k: v["nome"] for k, v in config.PAISES.items()},
        "tipos": TIPOS,
        "cambio_para_usd": config.CAMBIO_PARA_USD,
        "projetos": projetos,
    }
    ARQ_DADOS.parent.mkdir(parents=True, exist_ok=True)
    ARQ_DADOS.write_text(json.dumps(dados, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--paises", nargs="*", default=list(config.PAISES), help="códigos dos países (ex.: BR MX)")
    ap.add_argument("--rss", help="processa um arquivo RSS local em vez de baixar (teste)")
    ap.add_argument("--pais", help="país padrão para o --rss")
    ap.add_argument("--tipo", default="investimento", choices=list(TIPOS), help="tipo padrão para o --rss")
    ap.add_argument("--simular", action="store_true", help="não grava, só mostra o resultado")
    args = ap.parse_args()

    if args.rss:
        itens = ler_rss(Path(args.rss).read_bytes())
        novos = [p for p in (montar_projeto(n, args.pais, args.tipo) for n in itens) if p]
    else:
        invalidos = [p for p in args.paises if p not in config.PAISES]
        if invalidos:
            ap.error(f"países desconhecidos: {invalidos}")
        novos = coletar(args.paises)

    existentes = [p for p in carregar() if p.get("origem") != "curado"]
    projetos, adicionados = mesclar(carregar_curados() + existentes, novos)
    print(f"\n{len(novos)} candidatos, {adicionados} novos projetos, {len(projetos)} no total.")
    if args.simular:
        print(json.dumps(novos[:20], ensure_ascii=False, indent=2, default=str))
    else:
        gravar(projetos)
        print(f"Gravado em {ARQ_DADOS.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
