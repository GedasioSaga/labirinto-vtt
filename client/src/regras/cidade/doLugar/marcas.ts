/**
 * A MARCA DO LUGAR: a célula de meia casa em que o mestre tirou a planta, ou a mandou ficar. Cada grupo tem a malha dele, e cada bloco da
 * malha cobre o bloco do quintal de mesmo nome. Um gesto troca só os blocos que tocou. Pura.
 */
import type { BlocoDaCaverna } from '../../../types/mapa/caverna'
import type { GrupoDoLugar, TiradoDaCidade } from '../../../types/mapa/tiradoDaCidade'
import { CELULAS, celulaEm, comAJanela, janelaEmVolta, LADO_DO_BLOCO, lerBlocos, lugarDoBloco, malhaDaJanela, type JanelaDaMalha } from '../../caverna/malha'
import type { Caixa, Ponto } from '../contas'
import { GRUPOS_DO_LUGAR, PLANTAS_EM_VOLTA } from './grupos'

/** O que se lê na célula. */
export const SEGUE = 0
export const TIRADA = 1
export const FICA = 2
export type CodigoDoLugar = typeof SEGUE | typeof TIRADA | typeof FICA

/** As células de um gesto: as de baixo do traço e a do meio de cada planta que ele tocou. */
export interface CelulasDoGesto {
  readonly janela: JanelaDaMalha
  readonly dentro: Uint8Array
}

/** O bloco do quintal guarda centésimos: a célula da peça se lê do número guardado, nunca do que chegou com mais casas. */
const naMalha = (v: number): number => Math.floor((Math.round(v * 100) / 100) * CELULAS)

export interface ManchaDoLugar {
  readonly caixa: Caixa
  readonly dentro: (x: number, y: number) => boolean
}
/** `pontos` = o meio das plantas que o traço tocou só na copa; `mancha` nula = só elas. Devolve `null` quando nada cai dentro do mapa. */
export function celulasDoGesto(mancha: ManchaDoLugar | null, pontos: readonly Ponto[] = []): CelulasDoGesto | null {
  const celulas = pontos.map(([x, y]): Ponto => [naMalha(x), naMalha(y)]).filter(([i, j]) => i >= 0 && j >= 0)
  const [de, ate]: readonly [Ponto, Ponto] = mancha === null ? [[Infinity, Infinity], [-1, -1]] : [[Math.max(0, naMalha(mancha.caixa[0])), Math.max(0, naMalha(mancha.caixa[1]))], [naMalha(mancha.caixa[2]), naMalha(mancha.caixa[3])]]
  const janela = janelaEmVolta([
    celulas.reduce((v, [i]) => Math.min(v, i), de[0]), celulas.reduce((v, [, j]) => Math.min(v, j), de[1]),
    celulas.reduce((v, [i]) => Math.max(v, i), ate[0]), celulas.reduce((v, [, j]) => Math.max(v, j), ate[1]),
  ])
  if (janela === null) return null
  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  const dentro = new Uint8Array(janela.L * janela.A)
  if (mancha !== null) for (let j = de[1]; j <= ate[1]; j += 1) for (let i = de[0]; i <= ate[0]; i += 1) if (mancha.dentro((i + 0.5) / CELULAS, (j + 0.5) / CELULAS)) dentro[(j - j0) * janela.L + i - i0] = 1
  for (const [i, j] of celulas) dentro[(j - j0) * janela.L + i - i0] = 1
  return { janela, dentro }
}

const SEM_MARCA: readonly BlocoDaCaverna[] = []
function comOCodigo(lista: readonly BlocoDaCaverna[], { janela, dentro }: CelulasDoGesto, codigo: CodigoDoLugar): readonly BlocoDaCaverna[] {
  const malha = malhaDaJanela(lerBlocos(lista, SEGUE), janela)
  for (let q = 0; q < malha.length; q += 1) if (dentro[q] === 1) malha[q] = codigo
  return comAJanela(lista, malha, janela, SEGUE)
}

/** O grupo sem marca nenhuma sai do arquivo; sem nenhum deles, sai tudo. */
function enxuto(tirado: TiradoDaCidade): TiradoDaCidade | undefined {
  const ficam = GRUPOS_DO_LUGAR.filter((g) => (tirado[g]?.length ?? 0) > 0)
  const { emVolta } = tirado
  if (ficam.length === 0 && emVolta === undefined) return undefined
  return { ...Object.fromEntries(ficam.map((g) => [g, tirado[g]])), ...(emVolta === undefined ? {} : { emVolta }) }
}

/** As marcas com este código nas células do gesto. Nada mudou: as mesmas. */
export function marcar(tirado: TiradoDaCidade | undefined, celulas: CelulasDoGesto | null, grupos: readonly GrupoDoLugar[], codigo: CodigoDoLugar): TiradoDaCidade | undefined {
  if (celulas === null) return tirado
  const novas = grupos.flatMap((g) => {
    const antes = tirado?.[g] ?? SEM_MARCA
    const depois = comOCodigo(antes, celulas, codigo)
    return depois === antes ? [] : [[g, depois] as const] // as const: o par como tupla
  })
  return novas.length === 0 ? tirado : enxuto({ ...tirado, ...Object.fromEntries(novas) })
}

/** A marca só na célula desta peça: é como uma árvore sai sozinha. */
export const marcarAPeca = (tirado: TiradoDaCidade | undefined, ponto: Ponto, grupo: GrupoDoLugar, codigo: CodigoDoLugar): TiradoDaCidade | undefined =>
  marcar(tirado, celulasDoGesto(null, [ponto]), [grupo], codigo)

/** O que o mestre disse deste lugar. */
export const codigoEm = (tirado: TiradoDaCidade | undefined, grupo: GrupoDoLugar, x: number, y: number): number => {
  const lista = tirado?.[grupo]
  return lista === undefined ? SEGUE : celulaEm(lerBlocos(lista, SEGUE), naMalha(x), naMalha(y))
}

/** Ele mandou a planta ficar aqui, com o chão que houver embaixo? */
export const ficaAqui = (tirado: TiradoDaCidade | undefined, x: number, y: number): boolean => tirado !== undefined && codigoEm(tirado, 'arvores', x, y) === FICA

const semOsQueFicam = (lista: readonly BlocoDaCaverna[]): readonly BlocoDaCaverna[] => {
  let nova = lista
  for (const { id } of lista) {
    const [coluna, linha] = lugarDoBloco(id) ?? [0, 0]
    const janela: JanelaDaMalha = { coluna, linha, L: LADO_DO_BLOCO, A: LADO_DO_BLOCO }
    nova = comAJanela(nova, malhaDaJanela(lerBlocos(nova, SEGUE), janela).map((v) => (v === FICA ? SEGUE : v)), janela, SEGUE)
  }
  return nova
}

/** As plantas em volta da cidade inteira ou de um bairro: `tira` falso as devolve. Ao tirar, o que ele tinha mandado ficar também sai. */
export function comEmVolta(tirado: TiradoDaCidade | undefined, de: 'cidade' | number, tira: boolean): TiradoDaCidade | undefined {
  const antes: TiradoDaCidade = tirado ?? {}
  const { emVolta, ...marcas } = antes
  const bairros = typeof emVolta === 'object' ? emVolta : []
  const agora = de === 'cidade' ? (tira ? 'cidade' : undefined) : emVolta === 'cidade' ? emVolta : tira ? [...new Set([...bairros, de])] : bairros.filter((b) => b !== de)
  const limpas = tira ? { ...marcas, ...Object.fromEntries([...PLANTAS_EM_VOLTA].map((g) => [g, semOsQueFicam(marcas[g] ?? SEM_MARCA)])) } : marcas
  return enxuto({ ...limpas, ...(agora === undefined || agora.length === 0 ? {} : { emVolta: agora }) })
}

/** Estas plantas em volta já saíram? */
export const semPlantasEmVolta = (tirado: TiradoDaCidade | undefined, de: 'cidade' | number): boolean => tirado?.emVolta === 'cidade' || (typeof de === 'number' && typeof tirado?.emVolta === 'object' && tirado.emVolta.includes(de))
