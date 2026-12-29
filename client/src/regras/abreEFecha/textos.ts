import type { Prop } from '../../types/map'
import { pecaQueAbre } from './tabela'

/** O que a jogadora lê quando a peça não se move. O nome da chave não aparece: seria o mestre contando o segredo. */
const RECUSAS = {
  trancado: 'Está trancado.',
  quebrado: 'Está arrombado: não fecha mais.',
  longe: 'Chegue mais perto.',
  parado: 'Sua ficha não pode se mexer agora.',
  pausa: 'O jogo está em pausa.',
  ocupado: 'Tem alguém em cima.',
  indisponivel: 'Não dá para mexer nisso agora.',
} as const

const DE_SEMPRE = { aberta: 'Aberta', fechada: 'Fechada', abrir: 'Abrir', fechar: 'Fechar', abriu: 'abriu', fechou: 'fechou' } as const
/** Como se fala desta peça: a grade abre, a cancela se ergue, a ponte se baixa. */
export const palavrasDaPassagem = (prop: Pick<Prop, 'mobilia'>) => pecaQueAbre(prop.mobilia)?.palavras ?? DE_SEMPRE

export const textoDaRecusaNaPassagem = (motivo: keyof typeof RECUSAS): string => RECUSAS[motivo]

/** "a grade", "a jaula": a parte que anda, como se fala dela. */
export const nomeDaPassagem = (prop: Pick<Prop, 'mobilia'>): string => pecaQueAbre(prop.mobilia)?.nome ?? 'a passagem'

export const verboDaPassagem = (prop: Pick<Prop, 'mobilia'>, abrir: boolean): string => `${palavrasDaPassagem(prop)[abrir ? 'abrir' : 'fechar']} ${nomeDaPassagem(prop)}`

/** "A grade", "A ponte", para começar a frase. */
export function passagemNoComeco(prop: Pick<Prop, 'mobilia'>): string {
  const nome = nomeDaPassagem(prop)
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

/** Por que ela não chega lá, com a peça à vista: "A grade está fechada." */
export const frasePassagemFechada = (prop: Pick<Prop, 'mobilia'>): string => `${passagemNoComeco(prop)} está ${palavrasDaPassagem(prop).fechada.toLowerCase()}.`

/** O aviso do mestre: quem moveu o quê. */
export function fraseDeQuemMoveu(prop: Pick<Prop, 'mobilia'>, { nome, abrir, chave }: { nome: string; abrir: boolean; chave?: string }): string {
  return `${nome} ${palavrasDaPassagem(prop)[abrir ? 'abriu' : 'fechou']} ${nomeDaPassagem(prop)}${chave === undefined ? '' : ` com "${chave}"`}`
}
