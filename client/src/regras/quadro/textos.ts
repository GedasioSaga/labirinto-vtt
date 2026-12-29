import { BILHETES_POR_JOGADORA_MAX } from './estado'

/** O que a mesa responde à jogadora no quadro e no extintor, e a frase que ela lê. Nenhuma conta o que está escondido. */

export const RECUSAS_DO_QUADRO = ['indisponivel', 'longe', 'pausa', 'parado', 'cedo', 'seusBilhetes', 'cheio'] as const
export type RecusaNoQuadro = (typeof RECUSAS_DO_QUADRO)[number]

export const RESPOSTAS_DO_EXTINTOR = ['apagou', 'semFogo', 'indisponivel', 'longe', 'pausa', 'parado'] as const
export type RespostaDoExtintor = (typeof RESPOSTAS_DO_EXTINTOR)[number]

const RECUSAS: Readonly<Record<RecusaNoQuadro, string>> = {
  indisponivel: 'Não dá para fazer isso no quadro agora.',
  longe: 'Chegue mais perto do quadro.',
  pausa: 'O jogo está em pausa.',
  parado: 'Você não pode fazer isso agora.',
  cedo: 'Espere um instante para prender outro bilhete.',
  seusBilhetes: `Você já prendeu ${BILHETES_POR_JOGADORA_MAX} bilhetes. Tire um para prender outro.`,
  cheio: 'Não cabe mais bilhete neste quadro.',
}

const DO_EXTINTOR: Readonly<Record<RespostaDoExtintor, string>> = {
  apagou: 'O extintor apagou o fogo.',
  semFogo: 'Não há fogo ao alcance do extintor.',
  indisponivel: 'Não dá para usar o extintor agora.',
  longe: 'Chegue mais perto do extintor.',
  pausa: 'O jogo está em pausa.',
  parado: 'Você não pode fazer isso agora.',
}

export const NOVIDADE_NO_QUADRO = 'Há algo novo no quadro de investigação.'
export const QUADRO_VAZIO = 'Ainda não há nada preso aqui.'

export const textoDaRecusaNoQuadro = (motivo: RecusaNoQuadro): string => RECUSAS[motivo]
export const textoDoExtintor = (como: RespostaDoExtintor): string => DO_EXTINTOR[como]
