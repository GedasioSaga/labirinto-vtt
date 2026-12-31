/**
 * A MURALHA DO PINTOR (P32), com a conta do protótipo: o passeio de laje entre duas fiadas de ameias, a passarela alta no
 * portão e as torres, metade com o eirado à vista e metade com chapéu de ardósia. A ameia é contada pelo lugar no mapa, e
 * por isso a fiada segue de um azulejo para o outro e de um trecho para o vizinho sem emenda.
 */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { Blocos, comprimento, entre, sorte, suave, type Caixa, type Ponto } from '../../regras/cidade/contas'
import type { Cor } from '../../regras/cidade/estilo'
import { PORTAO, TORRE, cantosDoLugar, voltaDoCirculo } from '../../regras/cidade/modelos'
import type { PecaDoMuro } from '../../types/mapa/cidade'
import type { TintasDaCasa } from './branca/telhadoBranco'
import { daCor } from './branca/tom'
import type { NomeDaPecaPintada } from './pecasDoQuintal'
import type { Azulejo } from './pintor'
import type { PintorDoTerreno } from './terreno/pintorDoTerreno'

/** O que o pintor da cidade empresta. As tintas somam no azulejo que ele está pintando. */
export interface FerramentasDoPintor {
  readonly lado: number
  readonly cadaPixel: (T: Azulejo, caixa: Caixa, f: (q: number, x: number, y: number) => void) => void
  readonly por: (q: number, r: number, g: number, b: number, f: number) => void
  readonly escurecer: (q: number, f: number) => void
  readonly somarSombra: (T: Azulejo, P: readonly Ponto[], comprida: number, macia: number, forca: number) => void
  readonly desenharPeca: (T: Azulejo, peca: { readonly peca: NomeDaPecaPintada; readonly x: number; readonly y: number; readonly giro: number; readonly tam: number }) => void
  readonly ruido: (x: number, y: number) => number
}

export interface PintorDaMuralha {
  /** `tintas` = as da cidade branca: o muro fica caiado, e toda torre tem chapéu na cor dos detalhes. `deQual` = a pedra do império desta cidade. `estica` = quantas vezes a sombra passa da do meio-dia. */
  trocar: (muro: readonly PecaDoMuro[], tintas?: TintasDaCasa, deQual?: Cor, estica?: number) => void
  temAqui: (T: Azulejo) => boolean
  somarSombras: (T: Azulejo) => void
  pintar: (T: Azulejo) => void
}

interface Trecho {
  readonly a: Ponto
  readonly u: Ponto
  readonly l: number
  readonly r: number
  /** Onde ele começa na linha dele, contado do canto do mapa. */
  readonly s: number
}

interface Torre {
  readonly x: number
  readonly y: number
  readonly raio: number
}

interface Portao {
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly vao: number
  /** A metade da passarela: sai um pouco do muro dos dois lados. */
  readonly meio: number
}

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
export const PEDRA_DO_MURO = [168, 162, 150] as const // as const: os três canais
const ARDOSIA: Cor = [92, 102, 112]
/** O muro caiado é um tom abaixo das casas. */
const CAL_NO_MURO = 0.95
/** Quanto uma peça pinta para fora dela, a sombra da torre junto, em casas. */
export const FOLGA_DO_MURO_PINTADO = 3.2
const SOMBRA_DO_MURO = 1.5
const SOMBRA_DA_TORRE = 2.3
const FORCA_DA_SOMBRA = 0.42
/** Abaixo deste raio a torre é a do portão. */
const RAIO_DO_TORREAO = 1.7
/** Quantas das torres têm chapéu. */
const COM_CHAPEU = 0.45
/** Quanto a passarela do portão passa da beira do muro. */
export const SALIENCIA_DO_PORTAO = 0.55
/** Onde fica a fenda da grade, do meio da passarela para o lado do sol. */
export const FENDA_DA_GRADE = 0.35
const AMEIA = 1.15
const FIADA = 0.55
const LAJE = 0.9
/** A largura da fiada de ameias. */
const PARAPEITO = 0.42
const AGUAS_DO_CHAPEU = 10

/** A torre com o chapéu de ardósia; as outras mostram o eirado. A cor lisa de antes da pintura pergunta igual. */
export const temChapeu = (x: number, y: number): boolean => sorte(13, Math.round(x * 4), Math.round(y * 4)) < COM_CHAPEU

/** `manchar`: a ferrugem e o pó do terreno em volta, por cima do muro. */
export function criarPintorDaMuralha({ lado, cadaPixel, por, escurecer, somarSombra, desenharPeca, ruido, manchar }: FerramentasDoPintor & Pick<PintorDoTerreno, 'manchar'>): PintorDaMuralha {
  let trechos = new Blocos<Trecho>(16)
  let torres = new Blocos<Torre>(16)
  let portoes = new Blocos<Portao>(16)
  let pedra: Cor = PEDRA_DO_MURO
  let doEstilo: Cor | null = null
  /** Os rascunhos só nascem na primeira muralha: são 4 MB. */
  let rascunho: { readonly perto: Float32Array; readonly aoLongo: Float32Array; readonly dirX: Float32Array; readonly dirY: Float32Array } | null = null

  function trocar(muro: readonly PecaDoMuro[], tintas?: TintasDaCasa, deQual: Cor = PEDRA_DO_MURO, estica = 1): void {
    pedra = tintas === undefined ? deQual : daCor(tintas.parede, (v) => v * CAL_NO_MURO)
    doEstilo = tintas?.tinta ?? null
    trechos = new Blocos(16)
    torres = new Blocos(16)
    portoes = new Blocos(16)
    for (const [tipo, x, y, giro, comp, largura] of muro) {
      const alcance = (tipo === TORRE ? comp / 2 : comprimento(comp, largura) / 2) + FOLGA_DO_MURO_PINTADO + SOMBRA_DA_TORRE * (estica - 1)
      const caixa: Caixa = [x - alcance, y - alcance, x + alcance, y + alcance]
      if (tipo === TORRE) {
        torres.por(caixa, { x, y, raio: comp / 2 })
        continue
      }
      if (tipo === PORTAO) {
        portoes.por(caixa, { x, y, giro, vao: comp, meio: largura / 2 + SALIENCIA_DO_PORTAO })
        continue
      }
      // Sempre da esquerda para a direita: as ameias de dois trechos seguidos contam no mesmo sentido.
      const paraTras = Math.cos(giro) < -1e-9 || (Math.abs(Math.cos(giro)) <= 1e-9 && Math.sin(giro) < 0)
      const u: Ponto = paraTras ? [-Math.cos(giro), -Math.sin(giro)] : [Math.cos(giro), Math.sin(giro)]
      const a: Ponto = [x - (u[0] * comp) / 2, y - (u[1] * comp) / 2]
      trechos.por(caixa, { a, u, l: comp, r: largura / 2, s: a[0] * u[0] + a[1] * u[1] })
    }
  }

  /** `dentro` = casas da beira para o meio; `sol` > 0 na beira que dá as costas para a luz. */
  function pixelDoMuro(q: number, x: number, y: number, dentro: number, s: number, sol: number, cobre: number, passo: number): void {
    let luz: number
    if (dentro < PARAPEITO) {
      const f = s / AMEIA - Math.floor(s / AMEIA)
      const ameia = suave(0.26, 0.26 + passo, f) * (1 - suave(0.96 - passo, 0.96, f))
      luz = (0.74 + (1.12 - sol * 0.14 - 0.74) * ameia) * (1 - 0.18 * (1 - suave(0, 0.1, dentro)))
    } else {
      const fiada = Math.floor((dentro + 3) / FIADA)
      const k = s / LAJE + (fiada % 2) * 0.5
      const junta = Math.min(k - Math.floor(k), 1 - (k - Math.floor(k)))
      // A ameia do lado da luz joga sombra no passeio.
      const naSombra = sol < 0 ? 1 - 0.34 * (1 - suave(PARAPEITO, PARAPEITO + 0.5, dentro)) : 1
      luz = (0.88 + sorte(12, fiada, Math.floor(k), Math.round(sol * 4)) * 0.12) * (1 - 0.14 * (1 - suave(0, 0.05 + passo, junta))) * naSombra
    }
    luz += ruido(x * 5, y * 5) * 0.13 + ruido(x * 0.7, y * 0.7) * 0.12
    por(q, pedra[0] * luz, pedra[1] * luz, pedra[2] * luz, cobre)
  }

  function pintarTrechos(T: Azulejo, daqui: readonly Trecho[]): void {
    const total = lado * lado
    const { perto, aoLongo, dirX, dirY } = (rascunho ??= { perto: new Float32Array(total), aoLongo: new Float32Array(total), dirX: new Float32Array(total), dirY: new Float32Array(total) })
    perto.fill(99)
    for (const { a, u, l, r, s } of daqui) {
      const [bx, by] = [a[0] + u[0] * l, a[1] + u[1] * l]
      const folga = r + 0.2
      cadaPixel(T, [Math.min(a[0], bx) - folga, Math.min(a[1], by) - folga, Math.max(a[0], bx) + folga, Math.max(a[1], by) + folga], (q, x, y) => {
        const t = entre((x - a[0]) * u[0] + (y - a[1]) * u[1], 0, l)
        const d = comprimento(x - a[0] - u[0] * t, y - a[1] - u[1] * t) - r
        if (d >= perto[q]) return
        const deQueLado = Math.sign((y - a[1]) * u[0] - (x - a[0]) * u[1])
        perto[q] = d
        aoLongo[q] = s + t
        dirX[q] = -u[1] * deQueLado
        dirY[q] = u[0] * deQueLado
      })
    }
    cadaPixel(T, T.caixa, (q, x, y) => {
      const d = perto[q]
      if (d > T.passo) return
      pixelDoMuro(q, x, y, -d, aoLongo[q], dirX[q] * SX + dirY[q] * SY, 1 - suave(-T.passo * 0.6, T.passo * 0.6, d), T.passo)
      if (d < 0) manchar(q, x, y, aoLongo[q], -d)
    })
  }

  function pintarPortao(T: Azulejo, { x: cx, y: cy, giro, vao, meio }: Portao): void {
    const [ux, uy] = [Math.cos(giro), Math.sin(giro)]
    const alcance = Math.max(vao, meio) + 2
    cadaPixel(T, [cx - alcance, cy - alcance, cx + alcance, cy + alcance], (q, x, y) => {
      const u = (x - cx) * ux + (y - cy) * uy
      const v = (y - cy) * ux - (x - cx) * uy
      if (Math.abs(u) > vao / 2 + 0.6) return
      // A boca do portão: a rua escurece embaixo do arco, dos dois lados.
      const boca = (1 - suave(meio, meio + 1.1, Math.abs(v))) * 0.55
      if (Math.abs(v) >= meio && boca > 0) escurecer(q, boca)
      const cobre = 1 - suave(meio - T.passo * 0.6, meio + T.passo * 0.6, Math.abs(v))
      if (cobre > 0) pixelDoMuro(q, x, y, meio - Math.abs(v), u + 50, Math.sign(v) * (-uy * SX + ux * SY), cobre, T.passo)
      // A fenda por onde desce a grade.
      const fenda = (1 - suave(0.1, 0.1 + T.passo, Math.abs(v - FENDA_DA_GRADE))) * (1 - suave(vao / 2 - 0.5, vao / 2 - 0.4, Math.abs(u)))
      if (fenda > 0) escurecer(q, fenda * 0.75)
    })
  }

  /** O cone de ardósia: dez águas, a luz de cada uma pela direção dela, fiadas em volta e a ponta clara. */
  function pintarChapeu(T: Azulejo, { x: cx, y: cy, raio }: Torre): void {
    const r = raio * 1.04
    const tinta = doEstilo ?? ARDOSIA
    cadaPixel(T, [cx - r - 0.1, cy - r - 0.1, cx + r + 0.1, cy + r + 0.1], (q, x, y) => {
      const a = Math.atan2(y - cy, x - cx)
      const eixo = ((Math.floor((a / (Math.PI * 2)) * AGUAS_DO_CHAPEU) + 0.5) / AGUAS_DO_CHAPEU) * Math.PI * 2
      const d = (comprimento(x - cx, y - cy) * Math.cos(a - eixo)) / Math.cos(Math.PI / AGUAS_DO_CHAPEU)
      const cobre = 1 - suave(r - T.passo * 0.6, r + T.passo * 0.6, d)
      if (cobre <= 0) return
      const fiada = d / 0.24
      const sol = -(Math.cos(eixo) * SX + Math.sin(eixo) * SY)
      const telha = (sorte(14, Math.floor(fiada), Math.floor((a * d) / 0.3)) - 0.5) * 0.14
      const beiral = 0.2 * suave(0.75, 1, fiada - Math.floor(fiada)) * entre(1.4 - T.passo * 8, 0, 1)
      const luz = 1 + sol * 0.3 + telha - beiral - 0.3 * suave(r - 0.12, r, d) + 0.3 * (1 - suave(0.02, 0.2, d))
      por(q, tinta[0] * luz, tinta[1] * luz, tinta[2] * luz, cobre)
    })
  }

  return {
    trocar,
    temAqui: (T) => [trechos, torres, portoes].some((b) => b.perto(T.caixa).length > 0),
    somarSombras(T) {
      for (const { a, u, l, r } of trechos.perto(T.caixa)) {
        const lugar = { x: a[0] + (u[0] * l) / 2, y: a[1] + (u[1] * l) / 2, giro: Math.atan2(u[1], u[0]), modelo: 0 }
        somarSombra(T, cantosDoLugar({ ...lugar, medida: [l, r * 2] }), SOMBRA_DO_MURO, 0.2, FORCA_DA_SOMBRA)
      }
      for (const { x, y, giro, vao, meio } of portoes.perto(T.caixa)) somarSombra(T, cantosDoLugar({ x, y, giro, modelo: 0, medida: [vao, (meio - SALIENCIA_DO_PORTAO) * 2] }), SOMBRA_DO_MURO, 0.2, FORCA_DA_SOMBRA)
      for (const { x, y, raio } of torres.perto(T.caixa)) somarSombra(T, voltaDoCirculo(x, y, raio, 14), SOMBRA_DA_TORRE, 0.2, FORCA_DA_SOMBRA)
    },
    pintar(T) {
      const daqui = trechos.perto(T.caixa)
      if (daqui.length > 0) pintarTrechos(T, daqui)
      for (const p of portoes.perto(T.caixa)) pintarPortao(T, p)
      for (const t of torres.perto(T.caixa)) {
        const pequena = t.raio < RAIO_DO_TORREAO
        if (doEstilo !== null || temChapeu(t.x, t.y)) pintarChapeu(T, t)
        else desenharPeca(T, { peca: pequena ? 'torreao' : 'torre', x: t.x, y: t.y, giro: 0, tam: t.raio / (pequena ? 1.83 : 2.5) })
      }
    },
  }
}
