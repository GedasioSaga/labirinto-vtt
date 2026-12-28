/**
 * A SAÍDA DO CÔMODO SEM PORTA (27/12/2026): a fresta estreita entre duas paredes não deixa passar (`regras/fresta.ts`), e
 * no mapa já feito pode haver ficha dentro de uma sala de paredes que não tem porta para fora. Ela sai pela mesma fresta,
 * e não volta. Onde há porta para fora, a saída é a porta.
 *
 * Conta o LUGAR inteiro: os cômodos ligados por porta são um só, porque a porta que só dá no quarto ao lado não é saída.
 * A beira do mapa cerca como parede. E a fresta só leva para FORA:
 * - do lugar menor para o maior, senão a ficha da rua entraria na sala fechada pelo mesmo vão. O que chega à beira do mapa
 *   conta como maior que o que não chega;
 * - nunca para trás de uma porta trancada;
 * - dos lugares que sobram, só para o maior: a sala que divide a quina com a dela não é a rua.
 *
 * A porta secreta e a escondida contam como parede: se contassem como porta, a recusa diria que há uma passagem ali.
 */
import { papelDaParede } from '../../lib/caminhamento/malha'
import { findTokenPath, segmentsIntersect } from '../../lib/collision'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { criarVizinhas, ehBeiraDePeca, emendasDasParedes, type Emenda } from '../fresta'
import { casinhaDe, casinhasAoLado, espacoDoPiso, meioDaCasinha, naBeiraDeFora, type EspacoDoPiso } from '../moradia/espacoDeParedes'
import { paredesComVaoDasPortas } from '../vaoDaPorta'

type MapaDaSaida = Pick<MapData, 'walls' | 'grid' | 'width' | 'height'>

/** Uma fresta por onde a ficha sai: um ponto de cada lado dela. */
export interface FrestaDeSaida {
  readonly dentro: RegionPoint
  readonly fora: RegionPoint
}

export interface SaidaDoComodo {
  /** A fresta abre para a ficha ir até `para`? */
  readonly levaAte: (para: RegionPoint) => boolean
  /** As frestas por onde ela sai para chegar a `para`; nenhuma quando ele fica no lugar em que ela já está. */
  readonly frestasPara: (para: RegionPoint) => readonly FrestaDeSaida[]
}

/** O piso dividido em lugares: as casinhas que se alcançam sem cortar parede. */
interface Lugares {
  /** O lugar de cada casinha; `FORA_DO_MAPA` na beira de fora. */
  readonly lugarDe: Int32Array
  /** Quantas casinhas cada lugar tem, e se ele chega à beira do mapa. */
  readonly casinhas: readonly number[]
  readonly chegaNaBeira: readonly boolean[]
}

interface FrestaVizinha extends FrestaDeSaida {
  /** O lugar do lado de fora. */
  readonly lugar: number
}

interface PortaEntreLugares {
  readonly lados: readonly [number, number]
  readonly trancada: boolean
}

const FORA_DO_MAPA = 0
/** Os dois lados da fresta são olhados a esta distância do meio dela, em casas. */
const LADO_DA_FRESTA_CASAS = 0.3
/** A própria casinha e as oito em volta. */
const VOLTA_DA_CASINHA = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy] as const))
const SEM_SAIDA: SaidaDoComodo = { levaAte: () => false, frestasPara: () => [] }

function semAPortaEscondida(w: Wall): Wall {
  return w.door !== null && w.hidden === true ? { ...w, door: null } : w
}

function dividirEmLugares(e: EspacoDoPiso): Lugares {
  const lugarDe = new Int32Array(e.colunas * e.linhas)
  const casinhas = [0]
  const chegaNaBeira = [false]
  for (let inicio = 0; inicio < lugarDe.length; inicio += 1) {
    if (lugarDe[inicio] !== FORA_DO_MAPA || naBeiraDeFora(e, inicio)) continue
    const este = casinhas.length
    let chega = false
    lugarDe[inicio] = este
    const fila = [inicio]
    for (let i = 0; i < fila.length; i += 1) {
      for (const v of casinhasAoLado(e, fila[i] ?? inicio)) {
        if (naBeiraDeFora(e, v)) chega = true
        else if (lugarDe[v] === FORA_DO_MAPA) {
          lugarDe[v] = este
          fila.push(v)
        }
      }
    }
    casinhas.push(fila.length)
    chegaNaBeira.push(chega)
  }
  return { lugarDe, casinhas, chegaNaBeira }
}

/** O tamanho de uns lugares somados. Chegar à beira do mapa vale mais que o mapa inteiro. */
function tamanhoDe({ lugarDe, casinhas, chegaNaBeira }: Lugares, quais: Iterable<number>): number {
  let soma = 0
  let beira = 0
  for (const lugar of quais) {
    soma += casinhas[lugar] ?? 0
    if (chegaNaBeira[lugar] === true) beira = lugarDe.length
  }
  return soma + beira
}

/** `inicio` e os lugares a que se chega dele pelas `portas`. */
function ligadosPor(portas: readonly PortaEntreLugares[], inicio: number): ReadonlySet<number> {
  const juntos = new Set([inicio])
  let antes = 0
  while (juntos.size > antes) {
    antes = juntos.size
    for (const { lados: [a, b] } of portas) {
      if (juntos.has(a)) juntos.add(b)
      else if (juntos.has(b)) juntos.add(a)
    }
  }
  return juntos
}

/** O que a conta usa do piso: as frestas, os lugares que elas separam e as portas entre eles. */
interface PisoLido {
  readonly lugares: Lugares
  readonly portas: readonly PortaEntreLugares[]
  readonly emendas: readonly Emenda<Wall>[]
  readonly lugarEm: (p: RegionPoint) => number
  /** Os lugares das casinhas em volta do ponto, com repetição. */
  readonly lugaresPerto: (p: RegionPoint) => readonly number[]
  /** As paredes que cercam, só as de perto de um `x`. */
  readonly cercamPerto: (x: number) => readonly Wall[]
}

/** O piso com as frestas fechadas (sem elas, a sala de cantos abertos se leria como rua); `null` = não há fresta nele. */
function lerOPiso(map: MapaDaSaida, piso: number): PisoLido | null {
  // A tela da jogadora manda as paredes do passo, com a beira dos objetos: a estante não divide a sala em duas.
  const doPiso = paredesComVaoDasPortas(map.walls)
    .filter((w) => pisoDe(w) === piso && !ehBeiraDePeca(w))
    .map(semAPortaEscondida)
  const cercam = doPiso.filter((w) => papelDaParede(w) !== 'ignora')
  const deixamPassar = doPiso.filter((w) => papelDaParede(w) === 'ignora')
  const emendas = emendasDasParedes(cercam, map.grid, deixamPassar)
  if (emendas.length === 0) return null
  const fechadas = emendas.map(({ dona, x1, y1, x2, y2 }): Wall => ({ ...dona, x1, y1, x2, y2, door: null, blocksMove: true }))
  const espaco = espacoDoPiso({ walls: [...cercam, ...fechadas], grid: map.grid, width: map.width, height: map.height }, piso)
  const lugares = dividirEmLugares(espaco)
  const lugarDaCasinha = (casinha: number): number => lugares.lugarDe[casinha] ?? FORA_DO_MAPA
  const trancadas = new Set(cercam.filter((w) => papelDaParede(w) === 'trancada').map((w) => w.id))
  const portas = espaco.portas
    .map(({ id, lados: [a, b] }): PortaEntreLugares => ({ lados: [lugarDaCasinha(a), lugarDaCasinha(b)], trancada: trancadas.has(id) }))
    .filter(({ lados: [a, b] }) => a !== FORA_DO_MAPA && b !== FORA_DO_MAPA)

  const cercamPerto = criarVizinhas(cercam, map.grid, map.grid)
  const fechadasPerto = criarVizinhas(fechadas, map.grid, map.grid)
  const casinhasPerto = (p: RegionPoint): number[] => VOLTA_DA_CASINHA.map(([dx, dy]) => casinhaDe(espaco, p.x + dx * espaco.passo, p.y + dy * espaco.passo)).filter((casinha) => casinha >= 0)
  // A parede torta corta a casinha ao meio: vale a mais perto cujo meio fica do mesmo lado que o ponto.
  const lugarEm = (p: RegionPoint): number => {
    const perto = [...cercamPerto(p.x), ...fechadasPerto(p.x)]
    const doMesmoLado = casinhasPerto(p)
      .map((casinha) => ({ casinha, meio: meioDaCasinha(espaco, casinha) }))
      .sort((a, b) => Math.hypot(a.meio.x - p.x, a.meio.y - p.y) - Math.hypot(b.meio.x - p.x, b.meio.y - p.y))
      .find(({ meio }) => !perto.some((w) => segmentsIntersect(p, meio, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })))
    return lugarDaCasinha(doMesmoLado?.casinha ?? casinhaDe(espaco, p.x, p.y))
  }
  return { lugares, portas, emendas, lugarEm, lugaresPerto: (p) => casinhasPerto(p).map(lugarDaCasinha), cercamPerto }
}

/** As frestas entre os lugares `meus` e os vizinhos que podem ser o lado de fora, com o lugar de lá. */
function frestasEmVolta(
  { emendas, lugarEm, lugaresPerto, cercamPerto }: PisoLido,
  casa: number,
  meus: ReadonlySet<number>,
  podeSerFora: (lugar: number) => boolean,
): FrestaVizinha[] {
  // Uma por lugar de cada meia casa: na quina, cada parede tem a sua emenda, quase no mesmo ponto.
  const porPonto = new Map<string, FrestaVizinha>()
  for (const { x1, y1, x2, y2 } of emendas) {
    const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2]
    // Quase toda fresta do mapa fica longe do lugar dela, ou entre ele e um que não é saída: sai sem conta de parede.
    const perto = lugaresPerto({ x: mx, y: my })
    if (!perto.some((lugar) => meus.has(lugar)) || !perto.some(podeSerFora)) continue
    const lado = (LADO_DA_FRESTA_CASAS * casa) / Math.hypot(x2 - x1, y2 - y1)
    const [nx, ny] = [(y1 - y2) * lado, (x2 - x1) * lado]
    const [a, b] = [{ x: mx + nx, y: my + ny }, { x: mx - nx, y: my - ny }]
    const [dentro, fora] = meus.has(lugarEm(a)) ? [a, b] : [b, a]
    const lugar = lugarEm(fora)
    if (!meus.has(lugarEm(dentro)) || !podeSerFora(lugar)) continue
    if (findTokenPath(dentro, fora, cercamPerto(mx), casa, 'abertas') === null) continue
    porPonto.set(`${Math.floor((2 * mx) / casa)}:${Math.floor((2 * my) / casa)}:${lugar}`, { dentro, fora, lugar })
  }
  return [...porPonto.values()]
}

function montarSaida(map: MapaDaSaida, piso: number, de: RegionPoint): SaidaDoComodo {
  const lido = lerOPiso(map, piso)
  const aqui = lido === null ? FORA_DO_MAPA : lido.lugarEm(de)
  if (lido === null || aqui === FORA_DO_MAPA) return SEM_SAIDA
  const { lugares, portas, lugarEm } = lido
  const destrancadas = portas.filter((porta) => !porta.trancada)
  // A trancada também liga: a saída de quem está preso é ela, e não a fresta.
  const meus = ligadosPor(portas, aqui)
  const meuTamanho = tamanhoDe(lugares, meus)

  const respostas = new Map<number, boolean>()
  const podeSerFora = (la: number): boolean => {
    const guardada = respostas.get(la)
    if (guardada !== undefined) return guardada
    const deLa = ligadosPor(destrancadas, la)
    const tamanhoDeLa = tamanhoDe(lugares, deLa)
    const atrasDaTranca = (): boolean =>
      portas.some(({ trancada, lados: [a, b] }) => {
        if (!trancada || deLa.has(a) === deLa.has(b)) return false
        return tamanhoDe(lugares, ligadosPor(destrancadas, deLa.has(a) ? b : a)) > tamanhoDeLa
      })
    const pode = la !== FORA_DO_MAPA && !meus.has(la) && tamanhoDeLa > meuTamanho && !atrasDaTranca()
    respostas.set(la, pode)
    return pode
  }
  let guardadas: FrestaVizinha[] | null = null
  const vizinhas = (): FrestaVizinha[] => (guardadas ??= frestasEmVolta(lido, map.grid, meus, podeSerFora))
  const levaAoLugar = (la: number): boolean => {
    if (!podeSerFora(la)) return false
    const soEle = tamanhoDe(lugares, [la])
    return !vizinhas().some(({ lugar }) => tamanhoDe(lugares, [lugar]) > soEle)
  }
  return {
    levaAte: (para) => levaAoLugar(lugarEm(para)),
    frestasPara: (para) => (meus.has(lugarEm(para)) ? [] : vizinhas().filter(({ lugar }) => levaAoLugar(lugar))),
  }
}

/** A saída da ficha que está em `de`. A grade só é montada na primeira pergunta, que quem chama deixa para depois de uma recusa. */
export function saidaDoComodoSemPorta(map: MapaDaSaida, piso: number, de: RegionPoint): SaidaDoComodo {
  let montada: SaidaDoComodo | null = null
  const saida = (): SaidaDoComodo => (montada ??= montarSaida(map, piso, de))
  return { levaAte: (para) => saida().levaAte(para), frestasPara: (para) => saida().frestasPara(para) }
}
