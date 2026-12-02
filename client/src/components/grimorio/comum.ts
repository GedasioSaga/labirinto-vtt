import { theme } from '../../theme'

/*
 * Peças que os primitivos do Grimório dividem. Os tempos moram aqui porque o JS
 * precisa saber quando a animação de saída do CSS (grimorio.css) termina para
 * desmontar o elemento: os números são os mesmos dos dois lados.
 */

/**
 * `.gr-pop.gr-sai` e `.gr-anima.gr-sai` (transição de 120 ms). Transição, e não
 * keyframe: reabrir no meio da saída volta do ponto em que estava, sem piscar.
 */
export const SAIDA_DO_POP_MS = 120
/** `.gr-dlg-fundo.gr-sai` (gr-fade-sai, 140 ms). */
export const SAIDA_DO_DIALOGO_MS = 140
/** `.gr-balao` some na mesma transição de opacidade com que aparece. */
export const SAIDA_DO_BALAO_MS = 140
/** `.gr-torrada.gr-sai` (150 ms) mais a folga do protótipo; 130 com movimento reduzido. */
export const SAIDA_DA_TORRADA_MS = 160
export const SAIDA_DA_TORRADA_REDUZIDA_MS = 130
/** Espera do primeiro balão ao pairar: o mesmo número do `.lb-tip` de hoje. */
export const ESPERA_DO_BALAO_MS = Number.parseInt(theme.motion.tipDelay, 10)
/** Depois que um balão some, o vizinho que abrir dentro deste prazo aparece na hora. */
export const BALAO_QUENTE_MS = 600

const FOCAVEIS =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/**
 * O que o Tab alcança dentro de um diálogo ou pop, na ordem do documento. A
 * ordem é refeita à mão porque com uma lista de seletores o jsdom devolve por
 * seletor, e não pela posição no documento como o navegador.
 */
export function focaveisEm(raiz: ParentNode): HTMLElement[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>(FOCAVEIS)).sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
}

/* Os três moram num módulo neutro, que a tela do jogador alcança sem trazer o Grimório. */
export { andarPelosRadios, classes, movimentoReduzido } from '../../lib/primitivosDaTela'
