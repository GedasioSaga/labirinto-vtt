/**
 * A ORDEM DO CLIQUE DA SETA (01/01/2027), num lugar só: o que ela pega primeiro quando há várias coisas no mesmo ponto. Clicar de novo no mesmo
 * lugar desce um. Tipo novo entra com uma linha em `ORDEM`. Teste: `PixiCanvas.setaPegaTudo.test.tsx`.
 */
import { gestoNoPino } from '../../../lib/camadas/trava'
import { pecaDeChaoNoPiso, trilhoNoClique } from '../../../lib/pisoEmEdicao'
import { genteNoPonto, noChaoNoPonto } from '../../../lib/noChaoDaSelecao'
import { findSelectableAt } from '../../../lib/selectionHitTest'
import { EMPTY_SELECTION, selectionHas, type SelectionItem } from '../../../lib/selectionModel'
import { mesmaMancha } from '../../../regras/manchas/achar'
import { ehGenteDoBairro } from '../../../regras/populacao/rua/doBairro'
import { dedoNaEscolhida, escolherMancha, manchasNoDedo, useManchaEscolhida } from '../../../stores/manchaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData } from '../../../types/map'
import type { ModoDoGesto } from '../../modoDoGesto'
import type { Point } from '../../world'
import type { ContextoDoPonteiro } from './contexto'
import { aQueOCliquePega, type CoisaNoPonto } from './descerNaOrdem'
import { REGION_DRAG_THRESHOLD } from './folgas'

/** Peça demais no mesmo ponto: dali para baixo ninguém clica tantas vezes. */
const MAXIMO_DE_PECAS = 8
/** Dois cliques mais juntos do que isto são o duplo clique da peça, e não um "de novo". */
const DUPLO_CLIQUE_MS = 500
/** "No mesmo lugar", em px da tela. */
const MESMO_LUGAR_PX = 8

/** O mapa sem esta peça: o que o clique acharia se ela não estivesse ali. */
function sem(map: MapData, { kind, id }: SelectionItem): MapData {
  const fica = (e: { readonly id: string }): boolean => e.id !== id
  switch (kind) {
    case 'token': return { ...map, tokens: map.tokens.filter(fica) }
    case 'prop': return { ...map, props: map.props.filter(fica) }
    case 'light': return { ...map, lights: map.lights.filter(fica) }
    case 'stair': return { ...map, stairs: map.stairs.filter(fica) }
    case 'region': return { ...map, regions: map.regions.filter(fica) }
    case 'carimbo': return { ...map, ...(map.carimbos === undefined ? {} : { carimbos: map.carimbos.filter(fica) }) }
    // O muro com textura é um desenho com as paredes dele.
    case 'drawing': return { ...map, drawings: map.drawings.filter(fica), walls: map.walls.filter((w) => w.desenhoId !== id) }
    // A parede responde inteira, de ponta a ponta: as outras partes dela não contam de novo.
    case 'wall': return { ...map, walls: [] }
    default: return map
  }
}

/** A peça de Chão que o clique pega. A que forra o mapa fica embaixo da montanha e do vulcão que estão nela. */
export const chaoNoClique = (ctx: ContextoDoPonteiro, map: MapData, p: Point): ReturnType<ContextoDoPonteiro['floorHitAt']> => (ctx.gestoDoRelevo.cobreOForro(p) ? null : ctx.floorHitAt(map, p))

/** A área pintada, sem parede, e a peça de Chão: as plantas do relevo nascem por cima delas. */
const ehChao = (map: MapData, { kind, id }: Pick<SelectionItem, 'kind' | 'id'>): boolean => kind === 'floor' || (kind === 'region' && map.regions.find((r) => r.id === id)?.room === undefined)

/** As peças de sempre neste ponto, na ordem de `findSelectableAt`: ficha, móvel, luz, desenho, parede, escada, carimbo e sala. */
function pecasNoPonto(ctx: ContextoDoPonteiro, p: Point): readonly SelectionItem[] {
  const { map, pisoAtivo } = useMapStore.getState()
  const pinosNoToque = ctx.pinosNoToque(map)
  const achadas: SelectionItem[] = []
  const trilho = trilhoNoClique(map, pisoAtivo, p, pinosNoToque)
  if (trilho !== null) achadas.push({ kind: trilho.kind, id: trilho.id })
  let resta = ctx.clickSelectMap(map)
  while (achadas.length < MAXIMO_DE_PECAS) {
    const alvo = findSelectableAt(resta, p, pinosNoToque)
    if (alvo === null) break
    const item: SelectionItem = { kind: alvo.kind, id: alvo.id }
    achadas.push(item)
    resta = sem(resta, item)
  }
  const nova = (item: SelectionItem): boolean => !selectionHas(achadas, item)
  // A plataforma e a poça debaixo da mesa: por cima da sala, como na tela.
  const naSala = achadas.findIndex((i) => i.kind === 'region')
  achadas.splice(naSala < 0 ? achadas.length : naSala, 0, ...noChaoNoPonto(map, pisoAtivo, p).filter(nova))
  const chao = chaoNoClique(ctx, map, p)
  if (chao !== null) achadas.push({ kind: chao.kind, id: chao.id })
  const doTerreno = trilho === null ? ctx.itemDoTerrenoNoClique(map, p, false) : null
  if (doTerreno !== null && nova(doTerreno)) achadas.push(doTerreno)
  return achadas
}

/** A gente da rua debaixo do dedo. */
function genteNoDedo(p: Point): SelectionItem | null {
  const { map, pisoAtivo } = useMapStore.getState()
  const area = genteNoPonto(map, pisoAtivo, p)
  return area === null ? null : { kind: 'gente', id: area.id }
}

function comoCoisa(ctx: ContextoDoPonteiro, item: SelectionItem): CoisaNoPonto {
  const { map, selection } = useMapStore.getState()
  return { escolhida: selectionHas(selection, item), duploClique: item.kind !== 'floor' && item.kind !== 'gente', escolher: () => useMapStore.getState().setSelection(ctx.selectionOnClick(map, item)) }
}

function pinos(ctx: ContextoDoPonteiro, p: Point): readonly CoisaNoPonto[] {
  const { map, selectedPinId } = useMapStore.getState()
  const pino = ctx.pinAt(map, p)
  return pino && gestoNoPino(map, pino).tipo !== 'barrado' ? [{ escolhida: pino.id === selectedPinId, duploClique: true, escolher: () => useMapStore.getState().setSelectedPin(pino.id) }] : []
}

function manchas(p: Point): readonly CoisaNoPonto[] {
  const { map, pisoAtivo } = useMapStore.getState()
  const { mancha } = useManchaEscolhida.getState()
  return manchasNoDedo(p).map((m) => ({ escolhida: mancha !== null && mesmaMancha(mancha, m, map, pisoAtivo), escolher: () => escolherMancha(m) }))
}

/** O Chão que forra o mapa, que a montanha tirou da vez lá em cima. */
function forroEmbaixo(ctx: ContextoDoPonteiro, p: Point): readonly CoisaNoPonto[] {
  const { map, pisoAtivo } = useMapStore.getState()
  if (!ctx.gestoDoRelevo.cobreOForro(p) || map.lockedLayers.includes('chao')) return []
  const peca = pecaDeChaoNoPiso(map, pisoAtivo, p)
  return peca === null ? [] : [comoCoisa(ctx, { kind: 'floor', id: peca.id })]
}

interface LinhaDaOrdem {
  readonly oQue: string
  /** `pecas` = o que `pecasNoPonto` achou, uma conta só para as linhas que a usam. */
  readonly noPonto: (ctx: ContextoDoPonteiro, p: Point, pecas: readonly SelectionItem[]) => readonly CoisaNoPonto[]
}

/** De cima para baixo. O papel, o selo e a zona oculta têm o aperto deles, antes de tudo isto (`apertarNaSelecao.ts`). */
const ORDEM: readonly LinhaDaOrdem[] = [
  { oQue: 'pino', noPonto: pinos },
  { oQue: 'ficha, móvel, luz, desenho, parede, escada, carimbo, trilho, plataforma, poça, sala e água', noPonto: (ctx, _p, pecas) => pecas.filter((i) => !ehChao(useMapStore.getState().map, i)).map((i) => comoCoisa(ctx, i)) },
  { oQue: 'planta ou pedra solta', noPonto: (ctx, p) => ctx.gestoDasSoltas.noPonto(p) },
  { oQue: 'gente da rua', noPonto: (ctx, p) => [genteNoDedo(p) ?? []].flat().map((i) => comoCoisa(ctx, i)) },
  { oQue: 'área pintada e Chão', noPonto: (ctx, _p, pecas) => pecas.filter((i) => ehChao(useMapStore.getState().map, i)).map((i) => comoCoisa(ctx, i)) },
  { oQue: 'mancha pintada', noPonto: (_ctx, p) => manchas(p) },
  { oQue: 'pedra, passagem e ponte do relevo', noPonto: (ctx, p) => (ctx.gestoDoRelevo.temRelevoEm(p) ? ctx.gestoDoRelevo.noPonto(p) : []) },
  { oQue: 'parte da caverna', noPonto: (ctx, p) => ctx.gestoDaCaverna.noPonto(p) },
  { oQue: 'alto liso, rio e lago do relevo', noPonto: (ctx, p) => (ctx.gestoDoRelevo.temRelevoEm(p) ? [] : ctx.gestoDoRelevo.noPonto(p)) },
  { oQue: 'o Chão que forra o mapa', noPonto: forroEmbaixo },
]

function tudoNoPonto(ctx: ContextoDoPonteiro, p: Point): readonly CoisaNoPonto[] {
  const pecas = pecasNoPonto(ctx, p)
  return ORDEM.flatMap(({ noPonto }) => noPonto(ctx, p, pecas))
}

/**
 * O aperto da seta: guarda onde e quando foi. De novo no mesmo lugar, já diz o que o clique parado vai pegar: daqui a pouco o próprio aperto troca a
 * escolha. `simples`: botão esquerdo, sem Shift, Alt nem Ctrl.
 */
export function anotarOAperto(ctx: ContextoDoPonteiro, p: Point, simples: boolean): void {
  const antes = ctx.gesto.apertoDaSeta
  const em = performance.now()
  ctx.gesto.apertoDaSeta = simples ? { x: p.x, y: p.y, em } : null
  ctx.gesto.noMesmoLugar = simples && antes !== null && Math.hypot(p.x - antes.x, p.y - antes.y) * ctx.camera.scale <= MESMO_LUGAR_PX
  ctx.gesto.descerNoClique = null
  if (antes === null || !ctx.gesto.noMesmoLugar) return
  const aqui = tudoNoPonto(ctx, p)
  if (em - antes.em > DUPLO_CLIQUE_MS || aqui[0]?.duploClique !== true) ctx.gesto.descerNoClique = aQueOCliquePega(aqui, true)
}

/** O clique parado da seta. */
export function clicarNaOrdem(ctx: ContextoDoPonteiro, p: Point): void {
  const qual = ctx.gesto.descerNoClique ?? aQueOCliquePega(tudoNoPonto(ctx, p), false)
  ctx.gestoDasSoltas.largar()
  ctx.gestoDasManchas.largar()
  ctx.gestoDaCaverna.soltarEscolhida()
  ctx.gestoDoRelevo.soltarEscolhido()
  const { selection, selectedPinId, selectedConcealZoneId, setSelection, setSelectedPin, setSelectedConcealZone } = useMapStore.getState()
  if (selection.length > 0) setSelection(EMPTY_SELECTION)
  if (selectedPinId !== null) setSelectedPin(null)
  if (selectedConcealZoneId !== null) setSelectedConcealZone(null)
  qual?.escolher()
}

/** Nestes modos o aperto pegou uma peça pelo corpo, pelo nome ou pelo cadeado. Alça, laço e pincel ficam de fora. */
const PELO_CORPO: ReadonlySet<ModoDoGesto> = new Set<ModoDoGesto>([
  'idle', 'dragging-token', 'dragging-prop', 'dragging-wall-body', 'dragging-region-body', 'dragging-stair-body', 'dragging-line-body', 'dragging-curve-body', 'dragging-floor-body',
  'dragging-area-selection', 'dragging-room-label', 'dragging-pin',
])

/** O aperto pegou o Chão para o arrasto; parado, o clique é da gente que anda em cima dele. */
function oChaoCedeAGente(p: Point): boolean {
  const { map, selection } = useMapStore.getState()
  return selection.length === 1 && ehChao(map, selection[0]) && genteNoDedo(p) !== null
}

/** O soltar fechou um clique parado, de novo no mesmo lugar, em cima de uma peça? Ou no Chão, com gente em cima. */
export function cliqueDeNovoNaPeca(ctx: ContextoDoPonteiro, p: Point): boolean {
  const { apertoDaSeta: de, descerNoClique, mode, travelPress } = ctx.gesto
  if (de === null || travelPress !== null || !PELO_CORPO.has(mode)) return false
  if (descerNoClique === null && !oChaoCedeAGente(de)) return false
  return Math.hypot(p.x - de.x, p.y - de.y) < REGION_DRAG_THRESHOLD / ctx.camera.scale
}

/** O dedo saiu do que estava escolhido no terreno? Então solta. O que está debaixo do dedo fica: o arrasto o leva, e o clique de novo desce um. */
export function soltarOQueNaoEstaNoDedo(ctx: ContextoDoPonteiro, p: Point): void {
  if (!ctx.gestoDasSoltas.dedoNaNatural(p)) ctx.gestoDasSoltas.largar()
  if (!dedoNaEscolhida(p)) ctx.gestoDasManchas.largar()
  if (!ctx.gestoDaCaverna.dedoNaEscolhida(p)) ctx.gestoDaCaverna.soltarEscolhida()
  if (!ctx.gestoDoRelevo.dedoNaEscolhida(p)) ctx.gestoDoRelevo.soltarEscolhido()
}

/** Uma alça do que está escolhido no terreno está debaixo do dedo? O gesto é dela. */
export function pegarAlcaDoTerreno(ctx: ContextoDoPonteiro, p: Point, alt: boolean): ModoDoGesto | null {
  if (ctx.gestoDoRelevo.pegarAlcaNaSeta(p, alt)) return 'painting-relevo'
  return ctx.gestoDaCaverna.pegarAlcaNaSeta(p, alt) ? 'painting-caverna' : null
}

/** A gente da rua já escolhida, sozinha, debaixo do dedo. A do bairro não anda. */
export function aGenteVaiComAMao(p: Point, porCima: Pick<SelectionItem, 'kind' | 'id'> | null): boolean {
  const { map, selection } = useMapStore.getState()
  const [unica] = selection
  if (selection.length !== 1 || unica.kind !== 'gente' || ehGenteDoBairro(unica)) return false
  return (porCima === null || ehChao(map, porCima)) && genteNoDedo(p)?.id === unica.id
}

/** Só anda o que já está escolhido: quem aperta em cima da montanha para laçar não a leva junto. A peça que está por cima ganha a mão. */
export function levarOEscolhido(ctx: ContextoDoPonteiro, p: Point, porCima: Pick<SelectionItem, 'kind' | 'id'> | null): ModoDoGesto | null {
  const daSala = porCima?.kind === 'region' && ctx.gesto.noMesmoLugar
  if (porCima !== null && !daSala && !ehChao(useMapStore.getState().map, porCima)) return null
  if (ctx.gestoDasSoltas.dedoNaNatural(p) && ctx.gestoDasSoltas.pegar(p, false)) return 'painting-solta'
  if (ctx.gestoDasManchas.pegar(p)) return 'painting-mancha'
  if (ctx.gestoDoRelevo.pegarNaSeta(p)) return 'painting-relevo'
  return ctx.gestoDaCaverna.pegarNaSeta(p) ? 'painting-caverna' : null
}
