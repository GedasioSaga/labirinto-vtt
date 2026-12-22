/**
 * IMPORTAR MAPA PRONTO (`.dd2vtt` e `.uvtt`; 22/12/2026, item 27): escolhe o arquivo, grava o mapa em `maps/` e diz por onde
 * abrir. A pasta do mapa só nasce depois de o arquivo ser lido e aceito: o recusado não deixa nada no disco.
 */
import { invoke } from '@tauri-apps/api/core'
import { dirname } from '@tauri-apps/api/path'
import { open } from '@tauri-apps/plugin-dialog'
import { readTextFile, stat } from '@tauri-apps/plugin-fs'
import { importBackgroundBytes, MAX_BACKGROUND_SIDE } from '../imageImport'
import { mapDirFor, sanitizeMapName, saveMapToAppData } from '../mapFileIO'
import { lerUvtt, type MapaUvtt } from './lerUvtt'
import { mapaDoUvtt, resumoDoImportado } from './mapaDoUvtt'

export type MapaProntoImportado =
  | { readonly ok: true; readonly id: string; readonly caminho: string; /** A frase do aviso: o que veio. */ readonly resumo: string }
  | { readonly ok: false; readonly erro: string }

const MEGA = 1024 * 1024
const ARQUIVO_MAX_MB = 200
const IMAGEM_ESTRAGADA = 'A imagem deste arquivo está estragada e não abre. Exporte o mapa de novo.'

/**
 * O lado maior da imagem gravada: o maior múltiplo do número de casas que cabe no teto do fundo. Assim a casa tem um número
 * inteiro de px, e a grade não escorrega em relação ao desenho.
 */
function tetoDaImagem({ largura, altura }: Pick<MapaUvtt, 'largura' | 'altura'>): number {
  const lado = Math.max(largura, altura)
  return Number.isInteger(largura) && Number.isInteger(altura) ? lado * Math.floor(MAX_BACKGROUND_SIDE / lado) : MAX_BACKGROUND_SIDE
}

/** A imagem que o navegador não consegue abrir. O resto (disco cheio, pasta presa) sobe para quem chamou. */
const naoAbreComoImagem = (err: unknown): boolean => err instanceof DOMException && (err.name === 'InvalidStateError' || err.name === 'EncodingError')

/** `null` = a pessoa fechou o seletor. */
export async function importarUvtt(): Promise<MapaProntoImportado | null> {
  const arquivo = await open({ multiple: false, title: 'Escolher o mapa pronto', filters: [{ name: 'Mapa pronto (.dd2vtt, .uvtt)', extensions: ['dd2vtt', 'uvtt', 'df2vtt'] }] })
  if (typeof arquivo !== 'string') return null

  await invoke('grant_fs_access', { path: await dirname(arquivo) })
  const { size } = await stat(arquivo)
  if (size > ARQUIVO_MAX_MB * MEGA) return { ok: false, erro: `Este arquivo tem ${Math.ceil(size / MEGA)} MB. O limite é ${ARQUIVO_MAX_MB} MB.` }

  const lido = lerUvtt(await readTextFile(arquivo))
  if (!lido.ok) return lido
  const { mapa: uvtt } = lido

  const id = `map_${crypto.randomUUID()}`
  const nomeDoArquivo = arquivo.split(/[\\/]/).pop() ?? ''
  const ponto = nomeDoArquivo.lastIndexOf('.')
  let imagem: Awaited<ReturnType<typeof importBackgroundBytes>>
  try {
    imagem = await importBackgroundBytes(uvtt.imagem, uvtt.extensao, await mapDirFor(id), tetoDaImagem(uvtt))
  } catch (err) {
    if (naoAbreComoImagem(err)) return { ok: false, erro: IMAGEM_ESTRAGADA }
    throw err
  }
  const mapa = mapaDoUvtt(uvtt, {
    id,
    nome: sanitizeMapName(nomeDoArquivo.slice(0, ponto === -1 ? undefined : ponto)),
    fundoSrc: imagem.destPath,
    larguraDaImagem: imagem.width,
    passagemAberta: nomeDoArquivo.toLowerCase().endsWith('.dd2vtt') ? 'janela' : 'porta',
    novoId: () => crypto.randomUUID(),
  })
  return { ok: true, id, caminho: await saveMapToAppData(mapa), resumo: resumoDoImportado(mapa, uvtt.ignorados) }
}
