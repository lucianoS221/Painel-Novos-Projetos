# Painel de Novos Projetos Industriais — América Latina

Painel que reúne **novas plantas, ampliações, novos investimentos e concorrências vencidas por fabricantes**
na América Latina, sempre vinculados a um **setor industrial**.

![Prévia](docs/previa.png)

## Aplicativo de celular

| Celular | Como instalar |
|---|---|
| **Android** | No celular, abra **https://github.com/lucianos221/painel-novos-projetos/releases/download/app/ProjetosLatAm.apk**, baixe e toque no arquivo. Na primeira vez o Android pede para permitir "instalar apps desta fonte" — permita. |
| **iPhone** | No Safari, abra **https://lucianos221.github.io/painel-novos-projetos/**, toque em **Compartilhar → Adicionar à Tela de Início**. O ícone abre como app, em tela cheia. |

**Como o app se atualiza sozinho**

```
05:47 (Brasília)  tarefa agendada na nuvem pesquisa projetos novos
        │         grava no painel Claude e em data/app.json (commit "[dados]")
        ▼
app no celular  ─ ao abrir (no máximo a cada 6 h) ou no botão ⟳ baixa data/app.json
                  guarda no aparelho (funciona sem internet) e marca os projetos "Novo"
```

O app tem as mesmas funções do painel:

- Acompanha projetos com notícias nos **últimos 24 meses**.
- Filtros de **várias opções ao mesmo tempo**: país, **estado do projeto**, segmento, tipo, status e
  **estado da unidade do fornecedor** (ex.: Andritz — Curitiba/PR nos projetos de celulose, Pomerode/SC no de ração).
- Valores em **US$** por padrão, com o botão **R$** para converter tudo para reais (câmbio aproximado); o valor original, na moeda do projeto, aparece logo abaixo.
- Aba **Projetos e plantas**: maiores projetos, maiores indústrias, valor por segmento e por país/estado.
- Aba **Fornecedores e vencedores**: maiores vencedores em **azul (confirmado)** e **amarelo (não confirmado)**,
  agrupados por segmento, por fornecedor ou por estado da unidade.

O código fica em `mobile/` (Capacitor). O workflow `.github/workflows/app.yml` gera o APK e publica o web app
a cada mudança no código; commits só de dados (`[dados]`) apenas republicam o web app.

### Painel no Claude

A mesma base também está no painel **https://claude.ai/artifact/Wwnbpg674qd6WSvu2ZWmUh** (privado até
ser compartilhado pelo menu **Share**).

### Segmentos

Mineração · Siderurgia · Metalurgia · Portos · Logística · Automotivo e autopeças · Ferroviário e mobilidade ·
Papel e celulose · Energia e equipamentos elétricos · Petróleo, gás e petroquímica · Química e fertilizantes ·
Alimentos e bebidas · Farmacêutico e saúde · Eletroeletrônicos e tecnologia · Aeroespacial e defesa ·
Materiais de construção · Máquinas e bens de capital · Naval e offshore · Têxtil e bens de consumo.

## Coletor antigo (Google News)


```
Google News (RSS, PT/ES, 14 países)
        │  coletor/coletar.py  (roda todo dia via GitHub Actions)
        ▼
 filtra só o que é indústria ─► classifica país, setor, tipo, status
        │                       extrai valor (→ US$) e empregos
        ▼
data/curados.json  +  notícias automáticas  ─►  data/projetos.json  ─►  index.html (painel)
```

- **Projetos curados** (`data/curados.json`): verificados à mão, sempre aparecem. Edite este arquivo para
  incluir, corrigir ou detalhar um projeto.
- **Projetos automáticos**: vêm das buscas diárias. A classificação é feita por palavras‑chave, então
  pode haver erros — o painel sempre mostra o link da fonte.

### O painel

- Indicadores: nº de projetos, valor anunciado em US$, empregos, concorrências vencidas.
- Gráficos clicáveis: valor por setor industrial e projetos por país (clicar filtra).
- Filtros: busca livre, país, setor, tipo (nova planta / ampliação / investimento / concorrência vencida),
  status (anunciado / em construção / em operação / contratado), período e origem.
- Tabela ordenável, exportação para CSV (abre no Excel) e links compartilháveis (os filtros ficam na URL).
- Modo claro/escuro e layout para celular.

### Setores industriais monitorados

Automotivo e autopeças · Ferroviário e mobilidade · Mineração e metalurgia · Energia e equipamentos
elétricos · Petróleo, gás e petroquímica · Química e fertilizantes · Alimentos e bebidas · Papel e celulose ·
Farmacêutico e saúde · Eletroeletrônicos e tecnologia · Aeroespacial e defesa · Materiais de construção ·
Máquinas e bens de capital · Têxtil e bens de consumo.

Países: Brasil, México, Argentina, Chile, Colômbia, Peru, Uruguai, Paraguai, Equador, Bolívia, Costa Rica,
Panamá, Rep. Dominicana e Guatemala.

## Rodar localmente

```bash
python coletor/coletar.py              # coleta todos os países e atualiza data/projetos.json
python coletor/coletar.py --paises BR MX --simular   # só testa, sem gravar
python -m http.server 8000             # depois abra http://localhost:8000
```

Só usa a biblioteca padrão do Python (3.9+); não há dependências para instalar.

## Rodar o coletor antigo no GitHub

O workflow `.github/workflows/coletor-antigo.yml` (só manual) roda o coletor por palavras‑chave e grava
`data/projetos.json`. Rode pela aba **Actions → Run workflow**.

## Personalizar

Tudo fica em `coletor/config.py`:

- `PAISES` / `PISTAS_PAIS` — países e cidades/estados usados para identificar o país.
- `BUSCAS` — termos de busca por tipo de evento, em português e espanhol.
- `SETORES` — setores industriais e as palavras que os identificam (notícia sem setor é descartada).
- `EXCLUIR` — termos de ruído a descartar.
- `CAMBIO_PARA_USD` — câmbio aproximado usado para converter valores para US$.

## Próximos passos sugeridos

- Enriquecer as notícias automáticas com um modelo de IA (extrair empresa, local e valor com mais precisão).
- Fontes adicionais: diários oficiais/portais de compras (ComprasNet, CompraNet, ChileCompra, SECOP),
  agências de promoção de investimentos (ApexBrasil, InvestChile, ProInversión) e releases das empresas.
- Alertas por e‑mail/Slack quando surgir projeto de um setor ou país de interesse.
