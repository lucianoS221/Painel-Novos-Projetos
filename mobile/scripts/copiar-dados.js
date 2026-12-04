// Copia o retrato atual dos dados (data/app.json) para dentro do app,
// para ele abrir com conteúdo mesmo sem internet na primeira vez.
const fs = require('fs');
const path = require('path');
const origem = path.join(__dirname, '..', '..', 'data', 'app.json');
const destino = path.join(__dirname, '..', 'www', 'dados.json');
fs.copyFileSync(origem, destino);
console.log('dados.json atualizado a partir de data/app.json');
