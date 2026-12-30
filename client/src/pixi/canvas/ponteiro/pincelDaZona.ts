import type { MapData, RegionPoint } from '../../../types/map'
import { mapaDoPiso, pisoDe } from '../../../lib/pisos'
import { areaDaSala } from '../../../lib/vida/gente/area'
import { roomsAt } from '../../../lib/roomNesting'
import { type Casa, casasDoPincel } from '../../../regras/gas'
import { zonaDaArea, zonasDaCampanha } from '../../../regras/populacao/efetivo'
import { casasQueValem, type MotivoDaRecusa } from '../../../regras/populacao/rua/casasDaRua'
import { casasNaGrade, chaveDaCasa, ehRua } from '../../../regras/populacao/rua/mancha'
import { comecarTraco, continuarTraco, type ModoDoPincelDaRua, type TracoDaRua } from '../../../regras/populacao/rua/traco'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useFerramentaDaZona } from '../../../stores/ferramentaDaZona'
import { useMapStore } from '../../../stores/mapStore'
import { useToastStore } from '../../../stores/toastStore'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O PINCEL DE ZONA no mapa do mestre (Cidade viva, B4 e B5). Onde o traço começa decide o que ele pinta:
 *  - numa Sala, cada sala que o ponteiro toca entra na pincelada (a mais de dentro no ponto, no piso em edição), e ela passa a
 *    seguir a zona. Durante o arrasto, verde na sala com gente e verde mais claro na sala sem gente, que ganha a área da zona
 *    ao soltar (parte 6, fatia c, 20/12/2026; até ali ela era recusada em vermelho, e o dono pintou salas vazias sem ver
 *    gente nenhuma);
 *  - numa Sala, com "Só onde eu pintar" (30/12/2026), as casas dela em que o pincel passa: a pincelada fica na Sala em que
 *    começou (`lib/vida/gente/pedaco.ts`);
 *  - fora de toda Sala, casas do mapa: a RUA PINTADA (`regras/populacao/rua/`), que não entra em casa nem na água.
 * No Apagar (o modo do painel, ou Alt no aperto), o rascunho é vermelho: as casas saem da rua, ou as salas ficam sem gente.
 *
 * O soltar aplica tudo num passo só do Ctrl+Z (`stores/mapa/fatiaDaGente.ts`); durante o arrasto só o rascunho muda. Com a
 * ferramenta na mão e sem gesto, o rascunho mostra as salas e as ruas da zona escolhida, e as outras ruas bem claras.
 */

const RASCUNHO = { corDaZona: 0x3f8f6a, alfaDaZona: 0.32, alfaDaNova: 0.16, alfaDaOutraRua: 0.12, corDeApagar: 0x8a2f2f, alfaDeApagar: 0.35, contorno: 2 } as const

/** Por que o traço não pintou nenhuma casa. A ordem é a do que explica melhor. */
const AVISO_DA_RECUSA: readonly (readonly [MotivoDaRecusa, string])[] = [
  ['agua', 'A gente não anda na água. Pinte a margem, ou uma ponte por cima dela.'],
  ['fechada', 'As paredes cortam este pedaço. Pinte onde a casa do mapa está inteira livre.'],
  ['sala', 'Aqui é uma Sala. Comece o traço dentro dela, e ela segue a zona.'],
  ['fora', 'Isto fica fora do mapa.'],
]

export type PinceladaDaZona =
  | { readonly alvo: 'salas'; readonly modo: ModoDoPincelDaRua; readonly salaIds: string[] }
  | { readonly alvo: 'pedaco'; readonly modo: ModoDoPincelDaRua; readonly salaId: string; readonly casas: Map<string, Casa>; ultimo: RegionPoint }
  | { readonly alvo: 'rua'; readonly modo: ModoDoPincelDaRua; readonly traco: TracoDaRua }

type ContextoDoPincel = Pick<ContextoDoPonteiro, 'gesto' | 'draftGraphics'>

function mapaEmEdicao(): MapData {
  const { map, pisoAtivo } = useMapStore.getState()
  return mapaDoPiso(map, pisoAtivo)
}

/** A sala mais de dentro no ponto (no piso em edição); `null` = fora de toda sala. */
function salaNoPonto(map: MapData, ponto: RegionPoint): string | null {
  return roomsAt(map.regions, ponto)[0]?.id ?? null
}

function pintarSalas(ctx: ContextoDoPincel, map: MapData, salaIds: readonly string[], modo: ModoDoPincelDaRua): void {
  const g = ctx.draftGraphics
  const color = modo === 'apagar' ? RASCUNHO.corDeApagar : RASCUNHO.corDaZona
  for (const id of salaIds) {
    const sala = map.regions.find((r) => r.id === id)
    if (sala === undefined || sala.points.length < 3) continue
    const comGente = areaDaSala(map, id) !== null
    g.poly(sala.points.flatMap((p) => [p.x, p.y]))
    g.fill({ color, alpha: modo === 'apagar' ? RASCUNHO.alfaDeApagar : comGente ? RASCUNHO.alfaDaZona : RASCUNHO.alfaDaNova })
    g.stroke({ color, width: RASCUNHO.contorno })
  }
}

/** Pinta as casas em faixas, uma por trecho seguido de cada linha: a rua inteira é um desenho só, sem costura entre as casas. */
function pintarCasas(ctx: ContextoDoPincel, casas: readonly Casa[], grid: number, color: number, alpha: number): void {
  if (casas.length === 0) return
  const g = ctx.draftGraphics
  const emOrdem = [...casas].sort((a, b) => a[1] - b[1] || a[0] - b[0])
  let inicio = 0
  for (let k = 1; k <= emOrdem.length; k += 1) {
    const [antes, agora] = [emOrdem[k - 1], emOrdem[k]]
    if (antes !== undefined && agora !== undefined && agora[1] === antes[1] && agora[0] === antes[0] + 1) continue
    const [coluna, linha] = emOrdem[inicio] ?? [0, 0]
    g.rect(coluna * grid, linha * grid, (k - inicio) * grid, grid)
    inicio = k
  }
  g.fill({ color, alpha })
}

/** Sem gesto: as salas e as ruas da zona escolhida, e a rua das outras zonas bem clara. */
function rascunharAsZonas(ctx: ContextoDoPincel, map: MapData): void {
  const { zonaId } = useFerramentaDaZona.getState()
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  const daEscolhida = (map.gente ?? []).filter((a) => zonaId !== null && a.zona === zonaId && zonaDaArea(a, zonas) !== null)
  pintarSalas(ctx, map, daEscolhida.filter((a) => a.pedaco === undefined).map((a) => a.sala), 'pintar')
  for (const area of map.gente ?? []) {
    if (area.pedaco === undefined || !map.regions.some((r) => r.id === area.sala)) continue
    pintarCasas(ctx, casasNaGrade(area.pedaco, map.grid), map.grid, RASCUNHO.corDaZona, daEscolhida.includes(area) ? RASCUNHO.alfaDaZona : RASCUNHO.alfaDaOutraRua)
  }
  // As casas saem da conta guardada do mapa inteiro, a mesma do passo da gente.
  const { map: inteiro, pisoAtivo } = useMapStore.getState()
  for (const area of (map.gente ?? []).filter(ehRua)) {
    if (pisoDe(area.mancha) !== pisoAtivo) continue
    pintarCasas(ctx, casasQueValem(inteiro, area.mancha).casas, map.grid, RASCUNHO.corDaZona, daEscolhida.includes(area) ? RASCUNHO.alfaDaZona : RASCUNHO.alfaDaOutraRua)
  }
}

/** O rascunho de agora: a pincelada em curso, ou o que já segue a zona escolhida. */
export function rascunharZona(ctx: ContextoDoPincel): void {
  ctx.draftGraphics.clear()
  const map = mapaEmEdicao()
  const pincelada = ctx.gesto.pinceladaDaZona
  if (pincelada === null) {
    rascunharAsZonas(ctx, map)
    return
  }
  if (pincelada.alvo === 'salas') {
    pintarSalas(ctx, map, pincelada.salaIds, pincelada.modo)
    return
  }
  const [cor, alfa] = pincelada.modo === 'apagar' ? [RASCUNHO.corDeApagar, RASCUNHO.alfaDeApagar] : [RASCUNHO.corDaZona, RASCUNHO.alfaDaZona]
  pintarCasas(ctx, [...(pincelada.alvo === 'rua' ? pincelada.traco : pincelada).casas.values()], map.grid, cor, alfa)
}

/** O rascunho solto segue a zona escolhida e o mapa: o Ctrl+Z e a troca de zona no painel não deixam a pintura velha na tela. */
export function ligarRascunhoDaZona(ctx: ContextoDoPincel): () => void {
  const redesenhar = (): void => {
    if (useMapStore.getState().activeTool === 'zona' && ctx.gesto.mode === 'idle') rascunharZona(ctx)
  }
  const paradas = [useMapStore.subscribe((s) => s.map.gente, redesenhar), useFerramentaDaZona.subscribe(redesenhar)]
  return () => {
    for (const parar of paradas) parar()
  }
}

/** O carimbo cai a cada tanto do caminho do ponteiro, em casas: traço rápido não deixa buraco. */
const PASSO_DO_PEDACO_CASAS = 0.5

/** As casas da Sala por onde o pincel passou de `ultimo` a `ponto`; as de uma Sala de dentro dela ficam com ela. */
function carimbarNaSala(map: MapData, pincelada: Extract<PinceladaDaZona, { alvo: 'pedaco' }>, ponto: RegionPoint): void {
  const { ultimo, casas, salaId } = pincelada
  const { grid } = map
  const { tamanho } = useFerramentaDaZona.getState()
  const passos = Math.max(1, Math.ceil(Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y) / (grid * PASSO_DO_PEDACO_CASAS)))
  for (let k = 0; k <= passos; k += 1) {
    for (const casa of casasDoPincel({ x: ultimo.x + ((ponto.x - ultimo.x) * k) / passos, y: ultimo.y + ((ponto.y - ultimo.y) * k) / passos }, tamanho, grid)) {
      const chave = chaveDaCasa(casa[0], casa[1])
      if (!casas.has(chave) && salaNoPonto(map, { x: (casa[0] + 0.5) * grid, y: (casa[1] + 0.5) * grid }) === salaId) casas.set(chave, casa)
    }
  }
  pincelada.ultimo = ponto
}

function tocar(ctx: ContextoDoPincel, ponto: RegionPoint): void {
  const pincelada = ctx.gesto.pinceladaDaZona
  if (pincelada === null) return
  if (pincelada.alvo === 'pedaco') {
    const antes = pincelada.casas.size
    carimbarNaSala(mapaEmEdicao(), pincelada, ponto)
    if (pincelada.casas.size !== antes) rascunharZona(ctx)
    return
  }
  if (pincelada.alvo === 'rua') {
    const antes = pincelada.traco.casas.size
    continuarTraco(useMapStore.getState().map, pincelada.traco, ponto, useFerramentaDaZona.getState().tamanho)
    if (pincelada.traco.casas.size !== antes) rascunharZona(ctx)
    return
  }
  const salaId = salaNoPonto(mapaEmEdicao(), ponto)
  if (salaId === null || pincelada.salaIds.includes(salaId)) return
  pincelada.salaIds.push(salaId)
  rascunharZona(ctx)
}

/** `alt` no aperto apaga, seja qual for o modo do painel. */
export function comecarPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint, alt: boolean): void {
  const { map, pisoAtivo } = useMapStore.getState()
  const ferramenta = useFerramentaDaZona.getState()
  const modo = alt ? 'apagar' : ferramenta.modo
  const salaId = salaNoPonto(mapaEmEdicao(), ponto)
  if (salaId === null) ctx.gesto.pinceladaDaZona = { alvo: 'rua', modo, traco: comecarTraco(map, pisoAtivo, ponto, modo, ferramenta.tamanho) }
  else if (ferramenta.naSala === 'toda') ctx.gesto.pinceladaDaZona = { alvo: 'salas', modo, salaIds: [salaId] }
  else {
    const pincelada = { alvo: 'pedaco' as const, modo, salaId, casas: new Map<string, Casa>(), ultimo: ponto }
    carimbarNaSala(mapaEmEdicao(), pincelada, ponto)
    ctx.gesto.pinceladaDaZona = pincelada
  }
  ctx.gesto.mode = 'painting-zona'
  rascunharZona(ctx)
}

export function moverPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint): void {
  tocar(ctx, ponto)
}

/** Esc ou troca de ferramenta no meio do traço: nada entra no mapa. */
export function cancelarPincelDaZona(ctx: Pick<ContextoDoPincel, 'gesto'>): void {
  ctx.gesto.pinceladaDaZona = null
  if (ctx.gesto.mode === 'painting-zona') ctx.gesto.mode = 'idle'
}

const avisar = (texto: string): void => {
  useToastStore.getState().push('info', texto)
}

function aplicarNasSalas(salaIds: readonly string[], zonaId: string): void {
  const novas = useMapStore.getState().pintarZonaNasSalas(salaIds, zonaId)
  if (novas.length > 0) avisar(novas.length === 1 ? 'A sala ganhou a gente da zona. Ctrl+Z desfaz.' : `${novas.length} salas ganharam a gente da zona. Ctrl+Z desfaz.`)
}

function aplicarNaRua(traco: TracoDaRua, zonaId: string): void {
  if (traco.casas.size === 0) {
    const motivo = AVISO_DA_RECUSA.find(([recusa]) => traco.recusas.has(recusa))
    if (motivo !== undefined) avisar(motivo[1])
    return
  }
  // Só as da zona: a pincelada que corta a rua de outra ao meio também põe uma rua a mais no mapa.
  const ruas = (): number => (useMapStore.getState().map.gente ?? []).filter((a) => ehRua(a) && a.zona === zonaId).length
  const antes = ruas()
  useMapStore.getState().pintarRua(zonaId, { casas: [...traco.casas.values()], piso: traco.piso }, traco.lugar !== 0)
  if (ruas() > antes) avisar('A rua ganhou a gente da zona. Ctrl+Z desfaz.')
}

/** Aplica a pincelada (um passo do Ctrl+Z) e avisa o que foi recusado. `ponto` `null` = soltou fora do palco. */
export function soltarPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint | null): void {
  if (ponto !== null) tocar(ctx, ponto)
  const pincelada = ctx.gesto.pinceladaDaZona
  cancelarPincelDaZona(ctx)
  const { zonaId } = useFerramentaDaZona.getState()
  if (pincelada !== null && pincelada.alvo === 'pedaco') {
    const casas = [...pincelada.casas.values()]
    if (pincelada.modo === 'apagar') useMapStore.getState().apagarPedaco(pincelada.salaId, casas)
    else if (zonaId === null) avisar('Escolha uma zona no painel antes de pintar.')
    else useMapStore.getState().pintarPedaco(pincelada.salaId, zonaId, casas)
  } else if (pincelada !== null && pincelada.modo === 'apagar') {
    const casas = pincelada.alvo === 'rua' ? [...pincelada.traco.casas.values()] : []
    useMapStore.getState().apagarDaZona({ casas, piso: useMapStore.getState().pisoAtivo }, pincelada.alvo === 'salas' ? pincelada.salaIds : [])
  } else if (pincelada !== null && zonaId === null) {
    avisar('Escolha uma zona no painel antes de pintar.')
  } else if (pincelada !== null && zonaId !== null) {
    if (pincelada.alvo === 'salas') aplicarNasSalas(pincelada.salaIds, zonaId)
    else aplicarNaRua(pincelada.traco, zonaId)
  }
  rascunharZona(ctx)
}
