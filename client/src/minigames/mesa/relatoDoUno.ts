import type { EventoUno, LanceUno, VisaoUno } from '../../lib/jogosDeMesa/uno'
import { COR_NA_TELA, nomeDaCarta } from './cartaDoUno'
import { nomeDoLugar, plural } from './comum'

/** Os textos da mesa de Uno: o que acabou de acontecer e o que quem joga pode fazer agora. */

function relatoDoEvento(e: EventoUno, quem: (lugar: number) => string): string {
  const nome = quem(e.lugar)
  switch (e.tipo) {
    case 'rodada':
      return `${nome} deu as cartas.`
    case 'abriu':
      return e.carta === undefined ? '' : `A mesa abriu com ${nomeDaCarta(e.carta)}.`
    case 'jogou':
      return e.carta === undefined ? '' : `${nome} jogou ${nomeDaCarta(e.carta)}${e.cor === undefined ? '' : ` e escolheu ${COR_NA_TELA[e.cor].nome}`}.`
    case 'cor':
      return e.cor === undefined ? '' : `${nome} escolheu ${COR_NA_TELA[e.cor].nome}.`
    case 'comprou':
      return `${nome} comprou ${plural(e.quantas ?? 1, 'carta', 'cartas')}.`
    case 'passou':
      return `${nome} passou.`
    case 'perdeu':
      return `${nome} perdeu a vez.`
    case 'inverteu':
      return 'O sentido virou.'
    case 'gritou':
      return `${nome} gritou: Uno!`
    case 'acusou':
      return `${nome} acusou ${quem(e.com ?? e.lugar)}, que comprou ${e.quantas ?? 2}.`
    case 'trocou':
      return `${nome} trocou de mão com ${quem(e.com ?? e.lugar)}.`
    case 'girou':
      return `${nome} girou todas as mãos.`
    case 'saiu':
      return `${nome} saiu da partida.`
  }
}

/** As últimas coisas que aconteceram, da mais velha para a mais nova. */
export function relatoDaMesa(visao: VisaoUno, nomes: readonly string[], quantos: number): string {
  const quem = (lugar: number): string => (lugar === visao.lugar ? 'Você' : nomeDoLugar(nomes, lugar))
  return visao.eventos
    .slice(-quantos)
    .map((e) => relatoDoEvento(e, quem))
    .filter((texto) => texto !== '')
    .join(' ')
}

/** O que dá para fazer agora, em uma frase. Vazio = nada a dizer. */
export function dicaDaVez(visao: VisaoUno, lances: readonly LanceUno[]): string {
  if (visao.vez === null || visao.vez !== visao.lugar || visao.fimDaRodada !== null) return ''
  if (visao.cor === null) return 'A mesa abriu com um coringa: escolha a cor.'
  if (visao.comprada !== null) return 'A carta que você comprou serve: jogue ou passe.'
  const temJogada = lances.some((l) => l.tipo === 'jogar')
  if (visao.aPagar > 0) return temJogada ? `Responda ao ataque ou compre ${visao.aPagar}.` : `Nada responde ao ataque: compre ${visao.aPagar}.`
  if (temJogada) return 'Jogue uma das cartas levantadas ou compre.'
  return lances.some((l) => l.tipo === 'comprar') ? 'Nenhuma carta serve: compre uma.' : 'Nada serve e o monte acabou: passe.'
}
