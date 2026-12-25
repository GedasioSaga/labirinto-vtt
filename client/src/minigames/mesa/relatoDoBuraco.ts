import { duplaNoBuraco, metaDaPartida, type ContaDaMao, type DuplaDoBuraco, type EventoBuraco, type VisaoBuraco } from '../../lib/jogosDeMesa/buraco'
import type { Carta } from '../../lib/jogosDeMesa/cartas'
import { lerCartaFrancesa } from '../../lib/jogosDeMesa/frances'
import { canastraDe, lerJogo, lixoFechado, naipeDoJogo, valeTrinca } from '../../lib/jogosDeMesa/jogosDoBuraco'
import { NAIPE_NA_TELA, nomeDaCartaFrancesa, nomeDoValor } from './cartaFrancesa'
import { juntarNomes, nomeDoLugar, plural } from './comum'

/** Os textos da mesa de Buraco: os jogos, o que acabou de acontecer, o que dá para fazer agora e as contas da mão. */

const CENTENA = 1000
/** "1.240"; o sinal de menos é o da conta, e não o hífen. */
export const pontosNaTela = (n: number): string => {
  const inteiro = Math.abs(n)
  const texto = inteiro < CENTENA ? `${inteiro}` : `${Math.floor(inteiro / CENTENA)}.${`${inteiro % CENTENA}`.padStart(3, '0')}`
  return n < 0 ? `−${texto}` : texto
}

export function lugaresDaDuplaDoBuraco(visao: VisaoBuraco, dupla: DuplaDoBuraco): number[] {
  return Array.from({ length: visao.lugares }, (_, l) => l).filter((l) => duplaNoBuraco(l) === dupla)
}

/** "Nós" e "Eles" para quem joga em dupla; a dois, "Você" e o nome; para quem assiste, os nomes. */
export function rotuloDoLado(visao: VisaoBuraco, nomes: readonly string[], dupla: DuplaDoBuraco): string {
  const lugares = lugaresDaDuplaDoBuraco(visao, dupla)
  if (visao.lugar !== null && visao.lugares === 4) return lugares.includes(visao.lugar) ? 'Nós' : 'Eles'
  return juntarNomes(lugares.map((l) => (l === visao.lugar ? 'Você' : nomeDoLugar(nomes, l))))
}

const valorDaPonta = (carta: Carta | undefined): string => {
  const valor = carta === undefined ? null : lerCartaFrancesa(carta).valor
  return valor === null ? 'curinga' : nomeDoValor(valor).toLowerCase()
}

/** "Sequência de copas, do 3 ao 9, 7 cartas, canastra limpa". */
export function nomeDoJogoNaMesa(cartas: readonly Carta[], comTrinca: boolean): string {
  const jogo = lerJogo(cartas, comTrinca)
  if (jogo === null) return plural(cartas.length, 'carta', 'cartas')
  const naipe = naipeDoJogo(jogo)
  const canastra = canastraDe(jogo)
  const oQue = naipe === null ? `Trinca de ${valorDaPonta(jogo.ordem[0])}` : `Sequência de ${NAIPE_NA_TELA[naipe].nome}, de ${valorDaPonta(jogo.ordem[0])} a ${valorDaPonta(jogo.ordem[jogo.ordem.length - 1])}`
  return [oQue, plural(jogo.ordem.length, 'carta', 'cartas'), canastra === null ? (jogo.curinga === null ? '' : 'com curinga') : `canastra ${canastra}`].filter((t) => t !== '').join(', ')
}

function relatoDoEvento(e: EventoBuraco, quem: (lugar: number) => string): string {
  const nome = quem(e.lugar)
  const [carta] = e.cartas ?? []
  const fechou = e.canastra === undefined ? '.' : ` e fechou uma canastra ${e.canastra}!`
  switch (e.tipo) {
    case 'mao':
      return `${nome} deu as cartas.`
    case 'comprou':
      return `${nome} comprou.`
    case 'lixo':
      return `${nome} levou o lixo (${plural(e.quantas ?? 0, 'carta', 'cartas')}).`
    case 'baixou':
      return `${nome} baixou um jogo${fechou}`
    case 'completou':
      return carta === undefined ? '' : `${nome} pôs ${nomeDaCartaFrancesa(carta)} num jogo${fechou}`
    case 'descartou':
      // Sem a carta = o lixo fechado já a cobriu.
      return carta === undefined ? `${nome} descartou.` : `${nome} descartou ${nomeDaCartaFrancesa(carta)}.`
    case 'morto':
      return `${nome} pegou o morto.`
    case 'mortoNoMonte':
      return 'O monte acabou, e um morto virou monte.'
    case 'bateu':
      return `${nome} bateu!`
    case 'semCartas':
      return 'As cartas acabaram.'
  }
}

/** As últimas coisas que aconteceram, da mais velha para a mais nova. */
export function relatoDaMesaDeBuraco(visao: VisaoBuraco, nomes: readonly string[], quantos: number): string {
  const quem = (lugar: number): string => (lugar === visao.lugar ? 'Você' : nomeDoLugar(nomes, lugar))
  return visao.eventos
    .slice(-quantos)
    .map((e) => relatoDoEvento(e, quem))
    .filter((t) => t !== '')
    .join(' ')
}

/** O que falta para a dupla poder bater, em uma frase. */
export const oQueFaltaParaBater = (visao: VisaoBuraco): string => (visao.opcoes.bater === 1 ? 'sem uma canastra a dupla não bate' : 'sem uma canastra limpa a dupla não bate')

/** O que dá para fazer agora sem nenhuma carta marcada. Vazio = nada a dizer. */
export function dicaDoBuraco(visao: VisaoBuraco, nomes: readonly string[], podeLevarOLixo: boolean): string {
  if (visao.lugar === null || visao.vez === null) return ''
  if (visao.fimDaMao !== null) return 'Qualquer um da mesa pode dar as cartas.'
  if (visao.vez !== visao.lugar) return `${nomeDoLugar(nomes, visao.vez)} ${visao.fase === 'comprar' ? 'vai comprar' : 'está jogando'}. Você já pode arrumar a mão.`
  if (visao.fase === 'jogar') return 'Marque as cartas de um jogo para baixar, ou uma para descartar.'
  const topo = visao.lixo[visao.lixo.length - 1]
  if (!lixoFechado(visao.opcoes)) return topo === undefined ? 'Compre do monte: o lixo está vazio.' : 'Compre do monte ou leve o lixo.'
  if (topo === undefined || !podeLevarOLixo) return 'Compre do monte: a de cima do lixo não entra em nenhum jogo seu.'
  return 'Compre ou leve o lixo: clique no jogo aceso, ou marque duas cartas.'
}

export interface LinhaDaConta {
  nome: string
  pontos: [number, number]
}

const canastrasDitas = (c: ContaDaMao): string => (c.limpas + c.sujas === 0 ? 'nenhuma' : [...(c.limpas > 0 ? [plural(c.limpas, 'limpa', 'limpas')] : []), ...(c.sujas > 0 ? [plural(c.sujas, 'suja', 'sujas')] : [])].join(', '))

/** As linhas da conta da mão; a que não valeu nada para ninguém não aparece. */
export function linhasDaConta([a, b]: readonly [ContaDaMao, ContaDaMao]): LinhaDaConta[] {
  const linhas: LinhaDaConta[] = [
    { nome: 'Cartas na mesa', pontos: [a.cartas, b.cartas] },
    { nome: 'Canastras', pontos: [a.canastras, b.canastras] },
    { nome: 'Bater', pontos: [a.bateu, b.bateu] },
    { nome: 'Cartas que sobraram na mão', pontos: [a.naMao, b.naMao] },
    { nome: 'Sem pegar o morto', pontos: [a.morto, b.morto] },
  ]
  return linhas.filter((l) => l.pontos[0] !== 0 || l.pontos[1] !== 0)
}

export const canastrasDaConta = ([a, b]: readonly [ContaDaMao, ContaDaMao]): [string, string] => [canastrasDitas(a), canastrasDitas(b)]

/** "Mão 2, até 3.000 pontos". */
export const textoDaMao = (visao: VisaoBuraco): string => `Mão ${visao.mao}, até ${pontosNaTela(metaDaPartida(visao.opcoes))} pontos`

export const jogosDaDupla = (visao: VisaoBuraco, dupla: DuplaDoBuraco): readonly (readonly Carta[])[] => visao.jogos[dupla]
export const trincaNaMesa = (visao: VisaoBuraco): boolean => valeTrinca(visao.opcoes)
