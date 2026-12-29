/**
 * O QUE FICOU FORA DO MAPA (E08): a conta pura, para o aviso, a prévia do tamanho e a lista do mestre. Diminuir o mapa
 * nunca apaga nada, então tudo o que está além da borda precisa ser achado de novo.
 *
 * FORA: a ficha, o pino, o objeto, o carimbo e a luz com o CENTRO além da borda (a mesa encostada na beira, com um dedo
 * para fora, continua no mapa); o resto só quando está inteiro do lado de fora. CORTADA: a sala, a parede, a escada e o
 * desenho com um pedaço de cada lado. A água, o chão, o trilho, o abismo, o barranco e a zona passam da borda de
 * propósito (o mar vai até o fim da folha): cortados, não são assunto. A parede inteira do lado de fora que encosta numa
 * cortada é da mesma casa, e conta como cortada.
 *
 * Só o editor do mestre lê daqui: a contagem e os nomes dizem o que há escondido no mapa.
 */
import type { Bounds } from '../../pixi/world'
import type { MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { pisoDe } from '../pisoDaEntidade'
import type { SelectionItem, SelectionSet } from '../selectionModel'
import { isStairPin } from '../stairTravel'
import { TIPOS_DO_EDITOR, TODOS_OS_TIPOS, type EntidadePorTipo, type TipoDoEditor } from '../tiposDoEditor'
import { caixaDaPeca } from './caixas'
import { gruposQueSeTocam } from './encostadas'

/** O tamanho do mapa em casas. Todo `MapData` serve; a prévia passa o que está digitado. */
export interface TamanhoDoMapa {
  readonly width: number
  readonly height: number
}

export interface PecaDeFora {
  readonly item: SelectionItem
  readonly piso: number
  readonly caixa: Bounds
}

export interface DeForaDoMapa {
  readonly fora: readonly PecaDeFora[]
  readonly cortadas: readonly PecaDeFora[]
}

/** Folga de conta, em px: a peça que encosta na borda está dentro. */
const EPS = 1e-6

const PELO_CENTRO: ReadonlySet<SelectionKind> = new Set<SelectionKind>(['token', 'pin', 'prop', 'carimbo', 'light'])
const CONTA_CORTADA: ReadonlySet<SelectionKind> = new Set<SelectionKind>(['region', 'wall', 'stair', 'drawing'])

/**
 * Peça que anda com outra e não é linha própria: a parede da sala e a do desenho, o pino invisível da escada e o que
 * está preso a uma ficha. Contadas à parte, "Trazer" as levaria duas vezes.
 */
const SEGUE_OUTRA: { readonly [K in SelectionKind]: (item: EntidadePorTipo[K]) => boolean } = {
  wall: (parede) => parede.regionId !== undefined || parede.desenhoId !== undefined,
  pin: (pino) => isStairPin(pino) || pino.presoA !== undefined,
  light: (luz) => luz.attachedTokenId !== undefined,
  region: sozinha,
  token: sozinha,
  prop: sozinha,
  stair: sozinha,
  drawing: sozinha,
  carimbo: sozinha,
  zone: sozinha,
  agua: sozinha,
  barranco: sozinha,
  abismo: sozinha,
  trilho: sozinha,
  floor: sozinha,
}

function sozinha(): boolean {
  return false
}

type Lado = 'dentro' | 'cortada' | 'fora'

function ladoDaCaixa(caixa: Bounds, limiteX: number, limiteY: number): Lado {
  if (caixa.maxX < -EPS || caixa.maxY < -EPS || caixa.minX > limiteX + EPS || caixa.minY > limiteY + EPS) return 'fora'
  const cabe = caixa.minX >= -EPS && caixa.minY >= -EPS && caixa.maxX <= limiteX + EPS && caixa.maxY <= limiteY + EPS
  return cabe ? 'dentro' : 'cortada'
}

function ladoDaPeca(tipo: SelectionKind, caixa: Bounds, limiteX: number, limiteY: number): Lado {
  if (!PELO_CENTRO.has(tipo)) return ladoDaCaixa(caixa, limiteX, limiteY)
  const x = (caixa.minX + caixa.maxX) / 2
  const y = (caixa.minY + caixa.maxY) / 2
  return ladoDaCaixa({ minX: x, maxX: x, minY: y, maxY: y }, limiteX, limiteY)
}

/** A peça tal como a conta a vê, ou `null`: a que anda com outra e a que não tem forma. */
function pecaDoItem<K extends SelectionKind>(tipo: K, item: EntidadePorTipo[K], grid: number): PecaDeFora | null {
  const segue: (item: EntidadePorTipo[K]) => boolean = SEGUE_OUTRA[tipo]
  if (segue(item)) return null
  const caixa = caixaDaPeca(tipo, item, grid)
  return caixa === null ? null : { item: { kind: tipo, id: item.id }, piso: pisoDe(item), caixa }
}

function separarTipo<K extends SelectionKind>(map: MapData, tipo: K, tamanho: TamanhoDoMapa, fora: PecaDeFora[], cortadas: PecaDeFora[]): void {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  for (const item of linha.lista(map)) {
    const peca = pecaDoItem(tipo, item, map.grid)
    if (peca === null) continue
    const lado = ladoDaPeca(tipo, peca.caixa, tamanho.width * map.grid, tamanho.height * map.grid)
    if (lado === 'fora') fora.push(peca)
    else if (lado === 'cortada' && CONTA_CORTADA.has(tipo)) cortadas.push(peca)
  }
}

/**
 * A casa que a borda corta no meio segue no mapa: trazer só as paredes que sobraram do lado de fora a desmancharia. A
 * ficha, o pino e o móvel de dentro dela continuam FORA: esses o mestre traz, se quiser.
 */
function comACasaInteira({ fora, cortadas }: DeForaDoMapa): DeForaDoMapa {
  const estrutura = fora.filter((peca) => !PELO_CENTRO.has(peca.item.kind))
  if (cortadas.length === 0 || estrutura.length === 0) return { fora, cortadas }
  const aBordaCorta = new Set(cortadas)
  const daCasa = new Set(gruposQueSeTocam([...cortadas, ...estrutura]).filter((grupo) => grupo.some((peca) => aBordaCorta.has(peca))).flat())
  return { fora: fora.filter((peca) => !daCasa.has(peca)), cortadas: [...cortadas, ...estrutura.filter((peca) => daCasa.has(peca))] }
}

/** O que está além da borda do mapa, ou da borda que ele teria com `tamanho`. Vale para todos os pisos. */
export function pecasDeFora(map: MapData, tamanho: TamanhoDoMapa = map): DeForaDoMapa {
  const fora: PecaDeFora[] = []
  const cortadas: PecaDeFora[] = []
  for (const tipo of TODOS_OS_TIPOS) separarTipo(map, tipo, tamanho, fora, cortadas)
  return comACasaInteira({ fora, cortadas })
}

function acharNoTipo<K extends SelectionKind>(map: MapData, tipo: K, ids: ReadonlySet<string>, achadas: PecaDeFora[]): void {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  for (const item of linha.lista(map)) {
    if (!ids.has(item.id)) continue
    const peca = pecaDoItem(tipo, item, map.grid)
    if (peca !== null) achadas.push(peca)
  }
}

/** As peças escolhidas onde estão AGORA, para a câmera mostrar onde caiu o que foi trazido. */
export function pecasEscolhidas(map: MapData, itens: SelectionSet): readonly PecaDeFora[] {
  const achadas: PecaDeFora[] = []
  for (const tipo of TODOS_OS_TIPOS) {
    const ids = new Set(itens.filter((item) => item.kind === tipo).map((item) => item.id))
    if (ids.size > 0) acharNoTipo(map, tipo, ids, achadas)
  }
  return achadas
}

function sairamNoTipo<K extends SelectionKind>(antes: MapData, depois: MapData, tipo: K, sairam: PecaDeFora[]): void {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  const [de, para] = [linha.lista(antes), linha.lista(depois)]
  if (de === para) return
  const eram = new Map(de.map((item) => [item.id, item]))
  for (const item of para) {
    const era = eram.get(item.id)
    // A referência igual é a peça que ninguém tocou: quase todas, em qualquer passo.
    // A que nasceu agora também não entra: quem desenha do lado de fora sabe onde está desenhando.
    if (era === item || era === undefined) continue
    const agora = pecaDoItem(tipo, item, depois.grid)
    if (agora === null || ladoDaPeca(tipo, agora.caixa, depois.width * depois.grid, depois.height * depois.grid) !== 'fora') continue
    const antesDisso = pecaDoItem(tipo, era, antes.grid)
    if (antesDisso !== null && ladoDaPeca(tipo, antesDisso.caixa, antes.width * antes.grid, antes.height * antes.grid) === 'fora') continue
    sairam.push(agora)
  }
}

/**
 * O que saiu do mapa NESTE passo (o arrasto, a seta, o alinhar). O que já estava fora e continua não entra:
 * arrumar a pilha do lado de fora não repete o aviso. Só olha as listas que mudaram.
 */
export function pecasQueSairam(antes: MapData, depois: MapData): readonly PecaDeFora[] {
  const sairam: PecaDeFora[] = []
  for (const tipo of TODOS_OS_TIPOS) sairamNoTipo(antes, depois, tipo, sairam)
  return sairam
}
