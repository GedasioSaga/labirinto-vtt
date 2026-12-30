/**
 * ONDE O QUE VOA POUSA, E ONDE QUEM DESCE DELE ASSENTA (29/12/2026): num lugar em que o corpo inteiro cabe, no Chão, no seco, sem telhado e sem
 * ninguém embaixo. Pousado ele volta a ser um veículo do chão, e a parede o segura de novo; por isso a conta é a do passo do chão. Pura. O mestre pousa
 * onde quiser e só lê o aviso; a jogadora ouve sempre a mesma frase, porque o motivo diria o que há ali (`net/sessao/volanteNaSessao.ts`).
 */
import { compileFloor } from '../../lib/floorSdf'
import { obstaculosDeObjeto, pontoNoObstaculo } from '../../lib/obstaculosDeObjeto'
import { chaoQueLimita } from '../../lib/offFloor'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { roomHasRoof } from '../../lib/roomOps'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { dentroDoMapa } from '../bordaDoMapa'
import { rochaNoPonto } from '../caverna/paredes'
import { oQueCobreOPonto } from '../cidade/paredes'
import { alturaDaFicha } from '../movimento/altura'
import type { EscondidosDoPasso } from '../movimento/paredes'
import { pedraNoPonto } from '../relevo/paredes'
import { amostrasDoCorpo, casasAteOCorpo, temCorpo, type FichaComCorpo } from './corpo'
import { ondeDaPe } from './daPe'
import type { EscondidosDoVeiculo } from './naAgua'
import { fichasNoAr, NIVEIS } from './noAr'
import { cabeNoChao, corpoNoMapa } from './passoDoCorpo'

export type PorQueNaoPousa = 'borda' | 'parede' | 'agua' | 'telhado' | 'foraDoChao' | 'ficha'

/** O que o mestre lê; ele pousa assim mesmo. */
export const AVISO_DO_POUSO: Record<PorQueNaoPousa, string> = {
  borda: 'O casco passa da borda do mapa',
  parede: 'Há parede ou objeto embaixo do casco',
  agua: 'Embaixo há água ou um buraco',
  telhado: 'Embaixo há um telhado',
  foraDoChao: 'Embaixo não há Chão, e nesta cena só se anda nele',
  ficha: 'Há uma ficha embaixo do casco',
}

/**
 * O que muda de quem pergunta: o mestre vê tudo; quem joga, o que a tela dela mostra. O mapa dela já vem sem o que o recorte não entrega
 * (`mapaDoPouso` e `embaixoParaQuemJoga`, em `lib/nevoa/escondidoDosJogadores.ts`): o "não" e a casa em que ela assenta contariam o que há ali.
 */
export interface OQueHaEmbaixo {
  /** O que quem pergunta não vê e por isso não segura. */
  escondidos?: EscondidosDoPasso & EscondidosDoVeiculo
  /** As fichas que contam embaixo. Ausente = todas. */
  ocupantes?: readonly Token[]
  /** Os telhados que quem pergunta vê, com a área secreta que ainda não achou. Ausente = todos os do mapa. */
  telhados?: readonly RegionPoint[][]
}

/** O veículo como ele fica no chão: sem a altura e sem o jeito de voar, que o deixaria passar por cima da água. */
function noChao(veiculo: Token & FichaComCorpo): Token & FichaComCorpo {
  const { movimento: _noAr, ...resto } = veiculo
  return resto
}

/** Quem responde se um ponto tem telhado por cima: a sala com telhado, a casa da cidade e a muralha dela. */
function comTelhado(map: MapData, telhados: readonly RegionPoint[][] = map.regions.filter((r) => roomHasRoof(r.room)).map((r) => r.points)): (p: RegionPoint) => boolean {
  return (p) => telhados.some((anel) => pointInPolygonInclusive(p, anel)) || oQueCobreOPonto(map, p).length > 0
}

/** Na cena em que o Chão limita, quem está no chão fica nele: a mesma conta do passo, pelo meio de quem anda. */
function comChao(map: MapData): (p: RegionPoint) => boolean {
  const chao = compileFloor(chaoQueLimita(map))
  return (p) => !chao.bounds || chao.sample(p.x, p.y) <= 0
}

/** A rocha da caverna ou a pedra do relevo em pé neste ponto: dentro dela nada pousa nem fica. */
const naPedra = (andar: MapData, p: RegionPoint, piso: number): boolean => rochaNoPonto(andar, p, piso) || pedraNoPonto(andar, p, piso)

/** Por que ele não pousa onde está; `null` = pode pousar. */
export function porQueNaoPousa(map: MapData, veiculo: Token & FichaComCorpo, { escondidos = {}, ocupantes = map.tokens, telhados }: OQueHaEmbaixo = {}): PorQueNaoPousa | null {
  const pousado = noChao(veiculo)
  if (!corpoNoMapa(pousado, map)) return 'borda'
  const andar = mapaDoPiso(map, pisoDe(veiculo))
  const pontos = [{ x: veiculo.x, y: veiculo.y }, ...amostrasDoCorpo(veiculo, map.grid)]
  if (pontos.some(comTelhado(andar, telhados))) return 'telhado'
  if (!cabeNoChao(map, pousado, escondidos) || pontos.some((p) => naPedra(andar, p, pisoDe(veiculo)))) return 'parede'
  if (!ondeDaPe(andar, pisoDe(veiculo), pousado, escondidos)(veiculo)) return 'agua'
  if (!comChao(andar)(veiculo)) return 'foraDoChao'
  const noAr = fichasNoAr(map)
  const embaixo = ocupantes.some(
    (t) => t.id !== veiculo.id && !noAr.has(t.id) && pisoDe(t) === pisoDe(veiculo) && alturaDaFicha(t) < NIVEIS.baixo && casasAteOCorpo(veiculo, map.grid, t) < tokenSizeInSquares(t) / 2 - 0.05,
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
 * Onde a ficha assenta ao sair do veículo que está no ar, em volta de `meio` (`deOndeDesce`): a casa mais perto que tenha chão, sem telhado, sem
 * objeto e sem outra ficha. `fechada`: a casa em que ela não pode chegar, e a tela dela não diz por quê. `null` = nenhuma por perto.
 */
export function ondeAssenta(map: MapData, veiculo: Token, ficha: Token, meio: RegionPoint, { escondidos = {}, ocupantes = map.tokens, telhados, fechada = () => false }: OQueHaEmbaixo & { fechada?: (casa: RegionPoint) => boolean } = {}): RegionPoint | null {
  const piso = pisoDe(veiculo)
  const andar = mapaDoPiso(map, piso)
  const telhado = comTelhado(andar, telhados)
  const temChao = comChao(andar)
  // A pé: a altura que ela tinha era a do veículo, e não a deixa mais ficar sobre a água nem sobre o buraco.
  const daPe = ondeDaPe(andar, piso, {}, escondidos)
  const obstaculos = obstaculosDeObjeto(andar.props.filter((p) => escondidos.objeto?.(p) !== true), map.grid, piso)
  const raio = (tokenSizeInSquares(ficha) * map.grid) / 2
  const noAr = fichasNoAr(map)
  const noChaoDele = ocupantes.filter((t) => t.id !== ficha.id && !noAr.has(t.id) && pisoDe(t) === piso && alturaDaFicha(t) < NIVEIS.baixo && !temCorpo(t))
  const livre = (p: RegionPoint): boolean => noChaoDele.every((t) => Math.hypot(t.x - p.x, t.y - p.y) >= raio + (tokenSizeInSquares(t) * map.grid) / 2 - map.grid * 0.1)
  return emVolta(meio, map.grid).find((p) => dentroDoMapa(map, p) && daPe(p) && temChao(p) && !telhado(p) && !naPedra(andar, p, piso) && !obstaculos.some((o) => pontoNoObstaculo(o, p)) && livre(p) && !fechada(p)) ?? null
}
