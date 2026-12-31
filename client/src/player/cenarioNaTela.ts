import { create } from 'zustand'
import { revelacaoDoPino, type DadosDaRevelacao } from '../cenario/revelacao/doPino'
import { pinoDoVerbete, type VerbeteNaTela } from '../net/protocolo/verbetesRevelados'
import type { Pin } from '../types/map'
import { revelacaoDoVerbete } from './verbetesNaTela'

/**
 * "!" CENÁRIO NA TELA DO JOGADOR (P4): de onde a revelação datilografada abre
 * além do toque — o "Ler agora" do mestre, o "Ao chegar" e o "Ler de novo" do
 * caderno. A revelação é a de sempre (`CenarioOverlay`): até 4,6 s, "Pular",
 * e com movimento reduzido o texto chega inteiro.
 */

/** A revelação aberta; `pinId` = veio de um pino (fechar avisa o host que ele leu). */
export type RevelacaoAberta = DadosDaRevelacao & {
  readonly pinId?: string
  /** Animação de lugar: quem já viu vê a de 1 segundo; e o texto escrito junto, quando ele é o motivo de abrir. */
  readonly curta?: boolean
  readonly escreve?: boolean
  /** Veio de um cartão que o mestre mostrou (`shownPin`): ele espera por ela. */
  readonly mostrada?: number
}

/**
 * A revelação na tela: `leitura` é nova a cada abertura e entra no `key` do
 * overlay (`chaveDaRevelacao`). A revelação só lê o título e o texto ao montar
 * (`RevelacaoDoLocal`): sem remontar, um 2º "Ler agora" por cima do 1º trocava
 * o título e deixava a datilografia do 1º pino.
 */
export type RevelacaoNaTela = RevelacaoAberta & { readonly leitura: number; /** Quantas vezes o texto mudou com ela aberta (`comOCartaoDeAgora`). */ readonly refeita?: number }

/** O `key` do overlay: o pino e a leitura, para cada leitura recomeçar do zero. */
export function chaveDaRevelacao(revelacao: RevelacaoNaTela): string {
  return `${revelacao.pinId ?? 'sem-pino'}#${revelacao.leitura}`
}

/**
 * O cartão de um verbete, aberto, com o que a lista dela diz AGORA (24/12/2026): a seção que virou segredo some da
 * leitura também. A leitura é a mesma; o texto novo aparece inteiro, sem datilografar de novo. Nada mudou = a MESMA.
 */
export function comOCartaoDeAgora(aberta: RevelacaoNaTela | null, verbetes: readonly VerbeteNaTela[]): RevelacaoNaTela | null {
  const verbete = verbetes.find((um) => pinoDoVerbete(um.id) === aberta?.pinId)
  if (aberta === null || verbete === undefined) return aberta
  const agora = revelacaoDoVerbete(verbete)
  if (agora.nome === aberta.nome && agora.descricao === aberta.descricao && agora.imagem?.src === aberta.imagem?.src) return aberta
  return { ...aberta, ...agora, refeita: (aberta.refeita ?? 0) + 1 }
}

/** Só o painel, com o nome e o texto: o que o "Ler agora" e o caderno trazem. */
function soOPainel(nome: string, texto: string): DadosDaRevelacao {
  return { imagem: null, nome: nome.trim(), descricao: texto.trim(), quando: 'primeira' }
}

/**
 * A revelação do "Ler agora". O texto é o que o mestre mandou; o pino do
 * recorte, se já chegou com a imagem e a animação do cenário, empresta as duas.
 */
export function revelacaoDoLerAgora(
  lido: { readonly pinId: string; readonly nome: string; readonly texto: string },
  pino: Pin | undefined,
  verbetes: readonly VerbeteNaTela[] = [],
): RevelacaoAberta {
  // Um verbete revelado agora (24/12/2026): o retrato e o texto inteiro já chegaram na lista dela.
  const verbete = verbetes.find((um) => pinoDoVerbete(um.id) === lido.pinId)
  if (verbete !== undefined) return { ...revelacaoDoVerbete(verbete), pinId: lido.pinId }
  const doPino = pino === undefined ? null : revelacaoDoPino(pino)
  const base = doPino !== null && (doPino.imagem !== null || doPino.lugar !== undefined) ? { ...doPino, nome: lido.nome.trim(), descricao: lido.texto.trim() } : soOPainel(lido.nome, lido.texto)
  return { ...base, pinId: lido.pinId, escreve: true }
}

/** A revelação do "Ao chegar": a do pino, ou só o painel quando ele não tem animação. */
export function revelacaoAoChegar(pino: Pin): RevelacaoAberta {
  const doPino = revelacaoDoPino(pino)
  return { ...(doPino ?? soOPainel(pino.nome ?? '', pino.description)), pinId: pino.id, escreve: true }
}

/** O próximo "!" do recorte que abre sozinho (a ficha chegou), fora os que esta tela já abriu. */
export function cenarioQueAbreAoChegar(pins: readonly Pin[] | undefined, jaAbriu: (pinId: string) => boolean): Pin | undefined {
  return pins?.find((pino) => pino.abreAoChegar === true && !jaAbriu(pino.id))
}

// ─── "Ler de novo" do caderno ──────────────────────────────────────────────

interface EstadoDaReleitura {
  pedido: { readonly id: number; readonly nome: string; readonly texto: string; readonly verbete?: VerbeteNaTela } | null
}

/** O caderno pede, a tela do mapa abre a revelação. Fica fora do painel para não passar por ele. */
export const useRelerCenario = create<EstadoDaReleitura>()(() => ({ pedido: null }))

let proximo = 1

export function lerDeNovo(nome: string, texto: string): void {
  useRelerCenario.setState({ pedido: { id: proximo++, nome, texto } })
}

/** O cartão de um verbete revelado, outra vez. */
export function lerVerbeteDeNovo(verbete: VerbeteNaTela): void {
  useRelerCenario.setState({ pedido: { id: proximo++, nome: verbete.nome, texto: verbete.texto, verbete } })
}

/** A revelação do "Ler de novo"; o pedido sai da fila. */
export function atenderReleitura(): RevelacaoAberta | null {
  const { pedido } = useRelerCenario.getState()
  if (pedido === null) return null
  useRelerCenario.setState({ pedido: null })
  // Com o id do cartão: se o mestre ocultar com ele aberto, ele fecha.
  if (pedido.verbete !== undefined) return { ...revelacaoDoVerbete(pedido.verbete), pinId: pinoDoVerbete(pedido.verbete.id) }
  return soOPainel(pedido.nome, pedido.texto)
}
