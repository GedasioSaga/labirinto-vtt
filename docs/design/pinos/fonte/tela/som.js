// OS SONS, feitos em conta: cada um devolve as amostras. Assim o mesmo som toca na página e se mede no node (fonte/ouvir.cjs).
import { sorteio } from '../../../vendedor/fonte/conta/sorteio.js'

export const TAXA = 44100
const quadro = (s) => new Float32Array(Math.round(s * TAXA))
/** Um tom com harmônicos que some sozinho. `parciais`: [razão, força, quanto dura]. */
function sino(saida, de, base, parciais, forca, queda) {
  const i0 = Math.round(de * TAXA)
  for (const [razao, f, dura] of parciais) {
    const w = (2 * Math.PI * base * razao) / TAXA
    for (let i = i0; i < saida.length; i++) { const t = (i - i0) / TAXA; saida[i] += Math.sin(w * (i - i0)) * f * forca * Math.min(1, t * 600) * Math.exp(-t / (queda * dura)) }
  }
}
/** Batida: ruído abafado que morre depressa, com um corpo grave embaixo. */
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
/** Sopro: ruído com volume desenhado. `abre(t)` diz o quanto passa de agudo. */
function sopro(saida, semente, forca, volume, abre) {
  const r = sorteio(semente)
  let [a, b] = [0, 0]
  for (let i = 0; i < saida.length; i++) { const t = i / TAXA; const k = abre(t); a += (r() * 2 - 1 - a) * k; b += (a - b) * k; saida[i] += (a - b * 0.6) * forca * volume(t) }
}
function acabar(saida, s = 0.02) { const n = Math.round(s * TAXA); for (let i = 0; i < n; i++) saida[saida.length - 1 - i] *= i / n; return saida }

const METAL = [[1, 0.5, 1], [2.71, 0.34, 0.6], [5.15, 0.2, 0.36], [8.4, 0.1, 0.2]]
const CLARO = [[1, 0.55, 1], [2.76, 0.2, 0.55], [5.4, 0.1, 0.3]]
export const SONS = {
  /** O pino entra na madeira: pancada curta e um tinido bem baixo. */
  crava() { const s = quadro(0.3); batida(s, 0, { grave: 150, corpo: 0.95, chiado: 0.26, queda: 0.026, forca: 0.44, semente: 3 }); sino(s, 0.004, 2100, METAL, 0.045, 0.05); return acabar(s) },
  /** O pino sai. */
  tira() { const s = quadro(0.14); batida(s, 0, { grave: 330, corpo: 0.5, chiado: 0.42, queda: 0.016, forca: 0.26, semente: 6 }); return acabar(s) },
  /** O papel se abre. */
  papel() { const s = quadro(0.26); sopro(s, 14, 0.62, (t) => Math.min(1, t * 60) * Math.exp(-t / 0.05) + 0.5 * Math.exp(-(((t - 0.1) / 0.022) ** 2)), () => 0.55); return acabar(s) },
  /** Achou alguma coisa: três notas subindo. */
  achou() { const s = quadro(1.1); [[0, 784], [0.09, 988], [0.18, 1319]].forEach(([t, f]) => sino(s, t, f, CLARO, 0.17, 0.24)); return acabar(s, 0.1) },
  sino() { const s = quadro(2); sino(s, 0, 523, [[1, 0.5, 1], [2.01, 0.28, 0.8], [2.98, 0.2, 0.55], [4.42, 0.12, 0.35], [5.4, 0.06, 0.2]], 0.3, 0.6); return acabar(s, 0.2) },
  porta() {
    const s = quadro(0.9)
    // O rangido: um dente de serra que escorrega, com o volume aos soluços.
    let fase = 0
    for (let i = 0; i < 0.62 * TAXA; i++) { const t = i / TAXA; const f = 96 + 60 * Math.sin(t * 7) + 90 * t; fase += f / TAXA; s[i] += (2 * (fase % 1) - 1) * 0.055 * (0.5 + 0.5 * Math.sin(t * 41)) ** 2 * Math.min(1, t * 20) * Math.min(1, (0.62 - t) * 9) }
    batida(s, 0.62, { grave: 88, corpo: 1.1, chiado: 0.12, queda: 0.055, forca: 0.36, semente: 21 })
    return acabar(s)
  },
  moeda() { const s = quadro(0.75); const r = sorteio(5); for (let i = 0; i < 6; i++) sino(s, i * 0.058 + r() * 0.025, 1900 + r() * 1200, METAL, 0.13 * (1 - i * 0.07), 0.085); return acabar(s) },
  sussurro() { const s = quadro(1.5); sopro(s, 77, 1.1, (t) => 0.42 * Math.sin(Math.min(1, t / 1.5) * Math.PI) * (0.55 + 0.45 * Math.sin(t * 17 + Math.sin(t * 5) * 2)), (t) => 0.2 + 0.1 * Math.sin(t * 23)); return acabar(s, 0.2) },
  trovao() { const s = quadro(1.9); batida(s, 0, { grave: 46, corpo: 0.9, chiado: 0.05, queda: 0.34, forca: 0.75, semente: 41 }); batida(s, 0.13, { grave: 38, corpo: 0.7, chiado: 0.03, queda: 0.5, forca: 0.6, semente: 42 }); return acabar(s, 0.3) },
  /** Chamar o grupo: dois toques. */
  chama() { const s = quadro(0.7); sino(s, 0, 880, CLARO, 0.2, 0.14); sino(s, 0.13, 1175, CLARO, 0.2, 0.18); return acabar(s, 0.08) },
  /** O carimbo de resolvido. */
  carimbo() { const s = quadro(0.26); batida(s, 0, { grave: 118, corpo: 1.1, chiado: 0.3, queda: 0.034, forca: 0.44, semente: 31 }); return acabar(s) },
  /** Trancado: o trinco bate e volta. */
  trancado() { const s = quadro(0.3); batida(s, 0, { grave: 210, corpo: 0.7, chiado: 0.3, queda: 0.02, forca: 0.32, semente: 51 }); batida(s, 0.09, { grave: 170, corpo: 0.7, chiado: 0.3, queda: 0.022, forca: 0.26, semente: 52 }); return acabar(s) },
}

/** Toca na página. As ondas ficam prontas na folga, depois de abrir: feitas no primeiro clique, travavam a mão. */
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
      if (som.mudo || document.hidden || contexto === null || !navigator.userActivation.hasBeenActive || !SONS[nome]) return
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
