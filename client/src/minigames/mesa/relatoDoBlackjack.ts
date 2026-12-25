import { BANCA, type EventoBlackjack, type JogadorBlackjack, type LanceBlackjack, type MaoBlackjack, type VisaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import { ehBlackjack, pontosDaMao, VINTE_E_UM } from '../../lib/jogosDeMesa/pontosDoBlackjack'
import { nomeDaCartaFrancesa } from './cartaFrancesa'
import { nomeDoLugar, plural } from './comum'

/** Os textos da mesa de Blackjack: os pontos, o que acabou de acontecer, o resultado de cada mão e o que dá para fazer agora. */

export const fichas = (n: number): string => plural(n, 'ficha', 'fichas')
/** "+30", "0", "−20". */
export const comSinal = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

/** Com ás valendo 11 e a mão ainda aberta, os dois totais: "7 ou 17". */
export function textoDosPontos(cartas: readonly string[], aberta: boolean): string {
  const { total, mole } = pontosDaMao(cartas)
  return aberta && mole && total < VINTE_E_UM ? `${total - 10} ou ${total}` : `${total}`
}

export function textoDoResultado(m: MaoBlackjack): string {
  if (m.resultado === null) return ''
  const { tipo, ganhou } = m.resultado
  if (tipo === 'empatou') return 'Empatou'
  const nome = tipo === 'blackjack' ? 'Blackjack' : tipo === 'venceu' ? 'Venceu' : m.fim === 'estourou' ? 'Estourou' : m.fim === 'rendeu' ? 'Largou' : 'Perdeu'
  return `${nome} ${comSinal(ganhou)}`
}

/** Na placa com duas mãos só cabe o número; a frase inteira continua no nome lido em voz alta. */
export function notaCurta(m: MaoBlackjack, pago: boolean): string {
  if (pago && m.resultado !== null) return m.resultado.tipo === 'empatou' ? 'Igual' : comSinal(m.resultado.ganhou)
  return comSinal(-m.aposta)
}

/** As fichas dele antes de a banca pagar: enquanto ela vira as cartas, o número não pode contar o fim. */
export function fichasAntesDePagar(j: JogadorBlackjack, banca: VisaoBlackjack['banca'], pilhaNova: number): number {
  const seguro = j.seguro ?? 0
  const voltou = j.maos.reduce((soma, m) => soma + (m.resultado === null ? 0 : m.aposta + m.resultado.ganhou), 0)
  const doSeguro = seguro > 0 && ehBlackjack(banca.flatMap((c) => c ?? [])) ? seguro * 3 : 0
  return j.fichas - voltou - doSeguro - pilhaNova
}

function relatoDoEvento(e: EventoBlackjack, quem: (lugar: number) => string): string {
  const nome = e.lugar === BANCA ? 'A banca' : quem(e.lugar)
  const carta = e.carta === undefined ? '' : nomeDaCartaFrancesa(e.carta)
  switch (e.tipo) {
    case 'embaralhou':
      return 'A banca embaralhou.'
    case 'apostou':
      return `${nome} apostou ${e.valor ?? 0}.`
    case 'deu':
      return 'Cartas na mesa.'
    case 'segurou':
      return `${nome} fez seguro.`
    case 'pediu':
      return `${nome} pediu e veio ${carta}.`
    case 'parou':
      return `${nome} parou.`
    case 'dobrou':
      return `${nome} dobrou e veio ${carta}.`
    case 'dividiu':
      return `${nome} dividiu o par.`
    case 'rendeu':
      return `${nome} largou a mão.`
    case 'estourou':
      return `${nome} estourou.`
    case 'vinteUm':
      return `${nome} fez 21.`
    case 'virou':
      return `A banca virou ${carta}: ${e.valor ?? 0}.`
    case 'bancaPediu':
      return `A banca comprou ${carta}: ${e.valor ?? 0}.`
    case 'pagou':
      return (e.valor ?? 0) > VINTE_E_UM ? 'A banca estourou.' : `A banca ficou com ${e.valor ?? 0}.`
    case 'pilha':
      return `${nome} recebeu outra pilha de ${e.valor ?? 0}.`
    case 'saiu':
      return `${nome} saiu.`
  }
}

/** As últimas coisas que já apareceram na mesa (`ate`), da mais velha para a mais nova. */
export function relatoDaMesaDeBlackjack(visao: VisaoBlackjack, nomes: readonly string[], ate: number, quantos: number): string {
  const quem = (lugar: number): string => (lugar === visao.lugar ? 'Você' : nomeDoLugar(nomes, lugar))
  return visao.eventos
    .filter((e) => e.n <= ate)
    .slice(-quantos)
    .map((e) => relatoDoEvento(e, quem))
    .join(' ')
}

/** Quem a mesa espera agora, sem contar esta tela. */
function esperados(visao: VisaoBlackjack): number[] {
  const { fase, vez } = visao
  if (fase === 'jogando') return vez === null ? [] : [vez.lugar]
  if (fase === 'banca') return visao.lugarDaBanca === null ? [] : [visao.lugarDaBanca]
  return visao.jogadores.flatMap((j, l) => (l === visao.lugarDaBanca || j.saiu ? [] : (fase === 'apostas' ? j.aposta === null : j.maos.length > 0 && j.seguro === null) ? [l] : []))
}

/** O que dá para fazer agora, em uma frase. Vazio = nada a dizer. */
export function dicaDoBlackjack(visao: VisaoBlackjack, lances: readonly LanceBlackjack[], nomes: readonly string[]): string {
  if (visao.lugar === null || visao.fim !== null) return ''
  const tem = (tipo: LanceBlackjack['tipo']): boolean => lances.some((l) => l.tipo === tipo)
  if (tem('apostar')) return 'Some as fichas da sua aposta, de 10 a 100.'
  if (tem('seguro')) return `Ás na banca. O seguro custa ${(visao.jogadores[visao.lugar]?.aposta ?? 0) / 2} e paga 2 por 1 se ela tiver blackjack.`
  if (tem('virar')) return 'Todos jogaram. Vire a sua carta.'
  if (tem('pagar')) return 'Compre mais uma, ou pague a mesa com o que tem.'
  if (tem('comprar')) return 'Com menos de 17, a banca compra.'
  if (tem('parar')) {
    const maos = visao.jogadores[visao.lugar]?.maos.length ?? 1
    return maos > 1 ? `Mão ${(visao.vez?.mao ?? 0) + 1} de ${maos}: peça ou pare.` : 'Peça para chegar perto de 21, ou pare.'
  }
  const [primeiro, ...outros] = esperados(visao).filter((l) => l !== visao.lugar)
  if (primeiro === undefined) return ''
  const falta = visao.fase === 'apostas' ? 'apostar' : visao.fase === 'seguro' ? 'responder ao seguro' : visao.fase === 'banca' ? 'jogar pela banca' : 'jogar'
  return outros.length === 0 ? `Esperando ${nomeDoLugar(nomes, primeiro)} ${falta}.` : `Esperando mais ${outros.length + 1} pessoas.`
}
