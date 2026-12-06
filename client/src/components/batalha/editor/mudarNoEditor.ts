import type { MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import type { CartaoDaFicha } from '../../../lib/personagem'

/**
 * Como uma linha muda a mecânica no editor novo: a mecânica inteira de novo e,
 * se a troca tirou alguma peça, o aviso que sobe com o Desfazer. `comOCartao` (M3b, o tipo Carregada da forma) muda junto,
 * no mesmo passo, o que mora fora da mecânica (os requisitos): duas gravações seguidas partiriam do mesmo cartão e a
 * segunda apagaria a primeira.
 */
export type MudarNoEditor = (mecanica: MecanicaV1, aviso?: string, comOCartao?: (cartao: CartaoDaFicha) => CartaoDaFicha) => void
