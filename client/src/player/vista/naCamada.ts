/** Camada do quadro que lança: avisa uma vez e segue (saiu do `PlayerView.tsx`, Fase 3). */
import { criarAvisoUnico, mensagemDoErro } from '../../pixi/consertoDoQuadro'

/** O aviso de camada que falhou, uma vez por camada e mensagem (o erro que se repete a cada mudança não enche o console). */
export const avisarCamadaQueFalhou = criarAvisoUnico()

/**
 * QUADRO PELA METADE (0.6.32): uma camada que lança ao se refazer não leva as de cima junto.
 * O aviso sai uma vez; a próxima mudança tenta de novo.
 */
export function naCamada(nome: string, refazer: () => void): void {
  try {
    refazer()
  } catch (erro) {
    avisarCamadaQueFalhou(`${nome}|${mensagemDoErro(erro)}`, `[jogador] a camada "${nome}" falhou ao se refazer; as outras seguem`, erro)
  }
}
