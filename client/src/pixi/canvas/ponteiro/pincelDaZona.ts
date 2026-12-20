import type { MapData, RegionPoint } from '../../../types/map'
import { areaDaSala } from '../../../lib/vida/gente/area'
import { roomsAt } from '../../../lib/roomNesting'
import { zonaDaArea, zonasDaCampanha } from '../../../regras/populacao/efetivo'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useFerramentaDaZona } from '../../../stores/ferramentaDaZona'
import { useMapStore } from '../../../stores/mapStore'
import { useToastStore } from '../../../stores/toastStore'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O PINCEL DE ZONA no mapa do mestre (Cidade viva, B4): o aperto começa a pincelada, cada sala que o ponteiro toca entra
 * nela (a mais de dentro no ponto, no piso em edição) e o soltar aplica tudo num passo só do Ctrl+Z
 * (`pintarZonaNasSalas`, `stores/mapa/fatiaDaGente.ts`). Durante o arrasto só o rascunho muda: verde na sala com gente
 * e verde mais claro na sala sem gente, que ganha a área da zona ao soltar (parte 6, fatia c, 20/12/2026; até ali ela
 * era recusada em vermelho, e o dono pintou salas vazias sem ver gente nenhuma). Ao soltar, o rascunho mostra as salas
 * desta cena que seguem a zona escolhida, até o próximo gesto ou a troca de ferramenta.
 */

const RASCUNHO = { corDaZona: 0x3f8f6a, alfaDaZona: 0.32, alfaDaNova: 0.16, contorno: 2 } as const

type ContextoDoPincel = Pick<ContextoDoPonteiro, 'gesto' | 'draftGraphics' | 'doPisoEmEdicao'>

/** A sala mais de dentro no ponto (no piso em edição); `null` = fora de toda sala. */
function salaNoPonto(map: MapData, ponto: RegionPoint): string | null {
  return roomsAt(map.regions, ponto)[0]?.id ?? null
}

function pintarSalas(ctx: ContextoDoPincel, map: MapData, salaIds: readonly string[]): void {
  const g = ctx.draftGraphics
  for (const id of salaIds) {
    const sala = map.regions.find((r) => r.id === id)
    if (sala === undefined || sala.points.length < 3) continue
    const comGente = areaDaSala(map, id) !== null
    g.poly(sala.points.flatMap((p) => [p.x, p.y]))
    g.fill({ color: RASCUNHO.corDaZona, alpha: comGente ? RASCUNHO.alfaDaZona : RASCUNHO.alfaDaNova })
    g.stroke({ color: RASCUNHO.corDaZona, width: RASCUNHO.contorno })
  }
}

/** As salas da cena (piso em edição) cuja área segue a zona escolhida. */
function salasDaZonaEscolhida(map: MapData): string[] {
  const zonaId = useFerramentaDaZona.getState().zonaId
  if (zonaId === null) return []
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  return (map.gente ?? []).filter((a) => a.zona === zonaId && zonaDaArea(a, zonas) !== null).map((a) => a.sala)
}

/** O rascunho de agora: a pincelada em curso, ou as salas que já seguem a zona escolhida. */
export function rascunharZona(ctx: ContextoDoPincel): void {
  ctx.draftGraphics.clear()
  const map = ctx.doPisoEmEdicao(useMapStore.getState().map)
  pintarSalas(ctx, map, ctx.gesto.pinceladaDaZona ?? salasDaZonaEscolhida(map))
}

function tocar(ctx: ContextoDoPincel, ponto: RegionPoint): void {
  const tocadas = ctx.gesto.pinceladaDaZona
  if (tocadas === null) return
  const salaId = salaNoPonto(ctx.doPisoEmEdicao(useMapStore.getState().map), ponto)
  if (salaId === null || tocadas.includes(salaId)) return
  tocadas.push(salaId)
  rascunharZona(ctx)
}

export function comecarPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint): void {
  ctx.gesto.pinceladaDaZona = []
  ctx.gesto.mode = 'painting-zona'
  tocar(ctx, ponto)
  rascunharZona(ctx)
}

export function moverPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint): void {
  tocar(ctx, ponto)
}

/** Aplica a pincelada (um passo do Ctrl+Z) e avisa o que foi recusado. `ponto` `null` = soltou fora do palco. */
export function soltarPincelDaZona(ctx: ContextoDoPincel, ponto: RegionPoint | null): void {
  if (ponto !== null) tocar(ctx, ponto)
  const tocadas = ctx.gesto.pinceladaDaZona ?? []
  ctx.gesto.pinceladaDaZona = null
  ctx.gesto.mode = 'idle'
  const zonaId = useFerramentaDaZona.getState().zonaId
  if (tocadas.length > 0 && zonaId === null) {
    useToastStore.getState().push('info', 'Escolha uma zona no painel antes de pintar.')
  } else if (tocadas.length > 0 && zonaId !== null) {
    const novas = useMapStore.getState().pintarZonaNasSalas(tocadas, zonaId)
    if (novas.length > 0) useToastStore.getState().push('info', novas.length === 1 ? 'A sala ganhou a gente da zona. Ctrl+Z desfaz.' : `${novas.length} salas ganharam a gente da zona. Ctrl+Z desfaz.`)
  }
  rascunharZona(ctx)
}
