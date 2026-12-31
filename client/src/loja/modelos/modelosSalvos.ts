/**
 * OS MODELOS DE LOJA (30/12/2026): a loja montada que o mestre guarda para usar em outra cena. É do APP, como "Meus conjuntos"
 * (`conjuntos/conjuntosSalvos.ts`), com as mesmas defesas:
 *
 *   <appData>/lojas/modelos.json   índice: a versão e os modelos
 *
 * O ilegível vai para o lado (`.invalido`) antes de a lista recomeçar; leitura que falha não deixa gravar por cima; cada gravação tira cópia
 * (`.anterior`) e passa pela fila.
 */
import { appDataDir, join } from '@tauri-apps/api/path'
import { exists, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { isRecord } from '../../lib/fio/validar'
import { lerLojaDoArquivo } from '../../lib/loja'
import { ensureDir, writeTextFileSafely } from '../../lib/mapFileIO'
import { lerVitrineDoArquivo } from '../../regras/loja/leitura'
import type { LojaDoMestre } from '../../types/mapa/loja'

const PASTA = 'lojas'
const ARQUIVO = 'modelos.json'
const VERSAO = 1
export const MODELOS_MAX = 20
export const NOME_DO_MODELO_MAX = 30
const FORMA_DO_ID = /^[A-Za-z0-9_-]{1,80}$/

export interface ModeloDeLoja {
  id: string
  nome: string
  loja: LojaDoMestre
}
export interface ModelosLidos {
  modelos: ModeloDeLoja[]
  aviso: string | null
  /** `false` = gravar passaria por cima do que não se leu. */
  lido: boolean
}

const AVISO = 'Não foi possível ler as suas lojas guardadas'
export const MODELOS_NAO_LIDOS = `${AVISO}, então nada foi gravado para não apagar o que está lá. Feche e abra o app de novo.`

/** Passa pelos mesmos leitores do mapa: a loja guardada é a que o mapa aceitaria. O dia em que o estoque renovou e o livro (dívidas, amizade, caixa) são de cada loja, e não vão junto. */
export function modeloLido(valor: unknown): ModeloDeLoja | null {
  if (!isRecord(valor) || !isRecord(valor.loja) || typeof valor.id !== 'string' || !FORMA_DO_ID.test(valor.id) || typeof valor.nome !== 'string') return null
  const nome = valor.nome.trim().slice(0, NOME_DO_MODELO_MAX)
  if (nome === '') return null
  const { renovouNoDia: _dia, livro: _livro, ...vitrine } = lerVitrineDoArquivo(valor.loja.vitrine) ?? {}
  return { id: valor.id, nome, loja: { nome: typeof valor.loja.nome === 'string' ? valor.loja.nome : '', itens: lerLojaDoArquivo(valor.loja.itens) ?? [], vitrine } }
}

export function modelosDoTexto(texto: string): { modelos: ModeloDeLoja[]; versao: number } | null {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return null
  }
  if (!isRecord(bruto) || !Array.isArray(bruto.modelos)) return null
  const modelos = bruto.modelos.map(modeloLido).filter((modelo): modelo is ModeloDeLoja => modelo !== null)
  return { modelos: [...new Map(modelos.map((modelo) => [modelo.id, modelo])).values()].slice(0, MODELOS_MAX), versao: typeof bruto.versao === 'number' ? bruto.versao : VERSAO }
}

const motivo = (causa: unknown): string => (causa instanceof Error ? causa.message : String(causa))
const naPasta = async (arquivo: string): Promise<string> => join(await appDataDir(), PASTA, arquivo)

/** Nunca lança: o erro vira `aviso`, e `lido: false` barra quem grava. */
export async function lerModelos(): Promise<ModelosLidos> {
  let texto: string
  try {
    const caminho = await naPasta(ARQUIVO)
    if (!(await exists(caminho))) return { modelos: [], aviso: null, lido: true }
    texto = await readTextFile(caminho)
  } catch (erro) {
    return { modelos: [], aviso: `${AVISO}: ${motivo(erro)}.`, lido: false }
  }
  const indice = modelosDoTexto(texto)
  if (indice !== null) return { modelos: indice.modelos, aviso: indice.versao > VERSAO ? 'As lojas guardadas são de uma versão mais nova do app. Dá para usar, mas não para mudar: atualize o app.' : null, lido: indice.versao <= VERSAO }
  try {
    await writeTextFile(await naPasta(`${ARQUIVO}.invalido`), texto)
  } catch {
    // Sem a cópia, a lista não recomeça: gravar agora passaria por cima do único exemplar.
    return { modelos: [], aviso: `${AVISO}: o arquivo estava ilegível e não deu para guardar uma cópia dele.`, lido: false }
  }
  return { modelos: [], aviso: `${AVISO}: o arquivo estava ilegível. A lista começa vazia, e o antigo ficou guardado como ${ARQUIVO}.invalido, na mesma pasta.`, lido: true }
}

let fila: Promise<void> = Promise.resolve()

/** Grava a lista inteira, uma gravação depois da outra. Lança com a frase pronta. */
export function gravarModelos(modelos: readonly ModeloDeLoja[]): Promise<void> {
  const gravacao = fila.then(async () => {
    try {
      const caminho = await naPasta(ARQUIVO)
      await ensureDir(await join(await appDataDir(), PASTA))
      if (await exists(caminho)) await writeTextFile(await naPasta(`${ARQUIVO}.anterior`), await readTextFile(caminho))
      await writeTextFileSafely(caminho, `${JSON.stringify({ versao: VERSAO, modelos }, null, 2)}\n`)
    } catch (erro) {
      throw new Error(`Não foi possível guardar a loja: ${motivo(erro)}.`)
    }
  })
  fila = gravacao.then(
    () => undefined,
    () => undefined,
  )
  return gravacao
}
