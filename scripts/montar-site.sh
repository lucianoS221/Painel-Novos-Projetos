#!/usr/bin/env bash
# Monta o app na pasta "site/" (usado pelo GitHub Pages e pelo Cloudflare Pages).
# Os dados vão junto com o app, então ele funciona mesmo com o repositório privado.
set -euo pipefail
rm -rf site
mkdir -p site/data
cp -r mobile/www/. site/
cp data/app.json site/dados.json
cp data/app.json site/data/app.json
echo "Site montado em site/ ($(du -sh site | cut -f1))."
