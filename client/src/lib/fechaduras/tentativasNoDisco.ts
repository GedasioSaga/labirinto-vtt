import { exists, readTextFile, stat } from '@tauri-apps/plugin-fs'
import { join } from '@tauri-apps/api/path'
import { lugarDaAventura, assinarLugarDaAventura } from '../../stores/batalhaSalvaNaMesa'
import { ligarTentativasAoDisco } from '../../stores/tentativasNasFechadurasStore'
import { writeTextFileSafely } from '../mapFileIO'
import { ARQUIVO_DAS_TENTATIVAS, tentativasDoTexto, textoDasTentativas, type TentativaNaFechadura } from './tentativas'

/**
 * AS TENTATIVAS NAS FECHADURAS NO DISCO (G3, PLANO das fechaduras): o arquivo
 * `tentativas-nas-fechaduras.json` na pasta da aventura, gravado pela escrita
 * segura de sempre (`writeTextFileSafely`). O arquivo ilegível ou de versão
 * mais nova não é lido nem regravado por cima: a lista desta sessão fica na
 * memória e o mestre é avisado uma vez (`aoFalhar`).
 */

/** 200 linhas curtas cabem em bem menos; acima disto não é o arquivo do app. */
const TENTATIVAS_MAX_BYTES = 1024 * 1024

async function caminho(pasta: string): Promise<string> {
  return join(pasta, ARQUIVO_DAS_TENTATIVAS)
}

/** `null` = a pasta não tem a lista. Lança no arquivo ilegível: quem chama não grava por cima. */
export async function lerTentativasDoDisco(pasta: string): Promise<TentativaNaFechadura[] | null> {
  const arquivo = await caminho(pasta)
  if (!(await exists(arquivo))) return null
  if ((await stat(arquivo)).size > TENTATIVAS_MAX_BYTES) throw new Error('A lista de tentativas desta aventura é grande demais para ser do app.')
  const lista = tentativasDoTexto(await readTextFile(arquivo))
  if (lista === null) throw new Error('A lista de tentativas desta aventura está ilegível ou é de uma versão mais nova do app.')
  return lista
}

export async function gravarTentativasNoDisco(pasta: string, lista: readonly TentativaNaFechadura[]): Promise<void> {
  await writeTextFileSafely(await caminho(pasta), textoDasTentativas(lista))
}

/** Liga a lista à pasta da aventura aberta (o App chama uma vez, só no Tauri). Devolve o desligar. */
export function seguirAPastaDasTentativas(aoFalhar: (acao: string, erro: unknown) => void): () => void {
  return ligarTentativasAoDisco({
    // Só a aventura: o mapa solto não tem aventura, e a lista dele fica na memória.
    lugar: () => {
      const lugar = lugarDaAventura(null)
      return lugar === null ? null : { pasta: lugar.pasta, mesaId: lugar.mesaId }
    },
    assinarLugar: assinarLugarDaAventura,
    disco: { ler: lerTentativasDoDisco, gravar: gravarTentativasNoDisco },
    aoFalhar,
  })
}
