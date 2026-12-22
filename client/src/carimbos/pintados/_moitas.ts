/**
 * AS MOITAS vistas de cima (não é carimbo): o que as peças da família dividem.
 *
 * A folha de `_folha.ts` é a da copa e a do capim: duas pontas finas e nada por dentro. A planta do chão tem poucas folhas,
 * e quem olha vê cada uma. Por isso a FOLHA DE PERFIL: a largura vem de uma tabela (do dedo redondo à folha recortada em
 * lobos), a nervura é clara, as de lado saem dela em risquinhos e o pé afunda no escuro do miolo.
 */
import { passoSuave, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, texturaDaFolha, VOLTA, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export type Escada = readonly Rgb[]

/** Um quarto de volta do seno: sobe de 0 a 1 e chega macio. */
export const quarto = (t: number): number => Math.sin((Math.min(1, Math.max(0, t)) * Math.PI) / 2)

/** Leva um ponto do desenho parado para o lugar dele com o giro. */
export function girador(giro: number): (x: number, y: number) => Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return (x, y) => [x * co - y * si, x * si + y * co]
}

/** Um disco do desenho (o gomo da moita, o centro da roseta), antes do giro, em frações do meio lado do quadro. */
export type Disco = readonly [x: number, y: number, raio: number]

/** O disco já no lugar, em px do protótipo. */
export interface Centro {
  readonly x: number
  readonly y: number
  readonly raio: number
}

export function discosNoLugar(desenho: readonly Disco[], giro: number, meio: number): Centro[] {
  const gira = girador(giro)
  return desenho.map(([x, y, raio]) => {
    const [px, py] = gira(x * meio, y * meio)
    return { x: px, y: py, raio: raio * meio }
  })
}

// ---------- a folha de perfil ----------

/** Em quantos passos a largura é guardada, do pé à ponta. */
const PASSOS = 64

export interface Perfil {
  /** Meia largura em cada passo, de 0 a 1. */
  readonly meia: Float32Array
  /** Quanto o recorte da beira corre para a ponta: 0 = beira lisa; na recortada, o corte acompanha a nervura de lado. */
  readonly corre: number
}

export function perfil(meia: (t: number) => number, corre = 0): Perfil {
  return { meia: Float32Array.from({ length: PASSOS + 1 }, (_, i) => Math.max(0, meia(i / PASSOS))), corre }
}

export interface FolhaDePerfil {
  /** O pé da folha, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  /** A largura dela onde o perfil vale 1. */
  readonly largura: number
  /** Quanto a ponta sai de lado, em fração do comprimento: 0 = reta. */
  readonly curva: number
  readonly perfil: Perfil
}

export function formaDoPerfil(f: FolhaDePerfil): Forma {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  const { meia, corre } = f.perfil
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i <= PASSOS; i += 2) {
    const w = M * meia[i] + 0.3
    const u = (i / PASSOS) * L + corre * w
    const meio = (f.curva * u * u) / L
    for (const v of [meio - w, meio + w]) {
      const x = f.x + u * co - v * si
      const y = f.y + u * si + v * co
      b[0] = Math.min(b[0], x)
      b[1] = Math.min(b[1], y)
      b[2] = Math.max(b[2], x)
      b[3] = Math.max(b[3], y)
    }
  }
  return {
    b,
    d(x, y) {
      const dx = x - f.x
      const dy = y - f.y
      const u = dx * co + dy * si
      const t = u / L
      const e = -dx * si + dy * co - f.curva * u * t
      const longe = Math.abs(e)
      const s = t - (corre * longe) / L
      if (s <= 0) return Math.hypot(u, e) - M * meia[0]
      if (s >= 1) return Math.hypot(u - L, e)
      const k = s * PASSOS
      const i = Math.floor(k)
      const salto = meia[i + 1] - meia[i]
      // Quanto a beira abre por px andado: sem dividir pela inclinação, a borda da folha recortada saía grossa.
      const abre = (M * salto * PASSOS) / L
      const deLado = 1 + abre * corre
      return (longe - M * (meia[i] + salto * (k - i))) / Math.hypot(deLado, abre + (e >= 0 ? 2 : -2) * f.curva * t * deLado)
    },
  }
}

export interface PinturaDoPerfil {
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  /** A folha é um arco: a ponta cai. A da folha virada para a luz clareia isto, a da outra escurece. */
  readonly arco: number
  /** Quanto o pé afunda no escuro, e até onde (fração do comprimento). */
  readonly pe: number
  readonly atePe: number
  /** A cor da nervura do meio e a meia largura dela no pé (px). */
  readonly nervura: Rgb
  readonly grossa: number
  /** As nervuras de lado: quantas em cada metade, quanto correm para a ponta e quanto clareiam. Sem elas, a folha é lisa. */
  readonly deLado?: { readonly quantas: number; readonly corre: number; readonly forca: number }
}

/** Meia largura, em px, da passagem entre as duas metades. */
const MEIA_DA_DOBRA = 0.6
/** Meia largura (px) da nervura de lado. */
const MEIA_DO_RISCO = 0.55
/** Quanto a folha estufa entre duas nervuras de lado, em fração da força delas. */
const ESTUFA = 0.55
/** Onde a nervura de lado começa a sumir e onde some (fração da meia largura). */
const RISCO_SOME = [0.45, 0.95] as const
/** Em que ponto do comprimento o arco da folha fica deitado, sem ganhar nem perder luz. */
const TOPO_DO_ARCO = 0.4
/** Quanto da nervura do meio chega à ponta. */
const NERVURA_NA_PONTA = 0.3

function texturaDoPerfil(f: FolhaDePerfil, o: PinturaDoPerfil): Textura {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  const paraALuz = -si * LUZ_X + co * LUZ_Y
  const { dobra, arco, pe, atePe, nervura, grossa, deLado } = o
  const naPonta = arco * (co * LUZ_X + si * LUZ_Y)
  // A distância em px entre duas nervuras de lado, medida de través a elas.
  const vao = deLado === undefined ? 0 : L / deLado.quantas / Math.hypot(1, deLado.corre)
  return (_u, _v, x, y, p, s, escala) => {
    const dx = x - f.x
    const dy = y - f.y
    const u = dx * co + dy * si
    const t = Math.min(1, Math.max(0, u / L))
    const e = -dx * si + dy * co - f.curva * u * t
    const longe = Math.abs(e)
    let luz = dobra * paraALuz * Math.min(1, Math.max(-1, e / MEIA_DA_DOBRA)) + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.05
    luz += naPonta * (t - TOPO_DO_ARCO) - pe * (1 - passoSuave(0, atePe, t))
    if (deLado !== undefined) {
      const fase = (t - (deLado.corre * longe) / L) * deLado.quantas
      const entre = fase - Math.floor(fase)
      luz += deLado.forca * ESTUFA * (Math.sin(entre * Math.PI) - 0.64)
      const perto = 1 - (Math.min(entre, 1 - entre) * vao) / MEIA_DO_RISCO
      if (perto > 0) {
        const i = Math.min(PASSOS, Math.round(t * PASSOS))
        luz += deLado.forca * perto * (1 - passoSuave(RISCO_SOME[0], RISCO_SOME[1], longe / Math.max(0.5, M * f.perfil.meia[i])))
      }
    }
    const naNervura = Math.min(1, Math.max(0, (grossa * (1 - (1 - NERVURA_NA_PONTA) * t) - longe) * escala + 0.5)) * (1 - passoSuave(0.86, 0.98, t))
    if (naNervura > 0) {
      s[0] += (nervura[0] - s[0]) * naNervura
      s[1] += (nervura[1] - s[1]) * naNervura
      s[2] += (nervura[2] - s[2]) * naNervura
    }
    s[3] += luz
  }
}

/** Põe a folha na cena, por cima do que já está lá. */
export function porPerfil(c: ContextoDoCarimbo, cena: Cena, f: FolhaDePerfil, cor: Rgb, o: PinturaDoPerfil, daPeca: OpcoesDaPeca): void {
  cena.partes.push(c.peca(formaDoPerfil(f), { classe: 'folha', rgb: cor }, { textura: texturaDoPerfil(f, o), ...daPeca }))
}

// ---------- a roda de folhas ----------

/** Uma roda da roseta. As medidas são frações do raio dela. */
export interface Roda {
  readonly folhas: number
  /** O comprimento da menor e da maior: todas iguais, a roseta lia como flor. */
  readonly comprimento: readonly [number, number]
  /** Em fração do comprimento. */
  readonly largura: number
  /** A que distância do centro fica o pé. */
  readonly pe: number
  /** Quanto a folha foge do lugar dela na roda, em passos da roda, e do rumo certo, em radianos. */
  readonly torta: number
  readonly vira: number
  readonly curva: number
  /** O degrau dela na escada de cores. */
  readonly tom: number
  /** Em vez da volta inteira, um leque virado para a luz, com esta abertura (radianos). */
  readonly leque?: number
}

export interface FolhaPosta {
  readonly folha: FolhaDePerfil
  readonly tom: number
  /** De -1 (virada para a sombra) a 1 (virada para a luz). */
  readonly virada: number
  readonly semente: number
}

/** O rumo da luz no chão, em radianos. */
const PARA_A_LUZ = Math.atan2(LUZ_Y, LUZ_X)

/** As folhas de uma roda, na ordem de pintar: uma sim, uma não, para nenhuma volta inteira ficar uma por cima da outra. */
export function folhasDaRoda(semente: number, salto: number, centro: Centro, roda: Roda, dela: Perfil, defasagem: number): FolhaPosta[] {
  const sorte = sorteioDaPeca(semente, salto)
  const n = roda.folhas
  const [menor, maior] = roda.comprimento
  const ordem = [...Array(n).keys()].sort((a, b) => (a % 2) - (b % 2) || a - b)
  return ordem.map((i) => {
    const lugar = (i + 0.5 + (sorte(i, 1) - 0.5) * roda.torta) / n
    const a = roda.leque === undefined ? defasagem + lugar * VOLTA : PARA_A_LUZ + (lugar - 0.5) * roda.leque
    const rumo = a + (sorte(i, 2) - 0.5) * roda.vira
    const comprimento = centro.raio * (menor + (maior - menor) * sorte(i, 3))
    return {
      folha: {
        x: centro.x + Math.cos(a) * roda.pe * centro.raio,
        y: centro.y + Math.sin(a) * roda.pe * centro.raio,
        rumo,
        comprimento,
        largura: comprimento * roda.largura * (0.9 + 0.2 * sorte(i, 4)),
        curva: (sorte(i, 5) - 0.5) * 2 * roda.curva,
        perfil: dela,
      },
      tom: roda.tom + (sorte(i, 6) - 0.5) * 0.6,
      virada: Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y,
      semente: salto + i,
    }
  })
}

// ---------- a folhinha dos raminhos ----------

/** A folha miúda e pontuda, com o pé escuro: é ele que a separa da folha de cima. */
function texturaComPe(f: Folha, { dobra, nervura, pe }: PinturaDaFolhinha): Textura {
  const dobrada = texturaDaFolha(f, dobra, nervura)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  return (u, v, x, y, p, s, escala) => {
    dobrada(u, v, x, y, p, s, escala)
    s[3] -= pe * (1 - passoSuave(0.05, 0.6, ((x - f.x) * co + (y - f.y) * si) / f.comprimento))
  }
}

export interface PinturaDaFolhinha {
  readonly dobra: number
  readonly nervura: number
  readonly pe: number
}

export function porFolhinha(c: ContextoDoCarimbo, cena: Cena, f: Folha, cor: Rgb, o: PinturaDaFolhinha, daPeca: OpcoesDaPeca): void {
  cena.partes.push(c.peca(formaDaFolha(f), { classe: 'folha', rgb: cor }, { textura: texturaComPe(f, o), ...daPeca }))
}
