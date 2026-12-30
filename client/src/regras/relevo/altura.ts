/**
 * A ALTURA NO MAPA: as perguntas que o resto do programa faz ao relevo, sem saber de malha. Cavernas e cidades entram por aqui.
 * Sem relevo no andar, tudo é 0 e nada muda. Pura.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { alturaDoChao, chaoNoPonto, relevoDoAndar, type MapaComAlturas, type RelevoDePe } from './dePe'
import { celulaEm, ehPedra } from './malha'
import { ALTURA_DO_OLHO } from './medidas'
import { pisoDaPonte } from './passagens'

export type FichaNoRelevo = RegionPoint & Partial<Pick<Token, 'movimento' | 'naPonte' | 'piso'>>

/** A diferença de altura que um passo de um quadrado vence. */
const DEGRAU_DO_PASSO = 1.25
/** Até onde a ficha sente a beira, em quadrados. */
const PERTO_DA_BEIRA = 1.6

export function alturaNoPonto(map: MapaComAlturas, p: RegionPoint, piso = 0): number {
  const r = relevoDoAndar(map, piso)
  return r === undefined ? 0 : alturaDoChao(r, p)
}

/** Voando, a altura vale a partir do chão que está embaixo. */
const voo = ({ movimento }: FichaNoRelevo): number => (movimento?.jeito === 'voar' ? (movimento.altura ?? 1) : 0)

export function alturaDeQuemEsta(r: RelevoDePe, ficha: FichaNoRelevo): number {
  const ponte = ficha.naPonte === undefined ? undefined : r.malha.pontes.find((v) => v.id === ficha.naPonte)
  const piso = ponte === undefined ? null : pisoDaPonte(ponte, ficha.x / r.grade, ficha.y / r.grade, 0.6)
  return (piso ?? alturaDoChao(r, ficha)) + voo(ficha)
}

/** Onde a ficha está de pé: o chão, a ponte ou o ar. */
export function alturaDaFichaNoMapa(map: MapaComAlturas, ficha: FichaNoRelevo): number {
  const r = relevoDoAndar(map, pisoDe(ficha))
  return r === undefined ? 0 : alturaDeQuemEsta(r, ficha)
}

/** A altura dos olhos dela; `undefined` = andar sem relevo, e a visão é a de sempre. */
export function olhoDaFicha(map: MapaComAlturas, ficha: FichaNoRelevo): number | undefined {
  const r = relevoDoAndar(map, pisoDe(ficha))
  return r === undefined ? undefined : alturaDeQuemEsta(r, ficha) + ALTURA_DO_OLHO
}

/** De onde ela olha: o ponto e, havendo relevo, a altura dos olhos. */
export function comOOlho<P extends RegionPoint>(map: MapaComAlturas, ficha: FichaNoRelevo, ponto: P): P & { olho?: number } {
  const olho = olhoDaFicha(map, ficha)
  return olho === undefined ? ponto : { ...ponto, olho }
}

/** Quadrados a mais de vista por 1 de altura, e até quantos somam. */
const LONGE_POR_ALTURA = 2
const LONGE_NO_MAXIMO = 40

/** Quanto mais longe se vê dali de cima, em px de mundo: 0 no chão, no andar sem relevo e com o controle desligado. */
export function veMaisLonge(map: MapaComAlturas, ficha: FichaNoRelevo): number {
  const piso = pisoDe(ficha)
  const r = relevoDoAndar(map, piso)
  if (r === undefined || map.alturas?.find((a) => pisoDe(a) === piso)?.cara.veLonge !== true) return 0
  return Math.min(LONGE_NO_MAXIMO, Math.max(0, alturaDeQuemEsta(r, ficha)) * LONGE_POR_ALTURA) * r.grade
}

export type QuedaPerto = number | 'semFundo'

/** O tamanho da maior queda ao lado dela; `'semFundo'` = ela não conhece o fundo. `null` = nenhuma beira por perto. */
export function quedaPerto(map: MapaComAlturas, ficha: FichaNoRelevo): QuedaPerto | null {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || voo(ficha) > 0) return null
  const { malha: M, grade } = r
  const h = Math.round(alturaDeQuemEsta(r, ficha))
  const [x, y] = [ficha.x / grade, ficha.y / grade]
  let maior = 0
  let semFundo = false
  const volta = Math.ceil(PERTO_DA_BEIRA * 2)
  const [ci, cj] = [Math.floor(x * 2), Math.floor(y * 2)]
  for (let j = Math.max(0, cj - volta); j <= Math.min(M.A - 1, cj + volta); j += 1) {
    for (let i = Math.max(0, ci - volta); i <= Math.min(M.L - 1, ci + volta); i += 1) {
      const q = j * M.L + i
      if (Math.hypot((i + 0.5) / 2 - x, (j + 0.5) / 2 - y) > PERTO_DA_BEIRA || M.H[q] >= h || M.pass[q] !== 0) continue
      if (M.conhecido !== undefined && M.conhecido[q] === 0) semFundo = true
      else maior = Math.max(maior, h - M.H[q])
    }
  }
  return semFundo && maior === 0 ? 'semFundo' : maior === 0 ? null : maior
}

export type NoPasso = 'nada' | 'sobe' | { readonly cai: number; readonly para: RegionPoint }

/** O que o relevo faz com quem é levado de um quadrado ao vizinho, sem ter escolhido o passo: o empurrão da batalha. */
export function oQueHaNoPasso(map: MapaComAlturas, ficha: FichaNoRelevo, para: RegionPoint): NoPasso {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || ficha.movimento?.jeito === 'voar') return 'nada'
  const { malha: M, grade } = r
  const q = celulaEm(M, para.x / grade, para.y / grade)
  if (q < 0) return 'nada'
  const z = alturaDeQuemEsta(r, ficha)
  const ponte = M.pontes.find((p) => p.id === ficha.naPonte)
  if (ponte !== undefined && pisoDaPonte(ponte, para.x / grade, para.y / grade, 0.2) !== null) return 'nada'
  const chao = chaoNoPonto(r, para)
  if (chao >= 0 && Math.abs(M.Z[chao] - z) <= DEGRAU_DO_PASSO) return 'nada'
  if ((chao < 0 ? M.H[q] : M.Z[chao]) > z - DEGRAU_DO_PASSO) return 'sobe'
  const pe = peDaQueda(r, ficha, para, z)
  return pe === null ? 'sobe' : { cai: Math.round(z - alturaDoChao(r, pe)), para: pe }
}

const QUEDA_VAI_ATE = 8

/** O primeiro quadrado de chão firme na direção da queda; sem nenhum, o mais perto dali. */
function peDaQueda(r: RelevoDePe, de: RegionPoint, para: RegionPoint, z: number): RegionPoint | null {
  const { grade } = r
  const l = Math.hypot(para.x - de.x, para.y - de.y) || 1
  const [ux, uy] = [(para.x - de.x) / l, (para.y - de.y) / l]
  const embaixo = (p: RegionPoint): boolean => cabeDePe(r, p) && alturaDoChao(r, p) < z - DEGRAU_DO_PASSO
  for (let s = 0; s <= QUEDA_VAI_ATE; s += 0.5) {
    const p = meioDoQuadrado(para.x + ux * s * grade, para.y + uy * s * grade, grade)
    if (embaixo(p)) return p
  }
  return lugarPerto(r, para, embaixo)
}

export const meioDoQuadrado = (x: number, y: number, grade: number): RegionPoint => ({ x: (Math.floor(x / grade) + 0.5) * grade, y: (Math.floor(y / grade) + 0.5) * grade })

const CORPO: readonly (readonly [number, number])[] = [[0, 0], [0.24, 0.24], [-0.24, 0.24], [0.24, -0.24], [-0.24, -0.24]]
/** O corpo de uma ficha cabe de pé neste ponto? */
export function cabeDePe({ malha: M, grade }: RelevoDePe, p: RegionPoint): boolean {
  return CORPO.every(([i, j]) => {
    const q = celulaEm(M, p.x / grade + i, p.y / grade + j)
    return q >= 0 && !ehPedra(M, q)
  })
}

const PROCURA_ATE = 40
/** O meio de quadrado mais perto que serve, em anéis; `null` = nenhum a 40 quadrados. */
export function lugarPerto({ grade }: RelevoDePe, p: RegionPoint, serve: (p: RegionPoint) => boolean): RegionPoint | null {
  const [i0, j0] = [Math.floor(p.x / grade), Math.floor(p.y / grade)]
  for (let r = 0; r < PROCURA_ATE; r += 1) {
    let melhor: RegionPoint | null = null
    let perto = Infinity
    for (let j = -r; j <= r; j += 1) {
      for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : Math.max(1, r * 2)) {
        const lugar = { x: (i0 + i + 0.5) * grade, y: (j0 + j + 0.5) * grade }
        const d = Math.hypot(lugar.x - p.x, lugar.y - p.y)
        if (d < perto && serve(lugar)) {
          melhor = lugar
          perto = d
        }
      }
    }
    if (melhor !== null) return melhor
  }
  return null
}

/**
 * Em que ponte ela fica depois de chegar a um ponto: por cima ou por baixo se decide pela altura de onde ela veio. `camada` é a
 * escolha do mestre com o teclado. `undefined` = no chão.
 */
export function ponteDepoisDoPasso(map: MapaComAlturas, ficha: FichaNoRelevo, para: RegionPoint, camada?: 'cima' | 'baixo'): string | undefined {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || r.malha.pontes.length === 0 || camada === 'baixo') return undefined
  const [x, y] = [para.x / r.grade, para.y / r.grade]
  const z = alturaDeQuemEsta(r, ficha) - voo(ficha)
  const chao = chaoNoPonto(r, para)
  for (const p of r.malha.pontes) {
    const piso = pisoDaPonte(p, x, y, 0.2)
    if (piso === null) continue
    // Na ponta o piso e o chão estão na mesma altura: ali já é chão.
    if (chao >= 0 && Math.abs(r.malha.Z[chao] - piso) <= 0.6) return undefined
    if (camada === 'cima' || chao < 0 || Math.abs(piso - z) <= Math.abs(r.malha.Z[chao] - z)) return p.id
  }
  return undefined
}

/** A ficha com a ponte certa para onde chegou; a mesma ficha quando nada muda. */
function comAPonte(map: MapaComAlturas, antes: Token, depois: Token, camada?: 'cima' | 'baixo'): Token {
  const ponte = ponteDepoisDoPasso(map, antes, depois, camada)
  if (ponte === depois.naPonte) return depois
  if (ponte !== undefined) return { ...depois, naPonte: ponte }
  const { naPonte: _desceu, ...noChao } = depois
  return noChao
}

/** O mapa com a ficha do lado da ponte que o mestre escolheu, sem ela sair do lugar. Longe de ponte, o próprio mapa. */
export function naPonteEscolhida(map: MapData, id: string, camada: 'cima' | 'baixo'): MapData {
  if (map.alturas === undefined) return map
  const tokens = map.tokens.map((t) => (t.id === id ? comAPonte(map, t, t, camada) : t))
  return tokens.some((t, i) => t !== map.tokens[i]) ? { ...map, tokens } : map
}

/** O mapa com cada ficha que andou por cima ou por baixo das pontes, conforme a altura de onde veio. Sem relevo, o próprio mapa. */
export function comAsPontes(antes: MapData, depois: MapData, camada?: 'cima' | 'baixo'): MapData {
  if (antes.alturas === undefined && !depois.tokens.some((t) => t.naPonte !== undefined)) return depois
  const vinha = new Map(antes.tokens.map((t) => [t.id, t]))
  let mudou = false
  const tokens = depois.tokens.map((t) => {
    const de = vinha.get(t.id)
    if (de === undefined || (de.x === t.x && de.y === t.y && pisoDe(de) === pisoDe(t))) return t
    const nova = comAPonte(antes, de, t, camada)
    mudou ||= nova !== t
    return nova
  })
  return mudou ? { ...depois, tokens } : depois
}
