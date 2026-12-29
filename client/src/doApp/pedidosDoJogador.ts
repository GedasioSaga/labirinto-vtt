import * as mapFactory from '../lib/mapFactory'
import type { AppliedMove } from '../net/hostSession'
import { salvarFichasJuntas } from '../net/playerChanges'
import { listaDeNomes } from '../net/ponte/textosDaPonte'
import { devolverPecasNoHost, mapaComMochilasDosBonecos } from '../net/puzzleNoHost'
import type { PecaPosta } from '../puzzles/tipos'
import { personagensAtivos, useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'

/**
 * "Destrancar e abrir" do MESTRE ao pedido da porta trancada: tira o cadeado e
 * abre, na cena da porta (de fundo quando o jogador está lá). É decisão do
 * mestre, então vira passo do Ctrl+Z dele — ao contrário dos retornos do
 * jogador, que vêm de `hostPlayerChanges` e ficam fora do desfazer.
 */
export function unlockAndOpenDoorFromRequest(wallId: string, sceneId?: string): void {
  if (sceneId !== undefined) {
    useAdventureStore.getState().updateBackgroundScene(sceneId, (m) => {
      const wall = m.walls.find((w) => w.id === wallId)
      return wall?.door ? mapFactory.setWallDoor(m, wallId, { ...wall.door, open: true, locked: false }) : m
    })
    return
  }
  const store = useMapStore.getState()
  const wall = store.map.walls.find((w) => w.id === wallId)
  if (wall?.door) store.setWallDoor(wallId, { ...wall.door, open: true, locked: false })
}

/**
 * "Deixar" do MESTRE ao pedido de esconder-se: liga "Oculto para jogadores"
 * na ficha, na cena dela (de fundo quando o jogador está lá). Decisão do
 * mestre, passo do Ctrl+Z dele — o mesmo toggle que o painel da ficha liga.
 */
export function hideTokenFromRequest(tokenId: string, sceneId?: string): void {
  if (sceneId !== undefined) {
    useAdventureStore.getState().updateBackgroundScene(sceneId, (m) => mapFactory.setItemSecret(m, 'token', tokenId, true))
    return
  }
  useMapStore.getState().setItemSecret('token', tokenId, true)
}

/** O aviso das peças que não voltaram fica o tempo do aviso do puzzle (`hostBridge`): tem nomes para ler. */
const DEVOLUCAO_DO_PUZZLE_TOAST_MS = 8_000

/**
 * PUZZLES (P7 ligada à P6): as peças postas de um puzzle DESTA cena voltam a quem
 * as pôs, antes de o progresso recomeçar: as fichas de personagem numa gravação
 * só, o boneco sem ficha pelo mapa, fora do Ctrl+Z do mestre (como o progresso).
 * A peça de quem não está mais na cena se perde, como no jogo, e o mestre é
 * avisado; recusar travaria o puzzle para sempre.
 *
 * As fichas vão primeiro. Com uma recusada pelo Lobby, lança, e nada mudou em
 * lugar nenhum: quem chama não recomeça o puzzle e mostra a frase ao mestre.
 */
export async function devolverPecasAQuemPos(_desafioId: string, pecas: readonly PecaPosta[]): Promise<void> {
  const devolvidas = devolverPecasNoHost({
    map: useMapStore.getState().map,
    personagens: personagensAtivos(useAdventureStore.getState()),
    pecas,
    novoId: () => crypto.randomUUID(),
  })
  if (!salvarFichasJuntas(devolvidas.personagens)) {
    const nomes = devolvidas.personagens.map(({ nome }) => nome)
    throw new Error(`O Lobby não aceitou guardar as peças ${nomes.length === 1 ? 'na ficha' : 'nas fichas'} de ${listaDeNomes(nomes)}. Nada mudou: o puzzle segue como estava.`)
  }
  if (devolvidas.mochilasDosBonecos.length > 0) useMapStore.getState().applyPlayerChange((map) => mapaComMochilasDosBonecos(map, devolvidas.mochilasDosBonecos))
  if (devolvidas.avisos.length > 0) useToastStore.getState().push('error', devolvidas.avisos.join(' '), DEVOLUCAO_DO_PUZZLE_TOAST_MS)
}

/**
 * CARAVANA: quem acompanha a caravana anda SEM desfazer. O passo é o do
 * arrasto do mestre; com histórico, o Ctrl+Z desfaria um seguidor por vez e o
 * seguidor refeito apagaria o refazer. Fora da ligação da ponte do host: lá só
 * entram os retornos do JOGADOR (`hostPlayerChanges`, `net/playerChanges.test.ts`).
 */
export function applyCaravanMoves(moves: readonly AppliedMove[]): void {
  const open = moves.filter((move) => move.sceneId === undefined)
  if (open.length > 0) useMapStore.getState().setTokenPositionsLive(open.map(({ tokenId, x, y }) => ({ id: tokenId, x, y })))
  for (const { tokenId, x, y, sceneId } of moves) {
    if (sceneId === undefined) continue
    useAdventureStore.getState().updateBackgroundScene(sceneId, (m) => mapFactory.setTokenPosition(m, tokenId, x, y))
  }
}
