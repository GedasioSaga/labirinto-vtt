import { portaDoTauri } from '../lib/atualizacao'
import { criarPonto, desistirDaVolta, ErroDosPontos, lerDoPonto, pontosNoDrive, prepararVolta, type CodigoDoErroDosPontos, type PontoNoDrive } from '../lib/pontos/ponteDosPontos'
import { fecharAsGravacoes } from '../lib/pontos/portaDasGravacoes'
import { preludioDeixaFechar, preludioTemPendencia } from '../preludio/aoFechar'
import { fichasQueOLobbyRecusaria, gravarMudadasDaVolta, pausarLobbyParaVoltar } from '../servicos/nuvem'
import { CLOSE_DIALOG_MAX_WAIT_MS } from './ajudantesDoEditor'
import { vigiarAMesa } from './vigiaDaMesa'
import type { PortasDaVolta } from './voltarNoTempoDoApp'

/**
 * As portas de verdade da volta no tempo (`voltarNoTempoDoApp.ts`). Só liga cada
 * passo a quem o faz; a pergunta de trabalho não salvo vem de quem conhece o mapa
 * aberto (`arquivoDoEditor.tsx`).
 */

/** O `relaunch` derruba o processo em instantes: passado isto com o app aberto, o reinício não vem. */
const PRAZO_DO_REINICIO_MS = 20_000

export function portasDaVolta(perguntarDoMapa: PortasDaVolta['perguntarDoMapa']): PortasDaVolta {
  /** O disco recusou o Prelúdio e o mestre mandou seguir assim mesmo: não é mudança do meio, e não pode cancelar toda volta. */
  let preludioJaDevia = false
  return {
    salaAberta: portaDoTauri.salaAberta,
    perguntarDoMapa,
    vigiarAMesa: () => vigiarAMesa({ salaAberta: portaDoTauri.salaAberta, preludioDeve: async () => !preludioJaDevia && (await preludioTemPendencia()) }),
    preludioDeixa: async () => {
      const deixa = await preludioDeixaFechar({ esperaMaximaMs: CLOSE_DIALOG_MAX_WAIT_MS })
      preludioJaDevia = deixa && (await preludioTemPendencia())
      return deixa
    },
    lerDoPonto,
    fichasRecusadas: fichasQueOLobbyRecusaria,
    pausarLobby: pausarLobbyParaVoltar,
    segurarGravacoes: fecharAsGravacoes,
    criarPonto: () => criarPonto('antes-de-restaurar'),
    gravarMudadas: gravarMudadasDaVolta,
    prepararVolta,
    desistirDaVolta,
    reiniciar: portaDoTauri.reiniciar,
    prazoDoReinicio: () => new Promise((passou) => setTimeout(passou, PRAZO_DO_REINICIO_MS)),
  }
}

/** Sem conta, sem o cliente do Google na build ou num app sem o comando, o Drive não existe para esta tela. */
const SEM_DRIVE: ReadonlySet<CodigoDoErroDosPontos> = new Set<CodigoDoErroDosPontos>(['sem_conta', 'sem_credenciais_na_build', 'sem_ponte'])

export async function datasNoDrive(): Promise<PontoNoDrive[]> {
  try {
    return await pontosNoDrive()
  } catch (erro) {
    if (erro instanceof ErroDosPontos && SEM_DRIVE.has(erro.codigo)) return []
    throw erro
  }
}
