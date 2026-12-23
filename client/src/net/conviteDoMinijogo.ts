import { depoisDoEvento, estaNaMesa, type EventoDoConvite, type JogoDeConvite, type VidaNoConvite } from '../regras/convite/vidaDoConvite'

/** A palavra do jogo para cada passo da vida. Sem `pronta` onde o Pronto já é o jogo, e sem `terminou` onde a rodada acaba para todos de uma vez. */
export type PalavrasDoConvite<S extends string> = Readonly<Record<Exclude<VidaNoConvite, 'pronta' | 'terminou'>, S> & { pronta?: S; terminou?: S }>

export interface ConviteDoMinijogo<S extends string> {
  /** O evento aconteceu com ela: o status anda pela regra. `false`: ali ele não vale, e nada mudou. */
  acontece(participante: { status: S }, evento: EventoDoConvite): boolean
  /** Convidada, pronta ou jogando. */
  naMesa(status: S): boolean
}

const VIDAS: readonly VidaNoConvite[] = ['convidada', 'pronta', 'jogando', 'terminou', 'recusou', 'saiu']

/** A regra do convite (`regras/convite/vidaDoConvite.ts`) nas palavras que o jogo já manda no fio. É por aqui que o `*NoHost` de todo minijogo de convite muda o status de alguém. */
export function criarConviteDoMinijogo<S extends string>(jogo: JogoDeConvite, palavras: PalavrasDoConvite<S>): ConviteDoMinijogo<S> {
  const vidaDe = (status: S): VidaNoConvite | undefined => VIDAS.find((vida) => palavras[vida] === status)
  return {
    acontece(participante, evento) {
      const vida = vidaDe(participante.status)
      const depois = vida === undefined ? null : depoisDoEvento(jogo, vida, evento)
      const palavra = depois === null ? undefined : palavras[depois]
      if (palavra === undefined) return false
      participante.status = palavra
      return true
    },
    naMesa(status) {
      const vida = vidaDe(status)
      return vida !== undefined && estaNaMesa(vida)
    },
  }
}
