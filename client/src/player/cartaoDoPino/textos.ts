import type { PinExitLabel, PinPassage, StairDirection } from '../../types/map'
import type { LockAnswerPhase } from '../playerConnection'
import { stairTravelLabel } from '../../lib/stairTravel'
import { PASS_CHECK_TEXT } from '../travelNotice'

// Os textos fixos do cartão do pino (`PlayerPinCard.tsx`) e as contas pequenas que escolhem entre eles.

export const TEXTO_LONGE ='Chegue mais perto para passar'
/** Fogo sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DO_FOGO_NO_PINO = 'Fogo na floresta. Encoste no selo e toque em "Apagar o fogo".'
export const TEXTO_LONGE_DO_FOGO = 'Chegue mais perto para apagar o fogo.'
/** Debaixo do "Apagar o fogo": sozinho é aqui; a equipe, o mestre chama. */
export const TEXTO_FOGO_EM_EQUIPE = 'Sozinho, com a sua ferramenta. Em equipe, o mestre chama.'
/** Bolha "pino" sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DA_BOLHA_NO_PINO = `Bolha d'Água. Encoste no selo e toque em "Apagar com bolhas".`
export const TEXTO_LONGE_DA_BOLHA = 'Chegue mais perto para apagar com bolhas.'
/** Debaixo do "Apagar com bolhas": sozinho é aqui; a equipe, o mestre chama. */
export const TEXTO_BOLHA_EM_EQUIPE = 'Sozinho, aqui mesmo. Em equipe, o mestre chama.'
/** Alavanca "pino" sem como pedir daqui (o cartão que o mestre mostrou): o título da cena vem na frente. */
export const TEXTO_DA_ALAVANCA_NO_PINO = 'Encoste no selo e toque em "Girar a alavanca".'
export const TEXTO_LONGE_DA_ALAVANCA = 'Chegue mais perto para girar a alavanca.'
/** Debaixo do "Girar a alavanca": sozinho é aqui; a equipe, o mestre chama. */
export const TEXTO_ALAVANCA_EM_EQUIPE = 'Sozinho, aqui mesmo. Em equipe, o mestre chama.'
/** A mesa de alquimia sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DA_ALQUIMIA_NO_PINO = 'Mesa de alquimia. Encoste a ficha e toque em "Usar a mesa".'
export const TEXTO_LONGE_DA_ALQUIMIA = 'Chegue mais perto para usar a mesa.'
/** A máquina e o balcão do cassino sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DO_CASSINO_NO_PINO = 'Cassino. Encoste a ficha para usar.'
export const TEXTO_LONGE_DO_CASSINO = 'Chegue mais perto para usar.'
/** Pesca "O jogador começa no selo" sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DA_PESCA_NO_PINO = 'Pesca. Encoste no selo e toque em "Pescar".'
export const TEXTO_LONGE_DA_PESCA = 'Chegue mais perto para pescar.'
/** Tiro "O jogador começa no selo" sem como pedir daqui (o cartão que o mestre mostrou). */
export const TEXTO_DO_TIRO_NO_PINO = 'Barraca de tiro. Encoste no selo e toque em "Atirar".'
export const TEXTO_LONGE_DO_TIRO = 'Chegue mais perto para atirar.'
export const TEXTO_LONGE_DO_PUZZLE = 'Chegue mais perto para examinar.'

/** O que o cartão diz de cada resposta do host. */
export const TEXTO_DA_FECHADURA: Record<Exclude<LockAnswerPhase, 'sending'>, string> = {
  wrong: 'Não abre.',
  too_soon: 'Espere um instante antes de tentar de novo.',
  open: 'Abriu.',
}

/** O que o cartão diz da passagem fechada, depois do motivo (ou do "Está trancada"). */
export const FECHADA_SEM_PASSAR = 'Não dá para passar por aqui agora.'
/** A trancada que aceita tentativas: quem abre é o mestre. */
export const SO_O_MESTRE_ABRE = 'Só o mestre pode abrir.'

/** Os rótulos das saídas em português corrido: "Porta", "Porta e Poço", "Porta, Poço e Grade". */
export function juntarRotulos(saidas: readonly PinExitLabel[]): string {
  const rotulos = saidas.map((saida) => saida.rotulo)
  if (rotulos.length <= 1) return rotulos.join('')
  return `${rotulos.slice(0, -1).join(', ')} e ${rotulos[rotulos.length - 1]}`
}

/** Etiqueta da passagem cujo par é a chegada oculta (mão única). */
export const ETIQUETA_SO_IDA = 'Só ida'
/** O que a pergunta de confirmação acrescenta numa passagem só de ida. */
export const AVISO_SO_IDA = 'Não dá para voltar por este caminho.'

/** O que o cartão diz em cada passo da passagem, por modo do pino. */
export interface TextosDaPassagem {
  botao: string
  esperando: string
  /** Só na pergunta que ainda abre: "Quem passa?" (2 fichas ou mais) e a passagem só de ida. */
  pergunta: string
  confirmar: string
  /** Linha pequena embaixo do botão: o que acontece além do gesto (o modo com passe). */
  aviso?: string
}

export const TEXTOS_PEDE: TextosDaPassagem = {
  botao: 'Pedir para passar',
  esperando: 'Pedido enviado ao mestre',
  pergunta: 'Pedir ao mestre para passar por aqui?',
  confirmar: 'Pedir',
}

/** Trancada que aceita tentativas: não é "passar", é pedir que o mestre abra. */
export const TEXTOS_TRANCADA: TextosDaPassagem = {
  botao: 'Pedir ao mestre',
  esperando: 'Pedido enviado ao mestre',
  pergunta: 'Pedir ao mestre para abrir a passagem?',
  confirmar: 'Pedir',
}

/** Livre: ninguém é interrompido, então o cartão não fala em mestre. */
export const TEXTOS_LIVRE: TextosDaPassagem = {
  botao: 'Passar',
  esperando: 'Passando…',
  pergunta: 'Passar por aqui?',
  confirmar: 'Passar',
}

/**
 * Passe (crachá, catraca): o cartão não sabe se o jogador tem o passe — o que
 * abre a catraca nunca chega aqui (`lib/fogFilter.ts`). Então ele tenta, e diz
 * de antemão o que acontece sem o passe, numa linha embaixo do botão (decisão
 * 5 do mestre, 12/11/2026: o "Passar" vai num toque, sem pergunta).
 */
export const TEXTOS_PASSE: TextosDaPassagem = {
  botao: 'Passar',
  esperando: PASS_CHECK_TEXT,
  pergunta: 'Passar por aqui?',
  confirmar: 'Passar',
  aviso: 'Sem o passe, o pedido vai ao mestre.',
}

/** Os textos do modo do pino; trancada não oferece botão, e cai nos do pedido. */
export function textosDaPassagem(passagem: PinPassage): TextosDaPassagem {
  if (passagem === 'livre') return TEXTOS_LIVRE
  if (passagem === 'passe') return TEXTOS_PASSE
  return TEXTOS_PEDE
}

/** A porta de um veículo com mapa de dentro (26/12/2026): "Entrar", e não "Passar". Os modos são os do pino. */
export function textosDoVeiculo(passagem: PinPassage): TextosDaPassagem {
  if (passagem === 'livre') return { ...TEXTOS_LIVRE, botao: 'Entrar', esperando: 'Entrando…', pergunta: 'Entrar no veículo?', confirmar: 'Entrar' }
  if (passagem === 'passe') return { ...TEXTOS_PASSE, botao: 'Entrar', pergunta: 'Entrar no veículo?', confirmar: 'Entrar' }
  return { ...TEXTOS_PEDE, botao: 'Pedir para entrar', pergunta: 'Pedir ao mestre para entrar no veículo?' }
}

/**
 * CHAVE ABRE PORTA: o pino trancado que a chave da mochila abre. O cartão diz
 * o nome do item que o jogador já carrega — nunca o que o pino pede — e passa
 * sem falar em mestre, como o livre. Na ESCADA trancada a pergunta fala o
 * sentido ("Usar Chave e subir?"), e nunca o nome do andar.
 */
export function textosDaChave(chave: string, direction: StairDirection | undefined): TextosDaPassagem {
  const destino = direction === undefined ? 'passar por aqui' : stairTravelLabel(direction).toLowerCase()
  return {
    botao: `Usar ${chave}`,
    esperando: 'Passando…',
    pergunta: `Usar ${chave} e ${destino}?`,
    confirmar: 'Usar',
  }
}

/**
 * Escada: o cartão fala o sentido ("Subir", "Descer") em vez de "passar por
 * aqui". Livre e passe continuam "Passar" no botão — é o mesmo gesto da porta.
 */
export function textosDaEscada(direction: StairDirection, passagem: PinPassage): TextosDaPassagem {
  const verbo = stairTravelLabel(direction)
  const minusculo = verbo.toLowerCase()
  if (passagem === 'livre') return { ...TEXTOS_LIVRE, pergunta: `${verbo} por aqui?` }
  if (passagem === 'passe') return { ...TEXTOS_PASSE, pergunta: `${verbo} por aqui?` }
  return { ...TEXTOS_PEDE, botao: `Pedir para ${minusculo}`, pergunta: `Pedir ao mestre para ${minusculo}?` }
}
