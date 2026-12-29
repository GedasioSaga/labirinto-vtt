/**
 * O QUE FICOU FORA DO MAPA (E08): a conta pura, para o aviso, a prévia do tamanho e a lista do mestre. Diminuir o mapa
 * nunca apaga nada, então tudo o que está além da borda precisa ser achado de novo.
 *
 * FORA: a ficha, o pino, o objeto, o carimbo e a luz com o CENTRO além da borda (a mesa encostada na beira, com um dedo
 * para fora, continua no mapa); o resto só quando está inteiro do lado de fora. CORTADA: a sala, a parede, a escada e o
 * desenho com um pedaço de cada lado. A água, o chão, o trilho, o abismo, o barranco e a zona passam da borda de
 * propósito (o mar vai até o fim da folha): cortados, não são assunto. A poça, o papel no chão, o selo de jogo e o gás, que o
 * editor não sabe escolher, entram pela conta própria (`semSelecao.ts`). A casa de paredes soltas conta como UMA peça: na
 * que a borda corta, a parede inteira do lado de fora é cortada com ela.
 *
 * Só o editor do mestre lê daqui: a contagem e os nomes dizem o que há escondido no mapa. O recorte da jogadora usa a
 * mesma borda (`regras/bordaDoMapa.ts`) e, daqui, só `paredesDaCasaDeFora`.
 */
import type { Bounds } from '../../pixi/world'
import { type BordaDoMapa, bordaDoMapa, dentroDaBorda, ladoDaCaixa, type LadoDaBorda } from '../../regras/bordaDoMapa'
import type { MapData, Wall } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { distanciaAteParede } from '../caminhamento/malha'
import { pisoDe } from '../pisoDaEntidade'
import { isStairPin } from '../stairTravel'
import { TIPOS_DO_EDITOR, TODOS_OS_TIPOS, type EntidadePorTipo, type TipoDoEditor } from '../tiposDoEditor'
import { caixaDaPeca, juntarCaixas } from './caixas'
import { FOLGA, gruposQueSeTocam } from './encostadas'
import { chaveDeFora, foraDaBorda, pecasSemSelecao, type ItemDeFora } from './semSelecao'

/** O tamanho do mapa em casas. Todo `MapData` serve; a prévia passa o que está digitado. */
export interface TamanhoDoMapa {
  readonly width: number
  readonly height: number
}

export interface PecaDeFora {
  readonly item: ItemDeFora
  readonly piso: number
  readonly caixa: Bounds
}

export interface DeForaDoMapa {
  readonly fora: readonly PecaDeFora[]
  readonly cortadas: readonly PecaDeFora[]
  /** Entre as cortadas há parede inteira do lado de fora: quem só olhasse `fora` diria que está tudo no mapa. */
  readonly casaPartida: boolean
}

/** Folga de conta, em px. */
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

/** Nem encosta na borda: o grosso do mapa, que a conta das casas não precisa olhar. */
function longeDaBorda(caixa: Bounds, { largura, altura }: BordaDoMapa): boolean {
  return caixa.minX > FOLGA && caixa.minY > FOLGA && caixa.maxX < largura - FOLGA && caixa.maxY < altura - FOLGA
}

function ladoDaPeca(tipo: SelectionKind, caixa: Bounds, borda: BordaDoMapa): LadoDaBorda {
  if (!PELO_CENTRO.has(tipo)) return ladoDaCaixa(borda, caixa)
  return dentroDaBorda(borda, { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }) ? 'dentro' : 'fora'
}

/** A peça tal como a conta a vê, ou `null`: a que anda com outra e a que não tem forma. */
function pecaDoItem<K extends SelectionKind>(tipo: K, item: EntidadePorTipo[K], grid: number): PecaDeFora | null {
  const segue: (item: EntidadePorTipo[K]) => boolean = SEGUE_OUTRA[tipo]
  if (segue(item)) return null
  const caixa = caixaDaPeca(tipo, item, grid)
  return caixa === null ? null : { item: { kind: tipo, id: item.id }, piso: pisoDe(item), caixa }
}

function separarTipo<K extends SelectionKind>(map: MapData, tipo: K, borda: BordaDoMapa, fora: PecaDeFora[], cortadas: PecaDeFora[]): void {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  for (const item of linha.lista(map)) {
    const peca = pecaDoItem(tipo, item, map.grid)
    if (peca === null) continue
    const lado = ladoDaPeca(tipo, peca.caixa, borda)
    if (lado === 'fora') fora.push(peca)
    else if (lado === 'cortada' && CONTA_CORTADA.has(tipo)) cortadas.push(peca)
  }
}

interface ParedeSolta extends PecaDeFora {
  readonly parede: Wall
  readonly lado: LadoDaBorda
}

/** Pelos traços, e não pelas caixas: a caixa de uma parede em diagonal cobre a casa ao lado. */
function paredesEncostam({ parede: a }: ParedeSolta, { parede: b }: ParedeSolta): boolean {
  return distanciaAteParede({ x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 }, b) <= FOLGA
}

function semAsParedes(pecas: readonly PecaDeFora[], tirar: readonly PecaDeFora[]): readonly PecaDeFora[] {
  if (tirar.length === 0) return pecas
  const ids = new Set(tirar.map((peca) => peca.item.id))
  return pecas.filter((peca) => peca.item.kind !== 'wall' || !ids.has(peca.item.id))
}

interface CasasNaBorda {
  /** As paredes inteiras do lado de fora da casa que a borda corta. */
  readonly daCasaCortada: readonly PecaDeFora[]
  /** As paredes em cima da borda da casa que está toda do lado de fora. */
  readonly vaoJunto: readonly PecaDeFora[]
}

const SEM_CASAS: CasasNaBorda = { daCasaCortada: [], vaoJunto: [] }

/**
 * As paredes soltas que se encostam são UMA casa, e trazer só uma parte delas a desmancharia. Na casa que a borda corta,
 * as paredes que sobraram do lado de fora contam como cortadas. Na casa inteira do lado de fora com uma parede em cima
 * da borda, essa parede vai junto com as outras.
 *
 * Só parede com parede. A sala, o chão e o desenho ao lado da casa são peças próprias, e a ficha, o pino e o móvel de
 * dentro da casa cortada continuam FORA: esses o mestre traz, se quiser.
 */
function casasNaBorda(walls: readonly Wall[], grid: number, borda: BordaDoMapa): CasasNaBorda {
  const noMiolo = (x: number, y: number): boolean => x > FOLGA && y > FOLGA && x < borda.largura - FOLGA && y < borda.altura - FOLGA
  const paredes: ParedeSolta[] = []
  for (const parede of walls) {
    // A mesma conta de `longeDaBorda`, sem montar a peça: o recorte passa por aqui a cada parede que o mestre mexe.
    if (noMiolo(parede.x1, parede.y1) && noMiolo(parede.x2, parede.y2)) continue
    const peca = pecaDoItem('wall', parede, grid)
    if (peca !== null) paredes.push({ ...peca, parede, lado: ladoDaCaixa(borda, peca.caixa) })
  }
  if (!paredes.some((peca) => peca.lado === 'fora')) return SEM_CASAS
  const daCasaCortada: PecaDeFora[] = []
  const vaoJunto: PecaDeFora[] = []
  for (const casa of gruposQueSeTocam(paredes, paredesEncostam)) {
    const alem = casa.filter((peca) => peca.lado === 'fora')
    if (alem.length === 0 || alem.length === casa.length) continue
    const lado = ladoDaCaixa(borda, casa.map((peca) => peca.caixa).reduce(juntarCaixas))
    if (lado === 'fora') vaoJunto.push(...casa.filter((peca) => peca.lado !== 'fora'))
    else daCasaCortada.push(...alem)
  }
  return { daCasaCortada, vaoJunto }
}

const NENHUMA: ReadonlySet<string> = new Set()
const CASAS_DE_FORA = new WeakMap<readonly Wall[], { readonly borda: BordaDoMapa; readonly ids: ReadonlySet<string> }>()

/**
 * As paredes em cima da borda que são de uma casa toda do lado de fora: o recorte da jogadora as deixa lá, com a casa
 * (`lib/nevoa/mapaAteABorda.ts`). Guardadas pela lista: a ficha andando não refaz a conta.
 */
export function paredesDaCasaDeFora(map: Pick<MapData, 'walls' | 'width' | 'height' | 'grid'>): ReadonlySet<string> {
  const borda = bordaDoMapa(map)
  const guardada = CASAS_DE_FORA.get(map.walls)
  if (guardada !== undefined && guardada.borda.largura === borda.largura && guardada.borda.altura === borda.altura) return guardada.ids
  const { vaoJunto } = casasNaBorda(map.walls, map.grid, borda)
  const ids = vaoJunto.length === 0 ? NENHUMA : new Set(vaoJunto.map((peca) => peca.item.id))
  CASAS_DE_FORA.set(map.walls, { borda, ids })
  return ids
}

function comACasaInteira(map: MapData, borda: BordaDoMapa, fora: readonly PecaDeFora[], cortadas: readonly PecaDeFora[]): DeForaDoMapa {
  if (!fora.some((peca) => peca.item.kind === 'wall')) return { fora, cortadas, casaPartida: false }
  const { daCasaCortada, vaoJunto } = casasNaBorda(map.walls, map.grid, borda)
  return {
    fora: [...semAsParedes(fora, daCasaCortada), ...vaoJunto],
    cortadas: [...semAsParedes(cortadas, vaoJunto), ...daCasaCortada],
    casaPartida: daCasaCortada.length > 0,
  }
}

function contar(map: MapData, tamanho: TamanhoDoMapa): DeForaDoMapa {
  const fora: PecaDeFora[] = []
  const cortadas: PecaDeFora[] = []
  const borda = bordaDoMapa({ width: tamanho.width, height: tamanho.height, grid: map.grid })
  for (const tipo of TODOS_OS_TIPOS) separarTipo(map, tipo, borda, fora, cortadas)
  fora.push(...pecasSemSelecao(map).filter((peca) => foraDaBorda(peca, borda)))
  return comACasaInteira(map, borda, fora, cortadas)
}

/** A conta do tamanho de hoje, guardada por mapa: ao aplicar, o aviso, a prévia, a lista e o cartão pedem a mesma. */
const DE_HOJE = new WeakMap<MapData, DeForaDoMapa>()

/** O que está além da borda do mapa, ou da borda que ele teria com `tamanho`. Vale para todos os pisos. */
export function pecasDeFora(map: MapData, tamanho: TamanhoDoMapa = map): DeForaDoMapa {
  if (tamanho.width !== map.width || tamanho.height !== map.height) return contar(map, tamanho)
  const guardada = DE_HOJE.get(map)
  if (guardada !== undefined) return guardada
  const conta = contar(map, map)
  DE_HOJE.set(map, conta)
  return conta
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
export function pecasEscolhidas(map: MapData, itens: readonly ItemDeFora[]): readonly PecaDeFora[] {
  const achadas: PecaDeFora[] = []
  for (const tipo of TODOS_OS_TIPOS) {
    const ids = new Set(itens.filter((item) => item.kind === tipo).map((item) => item.id))
    if (ids.size > 0) acharNoTipo(map, tipo, ids, achadas)
  }
  const chaves = new Set(itens.map(chaveDeFora))
  return [...achadas, ...pecasSemSelecao(map).filter((peca) => chaves.has(chaveDeFora(peca.item)))]
}

/**
 * A peça só perdeu um pedaço, sem ir a lugar nenhum: a parede cortada na beira da sala por "Abrir para o corredor". O que
 * sobrou do lado de fora já estava lá, e avisar que "saiu" seria falar de uma coisa que o mestre não fez.
 */
function soEncolheu(era: Bounds | null, agora: Bounds): boolean {
  if (era === null) return false
  return agora.minX >= era.minX - EPS && agora.minY >= era.minY - EPS && agora.maxX <= era.maxX + EPS && agora.maxY <= era.maxY + EPS
}

/** O que este passo mexeu e pode ter saído do mapa. */
function mexidasNoTipo<K extends SelectionKind>(antes: MapData, depois: MapData, tipo: K, mexidas: Set<string>): void {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  const [de, para] = [linha.lista(antes), linha.lista(depois)]
  if (de === para) return
  const borda = bordaDoMapa(depois)
  const eram = new Map(de.map((item) => [item.id, item]))
  for (const item of para) {
    const era = eram.get(item.id)
    // A referência igual é a peça que ninguém tocou: quase todas, em qualquer passo.
    // A que nasceu agora também não entra: quem desenha do lado de fora sabe onde está desenhando.
    if (era === item || era === undefined) continue
    const agora = pecaDoItem(tipo, item, depois.grid)
    if (agora === null) continue
    // A parede em cima da borda está fora ou não conforme a casa dela: quem decide é a conta inteira.
    const podeTerSaido = tipo === 'wall' ? !longeDaBorda(agora.caixa, borda) : ladoDaPeca(tipo, agora.caixa, borda) === 'fora'
    if (podeTerSaido && !soEncolheu(caixaDaPeca(tipo, era, antes.grid), agora.caixa)) mexidas.add(chaveDeFora(agora.item))
  }
}

/** O mesmo, para a poça, o gás, o papel e o selo de jogo. */
function mexidasSemSelecao(antes: MapData, depois: MapData, mexidas: Set<string>): void {
  if (antes.pocas === depois.pocas && antes.gas === depois.gas && antes.documentos === depois.documentos && antes.desafios === depois.desafios) return
  const borda = bordaDoMapa(depois)
  const eram = new Map(pecasSemSelecao(antes).map((peca) => [chaveDeFora(peca.item), peca.caixa]))
  for (const peca of pecasSemSelecao(depois)) {
    const era = eram.get(chaveDeFora(peca.item))
    if (era !== undefined && foraDaBorda(peca, borda) && !soEncolheu(era, peca.caixa)) mexidas.add(chaveDeFora(peca.item))
  }
}

/**
 * O que saiu do mapa NESTE passo (o arrasto, a seta, o alinhar). O que já estava fora e continua não entra:
 * arrumar a pilha do lado de fora não repete o aviso. Nem o que só foi encurtado no lugar.
 * A conta inteira só roda quando algo mexido passou da borda.
 */
export function pecasQueSairam(antes: MapData, depois: MapData): readonly PecaDeFora[] {
  const mexidas = new Set<string>()
  for (const tipo of TODOS_OS_TIPOS) mexidasNoTipo(antes, depois, tipo, mexidas)
  mexidasSemSelecao(antes, depois, mexidas)
  if (mexidas.size === 0) return []
  const jaEstavam = new Set(pecasDeFora(antes).fora.map((peca) => chaveDeFora(peca.item)))
  return pecasDeFora(depois).fora.filter((peca) => {
    const chave = chaveDeFora(peca.item)
    return mexidas.has(chave) && !jaEstavam.has(chave)
  })
}
