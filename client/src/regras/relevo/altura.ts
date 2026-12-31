/**
 * A ALTURA NO MAPA: as perguntas que o resto do programa faz ao relevo, sem saber de malha. Cavernas e cidades entram por aqui.
 * Sem relevo no andar, tudo é 0 e nada muda. Pura.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import { alturaDoChao, chaoNoPonto, relevoDoAndar, relevosDoMapa, type MapaComAlturas, type RelevoDePe } from './dePe'
import { celulaEm, ehPedra, type PonteNaMalha } from './malha'
import { ALTURA_DO_OLHO, DEGRAU_DE_ANDAR } from './medidas'
import { pisoDaPonte } from './passagens'

export type FichaNoRelevo = RegionPoint & Partial<Pick<Token, 'movimento' | 'naPonte' | 'piso'>>

/** A diferença que ainda é o mesmo chão: um degrau de 1 já segura e já derruba. */
const MESMO_CHAO = 0.5
/** Na escada e na rampa a altura muda andando: até isto num passo de um quadrado, na diagonal também. */
const FOLGA_NA_ESCADA = 1.5
/** De quanto acima ou abaixo do piso da ponte ainda se está nele. */
const FOLGA_NA_PONTE = 1
/** Quem para bem em cima do lado do piso ainda está nele: é só o arredondamento da conta. */
const EM_CIMA_DO_LADO = 0.02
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

export type ForaDoChao = { readonly olho: number } & Pick<Token, 'movimento' | 'naPonte'>

/** A ficha que não está de pé no chão do lugar dela, para quem só guarda a casa: os olhos, a ponte e o voo. De pé no chão, `undefined`. */
export function foraDoChao(map: MapaComAlturas, ficha: FichaNoRelevo): ForaDoChao | undefined {
  const { naPonte, movimento } = ficha
  const olho = naPonte === undefined && voo(ficha) === 0 ? undefined : olhoDaFicha(map, ficha)
  return olho === undefined ? undefined : { olho, ...(naPonte === undefined ? {} : { naPonte }), ...(movimento === undefined ? {} : { movimento }) }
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
      if (M.caverna !== undefined) {
        // A rocha não é queda, e o que a jogadora não conhece da caverna quase sempre é rocha. Já o abismo não mostra o fundo a ninguém.
        if (M.caverna.rocha[q] !== 0 || (M.caverna.sozinha && M.conhecido?.[q] === 0)) continue
        if (M.caverna.abismo[q] === 1) return 'semFundo'
      }
      if (M.conhecido !== undefined && M.conhecido[q] === 0) semFundo = true
      else maior = Math.max(maior, h - M.H[q])
    }
  }
  return semFundo && maior === 0 ? 'semFundo' : maior === 0 ? null : maior
}

export type NoPasso = 'nada' | 'sobe' | { readonly cai: number; readonly para: RegionPoint }

/** Dá para ir parar ali, visto de `de`? Quem chama conhece as fichas e as paredes; o relevo, não. */
export type LugarLivre = (de: RegionPoint & { readonly olho?: number }, p: RegionPoint) => boolean

/**
 * O que o relevo faz com quem é levado de um quadrado ao vizinho, sem ter escolhido o passo: o empurrão da batalha. Sem lugar livre
 * embaixo ninguém cai: bate, como numa parede.
 */
export function oQueHaNoPasso(map: MapaComAlturas, ficha: FichaNoRelevo, para: RegionPoint, livre: LugarLivre = () => true): NoPasso {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || ficha.movimento?.jeito === 'voar') return 'nada'
  const { malha: M, grade } = r
  const q = celulaEm(M, para.x / grade, para.y / grade)
  if (q < 0) return 'nada'
  const z = alturaDeQuemEsta(r, ficha)
  const pisoAli = (p: PonteNaMalha): number | null => pisoDaPonte(p, para.x / grade, para.y / grade, 0.2)
  if (M.pontes.some((p) => Math.abs((pisoAli(p) ?? Infinity) - z) <= FOLGA_NA_PONTE)) return 'nada'
  const chao = chaoNoPonto(r, para)
  const naEscada = [chao, chaoNoPonto(r, ficha)].some((c) => c >= 0 && M.pass[c] !== 0)
  const desnivel = chao < 0 ? alemDaPedra(r, ficha, para, q, z) : M.Z[chao] - z
  if (Math.abs(desnivel) <= (chao >= 0 && naEscada ? FOLGA_NA_ESCADA : MESMO_CHAO)) return chao < 0 ? 'sobe' : 'nada'
  const pe = desnivel > 0 ? null : peDaQueda(r, ficha, para, z, livre)
  return pe === null ? 'sobe' : { cai: Math.round(z - alturaDoChao(r, pe)), para: pe }
}

const QUEDA_VAI_ATE = 8

/** `f` nos pontos de `para` em diante, no rumo de quem vem de `de`, até a primeira resposta. */
function adiante<T>({ grade }: RelevoDePe, de: RegionPoint, para: RegionPoint, passo: number, f: (p: RegionPoint) => T | null): T | null {
  const l = Math.hypot(para.x - de.x, para.y - de.y) || 1
  for (let s = 0; s <= QUEDA_VAI_ATE; s += passo) {
    const o = f({ x: para.x + ((para.x - de.x) / l) * s * grade, y: para.y + ((para.y - de.y) / l) * s * grade })
    if (o !== null) return o
  }
  return null
}

/** Quanto sobe (ou desce) quem atravessa a pedra que está em `q`: a pedra sobe de um chão, e quem está nele não a vence. */
function alemDaPedra(r: RelevoDePe, de: RegionPoint, para: RegionPoint, q: number, z: number): number {
  const { malha: M } = r
  if (z <= M.H[q] + MESMO_CHAO) return 0
  const chao = adiante(r, de, para, 0.25, (p) => {
    const c = chaoNoPonto(r, p)
    return c < 0 ? null : c
  })
  return (chao === null ? M.H[q] : M.Z[chao]) - z
}

/** O primeiro quadrado livre de chão mais baixo no rumo da queda; sem nenhum, o mais perto dali. */
function peDaQueda(r: RelevoDePe, de: FichaNoRelevo, para: RegionPoint, z: number, livre: LugarLivre): RegionPoint | null {
  const daqui = { x: de.x, y: de.y, olho: z + ALTURA_DO_OLHO }
  const serve = (p: RegionPoint): boolean => cabeDePe(r, p) && alturaDoChao(r, p) < z - MESMO_CHAO && livre(daqui, p)
  const noRumo = adiante(r, de, para, 0.5, ({ x, y }) => {
    const p = meioDoQuadrado(x, y, r.grade)
    return serve(p) ? p : null
  })
  return noRumo ?? lugarPerto(r, para, serve, QUEDA_VAI_ATE)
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
/** O meio de quadrado mais perto que serve, em anéis; `null` = nenhum a `ate` quadrados. */
export function lugarPerto({ grade }: RelevoDePe, p: RegionPoint, serve: (p: RegionPoint) => boolean, ate = PROCURA_ATE): RegionPoint | null {
  const [i0, j0] = [Math.floor(p.x / grade), Math.floor(p.y / grade)]
  for (let r = 0; r < ate; r += 1) {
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
    // A folga é de quem já está nela. Quem vem de outra ponte, num cruzamento, só passa para esta por dentro dos lados dela.
    const dentro = pisoDaPonte(p, x, y, EM_CIMA_DO_LADO)
    const piso = dentro ?? (p.id === ficha.naPonte ? pisoDaPonte(p, x, y, 0.2) : null)
    if (piso === null) continue
    // Na ponta o piso e o chão estão na mesma altura: ali já é chão.
    if (chao >= 0 && Math.abs(r.malha.Z[chao] - piso) <= 0.6) return undefined
    // E onde o lado já não segura, quem pôs o pé para fora desceu, mesmo que ali embaixo não caiba ninguém de pé.
    const q = celulaEm(r.malha, x, y)
    if (dentro === null && q >= 0 && r.malha.face[q] === 0 && Math.abs(r.malha.Z[q] - piso) <= DEGRAU_DE_ANDAR) return undefined
    if (camada === 'cima' || chao < 0 || Math.abs(piso - z) <= Math.abs(r.malha.Z[chao] - z)) return p.id
  }
  return undefined
}

/**
 * Por cima ou por baixo da ponte no fim de um caminho: cada passo parte da altura do anterior. Contado da saída direto ao fim, quem subiu
 * a rampa e entrou na ponte no mesmo gesto acabaria embaixo dela. `undefined` = andar sem ponte.
 */
export function camadaNoFimDoCaminho(map: MapaComAlturas, ficha: FichaNoRelevo, caminho: readonly RegionPoint[]): 'cima' | 'baixo' | undefined {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || r.malha.pontes.length === 0) return undefined
  const fim = caminho.reduce<FichaNoRelevo>((eu, { x, y }) => ({ ...eu, x, y, naPonte: ponteDepoisDoPasso(map, eu, { x, y }) }), ficha)
  return fim.naPonte === undefined ? 'baixo' : 'cima'
}

/**
 * Os lugares em que ela anda no piso de uma ponte, sem tocar no que passa embaixo (a água da garganta). Quem está na margem conta a
 * ponte que está na altura dela; quem anda no fundo, a que passa lá em cima não. `null` = andar sem ponte.
 */
export function sobrePonteDoRelevo(map: MapaComAlturas, ficha: FichaNoRelevo): ((p: RegionPoint) => boolean) | null {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || r.malha.pontes.length === 0) return null
  const z = alturaDosPes(r, ficha)
  const pontes = r.malha.pontes.filter((p) => naAlturaDa(p, ficha, z))
  return pontes.length === 0 ? null : (p) => pontes.some((ponte) => pisoDaPonte(ponte, p.x / r.grade, p.y / r.grade, 0.2) !== null)
}

const alturaDosPes = (r: RelevoDePe, ficha: FichaNoRelevo): number => alturaDeQuemEsta(r, ficha) - voo(ficha)
/** Está no piso desta ponte, ou na altura de uma das pontas dela. */
const naAlturaDa = (p: PonteNaMalha, { naPonte }: FichaNoRelevo, z: number): boolean => p.id === naPonte || Math.min(Math.abs(p.za - z), Math.abs(p.zb - z)) <= FOLGA_NA_PONTE

type FichaComCorpo = FichaNoRelevo & Pick<Token, 'size'>

/**
 * A ponte separa `ficha` de cada outra? Quem está em cima e quem passa embaixo não se barram. Quem está de pé na margem já conta como em
 * cima, antes do primeiro passo na ponte. Na ponta o piso chega ao chão, e as duas se encontram. `null` = andar sem ponte.
 */
export function quemAPonteSepara(map: MapaComAlturas & Pick<MapData, 'grid'>, ficha: FichaComCorpo): ((outra: FichaComCorpo) => boolean) | null {
  const r = relevoDoAndar(map, pisoDe(ficha))
  if (r === undefined || r.malha.pontes.length === 0) return null
  const z = alturaDosPes(r, ficha)
  return (outra) => {
    const corpos = ((tokenSizeInSquares(ficha) + tokenSizeInSquares(outra)) * map.grid) / 2 / r.grade
    return r.malha.pontes.some((p) => {
      const piso = pisoDaPonte(p, outra.x / r.grade, outra.y / r.grade, corpos)
      if (piso === null) return false
      if (outra.naPonte === p.id) return !naAlturaDa(p, ficha, z) && piso - z > FOLGA_NA_PONTE
      return naAlturaDa(p, ficha, z) && piso - alturaDosPes(r, outra) > FOLGA_NA_PONTE
    })
  }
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
  if (relevosDoMapa(map).length === 0) return map
  const tokens = map.tokens.map((t) => (t.id === id ? comAPonte(map, t, t, camada) : t))
  return tokens.some((t, i) => t !== map.tokens[i]) ? { ...map, tokens } : map
}

/** O mapa com cada ficha que andou por cima ou por baixo das pontes, conforme a altura de onde veio. Sem relevo, o próprio mapa. */
export function comAsPontes(antes: MapData, depois: MapData, camada?: 'cima' | 'baixo'): MapData {
  if (relevosDoMapa(antes).length === 0 && !depois.tokens.some((t) => t.naPonte !== undefined)) return depois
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
