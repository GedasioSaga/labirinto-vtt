import { invoke } from '@tauri-apps/api/core'
import { dirname } from '@tauri-apps/api/path'
import { baseName, type SceneEntry } from '../lib/adventure'
import { findAdventureFor } from '../lib/mapFileIO'
import { mapaSemOEspelho } from '../lib/mochila/espelho'
import { fichaComMochila } from '../lib/mochila/juncao'
import type { Personagem } from '../lib/personagem'
import type { RecoveryCopy } from '../lib/recoveryCopy'
import { guardarCenaNova } from '../lib/trocas/cenaNovaNoDisco'
import { passosEntre, semOsRefeitos, type Degrau, type Passo } from '../lib/trocas/remendo'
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
 * A cena nova, que ainda não tem arquivo, vai inteira na primeira troca dela
 * (`lib/trocas/cenaNovaNoDisco.ts`).
 *
 * REGRA: gesto que muda a ficha E a cena passa por `trocaComAFicha`. Pasta não
 * publicada (sem Lobby) segue como sempre foi: nada é gravado a mais.
 *
 * A troca só com NPC, com boneco sem ficha ou com o cassino também vai: a espada
 * que a NPC largou e o jogador pegou ficaria com os dois, porque só o segundo
 * gesto mexe em ficha de jogador. O gesto que não passa moeda nem item (a porta,
 * uma peça que gira no puzzle) espera o Salvar.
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
  aventuraId: string
  entry: SceneEntry
  map: MapData
  personagens: readonly Personagem[]
}

/** O mapa de agora da cena `id`; `null` = ela não está na memória. */
function mapaDaCena({ activeSceneId, cache }: AdventureState, id: string): MapData | null {
  if (id === activeSceneId) return useMapStore.getState().map
  const slot = cache[id]
  return slot?.status === 'ok' ? slot.map : null
}

/** `null` = não há troca a guardar: pasta não publicada, mapa sem aventura, ou cena que não está na memória. */
function retratar(state: AdventureState, sceneId: string | undefined): Retrato | null {
  const pasta = pastaQueManda(state)
  if (pasta === null || !marcaDaBase().has(pasta.pastaId) || state.adventure === null || state.activeSceneId === null) return null
  const id = sceneId ?? state.activeSceneId
  const entry = state.adventure.scenes.find((cena) => cena.id === id)
  const map = mapaDaCena(state, id)
  if (entry === undefined || map === null) return null
  return { pastaId: pasta.pastaId, sceneId: id, aventuraId: state.adventure.id, entry, map, personagens: pasta.personagens }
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
    if (antes !== null) guardarOOutroLado(get(), antes, false)
  }
}

/**
 * O boneco que carregava coisas se liga a uma ficha ("Criar minha ficha", o mestre no painel), e `somar` as põe nela. No
 * arquivo ele ainda é um boneco sem ficha com as moedas: sem o lado da cena, reabrir e ligar de novo as somaria outra vez.
 */
export function ligacaoComAFicha(get: () => AdventureState, sceneId: string | undefined, somar: () => void): void {
  const antes = retratar(get(), sceneId)
  somar()
  if (antes !== null) guardarOOutroLado(get(), antes, true)
}

const passaDeMao = ({ em }: Passo): boolean => em[0] === 'cassino' || (em[0] === 'tokens' && (em[2] === 'mochila' || em[2] === 'moedas'))

function guardarOOutroLado(state: AdventureState, antes: Retrato, ligando: boolean): void {
  const depois = retratar(state, antes.sceneId)
  if (depois === null || depois.pastaId !== antes.pastaId) return
  const deAntes = new Map(antes.personagens.map((ficha) => [ficha.id, ficha]))
  const mudadas = depois.personagens.filter((ficha) => deAntes.get(ficha.id) !== ficha)
  const comOutraMochila = mudadas.filter((ficha) => {
    const velha = deAntes.get(ficha.id)
    return velha?.mochila !== ficha.mochila || velha?.moedas !== ficha.moedas
  })
  // O boneco desligado de uma ficha só deixa de mostrá-la: nada passou de mão, e o ajuste do mestre espera o Salvar.
  if (ligando && comOutraMochila.length === 0) return
  const npcs = comOutraMochila.filter((ficha) => !vaiAoLobby(ficha))

  // O boneco da jogadora só MOSTRA a ficha: a mochila dele não é da cena. A do NPC é, e fica nos passos.
  const todoBoneco = todoBonecoMostraAFicha(state)
  const daCena = ({ map, personagens }: Retrato): MapData => mapaSemOEspelho(map, personagens.filter(vaiAoLobby), todoBoneco)
  const cena = daCena(depois)
  const mudancas = passosEntre(daCena(antes), cena)
  if (npcs.length === 0 && !mudadas.some(vaiAoLobby) && !mudancas.some(passaDeMao)) return
  const passos = comOQueCadaUmGuarda(mudancas, cena, new Set(ligando ? comOutraMochila.map(({ id }) => id) : []))
  if (passos.length === 0 && npcs.length === 0) return

  const { dir, rootPath, rootMapId } = state
  const { pastaId, sceneId, aventuraId, entry, map } = depois
  const outras = outrasCenas(state, sceneId)
  const ordem = proximaOrdem()
  void naFilaDasTrocas(async () => {
    try {
      if (passos.length > 0) {
        const pasta = await pastaDaAventuraAberta({ dir, rootPath, rootMapId })
        const guarda = await guardarCenaNova(pasta, aventuraId, entry, map)
        if (guarda === 'sem_lista') avisarCenaSemArquivo(sceneId)
        else await anotarTroca(pasta, { ordem, arquivo: entry.file, passos }, { cena, outras, cenaNova: guarda === 'guardada' })
        if (guarda === 'guardada') avisarCenaGuardada(entry.name)
      }
      if (npcs.length > 0) await gravarRpgLeve(pastaId, (personagens) => comMochilasDe(personagens, npcs))
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro)
      useToastStore.getState().push('error', `Não deu para guardar no disco a troca de agora: ${motivo}. Salve o mapa antes de fechar.`)
    }
  })
}

/**
 * Cada boneco que deu, recebeu ou se ligou a uma ficha de `ligadas` vai com tudo o que diz de quem são as coisas: a ficha
 * dele, a mochila e a bolsa, inteiras. No arquivo ele pode ainda mostrar a ficha de que o mestre o desligou, e a cópia dela
 * passaria a ser dele.
 */
function comOQueCadaUmGuarda(passos: readonly Passo[], cena: MapData, ligadas: ReadonlySet<string>): Passo[] {
  const mexidos = new Set(passos.filter(passaDeMao).flatMap(({ em: [, item] }) => (typeof item === 'object' ? [item.valor] : [])))
  const inteiros = cena.tokens
    .filter(({ id, characterId }) => mexidos.has(id) || (characterId !== null && ligadas.has(characterId)))
    .flatMap(({ id, characterId, mochila, moedas }) => {
      const campo = (nome: string, para: unknown): Passo => {
        const em: Degrau[] = ['tokens', { chave: 'id', valor: id }, nome]
        return para === undefined ? { em } : { em, para }
      }
      return [campo('characterId', characterId), campo('mochila', mochila), campo('moedas', moedas)]
    })
  return [...semOsRefeitos(passos, inteiros), ...inteiros]
}

/** As outras cenas na memória, pelo arquivo delas. */
function outrasCenas(state: AdventureState, sceneId: string): Map<string, MapData> {
  const abertas = new Map<string, MapData>()
  for (const { id, file } of state.adventure?.scenes ?? []) {
    const map = id === sceneId ? null : mapaDaCena(state, id)
    if (map !== null) abertas.set(file, map)
  }
  return abertas
}

/** As fichas do disco com a mochila e a bolsa de agora destes NPCs; o resto da ficha espera o Salvar, como sempre. O NPC criado depois dele entra inteiro: sem a ficha, o que ele recebeu sumiria. */
function comMochilasDe(personagens: readonly Personagem[], npcs: readonly Personagem[]): Personagem[] {
  const porId = new Map(npcs.map((ficha) => [ficha.id, ficha]))
  const noDisco = new Set(personagens.map(({ id }) => id))
  const comAsDeAgora = personagens.map((ficha) => {
    const agora = porId.get(ficha.id)
    return agora === undefined ? ficha : fichaComMochila(ficha, agora.mochila ?? [], agora.moedas ?? 0)
  })
  return [...comAsDeAgora, ...npcs.filter(({ id }) => !noDisco.has(id))]
}

const cenasAvisadas = new Set<string>()

/** O mapa nunca foi salvo: não há lista de cenas nem arquivo onde o diário se aplicar. O mestre é avisado uma vez por cena. */
function avisarCenaSemArquivo(sceneId: string): void {
  if (cenasAvisadas.has(sceneId)) return
  cenasAvisadas.add(sceneId)
  useToastStore.getState().push('instrucao', 'Esta cena ainda não foi salva. Salve o mapa para guardar as compras e os itens dela.')
}

/** Sai uma vez por cena: daqui em diante ela tem arquivo, e "Descartar" não a apaga mais. */
function avisarCenaGuardada(nome: string): void {
  useToastStore.getState().push('instrucao', `A cena "${nome}" foi guardada, porque a mesa já comprou ou pegou algo nela. O resto do mapa ainda espera o Salvar.`)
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
