/**
 * O ENCAIXE DE PEÇA no motor dos puzzles: pôr e tirar a peça (inteira ou em
 * metades) e a troca de peso (a bandeja e o "Trocar"). Tirado de
 * `puzzles/motor.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`).
 */
import type { CarriedItem } from '../../types/map'
import { type AcaoNoPuzzle, BANDEJA_MAX, type ContextoDoMotor, type EncaixeDoPuzzle, type MetadesPostas, type MotivoDaRecusa, type PecaPosta, type ProgressoDoPuzzle, type Puzzle, type ResultadoDoMotor } from '../tipos'
import { andamento, conferir, devolver, errar, fim, idLivre, receber, recusa, semUmaDaVaga, vagaPosta } from './andamento'
import { idDaPeca } from './idDaPeca'
import { mesmaPessoa, pesoDe, postaEm, somaDaBandeja } from './leituras'

export type EncaixeDePeca = Extract<EncaixeDoPuzzle, { jeito: 'peca' }>
type EncaixeDeMetades = Extract<EncaixeDoPuzzle, { jeito: 'metades' }>
type Lado = 'a' | 'b'
const LADOS: readonly Lado[] = ['a', 'b']

export function por(
  puzzle: Puzzle,
  progresso: ProgressoDoPuzzle,
  mochila: readonly CarriedItem[],
  acao: Extract<AcaoNoPuzzle, { tipo: 'por' }>,
  contexto: ContextoDoMotor,
): ResultadoDoMotor {
  const encaixe = puzzle.encaixes.find((e) => e.id === acao.encaixeId)
  if (encaixe === undefined) return recusa(progresso, mochila, 'mudou')
  const vaga = mochila.find((v) => v.id === acao.vagaId)
  if (vaga === undefined) return recusa(progresso, mochila, 'sem_vaga')
  // O encaixe compara pelo item do acervo: a vaga sem `itemId` (o "!" antigo, o item solto) nunca é peça.
  const itemId = idDaPeca(vaga)
  if (itemId === undefined) return recusa(progresso, mochila, 'nao_encaixa')
  if (encaixe.jeito === 'metades') return porMetade(puzzle, progresso, mochila, encaixe, vaga, itemId, acao.metade, contexto)
  return porPeca(puzzle, progresso, mochila, encaixe, vaga, itemId, contexto)
}

/** `null` = a peça `itemId` entra no encaixe; senão, por que não. */
function motivoParaPeca(puzzle: Puzzle, progresso: ProgressoDoPuzzle, encaixe: EncaixeDePeca, itemId: string): MotivoDaRecusa | null {
  if (puzzle.regra === 'lugarCerto') {
    if (encaixe.itemId === null) return 'sem_peca_certa'
    return encaixe.itemId === itemId ? null : 'nao_encaixa'
  }
  // Qualquer lugar e Ordem certa: qualquer peça do conjunto, mas nunca mais cópias dela do que o conjunto pede
  // (duas Garças não podem fechar a Fonte no lugar da Garça e do Sapo).
  const deEncaixe = puzzle.encaixes.filter((e): e is EncaixeDePeca => e.jeito === 'peca')
  const pedidas = deEncaixe.filter((e) => e.itemId === itemId).length
  const jaPostas = deEncaixe.filter((e) => {
    if (e.id === encaixe.id) return false
    const posta = postaEm(progresso, e.id)
    return posta !== null && 'vaga' in posta && idDaPeca(posta.vaga) === itemId
  }).length
  return jaPostas < pedidas ? null : 'nao_encaixa'
}

function porPeca(
  puzzle: Puzzle,
  progresso: ProgressoDoPuzzle,
  mochila: readonly CarriedItem[],
  encaixe: EncaixeDePeca,
  vaga: CarriedItem,
  itemId: string,
  contexto: ContextoDoMotor,
): ResultadoDoMotor {
  const atual = postaEm(progresso, encaixe.id)
  // Metades num encaixe que virou de peça: o mestre mudou o jeito; tirar devolve o que está lá.
  if (atual !== null && !('vaga' in atual)) return recusa(progresso, mochila, 'mudou')
  // A peça de outra pessoa só sai pelo "tirar": pôr por cima não pode jogá-la de volta sem que ninguém peça.
  if (atual !== null && !mesmaPessoa(atual.por, contexto.quem)) return recusa(progresso, mochila, 'ocupado')
  const motivo = motivoParaPeca(puzzle, progresso, encaixe, itemId)
  if (motivo !== null) return recusa(progresso, mochila, motivo)
  const a = andamento(puzzle, progresso, mochila, contexto)
  a.mochila = semUmaDaVaga(a.mochila, vaga.id)
  // Pôr sobre a própria peça troca as duas, como no v2: a de antes volta para a mochila.
  const antes = postaEm(a.progresso, encaixe.id)
  if (antes !== null && 'vaga' in antes) devolver(a, antes)
  a.progresso.encaixes[encaixe.id] = { vaga: vagaPosta(vaga), por: { ...contexto.quem } }
  conferir(a)
  return fim(a)
}

function porMetade(
  puzzle: Puzzle,
  progresso: ProgressoDoPuzzle,
  mochila: readonly CarriedItem[],
  encaixe: EncaixeDeMetades,
  vaga: CarriedItem,
  itemId: string,
  pedido: Lado | undefined,
  contexto: ContextoDoMotor,
): ResultadoDoMotor {
  const atual = postaEm(progresso, encaixe.id)
  if (atual !== null && 'vaga' in atual) return recusa(progresso, mochila, 'mudou')
  const postas: MetadesPostas = atual ?? { a: null, b: null }
  const livres = LADOS.filter((lado) => postas[lado] === null && (pedido === undefined || pedido === lado))
  const lado = livres.find((l) => encaixe.metades[ladoParaIndice(l)] === itemId)
  if (lado === undefined) {
    // Já juntas, ou essa metade já está aqui: o encaixe está ocupado para ela.
    if (encaixe.metades.includes(itemId)) return recusa(progresso, mochila, 'ocupado')
    return recusa(progresso, mochila, livres.some((l) => encaixe.metades[ladoParaIndice(l)] === null) ? 'sem_peca_certa' : 'nao_encaixa')
  }
  const a = andamento(puzzle, progresso, mochila, contexto)
  a.mochila = semUmaDaVaga(a.mochila, vaga.id)
  const antes = postaEm(a.progresso, encaixe.id)
  const ja: MetadesPostas = antes !== null && 'a' in antes ? antes : { a: null, b: null }
  const nova: PecaPosta = { vaga: vagaPosta(vaga), por: { ...contexto.quem } }
  const novas: MetadesPostas = lado === 'a' ? { a: nova, b: ja.b } : { a: ja.a, b: nova }
  a.progresso.encaixes[encaixe.id] = novas
  if (novas.a !== null && novas.b !== null) a.efeitos.push({ tipo: 'juntou', encaixeId: encaixe.id })
  conferir(a)
  return fim(a)
}

function ladoParaIndice(lado: Lado): 0 | 1 {
  return lado === 'a' ? 0 : 1
}

export function tirar(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], encaixeId: string, contexto: ContextoDoMotor): ResultadoDoMotor {
  if (!puzzle.encaixes.some((e) => e.id === encaixeId)) return recusa(progresso, mochila, 'mudou')
  if (postaEm(progresso, encaixeId) === null) return recusa(progresso, mochila, 'vazio')
  const a = andamento(puzzle, progresso, mochila, contexto)
  const atual = postaEm(a.progresso, encaixeId)
  // As metades saem as duas, cada uma para quem a pôs: a peça inteira não existe no acervo (decisão 1 do plano).
  const saem = atual === null ? [] : 'vaga' in atual ? [atual] : [atual.a, atual.b].filter((metade): metade is PecaPosta => metade !== null)
  for (const posta of saem) devolver(a, posta)
  a.progresso.encaixes[encaixeId] = null
  return fim(a)
}

export function porNaBandeja(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], vagaId: string, contexto: ContextoDoMotor): ResultadoDoMotor {
  const troca = puzzle.troca
  if (troca === null) return recusa(progresso, mochila, 'mudou')
  if (progresso.trocaFeita) return recusa(progresso, mochila, 'troca_feita')
  const vaga = mochila.find((v) => v.id === vagaId)
  if (vaga === undefined) return recusa(progresso, mochila, 'sem_vaga')
  if (pesoDe(troca, idDaPeca(vaga)) === null) return recusa(progresso, mochila, 'sem_peso')
  if (progresso.bandeja.length >= BANDEJA_MAX) return recusa(progresso, mochila, 'bandeja_cheia')
  const a = andamento(puzzle, progresso, mochila, contexto)
  a.mochila = semUmaDaVaga(a.mochila, vaga.id)
  a.progresso.bandeja.push({ vaga: vagaPosta(vaga), por: { ...contexto.quem } })
  return fim(a)
}

export function tirarDaBandeja(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], contexto: ContextoDoMotor): ResultadoDoMotor {
  if (puzzle.troca === null) return recusa(progresso, mochila, 'mudou')
  if (progresso.trocaFeita) return recusa(progresso, mochila, 'troca_feita')
  if (progresso.bandeja.length === 0) return recusa(progresso, mochila, 'vazio')
  const a = andamento(puzzle, progresso, mochila, contexto)
  const ultima = a.progresso.bandeja.pop()
  if (ultima !== undefined) devolver(a, ultima)
  return fim(a)
}

export function trocar(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], contexto: ContextoDoMotor): ResultadoDoMotor {
  const troca = puzzle.troca
  if (troca === null) return recusa(progresso, mochila, 'mudou')
  if (progresso.trocaFeita) return recusa(progresso, mochila, 'troca_feita')
  const soma = somaDaBandeja(troca, progresso.bandeja)
  if (soma !== troca.peso) {
    // Bandeja vazia também é erro (v1): tirar a joia sem nada no lugar faz o pedestal subir de estalo.
    const a = andamento(puzzle, progresso, mochila, contexto)
    errar(a, { tipo: 'errou', em: 'peso', soma, pedido: troca.peso })
    return fim(a)
  }
  // A peça guardada vem do acervo; se o mestre a apagou, a troca não acontece (as pedras ficam e voltam).
  const guardada = contexto.pecaDoAcervo(troca.guarda)
  if (guardada === null) return recusa(progresso, mochila, 'mudou')
  const a = andamento(puzzle, progresso, mochila, contexto)
  a.progresso.trocaFeita = true
  // A peça de um verbete oculto chega como "Item desconhecido", com o id guardado dentro: escrito aqui fora, ele contaria qual é.
  receber(a, guardada.doVerbete?.guardado === undefined ? { ...guardada, itemId: troca.guarda } : guardada, idLivre(a, contexto.novoId()))
  a.efeitos.push({ tipo: 'trocou', guarda: troca.guarda })
  return fim(a)
}
