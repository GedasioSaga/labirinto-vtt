import type { ContextoDoTeclado } from '../teclado'

/**
 * AS PARADAS DO ARRASTO DA FICHA NO TECLADO (22/12/2026, item 30): a tecla que pousa ou tira uma parada no meio do arrasto,
 * antes de todas as outras (o Espaço, que fora daqui move a câmera, e o Esc, que cancela o arrasto). `true` = a tecla era
 * dela. NEUTRO até a frente F encher: nenhuma tecla é.
 */
export function paradaPeloTeclado(_ctx: Pick<ContextoDoTeclado, 'gesto' | 'laserPointer'>, _event: KeyboardEvent): boolean {
  return false
}
