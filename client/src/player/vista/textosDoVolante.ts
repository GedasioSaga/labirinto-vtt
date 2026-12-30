import type { MotivoDoVolante, PedidoDoVolante, VolanteDela } from '../../net/protocoloDoVolante'

/** As frases do volante na tela dela. Com um timão lá dentro, fala-se em leme; sem ele, em volante. */

const peca = (v: Pick<VolanteDela, 'timao'>): string => (v.timao === true ? 'o leme' : 'o volante')

export function quemDirigeNaTela(v: VolanteDela): string {
  const quem = v.leme === 'eu' ? 'Você' : v.leme === 'vago' ? 'Ninguém' : (v.nome ?? 'Alguém')
  return v.timao === true ? `${quem} no leme` : `${quem} dirige`
}

export const textoDePegar = (v: VolanteDela): string => (v.timao === true ? 'Pegar o leme' : 'Dirigir')
export const textoDePedir = (v: VolanteDela): string => `Pedir ${peca(v)}`
export const textoDeLargar = (v: VolanteDela): string => `Largar ${peca(v)}`
export const textoDePassar = (v: VolanteDela): string => `Passar ${peca(v)}`

/** O que ela lê enquanto espera: quem dirige ofereceu o lugar; quem não dirige pediu. */
export const textoDaEspera = (v: VolanteDela): { comeco: string; resto: string } =>
  v.leme === 'eu' ? { comeco: v.timao === true ? 'Leme oferecido' : 'Volante oferecido', resto: ', esperando alguém aceitar' } : { comeco: 'Pedido feito', resto: ', esperando resposta' }

/**
 * Lá dentro e longe de onde se pilota não há botão: a tela diz o que falta para ele aparecer. `null` = nada a dizer (ela dirige,
 * está por fora ou já encosta).
 */
export function textoDeLonge(v: VolanteDela): { comeco: string; resto: string } | null {
  if (v.lugar !== 'dentro' || v.alcanca === true || v.leme === 'eu') return null
  const resto = ` para ${v.leme === 'vago' ? 'pegar' : 'pedir'} ${peca(v)}`
  if (v.timao === true) return { comeco: 'Chegue perto do timão', resto }
  return v.pilotaDaqui === true ? { comeco: 'Chegue perto de onde se pilota', resto } : { comeco: 'Daqui de dentro não se pilota', resto: ': para dirigir, saia' }
}

/** Ela lutava e mudou de cena por causa do veículo: a ordem dos turnos segue sem ela até ela voltar. */
export const textoForaDaOrdem = (v: VolanteDela): string => (v.lugar === 'dentro' ? 'Você saiu da ordem da luta. Volta à ordem ao sair do veículo' : 'Você saiu da ordem da luta. Volta à ordem ao voltar para dentro')

/** Com a cena em pausa todo botão some: a tela diz por quê, como o Colher (`regras/colheita/textos.ts`). Onde não se pilota, só o motivo. */
export function textoDaPausa(v: VolanteDela): { comeco: string; resto: string } {
  const comeco = 'O jogo está em pausa'
  if (v.leme === 'eu') return { comeco, resto: ': espere para pilotar' }
  if (v.lugar === 'dentro' && v.timao !== true && v.pilotaDaqui !== true) return { comeco, resto: '' }
  return { comeco, resto: `: espere para ${v.leme === 'vago' ? 'pegar' : 'pedir'} ${peca(v)}` }
}

export function textoDoPedido(pedido: PedidoDoVolante, v: VolanteDela): string {
  const quem = pedido.nome ?? 'Um colega'
  return pedido.tipo === 'pedir' ? `${quem} quer ${peca(v)}` : `${quem} quer passar ${peca(v)} para você`
}

export const RECADO_DO_VOLANTE: Record<MotivoDoVolante, string> = {
  ocupado: 'Já tem alguém dirigindo',
  longe: 'Chegue perto de onde se pilota',
  indisponivel: 'Isso já mudou. Olhe de novo quem dirige',
  pausa: 'O mestre pausou a cena',
  travada: 'Sua ficha está travada',
  congelada: 'Sua ficha está congelada',
  calma: 'Espere um pouco para pedir de novo',
  agoraNao: 'Agora não: o lugar continua ocupado',
  semResposta: 'Ninguém respondeu. Dá para tentar de novo',
  semPouso: 'Não dá para pousar aqui',
  semCarga: 'Não há o que erguer nem soltar aqui',
  cargaNaoCabe: 'Não dá para soltar a carga aqui',
  caiu: 'Destruído, ele não anda mais. Ninguém dirige',
}

/** O botão do gancho, com o nome do objeto como ela o lê. */
export const textoDoGuindaste = ({ acao, nome }: NonNullable<VolanteDela['guindaste']>): string => `${acao === 'erguer' ? 'Erguer' : 'Soltar'}: ${nome}`
