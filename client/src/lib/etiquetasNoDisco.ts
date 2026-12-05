import { exists, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { join } from '@tauri-apps/api/path'
import { lerCatalogoDeEtiquetas } from './batalha/conjuntoDeEtiquetas'
import { motivoDaFalhaDeDisco } from './foraDoApp'
import { ensureDir, writeTextFileSafely } from './mapFileIO'

/**
 * O CATÁLOGO DE ETIQUETAS DO MESTRE NO DISCO (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para
 * escolher"), junto da lista de condições criadas (`lib/condicoesNoDisco.ts`): um `etiquetas.json` na mesma pasta, ao
 * lado do `condicoes.json` e do arquivo das fichas.
 *
 *   <pasta>/etiquetas.json            { versao: 1, etiquetas: [...] }
 *   <pasta>/etiquetas.json.anterior   a versão de antes da última gravação
 *
 * As mesmas defesas, mais curtas: gravação segura, cópia do de antes, e toda mudança é ler-mudar-gravar numa fila por
 * pasta (vale sobre o disco de agora). O arquivo ilegível ou de versão mais nova NÃO é regravado por cima: a lista fica
 * vazia na tela, com o aviso, e o "Criar" não grava até ele ser consertado.
 */

export const ARQUIVO_DAS_ETIQUETAS = 'etiquetas.json'
const SUFIXO_ANTERIOR = '.anterior'
const VERSAO = 1

export interface EtiquetasLidas {
  etiquetas: string[]
  /** Frase pronta quando a leitura deu errado; `null` = leu limpo (ou não havia arquivo). */
  aviso: string | null
  /** `false` = há um arquivo que não foi lido; gravar agora passaria por cima dele. */
  podeGravar: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** O arquivo como texto: as etiquetas boas (`lerCatalogoDeEtiquetas`); outra coisa = `null`, e a versão maior = `'nova'`. */
export function etiquetasDoTexto(texto: string): string[] | null | 'nova' {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return null
  }
  if (!isRecord(bruto) || !Array.isArray(bruto.etiquetas)) return null
  if (typeof bruto.versao === 'number' && bruto.versao > VERSAO) return 'nova'
  return lerCatalogoDeEtiquetas(bruto.etiquetas)
}

export function serializarEtiquetas(etiquetas: readonly string[]): string {
  return `${JSON.stringify({ versao: VERSAO, etiquetas }, null, 2)}\n`
}

async function lerAgora(pasta: string): Promise<EtiquetasLidas & { legivel: boolean }> {
  try {
    const caminho = await join(pasta, ARQUIVO_DAS_ETIQUETAS)
    if (!(await exists(caminho))) return { etiquetas: [], aviso: null, podeGravar: true, legivel: false }
    const lidas = etiquetasDoTexto(await readTextFile(caminho))
    if (lidas === 'nova') return { etiquetas: [], aviso: 'O catálogo de etiquetas desta pasta foi gravado por uma versão mais nova do app: atualize para usá-lo.', podeGravar: false, legivel: false }
    if (lidas === null) return { etiquetas: [], aviso: `O catálogo de etiquetas desta pasta (${ARQUIVO_DAS_ETIQUETAS}) está ilegível: as criadas não aparecem, e nenhuma nova é gravada por cima dele.`, podeGravar: false, legivel: false }
    return { etiquetas: lidas, aviso: null, podeGravar: true, legivel: true }
  } catch (erro) {
    return { etiquetas: [], aviso: `Não foi possível ler o catálogo de etiquetas desta pasta: ${motivoDaFalhaDeDisco(erro)}.`, podeGravar: false, legivel: false }
  }
}

/** Uma cadeia por pasta: a próxima operação só começa quando a anterior terminou (deu certo ou não). */
const filas = new Map<string, Promise<unknown>>()

function naFila<T>(pasta: string, operacao: () => Promise<T>): Promise<T> {
  const resultado = (filas.get(pasta) ?? Promise.resolve()).then(operacao)
  const fim = resultado.catch(() => undefined)
  filas.set(pasta, fim)
  void fim.then(() => {
    if (filas.get(pasta) === fim) filas.delete(pasta)
  })
  return resultado
}

/** Lê o catálogo da pasta. Nunca lança: o erro vira `aviso`, e `podeGravar: false` barra quem grava. */
export function lerEtiquetasDaPasta(pasta: string): Promise<EtiquetasLidas> {
  return naFila(pasta, async () => {
    const { etiquetas, aviso, podeGravar } = await lerAgora(pasta)
    return { etiquetas, aviso, podeGravar }
  })
}

/**
 * Lê, muda e grava numa ida só: `mudar` recebe o que está no disco agora e devolve a lista nova (a mesma = nada a
 * gravar). Devolve o que ficou no disco. Lança com a frase pronta quando o disco recusa ou o arquivo não foi lido.
 */
export function mudarEtiquetasDaPasta(pasta: string, mudar: (etiquetas: readonly string[]) => readonly string[]): Promise<EtiquetasLidas> {
  return naFila(pasta, async () => {
    const lidas = await lerAgora(pasta)
    if (!lidas.podeGravar) throw new Error(lidas.aviso ?? 'Não foi possível ler o catálogo de etiquetas desta pasta.')
    const novas = mudar(lidas.etiquetas)
    if (novas === lidas.etiquetas) return { etiquetas: lidas.etiquetas, aviso: null, podeGravar: true }
    try {
      await ensureDir(pasta)
      const caminho = await join(pasta, ARQUIVO_DAS_ETIQUETAS)
      if (lidas.legivel) {
        try {
          await writeTextFile(`${caminho}${SUFIXO_ANTERIOR}`, await readTextFile(caminho))
        } catch {
          // Sem cópia desta vez; a gravação segura logo abaixo continua valendo.
        }
      }
      await writeTextFileSafely(caminho, serializarEtiquetas(novas))
    } catch (erro) {
      throw new Error(`Não foi possível gravar o catálogo de etiquetas na pasta: ${motivoDaFalhaDeDisco(erro)}.`)
    }
    return { etiquetas: [...novas], aviso: null, podeGravar: true }
  })
}
