// OS SONS, feitos em conta: cada um é uma função que devolve as amostras. Assim o mesmo som toca na página e se mede no node.
import { sorteio } from '../conta/sorteio.js'

export const TAXA = 44100
const quadro = (s) => new Float32Array(Math.round(s * TAXA))

/** Um tom com harmônicos que some sozinho. `parciais`: [razão, força, quanto dura]. */
function sino(saida, de, base, parciais, forca, queda) {
  const i0 = Math.round(de * TAXA)
  for (const [razao, f, dura] of parciais) {
    const w = (2 * Math.PI * base * razao) / TAXA
    for (let i = i0; i < saida.length; i++) { const t = (i - i0) / TAXA; saida[i] += Math.sin(w * (i - i0)) * f * forca * Math.min(1, t * 700) * Math.exp(-t / (queda * dura)) }
  }
}
/** Batida seca: ruído filtrado que morre depressa, com um corpo grave embaixo. */
function batida(saida, de, { grave, corpo, chiado, queda, forca, semente }) {
  const r = sorteio(semente)
  const i0 = Math.round(de * TAXA)
  let baixo = 0
  for (let i = i0; i < saida.length; i++) {
    const t = (i - i0) / TAXA
    baixo += (r() * 2 - 1 - baixo) * chiado
    saida[i] += forca * Math.min(1, t * 1500) * (baixo * Math.exp(-t / queda) + corpo * Math.sin(2 * Math.PI * grave * t * (1 - t * 0.6)) * Math.exp(-t / (queda * 1.7)))
  }
}
/** Tira o degrau do fim: sem isto o corte estala. */
function acabar(saida, s = 0.02) { const n = Math.round(s * TAXA); for (let i = 0; i < n; i++) saida[saida.length - 1 - i] *= i / n; return saida }

const METAL = [[1, 0.5, 1], [2.71, 0.34, 0.6], [5.15, 0.2, 0.36], [8.4, 0.1, 0.2]]
export const SONS = {
  /** Uma moeda na outra. */
  moeda() { const s = quadro(0.34); sino(s, 0, 2350, METAL, 0.2, 0.09); sino(s, 0.052, 2790, METAL, 0.15, 0.1); return acabar(s) },
  /** Um punhado caindo na bolsa. */
  punhado() { const s = quadro(0.85); const r = sorteio(5); for (let i = 0; i < 8; i++) sino(s, i * 0.055 + r() * 0.025, 1900 + r() * 1200, METAL, 0.13 * (1 - i * 0.05), 0.085); batida(s, 0.3, { grave: 130, corpo: 0.5, chiado: 0.16, queda: 0.05, forca: 0.22, semente: 8 }); return acabar(s) },
  /** O sino da porta: dois toques. */
  porta() { const s = quadro(1.3); const P = [[1, 0.5, 1], [2.01, 0.25, 0.8], [2.98, 0.18, 0.6], [4.4, 0.1, 0.35]]; sino(s, 0, 1175, P, 0.22, 0.34); sino(s, 0.15, 1480, P, 0.18, 0.36); return acabar(s, 0.1) },
  /** A coisa pousa na madeira. */
  pousa() { const s = quadro(0.2); batida(s, 0, { grave: 165, corpo: 0.9, chiado: 0.22, queda: 0.028, forca: 0.42, semente: 3 }); return acabar(s) },
  /** A coisa sai da prateleira. */
  pega() { const s = quadro(0.13); batida(s, 0, { grave: 320, corpo: 0.4, chiado: 0.4, queda: 0.018, forca: 0.26, semente: 6 }); return acabar(s) },
  /** O martelo do leilão: duas batidas de madeira dura. */
  martelo() { const s = quadro(0.55); for (const [t, f] of [[0, 0.42], [0.17, 0.34]]) batida(s, t, { grave: 245, corpo: 1, chiado: 0.34, queda: 0.034, forca: f, semente: 12 }); return acabar(s) },
  /** Um lance na mesa. */
  lance() { const s = quadro(0.22); sino(s, 0, 740, [[1, 0.6, 1], [2, 0.2, 0.6], [3, 0.1, 0.4]], 0.22, 0.07); return acabar(s) },
  /** A vela apaga: um sopro. */
  apaga() { const s = quadro(0.5); const r = sorteio(9); let b = 0; for (let i = 0; i < s.length; i++) { const t = i / TAXA; b += (r() * 2 - 1 - b) * (0.12 + 0.25 * Math.exp(-t * 9)); s[i] = b * 0.5 * Math.min(1, t * 24) * Math.exp(-t / 0.11) } return acabar(s) },
  /** A recusa: a tampa do caixa que fecha seco. */
  recusa() { const s = quadro(0.36); batida(s, 0, { grave: 92, corpo: 1.2, chiado: 0.13, queda: 0.06, forca: 0.4, semente: 21 }); return acabar(s) },
  /** A sineta do balcão: um toque claro e curto. */
  sineta() { const s = quadro(0.95); sino(s, 0, 1568, [[1, 0.5, 1], [2.76, 0.22, 0.55], [5.4, 0.12, 0.3]], 0.2, 0.26); return acabar(s, 0.1) },
  /** O carimbo no papel: uma pancada fofa e a mola voltando. */
  carimbo() { const s = quadro(0.3); batida(s, 0, { grave: 118, corpo: 1.1, chiado: 0.3, queda: 0.035, forca: 0.46, semente: 31 }); batida(s, 0.11, { grave: 410, corpo: 0.3, chiado: 0.5, queda: 0.012, forca: 0.14, semente: 32 }); return acabar(s) },
}

/** Toca na página. As ondas e a saída de áudio ficam prontas na folga, depois de abrir: feitas no primeiro clique, travavam a mão dela. */
export function criarSom() {
  const VOLUME = 0.55
  let contexto = null
  const prontos = new Map()
  function pronto(nome) {
    if (!prontos.has(nome)) {
      const amostras = SONS[nome]()
      const b = new AudioBuffer({ length: amostras.length, sampleRate: TAXA, numberOfChannels: 1 })
      b.copyToChannel(amostras, 0)
      prontos.set(nome, b)
    }
    return prontos.get(nome)
  }
  const faltam = Object.keys(SONS)
  requestIdleCallback(function adiantar() {
    if (faltam.length) pronto(faltam.shift())
    else { contexto = new AudioContext(); return }
    requestIdleCallback(adiantar)
  })
  const som = {
    mudo: false,
    tocar(nome, forca = 1) {
      if (som.mudo || document.hidden || contexto === null || !navigator.userActivation.hasBeenActive) return
      // O navegador só solta o som depois do primeiro gesto dela.
      if (contexto.state === 'suspended') contexto.resume()
      const fonte = contexto.createBufferSource()
      const volume = contexto.createGain()
      fonte.buffer = pronto(nome)
      volume.gain.value = VOLUME * forca
      fonte.connect(volume).connect(contexto.destination)
      fonte.start()
    },
  }
  return som
}
