/**
 * A CÚPULA DE METAL como teto da Sala (30/12/2026), vista de cima: os gomos descem do lanternim até a beira, com a nervura clara, as fiadas de
 * chapa e o brilho do lado da luz. Não tem água nem cumeeira, então não passa pelo laço de `telhado.ts`: a conta é a distância até o centro.
 * Sala redonda vira cúpula inteira. Sala com canto fica com a cúpula no meio e uma laje de chapa rebitada até a beira. A chaminé das casas da
 * cidade não entra: a cúpula não tem onde pôr. Pintada em linhas, como os outros telhados. Pura.
 */
import { BEIRAL_PX, type PontoDoTelhado } from '../lib/telhado/aguas'
import { corDoTetoOuPadrao } from '../lib/telhado/paletas'
import { hash, limitar01, passoSuave, rgb } from './ruido'
import type { PinturaDoTelhado } from './telhado'

/** A luz da folha, de cima à esquerda, a mesma de `telhado.ts`. */
const LUZ: readonly [number, number] = [-0.912, -0.41]
const VOLTA = Math.PI * 2
/** A largura de um gomo na beira e a altura de uma fiada de chapa, em px do mapa. */
const GOMO_PX = 30
const FIADA_PX = 26
const GOMOS_MIN = 10
const GOMOS_MAX = 40
/** O lanternim do topo: a parte do raio que ele ocupa. */
const LANTERNIM = 0.16
/** De quanto em quanto vai um rebite na laje, e o raio dele. */
const PASSO_DO_REBITE = 22
const RAIO_DO_REBITE = 2.1
const SEMENTE = 6217

interface Lado {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  readonly comprimento: number
}

/** A distância até a beira, positiva por dentro, e onde se está ao longo do lado mais perto. */
function ateABeira(lados: readonly Lado[], x: number, y: number, saida: { d: number; aoLongo: number }): void {
  let [perto, dentro] = [Infinity, false]
  for (const l of lados) {
    const [px, py] = [x - l.x, y - l.y]
    const t = Math.max(0, Math.min(l.comprimento, px * l.dx + py * l.dy))
    const d = Math.hypot(px - t * l.dx, py - t * l.dy)
    if (d < perto) [perto, saida.aoLongo] = [d, t]
    const y1 = l.y + l.dy * l.comprimento
    if (l.y > y !== y1 > y && x < l.x + ((y - l.y) / l.dy) * l.dx) dentro = !dentro
  }
  saida.d = dentro ? perto : -perto
}

/** O claro e o escuro da chapa da cúpula no ponto a `r` (0 a 1) do centro, na direção `(ux, uy)`. */
function luzDaCupula(r: number, ux: number, uy: number, ang: number, gomos: number, raioPx: number): number {
  const lado = ux * LUZ[0] + uy * LUZ[1]
  if (r < LANTERNIM) {
    // O lanternim: o aro escuro embaixo, o copo de metal virado para a luz e a ponta clara.
    const k = r / LANTERNIM
    return k > 0.86 ? -0.34 : k < 0.24 ? 0.42 : 0.12 + 0.3 * lado * k
  }
  const noGomo = ((ang / VOLTA) * gomos + gomos) % 1
  const gomo = Math.floor((ang / VOLTA) * gomos + gomos) % gomos
  const larguraDoGomo = (VOLTA * r * raioPx) / gomos
  const daNervura = Math.min(noGomo, 1 - noGomo) * larguraDoGomo
  const fiada = ((1 - r) * raioPx) / FIADA_PX
  const daEmenda = Math.min(fiada % 1, 1 - (fiada % 1)) * FIADA_PX
  let luz = 0.34 * lado * r ** 1.3 + 0.1 * (1 - r) + 0.05 * (hash(gomo, Math.floor(fiada), SEMENTE) - 0.5)
  // Cada gomo é uma folha abaulada: o meio dela pega a luz, e a emenda afunda.
  luz += 0.06 * Math.sin(noGomo * Math.PI) - 0.03
  luz -= 0.15 * (1 - passoSuave(0.5, 1.4, daEmenda))
  if (daNervura < 2.6) luz += noGomo < 0.5 ? 0.2 * (1 - passoSuave(1.1, 1.9, daNervura)) : -0.22 * (1 - passoSuave(1.4, 2.6, daNervura))
  // O brilho largo, onde a cúpula olha para a luz.
  luz += 0.26 * passoSuave(0.4, 0, Math.hypot(ux * r - LUZ[0] * 0.5, uy * r - LUZ[1] * 0.5))
  return luz - 0.2 * passoSuave(0.93, 1, r)
}

/** A laje entre a cúpula e a beira da Sala: chapa lisa, a sombra da cúpula, a calha e uma fila de rebites. */
function luzDaLaje(alem: number, ladoDaLuz: number, d: number, aoLongo: number): number {
  let luz = -0.1 - 0.24 * passoSuave(16, 0, alem) * (0.6 - 0.4 * ladoDaLuz)
  const centro = Math.round(aoLongo / PASSO_DO_REBITE) * PASSO_DO_REBITE
  const rebite = Math.hypot(aoLongo - centro, d - 9)
  if (rebite < RAIO_DO_REBITE) luz += 0.26
  else if (rebite < RAIO_DO_REBITE + 1.1) luz -= 0.14
  return luz
}

/** Onde se está no teto que desce do meio até a beira. */
export interface PontoDoTetoRedondo {
  readonly x: number
  readonly y: number
  /** Do meio (0) à beira (1); passa de 1 no canto da sala que não é redonda. */
  readonly r: number
  /** A direção a partir do meio. */
  readonly ux: number
  readonly uy: number
  readonly ang: number
  /** Px até a beira da sala, positivos por dentro, e os px andados ao longo do lado mais perto. */
  readonly d: number
  readonly aoLongo: number
  readonly raioPx: number
}

/** O teto que desce do meio até a beira: a folha, o corte na beira e a pintura em linhas são os mesmos na cúpula e na lona (`telhadoLona.ts`). */
export function comecarTetoRedondo(
  poligono: readonly PontoDoTelhado[],
  escalaPara: (largura: number, altura: number) => number,
  prepara: (raioPx: number) => {
    /** Quanto o pano recua da ponta do beiral ali, em px. */
    readonly recuo?: (ponto: PontoDoTetoRedondo) => number
    /** Escreve a cor do ponto em `saida`, de 0 a 255. */
    readonly cor: (ponto: PontoDoTetoRedondo, saida: [number, number, number]) => void
  },
): PinturaDoTelhado {
  const [xs, ys] = [poligono.map((p) => p.x), poligono.map((p) => p.y)]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const margem = BEIRAL_PX + 1
  const [origemX, origemY] = [Math.floor(x0 - margem), Math.floor(y0 - margem)]
  const [larguraMundo, alturaMundo] = [Math.ceil(x1 + margem) - origemX, Math.ceil(y1 + margem) - origemY]
  const escala = escalaPara(larguraMundo, alturaMundo)
  const [largura, altura] = [Math.ceil(larguraMundo * escala), Math.ceil(alturaMundo * escala)]
  const pixels = new Uint8ClampedArray(largura * altura * 4)
  const lados = poligono.flatMap((p, i): Lado[] => {
    const q = poligono[(i + 1) % poligono.length]
    const comprimento = Math.hypot(q.x - p.x, q.y - p.y)
    return comprimento < 1e-6 ? [] : [{ x: p.x, y: p.y, dx: (q.x - p.x) / comprimento, dy: (q.y - p.y) / comprimento, comprimento }]
  })
  const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + BEIRAL_PX * 0.5, (y1 - y0) / 2 + BEIRAL_PX * 0.5]
  const raioPx = Math.min(rx, ry)
  const { recuo, cor } = prepara(raioPx)
  const beira = { d: 0, aoLongo: 0 }
  const saida: [number, number, number] = [0, 0, 0]

  const pintarALinha = (py: number): void => {
    const y = origemY + (py + 0.5) / escala
    for (let px = 0; px < largura; px += 1) {
      const x = origemX + (px + 0.5) / escala
      ateABeira(lados, x, y, beira)
      if (limitar01((beira.d + BEIRAL_PX) * escala + 0.5) === 0) continue
      const [ex, ey] = [(x - cx) / rx, (y - cy) / ry]
      const r = Math.hypot(ex, ey)
      const [ux, uy] = r < 1e-6 ? [0, 0] : [ex / r, ey / r]
      const ponto: PontoDoTetoRedondo = { x, y, r, ux, uy, ang: Math.atan2(ey, ex), d: beira.d, aoLongo: beira.aoLongo, raioPx }
      const cobertura = limitar01((beira.d + BEIRAL_PX - (recuo?.(ponto) ?? 0)) * escala + 0.5)
      if (cobertura === 0) continue
      cor(ponto, saida)
      const o = (py * largura + px) * 4
      for (let c = 0; c < 3; c += 1) pixels[o + c] = saida[c]
      pixels[o + 3] = 255 * cobertura
    }
  }

  let linha = 0
  return {
    imagem: { largura, altura, origemX, origemY, escala, pixels },
    pintarLinhas(quantas) {
      const ate = Math.min(altura, linha + Math.max(1, quantas))
      for (; linha < ate; linha += 1) pintarALinha(linha)
      return linha >= altura
    },
  }
}

/** A pintura da cúpula em `escala` pixels por px do mapa. Quem chama (`comecarTelhado`) já conferiu o polígono. */
export function comecarCupula(poligono: readonly PontoDoTelhado[], corHex: string, escalaPara: (largura: number, altura: number) => number): PinturaDoTelhado {
  const base = rgb(corDoTetoOuPadrao('cupula', corHex))
  return comecarTetoRedondo(poligono, escalaPara, (raioPx) => {
    const gomos = Math.max(GOMOS_MIN, Math.min(GOMOS_MAX, Math.round((VOLTA * raioPx) / GOMO_PX / 2) * 2))
    return {
      cor: ({ x, y, r, ux, uy, ang, d, aoLongo }, saida) => {
        let luz = r <= 1 ? luzDaCupula(r, ux, uy, ang, gomos, raioPx) : luzDaLaje((r - 1) * raioPx, ux * LUZ[0] + uy * LUZ[1], d, aoLongo)
        // A beira de todo teto: o lábio claro e a ponta escura, que o separam da parede.
        const daPonta = d + BEIRAL_PX
        luz += daPonta < 2.2 ? -0.32 : daPonta < 5 ? 0.16 : daPonta < 6.4 ? -0.18 : 0
        luz += 0.035 * (hash(Math.floor(x * 2), Math.floor(y * 2), SEMENTE) - 0.5)
        for (let c = 0; c < 3; c += 1) saida[c] = base[c] * (1 + luz) + 30 * Math.max(0, luz)
      },
    }
  })
}
