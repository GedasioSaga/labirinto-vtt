import { objetosDoComodo } from '../../regras/interior/citados'
import type { ComodoAchado } from '../../regras/interior/planta/comodosAchados'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { deChaoPrimeiro, pecaDaMiniatura, type ChaoDaPlanta, type PecaDaMiniatura } from './desenhoDaMiniatura'

/*
 * O DESENHO DOS CÔMODOS QUE A CASA JÁ TEM (27/12/2026), sem React nem Pixi: o chão de cada cômodo, as paredes e as portas
 * do mapa como estão e os móveis que já estão lá. Tudo em px de mundo; quem encaixa no quadro é o `viewBox`.
 */

export interface ComodoDesenhado {
  readonly id: string
  /** O contorno e os buracos num caminho só: pinta-se com `evenodd`. */
  readonly caminho: string
  /** Onde vai o número. */
  readonly x: number
  readonly y: number
  /** O raio do disco do número: cabe no cômodo e se lê na casa inteira. */
  readonly raio: number
}

export interface DesenhoDosComodos {
  readonly caixa: { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }
  readonly comodos: readonly ComodoDesenhado[]
  readonly paredes: string
  readonly portasAbertas: string
  readonly portasFechadas: string
  readonly portasSecretas: string
}

/** A margem em volta da casa, em casas: a porta na borda não encosta na moldura. */
const MARGEM_EM_CASAS = 0.6
/** O disco do número, em partes da largura da casa; nunca maior que esta parte do lado curto do cômodo. */
const RAIO_NA_CASA = 0.036
const RAIO_NO_COMODO = 0.36

const PRIVADOS: ReadonlySet<string> = new Set(['quarto', 'banheiro'])

/** O tom do chão pelo modelo escolhido, na régua da planta da casa. `null` = deixar como está. */
export const chaoDoModelo = (modelo: string | null): ChaoDaPlanta => (modelo === null ? 'circulacao' : modelo === 'salaDeEstar' ? 'sala' : PRIVADOS.has(modelo) ? 'privado' : 'servico')

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0
const umaCasa = (n: number): number => Math.round(n * 10) / 10
const ponto = (p: RegionPoint): string => `${umaCasa(p.x)} ${umaCasa(p.y)}`
const anel = (pontos: readonly RegionPoint[]): string => `M${pontos.map(ponto).join('L')}Z`

export function desenhoDosComodos(map: Pick<MapData, 'walls' | 'grid'>, comodos: readonly ComodoAchado[]): DesenhoDosComodos | null {
  if (comodos.length === 0) return null
  const pontos = comodos.flatMap((c) => c.regiao.points)
  const margem = map.grid * MARGEM_EM_CASAS
  const [x1, y1] = [Math.min(...pontos.map((p) => p.x)) - margem, Math.min(...pontos.map((p) => p.y)) - margem]
  const [x2, y2] = [Math.max(...pontos.map((p) => p.x)) + margem, Math.max(...pontos.map((p) => p.y)) + margem]
  const piso = pisoDe(comodos[0].regiao)
  const naCaixa = (x: number, y: number): boolean => x >= x1 && x <= x2 && y >= y1 && y <= y2
  const daCasa = map.walls.filter((w) => pisoDe(w) === piso && (naCaixa(w.x1, w.y1) || naCaixa(w.x2, w.y2)))
  const riscar = (quais: (w: Wall) => boolean): string => daCasa.filter(quais).map((w) => `M${umaCasa(w.x1)} ${umaCasa(w.y1)}L${umaCasa(w.x2)} ${umaCasa(w.y2)}`).join('')
  return {
    caixa: { x: x1, y: y1, largura: x2 - x1, altura: y2 - y1 },
    comodos: comodos.map((c) => ({
      id: c.id,
      caminho: anel(c.regiao.points) + c.buracos.map(anel).join(''),
      x: umaCasa(c.centro.x),
      y: umaCasa(c.centro.y),
      raio: Math.min((x2 - x1) * RAIO_NA_CASA, Math.max(1, Math.min(c.colunas, c.linhas)) * map.grid * RAIO_NO_COMODO),
    })),
    paredes: riscar((w) => w.door === null),
    portasAbertas: riscar((w) => w.door !== null && w.door.open && w.door.secret !== true),
    portasFechadas: riscar((w) => w.door !== null && !w.door.open && w.door.secret !== true),
    portasSecretas: riscar((w) => w.door?.secret === true),
  }
}

/** Os móveis que estão nos cômodos agora, cada um uma vez, o tapete por baixo. */
export function moveisDosComodos(map: Pick<MapData, 'regions' | 'props'>, comodos: readonly ComodoAchado[]): PecaDaMiniatura[] {
  const deles = new Map(comodos.flatMap((c) => objetosDoComodo(map, c.regiao)).map((p) => [p.id, p]))
  return deChaoPrimeiro([...deles.values()].map((p) => pecaDaMiniatura(p, 'guardar')))
}
