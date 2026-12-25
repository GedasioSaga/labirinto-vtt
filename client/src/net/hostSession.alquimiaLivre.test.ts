import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { MINIGAME_ALQUIMIA_NOVO } from '../minigames/alquimia/tipos'
import type { AlquimiaDoGrupo } from '../regras/alquimia/grupo'
import { cadernoDoMestre, revelarPagina } from '../regras/alquimia/livre/caderno'
import { itemParaDar } from '../lib/itemParaDar'
import { ITENS_DE_FABRICA } from '../regras/alquimia/itens'
import { INGREDIENTES } from '../regras/alquimia/tabela'
import type { CarriedItem, MapData } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'

/**
 * A MISTURA LIVRE NO FIO (docs/design/alquimia/DESENHO.md): as 93 páginas do caderno do mestre são a isca, com o nome, o efeito e o id do
 * frasco. Nenhuma sai em mensagem nenhuma, para nenhuma das duas, antes de alguém fazer a mistura ou de o mestre mostrar a página.
 */

const MOCHILA: CarriedItem[] = ITENS_DE_FABRICA.filter(({ id }) => INGREDIENTES.some(({ itemId }) => itemId === id)).map((item, i) => ({ ...itemParaDar(item, []), id: `v${i}`, quantidade: 3 }))
const MAPA: MapData = {
  ...createEmptyMap('m', 'M', 20, 20, 50),
  tokens: ['ana', 'bia'].map((id, i) => ({ id, characterId: null, name: id, x: 200 + i * 20, y: 200, size: 1, image: null, mochila: MOCHILA })),
  pins: [{ id: 'mesa', x: 210, y: 210, kind: 'minigame', description: '', image: null, minigame: MINIGAME_ALQUIMIA_NOVO }],
}

function sala() {
  let n = 0
  let mapa = MAPA
  let grupo: AlquimiaDoGrupo | undefined
  const doFio: { para: string; texto: string }[] = []
  const s = createHostSession({ code: 'PR12AB', visionRadius: 600, now: () => (n += 1000), randomId: () => `id-${(n += 1)}`, getAlquimiaDoGrupo: () => grupo })
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map: mapa }, background: [] })
  const vale = (r: HostResult): HostResult => {
    const mochilas = new Map(r.applyItems?.mochilas.map(({ tokenId, mochila }) => [tokenId, mochila]))
    mapa = { ...mapa, tokens: mapa.tokens.map((t) => (mochilas.has(t.id) ? { ...t, mochila: mochilas.get(t.id) } : t)) }
    if (r.alquimiaDoGrupo !== undefined) grupo = r.alquimiaDoGrupo
    doFio.push(...r.outbound.map(({ clientId, msg }) => ({ para: clientId, texto: JSON.stringify(msg) })))
    return r
  }
  for (const nome of ['ana', 'bia']) {
    const entrou = vale(s.joinWithAccount(nome, { code: 'PR12AB', conta: { id: `conta-${nome}`, nome } }, mundo()))
    const welcome = entrou.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, nome)
  }
  const difunde = () => vale(s.broadcast(mundo()))
  difunde()
  return {
    difunde,
    manda: (quem: string, msg: Record<string, unknown>) => vale(s.handleMessage(quem, JSON.stringify(msg), mundo())).outbound.map((saida) => saida.msg),
    passa: (segundos: number) => (n += segundos * 1000),
    mostra: (chave: string) => (grupo = revelarPagina(grupo, chave)),
    fio: () => doFio.splice(0),
    cai: (quem: string) => s.disconnect(quem),
    /** A mesma conta de volta, numa conexão nova. */
    volta: (quem: string, conexao: string) => vale(s.joinWithAccount(conexao, { code: 'PR12AB', conta: { id: `conta-${quem}`, nome: quem } }, mundo())),
  }
}

/** Quais páginas aparecem nestas mensagens, pelo nome ou pelo efeito. */
const PAGINAS = cadernoDoMestre(undefined)
const vazou = (fio: readonly { para: string; texto: string }[]): string[] => [...new Set(fio.flatMap(({ para, texto }) => PAGINAS.filter(({ nome, faz }) => texto.includes(JSON.stringify(nome).slice(1, -1)) || texto.includes(JSON.stringify(faz).slice(1, -1))).map(({ chave }) => `${para} ${chave}`)))]

describe('a mistura livre no fio', () => {
  it('nada da tabela sai antes da mistura; depois, só a página feita, e a que o mestre mostrou', () => {
    const m = sala()
    const abre = (quem: string) => {
      const mesa = m.manda(quem, { type: 'alquimia.pedir', pinId: 'mesa' }).find((msg) => msg.type === 'alquimia.mesa')
      if (mesa?.type !== 'alquimia.mesa') throw new Error('a mesa não abriu')
      expect(mesa.caderno).toEqual({ paginas: [], faltam: { uma: 13, duas: 63, derruba: 14, falha: 3 } })
      return mesa.sessao
    }
    const [ana] = [abre('ana'), abre('bia')]
    const [preparo] = m.manda('ana', { type: 'alquimia.preparar', sessao: ana, mistura: [{ id: 'olho', gesto: 'extrair' }, { id: 'pedra', gesto: 'moer' }, { id: 'agua', gesto: null }], vez: 1 })
    if (preparo?.type !== 'alquimia.preparo') throw new Error('sem preparo')
    m.difunde()
    m.passa(60)
    expect(vazou(m.fio())).toEqual([])

    const [frasco] = m.manda('ana', { type: 'alquimia.fim', sessao: ana, preparo: preparo.preparo, notas: [0.85, 0.85, 0.85] })
    expect(frasco).toMatchObject({ type: 'alquimia.frasco', frascos: 1, livre: { nova: true } })
    expect(vazou(m.fio())).toEqual(['ana c:pedra.olho'])
    m.difunde()
    const naBia = m.fio().filter(({ para }) => para === 'bia')
    expect(vazou(naBia)).toEqual(['bia c:pedra.olho'])
    m.mostra('e:liana')
    m.difunde()
    expect(vazou(m.fio()).sort()).toEqual(['ana c:pedra.olho', 'ana e:liana', 'bia c:pedra.olho', 'bia e:liana'])
  })

  it('longe da mesa, o caderno só chega depois da primeira página, uma vez por conexão', () => {
    const m = sala()
    const cadernos = () => m.fio().flatMap(({ para, texto }) => (texto.includes('"alquimia.caderno"') ? [{ para, ...(JSON.parse(texto) as { sessao?: string; caderno: { paginas: unknown[] } }) }] : []))
    m.difunde()
    expect(cadernos()).toEqual([])

    m.mostra('e:liana')
    m.difunde()
    m.difunde()
    expect(cadernos().map(({ para, sessao, caderno }) => [para, sessao, caderno.paginas.length])).toEqual([['ana', undefined, 1], ['bia', undefined, 1]])

    m.cai('bia')
    m.volta('bia', 'bia-2')
    m.difunde()
    expect(cadernos().map(({ para }) => para)).toEqual(['bia-2'])
  })
})
