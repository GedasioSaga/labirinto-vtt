/**
 * DO MAPA DO MUNDO PARA A MESA: abrir um lugar cria a cena dele na primeira vez (cidade pelo gerador, o resto com o chão do lugar) e
 * depois só volta a ela. A cidade é sempre a mesma pela semente do mundo; "Guardar esta" troca essa semente.
 */
import type { HostBridge } from '../net/hostBridge'
import { type ReceitaDaCidade, lerReceita } from '../regras/cidade/receita'
import { GROSSA, celula } from '../regras/mundo/base'
import { BIOMAS } from '../regras/mundo/clima'
import { TEM_PLANTA, plantaDoLugar } from '../regras/mundo/plantas'
import { erguer } from '../mundo/erguidos'
import { useAdventureStore } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import { NOME_DA_VOLTA } from '../stores/aventura/fatiaDoMundo'
import { erguerACidade, outraSemente } from '../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../stores/cidade/obra'
import { useFollowStore } from '../stores/followStore'
import { useMapStore } from '../stores/mapStore'
import { useTelaDoMundo } from '../stores/mundo/telaDoMundo'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { IdDoBioma, MundoDaCena } from '../types/mapa/mundo'
import { reunirNoPonto } from './reunirNoPonto'

/** O chão de cada clima, com as texturas do programa. */
const CHAO_DO_BIOMA: Record<IdDoBioma, string> = {
  mar: 'areia', gelo: 'neve', tundra: 'grama-seca', taiga: 'chao-de-floresta', mata: 'chao-de-floresta', pradaria: 'grama', savana: 'grama-amarela', deserto: 'areia', selva: 'chao-de-floresta', pantano: 'pantano', magica: 'chao-de-floresta', cinzas: 'terra-rachada',
}
const avisar = (texto: string, erro = false): void => { useToastStore.getState().push(erro ? 'error' : 'info', texto) }

function cobrirDeChao(bioma: IdDoBioma): void {
  const { map, addFloorPiece } = useMapStore.getState(), L = map.width * map.grid, A = map.height * map.grid
  addFloorPiece({ id: crypto.randomUUID(), op: 'add', modifiers: {}, material: CHAO_DO_BIOMA[bioma], shape: { kind: 'poly', points: [{ x: 0, y: 0 }, { x: L, y: 0 }, { x: L, y: A }, { x: 0, y: A }] } })
}
/** `trocar`: a cidade que já está aqui sai. A semente vai só nesta obra: o cartão da cidade segue sorteando a próxima. */
function erguerCom({ semente, escolhas, botao }: ReceitaDaCidade, trocar: boolean): void {
  const { usarAsDe, usarSemente } = useObraDaCidade.getState()
  usarAsDe({ semente, escolhas })
  usarSemente(null)
  erguerACidade(botao, trocar, semente)
}
/** A cidade deste lugar, pela receita que o mundo dá. `trocar`: no lugar da que ficou pela metade. */
export function fundarCidade(receita: string, trocar = false): void {
  const lida = lerReceita(receita)
  if ('erro' in lida) avisar(`Não deu para erguer a cidade: ${lida.erro}`, true)
  else erguerCom(lida, trocar)
}

/** As cenas que ele deixou com a cidade ainda nascendo: a troca de cena larga a obra, e ela recomeça quando ele volta pelo mundo. */
const pelaMetade = new Set<string>()

/** Abre a cena do lugar, criando na primeira vez. `false` = não abriu. */
export function abrirLugarDoMundo(id: string, caminhoDoMapa: string | null): boolean {
  const { mundo } = useTelaDoMundo.getState(), cena = useMapStore.getState().map.mundo, l = mundo?.lugares.find((q) => q.id === id)
  if (!mundo || !cena || !l) return false
  const planta = TEM_PLANTA.includes(l.tipo) ? plantaDoLugar(mundo, l, cena.sementesDasCidades?.[id]) : null, bioma = BIOMAS[mundo.bioma[celula(GROSSA, l.x, l.y)]]?.id ?? 'pradaria'
  useFollowStore.getState().stop()
  const aberta = useAdventureStore.getState().abrirLugar({ id, nome: l.nome, x: l.x, y: l.y }, caminhoDoMapa)
  if (!aberta) { avisar('A cena deste lugar não abriu.', true); return false }
  const ficouPelaMetade = pelaMetade.delete(aberta.sceneId) && useMapStore.getState().map.cidade?.pronta === undefined
  if (planta && (aberta.nasceu || ficouPelaMetade)) fundarCidade(planta.receita, !aberta.nasceu)
  else if (aberta.nasceu) cobrirDeChao(bioma)
  return true
}

/** O mundo de onde esta cena veio. `lugarId`: o lugar dela nele; `null` = o mundo foi trocado, e só a volta continua. */
export interface OrigemNoMundo { mundoId: string; nomeDoMundo: string; lugarId: string | null; chegada: { x: number; y: number } }
export function origemNoMundo(map: Pick<MapData, 'pins'>, { cache, adventure, activeSceneId }: Pick<AdventureState, 'cache' | 'adventure' | 'activeSceneId'>): OrigemNoMundo | null {
  const mundoEm = (id: string | undefined): MundoDaCena | undefined => { const vaga = id === undefined ? undefined : cache[id]; return vaga?.status === 'ok' ? vaga.map.mundo : undefined }
  // O pino da ida saiu com o mundo de antes e levou a ligação: quem diz de onde a cena veio é a pasta em que ela nasceu.
  const pasta = adventure?.scenes.find((c) => c.id === activeSceneId)?.parentId
  for (const p of map.pins) {
    const mundoId = p.destino?.sceneId ?? (p.kind === 'viagem' && p.description === NOME_DA_VOLTA ? pasta : undefined), mundo = mundoEm(mundoId)
    if (mundoId === undefined || !mundo) continue
    const dono = Object.entries(mundo.pinos ?? {}).find(([, pino]) => pino === p.destino?.pinId)
    return { mundoId, nomeDoMundo: adventure?.scenes.find((c) => c.id === mundoId)?.name ?? 'mundo', lugarId: dono?.[0] ?? null, chegada: { x: p.x, y: p.y } }
  }
  return null
}

/** Outra cidade no mesmo lugar, com as mesmas escolhas. A do mundo só troca com `guardarACidade`. */
export function sortearOutraCidade(): void {
  const pronta = useMapStore.getState().map.cidade?.pronta
  if (pronta) erguerCom({ semente: outraSemente(), escolhas: pronta.escolhas, botao: pronta.botao }, true)
}
export function guardarACidade({ mundoId, lugarId }: OrigemNoMundo): void {
  const pronta = useMapStore.getState().map.cidade?.pronta
  if (!pronta || lugarId === null) return
  useAdventureStore.getState().guardarCidadeDoLugar(mundoId, lugarId, pronta.semente)
  avisar('Esta é a cidade deste lugar no mundo.')
}
/** A receita da cidade deste lugar; `null` = aqui não vai cidade (a mina, a torre), ou o lugar saiu do mundo. */
export async function receitaDoLugar(cena: MundoDaCena, lugarId: string): Promise<string | null> {
  const mundo = await erguer(cena), l = mundo.lugares.find((q) => q.id === lugarId)
  return l && TEM_PLANTA.includes(l.tipo) ? plantaDoLugar(mundo, l, cena.sementesDasCidades?.[lugarId]).receita : null
}
export function irAoMundo(mundoId: string): void {
  const { activeSceneId } = useAdventureStore.getState()
  if (activeSceneId !== null && useObraDaCidade.getState().obra !== null) pelaMetade.add(activeSceneId)
  useFollowStore.getState().stop()
  useAdventureStore.getState().switchScene(mundoId)
}
export const voltarAoMundo = ({ mundoId }: OrigemNoMundo): void => irAoMundo(mundoId)
export const trazerTodos = (bridge: HostBridge, ponto: { x: number; y: number }): void => reunirNoPonto(bridge, ponto, bridge.players().map((p) => p.playerId))
