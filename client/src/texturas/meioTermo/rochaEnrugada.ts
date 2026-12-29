/**
 * A ROCHA ENRUGADA (29/12/2026, `docs/planos/subsolo/LISTA.md`): as contas do pintor do protótipo das cavernas
 * (`docs/design/cavernas/fonte/pintorDaRocha.js`), para os objetos do subsolo. A pedra é um RELEVO: a forma grande de quem
 * chama mais as dobras daqui, e a cor sai da inclinação dos dois juntos. Por isso ela lê como volume e não como mancha riscada.
 *
 * As dobras são GOMOS (em cada ponto manda a calota mais alta entre as vizinhas, e entre duas fica a fenda) partidos em
 * camadas, com gomos menores e vincos por cima. Puro: medidas em casas, sem canvas, sempre igual para a mesma semente.
 */
import { hash } from '../ruido'

const LADO = 256
const MASCARA = LADO - 1
const TABELA = new Float32Array(LADO * LADO)
for (let i = 0; i < TABELA.length; i += 1) TABELA[i] = hash(i & MASCARA, i >> 8, 5381) - 0.5
const daTabela = (i: number): number => TABELA[i & 65535]

/** Ruído de valor, de -0,5 a 0,5, preso ao lugar. */
function ruido(x: number, y: number): number {
  const [xf, yf] = [Math.floor(x), Math.floor(y)]
  let [fx, fy] = [x - xf, y - yf]
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const [x0, x1, y0, y1] = [xf & MASCARA, (xf + 1) & MASCARA, (yf & MASCARA) << 8, ((yf + 1) & MASCARA) << 8]
  const cima = TABELA[y0 + x0] + (TABELA[y0 + x1] - TABELA[y0 + x0]) * fx
  const baixo = TABELA[y1 + x0] + (TABELA[y1 + x1] - TABELA[y1 + x0]) * fx
  return cima + (baixo - cima) * fy
}

/** O último gomo medido: a que distância está da emenda e o número do bloco. */
const GOMO = { fenda: 0, qual: 0 }

/** A calota mais alta entre as nove vizinhas. `curva` alta = gomo mais bojudo. */
function gomo(x: number, y: number, s: number, curva: number): number {
  const [xf, yf] = [Math.floor(x), Math.floor(y)]
  let maior = -9
  let segunda = -9
  let qual = 0
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const h = (((yf + j + s) & MASCARA) << 8) | ((xf + i) & MASCARA)
      const a = TABELA[h]
      const dx = x - xf - i - 0.5 - a * 0.75
      const dy = y - yf - j - 0.5 - daTabela(h + 7919) * 0.75
      const v = daTabela(h + 40961) * 0.5 + dx * a * 0.9 + dy * daTabela(h + 5003) * 0.9 - (dx * dx + dy * dy) * curva
      if (v > maior) {
        segunda = maior
        maior = v
        qual = h
      } else if (v > segunda) segunda = v
    }
  }
  GOMO.fenda = maior - segunda
  GOMO.qual = qual
  return maior
}

export interface Dobra {
  /** Quanto a dobra sobe ou desce da forma grande, em casas (de -0,2 a 0,2, mais ou menos). */
  altura: number
  /** 0 = na emenda de duas dobras; 1 = longe dela. */
  fenda: number
  /** O tom desta camada de pedra, de -0,5 a 0,5. */
  tom: number
}

export interface JeitoDaRocha {
  readonly semente: number
  /** Quantas vezes mais miúdas são as dobras: 1 = a parede da caverna; 2 = a pedra de uma casa. */
  readonly miudo?: number
  /** Quanto as dobras saltam: 1 = a rocha do protótipo. */
  readonly forca?: number
}

/** A dobra no ponto (`x`, `y`), em casas, escrita em `d`. `alto` é a altura da forma grande ali: as camadas a seguem. */
export function dobraDaRocha(d: Dobra, x: number, y: number, alto: number, { semente: s, miudo = 1, forca = 1 }: JeitoDaRocha): void {
  const [px, py] = [x * miudo, y * miudo]
  const n1 = ruido(px * 0.7 + s, py * 0.7 + 40)
  const n2 = ruido(px * 0.7 + 70, py * 0.7 + s)
  const n3 = ruido(px * 1.9 + 9, py * 1.9 + s)
  const wx = px + n1 * 1.3 + n3 * 0.35
  const wy = py + n2 * 1.3 - n3 * 0.35
  const g1 = gomo(wx * 0.8, wy * 0.8, s, 0.9)
  const f1 = GOMO.fenda
  const bloco = GOMO.qual
  // As camadas seguem a altura, mas cada bloco tem as suas: a pedra parece quebrada e dobrada, nunca uma curva de nível.
  const c = alto * miudo * 1.5 + daTabela(bloco * 31 + 77) * 3.2 + n1 * 1.6 + n3 * 1.1 + g1 * 1.4
  const camada = Math.floor(c)
  const p = c - camada
  const quina = p < 0.22 ? (p / 0.22) ** 2 * (3 - (2 * p) / 0.22) : 1
  const tom = daTabela(camada * 7919 + bloco * 13)
  const g2 = gomo(wx * 2.3 + g1 * 1.2 + tom * 5, wy * 2.3 + n2, s + 91, 0.8)
  const f2 = GOMO.fenda
  const vinco = Math.abs(ruido(wx * 3.1 + tom * 7, wy * 3.1 + g2)) * 0.3 + Math.abs(ruido(wx * 7.3 + g2 * 2, wy * 7.3)) * 0.12
  d.altura = ((g1 * 0.42 + (quina - p) * 0.24 + g2 * 0.3 + vinco) * forca * 0.42) / miudo
  d.fenda = Math.min(1, f1 * 3 + 0.62, f2 * 2.6 + 0.3)
  d.tom = tom
}
