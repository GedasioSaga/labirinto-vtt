import { temPonteDoApp } from '../lib/foraDoApp'
import { defaultMapsDir } from '../lib/mapFileIO'
import { chaveDoMapa } from '../lib/pastasDeMapas'
import { useToastStore } from '../stores/toastStore'

const MAPA_DE_FORA =
  'Este mapa está fora da pasta do Labirinto, então não entra nas datas de Voltar no tempo. Para ele entrar, abra por Arquivo > Importar mapa (pasta)…'

let jaAvisou = false

/**
 * VOLTAR NO TEMPO só guarda o que está na pasta do programa. Quem abre um mapa de
 * outro lugar fica sabendo, uma vez por abertura do app. Nunca lança: é só um aviso,
 * e o mapa já abriu.
 */
export async function avisarMapaDeFora(caminho: string): Promise<void> {
  if (jaAvisou || !temPonteDoApp()) return
  const pasta = await defaultMapsDir().catch(() => null)
  if (pasta === null || jaAvisou || chaveDoMapa(caminho, pasta) !== null) return
  jaAvisou = true
  useToastStore.getState().push('instrucao', MAPA_DE_FORA)
}
