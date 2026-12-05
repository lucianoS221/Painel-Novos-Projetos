# Painel de Novos Projetos Industriais — América Latina

Painel que reúne **novas plantas, ampliações, novos investimentos e concorrências vencidas por fabricantes**
na América Latina, sempre vinculados a um **setor industrial**.

![Prévia](docs/previa.png)

## Aplicativo (iPhone e navegador)

No Safari do iPhone, abra **https://lucianos221.github.io/Painel-Novos-Projetos/** e toque em
**Compartilhar → Adicionar à Tela de Início**. O ícone abre como app, em tela cheia. O mesmo link funciona
no navegador do computador.

O app tem as mesmas funções do painel:

- Acompanha projetos com notícias nos **últimos 24 meses**, com selo de checagem (verificado / em verificação).
- Filtros de **várias opções ao mesmo tempo**: país, **estado do projeto**, segmento, tipo, status e
  **estado da unidade do fornecedor** (ex.: Andritz — Curitiba/PR nos projetos de celulose, Pomerode/SC no de ração).
- Valores em **US$** por padrão, com o botão **R$** para converter tudo para reais (câmbio aproximado); o valor original, na moeda do projeto, aparece logo abaixo.
- **Contatos** de cada projeto: canais oficiais, pessoas citadas publicamente (com a fonte), atalhos de busca no
  LinkedIn e "Meus contatos" (guardados só no aparelho).
- Mapa, salvos e notas, novidades, linha do tempo e exportação para planilha (CSV).

O código fica em `mobile/www/`. O workflow `.github/workflows/app.yml` publica o app no GitHub Pages a cada
mudança no código ou nos dados.

## Onde ficam os dados

Tudo fica em **`data/app.json`** neste repositório. O app baixa esse arquivo ao abrir (no máximo a cada 6 h)
ou no botão ⟳, guarda no aparelho (funciona sem internet) e marca os projetos "Novo".

## Pesquisa automática

Há duas formas de manter a base atualizada. As duas leem e gravam só `data/app.json` (commit com `[dados]`),
com as mesmas regras: checagem de cada projeto (2 fontes independentes ou 1 fonte primária), resgate dos últimos
24 meses, fornecedores e contatos públicos (sem dados pessoais nem LinkedIn).

### 1. No GitHub, com a API do Claude (independente da conta do Claude)

Script `pesquisa/pesquisar.py`, rodado pelo workflow `.github/workflows/pesquisa.yml`
(a cada 3 dias às 05:47 de Brasília; também dá para rodar na hora em **Actions → Pesquisa automática → Run workflow**).

Para ligar:

1. Crie uma chave em **https://platform.claude.com** (API Keys). O uso é cobrado à parte, por consumo.
2. No GitHub: **Settings → Secrets and variables → Actions → New repository secret**, nome
   `ANTHROPIC_API_KEY`, cole a chave.

Sem a chave o workflow não faz nada. Ajustes opcionais na aba **Variables** da mesma tela:

| Variável | Padrão | O que faz |
|---|---|---|
| `MODELO` | `claude-opus-5-5` | `claude-sonnet-5-5` custa cerca de metade |
| `ESFORCO` | `medium` | `low` gasta menos, `high` pesquisa mais a fundo |
| `ORCAMENTO_USD` | `8` | teto de gasto por rodada; ao atingir, grava o que já fez e para |
| `MAX_NOVOS` / `MAX_RECHECAR` / `MAX_CONTATOS` | `6` / `7` / `5` | limites por rodada |

Cada rodada registra o gasto estimado no histórico (`atualizacoes[].custo_usd`) e no resumo do job.
Para rodar uma vez por semana em vez de a cada 3 dias, troque o `cron` no workflow por `"47 8 * * 1"`.

### 2. Tarefa agendada do Claude (Claude Code na web)

A tarefa só precisa dizer *"Siga o arquivo pesquisa/INSTRUCOES-CLAUDE.md do repositório"*. O roteiro completo
está nesse arquivo; para mudar o que a pesquisa faz, edite o arquivo.

### Painel no Claude (antigo)

O painel **https://claude.ai/artifact/Wwnbpg674qd6WSvu2ZWmUh** tinha a base original. Com a pesquisa
gravando direto em `data/app.json`, ele deixa de ser atualizado; use o app (que também abre no computador).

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
