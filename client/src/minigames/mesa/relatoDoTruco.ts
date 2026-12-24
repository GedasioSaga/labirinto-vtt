import { duplaDe, type Dupla, type EventoTruco, type LanceTruco, type VisaoTruco } from '../../lib/jogosDeMesa/truco'
import { nomeDaCartaFrancesa } from './cartaFrancesa'
import { juntarNomes, nomeDoLugar, plural } from './comum'

/** Os textos da mesa de Truco: as palavras do pedido, o que acabou de acontecer e o que dá para fazer agora. */

const PALAVRA: Readonly<Record<number, string>> = { 3: 'Truco', 6: 'Seis', 9: 'Nove', 12: 'Doze' }

/** Como se pede a mão que vale tanto: 3 é "Truco". */
export const palavraDoPedido = (vale: number): string => PALAVRA[vale] ?? `${vale}`

export const tentos = (n: number): string => plural(n, 'tento', 'tentos')

export function lugaresDaDupla(visao: VisaoTruco, dupla: Dupla): number[] {
  return Array.from({ length: visao.lugares }, (_, l) => l).filter((l) => duplaDe(l) === dupla)
}

/** "Ana e Caio"; com `eu` na dupla, "Você e Caio". */
export function nomesDaDupla(visao: VisaoTruco, nomes: readonly string[], dupla: Dupla): string {
  const lugares = lugaresDaDupla(visao, dupla).sort((a, b) => Number(b === visao.lugar) - Number(a === visao.lugar))
  return juntarNomes(lugares.map((l) => (l === visao.lugar ? 'Você' : nomeDoLugar(nomes, l))))
}

/** O nome curto no placar: quem joga lê "Nós" e "Eles"; a dois e para quem assiste, os nomes. */
export function rotuloDaDupla(visao: VisaoTruco, nomes: readonly string[], dupla: Dupla): string {
  if (visao.lugar !== null && visao.lugares === 4) return duplaDe(visao.lugar) === dupla ? 'Nós' : 'Eles'
  return nomesDaDupla(visao, nomes, dupla)
}

function relatoDoEvento(e: EventoTruco, quem: (lugar: number) => string): string {
  const nome = quem(e.lugar)
  switch (e.tipo) {
    case 'mao':
      return `${nome} deu as cartas.`
    case 'onze':
      return 'Mão de onze.'
    case 'ferro':
      return 'Mão de ferro: ninguém vê as próprias cartas.'
    case 'jogou':
      return e.carta === undefined ? '' : `${nome} jogou ${nomeDaCartaFrancesa(e.carta)}.`
    case 'cobriu':
      return `${nome} jogou uma carta virada para baixo.`
    case 'vaza':
      return e.empatou === true ? 'A vaza empatou.' : `${nome} levou a vaza.`
    case 'pediu':
    case 'aumentou':
      return `${nome} pediu ${palavraDoPedido(e.vale ?? 3).toLowerCase()}!`
    case 'aceitou':
      return `${nome} aceitou: a mão vale ${e.vale ?? 3}.`
    case 'correu':
      return `${nome} correu.`
    case 'fimDaMao':
      return e.empatou === true ? 'Ninguém ganhou a mão.' : ''
  }
}

/** As últimas coisas que aconteceram, da mais velha para a mais nova. */
export function relatoDaMesaDeTruco(visao: VisaoTruco, nomes: readonly string[], quantos: number): string {
  const quem = (lugar: number): string => (lugar === visao.lugar ? 'Você' : nomeDoLugar(nomes, lugar))
  return visao.eventos
    .slice(-quantos)
    .map((e) => relatoDoEvento(e, quem))
    .filter((texto) => texto !== '')
    .join(' ')
}

/** O que dá para fazer agora, em uma frase. Vazio = nada a dizer. */
export function dicaDoTruco(visao: VisaoTruco, lances: readonly LanceTruco[], nomes: readonly string[]): string {
  if (visao.lugar === null || visao.vez === null) return ''
  const tem = (tipo: LanceTruco['tipo']): boolean => lances.some((l) => l.tipo === tipo)
  if (visao.fimDaMao !== null) return tem('continuar') ? 'Você embaralha agora.' : `Esperando ${nomeDoLugar(nomes, visao.vez)} dar as cartas.`
  const minha = duplaDe(visao.lugar)
  if (visao.decide !== null || visao.pedido !== null) {
    const responde = visao.decide ?? (visao.pedido !== null && duplaDe(visao.pedido.lugar) === 0 ? 1 : 0)
    if (responde !== minha) return `Esperando ${lugaresDaDupla(visao, responde).map((l) => nomeDoLugar(nomes, l)).join(' ou ')} responder.`
    return visao.lugares === 4 ? 'Você ou a sua dupla responde. Sem pressa.' : 'Responda quando quiser.'
  }
  if (visao.vez !== visao.lugar) return ''
  if (visao.ferro) return 'Mão de ferro: escolha uma carta sem ver.'
  return tem('pedir') ? 'Jogue uma carta, ou peça mais antes de jogar.' : 'Jogue uma carta.'
}
