/**
 * O QUE SÓ A CIDADE BRANCA TEM (P46), com a conta do protótipo: a laje clara da rua, a escadaria e o arco do beco, o toldo, o guarda-sol
 * da areia, o farolete do píer e a torre do sino. E o moinho, que vale nos dois estilos.
 */
import { caixaDosPontos, comprimento, distanciaAoTrecho, entre, sorte, suave, type Caixa, type Ponto } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { ruido } from '../../../regras/cidade/mar/curvas'
import type { Azulejo } from '../pintor'
import { DE_PEDRA, DEITADAS, MOINHO, QUEDA_DAS_PAS, imagemDoRotor } from './rotor'
import { bola, coisaDoTerraco, cone, cupula, lanternim, type TintasDaCasa } from './telhadoBranco'
import { CAL, OURO, SX, SY, TOM, naSombra, pinta, quadro } from './tom'

/** A torre e o farolete de quem não usa o estilo branco: cal e telha. */
export const SEM_ESTILO: TintasDaCasa = { parede: [214, 206, 190], tinta: [168, 82, 62] }
/** A madeira escura da varanda do moinho. */
const VARANDA: Cor = [128, 94, 64]
/** Meia largura de cada andar da torre do sino, e até onde vai a sombra dela, em casas. */
const TORRE_DO_SINO = { corpo: 2.4, sino: 1.85, cupula: 1.5, alto: 8.4 }
const VOLTA = Math.PI * 2

interface NoLugar {
  readonly x: number
  readonly y: number
}
interface DeTraves extends NoLugar {
  readonly giro: number
  readonly comp: number
  readonly larga: number
}

export interface FerramentasBrancas {
  readonly cadaPixel: (T: Azulejo, caixa: Caixa, f: (q: number, x: number, y: number) => void) => void
  readonly por: (q: number, r: number, g: number, b: number, f: number) => void
  readonly escurecer: (q: number, f: number) => void
  /** O azulejo que está sendo pintado: três cores já vezes a opacidade, e ela à parte. */
  readonly cor: Float32Array
  readonly alfa: Float32Array
}

export interface EnfeitesBrancos {
  escada: (T: Azulejo, e: DeTraves, tintas: TintasDaCasa) => void
  arco: (T: Azulejo, e: DeTraves, tintas: TintasDaCasa) => void
  toldo: (T: Azulejo, e: NoLugar & { readonly giro: number }, tintas: TintasDaCasa) => void
  sol: (T: Azulejo, e: NoLugar & { readonly giro: number }, listra: boolean, tintas: TintasDaCasa) => void
  farolete: (T: Azulejo, e: NoLugar & { readonly tam: number }, tintas: TintasDaCasa) => void
  campanario: (T: Azulejo, e: NoLugar, tintas: TintasDaCasa) => void
  /** `parado` = as pás entram no desenho, neste giro. `null` = a página as desenha girando. */
  moinho: (T: Azulejo, e: Omit<NoLugar, 'giro'> & { readonly tam: number }, tintas: TintasDaCasa | null, parado: number | null, rumo: number) => void
}

const pontasDe = ({ x, y, giro, comp }: DeTraves): readonly [Ponto, Ponto] => {
  const [ux, uy] = [(Math.cos(giro) * comp) / 2, (Math.sin(giro) * comp) / 2]
  return [[x - ux, y - uy], [x + ux, y + uy]]
}

/** A cor da última `laje`. */
export const LAJE: [number, number, number] = [0, 0, 0]
/** Laje clara irregular, em `LAJE`: cada pedra é um lugar, com a junta entre ela e a vizinha. `grande`: as da praça. */
export function laje(x: number, y: number, passo: number, grande: boolean): void {
  const lado = grande ? 1.25 : 0.86
  let tom = 1
  if (passo < 0.45) {
    const [cx, cy] = [Math.floor(x / lado), Math.floor(y / lado)]
    let [perto, segundo, qual] = [99, 99, 0]
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const h = sorte(146, cx + i, cy + j)
        const [dx, dy] = [x / lado - cx - i - 0.18 - h * 0.64, y / lado - cy - j - 0.18 - ((h * 91) % 1) * 0.64]
        const f = dx * dx + dy * dy
        if (f < perto) [segundo, perto, qual] = [perto, f, h]
        else if (f < segundo) segundo = f
      }
    }
    const junta = 1 - suave(0.03, 0.13 + passo * 0.8, Math.sqrt(segundo) - Math.sqrt(perto))
    tom = (0.955 + qual * 0.09) * (1 - junta * 0.19 * entre(1.5 - passo * 3.4, 0, 1))
  }
  const luz = tom * (1 + ruido(x * 0.35, y * 0.35) * 0.1 + ruido(x * 4.5, y * 4.5) * 0.05)
  LAJE[0] = 221 * luz
  LAJE[1] = 212 * luz
  LAJE[2] = (grande ? 194 : 196) * luz
}

/** Distância até a sombra de um bloco quadrado que cai entre `de` e `ate` casas. Ao longo dela a conta só desce e depois só sobe: basta fechar o cerco. */
function sombraDoBloco(dx: number, dy: number, meia: number, de: number, ate: number): number {
  const f = (t: number): number => Math.max(Math.abs(dx - SX * t), Math.abs(dy - SY * t)) - meia
  let [a, b] = [de, ate]
  for (let k = 0; k < 9; k += 1) {
    const [m, n] = [a + (b - a) / 3, b - (b - a) / 3]
    if (f(m) < f(n)) b = n
    else a = m
  }
  return f((a + b) / 2)
}

export function criarEnfeitesBrancos({ cadaPixel, por, escurecer, cor, alfa }: FerramentasBrancas): EnfeitesBrancos {
  const pintarUm = (q: number, [r, g, b]: Cor, luz: number, a: number): void => { if (a > 0) por(q, r * luz, g * luz, b * luz, a) }
  /** Passa o pixel do azulejo pelo tom, e o devolve pintado. */
  const noTom = (q: number, pintar: () => void): void => {
    const c = q * 3
    TOM[0] = cor[c]
    TOM[1] = cor[c + 1]
    TOM[2] = cor[c + 2]
    TOM[3] = alfa[q]
    pintar()
    cor[c] = TOM[0]
    cor[c + 1] = TOM[1]
    cor[c + 2] = TOM[2]
    alfa[q] = TOM[3]
  }
  /** Cada pixel perto do eixo da peça, com a distância ao longo dele e de través. */
  const noEixo = (T: Azulejo, e: DeTraves, folga: number, faz: (q: number, s: number, v: number, x: number, y: number) => void): void => {
    const [a, b] = pontasDe(e)
    const [ux, uy] = [Math.cos(e.giro), Math.sin(e.giro)]
    cadaPixel(T, caixaDosPontos([a, b], folga), (q, x, y) => faz(q, (x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy, x, y))
  }

  /** `rumo` = para que lado as pás olham: a roda delas é achatada e fica na frente da torre, e as duas coisas viram com ele. */
  function rotor(T: Azulejo, e: Omit<NoLugar, 'giro'> & { readonly tam: number }, tinta: Cor, vira: number, rumo: number): void {
    const { lado, pixels } = imagemDoRotor(tinta)
    const R = MOINHO.pas * e.tam
    const [cr, sr] = [Math.cos(rumo), Math.sin(rumo)]
    const [cx, cy] = [e.x - sr * MOINHO.frente * e.tam, e.y + cr * MOINHO.frente * e.tam]
    const [co, si] = [Math.cos(vira), Math.sin(vira)]
    /** Onde na imagem o ponto cai; `-1` = fora dela. */
    const ler = (x: number, y: number): number => {
      const [dx, dy] = [((x - cx) * cr + (y - cy) * sr) / R, ((y - cy) * cr - (x - cx) * sr) / (R * DEITADAS)]
      const [i, j] = [Math.floor(((dx * co + dy * si + 1) / 2) * lado), Math.floor(((dy * co - dx * si + 1) / 2) * lado)]
      return i < 0 || j < 0 || i >= lado || j >= lado ? -1 : (j * lado + i) * 4
    }
    // De longe um ponto só por pixel cintilaria: soma quatro.
    const pontos = T.passo > 0.12 ? [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] : [[0.5, 0.5]]
    const [lado2, alto2] = [Math.hypot(R * cr, R * DEITADAS * sr), Math.hypot(R * sr, R * DEITADAS * cr)]
    const caixa: Caixa = [cx - lado2, cy - alto2, cx + lado2, cy + alto2]
    const [cai, desce] = [SX * QUEDA_DAS_PAS * e.tam, SY * QUEDA_DAS_PAS * e.tam]
    cadaPixel(T, [caixa[0] + cai, caixa[1] + desce, caixa[2] + cai, caixa[3] + desce], (q, x, y) => {
      const o = ler(x - cai, y - desce)
      if (o >= 0 && pixels[o + 3] > 0) escurecer(q, (pixels[o + 3] / 255) * 0.3)
    })
    cadaPixel(T, caixa, (q, x, y) => {
      for (const [a, b] of pontos) {
        const o = ler(x + (a - 0.5) * T.passo, y + (b - 0.5) * T.passo)
        if (o >= 0 && pixels[o + 3] > 0) por(q, pixels[o], pixels[o + 1], pixels[o + 2], pixels[o + 3] / 255 / pontos.length)
      }
    })
  }

  return {
    escada(T, e, { parede }) {
      noEixo(T, e, e.larga / 2 + 0.5, (q, s, v, x, y) => {
        const a = 1 - suave(-0.05, 0.05 + T.passo, Math.max(-s, s - e.comp, Math.abs(v) - e.larga / 2))
        if (a <= 0) return
        const degrau = s / 0.44 - Math.floor(s / 0.44)
        pintarUm(q, parede, 0.93 + sorte(147, Math.floor(s / 0.44), Math.round(e.x)) * 0.07 + ruido(x * 5, y * 5) * 0.06, a)
        const f = (1 - suave(0.1, 0.34 + T.passo, degrau)) * 0.36 * a * entre(1.5 - T.passo * 4, 0, 1)
        if (f > 0) escurecer(q, f)
      })
    },

    arco(T, e, { parede }) {
      const [a, b] = pontasDe(e)
      const naSombraDe = (x: number, y: number, k: number): number => distanciaAoTrecho(x - SX * k, y - SY * k, a[0], a[1], b[0], b[1])
      cadaPixel(T, caixaDosPontos([a, b], e.larga + 1.6), (q, x, y) => {
        const f = (1 - suave(-0.1, 0.12, Math.min(naSombraDe(x, y, 1.1), naSombraDe(x, y, 0.6)) - e.larga / 2)) * 0.42
        if (f > 0) escurecer(q, f)
      })
      noEixo(T, e, e.larga / 2 + 0.3, (q, s, v, x, y) => {
        const cobre = 1 - suave(-T.passo * 0.6, T.passo * 0.6, Math.max(-s, s - e.comp, Math.abs(v) - e.larga / 2))
        pintarUm(q, parede, (e.larga / 2 - Math.abs(v) < 0.2 ? 1.04 : 0.93) + ruido(x * 4, y * 4) * 0.05, cobre)
      })
    },

    toldo(T, e, { tinta }) {
      const [co, si] = [Math.cos(e.giro), Math.sin(e.giro)]
      const [mx, my] = [1.05, 0.85]
      const no = (X: number, Y: number): number => quadro(X * co + Y * si, Y * co - X * si, mx, my, 0.05)
      cadaPixel(T, [e.x - 2.6, e.y - 2.6, e.x + 2.6, e.y + 2.6], (q, x, y) => {
        const [dx, dy] = [x - e.x, y - e.y]
        const f = (1 - suave(-0.05, 0.16, Math.min(no(dx - SX * 0.55, dy - SY * 0.55), no(dx - SX * 0.28, dy - SY * 0.28)))) * 0.4
        if (f > 0) escurecer(q, f)
        const a = 1 - suave(-T.passo * 0.6, T.passo * 0.6, no(dx, dy))
        if (a <= 0) return
        const [u, v] = [dx * co + dy * si, dy * co - dx * si]
        const deCal = Math.floor((u + mx) / 0.36) % 2 !== 0
        pintarUm(q, deCal ? CAL : tinta, 1.06 - (v / my) * (si * -SX + co * SY) * 0.12 + ruido(u * 2, v * 7) * 0.08, a)
        pintarUm(q, CAL, 0.96, a * (1 - suave(0.03, 0.06 + T.passo, Math.abs(v))) * 0.4)
      })
    },

    sol(T, e, listra, { parede, tinta }) {
      const casa = { tinta, claro: parede, sx: SX, sy: SY, u: T.passo }
      cadaPixel(T, [e.x - 2.4, e.y - 2.4, e.x + 2.4, e.y + 2.4], (q, x, y) => noTom(q, () => {
        coisaDoTerraco(casa, { tipo: 'cadeira', p: [e.x + 1.15, e.y + 0.35], giro: e.giro }, x, y)
        coisaDoTerraco(casa, { tipo: 'sol', p: [e.x, e.y], r: 1, listra, giro: e.giro }, x, y)
      }))
    },

    farolete(T, e, { parede, tinta }) {
      const casa = { tinta, claro: parede, sx: SX, sy: SY, u: T.passo }
      const r = e.tam
      cadaPixel(T, [e.x - 1.6 * r, e.y - 1.6 * r, e.x + 3.4 * r, e.y + 3.8 * r], (q, x, y) => {
        const f = distanciaAoTrecho(x, y, e.x, e.y, e.x + SX * 2.2 * r, e.y + SY * 2.2 * r) - 0.75 * r
        if (f < 0.1) escurecer(q, (1 - suave(-0.1, 0.1, f)) * 0.42)
        noTom(q, () => {
          const [dx, dy] = [x - e.x, y - e.y]
          const longe = comprimento(dx, dy)
          pinta(parede, 1.02 - ((dx * SX + dy * SY) / r) * 0.12, 1 - suave(1.1 * r - T.passo, 1.1 * r + T.passo, longe))
          pinta(tinta, 1, (1 - suave(0.05 * r, 0.07 * r + T.passo, Math.abs(longe - 0.98 * r))) * 0.9)
          bola(casa, e.x, e.y, 0.62 * r, x, y)
          lanternim(casa, e.x, e.y, 0.16 * r, x, y)
        })
      })
    },

    campanario(T, e, { parede, tinta }) {
      const { corpo, sino, cupula: r, alto } = TORRE_DO_SINO
      const casa = { tinta, claro: parede, sx: SX, sy: SY, u: T.passo }
      const aa = Math.max(0.03, T.passo * 0.6)
      cadaPixel(T, [e.x - corpo - 0.4, e.y - corpo - 0.4, e.x + corpo + SX * alto + 0.6, e.y + corpo + SY * alto + 0.6], (q, x, y) => {
        const [dx, dy] = [x - e.x, y - e.y]
        const f = Math.min(sombraDoBloco(dx, dy, corpo, 0, alto * 0.55), sombraDoBloco(dx, dy, sino, 0, alto * 0.8), distanciaAoTrecho(dx, dy, 0, 0, SX * alto, SY * alto) - r)
        if (f < 0.2) escurecer(q, (1 - suave(-0.12, 0.2, f)) * 0.46)
      })
      cadaPixel(T, [e.x - corpo - 0.2, e.y - corpo - 0.2, e.x + corpo + 0.2, e.y + corpo + 0.2], (q, x, y) => {
        const [dx, dy] = [x - e.x, y - e.y]
        const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
        const fora = Math.max(ax, ay)
        const cobre = 1 - suave(-aa, aa, quadro(dx, dy, corpo, corpo, 0.12))
        if (cobre <= 0) return
        const sol = ax > ay ? -Math.sign(dx) * SX : -Math.sign(dy) * SY
        noTom(q, () => {
          pinta(parede, 0.98 + sol * 0.1 + ruido(x * 4, y * 4) * 0.04, cobre)
          pinta(tinta, 1.04 + sol * 0.12, (1 - suave(0.07, 0.09 + aa, Math.abs(fora - corpo + 0.2))) * 0.9 * cobre)
          naSombra((1 - suave(-0.05, 0.14, quadro(dx - SX * 0.5, dy - SY * 0.5, sino, sino, 0.08))) * 0.46)
          const noSino = 1 - suave(-aa, aa, quadro(dx, dy, sino, sino, 0.08))
          pinta(parede, 1.05 + sol * 0.08, noSino)
          // A abertura de cada lado, entre dois pilares: dali se vê o escuro de dentro e o bronze do sino.
          const vao = quadro(Math.min(ax, ay), fora - sino + 0.2, 0.62, 0.3, 0.12)
          pinta([72, 78, 98], 1, (1 - suave(-aa, aa, vao)) * 0.9 * noSino)
          pinta([176, 132, 62], 1.05 + sol * 0.2, (1 - suave(0.2, 0.22 + aa, comprimento(Math.min(ax, ay), fora - sino + 0.24))) * noSino)
          cupula(casa, { u: e.x, v: e.y, r: r - 0.3 }, x, y)
        })
      })
    },

    moinho(T, e, tintas, parado, rumo) {
      const { parede, tinta } = tintas ?? DE_PEDRA
      const [torre, varanda] = [MOINHO.torre * e.tam, MOINHO.varanda * e.tam]
      const [alto, meiaAltura] = [7.2 * e.tam, 2.4 * e.tam]
      cadaPixel(T, [e.x - varanda - 1, e.y - varanda - 1, e.x + varanda + alto, e.y + varanda + alto], (q, x, y) => {
        const naTorre = distanciaAoTrecho(x, y, e.x, e.y, e.x + SX * alto, e.y + SY * alto) - torre * 0.95
        const naVaranda = comprimento(x - e.x - SX * meiaAltura, y - e.y - SY * meiaAltura) - varanda
        const f = Math.max(1 - suave(-0.15, 0.2, naTorre), 1 - suave(-0.1, 0.16, naVaranda)) * 0.44
        if (f > 0) escurecer(q, f)
      })
      const casa = { tinta, claro: parede, sx: SX, sy: SY, u: T.passo }
      const postes = Math.max(10, Math.round(16 * e.tam))
      const chapeu = torre * 0.72
      // De longe as tábuas, os postes e as janelas são menores que o pixel: virariam chuvisco.
      const dePerto = entre(1.4 - T.passo * 8, 0, 1)
      const aa = Math.max(0.03, T.passo * 0.6)
      cadaPixel(T, [e.x - varanda - 0.3, e.y - varanda - 0.3, e.x + varanda + 0.3, e.y + varanda + 0.3], (q, x, y) => {
        const [dx, dy] = [x - e.x, y - e.y]
        const r = comprimento(dx, dy)
        const volta = Math.atan2(dy, dx) / VOLTA
        const sol = -(dx * SX + dy * SY) / Math.max(r, 0.01)
        const chao = 1 - suave(varanda - aa, varanda + aa, r)
        if (chao <= 0) return
        noTom(q, () => {
          const tabua = volta * postes * 4
          const junta = suave(0.8, 1, Math.abs(tabua - Math.floor(tabua) - 0.5) * 2)
          pinta(VARANDA, 0.94 + (sorte(148, Math.floor(tabua) + 90) - 0.5) * 0.2 * dePerto - 0.26 * junta * dePerto, chao)
          naSombra((1 - suave(torre * 0.94, torre * 1.04, comprimento(dx - SX * e.tam, dy - SY * e.tam))) * 0.5)
          // O corrimão claro por cima e os postes nele, um a cada arco da varanda.
          const naBeira = Math.abs(r - varanda + 0.17)
          const arcada = volta * postes
          const poste = Math.abs(arcada - Math.floor(arcada) - 0.5) * ((VOLTA * r) / postes)
          pinta(VARANDA, 0.62, (1 - suave(0.2, 0.24 + aa, Math.abs(r - varanda + 0.3))) * 0.8)
          pinta(VARANDA, 1.3 + sol * 0.18, 1 - suave(0.1, 0.12 + aa, naBeira))
          pinta([246, 240, 226], 1, (1 - suave(0.13, 0.15 + aa, Math.max(naBeira, poste))) * dePerto)
          const naTorre = 1 - suave(torre - aa, torre + aa, r)
          if (naTorre > 0) {
            pinta(parede, 1 + sol * 0.13 * suave(chapeu, torre, r), naTorre)
            pinta(OURO, 1 + sol * 0.24, (1 - suave(0.09, 0.11 + aa, Math.abs(r - torre + 0.16))) * 0.9)
            const oitavo = volta * 8
            const naJanela = quadro(r - (torre + chapeu) / 2 - 0.02, (oitavo - Math.floor(oitavo) - 0.5) * ((VOLTA * r) / 8), 0.2 * e.tam, 0.3 * e.tam, 0.06)
            pinta([64, 78, 104], 1, (1 - suave(-aa, aa, naJanela)) * 0.86 * dePerto * naTorre)
            naSombra((1 - suave(chapeu, chapeu * 1.12, comprimento(dx - SX * 0.42 * e.tam, dy - SY * 0.42 * e.tam))) * 0.36 * naTorre)
          }
          cone(casa, { u: e.x, v: e.y, r: chapeu, so: false }, x, y)
        })
      })
      if (parado !== null) rotor(T, e, tinta, parado, rumo)
    },
  }
}
