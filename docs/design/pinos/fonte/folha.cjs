// As folhas de prova sem navegador: o mesmo desenho da página, em SVG, virado em JPG. Rodar da raiz do repositório:
//   node docs/design/pinos/fonte/folha.cjs <pasta> formas|materiais|icones
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const sharp = require(path.join(RAIZ, 'node_modules', 'sharp'))
const trazer = (nome) => import(pathToFileURL(path.join(__dirname, nome)).href)
const grupo = (x, y, s) => ({ t: 'g', x, y, giro: 0, ex: s, ey: s, px: 0, py: 0, op: 1 })
const letreiro = (x, y, texto, tam = 22, meio = true) => `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="${tam}" fill="#f1e4c4"${meio ? ' text-anchor="middle"' : ''}>${texto}</text>`
/** No lugar da foto do mestre, um retalho de céu e morro. */
const semFoto = (passos) => passos.flatMap((p) => (p.t !== 'foto' ? [p] : [{ ...grupo(0, 0, 1), corta: p.d }, { t: 'c', d: 'M-60 -130H70V60H-60Z', tinta: '#8fb4c4', op: 1, borrao: 0 }, { t: 'c', d: `M-60 ${p.caixa[1] + p.caixa[3] * 0.62}Q0 ${p.caixa[1] + p.caixa[3] * 0.3} 70 ${p.caixa[1] + p.caixa[3] * 0.7}V60H-60Z`, tinta: '#6f8f5c', op: 1, borrao: 0 }, { t: 'f' }]))

async function main() {
  const [pasta, qual = 'formas'] = process.argv.slice(2)
  const [{ FORMAS, MATERIAIS, CORES, pintarPino, pintarIcone }, { emSvg, criarPena }, { ICONES, IDS_DE_ICONE }] = await Promise.all(['arte/pinos.js', '../../vendedor/fonte/arte/pena.js', 'arte/icones.js'].map(trazer))
  const alto = (f) => (FORMAS[f].emPe ? 40 : -6)
  let [passos, textos, w, h] = [[], '', 0, 0]
  if (qual === 'formas') {
    const ex = [['alfinete', '#d59a3a', 'esmalte', 'exclamacao'], ['placa', '#a94a40', 'madeira', 'caveira'], ['bandeira', '#4d8a93', 'madeira', 'passagem'], ['lacre', '#8a4a63', 'esmalte', 'pergaminho'], ['cristal', '#4f6f9c', 'esmalte', 'nota'], ['papel', '#4f6f9c', 'esmalte', 'lupa'], ['runa', '#a94a40', 'pedra', 'espadas'], ['moeda', '#d59a3a', 'latao', 'bau'], ['brilho', '#d59a3a', 'esmalte', 'estrela']];
    [w, h] = [9 * 190, 560]
    ex.forEach(([forma, cor, material, icone], i) => {
      const x = 95 + i * 190
      passos.push(grupo(x, 130 + alto(forma) * 1.4, 1.35), ...pintarPino({ forma, cor, material, icone }), { t: 'f' }, grupo(x, 400 + alto(forma) * 1.4, 1.35), ...semFoto(pintarPino({ forma, cor: CORES[(i * 5 + 2) % 12], material, icone, foto: true })), { t: 'f' })
      textos += letreiro(x, 255, FORMAS[forma].nome)
    })
    textos += letreiro(20, 540, 'Em cima, com ícone. Embaixo, com uma imagem do mestre na cabeça.', 20, false)
  }
  if (qual === 'materiais') {
    const [fs_, ms] = [Object.keys(FORMAS), Object.keys(MATERIAIS)];
    [w, h] = [fs_.length * 150 + 130, ms.length * 190 + 20]
    ms.forEach((material, j) => { textos += letreiro(14, 110 + j * 190, MATERIAIS[material].nome, 22, false); fs_.forEach((forma, i) => passos.push(grupo(205 + i * 150, 110 + j * 190 + alto(forma) * 1.1, 1.05), ...pintarPino({ forma, cor: CORES[(i + j * 3) % 12], material, icone: IDS_DE_ICONE[(i * 7 + j * 11) % IDS_DE_ICONE.length] }), { t: 'f' })) })
  }
  if (qual === 'icones') {
    const col = 12;
    [w, h] = [col * 118 + 20, Math.ceil(IDS_DE_ICONE.length / col) * 132 + 16]
    const p = criarPena()
    IDS_DE_ICONE.forEach((id, i) => { const [x, y] = [69 + (i % col) * 118, 58 + Math.floor(i / col) * 132]; pintarIcone(p, id, x, y, 66, '#f3e6c6', '#241b13'); textos += letreiro(x, y + 58, ICONES[id].n, 15) })
    passos = p.passos
  }
  fs.mkdirSync(pasta, { recursive: true })
  const fundo = qual === 'icones' ? '#241b13' : '#6f8257'
  const saida = path.join(pasta, `folha-${qual}.jpg`)
  await sharp(Buffer.from(emSvg(passos, w, h, `<rect width="${w}" height="${h}" fill="${fundo}"/>${textos}`)), { unlimited: true }).jpeg({ quality: 88 }).toFile(saida)
  console.log(saida, IDS_DE_ICONE.length, 'ícones')
}
main().catch((e) => { console.error(e); process.exit(1) })
