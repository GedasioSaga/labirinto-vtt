// `renameDoPlugin` só serve para saber se o plugin tem `rename` (`canRename`); quem renomeia é o `rename` abaixo.
import { rename as renameDoPlugin } from '@tauri-apps/plugin-fs'
// O catálogo da mesa também é lido na janela do Prelúdio, onde o disco passa pelos comandos dela.
import { writeTextFile, exists, readTextFile, remove, rename } from '../fsDaJanela'
import { gravarPelaPorta } from '../pontos/portaDasGravacoes'

/*
 * GRAVAÇÃO SEGURA do disco (saiu de `lib/mapFileIO.ts` na Fase 3 da
 * arrumação): rascunho `.tmp` + rename, com o plano B que devolve o conteúdo
 * anterior. `mapFileIO.ts` continua exportando `writeTextFileSafely`.
 */

/** Sufixo do arquivo de rascunho da gravação atômica (ver `writeTextFileSafely`). */
const TEMP_WRITE_SUFFIX = '.tmp'

/**
 * `rename` está disponível? A resposta fica guardada pela sessão porque a
 * própria PERGUNTA pode lançar: o binding vem de um módulo que nem sempre
 * expõe o nome (build antiga do plugin, dublê de teste parcial), e nesse caso
 * a leitura estoura em vez de devolver `undefined`. Sem o try/catch, a
 * gravação "segura" morreria exatamente onde ela mais importa.
 *
 * `null` = ainda não perguntado; `false` também é gravado aqui quando o
 * `rename` existe mas o runtime recusa (permissão `fs:allow-rename` ausente
 * na capability do app) — daí em diante vale o plano B, em vez de deixar o
 * usuário sem conseguir salvar. Recusa passageira (arquivo em uso) usa o plano
 * B só naquela gravação; ver `isPermanentRenameRefusal`.
 */
let renameUsable: boolean | null = null

function canRename(): boolean {
  if (renameUsable === null) {
    try {
      renameUsable = typeof renameDoPlugin === 'function'
    } catch {
      renameUsable = false
    }
  }
  return renameUsable
}

/** Apagar sobra de `.tmp` é higiene, não requisito: falha aqui não interessa. */
async function removeQuietly(path: string): Promise<void> {
  try {
    await remove(path)
  } catch {
    // A sobra some na próxima gravação bem-sucedida no mesmo caminho.
  }
}

/**
 * A recusa do `rename` é da ACL do Tauri (permissão ausente na capability)?
 * Só essa é permanente — o texto vem de `tauri/src/ipc/authority.rs`
 * ("fs.rename not allowed. Permissions associated with this command: ...").
 * Arquivo em uso por antivírus ou OneDrive (os error 32/5 no Windows) passa
 * sozinho: desligar a gravação atômica pela sessão inteira por causa dele
 * deixaria todo salvamento seguinte truncando o arquivo no lugar.
 */
function isPermanentRenameRefusal(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /\bnot allowed\b/.test(message)
}

/** O que havia no caminho antes do plano B escrever por cima. */
interface PreviousFile {
  /** `true` também quando não deu para saber — na dúvida, nunca apagar. */
  existed: boolean
  /** Conteúdo para devolver se a escrita falhar; `null` = nada a devolver. */
  content: string | null
}

async function snapshotBeforeWrite(path: string): Promise<PreviousFile> {
  let existed: boolean
  try {
    existed = await exists(path)
  } catch {
    return { existed: true, content: null }
  }
  if (!existed) return { existed: false, content: null }
  try {
    const content = await readTextFile(path)
    return { existed: true, content: content.length > 0 ? content : null }
  } catch {
    return { existed: true, content: null }
  }
}

export async function readIfExists(path: string): Promise<string | null> {
  try {
    if (!(await exists(path))) return null
    const content = await readTextFile(path)
    return content.length > 0 ? content : null
  } catch {
    return null
  }
}

/**
 * Grava texto SEM destruir o que já estava no caminho.
 *
 * `writeTextFile` trunca o arquivo e só então escreve: falhar no meio (disco
 * cheio, app morto, pendrive removido) deixava o `map.json` que estava salvo e
 * válido como um pedaço de JSON — o mapa antigo morria junto com a tentativa
 * de salvar o novo.
 *
 * Caminho principal: escreve num `.tmp` ao lado e renomeia por cima (o rename
 * do SO troca o conteúdo de uma vez, ou não troca nada). Plano B, quando
 * renomear não está disponível: guarda o conteúdo anterior em memória antes de
 * escrever e o devolve se a escrita falhar — protege contra a escrita que
 * falha, não contra o processo que morre no meio, mas é melhor que truncar.
 *
 * Passa pela porta da volta no tempo: com ela fechada, espera.
 */
export function writeTextFileSafely(path: string, data: string): Promise<void> {
  return gravarPelaPorta(() => gravarSemDestruir(path, data))
}

async function gravarSemDestruir(path: string, data: string): Promise<void> {
  if (canRename()) {
    const tempPath = `${path}${TEMP_WRITE_SUFFIX}`
    try {
      await writeTextFile(tempPath, data)
    } catch (error) {
      await removeQuietly(tempPath)
      throw error
    }
    try {
      await rename(tempPath, path)
      return
    } catch (error) {
      if (isPermanentRenameRefusal(error)) renameUsable = false
      await removeQuietly(tempPath)
    }
  }

  const previous = await snapshotBeforeWrite(path)
  try {
    await writeTextFile(path, data)
  } catch (error) {
    if (previous.content !== null) {
      // Devolver o conteúdo anterior é o que separa "não consegui salvar" de
      // "perdi o mapa que já estava salvo". Se nem isso der, o erro original
      // é o que interessa ao usuário — por isso o `catch` mudo só aqui.
      await writeTextFile(path, previous.content).catch(() => undefined)
    } else if (!previous.existed) {
      // Arquivo novo: o pedaço escrito apareceria na lista como mapa
      // danificado de um mapa que nunca chegou a ser salvo.
      await removeQuietly(path)
    }
    throw error
  }
}
