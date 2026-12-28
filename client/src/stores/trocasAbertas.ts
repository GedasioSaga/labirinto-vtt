import { invoke } from '@tauri-apps/api/core'
import { dirname } from '@tauri-apps/api/path'
import { baseName, type SceneEntry } from '../lib/adventure'
import { exists } from '../lib/fsDaJanela'
import { findAdventureFor, scenePath } from '../lib/mapFileIO'
import { mapaSemOEspelho } from '../lib/mochila/espelho'
import { fichaComMochila } from '../lib/mochila/juncao'
import type { Personagem } from '../lib/personagem'
import type { RecoveryCopy } from '../lib/recoveryCopy'
import { passosEntre, type Passo } from '../lib/trocas/remendo'
import { anotarTroca, lerTrocas, naFilaDasTrocas, passosDoArquivo, proximaOrdem } from '../lib/trocas/trocasNoDisco'
import { marcaDaBase, vaiAoLobby } from '../net/nuvem/emissor'
import { gravarRpgLeve } from '../net/nuvem/gravadorLeve'
import type { MapData } from '../types/map'
import type { AdventureState } from './adventureStore'
import { pastaQueManda, todoBonecoMostraAFicha } from './donoDasFichas'
import { useMapStore } from './mapStore'
import { pastaDaAventuraAberta } from './persistenciaDaAventura'
import { useToastStore } from './toastStore'

/**
 * A TROCA ENTRE A FICHA E A CENA na campanha do Lobby (27/12/2026). A ficha do
 * jogador vai ao disco sozinha, em 1 s; a cena, só no Salvar. Fechar no meio
 * perdia ou criava moeda, ficha do cassino e item. Aqui o outro lado de cada
 * troca vai junto: o da cena, para o diário da aventura
 * (`lib/trocas/trocasNoDisco.ts`); o da ficha de um NPC, para o `rpg.json`.
 *
 * REGRA: gesto que muda a ficha E a cena passa por `trocaComAFicha`. Pasta não
 * publicada (sem Lobby) segue como sempre foi: nada é gravado a mais.
 */

/** Os ids das fichas que o Lobby guarda sozinho; vazio fora de uma pasta publicada. */
export function fichasDoLobby(state: AdventureState): ReadonlySet<string> {
  const pasta = pastaQueManda(state)
  if (pasta === null || !marcaDaBase().has(pasta.pastaId)) return new Set()
  return new Set(pasta.personagens.filter(vaiAoLobby).map((ficha) => ficha.id))
}

/** A cena da troca e as fichas da pasta, num instante só. */
interface Retrato {
  pastaId: string
  sceneId: string
  arquivo: string
  map: MapData
  personagens: readonly Personagem[]
}

/** `null` = não há troca a guardar: pasta não publicada, mapa sem aventura, ou cena que não está na memória. */
function retratar(state: AdventureState, sceneId: string | undefined): Retrato | null {
  const pasta = pastaQueManda(state)
  if (pasta === null || !marcaDaBase().has(pasta.pastaId) || state.adventure === null || state.activeSceneId === null) return null
  const id = sceneId ?? state.activeSceneId
  const entry = state.adventure.scenes.find((cena) => cena.id === id)
  const slot = state.cache[id]
  const map = id === state.activeSceneId ? useMapStore.getState().map : slot?.status === 'ok' ? slot.map : null
  if (entry === undefined || map === null) return null
  return { pastaId: pasta.pastaId, sceneId: id, arquivo: entry.file, map, personagens: pasta.personagens }
}

/**
 * Faz a troca `fazer` na cena `sceneId` (ausente = a aberta) e manda ao disco o
 * lado que a ficha não leva. Tudo o que olha a memória acontece aqui, antes de
 * devolver; só a gravação espera (`trocasGuardadas`).
 */
export function trocaComAFicha<T>(get: () => AdventureState, sceneId: string | undefined, fazer: () => T): T {
  const terminar = comecarTroca(get, sceneId)
  const feito = fazer()
  terminar()
  return feito
}

/** `trocaComAFicha` do gesto que espera no meio (as peças do puzzle voltam às fichas e só depois ele recomeça): chame o que ela devolve quando os dois lados mudaram. */
export function comecarTroca(get: () => AdventureState, sceneId?: string): () => void {
  const antes = retratar(get(), sceneId)
  return () => {
    if (antes !== null) guardarOOutroLado(get(), antes)
  }
}

function guardarOOutroLado(state: AdventureState, antes: Retrato): void {
  const depois = retratar(state, antes.sceneId)
  if (depois === null || depois.pastaId !== antes.pastaId || depois.personagens === antes.personagens) return
  const deAntes = new Map(antes.personagens.map((ficha) => [ficha.id, ficha]))
  const mudadas = depois.personagens.filter((ficha) => deAntes.get(ficha.id) !== ficha)
  if (!mudadas.some(vaiAoLobby)) return

  // O boneco da jogadora só MOSTRA a ficha: a mochila dele não é da cena. A do NPC é, e fica nos passos.
  const todoBoneco = todoBonecoMostraAFicha(state)
  const daCena = ({ map, personagens }: Retrato): MapData => mapaSemOEspelho(map, personagens.filter(vaiAoLobby), todoBoneco)
  const passos = passosEntre(daCena(antes), daCena(depois))
  const npcs = mudadas.filter((ficha) => {
    const velha = deAntes.get(ficha.id)
    return !vaiAoLobby(ficha) && (velha?.mochila !== ficha.mochila || velha?.moedas !== ficha.moedas)
  })
  if (passos.length === 0 && npcs.length === 0) return

  const { dir, rootPath, rootMapId } = state
  const { pastaId, sceneId, arquivo } = depois
  const ordem = proximaOrdem()
  void naFilaDasTrocas(async () => {
    try {
      if (passos.length > 0) {
        const pasta = await pastaDaAventuraAberta({ dir, rootPath, rootMapId })
        if (await exists(await scenePath(pasta, arquivo))) await anotarTroca(pasta, { ordem, arquivo, passos })
        else avisarCenaSemArquivo(sceneId)
      }
      if (npcs.length > 0) await gravarRpgLeve(pastaId, (personagens) => comMochilasDe(personagens, npcs))
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro)
      useToastStore.getState().push('error', `Não deu para guardar no disco a troca de agora: ${motivo}. Salve o mapa antes de fechar.`)
    }
  })
}

/** As fichas do disco com a mochila e a bolsa de agora destes NPCs; o resto da ficha espera o Salvar, como sempre. */
function comMochilasDe(personagens: readonly Personagem[], npcs: readonly Personagem[]): Personagem[] {
  const porId = new Map(npcs.map((ficha) => [ficha.id, ficha]))
  return personagens.map((ficha) => {
    const agora = porId.get(ficha.id)
    return agora === undefined ? ficha : fichaComMochila(ficha, agora.mochila ?? [], agora.moedas ?? 0)
  })
}

const cenasAvisadas = new Set<string>()

/** A cena criada depois do último Salvar não tem arquivo onde o diário se aplicar: o mestre é avisado uma vez por cena. */
function avisarCenaSemArquivo(sceneId: string): void {
  if (cenasAvisadas.has(sceneId)) return
  cenasAvisadas.add(sceneId)
  useToastStore.getState().push('instrucao', 'Esta cena ainda não foi salva. Salve o mapa para guardar as compras e os itens dela.')
}

/** O que falta à cópia de recuperação: os passos das trocas feitas depois dela, da cena aberta e das de fundo (por id). */
export interface TrocasDepoisDaCopia {
  aberta: readonly Passo[]
  cenas: ReadonlyMap<string, readonly Passo[]>
}

export const SEM_TROCAS: TrocasDepoisDaCopia = { aberta: [], cenas: new Map() }

/**
 * "RECUPERAR" (`stores/recoveryAutosave.ts`): a cópia é de até 10 s antes da
 * queda, e a ficha do disco já tem a compra feita depois dela. As trocas mais
 * novas que a cópia, achadas no diário da aventura dela, entram por cima.
 */
export async function trocasDepoisDaCopia(copy: RecoveryCopy): Promise<TrocasDepoisDaCopia> {
  const lugar = await lugarDaCopia(copy)
  if (lugar === null) return SEM_TROCAS
  // No mesmo milésimo a troca pode ter vindo antes ou depois da cópia: o passo é o valor final, repeti-lo não muda nada.
  const novas = (await lerTrocas(lugar.dir)).filter((troca) => troca.ordem >= copy.savedAtMs)
  if (novas.length === 0) return SEM_TROCAS
  return {
    aberta: lugar.arquivoAberto === null ? [] : passosDoArquivo(novas, lugar.arquivoAberto),
    cenas: new Map(lugar.cenas.map((entry) => [entry.id, passosDoArquivo(novas, entry.file)])),
  }
}

/** A pasta do diário da cópia e o arquivo de cada cena dela. `null` = mapa nunca salvo: não há diário. */
async function lugarDaCopia({ aventura, mapPath }: RecoveryCopy): Promise<{ dir: string; arquivoAberto: string | null; cenas: readonly SceneEntry[] } | null> {
  if (mapPath !== null) {
    try {
      // Mapa fora da pasta do app: sem isto o disco recusa a leitura, porque nada o abriu ainda.
      await invoke('grant_fs_access', { path: await dirname(mapPath) })
    } catch {
      // O arquivo de origem sumiu: a cópia volta sem ele, e sem diário.
    }
  }
  if (aventura !== undefined) {
    const { scenes } = aventura.dados
    // Nunca salva e sem mapa de origem: não tem pasta, então nunca teve diário.
    if (aventura.dir === null && aventura.rootPath === null && aventura.rootMapId === null) return null
    return { dir: await pastaDaAventuraAberta(aventura), arquivoAberto: scenes.find((entry) => entry.id === aventura.activeSceneId)?.file ?? null, cenas: scenes }
  }
  if (mapPath === null) return null
  const { found } = await findAdventureFor(mapPath)
  if (found === null) return { dir: await dirname(mapPath), arquivoAberto: baseName(mapPath), cenas: [] }
  const { adventure, dir, sceneId } = found
  return { dir, arquivoAberto: adventure.scenes.find((entry) => entry.id === sceneId)?.file ?? null, cenas: adventure.scenes }
}
