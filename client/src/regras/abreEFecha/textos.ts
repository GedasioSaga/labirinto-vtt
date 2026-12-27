import type { Prop } from '../../types/map'
import { pecaQueAbre } from './tabela'

/** O que a jogadora lê quando a peça não se move. O nome da chave não aparece: seria o mestre contando o segredo. */
const RECUSAS = {
  trancado: 'Está trancado.',
  quebrado: 'Está arrombado: não fecha mais.',
  longe: 'Chegue mais perto.',
  parado: 'Sua ficha não pode se mexer agora.',
  pausa: 'O jogo está em pausa.',
  indisponivel: 'Não dá para mexer nisso agora.',
} as const

export const textoDaRecusaNaPassagem = (motivo: keyof typeof RECUSAS): string => RECUSAS[motivo]

/** "a grade", "a jaula": a parte que anda, como se fala dela. */
export const nomeDaPassagem = (prop: Pick<Prop, 'mobilia'>): string => pecaQueAbre(prop.mobilia)?.nome ?? 'a passagem'

export const verboDaPassagem = (prop: Pick<Prop, 'mobilia'>, abrir: boolean): string => `${abrir ? 'Abrir' : 'Fechar'} ${nomeDaPassagem(prop)}`

/** O aviso do mestre: quem moveu o quê. */
export function fraseDeQuemMoveu(prop: Pick<Prop, 'mobilia'>, { nome, abrir, chave }: { nome: string; abrir: boolean; chave?: string }): string {
  return `${nome} ${abrir ? 'abriu' : 'fechou'} ${nomeDaPassagem(prop)}${chave === undefined ? '' : ` com "${chave}"`}`
}
