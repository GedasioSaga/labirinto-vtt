import { open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { copyFile, exists, readDir, readTextFile, type DirEntry } from '@tauri-apps/plugin-fs'
import { dirname, join } from '@tauri-apps/api/path'
import type { MapData, Token } from '../types/map'
import { ADVENTURE_FILE, baseName, fileSegments, samePath, type Adventure, type SceneEntry } from './adventure'
import { ARQUIVO_DA_BATALHA_SALVA } from './batalha/batalhaSalva'
import { lerAventuraDaPasta } from './doMapFileIO/aventuraDaPasta'
import { ErroQueEnsina } from './erroQueEnsina'
import { ARQUIVO_DAS_TENTATIVAS } from './fechaduras/tentativas'
import { serializeMap, deserializeMap } from './mapFile'
import {
  ensureDir,
  assertPathWithinRoot,
  copyDirRecursive,
  defaultMapsDir,
  duplicateMapFolder,
  lastSaveMsOf,
  mapDirFor,
  mapImagePaths,
  rebaseMapImagePaths,
  saveAdventureToDisk,
  scenePath,
  writeTextFileSafely,
} from './mapFileIO'
import { levarMidiaDaAventura, levarMidiaDoMapaSolto, PASTA_DE_MIDIA_DA_AVENTURA } from './midiaDaPasta'
import { comHoraDoSalvar } from './mochila/horaDoSalvar'
import { ARQUIVO_DE_SONS } from './sons/biblioteca'
import { mapaComPassos } from './trocas/remendo'
import { apagarTrocas, ARQUIVO_DAS_TROCAS, esquecerTrocas, lerTrocas, marcaDasTrocas, passosDoArquivo } from './trocas/trocasNoDisco'

/** O mapa na raiz da pasta: é por ele que o Importar reconhece a pasta de um mapa. */
const MAPA_DA_RAIZ = 'map.json'
/** Caminho inteiro (`C:/...`, `//servidor/...`): o que não é assim não é arquivo do disco do mestre. */
const CAMINHO_INTEIRO = /^([a-zA-Z]:)?[\\/]/
/** O Exportar recusado (ver `exigirPastaLivre`). */
const PASTA_COM_OUTRO_MAPA = 'a pasta escolhida já guarda outro mapa, e exportar nela gravaria por cima dele. Nada foi gravado. Escolha uma pasta vazia.'

export async function pickExportFolder(): Promise<string | null> {
  const selected = await open({ directory: true, multiple: false, title: 'Escolher pasta de destino' })
  return typeof selected === 'string' ? selected : null
}

export async function pickImportFolder(): Promise<string | null> {
  const selected = await open({ directory: true, multiple: false, title: 'Escolher pasta do mapa a importar' })
  return typeof selected === 'string' ? selected : null
}

/** As imagens que o mapa usa do disco, sem repetir. */
function imagensDoMapa(map: MapData): string[] {
  const achadas = new Set<string>()
  mapImagePaths(map, (path) => {
    if (CAMINHO_INTEIRO.test(path)) achadas.add(path)
    return path
  })
  return [...achadas]
}

// ───────────────────────────────────────────────────────────────────────────
// Exportar
// ───────────────────────────────────────────────────────────────────────────

/**
 * Copia a pasta do mapa SEM aventura para `destDir` (pendrive, nuvem, pasta compartilhada).
 *
 * O `map.json` gravado no destino é o mapa com os caminhos de imagem
 * REAPONTADOS para `destDir`: as imagens sempre foram copiadas junto, mas o
 * arquivo continuava apontando para a pasta da máquina de origem, então o mapa
 * compartilhado abria sem fundo e sem token do outro lado. Quem reimporta a
 * pasta cai em `importMapFolder`, que reaponta de novo para a pasta local.
 */
export async function exportMapFolder(map: MapData, sourceMapDir: string, destDir: string): Promise<void> {
  await invoke('grant_fs_access', { path: destDir })
  await invoke('grant_fs_access', { path: sourceMapDir })

  const daRaiz = new Set([map.id])
  await exigirPastaLivre(destDir, { adventureId: null, daRaiz, dasCenas: daRaiz })
  await ensureDir(destDir)

  const destMapJsonPath = await join(destDir, MAPA_DA_RAIZ)
  await writeTextFileSafely(destMapJsonPath, serializeMap(rebaseMapImagePaths(map, sourceMapDir, destDir)))

  if (await exists(sourceMapDir)) {
    const entries = await readDir(sourceMapDir)
    for (const entry of entries) {
      if (!entry.name || entry.name === MAPA_DA_RAIZ) continue
      await copyEntry(entry, sourceMapDir, destDir)
    }
  }
  // A mídia das mochilas vai na pasta irmã do `map.json` exportado, mesmo a que
  // a pasta de origem ainda não tinha (mapa não salvo depois de ganhar o item).
  await levarMidiaDoMapaSolto(destMapJsonPath, map)
}

/**
 * Uma entrada da pasta do mapa: subpasta (a mídia do mapa, `lib/midiaDaPasta.ts`)
 * vai inteira — `copyFile` numa pasta falha e derrubava a exportação inteira.
 */
async function copyEntry(entry: DirEntry, fromDir: string, toDir: string): Promise<void> {
  const from = await join(fromDir, entry.name)
  const to = await join(toDir, entry.name)
  if (entry.isDirectory) await copyDirRecursive(from, to)
  else await copyFile(from, to)
}

/** O que a exportação deixou para trás. */
export interface FaltasDaExportacao {
  /** As cenas que não abriram (arquivo sumido ou ilegível). */
  semAbrir: string[]
  /** As cenas com imagem que não pôde ser copiada (pendrive cheio, arquivo preso), e o motivo da primeira. */
  semImagem: { cena: string; motivo: unknown }[]
}

/** A aventura aberta, como o Salvar a gravaria agora. */
export interface AventuraParaExportar {
  adventure: Adventure
  /** A pasta dela. */
  dir: string
  /** Os mapas que estão na memória, por id de cena. A cena que falta aqui vem do disco. */
  mapas: ReadonlyMap<string, MapData>
  /** As fichas guardadas fora do mapa: a mídia delas também vai. */
  tokens: readonly Token[]
}

/**
 * EXPORTAR LEVA A AVENTURA INTEIRA, seja qual for a cena aberta. A imagem de
 * cada cena mora em `maps/<id do mapa da cena>`, fora da pasta da aventura:
 * copiar só a pasta deixava o fundo e as fichas das outras cenas para trás.
 * Aqui cada cena leva as imagens dela para a pasta do `map.json` dela, e o
 * mapa exportado aponta para lá.
 *
 * Devolve o que faltou, e quem chama avisa o mestre: a cena que não abriu
 * continua na lista, sem o mapa, e a sem imagem vai com o mapa inteiro.
 */
export async function exportAdventureFolder({ adventure, dir, mapas, tokens }: AventuraParaExportar, destDir: string): Promise<FaltasDaExportacao> {
  const marca = marcaDasTrocas()
  await invoke('grant_fs_access', { path: destDir })
  await exigirPastaLivre(destDir, {
    adventureId: adventure.id,
    daRaiz: await idsDaRaiz(adventure, dir, mapas),
    dasCenas: new Set([...mapas.values()].map((map) => map.id)),
  })
  await ensureDir(destDir)
  // Exportada na própria pasta: o resto já está lá, e o Windows recusa copiar um arquivo por cima dele mesmo.
  if (!samePath(dir, destDir)) await copiarRestoDaPasta(dir, destDir)

  const trocas = await lerTrocas(dir)
  const semAbrir: string[] = []
  const semImagem: FaltasDaExportacao['semImagem'] = []
  const scenes: SceneEntry[] = []
  const writes: { file: string; map: MapData }[] = []
  for (const entry of adventure.scenes) {
    // A cena da raiz pode ter outro nome (`torre.json` da área de trabalho): exportada, ela é o `map.json` que o Importar procura.
    const file = fileSegments(entry.file).length === 1 ? MAPA_DA_RAIZ : entry.file
    scenes.push({ ...entry, file })
    const doDisco = mapas.has(entry.id) ? null : await mapaDoDisco(dir, entry)
    const map = mapas.get(entry.id) ?? (doDisco === null ? null : mapaComPassos(doDisco, passosDoArquivo(trocas, entry.file)))
    if (map === null) {
      semAbrir.push(entry.name)
      continue
    }
    const levado = await comImagensNaPasta(map, await dirname(await scenePath(destDir, file)))
    writes.push({ file, map: levado.map })
    if (levado.motivo !== undefined) semImagem.push({ cena: entry.name, motivo: levado.motivo })
  }
  await saveAdventureToDisk(destDir, { ...adventure, scenes }, writes)
  // Só importa ao exportar na própria pasta: as cenas de lá já são as de agora, e a troca velha voltaria por cima.
  await esquecerTrocas(destDir, marca, new Set(writes.map((write) => write.file)), new Set(scenes.map((entry) => entry.file)))
  await levarMidiaDaAventura(destDir, { personagens: adventure.personagens, mapas: writes.map((write) => write.map), tokens })
  return { semAbrir, semImagem }
}

/** De quem a pasta escolhida pode ser. Os ids são de MAPA: o da cena, a cópia do Duplicar divide com o original. */
interface QuemExporta {
  /** `null` = mapa sem aventura. */
  adventureId: string | null
  /** O mapa da raiz. */
  daRaiz: ReadonlySet<string>
  dasCenas: ReadonlySet<string>
}

/** O id do mapa da raiz da aventura: o da cena dela e o nome da pasta em `maps/`, que o diz mesmo com a cena sumida daqui. */
async function idsDaRaiz(adventure: Adventure, dir: string, mapas: AventuraParaExportar['mapas']): Promise<Set<string>> {
  const ids = new Set([baseName(dir)])
  const raiz = adventure.scenes.find((entry) => fileSegments(entry.file).length === 1)
  const map = raiz === undefined ? null : (mapas.get(raiz.id) ?? (await mapaDoDisco(dir, raiz)))
  if (map !== null) ids.add(map.id)
  return ids
}

/**
 * A pasta escolhida não tem mapa, ou o que tem é de quem exporta (a cópia de sempre no mesmo pendrive). Se não, lança
 * antes de gravar: exportar ali trocava calado o `map.json` e a lista de cenas de outra. A lista de cenas diz de quem a
 * pasta é; com outro id (o portal antigo ganha um a cada abertura) ou ilegível, quem diz é o mapa da raiz. Sem lista
 * (um app antigo exportava só a cena aberta), vale qualquer cena. O mapa que não abre conta como de outra.
 */
async function exigirPastaLivre(destDir: string, { adventureId, daRaiz, dasCenas }: QuemExporta): Promise<void> {
  const naPasta = await lerAventuraDaPasta(destDir)
  if (naPasta.estado === 'lida' && naPasta.adventure.id === adventureId) return
  const temMapa = await exists(await join(destDir, MAPA_DA_RAIZ))
  if (naPasta.estado === 'ausente' && !temMapa) return
  const mapa = temMapa ? await mapaDoDisco(destDir, { file: MAPA_DA_RAIZ }) : null
  if (mapa !== null && (daRaiz.has(mapa.id) || (naPasta.estado === 'ausente' && dasCenas.has(mapa.id)))) return
  throw new ErroQueEnsina(PASTA_COM_OUTRO_MAPA)
}

/** O que `exportAdventureFolder` grava por conta própria. O diário das trocas não vai: as cenas exportadas já as levam, e ele voltaria por cima. */
const GRAVADOS_A_PARTE: ReadonlySet<string> = new Set([MAPA_DA_RAIZ, ADVENTURE_FILE, ARQUIVO_DAS_TROCAS])
/** O que a pasta de uma aventura tem do app, além das cenas. */
const DO_APP: ReadonlySet<string> = new Set([PASTA_DE_MIDIA_DA_AVENTURA, ARQUIVO_DE_SONS, ARQUIVO_DA_BATALHA_SALVA, ARQUIVO_DAS_TENTATIVAS])

/** Sons, mídia, batalha guardada e imagens da pasta da aventura. A pasta fora de `maps/` pode ser a área de trabalho: dela só vai o que é do app. */
async function copiarRestoDaPasta(dir: string, destDir: string): Promise<void> {
  if (!(await exists(dir))) return
  const dentroDoApp = estaDentro(dir, await defaultMapsDir())
  for (const entry of await readDir(dir)) {
    if (!entry.name || GRAVADOS_A_PARTE.has(entry.name)) continue
    if (dentroDoApp || DO_APP.has(entry.name)) await copyEntry(entry, dir, destDir)
  }
}

function estaDentro(path: string, root: string): boolean {
  try {
    assertPathWithinRoot(path, root)
    return true
  } catch {
    return false
  }
}

async function mapaDoDisco(dir: string, entry: Pick<SceneEntry, 'file'>): Promise<MapData | null> {
  try {
    return deserializeMap(await readTextFile(await scenePath(dir, entry.file)))
  } catch {
    return null
  }
}

/**
 * Copia para `pasta` as imagens que o mapa usa e o aponta para elas. A que já não existe no disco fica com o caminho de
 * antes (aqui ela também não aparece); a que existe e não foi copiada também, e `motivo` diz por que a primeira não foi.
 */
async function comImagensNaPasta(map: MapData, pasta: string): Promise<{ map: MapData; motivo?: unknown }> {
  const copiadas = new Map<string, string>()
  const falhas: unknown[] = []
  const usados = new Set<string>()
  await ensureDir(pasta)
  for (const origem of imagensDoMapa(map)) {
    const nome = baseName(origem)
    // Duas imagens de pastas diferentes podem ter o mesmo nome (`background_original.png` da cena duplicada).
    const livre = usados.has(nome.toLowerCase()) ? `${usados.size}-${nome}` : nome
    const destino = await join(pasta, livre)
    if (samePath(origem, destino)) {
      usados.add(livre.toLowerCase())
      continue
    }
    try {
      if (!(await exists(origem))) continue
      await copyFile(origem, destino)
    } catch (erro) {
      falhas.push(erro)
      continue
    }
    usados.add(livre.toLowerCase())
    copiadas.set(origem, destino)
  }
  const levado = mapImagePaths(map, (path) => copiadas.get(path) ?? path)
  return falhas.length === 0 ? { map: levado } : { map: levado, motivo: falhas[0] ?? 'erro desconhecido' }
}

// ───────────────────────────────────────────────────────────────────────────
// Importar
// ───────────────────────────────────────────────────────────────────────────

/** O mapa importado: a pasta dele em `maps/` e o arquivo por onde ele abre. */
export interface MapaImportado {
  id: string
  path: string
}

interface PastaLida {
  /** O nome da pasta dela em `maps/`. */
  id: string
  nome: string
  /** O arquivo por onde ela abre, relativo à pasta. */
  arquivo: string
  /** O `map.json` da raiz; `null` = aventura com todas as cenas em `scenes/`. */
  raiz: MapData | null
}

async function lerPastaDoMapa(sourceDir: string, mapsDir: string): Promise<PastaLida> {
  await invoke('grant_fs_access', { path: sourceDir })
  const lida = await lerAventuraDaPasta(sourceDir)
  if (lida.estado === 'lida' && !lida.adventure.scenes.some((scene) => scene.file === MAPA_DA_RAIZ)) {
    const { adventure } = lida
    const inicial = adventure.scenes.find((scene) => scene.id === adventure.startSceneId) ?? adventure.scenes[0]
    return { id: await pastaDaAventura(adventure.id, mapsDir), nome: adventure.name, arquivo: inicial.file, raiz: null }
  }
  const map = deserializeMap(await readTextFile(await join(sourceDir, MAPA_DA_RAIZ)))
  return { id: map.id, nome: map.name, arquivo: MAPA_DA_RAIZ, raiz: map }
}

/**
 * A aventura sem mapa na raiz não diz o nome da pasta dela: é a daqui que tem o
 * mesmo id (a sala guardada é achada por ele, e duas pastas com o mesmo id
 * dividiriam a mesa) ou, sem nenhuma, uma com o id dela.
 */
async function pastaDaAventura(adventureId: string, mapsDir: string): Promise<string> {
  for (const entry of (await exists(mapsDir)) ? await readDir(mapsDir) : []) {
    if (!entry.isDirectory) continue
    const daqui = await lerAventuraDaPasta(await join(mapsDir, entry.name))
    if (daqui.estado === 'lida' && daqui.adventure.id === adventureId) return entry.name
  }
  // O id vem de um arquivo de fora: só vira nome de pasta se tiver cara de id.
  return /^[\w-]+$/.test(adventureId) ? adventureId : `adv_${crypto.randomUUID()}`
}

/**
 * O que há em `maps/` no lugar onde a pasta importada entraria: nada; um mapa
 * daqui; ou `so-imagens`, a pasta onde uma cena de outra aventura guarda o fundo
 * e as fichas dela, que a importação não pode trocar.
 */
export type LugarDoImportado = 'livre' | 'mapa' | 'so-imagens'

export async function conferirImportacao(sourceDir: string, mapsDir: string): Promise<{ nome: string; lugar: LugarDoImportado }> {
  const { id, nome } = await lerPastaDoMapa(sourceDir, mapsDir)
  const destDir = await join(mapsDir, id)
  if (!(await exists(destDir))) return { nome, lugar: 'livre' }
  const temMapa = (await exists(await join(destDir, MAPA_DA_RAIZ))) || (await exists(await join(destDir, ADVENTURE_FILE)))
  return { nome, lugar: temMapa ? 'mapa' : 'so-imagens' }
}

/** Traz a pasta para `maps/`, por cima do que houver no lugar dela: quem chama pergunta antes (`conferirImportacao`). */
export async function importMapFolder(sourceDir: string, appDataMapsDir: string): Promise<MapaImportado> {
  const { id, arquivo, raiz } = await lerPastaDoMapa(sourceDir, appDataMapsDir)

  const destDir = await join(appDataMapsDir, id)
  assertPathWithinRoot(destDir, appDataMapsDir)
  await invoke('grant_fs_access', { path: destDir })
  await ensureDir(destDir)

  const entries = await readDir(sourceDir)
  for (const entry of entries) {
    if (!entry.name) continue
    // A pasta irmã da mídia vem junto; quem a traz para `<appData>/midia` é a abertura (`openMapFileFirst`).
    await copyEntry(entry, sourceDir, destDir)
  }
  // As compras por salvar do mapa que saiu entrariam por cima do que veio. O ponto do Voltar no tempo as guarda.
  if (!entries.some((entry) => entry.name === ARQUIVO_DAS_TROCAS)) await apagarTrocas(destDir)

  // O `map.json` copiado acima ainda aponta para a pasta de onde veio (o
  // pendrive, a pasta do amigo). Reapontar para a pasta local é o que faz o
  // mapa importado abrir COM fundo e COM token; nada a reescrever quando as
  // imagens já são relativas ou moram fora da pasta do mapa.
  const rebased = raiz === null ? null : rebaseMapImagePaths(raiz, sourceDir, destDir)
  if (rebased !== null && rebased !== raiz) {
    await writeTextFileSafely(await join(destDir, MAPA_DA_RAIZ), serializeMap(rebased))
  }
  await apontarImagensQueVieram(destDir)

  return { id, path: await join(destDir, ...fileSegments(arquivo)) }
}

/** "Guardar como cópia": a pasta entra com id novo, como o Duplicar, e nada daqui muda. */
export async function importMapFolderAsCopy(sourceDir: string): Promise<MapaImportado> {
  await invoke('grant_fs_access', { path: sourceDir })
  const { id, path } = await duplicateMapFolder(sourceDir, baseName(sourceDir), 'com-a-mesa')
  await apontarImagensQueVieram(await mapDirFor(id))
  return { id, path }
}

/**
 * NOUTRO COMPUTADOR a pasta exportada tem outro endereço (o pendrive era `D:`,
 * aqui é `E:`), e cada mapa ainda aponta para o de lá. A imagem exportada mora
 * na pasta do `map.json` que a usa: a que veio nessa pasta, com o mesmo nome, é
 * ela. Cena que não abre fica como veio.
 */
async function apontarImagensQueVieram(destDir: string): Promise<void> {
  const lida = await lerAventuraDaPasta(destDir)
  const files = new Set([MAPA_DA_RAIZ, ...(lida.estado === 'lida' ? lida.adventure.scenes.map((scene) => scene.file) : [])])
  for (const file of files) {
    try {
      const path = await scenePath(destDir, file)
      if (!(await exists(path))) continue
      const content = await readTextFile(path)
      const map = deserializeMap(content)
      const vieram = await imagensQueVieram(map, file, await dirname(path))
      const apontado = mapImagePaths(map, (image) => vieram.get(image) ?? image)
      // Importar não é jogar: a cena guarda a hora do último salvar (`lib/mochila/horaDoSalvar.ts`).
      if (apontado !== map) await writeTextFileSafely(path, comHoraDoSalvar(serializeMap(apontado), await lastSaveMsOf(path, content)))
    } catch {
      // A cena ilegível não impede as outras de abrir com imagem.
    }
  }
}

/** Caminho de antes -> caminho daqui, das imagens do mapa `file` que estão em `pasta`. */
async function imagensQueVieram(map: MapData, file: string, pasta: string): Promise<Map<string, string>> {
  const vieram = new Map<string, string>()
  const pastaDaCena = fileSegments(file).slice(0, -1)
  for (const image of imagensDoMapa(map)) {
    const partes = fileSegments(image)
    // Fora da raiz, só a que morava na pasta desta cena: a de `maps/<id>` da outra máquina não veio, e o nome igual é de outra imagem.
    const mesmaPasta = pastaDaCena.every((parte, indice) => partes[partes.length - 1 - pastaDaCena.length + indice] === parte)
    if (!mesmaPasta) continue
    const aqui = await join(pasta, baseName(image))
    if (await exists(aqui)) vieram.set(image, aqui)
  }
  return vieram
}
