import { nomeDaFonte } from '../../lib/fonteNoPreludio'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { itemNaMesa, mapaComNomesEmDia, type NomesDoPreludio, type RumoDoNome } from '../../regras/nomeDoVerbete'
import { rumoDoItemParaEla, soONome, type PreludioDaMesa } from '../../regras/reveladoNoPino'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { comoLeitura } from '../../stores/comoLeitura'
import { useMapStore } from '../../stores/mapStore'
import { usePreludio } from '../estado/preludio'

/**
 * OS NOMES SEGUEM O PRELÚDIO na janela do mapa (24/12/2026): revelou o verbete a
 * todos, o item e o token dele ganham o nome sozinhos, no chão, na mochila e nas
 * outras cenas; ocultou, voltam a não ter. Trocou o título, o nome troca, também
 * enquanto está oculto. Entra como mudança de fora
 * (`applyPlayerChange`): não vira passo do Ctrl+Z.
 *
 * Verbete apagado (de vez ou na Lixeira): fica como estava. O que era oculto
 * continua sem nome, e arrumar o Prelúdio não apaga o nome de item já conhecido.
 */
export function rumoDoNome(mesa: PreludioDaMesa | null, verbeteId: string): RumoDoNome {
  const verbete = usePreludio.getState().verbetes.get(verbeteId)
  if (mesa === null || verbete === undefined || estaNaLixeira(verbete)) return 'fica'
  return mesa.quemLe(soONome(verbeteId)) === 'todos' ? rumoDoItemParaEla(mesa.leitorDe(null), verbeteId) : 'esconde'
}

/** O título de agora; `null` = apagado, na Lixeira ou não lido: o nome posto fica como está. */
function tituloDeAgora(verbeteId: string): string | null {
  const verbete = usePreludio.getState().verbetes.get(verbeteId)
  return verbete === undefined || estaNaLixeira(verbete) ? null : nomeDaFonte(verbete.titulo)
}

/** Vai no próximo Salvar sem pedir por ele (`comoLeitura`): abrir o mapa de um verbete já renomeado refaz a conta. */
export function porNomesEmDia(mesa: PreludioDaMesa | null): void {
  if (mesa !== null) comoLeitura(() => trocarOsNomes(mesa))
}

function trocarOsNomes(mesa: PreludioDaMesa): void {
  const nomes: NomesDoPreludio = { rumoDe: (verbeteId) => rumoDoNome(mesa, verbeteId), tituloDe: tituloDeAgora }
  const emDia = (map: Parameters<typeof mapaComNomesEmDia>[0]) => mapaComNomesEmDia(map, nomes)
  // As fichas primeiro: a mochila é delas, e o boneco no mapa só mostra (`lib/mochila/espelho.ts`).
  const aventura = useAdventureStore.getState()
  const mudam = personagensAtivos(aventura).filter((ficha) => ficha.mochila?.some((vaga) => itemNaMesa(vaga, nomes) !== vaga) === true)
  if (mudam.length > 0) {
    aventura.ajustarPersonagens(
      mudam.map((ficha) => ficha.id),
      (ficha) => ({ ...ficha, mochila: ficha.mochila?.map((vaga) => itemNaMesa(vaga, nomes)) }),
    )
  }
  const mapa = useMapStore.getState()
  if (emDia(mapa.map) !== mapa.map) mapa.applyPlayerChange(emDia)
  const { cache, activeSceneId, applyPlayerChangeToBackgroundScene } = useAdventureStore.getState()
  for (const [sceneId, slot] of Object.entries(cache)) {
    if (sceneId !== activeSceneId && slot.status === 'ok' && emDia(slot.map) !== slot.map) applyPlayerChangeToBackgroundScene(sceneId, emDia)
  }
}
