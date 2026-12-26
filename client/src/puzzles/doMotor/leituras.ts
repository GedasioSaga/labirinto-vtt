/**
 * AS LEITURAS DO PROGRESSO dos puzzles: o progresso que ninguém tocou, o que
 * está num encaixe, a contagem "2 de 3", o peso da bandeja, as peças postas e a
 * mesma pessoa. Tiradas de `puzzles/motor.ts` na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`); o `motor.ts` reexporta o que exportava: quem
 * chama não muda.
 */
import { bolinhaDoPuzzle } from '../bolinha/bolinha'
import { caixaDeMusicaDoPuzzle } from '../caixaDeMusica/caixaDeMusica'
import { combinacaoDoPuzzle } from '../combinacao'
import { cooperacaoDoPuzzle } from '../cooperacao/cooperacao'
import { deslizantesDoPuzzle } from '../deslizantes/deslizantes'
import { espelhosDoPuzzle } from '../espelhos/espelhos'
import { estatuasDoPuzzle } from '../estatuas/estatuas'
import { fiosDoPuzzle } from '../fios/fios'
import { giratoriasDoPuzzle } from '../giratorias/giratorias'
import { interruptoresDoPuzzle } from '../interruptores/interruptores'
import { misturaDoPuzzle } from '../mistura/mistura'
import { sombraDoPuzzle } from '../sombra/sombra'
import type { EncaixeDoPuzzle, MetadesPostas, PecaPosta, ProgressoDoPuzzle, Puzzle, QuemMexe, TrocaDePeso } from '../tipos'
import { xadrezDoPuzzle } from '../xadrez/xadrez'
import { olharesDoPuzzle } from '../olhares/olhares'
import { balancaDoPuzzle } from '../balanca/balanca'
import { barcoDoPuzzle, barcoNoProgresso, materiaisPostos, prontasDoBarco, quantasPedidas } from '../barco/barco'
import { idDaPeca } from './idDaPeca'

// ------------------------------------------------------------------ leituras do progresso

/** O progresso de um puzzle que ninguém tocou. */
export function progressoInicial(puzzle: Pick<Puzzle, 'encaixes'>): ProgressoDoPuzzle {
  return {
    rev: 0,
    encaixes: Object.fromEntries(puzzle.encaixes.map((encaixe) => [encaixe.id, null])),
    bandeja: [],
    trocaFeita: false,
    resolvido: null,
    erros: 0,
  }
}

/** O que está no encaixe. Lê só a chave própria: um id como `constructor` não cai no protótipo do objeto. */
export function postaEm(progresso: Pick<ProgressoDoPuzzle, 'encaixes'>, encaixeId: string): PecaPosta | MetadesPostas | null {
  return Object.hasOwn(progresso.encaixes, encaixeId) ? (progresso.encaixes[encaixeId] ?? null) : null
}

/** O encaixe está completo: a peça posta, ou as duas metades. A forma que não casa com o encaixe (o mestre mudou o jeito) não conta. */
export function encaixeCheio(encaixe: EncaixeDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'encaixes'>): boolean {
  const posta = postaEm(progresso, encaixe.id)
  if (posta === null) return false
  if (encaixe.jeito === 'peca') return 'vaga' in posta
  return 'a' in posta && posta.a !== null && posta.b !== null
}

/** "2 de 3 no lugar": a contagem que o jogador e a página Jogos mostram. */
export function contagemDoPuzzle(puzzle: Pick<Puzzle, 'encaixes' | 'futuro'>, progresso: Pick<ProgressoDoPuzzle, 'encaixes' | 'barco'>): { postos: number; total: number } {
  // O barco conta as obras prontas (as escondidas também: esta conta é a do mestre, e o recorte da jogadora faz a dela).
  const barco = barcoDoPuzzle(puzzle)
  if (barco !== null) return { postos: prontasDoBarco(barco, barcoNoProgresso(progresso)), total: quantasPedidas(barco) }
  // Na combinação os encaixes ficam guardados (para quando o mestre voltar ao Encaixe), mas não contam: ninguém os vê.
  // Nas peças giratórias e nos interruptores também: o medalhão e o painel não têm encaixe.
  const encaixes = combinacaoDoPuzzle(puzzle) === null && giratoriasDoPuzzle(puzzle) === null && interruptoresDoPuzzle(puzzle) === null && cooperacaoDoPuzzle(puzzle) === null && misturaDoPuzzle(puzzle) === null && deslizantesDoPuzzle(puzzle) === null && sombraDoPuzzle(puzzle) === null && bolinhaDoPuzzle(puzzle) === null && espelhosDoPuzzle(puzzle) === null && fiosDoPuzzle(puzzle) === null && caixaDeMusicaDoPuzzle(puzzle) === null && estatuasDoPuzzle(puzzle) === null && xadrezDoPuzzle(puzzle) === null && olharesDoPuzzle(puzzle) === null && balancaDoPuzzle(puzzle) === null && barcoDoPuzzle(puzzle) === null ? puzzle.encaixes : []
  return { postos: encaixes.filter((encaixe) => encaixeCheio(encaixe, progresso)).length, total: encaixes.length }
}

/** O peso marcado do item, ou `null` (a chave própria, pelo mesmo motivo de `postaEm`). */
export function pesoDe(troca: Pick<TrocaDePeso, 'pesos'>, itemId: string | undefined): number | null {
  if (itemId === undefined || !Object.hasOwn(troca.pesos, itemId)) return null
  return troca.pesos[itemId] ?? null
}

/** O que a bandeja pesa agora. Pedra sem peso marcado (o mestre o tirou depois) pesa zero. */
export function somaDaBandeja(troca: Pick<TrocaDePeso, 'pesos'>, bandeja: readonly PecaPosta[]): number {
  return bandeja.reduce((soma, pedra) => soma + (pesoDe(troca, idDaPeca(pedra.vaga)) ?? 0), 0)
}

/**
 * Toda peça que está no progresso, inclusive a de encaixe que o mestre já
 * tirou do puzzle: é o que o "Zerar progresso" devolve a quem pôs.
 */
export function pecasPostas(progresso: ProgressoDoPuzzle): PecaPosta[] {
  const nosEncaixes = Object.values(progresso.encaixes).flatMap((posta) => {
    if (posta === null || posta === undefined) return []
    if ('vaga' in posta) return [posta]
    return [posta.a, posta.b].filter((metade): metade is PecaPosta => metade !== null)
  })
  // Os ingredientes da mistura de líquidos também (os de uma bancada resolvida ficam no recipiente, como a peça presa).
  const nosRecipientes = (progresso.mistura ?? []).flatMap((recipiente) => recipiente.itens)
  // O material do barco também, uma unidade por vez: é por isso que ele volta a quem o pôs.
  return [...nosEncaixes, ...progresso.bandeja, ...nosRecipientes, ...materiaisPostos(progresso.barco)]
}

/** A mesma pessoa: a mesma ficha, ou o mesmo boneco quando não há ficha. */
export function mesmaPessoa(a: QuemMexe, b: QuemMexe): boolean {
  if (a.personagemId !== null && a.personagemId === b.personagemId) return true
  return a.tokenId === b.tokenId
}
