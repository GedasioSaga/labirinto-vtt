import type { EventoPoquer, LancePoquer } from '../../regras/cassino/poquer/estado'
import type { NomeDaMao } from '../../regras/cassino/poquer/maos'
import type { VisaoPoquer } from '../../regras/cassino/poquer/visao'
import { nomeDaCartaFrancesa } from './cartaFrancesa'
import { juntarNomes, nomeDoLugar } from './comum'

/** Os textos da mesa de Pôquer: o que acabou de acontecer, o que cada um está fazendo e o que esta tela espera. */

/** "1.840". */
export const emNumero = (n: number): string => n.toLocaleString('pt-BR')

export const textoDaColocacao = (posto: number): string => `${posto}º lugar`

const COM_A_MAO: Readonly<Record<NomeDaMao, string>> = {
  'Carta alta': 'com a carta mais alta',
  'Um par': 'com um par',
  'Dois pares': 'com dois pares',
  Trinca: 'com uma trinca',
  Sequência: 'com uma sequência',
  Flush: 'com um flush',
  'Full house': 'com um full house',
  Quadra: 'com uma quadra',
  'Straight flush': 'com um straight flush',
  'Royal flush': 'com um royal flush',
}

function relatoDoEvento(e: EventoPoquer, visao: VisaoPoquer, quem: (lugar: number) => string): string {
  const nome = quem(e.lugar)
  const valor = emNumero(e.valor ?? 0)
  switch (e.tipo) {
    case 'mao':
      return `Mão ${valor}.`
    case 'cegas':
      return `As cegas subiram: ${emNumero(visao.cegas.menor)} e ${emNumero(visao.cegas.maior)}.`
    case 'cega':
      return `${nome} pôs a cega de ${valor}.`
    case 'largou':
      return `${nome} largou.`
    case 'passou':
      return `${nome} passou.`
    case 'pagou':
      return e.tudo === true ? `${nome} pagou com tudo: ${valor}.` : `${nome} pagou ${valor}.`
    case 'apostou':
      return e.tudo === true ? `${nome} apostou tudo: ${valor}.` : `${nome} apostou ${valor}.`
    case 'aumentou':
      return e.tudo === true ? `${nome} apostou tudo: ${valor}.` : `${nome} aumentou para ${valor}.`
    case 'devolveu':
      return `${nome} pegou ${valor} de volta.`
    case 'virou':
      return `${(e.cartas?.length ?? 0) > 1 ? 'Vieram' : 'Veio'} ${juntarNomes((e.cartas ?? []).map(nomeDaCartaFrancesa))}.`
    case 'abriu':
      return `${nome} abriu a mão.`
    case 'ganhou':
      return `${nome} ganhou ${valor}${e.nome === undefined ? '' : ` ${COM_A_MAO[e.nome]}`}.`
    case 'eliminado':
      return `${nome} ficou em ${textoDaColocacao(e.valor ?? 0)}.`
    case 'tempo':
      return e.lugar === visao.meuLugar ? 'Seu tempo acabou.' : `O tempo de ${nome} acabou.`
    case 'saiu':
      return `${nome} saiu da mesa.`
  }
}

const EVENTOS_NO_RELATO = 2
const LANCES: readonly EventoPoquer['tipo'][] = ['largou', 'passou', 'pagou', 'apostou', 'aumentou']

/**
 * O aviso do tempo esgotado, quando foi ele que fechou a rodada: a rua nova (ou o pote) vem logo atrás e o tiraria do relato
 * sem ninguém ter lido. Na segunda rua que vira já é notícia velha.
 */
function tempoQueFechou(eventos: readonly EventoPoquer[]): EventoPoquer | null {
  const lance = eventos.map((e) => LANCES.includes(e.tipo)).lastIndexOf(true)
  const antes = eventos[lance - 1]
  return antes?.tipo === 'tempo' && eventos.slice(lance).filter((e) => e.tipo === 'virou').length <= 1 ? antes : null
}

/** O que acabou de acontecer, da mais velha para a mais nova; no fim da mão, quem levou quanto e quem mostrou as cartas depois. */
export function relatoDaMesaDePoquer(visao: VisaoPoquer, nomes: readonly string[]): string {
  const quem = (lugar: number): string => (lugar === visao.meuLugar ? 'Você' : nomeDoLugar(nomes, lugar))
  const daMao = visao.eventos.slice(visao.eventos.map((e) => e.tipo).lastIndexOf('mao') + 1)
  const contar = (lista: readonly EventoPoquer[]): string => lista.map((e) => relatoDoEvento(e, visao, quem)).join(' ')
  const comOTempo = (lista: readonly EventoPoquer[], deOnde: readonly EventoPoquer[]): string => {
    const tempo = tempoQueFechou(deOnde)
    return contar(tempo === null || lista.includes(tempo) ? lista : [tempo, ...lista])
  }
  const ultimoPote = daMao.map((e) => e.tipo).lastIndexOf('ganhou')
  if (visao.fase === 'fimDaMao' && ultimoPote >= 0) return comOTempo(daMao.filter((e, i) => e.tipo === 'ganhou' || (e.tipo === 'abriu' && i > ultimoPote)), daMao)
  // Quem saiu do torneio e as cegas novas vêm logo antes da mão: ainda são notícia.
  const desdeOUltimoPote = visao.eventos.slice(visao.eventos.map((e) => e.tipo).lastIndexOf('ganhou') + 1)
  const noticias = desdeOUltimoPote.filter((e) => e.tipo !== 'cega' && e.tipo !== 'mao')
  if (noticias.length > 0) return comOTempo(noticias.slice(-EVENTOS_NO_RELATO), noticias)
  return `Mão ${emNumero(visao.mao)}. As cegas são ${emNumero(visao.cegas.menor)} e ${emNumero(visao.cegas.maior)}.`
}

/** A última coisa que ele fez nesta rua. */
function naRua(visao: VisaoPoquer, lugar: number): string {
  const tipos = visao.eventos.map((e) => e.tipo)
  const daRua = visao.eventos.slice(Math.max(tipos.lastIndexOf('virou'), tipos.lastIndexOf('mao')) + 1)
  const ultimo = daRua.filter((e) => e.lugar === lugar && (e.tipo === 'passou' || e.tipo === 'pagou' || e.tipo === 'apostou' || e.tipo === 'aumentou')).pop()
  return ultimo?.tipo ?? ''
}

/** Uma ou duas palavras para a placa. */
export function situacaoDoLugar(visao: VisaoPoquer, lugar: number, robo: boolean, caiu: boolean): string {
  const j = visao.jogadores[lugar]
  if (j === undefined) return ''
  if (j.colocacao !== null) return textoDaColocacao(j.colocacao)
  if (caiu) return 'caiu'
  if (visao.fase === 'fimDaMao') {
    const ganhou = visao.pagos.some((p) => p.vencedores.includes(lugar))
    return j.nomeDaMao ?? (ganhou ? 'levou o pote' : j.situacao === 'largou' ? 'largou' : 'não mostrou')
  }
  if (j.situacao === 'largou') return 'largou'
  if (visao.fase === 'virando') return j.nomeDaMao ?? 'apostou tudo'
  if (j.situacao === 'tudo') return 'apostou tudo'
  if (visao.vezDe === lugar) return robo ? 'está pensando' : 'joga agora'
  return naRua(visao, lugar)
}

/** O que esta tela espera, em uma frase. Vazio = os botões já dizem. */
export function dicaDoPoquer(visao: VisaoPoquer, lances: readonly LancePoquer[], nomes: readonly string[]): string {
  const eu = visao.meuLugar === null ? undefined : visao.jogadores[visao.meuLugar]
  if (eu === undefined || visao.fim !== null) return ''
  if (eu.colocacao !== null) return `Você ficou em ${textoDaColocacao(eu.colocacao)}. Dá para assistir até o fim.`
  if (visao.fase === 'virando') return 'Ninguém mais aposta: as cartas viram uma por vez.'
  if (visao.fase === 'fimDaMao') return lances.length > 0 ? 'A próxima mão começa sozinha em instantes.' : 'Esperando os outros verem a mão.'
  if (lances.length > 0) return ''
  const daVez = `Vez de ${nomeDoLugar(nomes, visao.vezDe)}.`
  if (eu.situacao === 'largou') return `Você largou esta mão. ${daVez}`
  if (eu.situacao === 'tudo') return `Você apostou tudo. ${daVez}`
  return daVez
}
