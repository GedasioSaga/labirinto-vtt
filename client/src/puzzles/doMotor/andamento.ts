/**
 * O ANDAMENTO de uma ação aceita no motor dos puzzles: a recusa, a cópia que o
 * motor muda, o fim (que sobe o `rev`), o conferir, o errar (com o castigo), o
 * resolver (com o desfecho) e a mochila (a vaga posta, a devolução e o id
 * livre). Nunca muda o que recebeu. Tirado de `puzzles/motor.ts` na Fase 3 da
 * arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`).
 */
import { mochilaComItemDoAcervo, quantidadeDe } from '../../lib/items'
import type { CarriedItem } from '../../types/map'
import { puzzleAbrePorta } from '../padroes'
import type { ContextoDoMotor, EfeitoDoPuzzle, EncaixeDoPuzzle, MotivoDaRecusa, PecaPosta, ProgressoDoPuzzle, Puzzle, ResultadoDoMotor } from '../tipos'
import { idDaPeca } from './idDaPeca'
import { encaixeCheio, mesmaPessoa, postaEm } from './leituras'

/** Tentativas de achar um id de vaga livre antes de desistir (o gerador do app é aleatório; colidir duas vezes já é defeito). */
const TENTATIVAS_DE_ID_LIVRE = 8

/** O andamento de uma ação aceita: cópias que o motor pode mudar. */
export interface Andamento {
  puzzle: Puzzle
  progresso: ProgressoDoPuzzle
  mochila: CarriedItem[]
  efeitos: EfeitoDoPuzzle[]
  contexto: ContextoDoMotor
}

export function recusa(progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], motivo: MotivoDaRecusa): ResultadoDoMotor {
  return { progresso, mochila: [...mochila], efeitos: [{ tipo: 'recusado', motivo }] }
}

export function andamento(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], contexto: ContextoDoMotor): Andamento {
  return { puzzle, progresso: structuredClone(progresso), mochila: structuredClone([...mochila]), efeitos: [], contexto }
}

export function fim(a: Andamento): ResultadoDoMotor {
  a.progresso.rev += 1
  return { progresso: a.progresso, mochila: a.mochila, efeitos: a.efeitos }
}

// ------------------------------------------------------------------ conferir, errar, resolver

/** Depois de pôr: com tudo cheio, a Ordem certa confere a ordem; o resto resolve. Sem encaixe nunca resolve (v2). */
export function conferir(a: Andamento): void {
  const { puzzle, progresso } = a
  if (puzzle.encaixes.length === 0 || !puzzle.encaixes.every((encaixe) => encaixeCheio(encaixe, progresso))) return
  if (puzzle.regra === 'ordem' && !puzzle.encaixes.every((encaixe) => naOrdem(encaixe, progresso))) {
    errar(a, { tipo: 'errou', em: 'ordem' })
    return
  }
  resolver(a)
}

/** Resolvido por quem agiu; no jogo, o desfecho vai para ele (no teste, nada é entregue). */
export function resolver(a: Andamento): void {
  const { puzzle } = a
  a.progresso.resolvido = { por: a.contexto.quem.nome, em: a.contexto.agora }
  a.efeitos.push({ tipo: 'resolveu' })
  if (a.contexto.modo === 'jogo') {
    const desfecho = structuredClone(puzzle.desfecho)
    // A porta só abre com um visual que é porta, mesmo que o arquivo diga outra coisa.
    desfecho.abrePorta = desfecho.abrePorta && puzzleAbrePorta(puzzle)
    a.efeitos.push({ tipo: 'entregar', para: a.contexto.quem, desfecho })
  }
}

/** Na Ordem certa, cada encaixe de peça tem a dele; as metades estão sempre no lugar delas. */
function naOrdem(encaixe: EncaixeDoPuzzle, progresso: ProgressoDoPuzzle): boolean {
  if (encaixe.jeito === 'metades') return true
  const posta = postaEm(progresso, encaixe.id)
  return posta !== null && 'vaga' in posta && encaixe.itemId !== null && idDaPeca(posta.vaga) === encaixe.itemId
}

/** Onde o "castigo a cada N" conta os movimentos (`ProgressoDoPuzzle.controles`, que o leitor já guarda). */
const CHAVE_DOS_MOVIMENTOS = 'movimentos'

/**
 * Mais um giro ou uma puxada: com o castigo a cada N ligado, o N-ésimo (e o 2N-ésimo...)
 * castiga quem mexeu, com o castigo da ficha (29/11). O movimento que resolve não castiga.
 */
export function contarMovimento(a: Andamento, aCada: number | undefined, em: 'giros' | 'puxadas' | 'empurroes' | 'lances'): void {
  const antes = a.progresso.controles?.[CHAVE_DOS_MOVIMENTOS]
  const feitos = (typeof antes === 'number' ? antes : 0) + 1
  a.progresso.controles = { ...(a.progresso.controles ?? {}), [CHAVE_DOS_MOVIMENTOS]: feitos }
  if (aCada !== undefined && aCada > 0 && feitos % aCada === 0) errar(a, { tipo: 'errou', em })
}

export function errar(a: Andamento, efeito: Extract<EfeitoDoPuzzle, { tipo: 'errou' }>): void {
  a.progresso.erros += 1
  a.efeitos.push(efeito)
  const castigo = a.puzzle.castigo
  if (a.contexto.modo === 'jogo' && castigo.tipo !== 'nada') a.efeitos.push({ tipo: 'castigar', para: a.contexto.quem, castigo: structuredClone(castigo) })
}

// ------------------------------------------------------------------ a mochila

/** A vaga como fica no puzzle: uma unidade, e apagada (largar ou dar o item não leva o aceso). */
export function vagaPosta(vaga: CarriedItem): CarriedItem {
  const { quantidade: _daPilha, acesa: _acesa, ...umaSo } = structuredClone(vaga)
  return umaSo
}

/** Tira uma unidade da vaga; a que chega a zero sai. */
export function semUmaDaVaga(mochila: CarriedItem[], vagaId: string): CarriedItem[] {
  return mochila.flatMap((vaga) => {
    if (vaga.id !== vagaId) return [vaga]
    const resta = quantidadeDe(vaga) - 1
    if (resta < 1) return []
    const { quantidade: _antes, ...semQuantidade } = vaga
    return [resta > 1 ? { ...semQuantidade, quantidade: resta } : semQuantidade]
  })
}

/** A peça volta para quem a pôs: na mochila de quem age, ou num efeito para a ficha da outra pessoa. */
export function devolver(a: Andamento, posta: PecaPosta): void {
  if (!mesmaPessoa(posta.por, a.contexto.quem)) {
    a.efeitos.push({ tipo: 'devolver', para: posta.por, vaga: posta.vaga })
    return
  }
  receber(a, posta.vaga, idLivre(a, posta.vaga.id))
}

/**
 * Põe uma unidade na mochila de quem age, pela regra de pilha do acervo
 * (`mochilaComItemDoAcervo`): o empilhável soma na vaga que já existe. A pilha
 * no teto não pode engolir a peça: ela abre vaga própria.
 */
export function receber(a: Andamento, item: Omit<CarriedItem, 'id'>, idDaVaga: string): void {
  const recebeu = mochilaComItemDoAcervo(a.mochila, item, 1, idDaVaga)
  if (recebeu !== null && recebeu.entraram > 0) {
    a.mochila = recebeu.mochila
    return
  }
  const { quantidade: _daPilha, acesa: _acesa, ...umaSo } = item
  a.mochila = [...a.mochila, { ...umaSo, id: idDaVaga }]
}

/** O id de antes, se ninguém na mochila o usa; senão, um novo. */
export function idLivre(a: Andamento, preferido: string): string {
  let id = preferido
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_ID_LIVRE && a.mochila.some((vaga) => vaga.id === id); tentativa++) id = a.contexto.novoId()
  return id
}
