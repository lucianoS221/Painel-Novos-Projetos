// Gera mobile/www/mapa-dados.js: contornos dos países da América Latina (Natural Earth 1:50m via world-atlas), já projetados em SVG.
const topo = require('world-atlas/countries-50m.json') // npm i --no-save world-atlas topojson-client; node scripts/gerar-mapa.js www/mapa-dados.js;
const { feature } = require('topojson-client');
const fs = require('fs');
const B = { lon0: -118, lon1: -33, lat0: -56, lat1: 33 };
const K = 10, cosk = Math.cos((-12 * Math.PI) / 180); // equiretangular com correção na latitude média
const px = (lon) => (lon - B.lon0) * K * cosk, py = (lat) => (B.lat1 - lat) * K;
const W = Math.round(px(B.lon1)), H = Math.round(py(B.lat0));
const fc = feature(topo, topo.objects.countries);
const paises = [];
for (const f of fc.features) {
  const polys = f.geometry ? (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []) : [];
  let d = '';
  for (const poly of polys) for (const ring of poly) {
    if (!ring.some(([lo, la]) => lo > B.lon0 - 2 && lo < B.lon1 + 2 && la > B.lat0 - 2 && la < B.lat1 + 2)) continue;
    let prev = '', seg = '';
    for (const [lo, la] of ring) { const p = `${Math.round(px(lo))},${Math.round(py(la))}`; if (p !== prev) { seg += (seg ? 'L' : 'M') + p; prev = p; } }
    if (seg.split('L').length > 3) d += seg + 'Z';
  }
  if (d) paises.push({ n: f.properties.name, d });
}
const out = `/* Gerado por mobile/scripts/gerar-mapa.js a partir de world-atlas (Natural Earth, domínio público). Não editar à mão. */\nwindow.MAPA = ${JSON.stringify({ w: W, h: H, lon0: B.lon0, lat1: B.lat1, k: K, cosk: +cosk.toFixed(6), paises })};\n`;
fs.writeFileSync(process.argv[2], out);
console.log(W, H, paises.length, (out.length / 1024).toFixed(0) + ' KB', paises.map((p) => p.n).join(', '));
