/**
 * DO MAPA DO MUNDO PARA A MESA: abrir um lugar cria a cena dele na primeira vez (cidade pelo gerador, o resto com o chão do lugar) e
 * depois só volta a ela. A cidade é sempre a mesma pela semente do mundo; "Guardar esta" troca essa semente.
 */
import { INTENSIDADE_DA_QUANTIDADE } from '../lib/ambiente'
import type { HostBridge } from '../net/hostBridge'
import { lerReceita } from '../regras/cidade/receita'
import { GROSSA, celula } from '../regras/mundo/base'
import { BIOMAS } from '../regras/mundo/clima'
import { TEM_PLANTA, plantaDoLugar } from '../regras/mundo/plantas'
import { useAdventureStore } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import { erguerACidade, outraSemente } from '../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../stores/cidade/obra'
import { useFollowStore } from '../stores/followStore'
import { useMapStore } from '../stores/mapStore'
import { useTelaDoMundo } from '../stores/mundo/telaDoMundo'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { IdDoBioma } from '../types/mapa/mundo'
import { reunirNoPonto } from './reunirNoPonto'

/** O chão de cada clima, com as texturas do programa. */
const CHAO_DO_BIOMA: Record<IdDoBioma, string> = {
  mar: 'areia', gelo: 'neve', tundra: 'grama-seca', taiga: 'chao-de-floresta', mata: 'chao-de-floresta', pradaria: 'grama', savana: 'grama-amarela', deserto: 'areia', selva: 'chao-de-floresta', pantano: 'pantano', magica: 'chao-de-floresta', cinzas: 'terra-rachada',
}
const avisar = (texto: string, erro = false): void => useToastStore.getState().push(erro ? 'error' : 'info', texto)

function cobrirDeChao(bioma: IdDoBioma): void {
  const { map, addFloorPiece } = useMapStore.getState(), L = map.width * map.grid, A = map.height * map.grid
  addFloorPiece({ id: crypto.randomUUID(), op: 'add', modifiers: {}, material: CHAO_DO_BIOMA[bioma], shape: { kind: 'poly', points: [{ x: 0, y: 0 }, { x: L, y: 0 }, { x: L, y: A }, { x: 0, y: A }] } })
}
function fundarCidade(receita: string): void {
  let lida = lerReceita(receita)
  if ('erro' in lida && receita.includes(' terreno=')) {
    // O gerador ainda não faz este terreno: a cidade nasce no de sempre, e quem conta o frio é a neve caindo.
    lida = lerReceita(receita.replace(/ terreno=\S+/, ''))
    if (receita.includes('terreno=neve')) useMapStore.getState().setAmbiente({ neve: { ligada: true, intensidade: INTENSIDADE_DA_QUANTIDADE.media } })
  }
  if ('erro' in lida) { avisar(`Não deu para erguer a cidade: ${lida.erro}`, true); return }
  useObraDaCidade.getState().usarAsDe(lida)
  erguerACidade(lida.botao)
}

/** Abre a cena do lugar, criando na primeira vez. `false` = não abriu. */
export function abrirLugarDoMundo(id: string, caminhoDoMapa: string | null): boolean {
  const { mundo } = useTelaDoMundo.getState(), cena = useMapStore.getState().map.mundo, l = mundo?.lugares.find((q) => q.id === id)
  if (!mundo || !cena || !l) return false
  const planta = TEM_PLANTA.includes(l.tipo) ? plantaDoLugar(mundo, l, cena.sementesDasCidades?.[id]) : null, bioma = BIOMAS[mundo.bioma[celula(GROSSA, l.x, l.y)]]?.id ?? 'pradaria'
  useFollowStore.getState().stop()
  const aberta = useAdventureStore.getState().abrirLugar({ id, nome: l.nome, x: l.x, y: l.y }, caminhoDoMapa)
  if (!aberta) { avisar('A cena deste lugar não abriu.', true); return false }
  if (aberta.nasceu) { if (planta) fundarCidade(planta.receita); else cobrirDeChao(bioma) }
  return true
}

/** O mundo de onde este lugar veio, pelo pino de volta. */
export interface OrigemNoMundo { mundoId: string; nomeDoMundo: string; lugarId: string; chegada: { x: number; y: number } }
export function origemNoMundo(map: Pick<MapData, 'pins'>, { cache, adventure }: Pick<AdventureState, 'cache' | 'adventure'>): OrigemNoMundo | null {
  for (const p of map.pins) {
    if (!p.destino) continue
    const { sceneId: mundoId, pinId: ida } = p.destino, vaga = cache[mundoId]
    if (vaga?.status !== 'ok' || !vaga.map.mundo) continue
    const dono = Object.entries(vaga.map.mundo.pinos ?? {}).find(([, pino]) => pino === ida)
    if (dono) return { mundoId, nomeDoMundo: adventure?.scenes.find((c) => c.id === mundoId)?.name ?? 'mundo', lugarId: dono[0], chegada: { x: p.x, y: p.y } }
  }
  return null
}

/** Outra cidade no mesmo lugar, com as mesmas escolhas. A do mundo só troca com `guardarACidade`. */
export function sortearOutraCidade(): void {
  const { cidade } = useMapStore.getState().map
  if (!cidade) return
  useObraDaCidade.getState().usarAsDe({ semente: outraSemente(), escolhas: cidade.escolhas })
  erguerACidade(cidade.botao, true)
}
export function guardarACidade({ mundoId, lugarId }: OrigemNoMundo): void {
  const { cidade } = useMapStore.getState().map
  if (!cidade) return
  useAdventureStore.getState().updateBackgroundScene(mundoId, (m) => (m.mundo ? { ...m, mundo: { ...m.mundo, sementesDasCidades: { ...m.mundo.sementesDasCidades, [lugarId]: cidade.semente } } } : m))
  avisar('Esta é a cidade deste lugar no mundo.')
}
export function voltarAoMundo({ mundoId }: OrigemNoMundo): void {
  useFollowStore.getState().stop()
  useAdventureStore.getState().switchScene(mundoId)
}
export const trazerTodos = (bridge: HostBridge, ponto: { x: number; y: number }): void => reunirNoPonto(bridge, ponto, bridge.players().map((p) => p.playerId))
