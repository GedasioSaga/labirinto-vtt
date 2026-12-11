// Gera a logo parada da bandana a partir do MESMO desenho da cena animada
// (client/src/animacoes/logo/forja-bandana.ts: caminhoDaFaixa, caminhoDaCruz e caminhoDasDobras):
//   bandana.svg  viewBox quadrado, faixa curvada com nó e pontas soltas, uma cor (preto); a cruz é
//                separada do tecido por um contorno vazado (máscara) e as dobras são cortes finos
//   bandana.png  1024 x 1024, fundo transparente
// e copia os dois para %USERPROFILE%\Animações\logo\. Usa lerDesenho, renderizar e gravar de
// docs/design/logo-forja/desenhar.cjs.
// Rodar da raiz do repo: node docs/design/logo-bandana/desenhar.cjs [--folha <arquivo.png>]
'use strict'
const { lerDesenho, gravar } = require('../logo-forja/desenhar.cjs')

const montarSvg = (f) => {
  const [x, y, w, h] = f.VIEWBOX_DA_BANDANA.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f.VIEWBOX_DA_BANDANA}" role="img" aria-label="Bandana com uma cruz no meio, nó e pontas soltas">
  <title>Bandana</title>
  <defs>
    <mask id="recorte" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>
      <path fill="#000" stroke="#000" stroke-width="${2 * f.FOLGA_DA_CRUZ}" stroke-linejoin="round" d="${f.caminhoDaCruz()}"/>
      <path fill="none" stroke="#000" stroke-width="${f.LARGURA_DA_DOBRA}" stroke-linecap="round" d="${f.caminhoDasDobras()}"/>
    </mask>
  </defs>
  <path fill="${f.COR_DA_MARCA}" mask="url(#recorte)" d="${f.caminhoDaFaixa()}"/>
  <path fill="${f.COR_DA_MARCA}" d="${f.caminhoDaCruz()}"/>
</svg>
`
}

gravar(__dirname, 'bandana', montarSvg(lerDesenho())).catch((erro) => {
  console.error(erro)
  process.exit(1)
})
