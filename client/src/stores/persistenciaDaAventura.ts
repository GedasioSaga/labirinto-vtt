import type { MapData } from '../types/map'
import { cleanSceneName, sceneFileFor, type Adventure } from '../lib/adventure'
import { ErroQueEnsina } from '../lib/erroQueEnsina'
import { exigirFormatoConhecido } from '../lib/formatoDosArquivos'
import { gravarRpgDaPasta, rpgDe } from '../lib/pastasDeMapas'
import { guardarAventuraDanificada, lerAventuraDaPasta } from '../lib/doMapFileIO/aventuraDaPasta'
import { mapDirFor, saveAdventureToDisk, scenePath } from '../lib/mapFileIO'
import { levarMidiaDaAventura } from '../lib/midiaDaPasta'
import { arquivosComTroca, esquecerTrocas, lembrarCena, marcaDasTrocas } from '../lib/trocas/trocasNoDisco'
import { salvar as salvarPopulacao } from '../regras/populacao/censo'
import { comFichasGuardadas, type StoredToken } from '../lib/storedTokens'
import { dirname } from '@tauri-apps/api/path'
import { useMapStore } from './mapStore'
import { useSessionStore } from './sessionStore'
import { aventuraComMesa, mesaDaAventura } from './mesaDaSala'
import type { AdventureState, SceneSlot } from './adventureStore'
import { depoisDeGravar, pastaDoMestre, temMudancaDoMestre } from './aventura/daLeitura'

/**
 * PERSISTÊNCIA DA AVENTURA: o que está por salvar (as bandeiras `dirty`,
 * `structureDirty` e `pastaSuja`), a gravação no disco (`flush`, `gravarPasta`)
 * e a cena que volta da cópia de recuperação. Recebe o `get`/`set` do
 * `useAdventureStore`; saiu de lá sem mudar comportamento.
 */

type LerEstado = () => AdventureState
type GravarEstado = (patch: Partial<AdventureState>) => void

/** O Salvar recusado porque a pasta do mapa já guarda outra aventura (ver `gravarAventura`): dois mapas soltos na mesma pasta. O exportar leva o que está na tela, com o que não foi salvo. */
export const PASTA_COM_OUTRA_AVENTURA =
  'a pasta deste mapa já guarda outra aventura (adventure.json), e salvar aqui apagaria a lista de cenas dela. Nada foi gravado. Para guardar o que mudou, use Arquivo > Exportar mapa (pasta)… numa pasta vazia, abra o map.json de lá e descarte este.'

/** Há trabalho DO MESTRE por salvar fora do mapa aberto (o `isDirty` dele é do `useSessionStore`): cenas, lista, pasta. O que só a leitura completou não conta (`aventura/daLeitura.ts`). */
export function temTrabalhoPorSalvar(state: AdventureState): boolean {
  const { adventure, cache } = state
  // Mudança esperando uma cena que ainda está vindo do disco também é trabalho não salvo.
  const waiting = Object.values(cache).some((slot) => slot.status === 'carregando' && slot.pending.length > 0)
  // O HP mexido na ficha da pasta também: o mapa solto que herda não tem aventura, mas tem o que salvar.
  return adventure === null ? pastaDoMestre(state) : waiting || temMudancaDoMestre(state)
}

/** A pasta da aventura aberta: a dela, ou a que o primeiro Salvar vai usar. */
export async function pastaDaAventuraAberta({ dir, rootPath, rootMapId }: Pick<AdventureState, 'dir' | 'rootPath' | 'rootMapId'>): Promise<string> {
  if (dir !== null) return dir
  if (rootPath !== null) return dirname(rootPath)
  if (rootMapId !== null) return mapDirFor(rootMapId)
  throw new Error('A aventura não tem pasta para gravar.')
}

/** `flush` da store: grava a cena aberta, as de fundo com mudança e o `adventure.json`; devolve o caminho da cena aberta. */
export async function gravarAventura(get: LerEstado, set: GravarEstado, stored: readonly StoredToken[]): Promise<string> {
  const state = get()
  // Lida junto do estado: a troca feita daqui em diante pode não estar nas cenas que vão ao disco, e fica no diário.
  const marca = marcaDasTrocas()
  const { adventure, activeSceneId } = state
  if (adventure === null || activeSceneId === null) throw new Error('Não há aventura aberta para gravar.')

  const dir = await pastaDaAventuraAberta(state)
  // MAPA JÁ É AVENTURA: a aventura que nasceu de um mapa solto (`rootPath`/`rootMapId` até o primeiro
  // Salvar; a `dir` pode já vir da abertura) grava o `adventure.json` na pasta dele. Se a pasta já tem o
  // de outra aventura (o `map.json` órfão de uma primeira cena apagada, um .json escolhido no meio de
  // outra aventura), gravar por cima apagaria a lista de cenas dela.
  const aindaNaoGravada = state.rootPath !== null || state.rootMapId !== null
  const naPasta = aindaNaoGravada ? await lerAventuraDaPasta(dir) : null
  if (naPasta?.estado === 'lida' && naPasta.adventure.id !== adventure.id) throw new ErroQueEnsina(PASTA_COM_OUTRA_AVENTURA)

  const live = useMapStore.getState().map
  const writes: { file: string; map: MapData }[] = []
  /** Cena → mapa exato que foi para o disco. */
  const written = new Map<string, MapData>()
  // A cena de fundo que abriu com troca por salvar está limpa, mas o arquivo dela ainda é o de antes da troca.
  const comTroca = arquivosComTroca(dir)
  // A ficha guardada saiu do mapa do editor, mas não do arquivo.
  const forDisk = comFichasGuardadas(stored, new Set(adventure.scenes.map((entry) => entry.id)), activeSceneId)
  let activeFile: string | null = null
  for (const entry of adventure.scenes) {
    if (entry.id === activeSceneId) {
      activeFile = entry.file
      writes.push({ file: entry.file, map: forDisk(entry.id, live) })
      written.set(entry.id, live)
      continue
    }
    const slot = state.cache[entry.id]
    if (slot !== undefined && slot.status === 'ok' && (state.dirty[entry.id] === true || comTroca.has(entry.file))) {
      writes.push({ file: entry.file, map: forDisk(entry.id, slot.map) })
      written.set(entry.id, slot.map)
    }
  }
  if (activeFile === null) throw new Error('A cena aberta não está na lista da aventura.')
  // FORMATO MAIS NOVO (Fase 2, item 3): aventura ou cena gravada por um app mais novo abre só para leitura.
  // A recusa vem ANTES do disco: nenhuma cena é gravada por cima antes de o `adventure.json` ser recusado.
  exigirFormatoConhecido('aventura', adventure.version)
  for (const write of writes) exigirFormatoConhecido('mapa', write.map.versaoDoFormato)

  // A MESA DA SALA (donos, explorado, notas) vai junto no `adventure.json` (Fase 2, item 3).
  const mesaGravada = mesaDaAventura(adventure)
  // A aventura ainda não gravada nasceu de um mapa que abriu sem lista de cenas. Uma lista na pasta é a que a abertura não
  // conseguiu ler: segue danificada, ou só estava presa (antivírus, nuvem) e já se lê. Recusar prendia o trabalho do mestre:
  // ela fica ao lado, como o aviso da abertura promete, e o Salvar segue.
  if (naPasta !== null && naPasta.estado !== 'ausente') await guardarAventuraDanificada(dir, Date.now())
  try {
    await saveAdventureToDisk(dir, aventuraParaODisco(adventure), writes)
    // As compras e os itens de até aqui já estão nas cenas gravadas. Falhou: o Salvar falha junto, porque a troca velha voltaria por cima.
    await esquecerTrocas(dir, marca, new Set(writes.map((write) => write.file)), new Set(adventure.scenes.map((entry) => entry.file)))
    for (const { file, map } of writes) lembrarCena(dir, file, map)
  } catch (erro) {
    // O disco parou no meio (cheio, preso): parte das cenas pode ter ido. As enviadas seguem por salvar mesmo que o mestre desfaça.
    const agora = get()
    if (agora.adventure?.id === adventure.id) {
      set({ dirty: { ...agora.dirty, ...Object.fromEntries([...written.keys()].map((id) => [id, true as const])) }, daLeitura: depoisDeGravar(state.daLeitura, agora.daLeitura, written) })
    }
    throw erro
  }
  // Retratos e imagens de item vão junto para a pasta (`lib/midiaDaPasta.ts`):
  // a aventura copiada para outro computador abre com eles. Nunca lança — o
  // que não foi vira aviso, e a gravação acima já valeu.
  await levarMidiaDaAventura(dir, {
    personagens: adventure.personagens,
    mapas: cenasComoNoDisco(adventure, state.cache, writes, written),
    tokens: stored.map((entry) => entry.token),
  })

  // O editor não trava enquanto o disco grava: só sai de "pendente" o que
  // continua IGUAL (mesma referência) ao que foi escrito. Mudança feita no
  // meio — cena de fundo, cena aberta, nome ou cena nova — fica pendente.
  // Isso inclui a cena de fundo que chegou do disco durante a gravação com
  // mudança esperando por ela, e a cena nova do portal antigo que veio junto.
  const after = get()
  // Outra aventura (ou mapa solto) entrou no meio: o estado já não é desta gravação.
  if (after.adventure === null || after.adventure.id !== adventure.id) return scenePath(dir, activeFile)
  const nowOf = (sceneId: string): MapData | undefined => {
    if (sceneId === after.activeSceneId) return useMapStore.getState().map
    const slot = after.cache[sceneId]
    return slot !== undefined && slot.status === 'ok' ? slot.map : undefined
  }
  const dirty: Record<string, true> = {}
  for (const sceneId of Object.keys(after.dirty)) {
    const sent = written.get(sceneId)
    // Pendente antes e não escrito = não tinha o que escrever (cena fora do ar): sai, como sempre saiu.
    // Cena "carregando" nunca está em `dirty` (a mudança dela espera em `pending`); a que chega
    // durante a gravação entra em `dirty` só agora, e por isso continua pendente.
    if (sent === undefined ? state.dirty[sceneId] !== true : nowOf(sceneId) !== sent) dirty[sceneId] = true
  }
  // A lista gravada é a de antes do `await`: se ela mudou, a nova ainda não foi. A mesa idem.
  // O "Desfazer" de cena apagada vale até gravar (caça 12/11, E3, decisão 13).
  const mesaMudou = mesaDaAventura(after.adventure) !== mesaGravada
  set({ dir, rootPath: null, rootMapId: null, dirty, structureDirty: (after.structureDirty && after.adventure !== adventure) || mesaMudou, cenaApagada: null, daLeitura: depoisDeGravar(state.daLeitura, after.daLeitura, written, nowOf) })
  const activeSent = after.activeSceneId === null ? undefined : written.get(after.activeSceneId)
  if (activeSent !== undefined) useSessionStore.getState().markSaved(activeSent)
  return scenePath(dir, activeFile)
}

/**
 * Cada cena como ficou no disco depois de `flush`, para saber que mídia a
 * aventura usa: a recém-gravada e a de fundo já lida (igual ao disco). A que
 * ainda está chegando do disco fica para a próxima gravação — lê-la aqui
 * esperaria a mesma leitura que já está em curso; a que não abre teve a mídia
 * levada na gravação em que abria.
 */
function cenasComoNoDisco(adventure: Adventure, cache: Record<string, SceneSlot>, writes: readonly { map: MapData }[], written: ReadonlyMap<string, MapData>): MapData[] {
  const mapas = writes.map((write) => write.map)
  for (const entry of adventure.scenes) {
    const slot = cache[entry.id]
    if (!written.has(entry.id) && slot !== undefined && slot.status === 'ok') mapas.push(slot.map)
  }
  return mapas
}

/**
 * A POPULAÇÃO como vai ao `adventure.json` (Cidade viva V4, B2): pelo `salvar` do censo, campo por campo, então nada
 * derivado (nome, casa, jeito de ninguém) pega carona. Só o arquivo: a store segue com o objeto dela.
 */
function comPopulacaoDoDisco(adventure: Adventure): Adventure {
  return adventure.populacao === undefined ? adventure : { ...adventure, populacao: salvarPopulacao(adventure.populacao) }
}

/** A aventura como vai ao `adventure.json` (o Salvar e o exportar): com a mesa da sala de agora. */
export function aventuraParaODisco(adventure: Adventure): Adventure {
  return aventuraComMesa(comPopulacaoDoDisco(adventure))
}

/** `gravarPasta` da store: o `rpg.json` da pasta, quando ele tem mudança. */
export async function gravarPastaSuja(get: LerEstado, set: GravarEstado): Promise<void> {
  const { pasta, pastaSuja } = get()
  if (pasta === null || !pastaSuja) return
  await gravarRpgDaPasta(pasta.pastaId, rpgDe(pasta))
  // Só sai de "pendente" o que continua IGUAL ao que foi escrito, como no `flush`.
  const agora = get()
  if (agora.pasta === pasta) set({ pastaSuja: false, daLeitura: { ...agora.daLeitura, pasta: null } })
}

/** `receberCenaRecuperada` da store: a cena de fundo que volta da cópia de recuperação, como NÃO salva. */
export function receberCenaDaCopia(get: LerEstado, set: GravarEstado, sceneId: string, map: MapData): boolean {
  const { adventure, activeSceneId, cache, dirty, structureDirty } = get()
  if (adventure === null || sceneId === activeSceneId) return false
  const naLista = adventure.scenes.some((entry) => entry.id === sceneId)
  const slot = cache[sceneId]
  // Ainda vindo do disco: a da cópia espera o mapa chegar, como toda mudança de cena de fundo.
  if (naLista && slot !== undefined && slot.status !== 'indisponivel') {
    get().updateBackgroundScene(sceneId, () => map)
    return true
  }
  set({
    adventure: naLista ? adventure : { ...adventure, scenes: [...adventure.scenes, { id: sceneId, name: cleanSceneName(map.name), file: sceneFileFor(sceneId) }] },
    cache: { ...cache, [sceneId]: { status: 'ok', map, past: [], future: [], camera: null } },
    dirty: { ...dirty, [sceneId]: true },
    structureDirty: structureDirty || !naLista,
  })
  return true
}
