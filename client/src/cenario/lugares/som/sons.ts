// UM SOM POR ANIMAÇÃO. A animação diz o que soa e em que instante (`sons`); aqui mora como cada coisa soa, a sala dela e o acerto de volume.
import { REPOUSO, type IdDoLugar, type OpcoesDaCena } from '../dados'
import { duracaoDe } from '../motor/encenar'
import type { Partitura } from '../motor/tipos'
import { TAXA, batida, corda, estalos, rangido, sala, sino, sopro, type Pista } from './instrumentos'
import { forcaPercebida } from './medir'

const METAL = [[1, 0.5, 1], [2.71, 0.34, 0.6], [5.15, 0.2, 0.36], [8.4, 0.1, 0.2]]
const BRONZE = [[0.5, 0.4, 1.2], [1, 0.5, 1], [1.19, 0.3, 0.8], [1.5, 0.22, 0.6], [2, 0.28, 0.55], [2.74, 0.14, 0.35], [4.1, 0.08, 0.2]]
const VIDRO = [[1, 0.55, 1], [2.76, 0.2, 0.55], [5.4, 0.1, 0.3]]
const MADEIRA = [[1, 0.6, 1], [2.4, 0.3, 0.5], [4.2, 0.12, 0.3]]
const sobeEDesce = (x: number): number => Math.sin(Math.PI * x)
const morre = (k: number) => (x: number): number => Math.min(1, x * 30) * Math.exp(-x * k)
const nasce = (x: number): number => x ** 1.6 * Math.min(1, (1 - x) * 8)
const madeiraNaPedra = (p: Pista, t: number, f: number, s: number): void => { batida(p, t, { grave: 96, corpo: 1.1, chiado: 0.16, queda: 0.05, forca: 0.5 * f, semente: s }); sino(p, t, 210, MADEIRA, 0.16 * f, 0.05) }
const pedra = (p: Pista, t: number, f: number, s: number): void => { batida(p, t, { grave: 62, corpo: 1.2, chiado: 0.10, queda: 0.075, forca: 0.62 * f, semente: s }); estalos(p, t, 0.22, { n: 16, forca: 0.10 * f, tom: [500, 2600], semente: s + 1, volume: (x) => 1 - x }) }

/** Cada som: (pista, segundo, duração da animação, número da vez). O que pesa mais devolve pausas no meio. */
type Som = (p: Pista, t: number, D: number, k: number) => Iterable<unknown> | void
const SONS: Record<string, Som> = {
  // o quadro na parede
  interruptor: (p, t) => { estalos(p, t, 0.012, { n: 3, forca: 0.07, tom: [1300, 2600], semente: 4 }); batida(p, t + 0.004, { grave: 230, corpo: 0.7, chiado: 0.16, queda: 0.014, forca: 0.13, semente: 2 }) },
  zumbido: function* (p, t, D) { corda(p, t, [120, 240.6, 361], D * 0.6, 0.05, { ataque: 0.3, brilho: 0.4 }); yield; corda(p, t + 0.05, [392, 494, 587], D * 0.55, 0.20, { ataque: 0.5, brilho: 0.1 }) },
  dobradica: (p, t) => rangido(p, t, 0.36, { forca: 0.32, ritmo: (x) => 46 + 60 * x, caixas: [620, 1510, 2680], semente: 7 }),
  trava: (p, t) => { batida(p, t, { grave: 180, corpo: 0.8, chiado: 0.3, queda: 0.022, forca: 0.36, semente: 8 }); sino(p, t, 1320, METAL, 0.09, 0.09) },
  cinzel: (p, t, _D, k) => { for (let i = 0; i < 4; i++) sino(p, t + i * 0.085 + (i % 2) * 0.012, 2300 + 190 * ((i * 3 + k) % 4), METAL, 0.05, 0.03) },
  // o mapa
  pergaminho: (p, t) => { sopro(p, t, 0.95, { forca: 0.34, volume: (x) => sobeEDesce(x) * (0.55 + 0.45 * Math.sin(x * 60 + Math.sin(x * 23) * 3)), tom: (x) => 1500 + 1400 * x, largo: 0.9, semente: 12 }); estalos(p, t, 0.95, { n: 46, forca: 0.10, tom: [700, 3600], volume: sobeEDesce, semente: 13 }); batida(p, t + 0.9, { grave: 110, corpo: 0.7, chiado: 0.3, queda: 0.03, forca: 0.22, semente: 14 }) },
  pena: (p, t, D) => { for (let i = 0; i < 9; i++) { const d = 0.07 + 0.06 * ((i * 7) % 5) / 5; sopro(p, t + i * D * 0.034, d, { forca: 0.20, volume: sobeEDesce, tom: (x) => 3300 + 900 * Math.sin(i * 2.1) + 700 * x, largo: 0.5, semente: 20 + i }) } },
  aguada: (p, t) => { sopro(p, t, 1.1, { forca: 0.10, volume: sobeEDesce, tom: (x) => 700 + 500 * x, largo: 0.6, semente: 33 }); corda(p, t, [294, 440, 587], 1.8, 0.16, { ataque: 0.4, brilho: 0.14 }) },
  encosta: (p, t) => batida(p, t, { grave: 120, corpo: 0.8, chiado: 0.22, queda: 0.032, forca: 0.26, semente: 35 }),
  papelNaMesa: (p, t) => { sopro(p, t, 0.16, { forca: 0.26, volume: morre(5), tom: () => 1900, largo: 1, semente: 36 }); batida(p, t + 0.02, { grave: 140, corpo: 0.7, chiado: 0.3, queda: 0.024, forca: 0.24, semente: 37 }) },
  // a porta
  ferrolho: (p, t) => { sopro(p, t, 0.12, { forca: 0.2, volume: nasce, tom: (x) => 900 + 900 * x, largo: 0.5, semente: 40 }); batida(p, t + 0.12, { grave: 130, corpo: 1, chiado: 0.26, queda: 0.03, forca: 0.5, semente: 41 }); sino(p, t + 0.12, 540, METAL, 0.16, 0.12) },
  folga: (p, t) => { madeiraNaPedra(p, t, 0.55, 42); sopro(p, t, 0.8, { forca: 0.10, volume: morre(3), tom: () => 420, largo: 0.7, semente: 43 }) },
  rangido: (p, t, D) => { rangido(p, t, D * 0.36, { forca: 0.55, ritmo: (x) => 26 + 34 * Math.sin(Math.PI * x) + 16 * x, caixas: [190, 430, 980, 1720], semente: 44 }); sopro(p, t, D * 0.42, { forca: 0.13, volume: sobeEDesce, tom: (x) => 260 + 420 * x, largo: 0.8, semente: 45 }) },
  batente: (p, t) => { madeiraNaPedra(p, t, 1, 46); madeiraNaPedra(p, t + 0.07, 0.6, 47) },
  // a lembrança
  banho: (p, t) => { for (const [i, d] of [0, 0.31, 0.52].entries()) sino(p, t + d, 520 + 170 * i, [[1, 0.6, 1], [1.7, 0.2, 0.4]], 0.10, 0.06, 0.012); sopro(p, t, 1.2, { forca: 0.06, volume: sobeEDesce, tom: (x) => 500 + 300 * Math.sin(x * 9), largo: 0.4, semente: 50 }) },
  caixinha: (p, t, D) => { for (const [i, n] of [659, 784, 988, 784, 880, 659, 587].entries()) sino(p, t + i * D * 0.054, n, VIDRO, 0.16 * (1 - i * 0.05), 0.34) },
  // a névoa
  sopro: (p, t, D) => sopro(p, t, D * 0.62, { forca: 0.30, volume: (x) => sobeEDesce(x) ** 0.8, tom: (x) => 330 + 210 * Math.sin(x * 5.2), largo: 0.34, semente: 60 }),
  rasgo: (p, t) => { sopro(p, t, 1.5, { forca: 0.34, volume: (x) => sobeEDesce(x ** 0.6), tom: (x) => 420 + 1300 * x, largo: 0.6, semente: 61 }); corda(p, t, [147, 220, 330], 2.2, 0.22, { ataque: 0.6 }) },
  vidroLongo: (p, t) => { for (const [i, n] of [659, 988, 1319].entries()) sino(p, t + i * 0.13, n, VIDRO, 0.085, 0.75, 0.05) },
  // a caverna
  chama: (p, t, D) => { sopro(p, t, D * 0.62, { forca: 0.22, volume: (x) => Math.min(1, x * 12) * (0.55 + 0.45 * Math.sin(x * 70 + Math.sin(x * 31) * 4)) * Math.min(1, (1 - x) * 5), tom: (x) => 260 + 120 * Math.sin(x * 44), largo: 0.9, semente: 70 }); estalos(p, t + 0.1, D * 0.6, { n: 40, forca: 0.17, tom: [1200, 5000], semente: 71 }) },
  pingo: (p, t) => { for (const [i, d] of [0, 0.62].entries()) { sino(p, t + d, 1180 + 260 * i, [[1, 0.7, 1]], 0.13, 0.05, 0.006); sino(p, t + d + 0.03, 1620 + 260 * i, [[1, 0.5, 1]], 0.07, 0.06, 0.006) } },
  labareda: (p, t) => { sopro(p, t - 0.06, 1.25, { forca: 0.62, volume: (x) => Math.min(1, x * 9) * Math.exp(-x * 3), tom: (x) => 240 + 1200 * Math.exp(-x * 4), largo: 0.8, semente: 72 }); batida(p, t, { grave: 54, corpo: 1, chiado: 0.06, queda: 0.13, forca: 0.42, semente: 73 }) },
  brasa: (p, t) => { sopro(p, t, 0.9, { forca: 0.16, volume: morre(3.4), tom: () => 5200, largo: 1, semente: 74 }); estalos(p, t, 0.8, { n: 22, forca: 0.12, tom: [1500, 5200], semente: 75 }) },
  // a cidade
  altura: (p, t, D) => sopro(p, t, D * 0.55, { forca: 0.24, volume: (x) => sobeEDesce(x), tom: (x) => 820 - 420 * x, largo: 0.5, semente: 80 }),
  passaro: (p, t) => { for (const [i, d] of [0, 0.13, 0.37].entries()) for (let j = 0; j < 3; j++) sino(p, t + d + j * 0.028, 2500 + 420 * j - 190 * i, [[1, 0.6, 1]], 0.045, 0.016, 0.006) },
  passagem: (p, t) => sopro(p, t - 0.15, 0.95, { forca: 0.42, volume: (x) => sobeEDesce(x) ** 2, tom: (x) => 500 + 900 * Math.sin(Math.PI * x), largo: 0.7, semente: 82 }),
  sinoDaTorre: (p, t) => { sino(p, t, 392, BRONZE, 0.30, 0.95); sino(p, t + 0.72, 392, BRONZE, 0.19, 0.8) },
  placaDeMadeira: (p, t) => { rangido(p, t, 0.42, { forca: 0.25, ritmo: (x) => 40 + 26 * Math.sin(x * 9), caixas: [520, 1240, 2100], semente: 84 }); madeiraNaPedra(p, t + 0.02, 0.35, 85) },
  // o mar
  mareSobe: (p, t, D) => sopro(p, t, D * 0.36, { forca: 0.42, volume: (x) => 0.12 + 0.88 * x ** 1.7 * Math.min(1, (1 - x) * 7), tom: (x) => 280 + 620 * x, largo: 0.9, semente: 90 }),
  quebra: (p, t) => { sopro(p, t, 1.7, { forca: 0.80, volume: (x) => Math.min(1, x * 12) * Math.exp(-x * 3.2), tom: (x) => 600 + 2400 * Math.exp(-x * 2.4), largo: 1.2, semente: 91 }); batida(p, t + 0.03, { grave: 46, corpo: 1, chiado: 0.05, queda: 0.2, forca: 0.45, semente: 92 }) },
  mareVolta: (p, t, D) => { sopro(p, t, D * 0.5, { forca: 0.26, volume: (x) => sobeEDesce(x ** 0.7), tom: (x) => 2300 + 2300 * x, largo: 1.1, semente: 93 }); estalos(p, t + 0.3, D * 0.42, { n: 120, forca: 0.035, tom: [2200, 5800], volume: sobeEDesce, semente: 94 }) },
  areia: (p, t) => { for (let i = 0; i < 4; i++) sopro(p, t + i * 0.16, 0.14, { forca: 0.14, volume: sobeEDesce, tom: (x) => 1700 + 600 * x, largo: 0.8, semente: 95 + i }) },
  // a floresta
  mata: (p, t, D) => { sopro(p, t, D * 0.6, { forca: 0.14, volume: (x) => sobeEDesce(x) * (0.6 + 0.4 * Math.sin(x * 14)), tom: () => 3000, largo: 1.2, semente: 100 }); for (let i = 0; i < 3; i++) sino(p, t + 0.24 + i * 0.05, 3300 - i * 260, [[1, 0.6, 1]], 0.025, 0.02, 0.006) },
  galhos: (p, t, _D, k) => { sopro(p, t, 0.85, { forca: 0.36, volume: (x) => sobeEDesce(x ** 0.7) * (0.5 + 0.5 * Math.sin(x * 40 + k)), tom: (x) => 1900 + 1500 * x, largo: 1.2, semente: 104 + k }); estalos(p, t, 0.8, { n: 50, forca: 0.13, tom: [900, 4600], volume: sobeEDesce, semente: 106 + k }); rangido(p, t + 0.1, 0.5, { forca: 0.18, ritmo: (x) => 24 + 20 * x, caixas: [260, 610], semente: 108 + k }) },
  madeiraOca: (p, t) => { sino(p, t, 236, MADEIRA, 0.34, 0.07); batida(p, t, { grave: 118, corpo: 0.7, chiado: 0.2, queda: 0.03, forca: 0.22, semente: 110 }) },
  // a ruína
  bloco: (p, t, _D, k) => pedra(p, t, 0.42 + 0.09 * k, 120 + k * 3),
  blocoMestre: (p, t) => { pedra(p, t, 1.35, 150); batida(p, t, { grave: 41, corpo: 1.2, chiado: 0.04, queda: 0.24, forca: 0.6, semente: 152 }); estalos(p, t + 0.12, 1.1, { n: 46, forca: 0.06, tom: [500, 3000], volume: (x) => (1 - x) ** 2, semente: 153 }) },
  // o vitral
  acorde1: (p, t) => corda(p, t, [196, 294], 3.6, 0.26, { ataque: 0.5, brilho: 0.12 }),
  acorde2: (p, t) => { corda(p, t, [392, 494], 3, 0.20, { ataque: 0.5, brilho: 0.1 }); sino(p, t, 1568, VIDRO, 0.045, 0.4) },
  acorde3: (p, t) => { corda(p, t, [587, 740], 2.4, 0.16, { ataque: 0.45, brilho: 0.08 }); sino(p, t, 1976, VIDRO, 0.045, 0.4) },
  acorde4: (p, t) => { corda(p, t, [196, 392, 587, 988], 2.1, 0.42, { ataque: 0.18, brilho: 0.16 }); sino(p, t, 784, BRONZE, 0.13, 0.7) },
  ouro: (p, t) => { for (let i = 0; i < 7; i++) sino(p, t + i * 0.075, 1568 * 1.122 ** ((i * 5) % 9), VIDRO, 0.035, 0.2) },
  // o perigo
  golpe: (p, t) => { batida(p, t, { grave: 58, corpo: 1.2, chiado: 0.12, queda: 0.11, forca: 0.7, semente: 170, cai: 0.35 }); corda(p, t, [233, 247, 370], 0.5, 0.16, { ataque: 0.01, brilho: 0.6 }) },
  coracao: (p, t) => { for (const d of [0, 0.16]) batida(p, t + d, { grave: 52, corpo: 1.2, chiado: 0.03, queda: 0.05, forca: d ? 0.32 : 0.5, semente: 172, cai: 0.3 }) },
  folego: (p, t) => sopro(p, t, 0.52, { forca: 0.34, volume: (x) => nasce(x), tom: (x) => 600 + 900 * x, largo: 0.6, semente: 174 }),
  garras: (p, t) => { for (let i = 0; i < 4; i++) sopro(p, t + i * 0.034, 0.24, { forca: 0.52, volume: morre(4.6), tom: (x) => 3600 - 1700 * x + i * 260, largo: 0.35, semente: 176 + i }) },
  baixo: (p, t) => { batida(p, t, { grave: 44, corpo: 1.3, chiado: 0.05, queda: 0.26, forca: 0.75, semente: 180, cai: 0.3 }); corda(p, t, [65.4, 69.3, 98], 1.5, 0.30, { ataque: 0.02, brilho: 0.5 }) },
  garraCurta: (p, t) => { for (let i = 0; i < 3; i++) sopro(p, t + i * 0.08, 0.11, { forca: 0.26, volume: morre(5), tom: (x) => 4200 - 1500 * x, largo: 0.4, semente: 182 + i }) },
  // a máquina
  dente: (p, t, _D, k) => { batida(p, t, { grave: 210 + (k % 2) * 40, corpo: 0.7, chiado: 0.35, queda: 0.018, forca: 0.34, semente: 190 + k }); sino(p, t, 760 + (k % 2) * 120, METAL, 0.09, 0.05) },
  ferro: (p, t, _D, k) => { batida(p, t, { grave: 120, corpo: 1, chiado: 0.24, queda: 0.035, forca: 0.5, semente: 200 + k }); sino(p, t, 430 + 30 * k, METAL, 0.17, 0.14) },
  vapor: (p, t) => sopro(p, t, 1.3, { forca: 0.42, volume: (x) => Math.min(1, x * 16) * Math.exp(-x * 3.4), tom: (x) => 4600 - 1300 * x, largo: 1.3, semente: 206 }),
  comporta: (p, t, D) => { rangido(p, t, D * 0.32, { forca: 0.42, ritmo: () => 58, caixas: [96, 210, 470], semente: 208, volume: (x) => Math.min(1, x * 6) * Math.min(1, (1 - x) * 5) }); sopro(p, t, D * 0.32, { forca: 0.20, volume: sobeEDesce, tom: () => 180, largo: 0.8, semente: 209 }); batida(p, t + D * 0.33, { grave: 58, corpo: 1.2, chiado: 0.1, queda: 0.1, forca: 0.5, semente: 210 }) },
  prensa: (p, t) => { for (let i = 0; i < 4; i++) { batida(p, t + i * 0.1, { grave: 160, corpo: 0.8, chiado: 0.3, queda: 0.018, forca: 0.24, semente: 214 + i }); sino(p, t + i * 0.1, 980, METAL, 0.05, 0.05) } },
  // o sonho
  gota: (p, t) => { sino(p, t, 620, [[1, 0.8, 1]], 0.30, 0.07, 0.006); sino(p, t + 0.045, 930, [[1, 0.6, 1]], 0.18, 0.1, 0.006) },
  floresce: (p, t, D) => { corda(p, t, [220, 330, 415, 554], D * 0.6, 0.36, { ataque: 0.7, brilho: 0.1, treme: 0.2 }); sopro(p, t, D * 0.5, { forca: 0.10, volume: sobeEDesce, tom: (x) => 500 + 700 * Math.sin(Math.PI * x), largo: 0.3, semente: 220 }) },
  vidros: (p, t) => { for (const [i, n] of [1109, 1319, 1661, 2217, 1976].entries()) sino(p, t + i * 0.17, n, VIDRO, 0.06, 0.45, 0.02) },
}
/** A sala de cada lugar: [tamanho, quanto se ouve]. */
const SALAS: Record<IdDoLugar, readonly [number, number]> = {
  'quadro-na-parede': [0.25, 0.14], 'mapa-a-tinta': [0.2, 0.1], 'nevoa-que-abre': [0.9, 0.4], 'tocha-na-caverna': [0.85, 0.42], 'porta-dupla': [0.8, 0.36], 'telhados-da-cidade': [0.7, 0.26], 'onda-do-mar': [0.5, 0.14],
  'galhos-que-se-afastam': [0.45, 0.16], 'ruina-que-se-monta': [0.8, 0.34], 'vitral-que-acende': [1, 0.5], 'corte-seco': [0.75, 0.3], 'comporta-rebitada': [0.6, 0.28], 'tinta-na-agua': [1, 0.55], lembranca: [0.45, 0.28],
}

/** Todas no mesmo volume percebido, com folga no pico: nenhuma assusta depois da outra. */
const ALVO_LUFS = -21
const TETO_DE_PICO = 0.7
const CAUDA_S = 0.7

/** O que soa e quando. A versão curta fica com a pancada do instante forte; a calma, com o último som, baixinho. */
export function partitura(estilo: Partitura, o: Partial<OpcoesDaCena>): { nome: string; t: number; vez: number; u: number }[] {
  const D = duracaoDe(estilo, o)
  const vezes: Record<string, number> = {}
  const tudo = estilo.sons.map(([nome, u]) => ({ nome, t: u * REPOUSO * D, vez: (vezes[nome] = (vezes[nome] ?? -1) + 1), u }))
  if (o.reduzirMovimento) return [{ ...tudo[tudo.length - 1], t: 0.35 }]
  if (o.curta) return [{ ...tudo.reduce((m, s) => (Math.abs(s.u - estilo.info.forte) < Math.abs(m.u - estilo.info.forte) ? s : m)), t: 0.03 }]
  return tudo
}
/** Escreve o som aos pedaços, para quem espera poder respirar entre um e outro. Devolve [esquerda, direita]. */
export function* escreverSom(estilo: Partitura, o: Partial<OpcoesDaCena> = {}): Generator<unknown, Pista[]> {
  const D = duracaoDe(estilo, o)
  const seco: Pista = new Float32Array(Math.round((D + CAUDA_S) * TAXA))
  for (const { nome, t, vez } of partitura(estilo, o)) {
    const pausas = SONS[nome](seco, Math.max(0, t), D, vez)
    if (pausas) yield* pausas
    yield
  }
  const lados: Pista[] = []
  for (const desvio of [0, 23]) { lados.push(sala(seco, ...SALAS[estilo.info.id], desvio)); yield }
  const ganho = Math.min(10 ** ((ALVO_LUFS - forcaPercebida(lados)) / 20), 4)
  yield
  // O pico que passa do teto é amansado em curva, não cortado: corte estala.
  const manso = (x: number): number => (Math.abs(x) < TETO_DE_PICO * 0.7 ? x : Math.sign(x) * TETO_DE_PICO * (0.7 + 0.3 * Math.tanh((Math.abs(x) / TETO_DE_PICO - 0.7) / 0.3)))
  const [entra, sai] = [0.004 * TAXA, 0.5 * TAXA]
  for (const l of lados) for (let i = 0; i < l.length; i++) l[i] = manso(l[i] * ganho) * Math.min(1, i / entra) * Math.min(1, (l.length - 1 - i) / sai)
  return lados
}
