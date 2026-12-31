/** OS SONS DA LOJA, feitos em conta: cada um é uma função que devolve as amostras. Quem os faz é o pintor de fundo, nunca a página. */
import { sorteio } from '../../regras/loja/sorteio'
import type { NomeDoSom } from './pedidos'

const TAXA = 44100
const quadro = (s: number): Float32Array => new Float32Array(Math.round(s * TAXA))
type Parciais = readonly (readonly [razao: number, forca: number, dura: number])[]

/** Um tom com harmônicos que some sozinho. */
function sino(saida: Float32Array, de: number, base: number, parciais: Parciais, forca: number, queda: number): void {
  const i0 = Math.round(de * TAXA)
  for (const [razao, f, dura] of parciais) {
    const w = (2 * Math.PI * base * razao) / TAXA
    for (let i = i0; i < saida.length; i++) {
      const t = (i - i0) / TAXA
      saida[i] += Math.sin(w * (i - i0)) * f * forca * Math.min(1, t * 700) * Math.exp(-t / (queda * dura))
    }
  }
}
/** Batida seca: ruído filtrado que morre depressa, com um corpo grave embaixo. */
function batida(saida: Float32Array, de: number, { grave, corpo, chiado, queda, forca, semente }: Record<'grave' | 'corpo' | 'chiado' | 'queda' | 'forca' | 'semente', number>): void {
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
function acabar(saida: Float32Array, s = 0.02): Float32Array {
  const n = Math.round(s * TAXA)
  for (let i = 0; i < n; i++) saida[saida.length - 1 - i] *= i / n
  return saida
}

const METAL: Parciais = [[1, 0.5, 1], [2.71, 0.34, 0.6], [5.15, 0.2, 0.36], [8.4, 0.1, 0.2]]
const PORTA: Parciais = [[1, 0.5, 1], [2.01, 0.25, 0.8], [2.98, 0.18, 0.6], [4.4, 0.1, 0.35]]
const SINETA: Parciais = [[1, 0.5, 1], [2.76, 0.22, 0.55], [5.4, 0.12, 0.3]]
const SONS: Readonly<Record<NomeDoSom, () => Float32Array>> = {
  /** Uma moeda na outra. */
  moeda() { const s = quadro(0.34); sino(s, 0, 2350, METAL, 0.2, 0.09); sino(s, 0.052, 2790, METAL, 0.15, 0.1); return acabar(s) },
  /** Um punhado caindo na bolsa. */
  punhado() { const s = quadro(0.85); const r = sorteio(5); for (let i = 0; i < 8; i++) sino(s, i * 0.055 + r() * 0.025, 1900 + r() * 1200, METAL, 0.13 * (1 - i * 0.05), 0.085); batida(s, 0.3, { grave: 130, corpo: 0.5, chiado: 0.16, queda: 0.05, forca: 0.22, semente: 8 }); return acabar(s) },
  /** O sino da porta: dois toques. */
  porta() { const s = quadro(1.3); sino(s, 0, 1175, PORTA, 0.22, 0.34); sino(s, 0.15, 1480, PORTA, 0.18, 0.36); return acabar(s, 0.1) },
  /** A coisa pousa na madeira. */
  pousa() { const s = quadro(0.2); batida(s, 0, { grave: 165, corpo: 0.9, chiado: 0.22, queda: 0.028, forca: 0.42, semente: 3 }); return acabar(s) },
  /** A coisa sai da prateleira. */
  pega() { const s = quadro(0.13); batida(s, 0, { grave: 320, corpo: 0.4, chiado: 0.4, queda: 0.018, forca: 0.26, semente: 6 }); return acabar(s) },
  /** A vela apaga: um sopro. */
  apaga() { const s = quadro(0.5); const r = sorteio(9); let b = 0; for (let i = 0; i < s.length; i++) { const t = i / TAXA; b += (r() * 2 - 1 - b) * (0.12 + 0.25 * Math.exp(-t * 9)); s[i] = b * 0.5 * Math.min(1, t * 24) * Math.exp(-t / 0.11) } return acabar(s) },
  /** A recusa: a tampa do caixa que fecha seco. */
  recusa() { const s = quadro(0.36); batida(s, 0, { grave: 92, corpo: 1.2, chiado: 0.13, queda: 0.06, forca: 0.4, semente: 21 }); return acabar(s) },
  /** A sineta do balcão: um toque claro e curto. */
  sineta() { const s = quadro(0.95); sino(s, 0, 1568, SINETA, 0.2, 0.26); return acabar(s, 0.1) },
  /** O martelo do leilão: duas pancadas secas na madeira, a segunda mais leve. */
  martelo() { const s = quadro(0.62); batida(s, 0, { grave: 148, corpo: 1.3, chiado: 0.34, queda: 0.05, forca: 0.5, semente: 41 }); batida(s, 0.24, { grave: 160, corpo: 1.1, chiado: 0.3, queda: 0.045, forca: 0.32, semente: 42 }); return acabar(s, 0.05) },
  /** O carimbo no papel: uma pancada fofa e a mola voltando. */
  carimbo() { const s = quadro(0.3); batida(s, 0, { grave: 118, corpo: 1.1, chiado: 0.3, queda: 0.035, forca: 0.46, semente: 31 }); batida(s, 0.11, { grave: 410, corpo: 0.3, chiado: 0.5, queda: 0.012, forca: 0.14, semente: 32 }); return acabar(s) },
}

const CABECALHO = 44
/** O som num arquivo WAV de 16 bits: assim a página o toca por um elemento de áudio, sem abrir uma saída de som própria. */
export function ondaDe(nome: NomeDoSom): Blob {
  const amostras = SONS[nome]()
  const dados = new DataView(new ArrayBuffer(CABECALHO + amostras.length * 2))
  const escrever = (onde: number, texto: string): void => [...texto].forEach((letra, i) => dados.setUint8(onde + i, letra.charCodeAt(0)))
  escrever(0, 'RIFF')
  dados.setUint32(4, CABECALHO - 8 + amostras.length * 2, true)
  escrever(8, 'WAVEfmt ')
  dados.setUint32(16, 16, true)
  dados.setUint16(20, 1, true)
  dados.setUint16(22, 1, true)
  dados.setUint32(24, TAXA, true)
  dados.setUint32(28, TAXA * 2, true)
  dados.setUint16(32, 2, true)
  dados.setUint16(34, 16, true)
  escrever(36, 'data')
  dados.setUint32(40, amostras.length * 2, true)
  amostras.forEach((v, i) => dados.setInt16(CABECALHO + i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true))
  return new Blob([dados.buffer], { type: 'audio/wav' })
}
