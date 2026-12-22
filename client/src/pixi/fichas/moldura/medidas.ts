import type { MolduraNaTela } from '../../../types/mapa/visualDasFichas'
import { TOKEN_FRAME_WIDTH } from '../../constants'

/**
 * AS MEDIDAS DA MOLDURA (22/12/2026, item 33): a foto encolhe para dentro do aro. Sem moldura, a conta do aro liso de sempre;
 * a frente H2 escreve a da moldura desenhada.
 */
export function raioDaFoto(raio: number, _moldura: MolduraNaTela | null): number {
  return Math.max(1, raio - TOKEN_FRAME_WIDTH)
}
