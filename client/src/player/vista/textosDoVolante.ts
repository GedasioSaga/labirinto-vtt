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
export const textoDePassar = (v: VolanteDela): string => `Passar ${peca(v)} para`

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
}
