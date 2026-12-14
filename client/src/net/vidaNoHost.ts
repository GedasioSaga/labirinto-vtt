import { genteParaJogador, type NumerosDaGente, type PlayerMapView, SEM_NUMEROS, vidaParaJogador } from '../lib/fogFilter'
import { SEM_AVISOS } from '../lib/vida/tiro'
import type { Figurante } from '../lib/vida/tipos'
import type { MapData } from '../types/map'
import { type VidaNoFio, vidaVazia } from './protocoloDaVida'
import { type HostScene, sceneKey } from './sessao/mundoDaSessao'
import type { LeituraDoPatch } from './viewPatch'
import type { ViewInputs } from './telaEnviadaNoHost'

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
   * R0.3: as ondas do barulho que já foram a cada jogador (o número da onda no mestre). A onda é um acontecimento:
   * vai uma vez, na tela em que nasce à vista dela, e a página a anima sozinha. Guarda só as que ainda estão no ar.
   */
  const ondasMandadas = new Map<string, ReadonlySet<number>>()
  /**
   * A `vida` que saiu para cada jogador e de que vida ela foi feita (a gente, os cones e os avisos da cena, por
   * referência). Escada do R0.3, degrau 1: a vida só muda com o tique (5 por segundo). O passo de uma ficha entre dois
   * tiques refaz a tela, mas não a `vida`: ela fica a do último tique, e o patch não a manda de novo. Sem isso, cada
   * passo dos jogadores levava a vida recortada pela visão nova (9 a 10 envios da vida por segundo, medida de 14/12).
   */
  const vidaFeita = new Map<string, { cena: string; gente: HostScene['gente']; cones: HostScene['cones']; avisos: HostScene['avisos']; vida: VidaNoFio | undefined }>()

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
      ondasMandadas.delete(playerId)
      vidaFeita.delete(playerId)
      return undefined
    }
    const cena = sceneKey(scene)
    const feita = vidaFeita.get(playerId)
    if (feita !== undefined && feita.cena === cena && feita.gente === scene.gente && feita.cones === scene.cones && feita.avisos === scene.avisos) return feita.vida
    const mapa = floorMapOf(playerId, scene.map)
    const { lista, numeros } = genteParaJogador({
      gente: scene.gente ?? [],
      mapa,
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
      numeros: numerosDaGente.get(playerId) ?? SEM_NUMEROS,
      sortear: sorte,
    })
    numerosDaGente.set(playerId, numeros)
    const avisosDaCena = scene.avisos ?? SEM_AVISOS
    const jaForam = ondasMandadas.get(playerId)
    const alem = vidaParaJogador({
      cones: scene.cones ?? [],
      avisos: avisosDaCena,
      ondaJaMandada: (id) => jaForam?.has(id) === true,
      mapa,
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
    })
    const noAr = new Set(avisosDaCena.ondas.map((o) => o.id))
    const lembradas = new Set([...(jaForam ?? []), ...alem.ondasMandadas].filter((id) => noAr.has(id)))
    if (lembradas.size > 0) ondasMandadas.set(playerId, lembradas)
    else ondasMandadas.delete(playerId)
    const vida: VidaNoFio = { gente: lista, ...alem.avisos }
    const sai = vidaVazia(vida) ? undefined : vida
    vidaFeita.set(playerId, { cena, gente: scene.gente, cones: scene.cones, avisos: scene.avisos, vida: sai })
    return sai
  }

  /**
   * R0.3: os cones e os avisos que o recorte deste jogador acompanha (`ViewInputs.conesDaVida`/`avisosDaVida`), por
   * referência, e só se ele lê a vida: a página antiga nunca refaz o recorte por um cone que gira.
   */
  const avisosQueSeguem = (playerId: string, scene: HostScene): Pick<ViewInputs, 'conesDaVida' | 'avisosDaVida'> =>
    (scene.cones !== undefined || scene.avisos !== undefined) && entendeVida(playerId) ? { conesDaVida: scene.cones, avisosDaVida: scene.avisos } : {}

  return { entendeVida, genteQueSegue, vidaDoJogador, avisosQueSeguem }
}
