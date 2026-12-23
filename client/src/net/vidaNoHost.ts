import { genteParaJogador, type NumerosDaGente, type PlayerMapView, SEM_NUMEROS, vidaParaJogador } from '../lib/fogFilter'
import type { FurtividadeNoFio } from '../regras/vida/furtividade'
import { SEM_AVISOS } from '../lib/vida/tiro'
import { type Figurante, PASSO_DA_VIDA_MS } from '../lib/vida/tipos'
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
/**
 * A `vida` que saiu para um jogador e de que ela foi feita: a cena, o piso, a gente, os cones e os avisos (por
 * referência), a visão dela naquela tela e quando (o relógio da sessão).
 */
export interface VidaFeita {
  cena: string
  piso: number
  gente: HostScene['gente']
  cones: HostScene['cones']
  avisos: HostScene['avisos']
  furtiva: HostScene['furtiva']
  visao: PlayerMapView['vision']
  feitaEm: number
  vida: VidaNoFio | undefined
}

/**
 * Até quando a vida feita serve a uma vista que mudou (ms): dois tiques. Com o relógio andando, o tique seguinte
 * sempre a refaz antes; com ele parado (pausa dos NPCs), a vista nova vence depois disso.
 */
export const VIDA_FEITA_SERVE_MS = 2 * PASSO_DA_VIDA_MS

export interface ContextoDaVidaNoHost {
  byClient: ReadonlyMap<string, string>
  patchClients: ReadonlyMap<string, LeituraDoPatch>
  numerosDaGente: Map<string, NumerosDaGente>
  /**
   * R0.3: as ondas do barulho que já foram a cada jogador (o número da onda no mestre). A onda é um acontecimento:
   * vai uma vez, na tela em que nasce à vista dela, e a página a anima sozinha. Guarda só as que ainda estão no ar.
   * Registrado como `'conexao'` (`estadoNaSessao.ts`): some com a queda, junto do `numerosDaGente`.
   */
  ondasMandadas: Map<string, ReadonlySet<number>>
  /**
   * A `vida` que saiu para cada jogador. Escada do R0.3, degrau 1: a vida só muda com o tique. O passo de uma ficha
   * entre dois tiques refaz a tela, mas não a `vida`: ela fica a do último tique, e o patch não a manda de novo. Sem
   * isso, cada passo dos jogadores levava a vida recortada pela visão nova (9 a 10 envios da vida por segundo, medida
   * de 14/12). Auditoria de 14/12: a cena, o piso e (passados `VIDA_FEITA_SERVE_MS`) a visão também entram na chave.
   * Registrado como `'conexao'`.
   */
  vidaFeita: Map<string, VidaFeita>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  floorMapOf: (playerId: string, map: MapData) => MapData
  pisoOf: (playerId: string, map: MapData) => number
  /** R5.2: as fichas deste jogador (a furtividade só vai à dona da ficha). */
  fichasDe: (playerId: string) => readonly string[]
  /** O relógio da sessão (`HostSessionOptions.now`). */
  agora: () => number
  /** De 0 (incluso) a 1 (excluso). */
  sorte: () => number
}

/** A mesma visão, ponto a ponto (a mesma referência sai de graça). */
function mesmaVisao(a: PlayerMapView['vision'], b: PlayerMapView['vision']): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? []
    const y = b[i] ?? []
    if (x.length !== y.length) return false
    for (let j = 0; j < x.length; j += 1) if (x[j]?.x !== y[j]?.x || x[j]?.y !== y[j]?.y) return false
  }
  return true
}

export function criarVidaNoHost(ctx: ContextoDaVidaNoHost) {
  const { byClient, patchClients, numerosDaGente, ondasMandadas, vidaFeita, secretReveals, floorMapOf, pisoOf, agora, sorte } = ctx
  /**
   * Alguma tela saiu com a vida do tique de antes para uma vista que já mudou (`vidaDoJogador`). O broadcast avisa a
   * ponte (`HostResult.vidaPorAcertar`), que difunde de novo depois de `VIDA_FEITA_SERVE_MS`: com o relógio parado, a
   * vista nova chega assim mesmo, e ninguém fica vendo a gente de trás da parede.
   */
  let porAcertar = false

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

  const furtivaDela = (playerId: string, scene: HostScene): FurtividadeNoFio | undefined => {
    if (scene.furtiva === undefined) return undefined
    for (const tokenId of ctx.fichasDe(playerId)) {
      const tela = scene.furtiva.get(tokenId)
      if (tela !== undefined) return tela
    }
    return undefined
  }

  /** A `vida` da tela deste jogador na cena `scene`, já recortada por `view`; `undefined` = o campo nem sai. */
  const vidaDoJogador = (playerId: string, scene: HostScene, view: PlayerMapView): VidaNoFio | undefined => {
    if (!entendeVida(playerId)) {
      numerosDaGente.delete(playerId)
      ondasMandadas.delete(playerId)
      vidaFeita.delete(playerId)
      return undefined
    }
    const cena = sceneKey(scene)
    const piso = pisoOf(playerId, scene.map)
    const feita = vidaFeita.get(playerId)
    const agoraMs = agora()
    if (feita !== undefined && feita.cena === cena && feita.piso === piso && feita.gente === scene.gente && feita.cones === scene.cones && feita.avisos === scene.avisos && feita.furtiva === scene.furtiva) {
      if (mesmaVisao(feita.visao, view.vision)) return feita.vida
      if (agoraMs - feita.feitaEm < VIDA_FEITA_SERVE_MS) {
        porAcertar = true
        return feita.vida
      }
    }
    const mapa = floorMapOf(playerId, scene.map)
    const { lista, sentados, numeros } = genteParaJogador({
      gente: scene.gente ?? [],
      mapa,
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
      numeros: numerosDaGente.get(playerId) ?? SEM_NUMEROS,
      sortear: sorte,
      ...(scene.zonasDaGente === undefined ? {} : { zonas: scene.zonasDaGente }),
    })
    numerosDaGente.set(playerId, numeros)
    const avisosDaCena = scene.avisos ?? SEM_AVISOS
    const jaForam = ondasMandadas.get(playerId)
    const alem = vidaParaJogador({
      cones: scene.cones ?? [],
      avisos: avisosDaCena,
      ondaJaMandada: (id) => jaForam?.has(id) === true,
      mapa,
      piso,
      vista: view,
      zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
      jogador: playerId,
    })
    const noAr = new Set(avisosDaCena.ondas.map((o) => o.id))
    const lembradas = new Set([...(jaForam ?? []), ...alem.ondasMandadas].filter((id) => noAr.has(id)))
    if (lembradas.size > 0) ondasMandadas.set(playerId, lembradas)
    else ondasMandadas.delete(playerId)
    const vida: VidaNoFio = { gente: lista, ...alem.avisos }
    // Cidade viva, C4: quem está sentado, só entre os números que ela já recebe (o recorte é o da `lista`).
    if (sentados.length > 0) vida.sentados = sentados
    // R5.2: a furtividade da ficha DELA nesta cena (a primeira que tem tela), nunca a de outra jogadora.
    const fu = furtivaDela(playerId, scene)
    if (fu !== undefined) vida.fu = fu
    const sai = vidaVazia(vida) ? undefined : vida
    vidaFeita.set(playerId, { cena, piso, gente: scene.gente, cones: scene.cones, avisos: scene.avisos, furtiva: scene.furtiva, visao: view.vision, feitaEm: agoraMs, vida: sai })
    return sai
  }

  /**
   * R0.3: os cones e os avisos que o recorte deste jogador acompanha (`ViewInputs.conesDaVida`/`avisosDaVida`), por
   * referência, e só se ele lê a vida: a página antiga nunca refaz o recorte por um cone que gira.
   */
  const avisosQueSeguem = (playerId: string, scene: HostScene): Pick<ViewInputs, 'conesDaVida' | 'avisosDaVida' | 'furtiva'> => {
    if ((scene.cones === undefined && scene.avisos === undefined && scene.furtiva === undefined) || !entendeVida(playerId)) return {}
    // A furtividade é a DELA: o anel de uma colega não refaz a tela desta.
    const furtiva = furtivaDela(playerId, scene)
    return { conesDaVida: scene.cones, avisosDaVida: scene.avisos, ...(furtiva === undefined ? {} : { furtiva }) }
  }

  /** Lê e zera o aviso de vida por acertar (o broadcast lê uma vez, no fim). */
  const tirarVidaPorAcertar = (): boolean => {
    const havia = porAcertar
    porAcertar = false
    return havia
  }

  return { entendeVida, genteQueSegue, vidaDoJogador, avisosQueSeguem, tirarVidaPorAcertar }
}
