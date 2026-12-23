import { describe, expect, it } from 'vitest'
import { MINIGAME_ALQUIMIA_PADRAO } from '../minigames/alquimia/tipos'
import type { CarriedItem } from '../types/map'
import { criarAlquimiaNoHost, type FeitoDaAlquimia, type MesaNaHora } from './alquimiaNoHost'

/**
 * ALQUIMIA, o lado do mestre (docs/design/alquimia/ENCAIXE.md, teste 2): a mochila só muda quando o frasco sai, uma vez só, por
 * mais que a mensagem se repita, a conexão caia ou a página recarregue.
 */

const planta = (id: string, itemId: string, quantidade: number): CarriedItem => ({ id, nome: itemId, itemId, empilhavel: true, quantidade })
const MOCHILA = [planta('v1', 'alq_raiz_purifica', 2), planta('v2', 'alq_lirio_amarelo', 2)]
const BOA = [0.85, 0.85, 0.85]

/** A mesa com um jogador, um relógio na mão e a mochila de verdade: o que o mestre muda aparece em `mochila`. */
function bancada() {
  let relogio = 0
  let numero = 0
  let noAr = true
  let mochila: CarriedItem[] = MOCHILA.map((vaga) => ({ ...vaga }))
  const host = criarAlquimiaNoHost({ conexaoDe: () => (noAr ? 'c1' : null), randomId: () => `n${(numero += 1)}`, agora: () => relogio })
  const mesa = (): MesaNaHora => ({ minigame: MINIGAME_ALQUIMIA_PADRAO, mochila, frascoDoMestre: () => null })
  const vale = (feito: FeitoDaAlquimia) => {
    if (feito.mochila !== undefined) mochila = feito.mochila
    return feito.outbound.map((saida) => saida.msg)
  }
  const [aberta] = host.pedir('mesa', MINIGAME_ALQUIMIA_PADRAO, 'ana', 'ficha')
  if (aberta?.msg.type !== 'alquimia.mesa') throw new Error('a bancada não abriu')
  const { sessao } = aberta.msg
  return {
    preparar: (vez: number) => {
      const [msg] = vale(host.preparar('ana', { type: 'alquimia.preparar', sessao, receita: 'antidoto', vez }, mesa()))
      return msg
    },
    fim: (preparo: string, notas = BOA) => vale(host.fim('ana', { type: 'alquimia.fim', sessao, preparo, notas }, mesa())),
    passa: (segundos: number) => (relogio += segundos * 1000),
    cai: () => {
      noAr = false
      host.caiu('ana')
      noAr = true
      return host.entrou('ana').map((saida) => saida.msg)
    },
    tem: () => Object.fromEntries(mochila.map((vaga) => [vaga.itemId, vaga.quantidade ?? 1])),
    esvazia: () => (mochila = []),
  }
}

const numeroDe = (msg: ReturnType<ReturnType<typeof bancada>['preparar']>): string => {
  if (msg?.type !== 'alquimia.preparo') throw new Error(`esperava o número do preparo, veio ${JSON.stringify(msg)}`)
  return msg.preparo
}
const INTEIRA = { alq_raiz_purifica: 2, alq_lirio_amarelo: 2 }

describe('alquimia no mestre: gasta uma vez, entrega uma vez', () => {
  it('largar no meio, cair e virar borra não gastam nada, e a queda devolve a bancada', () => {
    const b = bancada()
    const largado = numeroDe(b.preparar(1))
    const outro = numeroDe(b.preparar(2))
    expect(outro).not.toBe(largado)
    b.passa(60)
    expect(b.fim(largado)).toEqual([])
    expect(b.cai()).toMatchObject([{ type: 'alquimia.mesa', volta: true }])
    expect(b.fim(outro)).toEqual([])
    const terceiro = numeroDe(b.preparar(3))
    b.passa(60)
    expect(b.fim(terceiro, [0.2, 0.3, 0.1])).toMatchObject([{ type: 'alquimia.frasco', qualidade: 'borra', frascos: 0 }])
    expect(b.tem()).toEqual(INTEIRA)
  })

  it('terminar gasta uma vez e entrega um frasco, e a mensagem repetida não dá o segundo', () => {
    const b = bancada()
    const preparo = numeroDe(b.preparar(1))
    // O mesmo clique outra vez: o mesmo número.
    expect(numeroDe(b.preparar(1))).toBe(preparo)
    b.passa(60)
    const [frasco] = b.fim(preparo)
    expect(frasco).toMatchObject({ type: 'alquimia.frasco', qualidade: 'boa', frascos: 1 })
    const depois = { alq_raiz_purifica: 1, alq_lirio_amarelo: 1, alq_antidoto: 1 }
    expect(b.tem()).toEqual(depois)
    expect(b.fim(preparo)).toEqual([frasco])
    // Caiu antes de ouvir: ouve na volta, sem outro frasco.
    expect(b.cai()).toEqual([frasco])
    expect(b.preparar(1)).toEqual(frasco)
    expect(b.tem()).toEqual(depois)
  })

  it('sem ingrediente não há preparo, nem frasco se ele saiu da mochila no meio, nem nota antes da hora', () => {
    const b = bancada()
    const apressado = numeroDe(b.preparar(1))
    b.passa(1)
    expect(b.fim(apressado)).toMatchObject([{ type: 'alquimia.recusado', motivo: 'cedo' }])
    const preparo = numeroDe(b.preparar(2))
    b.passa(60)
    b.esvazia()
    expect(b.fim(preparo)).toMatchObject([{ type: 'alquimia.recusado', motivo: 'falta' }])
    expect(b.preparar(3)).toMatchObject({ type: 'alquimia.recusado', motivo: 'falta' })
    expect(b.tem()).toEqual({})
  })
})
