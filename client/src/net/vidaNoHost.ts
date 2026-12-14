import { genteParaJogador, type NumerosDaGente, type PlayerMapView, SEM_NUMEROS } from '../lib/fogFilter'
import type { Figurante } from '../lib/vida/tipos'
import type { MapData } from '../types/map'
import type { VidaNoFio } from './protocoloDaVida'
import type { HostScene } from './sessao/mundoDaSessao'
import type { LeituraDoPatch } from './viewPatch'

/**
 * VIDA NO HOST (R0.2a): o lado do mestre da gente de fundo. Um caminho só monta a `vida` de cada tela: o
 * `snapshotFor` chama `vidaDoJogador`, e a entrada na sala, o `view.switch`, o `broadcast` e o patch saem dele.
 * O número de cada figurante à vista é por jogadora (`numerosDaGente`, morre com a tela da conexão).
 */
export interface ContextoDaVidaNoHost {
  byClient: ReadonlyMap<string, string>
  patchClients: ReadonlyMap<string, LeituraDoPatch>
  numerosDaGente: Map<string, NumerosDaGente>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  floorMapOf: (playerId: string, map: MapData) => MapData
  /** De 0 (incluso) a 1 (excluso). */
  sorte: () => number
}

export function criarVidaNoHost(ctx: ContextoDaVidaNoHost) {
  const { byClient, patchClients, numerosDaGente, secretReveals, floorMapOf, sorte } = ctx

  /**
   * TODAS as conexões deste jogador avisaram que leem a `vida` (`view.patches` com `vida: true`). A tela sai uma por
   * jogador: com uma aba antiga aberta junto, nenhuma recebe a gente, para a antiga nunca receber envio por causa dela.
   */
  const entendeVida = (playerId: string): boolean => {
    let alguma = false
    for (const [clientId, dono] of byClient) {
      if (dono !== playerId) continue
      if (patchClients.get(clientId)?.vida !== true) return false
      alguma = true
    }
    return alguma
  }

  /**
   * A gente que o recorte deste jogador acompanha (`ViewInputs.gente`): a da cena dele, e só se ele lê a vida.
   * A página antiga recebe `undefined` sempre: o passo da gente não refaz o recorte dela nem lhe manda nada.
   */
  const genteQueSegue = (playerId: string, scene: HostScene): readonly Figurante[] | undefined =>
    scene.gente !== undefined && scene.gente.length > 0 && entendeVida(playerId) ? scene.gente : undefined

  /** A `vida` da tela deste jogador na cena `scene`, já recortada por `view`; `undefined` = o campo nem sai. */
  const vidaDoJogador = (playerId: string, scene: HostScene, view: PlayerMapView): VidaNoFio | undefined => {
    if (!entendeVida(playerId)) {
      numerosDaGente.delete(playerId)
      return undefined
    }
    const { lista, numeros } = genteParaJogador({
      gente: scene.gente ?? [],
      mapa: floorMapOf(playerId, scene.map),
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
      numeros: numerosDaGente.get(playerId) ?? SEM_NUMEROS,
      sortear: sorte,
    })
    numerosDaGente.set(playerId, numeros)
    return lista.length === 0 ? undefined : { gente: lista }
  }

  return { entendeVida, genteQueSegue, vidaDoJogador }
}
