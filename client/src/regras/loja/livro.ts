import type { Pin, Token } from '../../types/map'
import type { ContaNaLoja, EncomendaDaLoja, FiadoDaLoja, LivroDaLoja } from '../../types/mapa/loja'
import { AMIZADE_MAX } from './casa'

/**
 * O LIVRO DA LOJA (31/12/2026): quanto há no caixa, a amizade e o fiado de cada ficha, e as encomendas. Mora em `Pin.vitrine.livro`, só do
 * mestre, e muda na MESMA gravação da bolsa e da mochila. Quem mexe nele descreve a mudança com o antes e o depois (`MudancaNoLivro`), e a
 * mesma conta serve para fechar e para desfazer: o que já não é como estava devolve a frase, e nada muda.
 */

export const CONTAS_MAX = 200
export const ENCOMENDAS_MAX = 60
export const FIADOS_POR_CONTA_MAX = 30

/** O que o caixa precisa saber da regra para dizer quanto há hoje. */
export interface RegraDoCaixa {
  liga: boolean
  cheio: number
  /** Quanto do cheio volta por dia, em %. */
  volta: number
}
export const SEM_CAIXA: RegraDoCaixa = { liga: false, cheio: 0, volta: 0 }

export interface MudancaNoLivro {
  /** De quem é a conta. */
  de: string
  nome: string
  /** O que entrou (ou saiu) do caixa. */
  caixa: number
  amizade: number
  /** O dia em que a amizade subiu por este motivo: uma vez por dia cada um. `volta`: é o mestre desfazendo, e ela pode ter comprado de novo depois. */
  subiu?: { por: 'compra' | 'presente'; antes: number | null; depois: number | null; volta?: true }
  fiados: { antes: FiadoDaLoja | null; depois: FiadoDaLoja | null }[]
  encomenda?: { antes: EncomendaDaLoja | null; depois: EncomendaDaLoja | null }
}

type Ficha = Pick<Token, 'id' | 'characterId' | 'name'>

/** A conta desta ficha: a do personagem, senão a que era só do token. Quem nunca comprou tem uma em branco. */
export function contaDaFichaNaLoja(livro: LivroDaLoja | undefined, ficha: Ficha): ContaNaLoja {
  const contas = livro?.contas ?? []
  const achada = contas.find(({ de }) => de === ficha.characterId) ?? contas.find(({ de }) => de === ficha.id)
  return achada === undefined ? { de: ficha.characterId ?? ficha.id, nome: ficha.name } : { ...achada, nome: ficha.name }
}
export const contaNoLivro = (livro: LivroDaLoja | undefined, de: string, nome: string): ContaNaLoja => livro?.contas?.find((conta) => conta.de === de) ?? { de, nome }

export const dividaDe = (conta: Pick<ContaNaLoja, 'fiados'>): number => (conta.fiados ?? []).reduce((soma, { valor }) => soma + valor, 0)
/** O dia em que a primeira parte vence; `null` = não deve nada. */
export const venceEm = (conta: Pick<ContaNaLoja, 'fiados'>): number | null => (conta.fiados ?? []).reduce<number | null>((menor, { vence }) => (menor === null || vence < menor ? vence : menor), null)
/** Atrasa no dia seguinte ao do vencimento. */
export function atrasada(conta: Pick<ContaNaLoja, 'fiados'>, dia: number): boolean {
  const vence = venceEm(conta)
  return vence !== null && dia > vence
}

/**
 * Quanto há no caixa hoje. Volta uma parte do cheio por dia, e sozinho nunca passa do cheio; o que a loja ganhou a mais fica com ela. O
 * calendário que voltou atrás não tira nada. Calcula na leitura: só se grava com a próxima mudança.
 */
export function caixaDeHoje(livro: LivroDaLoja | undefined, dia: number, { cheio, volta }: Pick<RegraDoCaixa, 'cheio' | 'volta'>): number {
  const guardado = livro?.caixa
  if (guardado === undefined) return cheio
  if (guardado.tem >= cheio) return guardado.tem
  return Math.min(cheio, guardado.tem + Math.ceil((cheio * volta) / 100) * Math.max(0, dia - guardado.dia))
}

const igual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
/** As chaves em ordem: o mesmo registro lido do disco e feito agora compara igual. */
const registro = (e: EncomendaDaLoja | null): unknown => (e === null ? null : [e.id, e.de, e.texto, e.estado, e.item?.nome ?? null, e.preco ?? null, e.sinal ?? null, e.dias ?? null, e.chega ?? null])
const parcela = (f: FiadoDaLoja | null): unknown => (f === null ? null : [f.id, f.valor, f.dia, f.vence])

const MUDOU = 'A conta dela na loja mudou. Confira antes.'

/** A lista com o registro trocado; `null` = o de antes já não é aquele. */
function trocado<T extends { id: string }>(lista: readonly T[], antes: T | null, depois: T | null, cara: (x: T | null) => unknown): T[] | null {
  const id = antes?.id ?? depois?.id
  const agora = lista.find((x) => x.id === id) ?? null
  if (!igual(cara(agora), cara(antes))) return null
  if (agora === null) return depois === null ? [...lista] : [...lista, depois]
  return lista.flatMap((x) => (x !== agora ? [x] : depois === null ? [] : [depois]))
}

/** Só o que tem valor, e a conta em branco sai do livro. */
function contaLimpa({ de, nome, amizade, subiuEm, limite, fiados }: ContaNaLoja): ContaNaLoja | null {
  const dias = subiuEm === undefined || (subiuEm.compra === undefined && subiuEm.presente === undefined) ? undefined : subiuEm
  if (!amizade && dias === undefined && limite === undefined && (fiados ?? []).length === 0) return null
  return { de, nome, ...(amizade ? { amizade } : {}), ...(dias === undefined ? {} : { subiuEm: dias }), ...(limite === undefined ? {} : { limite }), ...(fiados === undefined || fiados.length === 0 ? {} : { fiados }) }
}

export function comAConta(livro: LivroDaLoja, conta: ContaNaLoja): LivroDaLoja {
  const limpa = contaLimpa(conta)
  const contas = livro.contas ?? []
  const novas = contas.some(({ de }) => de === conta.de) ? contas.flatMap((c) => (c.de !== conta.de ? [c] : limpa === null ? [] : [limpa])) : limpa === null ? contas : [...contas, limpa]
  const { contas: _antes, ...resto } = livro
  return novas.length === 0 ? resto : { ...resto, contas: novas }
}

const comEncomendas = (livro: LivroDaLoja, encomendas: EncomendaDaLoja[]): LivroDaLoja => {
  const { encomendas: _antes, ...resto } = livro
  return encomendas.length === 0 ? resto : { ...resto, encomendas }
}

const semDia = (subiuEm: ContaNaLoja['subiuEm'], por: 'compra' | 'presente', dia: number | null): ContaNaLoja['subiuEm'] => {
  const { [por]: _antes, ...outro } = subiuEm ?? {}
  return dia === null ? outro : { ...outro, [por]: dia }
}

/** O livro com a mudança, ou a frase de por que não dá. Nada fica negativo, e nada se escreve por cima do que mudou no meio. */
export function comMudanca(antes: LivroDaLoja | undefined, mudanca: MudancaNoLivro, dia: number, caixa: RegraDoCaixa): LivroDaLoja | string {
  let livro: LivroDaLoja = { ...antes }
  if (caixa.liga && mudanca.caixa !== 0) {
    const tem = caixaDeHoje(antes, dia, caixa) + mudanca.caixa
    if (tem < 0) return 'O caixa da loja não alcança isso hoje.'
    livro = { ...livro, caixa: { tem, dia } }
  }
  const conta = contaNoLivro(livro, mudanca.de, mudanca.nome)
  let { fiados = [] } = conta
  for (const { antes: era, depois } of mudanca.fiados) {
    const novos = trocado(fiados, era, depois, parcela)
    if (novos === null) return MUDOU
    fiados = novos
  }
  if (fiados.length > FIADOS_POR_CONTA_MAX) return 'O caderno da loja está cheio. Pague uma parte antes.'
  const { subiu } = mudanca
  const mesmoDia = subiu !== undefined && (conta.subiuEm?.[subiu.por] ?? null) === subiu.antes
  if (subiu !== undefined && !mesmoDia && subiu.volta !== true) return MUDOU
  if (mudanca.amizade !== 0 || mudanca.fiados.length > 0 || subiu !== undefined) {
    const nova = comAConta(livro, {
      ...conta, nome: mudanca.nome, amizade: Math.min(AMIZADE_MAX, Math.max(0, (conta.amizade ?? 0) + mudanca.amizade)), fiados, subiuEm: subiu !== undefined && mesmoDia ? semDia(conta.subiuEm, subiu.por, subiu.depois) : conta.subiuEm,
    })
    if ((nova.contas?.length ?? 0) > CONTAS_MAX) return 'O caderno da loja está cheio.'
    livro = nova
  }
  if (mudanca.encomenda !== undefined) {
    const { antes: era, depois } = mudanca.encomenda
    const novas = trocado(livro.encomendas ?? [], era, depois, registro)
    if (novas === null) return 'Esse pedido já mudou. Confira antes.'
    if (novas.length > ENCOMENDAS_MAX) return 'A loja não aceita mais encomendas agora.'
    livro = comEncomendas(livro, novas)
  }
  return livro
}

export const inversa = (m: MudancaNoLivro): MudancaNoLivro => ({
  de: m.de, nome: m.nome, caixa: -m.caixa, amizade: -m.amizade,
  ...(m.subiu === undefined ? {} : { subiu: { por: m.subiu.por, antes: m.subiu.depois, depois: m.subiu.antes, volta: true as const } }),
  fiados: [...m.fiados].reverse().map(({ antes, depois }) => ({ antes: depois, depois: antes })),
  ...(m.encomenda === undefined ? {} : { encomenda: { antes: m.encomenda.depois, depois: m.encomenda.antes } }),
})

/** `null` = nada a escrever: a loja sem regra nova não ganha livro. */
export function mudancaOuNada(m: MudancaNoLivro, caixa: RegraDoCaixa): MudancaNoLivro | null {
  const doCaixa = caixa.liga ? m.caixa : 0
  return doCaixa === 0 && m.amizade === 0 && m.subiu === undefined && m.fiados.length === 0 && m.encomenda === undefined ? null : { ...m, caixa: doCaixa }
}

/** A cópia de um ponto leva a loja, e não o livro: dívida e amizade são da loja de onde veio. */
export function pinoSemOLivro(pin: Pin): Pin {
  if (pin.vitrine?.livro === undefined) return pin
  const { livro: _livro, ...vitrine } = pin.vitrine
  return { ...pin, vitrine }
}
