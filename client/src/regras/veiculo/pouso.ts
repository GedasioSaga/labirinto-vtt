/**
 * ONDE O QUE VOA POUSA, E ONDE QUEM DESCE DELE ASSENTA (29/12/2026): num lugar em que o corpo inteiro cabe, no seco, sem telhado e sem ninguém
 * embaixo. Pousado ele volta a ser um veículo do chão, e a parede o segura de novo; por isso a conta é a do passo do chão. Pura. O mestre pousa
 * onde quiser e só lê o aviso; a jogadora ouve sempre a mesma frase, porque o motivo diria o que há ali (`net/sessao/volanteNaSessao.ts`).
 */
import { obstaculosDeObjeto, pontoNoObstaculo } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { roomHasRoof } from '../../lib/roomOps'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { dentroDoMapa } from '../bordaDoMapa'
import { casaNoPonto } from '../cidade/modelos'
import { alturaDaFicha } from '../movimento/altura'
import type { EscondidosDoPasso } from '../movimento/paredes'
import { amostrasDoCorpo, casasAteOCorpo, temCorpo, type FichaComCorpo } from './corpo'
import { ondeDaPe } from './daPe'
import { torreDaDescida, type PorOndeSeEmbarca } from './embarque'
import type { EscondidosDoVeiculo } from './naAgua'
import { NIVEIS } from './noAr'
import { cabeNoChao, corpoNoMapa } from './passoDoCorpo'

export type PorQueNaoPousa = 'borda' | 'parede' | 'agua' | 'telhado' | 'ficha'

/** O que o mestre lê; ele pousa assim mesmo. */
export const AVISO_DO_POUSO: Record<PorQueNaoPousa, string> = {
  borda: 'O casco passa da borda do mapa',
  parede: 'Há parede ou objeto embaixo do casco',
  agua: 'Embaixo há água ou um buraco',
  telhado: 'Embaixo há um telhado',
  ficha: 'Há uma ficha embaixo do casco',
}

/** O que muda de quem pergunta: o mestre vê tudo; quem joga, o que a tela dela mostra. */
export interface OQueHaEmbaixo {
  /** O que quem pergunta não vê e por isso não segura. */
  escondidos?: EscondidosDoPasso & EscondidosDoVeiculo
  /** As fichas que contam embaixo. Ausente = todas. */
  ocupantes?: readonly Token[]
  /** A área secreta que quem pergunta ainda não achou: conta como telhado. Ausente = nenhuma. */
  salaFechada?: (salaId: string) => boolean
}

/** O veículo como ele fica no chão: sem a altura e sem o jeito de voar, que o deixaria passar por cima da água. */
function noChao(veiculo: Token & FichaComCorpo): Token & FichaComCorpo {
  const { movimento: _noAr, ...resto } = veiculo
  return resto
}

/** Quem responde se um ponto tem telhado por cima: a sala com telhado, a área que quem pergunta não achou e a casa da cidade. */
function comTelhado(map: MapData, salaFechada: (salaId: string) => boolean): (p: RegionPoint) => boolean {
  const telhados = map.regions.filter((r) => roomHasRoof(r.room) || (r.secret === true && salaFechada(r.id)))
  const { cidade } = map
  return (p) => telhados.some((r) => pointInPolygonInclusive(p, r.points)) || (cidade !== undefined && casaNoPonto(cidade.casas, p.x / cidade.grade, p.y / cidade.grade) !== null)
}

const TODAS_ABERTAS = (): boolean => false

/** Por que ele não pousa onde está; `null` = pode pousar. `soOChao`: a conta do mestre, em que só parede, porta e barranco seguram. */
export function porQueNaoPousa(map: MapData, veiculo: Token & FichaComCorpo, { soOChao = false, escondidos = {}, ocupantes = map.tokens, salaFechada = TODAS_ABERTAS }: OQueHaEmbaixo & { soOChao?: boolean } = {}): PorQueNaoPousa | null {
  const pousado = noChao(veiculo)
  if (!corpoNoMapa(pousado, map)) return 'borda'
  const andar = mapaDoPiso(map, pisoDe(veiculo))
  const pontos = [{ x: veiculo.x, y: veiculo.y }, ...amostrasDoCorpo(veiculo, map.grid)]
  if (pontos.some(comTelhado(andar, salaFechada))) return 'telhado'
  if (!cabeNoChao(map, pousado, soOChao, escondidos)) return 'parede'
  if (!ondeDaPe(andar, pisoDe(veiculo), pousado, escondidos)(veiculo)) return 'agua'
  const aBordo = new Set(veiculo.veiculo?.passageiros ?? [])
  const embaixo = ocupantes.some(
    // Na tela dela quem vai a bordo tem a altura do veículo; no mapa do mestre, está na lista.
    (t) => t.id !== veiculo.id && !aBordo.has(t.id) && pisoDe(t) === pisoDe(veiculo) && alturaDaFicha(t) < NIVEIS.baixo && casasAteOCorpo(veiculo, map.grid, t) < tokenSizeInSquares(t) / 2 - 0.05,
  )
  return embaixo ? 'ficha' : null
}

/** Até quantas casas em volta se procura onde assentar. */
const ANEIS = 8

/** As casas em volta de `meio`, da mais perto à mais longe, no centro de cada uma. */
function emVolta(meio: RegionPoint, grid: number): RegionPoint[] {
  const [cx, cy] = [Math.floor(meio.x / grid), Math.floor(meio.y / grid)]
  const casas: RegionPoint[] = []
  for (let dx = -ANEIS; dx <= ANEIS; dx++) for (let dy = -ANEIS; dy <= ANEIS; dy++) casas.push({ x: (cx + dx + 0.5) * grid, y: (cy + dy + 0.5) * grid })
  const longe = (p: RegionPoint): number => Math.hypot(p.x - meio.x, p.y - meio.y)
  return casas.sort((a, b) => longe(a) - longe(b))
}

/**
 * Onde a ficha assenta ao sair do veículo que está no ar: embaixo da escada (ou de onde ela pulou), ou em volta da torre. A casa mais perto que
 * tenha chão, sem telhado, sem objeto e sem outra ficha. `null` = nenhuma por perto.
 */
export function ondeAssenta(map: MapData, veiculo: Token, ficha: Token, por: PorOndeSeEmbarca | null, { escondidos = {}, ocupantes = map.tokens, salaFechada = TODAS_ABERTAS }: OQueHaEmbaixo = {}): RegionPoint | null {
  const piso = pisoDe(veiculo)
  const andar = mapaDoPiso(map, piso)
  const { movimento: _aBordo, ...semAltura } = ficha
  const aPe: Token = semAltura
  const telhado = comTelhado(andar, salaFechada)
  const daPe = ondeDaPe(andar, piso, aPe, escondidos)
  const obstaculos = obstaculosDeObjeto(andar.props.filter((p) => escondidos.objeto?.(p) !== true), map.grid, piso)
  const raio = (tokenSizeInSquares(ficha) * map.grid) / 2
  const noChaoDele = ocupantes.filter((t) => t.id !== ficha.id && t.id !== veiculo.id && pisoDe(t) === piso && alturaDaFicha(t) < NIVEIS.baixo && veiculo.veiculo?.passageiros?.includes(t.id) !== true && !temCorpo(t))
  const livre = (p: RegionPoint): boolean => noChaoDele.every((t) => Math.hypot(t.x - p.x, t.y - p.y) >= raio + (tokenSizeInSquares(t) * map.grid) / 2 - map.grid * 0.1)
  const meio = por === 'torre' ? (torreDaDescida(map, veiculo) ?? ficha) : ficha
  return emVolta(meio, map.grid).find((p) => dentroDoMapa(map, p) && daPe(p) && !telhado(p) && !obstaculos.some((o) => pontoNoObstaculo(o, p)) && livre(p)) ?? null
}
