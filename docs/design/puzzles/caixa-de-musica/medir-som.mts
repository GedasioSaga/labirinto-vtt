// O SOM DA CAIXA DE MÚSICA, gravado offline e medido com a régua da casa (scripts/som/medidas.cjs).
// Renderiza as mesmas receitas que a tela toca (client/src/puzzles/caixaDeMusica/musica.ts), com o
// mesmo envelope do sintetizador (rampa exponencial do silêncio, -80 dB, ao pico e de volta), e grava
// um .wav de 48 kHz: o pino entrando, o pino saindo, a volta da Canção do faroleiro e o trinco da tampa.
// Medir não é ouvir: o .wav vai junto para ouvir.
//
// Uso (da raiz do repo):
//   node --experimental-strip-types docs/design/puzzles/caixa-de-musica/medir-som.mts [melodia]
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FABRICA_DA_CAIXA_DE_MUSICA, RECEITA_DO_TRINCO, SEGUNDOS_POR_PASSO, receitaDaVolta, receitaDoPino, type MelodiaDeFabrica } from '../../../../client/src/puzzles/caixaDeMusica/musica.ts'
import type { Voz } from '../../../../client/src/lib/sons/receitas.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..', '..', '..')
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

const TAXA = 48000
const SILENCIO = 1e-4
/** O volume da mesa no máximo: o pior caso para o pico. */
const VOLUME = 1

function ganho(voz: Voz, t: number): number {
  const x = t - voz.inicio
  if (x < 0 || x > voz.duracao) return 0
  const topo = voz.ataque + (voz.sustentar ?? 0)
  if (x < voz.ataque) return SILENCIO * Math.pow(voz.pico / SILENCIO, x / voz.ataque)
  if (x < topo) return voz.pico
  const queda = Math.max(1e-6, voz.duracao - topo)
  return voz.pico * Math.pow(SILENCIO / voz.pico, (x - topo) / queda)
}

/** O biquad do Web Audio (RBJ): no passa-banda o q é a largura; nos outros, ressonância em dB. */
function filtro(amostras: Float32Array, voz: Voz): Float32Array {
  const f = voz.filtro
  if (f === undefined) return amostras
  const w0 = (2 * Math.PI * f.hz) / TAXA
  const cos = Math.cos(w0)
  const q = f.tipo === 'bandpass' ? (f.q ?? 1) : Math.pow(10, (f.q ?? 0) / 20) * Math.SQRT1_2
  const alfa = Math.sin(w0) / (2 * q)
  const [b0, b1, b2] = f.tipo === 'lowpass' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : f.tipo === 'highpass' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [alfa, 0, -alfa]
  const a0 = 1 + alfa
  const a1 = -2 * cos
  const a2 = 1 - alfa
  const saida = new Float32Array(amostras.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < amostras.length; i++) {
    const x0 = amostras[i] ?? 0
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    saida[i] = y0
    x2 = x1; x1 = x0; y2 = y1; y1 = y0
  }
  return saida
}

let semente = 0x2f6b1d3
function ruido(): number {
  semente ^= semente << 13
  semente ^= semente >>> 17
  semente ^= semente << 5
  return ((semente >>> 0) / 4294967296) * 2 - 1
}

function somar(destino: Float32Array, vozes: readonly Voz[], deslocamento: number): void {
  for (const voz of vozes) {
    const inicio = Math.floor((voz.inicio + deslocamento) * TAXA)
    const n = Math.ceil(voz.duracao * TAXA)
    const fonte = new Float32Array(n)
    let fase = 0
    for (let i = 0; i < n; i++) {
      if (voz.fonte === 'ruido') fonte[i] = ruido()
      else {
        const hz = voz.hzFim === undefined ? voz.hzIni : voz.hzIni * Math.pow(voz.hzFim / voz.hzIni, i / n)
        fase += (2 * Math.PI * hz) / TAXA
        fonte[i] = voz.forma === 'sine' ? Math.sin(fase) : voz.forma === 'triangle' ? (2 / Math.PI) * Math.asin(Math.sin(fase)) : Math.sign(Math.sin(fase))
      }
    }
    const filtrada = filtro(fonte, voz)
    for (let i = 0; i < n; i++) {
      const k = inicio + i
      if (k < 0 || k >= destino.length) continue
      destino[k] = (destino[k] ?? 0) + (filtrada[i] ?? 0) * ganho(voz, voz.inicio + i / TAXA) * VOLUME * VOLUME
    }
  }
}

function wav(amostras: Float32Array): Buffer {
  const dados = Buffer.alloc(amostras.length * 2)
  for (let i = 0; i < amostras.length; i++) dados.writeInt16LE(Math.round(Math.max(-1, Math.min(1, amostras[i] ?? 0)) * 32767), i * 2)
  const cabeca = Buffer.alloc(44)
  cabeca.write('RIFF', 0); cabeca.writeUInt32LE(36 + dados.length, 4); cabeca.write('WAVE', 8)
  cabeca.write('fmt ', 12); cabeca.writeUInt32LE(16, 16); cabeca.writeUInt16LE(1, 20); cabeca.writeUInt16LE(1, 22)
  cabeca.writeUInt32LE(TAXA, 24); cabeca.writeUInt32LE(TAXA * 2, 28); cabeca.writeUInt16LE(2, 32); cabeca.writeUInt16LE(16, 34)
  cabeca.write('data', 36); cabeca.writeUInt32LE(dados.length, 40)
  return Buffer.concat([cabeca, dados])
}

const qual = (process.argv[2] ?? 'farol') as MelodiaDeFabrica
const melodia = FABRICA_DA_CAIXA_DE_MUSICA[qual]
if (melodia === undefined) throw new Error(`melodia desconhecida: ${qual}`)
const porPasso = melodia.melodia.map((nota) => (nota < 0 ? [] : [nota]))
const VOLTA_EM = 1
const duracaoDaVolta = melodia.passos * SEGUNDOS_POR_PASSO + 1.4
const TRINCO_EM = VOLTA_EM + duracaoDaVolta + 0.2
const total = new Float32Array(Math.ceil((TRINCO_EM + 0.6) * TAXA))
somar(total, receitaDoPino(true), 0)
somar(total, receitaDoPino(false), 0.4)
somar(total, receitaDaVolta(porPasso, melodia.escala), VOLTA_EM)
somar(total, RECEITA_DO_TRINCO, TRINCO_EM)

const arquivo = join(AQUI, `som-da-caixa-${qual}.wav`)
writeFileSync(arquivo, wav(total))
const m = medidas.medirTudo([total], TAXA)
const motivos = medidas.julgar(m, null)
// A envoltória: o pico de cada 0,1 s, na linha do tempo do som (a mesma da volta: um passo = 0,3 s).
const envoltoria: string[] = []
for (let t = 0; t < total.length / TAXA; t += 0.1) {
  let pico = 0
  for (let i = Math.floor(t * TAXA); i < Math.min(total.length, Math.floor((t + 0.1) * TAXA)); i++) pico = Math.max(pico, Math.abs(total[i] ?? 0))
  envoltoria.push(`${t.toFixed(1)}s ${pico > 0 ? (20 * Math.log10(pico)).toFixed(1) : '-inf'} dB`)
}
console.log(JSON.stringify({ arquivo, melodia: melodia.nome, segundos: +(total.length / TAXA).toFixed(2), medidas: m, motivos }, null, 1))
console.log(envoltoria.join(' | '))
