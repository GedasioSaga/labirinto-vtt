import { create } from 'zustand'
import { CENARIO_PADRAO } from '../cenario/catalogo'
import { pinoDoVerbete, type VerbeteNaTela } from '../net/protocolo/verbetesRevelados'
import type { RevelacaoAberta } from './cenarioNaTela'

/**
 * O QUE VOCÊ JÁ SABE (24/12/2026): os cartões do Prelúdio que o mestre revelou
 * a esta jogadora. A conexão guarda a lista (`state.verbetes`); a tela a espelha
 * aqui para o Caderno a ler sem passar por todo o painel, como a releitura.
 */
interface PistasNovas {
  readonly id: number
  readonly verbetes: readonly string[]
}

interface VerbetesNaTela {
  readonly verbetes: readonly VerbeteNaTela[]
  /** O aviso na tela: as que chegaram sem abrir cartão e ela ainda não abriu. `id` novo a cada leva que chega. */
  readonly novas: PistasNovas | null
  /** Quantas vezes ela pediu para ir até as pistas: o painel atende cada pedido uma vez. */
  readonly pedidos: number
}
export const useVerbetesNaTela = create<VerbetesNaTela>()(() => ({ verbetes: [], novas: null, pedidos: 0 }))

let proximoAviso = 1

/** Chegaram estas sem abrir cartão: somam às do aviso que está na tela, cada pista uma vez só. */
export function avisarPistasNovas(chegaram: readonly string[]): void {
  if (chegaram.length === 0) return
  useVerbetesNaTela.setState(({ novas }) => ({ novas: { id: proximoAviso++, verbetes: [...new Set([...(novas?.verbetes ?? []), ...chegaram])] } }))
}

/** O mesmo aviso só com as que ficam na conta (o prazo não recomeça); sem nenhuma, ele sai. */
function soAsQueFicam(novas: PistasNovas | null, fica: (verbeteId: string) => boolean): PistasNovas | null {
  const verbetes = novas?.verbetes.filter(fica) ?? []
  if (novas === null || verbetes.length === 0) return null
  return verbetes.length === novas.verbetes.length ? novas : { ...novas, verbetes }
}

/** A lista dela mudou: a que o mestre ocultou sai também da conta do aviso. */
export function guardarVerbetes(verbetes: readonly VerbeteNaTela[]): void {
  useVerbetesNaTela.setState(({ novas }) => ({ verbetes, novas: soAsQueFicam(novas, (id) => verbetes.some((um) => um.id === id)) }))
}

/** Ela abriu o cartão deste pino: se era o de uma pista nova, já não é. */
export function pistaAberta(pinId: string | undefined): void {
  useVerbetesNaTela.setState(({ novas }) => ({ novas: soAsQueFicam(novas, (id) => pinoDoVerbete(id) !== pinId) }))
}

/** Abre o painel em Lugares, nas "Minhas pistas". */
export function irAsPistas(): void {
  useVerbetesNaTela.setState(({ pedidos }) => ({ novas: null, pedidos: pedidos + 1 }))
}

/** O cartão na tela: a revelação datilografada, com o retrato, o nome e o texto. */
export function revelacaoDoVerbete({ nome, texto, imagem }: VerbeteNaTela): RevelacaoAberta {
  return { imagem: imagem === undefined ? null : { src: imagem, cenario: CENARIO_PADRAO }, nome, descricao: texto, quando: 'primeira' }
}
