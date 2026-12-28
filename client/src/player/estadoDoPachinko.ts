import type { EfeitosDoPachinko, PachinkoHostMessage, PachinkoTrechoMessage } from '../net/protocoloDoPachinko'
import type { EstadoDaMaquina, Trecho } from '../regras/cassino/pachinko/maquina'

/**
 * O PACHINKO no cliente do jogador: a foto da máquina e os trechos que chegaram depois dela, como estado puro dentro de
 * `CassinoDoJogador.pachinko`. Quem roda a física e guarda o que está na tela é a cena (`minigames/cassino/pachinko/cena.ts`): aqui
 * só fica o que o mestre disse.
 */

export interface FotoDaMaquina {
  /** Número novo a cada foto: a cena sabe se já a viu. */
  id: number
  estado: EstadoDaMaquina
  efeitos: EfeitosDoPachinko
}

/** Um trecho e a soma que confere o estado depois dele. */
export type TrechoDaMesa = Trecho & Pick<PachinkoTrechoMessage, 'soma'>

export interface PachinkoDoJogador {
  /** Ausente = a máquina acabou de abrir. */
  foto?: FotoDaMaquina
  /** Os que chegaram depois da foto, do mais antigo para o mais novo. A cena já pode ter rodado os primeiros. */
  trechos: readonly TrechoDaMesa[]
  /** Quantas vezes o prêmio do Acervo entrou na mochila dela por esta tela. */
  premios: number
}

/** A cena pede um trecho de cada vez: mais que isto nunca espera por ela. */
const TRECHOS_GUARDADOS = 4

/** A máquina abriu, ou voltou de uma queda. O mestre manda a foto logo atrás. */
export const pachinkoNaVolta = (antes: PachinkoDoJogador | undefined): PachinkoDoJogador => antes ?? { trechos: [], premios: 0 }

/** Já lançou bola nesta mesa: se o mestre a reabriu, é preciso dizer. */
export const jogouPachinko = (pachinko: PachinkoDoJogador | undefined): boolean => pachinko !== undefined && pachinko.trechos.length > 0

export function receberPachinko(antes: PachinkoDoJogador | undefined, msg: PachinkoHostMessage): PachinkoDoJogador {
  const mesa = pachinkoNaVolta(antes)
  if (msg.type === 'pachinko.mesa') return { ...mesa, foto: { id: (mesa.foto?.id ?? 0) + 1, estado: msg.estado, efeitos: msg.efeitos }, trechos: [] }
  if (msg.type === 'pachinko.pago') return msg.levouOPremio === true ? { ...mesa, premios: mesa.premios + 1 } : mesa
  const { n, semente, forca, valor, quintos, numeros, soma, festaEspera } = msg
  // Repetido (a resposta se perdeu e a página pediu de novo): já está aqui.
  if (mesa.trechos.some((outro) => outro.n === n)) return mesa
  return { ...mesa, trechos: [...mesa.trechos, { n, semente, forca, valor, quintos, numeros, soma, ...(festaEspera === true ? { festaEspera } : {}) }].slice(-TRECHOS_GUARDADOS) }
}
