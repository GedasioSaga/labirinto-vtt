import type { JeitoDaFicha } from '../../types/mapa/diaDaFicha'
import type { VidaDaFicha } from '../../types/mapa/vida'

/**
 * A COR DO JEITO (rotina de NPC, R2.4): a cor de cada jeito e a cor da ficha com vida na tela do mestre, num lugar só
 * para o Acervo, o cartão do jeito e o mapa do mestre (`pixi/tokensRenderer.ts`). As cores são as do protótipo aprovado
 * (`docs/design/imersao/rotina/vida.js`, `JEITOS`; a "A cor diz o jeito" da legenda). Nada daqui vai à jogadora: a
 * ficha chega a ela sem o campo `vida` (`net/hostSession.vidaSecreta.test.ts`). Puro (muro `regras-puras`).
 */

/** A cor de cada jeito. */
export const COR_DO_JEITO: Readonly<Record<JeitoDaFicha, string>> = {
  guarda: '#b5493f',
  trabalhador: '#c98a3d',
  vendedor: '#8a66ad',
  morador: '#5f93a8',
  bicho: '#8d7a5c',
}

/** A cor que o mestre escolheu, ou a do jeito de base (o Acervo e o fantasma do arrastar). */
export function corOuDoJeito(cor: string | undefined, base: JeitoDaFicha): string {
  return cor ?? COR_DO_JEITO[base]
}

/** A cor da ficha com vida: a que o mestre escolheu para ela, ou a do jeito; `null` = sem cor nem jeito. */
export function corDaFicha(vida: VidaDaFicha): string | null {
  return vida.cor ?? (vida.jeito === undefined ? null : COR_DO_JEITO[vida.jeito])
}
