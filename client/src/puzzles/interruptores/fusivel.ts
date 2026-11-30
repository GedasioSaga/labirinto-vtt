/**
 * O FUSÍVEL QUE FALTA NO PAINEL DE LAMPIÕES (29/11, 2ª leva): o mesmo molde do
 * fusível dos fios (a6ce01fa), com a peça própria do painel: um fusível de rosca
 * (porcelana com a tampa de metal e a janelinha de mica), numa caixa à direita
 * da chapa, ligada a ela por um conduíte. Sem ele o painel fica sem força: os
 * lampiões apagados e o motor recusa as puxadas. O item é o mesmo para o mesmo
 * metal em todos os painéis de lampiões (não serve no painel de fios, cujo
 * fusível é o de vidro). O encaixe mora em `puzzle.encaixes`, com o id da peça
 * que falta, como nos fios; uma vez posto, fica.
 */
import { ENCAIXE_DA_PECA_QUE_FALTA } from '../deslizantes/deslizantes'
import { TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_MIN } from '../tipos'
import type { EncaixeDoPuzzle, InterruptoresDoPuzzle, PecaQueFaltaNaVista, ProgressoDoPuzzle, Puzzle } from '../tipos'
import { ALTURA_DO_QUADRO, LARGURA_DO_QUADRO, geometriaDoPainel, type Caixa } from './arte'
import { interruptoresDoPuzzle } from './interruptores'

type EncaixeDePeca = Extract<EncaixeDoPuzzle, { jeito: 'peca' }>

/** A caixa do fusível no quadro (1600 x 1000): na folga à direita da chapa (pelo menos 130), no meio da altura. */
export const LARGURA_DA_CAIXA_DO_FUSIVEL = 84
export const ALTURA_DA_CAIXA_DO_FUSIVEL = 120
const VAO_ATE_A_CHAPA = 22

export function caixaDoFusivel(placa: Caixa): Caixa {
  return {
    x: placa.x + placa.largura + VAO_ATE_A_CHAPA,
    y: placa.y + placa.altura / 2 - ALTURA_DA_CAIXA_DO_FUSIVEL / 2,
    largura: LARGURA_DA_CAIXA_DO_FUSIVEL,
    altura: ALTURA_DA_CAIXA_DO_FUSIVEL,
  }
}

/** O id do item: o mesmo fusível de rosca para o mesmo metal em todos os painéis de lampiões. */
export function idDoItemDoFusivelDoPainel(interruptores: Pick<InterruptoresDoPuzzle, 'material'>): string {
  return `item_fusivel_de_rosca_${interruptores.material}`
}

export function nomeDoFusivelDoPainel(interruptores: Pick<InterruptoresDoPuzzle, 'material'>): string {
  return interruptores.material === 'ferro' ? 'Fusível de rosca de ferro' : 'Fusível de rosca de latão'
}

export function descricaoDoFusivelDoPainel(interruptores: Pick<InterruptoresDoPuzzle, 'material'>): string {
  const de = interruptores.material === 'ferro' ? 'de ferro' : 'de latão'
  return `Um fusível de rosca, de porcelana branca com a tampa ${de} e uma janelinha de mica. Parece faltar num painel de lampiões.`
}

/** O encaixe da caixa do fusível; `null` = o fusível já vem no painel. */
export function encaixeDoFusivelDoPainel(interruptores: InterruptoresDoPuzzle): EncaixeDePeca | null {
  if (interruptores.pecaFora !== true) return null
  const comPlaqueta = interruptores.objetivo === 'desenho' && interruptores.desenhoNoPainel
  const caixa = caixaDoFusivel(geometriaDoPainel(interruptores.quantos, comPlaqueta).placa)
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return {
    id: ENCAIXE_DA_PECA_QUE_FALTA,
    x: arredondar(((caixa.x + caixa.largura / 2) / LARGURA_DO_QUADRO) * 100),
    y: arredondar(((caixa.y + caixa.altura / 2) / ALTURA_DO_QUADRO) * 100),
    t: arredondar(Math.min(TAMANHO_DO_ENCAIXE_MAX, Math.max(TAMANHO_DO_ENCAIXE_MIN, (caixa.largura / LARGURA_DO_QUADRO) * 100))),
    forma: 'quadrado',
    jeito: 'peca',
    itemId: idDoItemDoFusivelDoPainel(interruptores),
  }
}

/** O encaixe do fusível guardado no puzzle; `null` = o painel não tem fusível fora (ou o arquivo veio sem ele). */
export function encaixeDoFusivelDoPainelNoPuzzle(puzzle: Pick<Puzzle, 'encaixes'>, interruptores: InterruptoresDoPuzzle): EncaixeDePeca | null {
  if (interruptores.pecaFora !== true) return null
  return puzzle.encaixes.find((encaixe): encaixe is EncaixeDePeca => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA && encaixe.jeito === 'peca') ?? null
}

/** O puzzle com o encaixe do fusível em dia com o painel (o metal muda o item; "já vem no painel" tira o encaixe). */
export function comFusivelDoPainel(puzzle: Puzzle): Puzzle {
  const interruptores = interruptoresDoPuzzle(puzzle)
  const outros = puzzle.encaixes.filter((encaixe) => encaixe.id !== ENCAIXE_DA_PECA_QUE_FALTA)
  const encaixe = interruptores === null ? null : encaixeDoFusivelDoPainel(interruptores)
  if (encaixe === null) return outros.length === puzzle.encaixes.length ? puzzle : { ...puzzle, encaixes: outros }
  return { ...puzzle, encaixes: [encaixe, ...outros] }
}

/** O fusível agora: se já foi posto; `null` = nada falta (ou o arquivo veio sem o encaixe). A peça é sempre a 0 (o painel tem um fusível só). */
export function faltaNoPainel(puzzle: Pick<Puzzle, 'encaixes'>, interruptores: InterruptoresDoPuzzle, progresso: Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): PecaQueFaltaNaVista | null {
  const encaixe = encaixeDoFusivelDoPainelNoPuzzle(puzzle, interruptores)
  if (encaixe === null) return null
  const encaixes = progresso.encaixes ?? {}
  return { peca: 0, posta: Object.hasOwn(encaixes, encaixe.id) && (encaixes[encaixe.id] ?? null) !== null }
}
