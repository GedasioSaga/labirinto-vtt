// Prova do teste SEM BORDA RETA (pistola-girassol.test.ts): mede a borda dura da tinta na v1 e na v2
// com a MESMA régua (bordaDura, da v2) e mostra que a v1 reprova e a v2 passa.
//   v1: a fonte do backup em %USERPROFILE%\Animações\saida\pistola-girassol-v1\fonte\ (só leitura). O mapa
//       dela precisa de canvas, então é calculado no Edge (Playwright). Camadas medidas: base (R) e cor (G).
//   v2: o mapa analítico do módulo atual (sem canvas), em Node.
// Rodar da raiz do repo: node docs/design/pistola-girassol/prova-borda-v1.cjs
// Grava %USERPROFILE%\Animações\saida\pistola-girassol\borda.json com os números.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')

const RAIZ = path.resolve(__dirname, '..', '..', '..')
const LOGO = path.join(RAIZ, 'client', 'src', 'animacoes', 'logo').split(path.sep).join('/')
const V1 = path.join(os.homedir(), 'Animações', 'saida', 'pistola-girassol-v1', 'fonte', 'pistola-girassol.ts')
const SAIDA = path.join(os.homedir(), 'Animações', 'saida', 'pistola-girassol', 'borda.json')
const L = 1024
const N = L * L
/** As janelas de codificação do mapa da v1 (JANELAS_DO_MAPA dela): R = base, G = cor. */
const JANELAS_V1 = { base: [0.55, 2.45], cor: [1.95, 4.25] }
const FRACOES = [0.1, 0.25, 0.5, 0.75, 0.9]
/** Os mesmos limites do teste. */
const BORDA_DURA_MAXIMA = 0.04
const BORDA_DURA_MEDIA_MAXIMA = 0.02

const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))

function moduloDaV2() {
  const saida = path.join(os.tmpdir(), `pistola-v2-${process.pid}.cjs`)
  esbuild.buildSync({
    stdin: { contents: `export { mapaDoEmblema, bordaDura } from '${LOGO}/pistola-girassol.ts'`, resolveDir: LOGO, sourcefile: 'v2.js', loader: 'js' },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    outfile: saida,
    logLevel: 'error',
  })
  try {
    return require(saida)
  } finally {
    fs.rmSync(saida, { force: true })
  }
}

async function mapaDaV1() {
  // A v1 não exportava o mapa dos objetos: o pacote acrescenta o export, sem tocar no arquivo do backup.
  const fonte = fs.readFileSync(V1, 'utf8') + '\nexport { mapaDosObjetos }\n'
  const pacote = esbuild.buildSync({
    stdin: { contents: fonte, resolveDir: LOGO, sourcefile: 'v1.ts', loader: 'ts' },
    bundle: true,
    format: 'iife',
    globalName: 'V1',
    target: 'es2020',
    charset: 'utf8',
    write: false,
    logLevel: 'error',
  })
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage()
    await pagina.setContent('<!doctype html><meta charset="utf-8"><body></body>')
    await pagina.addScriptTag({ content: pacote.outputFiles[0].text })
    const b64 = await pagina.evaluate((L) => {
      const mapa = window.V1.calcularMapaDoEmblema(L)
      const objetos = window.V1.mapaDosObjetos(L)
      const tudo = new Uint8Array(mapa.length + objetos.length)
      tudo.set(mapa, 0)
      tudo.set(objetos, mapa.length)
      let s = ''
      for (let i = 0; i < tudo.length; i += 0x8000) s += String.fromCharCode.apply(null, tudo.subarray(i, i + 0x8000))
      return btoa(s)
    }, L)
    const bytes = new Uint8Array(Buffer.from(b64, 'base64'))
    const objeto = bytes.slice(N * 4, N * 5)
    const camada = (canal, j) => {
      const t = new Float32Array(N).fill(Infinity)
      for (let i = 0; i < N; i++) if (objeto[i]) t[i] = j[0] + (bytes[i * 4 + canal] / 255) * (j[1] - j[0])
      return t
    }
    return { objeto, base: camada(0, JANELAS_V1.base), cor: camada(1, JANELAS_V1.cor) }
  } finally {
    await navegador.close()
  }
}

function medir(bordaDura, tempo, objeto, k) {
  const lista = []
  for (let i = 0; i < N; i++) if (objeto[i] === k && Number.isFinite(tempo[i])) lista.push(tempo[i])
  lista.sort((a, b) => a - b)
  const valores = FRACOES.map((f) => bordaDura(tempo, objeto, L, k, lista[Math.floor(f * (lista.length - 1))]))
  const media = valores.reduce((s, v) => s + v, 0) / valores.length
  const maximo = Math.max(...valores)
  return { valores: valores.map((v) => +v.toFixed(4)), media: +media.toFixed(4), maximo: +maximo.toFixed(4), passa: media <= BORDA_DURA_MEDIA_MAXIMA && maximo <= BORDA_DURA_MAXIMA }
}

async function main() {
  const v2 = moduloDaV2()
  const antes = await mapaDaV1()
  const depois = v2.mapaDoEmblema(L)
  const resultado = { limites: { BORDA_DURA_MAXIMA, BORDA_DURA_MEDIA_MAXIMA }, fracoes: FRACOES, v1: {}, v2: {} }
  for (const [k, nome] of [
    [1, 'arma'],
    [2, 'girassol'],
  ]) {
    resultado.v1[`${nome} (base)`] = medir(v2.bordaDura, antes.base, antes.objeto, k)
    resultado.v1[`${nome} (cor)`] = medir(v2.bordaDura, antes.cor, antes.objeto, k)
    resultado.v2[nome] = medir(v2.bordaDura, depois.tempo, depois.objeto, k)
  }
  resultado.v1Reprova = Object.values(resultado.v1).every((m) => !m.passa)
  resultado.v2Passa = Object.values(resultado.v2).every((m) => m.passa)
  fs.mkdirSync(path.dirname(SAIDA), { recursive: true })
  fs.writeFileSync(SAIDA, JSON.stringify(resultado, null, 2) + '\n')
  console.log(JSON.stringify(resultado, null, 2))
  if (!resultado.v1Reprova || !resultado.v2Passa) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
