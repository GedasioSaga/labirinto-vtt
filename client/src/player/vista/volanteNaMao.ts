/**
 * O VOLANTE NO ARRASTO (F1, 26/12/2026): fora da batalha, a mão de quem dirige puxa o carro, e ele anda atrás dela com a conta de
 * `regras/veiculo/volante.ts`. A parede e a margem que esta tela conhece o seguram na hora; o que ela não conhece, o mestre
 * confere ao soltar. Nada vai pela rede antes disso.
 */
import { isPointKnown } from '../../lib/knownPath'
import type { TrilhaNoFio } from '../../net/protocol'
import type { Point } from '../../pixi/world'
import type { Exploration } from '../../lib/exploration'
import { estradaDoVeiculo, type Estrada } from '../../regras/veiculo/estrada'
import { quemVaiNoDisco, veiculoQueElaDirige } from '../../regras/veiculo/naTela'
import { estaNoAr, mapaDoPassoDoVeiculo } from '../../regras/veiculo/noAr'
import { dirigir, pegarOVolante, POSES_DA_TRILHA_MAX, soltarOVolante, type Volante } from '../../regras/veiculo/volante'
import type { MapData, RegionPoint } from '../../types/map'
import { moveNoticeText } from '../moveNotice'
import { conhecidoDaJogadora, previewTokenDrag } from '../playerTokenDrag'

/** O que a tela dela tem agora: o mapa do recorte e o que ela conhece dele. */
export interface TelaDeQuemDirige {
  readonly map: MapData
  readonly explored?: Exploration
  readonly vision?: readonly RegionPoint[][]
  readonly concealed?: readonly RegionPoint[][]
}

export interface VolanteNaMao {
  volante: Volante
  /** Onde a mão quer o meio do carro, já no alcance do passo. */
  mao: Point
  estrada: Estrada
  /** A tela com que a estrada foi montada. */
  tela: TelaDeQuemDirige
}

/** O que o volante lê e escreve do arrasto (`Drag`, em `cena.ts`). */
export interface ArrastoDeQuemDirige {
  tokenId: string
  x: number
  y: number
  origin: Point
  label: string | null
  caminho: Point[] | null
  volante?: VolanteNaMao
  /** No veículo de disco: por onde a mão a levou, para o mestre o ver fazer a mesma curva. */
  caminhoDoDisco?: Point[]
}

/** De quanto em quanto o caminho do veículo de disco guarda um ponto, em casas. */
const PASSO_DO_CAMINHO = 0.25

/** Com a mão mais longe do carro que isto, em casas, o rótulo diz o que o segura. */
const MAO_LONGE = 0.75

/** O que segura um carro. A tela troca a cada recado do mestre, e quase nunca é uma destas listas. */
const LISTAS = ['id', 'grid', 'walls', 'props', 'floor', 'offFloor', 'aguas', 'areiaDoFundo', 'abismos', 'abismoPintado', 'barranco', 'carimbos', 'plataformas', 'plataformasVistas', 'regions', 'drawings'] as const satisfies readonly (keyof MapData)[]

/** Ele subiu ou pousou no meio do arrasto: a estrada é outra. */
const mesmaAltura = (a: TelaDeQuemDirige, b: TelaDeQuemDirige, tokenId: string): boolean => {
  const [antes, agora] = [a, b].map((tela) => veiculoQueElaDirige(tela.map, tokenId)?.veiculo)
  return antes === agora || (antes !== undefined && agora !== undefined && estaNoAr(antes) === estaNoAr(agora))
}

const mesmaEstrada = (a: TelaDeQuemDirige, b: TelaDeQuemDirige): boolean =>
  a === b || (a.explored === b.explored && a.vision === b.vision && a.concealed === b.concealed && (a.map === b.map || LISTAS.every((lista) => a.map[lista] === b.map[lista])))

function estradaDaTela(tela: TelaDeQuemDirige, tokenId: string): Estrada | null {
  const dirige = veiculoQueElaDirige(tela.map, tokenId)
  if (dirige === null) return null
  const conhecido = conhecidoDaJogadora(tela)
  return estradaDoVeiculo(mapaDoPassoDoVeiculo(tela.map, dirige.veiculo), dirige.veiculo, { conhece: (p) => isPointKnown(conhecido, p), soNaAgua: dirige.soNaAgua })
}

/** A mão foi para `mao`. Pegou o volante agora, se é ela quem dirige um veículo com corpo; `false` = a ficha é comum. */
export function levarAMao(drag: ArrastoDeQuemDirige, tela: TelaDeQuemDirige, mao: Point): boolean {
  if (drag.volante === undefined) {
    const dirige = veiculoQueElaDirige(tela.map, drag.tokenId)
    const estrada = estradaDaTela(tela, drag.tokenId)
    if (dirige === null || estrada === null) return false
    const volante = pegarOVolante(dirige.veiculo)
    drag.volante = { volante, mao, estrada, tela }
    drag.x = volante.pose.x
    drag.y = volante.pose.y
  }
  drag.volante.mao = mao
  return true
}

/** No veículo de disco a ficha vai na mão, sem volante: aqui só se guarda por onde ela passou. Quem anda a pé não guarda nada. */
export function guardarCaminhoDoDisco(drag: ArrastoDeQuemDirige, map: MapData): void {
  if (drag.caminhoDoDisco === undefined && quemVaiNoDisco(map, drag.tokenId).length === 0) return
  const caminho = (drag.caminhoDoDisco ??= [drag.origin])
  const ultimo = caminho[caminho.length - 1] ?? drag.origin
  if (Math.hypot(drag.x - ultimo.x, drag.y - ultimo.y) >= PASSO_DO_CAMINHO * map.grid) caminho.push({ x: drag.x, y: drag.y })
}

/** Um quadro do arrasto: o carro anda atrás da mão, e a ficha dela vai no meio dele. */
export function andarAtrasDaMao(drag: ArrastoDeQuemDirige, tela: TelaDeQuemDirige, passouMs: number): void {
  const naMao = drag.volante
  if (naMao === undefined) return
  if (!mesmaEstrada(naMao.tela, tela) || !mesmaAltura(naMao.tela, tela, drag.tokenId)) naMao.estrada = estradaDaTela(tela, drag.tokenId) ?? naMao.estrada
  naMao.tela = tela
  const { volante, mao, estrada } = naMao
  dirigir(volante, mao, passouMs, tela.map.grid, estrada)
  const { x, y } = volante.pose
  drag.x = x
  drag.y = y
  drag.caminho = volante.trilha.length > 1 ? [...volante.trilha, { x, y }] : null
  const segurando = volante.segurou !== null && Math.hypot(mao.x - x, mao.y - y) > MAO_LONGE * tela.map.grid
  drag.label = segurando && volante.segurou !== null ? moveNoticeText(volante.segurou) : previewTokenDrag(tela.map, drag.origin, { x, y }).label
}

/** A mão soltou: o carro acaba de chegar, ou fica onde algo o segurou. O caminho vai com o passo; `undefined` = ele não saiu do lugar. */
export function soltarOVeiculo(drag: ArrastoDeQuemDirige): TrilhaNoFio | undefined {
  if (drag.volante === undefined) {
    const { caminhoDoDisco: disco, x, y } = drag
    // Comprido demais para o mestre ler: vai sem o caminho, e lá ele desliza em linha reta.
    return disco === undefined || disco.length < 2 || disco.length >= POSES_DA_TRILHA_MAX ? undefined : [...disco, { x, y }].map((p) => [p.x, p.y, 0] as const)
  }
  const { volante, mao, estrada, tela } = drag.volante
  const { x, y } = soltarOVolante(volante, mao, tela.map.grid, estrada)
  drag.x = x
  drag.y = y
  return volante.trilha.length > 1 ? volante.trilha.map((p) => [p.x, p.y, p.rotation] as const) : undefined
}
