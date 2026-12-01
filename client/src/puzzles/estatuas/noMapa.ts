/**
 * EMPURRAR ESTÁTUAS NO MAPA (pedido de 19/11, feito em 01/12): a regra da
 * galeria da tela (`estatuas.ts`: empurrar pede a casa da frente e a de trás
 * livres; puxar, a da frente e mais uma) andando no mapa de verdade. A colisão
 * é a do passo da ficha (`validateTokenMove`): parede, porta fechada, objeto
 * que barra, água, abismo e fora do chão barram a estátua e a pessoa do mesmo
 * jeito. Por cima, só o que é desta galeria: outra estátua, outra ficha e as
 * casas que o host diz barradas (a Muralha de pé na batalha).
 *
 * Cada estátua ocupa a casa do centro dela; ela e a ficha andam uma casa
 * (`map.grid`), sem encaixar no centro da casa. Puro: o host confere e grava.
 */
import { validateTokenMove } from '../../lib/moveValidation'
import { findOccupant } from '../../lib/movementRules'
import type { MapData, Prop, Token } from '../../types/map'
import { DIRECOES_DA_BOLINHA, type DirecaoDaBolinha, type EstatuasNoMapa } from '../tipos'

export interface CasaNoMapa {
  col: number
  row: number
}

export const PASSO_NO_MAPA: Readonly<Record<DirecaoDaBolinha, { dx: number; dy: number }>> = { cima: { dx: 0, dy: -1 }, direita: { dx: 1, dy: 0 }, baixo: { dx: 0, dy: 1 }, esquerda: { dx: -1, dy: 0 } }

export function casaDoPonto(x: number, y: number, grid: number): CasaNoMapa {
  return { col: Math.floor(x / grid), row: Math.floor(y / grid) }
}

export function chaveDaCasa(casa: CasaNoMapa): string {
  return `${casa.col},${casa.row}`
}

function mesmaCasa(a: CasaNoMapa, b: CasaNoMapa): boolean {
  return a.col === b.col && a.row === b.row
}

function andar(casa: CasaNoMapa, direcao: DirecaoDaBolinha, passos = 1): CasaNoMapa {
  return { col: casa.col + PASSO_NO_MAPA[direcao].dx * passos, row: casa.row + PASSO_NO_MAPA[direcao].dy * passos }
}

/** O centro da casa, em px. */
export function centroDaCasa(casa: CasaNoMapa, grid: number): { x: number; y: number } {
  return { x: (casa.col + 0.5) * grid, y: (casa.row + 0.5) * grid }
}

/** As estátuas da galeria que existem no mapa agora, com a casa de cada uma. */
function estatuasDoMapa(props: readonly Prop[], noMapa: EstatuasNoMapa, grid: number): { prop: Prop; casa: CasaNoMapa }[] {
  const saida: { prop: Prop; casa: CasaNoMapa }[] = []
  for (const { propId } of noMapa.estatuas) {
    const prop = props.find((p) => p.id === propId)
    if (prop !== undefined) saida.push({ prop, casa: casaDoPonto(prop.x, prop.y, grid) })
  }
  return saida
}

/**
 * Toda marca tem estátua? A marca que pede uma estátua quer a dela; as outras,
 * qualquer uma. Marca apagada do mapa nunca fica coberta (o mestre vê na ficha).
 */
export function marcasCobertas(props: readonly Prop[], noMapa: EstatuasNoMapa, grid: number): boolean {
  if (noMapa.marcas.length === 0) return false
  const estatuas = estatuasDoMapa(props, noMapa, grid)
  return noMapa.marcas.every((marca) => {
    const prop = props.find((p) => p.id === marca.propId)
    if (prop === undefined) return false
    const casa = casaDoPonto(prop.x, prop.y, grid)
    return estatuas.some((e) => mesmaCasa(e.casa, casa) && (marca.estatua === undefined || marca.estatua === e.prop.id))
  })
}

/** O empurrão feito: onde a estátua e a ficha ficam (centros, em px) e se agora toda marca tem estátua. */
export interface EmpurraoNoMapa {
  estatua: { propId: string; x: number; y: number }
  ficha: { tokenId: string; x: number; y: number }
  nasMarcas: boolean
}

export type RecusaDoEmpurraoNoMapa = 'mudou' | 'estatua_longe' | 'estatua_travada'

export interface PedidoDeEmpurraoNoMapa {
  /** O mapa do piso da ficha (o host passa `mapaDoPiso`). */
  map: MapData
  noMapa: EstatuasNoMapa
  podePuxar: boolean
  propId: string
  tokenId: string
  direcao: DirecaoDaBolinha
  puxar: boolean
  playerId: string
  ownership: Record<string, string[]>
  /** Casas que barram por fora do mapa (`'col,row'`): a Muralha de pé na batalha da cena. */
  casasBarradas?: ReadonlySet<string>
  /** O objeto que o jogador está vendo (`TokenMoveOptions.objetoAVista`). */
  objetoAVista?: (prop: Prop) => boolean
}

const ID_DO_FANTASMA = '__estatua_que_anda__'
const DONO_DO_FANTASMA = '__estatuas__'
/** Folga para conferir que o passo não foi encurtado (passo máximo da cena): meio px. */
const FOLGA_PX = 0.5

/** O passo de uma casa vale pelas regras do passo da ficha? `ficha` = quem anda (a real, ou o fantasma da estátua). */
function passoValido(map: MapData, ficha: Token, para: { x: number; y: number }, playerId: string, ownership: Record<string, string[]>, objetoAVista: PedidoDeEmpurraoNoMapa['objetoAVista']): boolean {
  const resultado = validateTokenMove(map, { playerId, tokenId: ficha.id, x: para.x, y: para.y }, ownership, { occupants: [], ...(objetoAVista === undefined ? {} : { objetoAVista }) })
  return resultado.ok && resultado.landing === undefined && Math.abs(resultado.x - para.x) <= FOLGA_PX && Math.abs(resultado.y - para.y) <= FOLGA_PX
}

/** A estátua como uma ficha de uma casa, solta, para o passo dela usar a mesma colisão da ficha. */
function fantasmaDaEstatua(token: Token, estatua: Prop): Token {
  const { congelado: _congelado, ...solta } = token
  return { ...solta, id: ID_DO_FANTASMA, x: estatua.x, y: estatua.y, size: 1, locked: false }
}

/**
 * A jogadora empurra (ou puxa) a estátua `propId` com a ficha `tokenId`. A
 * ficha tem de estar na casa de trás (empurrar) ou na da frente (puxar), em
 * linha reta. Volta o empurrão feito, ou por que não.
 */
export function empurrarNoMapa(pedido: PedidoDeEmpurraoNoMapa): EmpurraoNoMapa | RecusaDoEmpurraoNoMapa {
  const { map, noMapa, direcao, puxar } = pedido
  const grid = map.grid
  if (!(grid > 0)) return 'mudou'
  const estatua = map.props.find((p) => p.id === pedido.propId)
  const token = map.tokens.find((t) => t.id === pedido.tokenId)
  if (estatua === undefined || token === undefined || !noMapa.estatuas.some((e) => e.propId === estatua.id)) return 'mudou'
  if (puxar && !pedido.podePuxar) return 'mudou'
  const casaDaEstatua = casaDoPonto(estatua.x, estatua.y, grid)
  const casaDaFicha = casaDoPonto(token.x, token.y, grid)
  // Empurrar: a ficha atrás da estátua. Puxar: a ficha na frente, e ela recua mais uma casa.
  const ondeAFichaFica = puxar ? andar(casaDaEstatua, direcao) : andar(casaDaEstatua, direcao, -1)
  if (!mesmaCasa(casaDaFicha, ondeAFichaFica)) return 'estatua_longe'
  const { dx, dy } = PASSO_NO_MAPA[direcao]
  const paraAEstatua = { x: estatua.x + dx * grid, y: estatua.y + dy * grid }
  const paraAFicha = { x: token.x + dx * grid, y: token.y + dy * grid }
  const casaNovaDaEstatua = andar(casaDaEstatua, direcao)
  const casaNovaDaFicha = andar(casaDaFicha, direcao)

  // O que é desta galeria e não está no mapa de paredes: outra estátua, outra ficha, a Muralha.
  const outras = estatuasDoMapa(map.props, noMapa, grid).filter((e) => e.prop.id !== estatua.id)
  const barrada = (casa: CasaNoMapa): boolean => outras.some((e) => mesmaCasa(e.casa, casa)) || pedido.casasBarradas?.has(chaveDaCasa(casa)) === true
  if (barrada(casaNovaDaEstatua) || barrada(casaNovaDaFicha)) return 'estatua_travada'
  const outrasFichas = map.tokens.filter((t) => t.id !== token.id)
  const comFicha = (ponto: { x: number; y: number }): boolean => findOccupant([{ ...token, id: ID_DO_FANTASMA, size: 1 }, ...outrasFichas], ID_DO_FANTASMA, ponto, grid) !== undefined
  if (comFicha(paraAEstatua) || comFicha(paraAFicha)) return 'estatua_travada'

  // A colisão do mapa: sem a estátua que anda (ela não barra a si mesma, nem a ficha que vai para o lugar dela).
  const semAEstatua: MapData = { ...map, props: map.props.filter((p) => p.id !== estatua.id) }
  const fantasma = fantasmaDaEstatua(token, estatua)
  const mapaDoFantasma: MapData = { ...semAEstatua, tokens: [fantasma] }
  if (!passoValido(mapaDoFantasma, fantasma, paraAEstatua, DONO_DO_FANTASMA, { [DONO_DO_FANTASMA]: [ID_DO_FANTASMA] }, pedido.objetoAVista)) return 'estatua_travada'
  // A ficha de verdade (posse, cadeado, congelada e o passo dela), sem as outras fichas: a ocupação já foi vista acima.
  const mapaDaFicha: MapData = { ...semAEstatua, tokens: [token] }
  if (!passoValido(mapaDaFicha, token, paraAFicha, pedido.playerId, pedido.ownership, pedido.objetoAVista)) return 'estatua_travada'

  const depois = map.props.map((p) => (p.id === estatua.id ? { ...p, x: paraAEstatua.x, y: paraAEstatua.y } : p))
  return {
    estatua: { propId: estatua.id, x: paraAEstatua.x, y: paraAEstatua.y },
    ficha: { tokenId: token.id, x: paraAFicha.x, y: paraAFicha.y },
    nasMarcas: marcasCobertas(depois, noMapa, grid),
  }
}

/** O mapa com o empurrão (puro e reaplicável: posições absolutas; o que não existe no passo fica como está). */
export function mapaComEmpurrao(map: MapData, empurrao: Pick<EmpurraoNoMapa, 'estatua' | 'ficha'>): MapData {
  const temEstatua = map.props.some((p) => p.id === empurrao.estatua.propId)
  const temFicha = map.tokens.some((t) => t.id === empurrao.ficha.tokenId)
  if (!temEstatua && !temFicha) return map
  return {
    ...map,
    props: temEstatua ? map.props.map((p) => (p.id === empurrao.estatua.propId ? { ...p, x: empurrao.estatua.x, y: empurrao.estatua.y } : p)) : map.props,
    tokens: temFicha ? map.tokens.map((t) => (t.id === empurrao.ficha.tokenId ? { ...t, x: empurrao.ficha.x, y: empurrao.ficha.y } : t)) : map.tokens,
  }
}

/** O mapa com as estátuas no começo (o "Pôr no começo" do mestre). Puro; a estátua apagada fica de fora. */
export function mapaComEstatuasNoComeco(map: MapData, noMapa: EstatuasNoMapa): MapData {
  const comeco = new Map(noMapa.estatuas.map((e) => [e.propId, e]))
  if (!map.props.some((p) => comeco.has(p.id))) return map
  return { ...map, props: map.props.map((p) => {
    const e = comeco.get(p.id)
    return e === undefined ? p : { ...p, x: e.x, y: e.y }
  }) }
}

// ------------------------------------------------------------------ a busca (o mínimo, e o robô)

/** Um lance possível: a estátua (índice em `noMapa.estatuas`), o lado e se é puxada. */
export interface LanceNoMapa {
  estatua: number
  direcao: DirecaoDaBolinha
  puxar: boolean
}

/** O teto de estados da busca no mapa: a galeria do mapa é pequena (até 4 estátuas). */
const ESTADOS_NO_MAPA_MAX = 40_000

/**
 * A regra da galeria sem a pessoa (como a busca da tela): o lance vale se a
 * estátua e a pessoa passam (a colisão do mapa, sem fichas) e as casas novas
 * estão livres de estátua. Memoriza cada passo: a busca pergunta o mesmo muitas vezes.
 */
export function regraDaGaleria(map: MapData, noMapa: EstatuasNoMapa, podePuxar: boolean, casasBarradas: ReadonlySet<string> = new Set()) {
  const grid = map.grid
  const idsDasEstatuas = new Set(noMapa.estatuas.map((e) => e.propId))
  const semEstatuas: MapData = { ...map, props: map.props.filter((p) => !idsDasEstatuas.has(p.id)), tokens: [] }
  const molde: Token = { id: ID_DO_FANTASMA, x: 0, y: 0, size: 1 } as Token
  const passos = new Map<string, boolean>()
  const passa = (de: CasaNoMapa, direcao: DirecaoDaBolinha): boolean => {
    const chave = `${chaveDaCasa(de)}>${direcao}`
    const pronto = passos.get(chave)
    if (pronto !== undefined) return pronto
    const para = andar(de, direcao)
    const centro = centroDaCasa(de, grid)
    const fantasma = { ...molde, x: centro.x, y: centro.y }
    const ok = !casasBarradas.has(chaveDaCasa(para)) && passoValido({ ...semEstatuas, tokens: [fantasma] }, fantasma, centroDaCasa(para, grid), DONO_DO_FANTASMA, { [DONO_DO_FANTASMA]: [ID_DO_FANTASMA] }, undefined)
    passos.set(chave, ok)
    return ok
  }
  /** As casas das estátuas depois do lance, ou `null` quando ele não vale. */
  const jogar = (casas: readonly CasaNoMapa[], lance: LanceNoMapa): CasaNoMapa[] | null => {
    const casa = casas[lance.estatua]
    if (casa === undefined || (lance.puxar && !podePuxar)) return null
    const livre = (c: CasaNoMapa): boolean => !casas.some((outra) => mesmaCasa(outra, c))
    const frente = andar(casa, lance.direcao)
    if (!livre(frente) || !passa(casa, lance.direcao)) return null
    if (lance.puxar) {
      // A pessoa na frente recua mais uma casa.
      if (!livre(andar(casa, lance.direcao, 2)) || !passa(frente, lance.direcao)) return null
    } else {
      // A pessoa atrás chega à casa da estátua.
      const atras = andar(casa, lance.direcao, -1)
      if (!livre(atras) || !passa(atras, lance.direcao)) return null
    }
    return casas.map((c, i) => (i === lance.estatua ? frente : c))
  }
  return { passa, jogar }
}

/** As casas das estátuas e das marcas da galeria agora (a estátua ou a marca apagada fica de fora). */
export function casasDaGaleria(map: MapData, noMapa: EstatuasNoMapa): { estatuas: CasaNoMapa[]; marcas: { casa: CasaNoMapa; estatua?: number }[] } {
  const grid = map.grid
  const estatuas: CasaNoMapa[] = []
  for (const e of noMapa.estatuas) {
    const prop = map.props.find((p) => p.id === e.propId)
    if (prop !== undefined) estatuas.push(casaDoPonto(prop.x, prop.y, grid))
  }
  const marcas: { casa: CasaNoMapa; estatua?: number }[] = []
  for (const m of noMapa.marcas) {
    const prop = map.props.find((p) => p.id === m.propId)
    if (prop === undefined) continue
    const indice = m.estatua === undefined ? -1 : noMapa.estatuas.findIndex((e) => e.propId === m.estatua)
    marcas.push({ casa: casaDoPonto(prop.x, prop.y, grid), ...(indice >= 0 ? { estatua: indice } : {}) })
  }
  return { estatuas, marcas }
}

function cobertas(casas: readonly CasaNoMapa[], marcas: readonly { casa: CasaNoMapa; estatua?: number }[]): boolean {
  return marcas.length > 0 && marcas.every((m) => (m.estatua === undefined ? casas.some((c) => mesmaCasa(c, m.casa)) : casas[m.estatua] !== undefined && mesmaCasa(casas[m.estatua] as CasaNoMapa, m.casa)))
}

function chaveDoEstado(casas: readonly CasaNoMapa[]): string {
  return casas.map(chaveDaCasa).join('|')
}

/** Todos os lances que valem agora. */
export function lancesNoMapa(casas: readonly CasaNoMapa[], regra: ReturnType<typeof regraDaGaleria>, podePuxar: boolean): { lance: LanceNoMapa; depois: CasaNoMapa[] }[] {
  const saida: { lance: LanceNoMapa; depois: CasaNoMapa[] }[] = []
  for (let estatua = 0; estatua < casas.length; estatua++) {
    for (const direcao of DIRECOES_DA_BOLINHA) {
      for (const puxar of podePuxar ? [false, true] : [false]) {
        const lance = { estatua, direcao, puxar }
        const depois = regra.jogar(casas, lance)
        if (depois !== null) saida.push({ lance, depois })
      }
    }
  }
  return saida
}

/** A busca em largura: os lances mínimos daqui até toda marca coberta; `null` = travou (ou passou do teto). */
export function minimoNoMapa(casas: readonly CasaNoMapa[], marcas: readonly { casa: CasaNoMapa; estatua?: number }[], regra: ReturnType<typeof regraDaGaleria>, podePuxar: boolean): number | null {
  if (cobertas(casas, marcas)) return 0
  const vistos = new Set<string>([chaveDoEstado(casas)])
  let fronteira: CasaNoMapa[][] = [[...casas]]
  let passos = 0
  while (fronteira.length > 0 && vistos.size < ESTADOS_NO_MAPA_MAX) {
    passos += 1
    const proxima: CasaNoMapa[][] = []
    for (const estado of fronteira) {
      for (const { depois } of lancesNoMapa(estado, regra, podePuxar)) {
        const chave = chaveDoEstado(depois)
        if (vistos.has(chave)) continue
        if (cobertas(depois, marcas)) return passos
        vistos.add(chave)
        proxima.push(depois)
      }
    }
    fronteira = proxima
  }
  return null
}
