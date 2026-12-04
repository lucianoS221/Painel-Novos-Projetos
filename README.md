# Painel de Novos Projetos Industriais — América Latina

Painel que reúne **novas plantas, ampliações, novos investimentos e concorrências vencidas por fabricantes**
na América Latina, sempre vinculados a um **setor industrial**.

![Prévia](docs/previa.png)

## Aplicativo (versão principal)

O painel em uso fica num aplicativo Claude: **https://claude.ai/artifact/Wwnbpg674qd6WSvu2ZWmUh**

- Filtros por país, segmento industrial, tipo, status, período e busca livre.
- Cada projeto mostra a planta, o local, o valor, o início de operação e **quem fornece o quê**
  (vários fornecedores por projeto, incluindo concorrentes que perderam).
- Aba **Fornecedores e vencedores**: ranking de empresas e lista de todos os contratos.
- Uma tarefa agendada pesquisa novos projetos **todo dia às 05:47 (Brasília)** e grava no app.

O app é privado até ser compartilhado pelo menu **Share**. O site estático abaixo (GitHub Pages)
continua disponível como alternativa.

## Como funciona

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

## Publicar e atualizar automaticamente

1. No GitHub, vá em **Settings → Pages** e escolha **Source: GitHub Actions**.
2. Faça merge na branch `main`.
3. O workflow `.github/workflows/atualizar-painel.yml` roda todo dia às 06:17 (Brasília), grava os
   novos projetos em `data/projetos.json` e publica o painel no GitHub Pages.
   Também dá para rodar na hora pela aba **Actions → Atualizar painel de projetos → Run workflow**.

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
