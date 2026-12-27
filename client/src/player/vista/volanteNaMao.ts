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
import { veiculoQueElaDirige } from '../../regras/veiculo/naTela'
import { dirigir, pegarOVolante, soltarOVolante, type Volante } from '../../regras/veiculo/volante'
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
}

/** Com a mão mais longe do carro que isto, em casas, o rótulo diz o que o segura. */
const MAO_LONGE = 0.75

/** O que segura um carro. A tela troca a cada recado do mestre, e quase nunca é uma destas listas. */
const LISTAS = ['id', 'grid', 'walls', 'props', 'floor', 'offFloor', 'aguas', 'abismos', 'abismoPintado', 'barranco', 'carimbos', 'plataformas', 'plataformasVistas', 'regions', 'drawings'] as const satisfies readonly (keyof MapData)[]

const mesmaEstrada = (a: TelaDeQuemDirige, b: TelaDeQuemDirige): boolean =>
  a === b || (a.explored === b.explored && a.vision === b.vision && a.concealed === b.concealed && (a.map === b.map || LISTAS.every((lista) => a.map[lista] === b.map[lista])))

function estradaDaTela(tela: TelaDeQuemDirige, tokenId: string): Estrada | null {
  const dirige = veiculoQueElaDirige(tela.map, tokenId)
  if (dirige === null) return null
  const conhecido = conhecidoDaJogadora(tela)
  return estradaDoVeiculo(tela.map, dirige.veiculo, { conhece: (p) => isPointKnown(conhecido, p), soNaAgua: dirige.soNaAgua })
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

/** Um quadro do arrasto: o carro anda atrás da mão, e a ficha dela vai no meio dele. */
export function andarAtrasDaMao(drag: ArrastoDeQuemDirige, tela: TelaDeQuemDirige, passouMs: number): void {
  const naMao = drag.volante
  if (naMao === undefined) return
  if (!mesmaEstrada(naMao.tela, tela)) naMao.estrada = estradaDaTela(tela, drag.tokenId) ?? naMao.estrada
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
  if (drag.volante === undefined) return undefined
  const { volante, mao, estrada, tela } = drag.volante
  const { x, y } = soltarOVolante(volante, mao, tela.map.grid, estrada)
  drag.x = x
  drag.y = y
  return volante.trilha.length > 1 ? volante.trilha.map((p) => [p.x, p.y, p.rotation] as const) : undefined
}
