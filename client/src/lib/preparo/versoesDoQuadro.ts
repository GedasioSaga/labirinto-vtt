import { join } from '@tauri-apps/api/path'
import { FEATURES, type FeatureFlags } from '../features'
import { motivoDaFalhaDeDisco } from '../foraDoApp'
import { exists, readDir, readTextFile, remove } from '../fsDaJanela'
import { ensureDir, writeTextFileSafely } from '../mapFileIO'
import { idDoPreparoValido, pastaDoPreparo } from './disco'
import { hashDoQuadro } from './importar/reimportar'
import { ehRegistro } from './molde'
import { ARQUIVO_DA_VERSAO, type VersaoDoQuadro } from './tipos'

/**
 * AS VERSÕES DE UM QUADRO, para o mestre voltar atrás: o quadro se salva
 * sozinho e o Ctrl+Z morre quando ele sai da tela.
 *
 *   <appData>/preparo/versoes/<quadroId>/<quando>-<hash>.json.anterior
 *
 * - Um arquivo por versão, só com o desenho. O nome, a campanha, a sessão e a
 *   Lixeira são do quadro de agora, e as imagens continuam uma vez só em `midia/`.
 * - Pasta própria: `listarNoPreparo('quadros')` não vê nenhuma. O quadro na
 *   Lixeira só ganha uma marca, e por isso guarda as versões dele.
 * - O fim `.anterior` NÃO é enfeite: é ele que deixa as versões fora da cópia do
 *   Google Drive (`fica_de_fora`, em `desktop/src-tauri/src/preludio/plano.rs`),
 *   que leva preparo/ inteiro e cresceria até 10 vezes a cada quadro.
 * - O nome leva a hora em milissegundos, com zeros na frente (a ordem do nome é a
 *   do tempo), e o começo do hash do desenho: o mesmo desenho não ocupa dois lugares.
 */

export const VERSOES_POR_QUADRO = 10

const PASTA_DAS_VERSOES = 'versoes'
const FIM_DO_NOME = '.json.anterior'
const CASAS_DA_HORA = 15
const LETRAS_DO_HASH = 16
const NOME_DA_VERSAO = /^(\d{15})-([0-9a-f]{16})\.json\.anterior$/

export interface VersaoGuardada {
  /** O nome do arquivo: é por ele que se pede a versão. */
  readonly arquivo: string
  /** Quando foi guardada (ms). */
  readonly quando: number
}

interface VersaoNaPasta extends VersaoGuardada {
  readonly hash: string
}

function versaoDoNome(arquivo: string): VersaoNaPasta | null {
  const partes = NOME_DA_VERSAO.exec(arquivo)
  return partes === null ? null : { arquivo, quando: Number(partes[1]), hash: partes[2] }
}

async function pastaDasVersoes(id: string, flags: Readonly<FeatureFlags>): Promise<string> {
  if (!idDoPreparoValido(id)) throw new Error(`"${id}" não serve de nome de quadro`)
  return join(await pastaDoPreparo(flags), PASTA_DAS_VERSOES, id)
}

/** Da mais nova para a mais velha. */
async function naPasta(pasta: string): Promise<VersaoNaPasta[]> {
  if (!(await exists(pasta))) return []
  const entradas = await readDir(pasta)
  return entradas.flatMap((entrada) => (entrada.isFile ? (versaoDoNome(entrada.name) ?? []) : [])).sort((a, b) => b.quando - a.quando)
}

export async function listarVersoes(id: string, flags: Readonly<FeatureFlags> = FEATURES): Promise<VersaoGuardada[]> {
  return (await naPasta(await pastaDasVersoes(id, flags))).map(({ arquivo, quando }) => ({ arquivo, quando }))
}

/**
 * Guarda o desenho como a versão mais nova e fica com as `VERSOES_POR_QUADRO`
 * últimas. O desenho que já estava na lista sobe para o alto. Lança se o disco
 * recusar: quem vai gravar por cima precisa saber. O quadro sem desenho (`null`)
 * não tem o que guardar.
 */
export async function guardarVersao(id: string, tldraw: unknown, flags: Readonly<FeatureFlags> = FEATURES): Promise<void> {
  if (tldraw === null || tldraw === undefined) return
  const pasta = await pastaDasVersoes(id, flags)
  const hash = (await hashDoQuadro({ formato: ARQUIVO_DA_VERSAO.formato, nome: '', tldraw })).slice(0, LETRAS_DO_HASH)
  const antes = await naPasta(pasta)
  // O relógio do PC pode ter voltado, e duas podem cair no mesmo milissegundo: a nova é sempre a mais nova.
  const quando = Math.max(Date.now(), (antes[0]?.quando ?? 0) + 1)
  const texto = JSON.stringify(ARQUIVO_DA_VERSAO.molde.gravar({ formato: ARQUIVO_DA_VERSAO.formato, tldraw }))
  try {
    await ensureDir(pasta)
    await writeTextFileSafely(await join(pasta, `${String(quando).padStart(CASAS_DA_HORA, '0')}-${hash}${FIM_DO_NOME}`), texto)
  } catch (erro) {
    throw new Error(`Não deu para guardar a versão deste quadro: ${motivoDaFalhaDeDisco(erro)}.`)
  }
  // Só depois de a nova estar no disco. O que não sair agora sai na próxima.
  const sobram = [...antes.filter((versao) => versao.hash === hash), ...antes.filter((versao) => versao.hash !== hash).slice(VERSOES_POR_QUADRO - 1)]
  for (const { arquivo } of sobram) await remove(await join(pasta, arquivo)).catch(() => undefined)
}

/** O desenho de uma versão da lista; `null` = o arquivo sumiu, está danificado ou é de um formato mais novo. */
export async function lerVersao(id: string, arquivo: string, flags: Readonly<FeatureFlags> = FEATURES): Promise<VersaoDoQuadro | null> {
  if (versaoDoNome(arquivo) === null) return null
  try {
    const lida = ARQUIVO_DA_VERSAO.molde.ler(JSON.parse(await readTextFile(await join(await pastaDasVersoes(id, flags), arquivo))), '')
    return lida.ok && lida.valor.formato <= ARQUIVO_DA_VERSAO.formato && ehRegistro(lida.valor.tldraw) ? lida.valor : null
  } catch {
    return null
  }
}
