import { eventoDaCaixa } from '../../lib/preparo/fluxo'
import { comEvento, dadosDaSessao, semEvento } from '../../lib/preparo/sessoes'
import type { Acontecimento, CaixaDoFluxo, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from './preludio'

/**
 * O QUE FOI JOGADO VAI À LINHA DO TEMPO: cada caixa por onde o grupo passou vira
 * uma linha de "O que aconteceu" e o evento dela, com o mesmo id. É a mesma
 * porta da folha do roteiro: o que se leva aqui aparece lá, e tirar lá tira aqui.
 */

export interface Acontecido {
  readonly linha: Acontecimento
  readonly caixa: CaixaDoFluxo
}

/** Leva os que ainda não estão. A linha que o mestre já tinha mudado vale como ele a deixou. Devolve os ids levados. */
export async function levarAoTempo(sessao: Verbete, acontecidos: readonly Acontecido[]): Promise<readonly string[]> {
  const { tempo, mudarVerbete, mudarLinhaDoTempo } = usePreludio.getState()
  const jaEstao = new Set((tempo.tempo?.eventos ?? []).map((evento) => evento.id))
  const guardadas = new Map(dadosDaSessao(sessao).aconteceu.map((linha) => [linha.id, linha]))
  const levar = acontecidos.filter(({ linha }) => !jaEstao.has(linha.id)).map(({ linha, caixa }) => ({ caixa, linha: guardadas.get(linha.id) ?? linha }))
  if (levar.length === 0) return []
  mudarVerbete(sessao.id, (atual) => {
    const dados = dadosDaSessao(atual)
    const novas = levar.filter(({ linha }) => !dados.aconteceu.some((outra) => outra.id === linha.id)).map(({ linha }) => linha)
    return novas.length === 0 ? atual : { ...atual, sessao: { ...dados, aconteceu: [...dados.aconteceu, ...novas] } }
  })
  await mudarLinhaDoTempo((atual) => levar.reduce((novo, { linha, caixa }) => comEvento(novo, eventoDaCaixa(linha, caixa, sessao)), atual))
  return levar.map(({ linha }) => linha.id)
}

/** Desfaz o levar: os eventos saem da linha do tempo, e as linhas de "O que aconteceu" também. */
export async function tirarDoTempo(sessaoId: string, ids: readonly string[]): Promise<void> {
  const { mudarVerbete, mudarLinhaDoTempo } = usePreludio.getState()
  mudarVerbete(sessaoId, (atual) => {
    const dados = dadosDaSessao(atual)
    return { ...atual, sessao: { ...dados, aconteceu: dados.aconteceu.filter((linha) => !ids.includes(linha.id)) } }
  })
  await mudarLinhaDoTempo((atual) => ids.reduce(semEvento, atual))
}
