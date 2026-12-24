import type { LigaCena } from '../../lib/preparo/tipos'
import { perguntarDoNaoSalvo } from './perguntas'

/**
 * A PORTA DO PRELÚDIO PARA O MAPA: o App entrega, ao abrir a tela, como abrir
 * um mapa pela chave e ir à cena e ao pino (`irParaAMesa.ts`); na janela
 * própria, quem abre é o fio (`janela/fioDaJanela.ts`). O editor de texto fica
 * fundo demais na árvore para receber isso por propriedade; sem a porta (num
 * teste), o link de cena só não abre.
 */

/**
 * O que fazer se OUTRO mapa tem trabalho não salvo: a própria janela do mapa
 * pergunta (`perguntar-aqui`), devolve a pergunta a quem pediu (`devolver`, a
 * janela do Prelúdio pergunta lá, que é onde o mestre está), ou já veio a resposta.
 */
export type NaoSalvo = 'perguntar-aqui' | 'devolver' | 'salvar' | 'descartar'
export type RespostaDoNaoSalvo = Extract<NaoSalvo, 'salvar' | 'descartar'>

export type Abertura =
  | { readonly t: 'abriu' }
  /** O mestre já leu o motivo: o aviso do App na tela cheia, a faixa Mesa na janela do Prelúdio. */
  | { readonly t: 'falhou'; readonly motivo: string }
  /** Nada mudou ainda: o mapa aberto (este nome) tem trabalho não salvo. */
  | { readonly t: 'decidir'; readonly mapa: string }

export type AbrirNaMesa = (alvo: LigaCena, naoSalvo?: NaoSalvo) => Promise<Abertura>

let abrir: AbrirNaMesa | null = null

/** A tela do Prelúdio liga ao abrir e desliga ao sair. */
export function definirAberturaNaMesa(funcao: AbrirNaMesa | null): void {
  abrir = funcao
}

export function podeAbrirNaMesa(): boolean {
  return abrir !== null
}

/** `desistiu` = na pergunta do trabalho não salvo; `falhou` = o motivo já está na tela (`Abertura`). */
export type ComoAbriu = 'abriu' | 'falhou' | 'desistiu'

/** Abre o mapa na cena e no pino. Se outro mapa tem trabalho não salvo, pergunta antes, na janela em que o mestre está. */
export async function abrirNaMesaPeloPreludio(alvo: LigaCena): Promise<ComoAbriu> {
  // A mesma porta do começo ao fim: na tela cheia o Prelúdio sai (e a fecha) enquanto o mapa abre.
  const porta = abrir
  if (porta === null) return 'falhou'
  const abertura = await porta(alvo, 'devolver')
  if (abertura.t !== 'decidir') return abertura.t
  const resposta = await perguntarDoNaoSalvo(abertura.mapa)
  if (resposta === null) return 'desistiu'
  return (await porta(alvo, resposta)).t === 'abriu' ? 'abriu' : 'falhou'
}
