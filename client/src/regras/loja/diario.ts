import type { GestoDela } from './agir'
import { mercadoria, type MundoDaLoja } from './mundo'
import type { Fala } from './pechincha'

/**
 * O QUE ACONTECEU NA LOJA, para o mestre: o que cada pessoa fez e o que a loja respondeu, numa lista só, do mais novo ao mais antigo. Nada
 * disto vai a jogadora nenhuma.
 */

export const LINHAS_DO_DIARIO = 40

export interface LinhaDoDiario {
  id: string
  /** Quem fez; `null` = foi a loja que falou. */
  quem: string | null
  texto: string
  vez: number
  /** A venda desta linha, enquanto ainda dá para desfazer. */
  venda?: string
}

const DISSE: Readonly<Record<Fala, string>> = { elogio: 'elogiou o trabalho', defeito: 'apontou um defeito', lote: 'disse que leva mais de um', blefe: 'ameaçou ir embora' }

/** O que o gesto dela vira no diário, lido no mundo de antes dele; `null` = não vira linha. A conta fechada não passa aqui: a linha é a da venda. */
export function relatoDe(mundo: MundoDaLoja, quem: string, gesto: GestoDela): string | null {
  const p = mundo.pessoas[quem]
  const chamada = (nome: string | undefined): string => nome?.toLocaleLowerCase('pt-BR') ?? 'uma coisa'
  switch (gesto.t) {
    case 'entrar': return p.dentro ? null : 'entrou na loja'
    case 'por': return `pôs ${chamada(mercadoria(mundo, gesto.m)?.coisa.nome)} na bandeja`
    case 'entregar': return `quer vender ${chamada(p.mochila.find((v) => v.id === gesto.v)?.coisa.nome)}`
    case 'pechinchar': return 'começou a pechinchar'
    case 'oferecer': return `ofereceu ${gesto.valor}`
    case 'dizer': return DISSE[gesto.fala]
    case 'aceitar': return 'aceitou o preço da loja'
    case 'largar': return p.negocio?.fim === null ? 'encerrou a conversa' : null
    case 'pagar': return gesto.fiado === true ? 'quer pendurar a conta' : 'quer fechar a conta'
    case 'senha': return 'disse uma palavra baixinho'
    case 'passarAVez': return 'passou a vez'
    default: return null
  }
}

/** Os gestos (do mais antigo ao mais novo) e os bilhetes juntos. Na mesma vez, a resposta da loja fica acima do gesto. O nome da coisa é o de verdade. */
export function diarioDe(mundo: MundoDaLoja, gestos: readonly LinhaDoDiario[]): LinhaDoDiario[] {
  const nomeDe = (coisa: { m: string } | { v: string }): string | undefined => ('m' in coisa ? mercadoria(mundo, coisa.m)?.coisa.nome : Object.values(mundo.pessoas).flatMap((p) => p.mochila).find((v) => v.id === coisa.v)?.coisa.nome)
  const naVez = new Map<number, number>()
  const bilhetes = mundo.bilhetes.map(({ texto, coisa, vez }): LinhaDoDiario => {
    const n = (naVez.get(vez) ?? 0) + 1
    naVez.set(vez, n)
    return { id: `bilhete-${vez}-${n}`, quem: null, texto: texto.replace('{i}', (coisa === undefined ? undefined : nomeDe(coisa)) ?? 'Uma coisa'), vez }
  })
  return [...gestos, ...bilhetes].sort((a, b) => a.vez - b.vez).slice(-LINHAS_DO_DIARIO).reverse()
}
