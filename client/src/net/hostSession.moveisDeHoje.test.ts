import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { setRoomHazard } from '../lib/hazards'
import { createEmptyMap } from '../lib/mapFactory'
import { parede, sala } from '../lib/perigoPlanta.fixture'
import { muroDoTraco } from '../lib/mobilia/muroDeFogo'
import { acervoDaMochila } from '../lib/mochila/acervoDaMochila'
import { novoItemDoCatalogo } from '../lib/acervoDeItens'
import type { MapData, PinItem, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostSessionOptions } from './hostSession'
import { mapaComObjetoAberto } from './objetoNoHost'

/**
 * OS MÓVEIS DE HOJE QUE FAZEM ALGUMA COISA (29/12/2026): o gaveteiro que guarda, o pórtico que só apita com metal e o extintor. As duas
 * jogadoras à mesa, e o fio inteiro de cada uma conferido. Vistos vermelhos antes, sem cada regra. Dados inventados.
 */
const CASA = 50
const PASTA: PinItem = { nome: 'Pasta parda', itemId: 'item_pasta', categoria: 'Documento' }
const NA_FICHA = 'CHAVE DO ARQUIVO'
const ficha = (id: string, x: number, y: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...resto })

function mesa(inicial: MapData, resto: Partial<HostSessionOptions> = {}) {
  let n = 0
  let map = inicial
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (n += 1000), randomId: () => `id-${(n += 1)}`, ...resto })
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
  const fio: string[] = []
  const anota = (r: HostResult) => {
    fio.push(...r.outbound.map(({ clientId, msg }) => `${clientId} ${JSON.stringify(msg)}`))
    if (r.applyNaPeca !== undefined) map = r.applyNaPeca.mudar(map)
    if (r.applyObjetoAberto !== undefined) map = mapaComObjetoAberto(map, r.applyObjetoAberto)
    return r.outbound
  }
  for (const nome of ['ana', 'bia']) {
    const chegou = anota(s.handleMessage(nome, { type: 'join', code: 'PR12AB', name: nome }, mundo()))[0]?.msg
    if (chegou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(chegou.playerId, nome)
  }
  anota(s.broadcast(mundo()))
  return {
    fio: (quem?: string) => fio.filter((linha) => quem === undefined || linha.startsWith(`${quem} `)).join('\n'),
    pede: (quem: string, msg: Parameters<typeof s.handleMessage>[1]) => anota(s.handleMessage(quem, msg, mundo())).map(({ msg: um }) => um),
    vai: (mudar: (map: MapData) => MapData) => {
      map = mudar(map)
      return anota(s.broadcast(mundo())).filter(({ msg }) => msg.type === 'detector.apitou').map(({ clientId }) => clientId)
    },
    peca: (id: string) => map.props.find((p) => p.id === id),
    agora: () => map,
  }
}

const comFicha = (id: string, x: number, y: number) => (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)) })

describe('os móveis de hoje na mesa', () => {
  it('o gaveteiro: sem ligar não abre; com chave recusa sem dizer qual, e com ela entrega a quem abriu', () => {
    const gaveteiro = (conteudo: Partial<NonNullable<Prop['conteudo']>>): Prop => ({
      ...criarMovel('gaveteiroDeArquivo', { x: 300, y: 300 }, CASA, 'gaveteiro'),
      conteudo: { itens: [{ item: PASTA, quantidade: 1 }], moedas: 0, armadilha: null, ...conteudo },
    })
    const cena = (prop: Prop): MapData => ({
      ...createEmptyMap('m', 'Arquivo', 20, 20, CASA),
      props: [prop],
      tokens: [ficha('ana', 275, 355), ficha('bia', 325, 355, { mochila: [{ id: 'i1', nome: 'Chave do arquivo' }] })],
    })
    const desligado = mesa(cena(gaveteiro({ naoGuarda: true })))
    expect(desligado.pede('bia', { type: 'objeto.abrir', propId: 'gaveteiro' })).toMatchObject([{ type: 'objeto.recusado', motivo: 'indisponivel' }])
    expect(desligado.fio()).not.toMatch(/abrivel|Pasta parda|naoGuarda/)

    const m = mesa(cena(gaveteiro({ abreCom: NA_FICHA })))
    expect(m.pede('ana', { type: 'objeto.abrir', propId: 'gaveteiro' })).toMatchObject([{ type: 'objeto.recusado', motivo: 'trancado', texto: 'Está trancado.' }])
    const [jogo] = m.pede('bia', { type: 'objeto.abrir', propId: 'gaveteiro' })
    if (jogo?.type !== 'objeto.jogo') throw new Error(`esperava objeto.jogo, veio ${JSON.stringify(jogo)}`)
    expect(m.pede('bia', { type: 'objeto.venceu', sessao: jogo.sessao, propId: 'gaveteiro' })).toMatchObject([{ type: 'objeto.desfecho', desfecho: { itens: [{ nome: 'Pasta parda' }] } }])
    m.vai((map) => map)
    expect(m.peca('gaveteiro')?.mobiliaVersao).toBe('aberto')
    expect(m.fio('ana')).not.toContain('Pasta parda')
    expect(m.fio()).not.toMatch(/CHAVE DO ARQUIVO|abreCom/)
  })

  it('o pórtico "só com metal" apita só com metal, e só a quem vê passar', () => {
    // A caixa "É de metal" e a etiqueta "Metálico" das armas são a mesma marca.
    const itens = [{ id: 'i-chave', metal: true as const }, { id: 'i-pano' }, { id: 'i-faca', etiquetas: ['metalico'] }].map((item) => ({ ...novoItemDoCatalogo(), ...item, nome: item.id }))
    const portico: Prop = { ...criarMovel('porticoDetector', { x: 400, y: 400 }, CASA, 'portico'), mobiliaVersao: 'ligado', detector: { soMetal: true } }
    const m = mesa(
      {
        ...createEmptyMap('m', 'Entrada', 20, 20, CASA),
        props: [portico],
        // A parede separa a Bia do pórtico.
        walls: [parede('muro', 0, 700, 1000, 700)],
        tokens: [ficha('ana', 400, 300, { mochila: [{ id: 'v1', nome: 'Pano', itemId: 'i-pano' }] }), ficha('bia', 400, 850), ficha('guarda', 400, 300, { mochila: [{ id: 'v2', nome: 'Chave', itemId: 'i-chave' }] }), ficha('vigia', 400, 300, { mochila: [{ id: 'v3', nome: 'Faca', itemId: 'i-faca' }] })],
      },
      { acervoDaMochila: () => acervoDaMochila(itens) },
    )
    expect(m.vai(comFicha('ana', 400, 500)), 'só pano').toEqual([])
    expect(m.vai(comFicha('guarda', 400, 500)), 'a chave de metal').toEqual(['ana'])
    expect(m.vai(comFicha('vigia', 400, 500)), 'a faca com a etiqueta').toEqual(['ana'])
    expect(m.fio(), 'o que os dois levam').not.toMatch(/i-chave|i-faca|"metal"|metalico|"Chave"|"Faca"/)
  })

  it('o extintor apaga o fogo que ela vê e gasta uma carga; o fogo que ela não vê não conta nem muda a resposta', () => {
    const doExtintor: Prop = { ...criarMovel('extintor', { x: 300, y: 300 }, CASA, 'extintor'), extintor: { cargas: 2, alcance: 12 } }
    // Ao lado dela, e só do mestre.
    const oculto: Prop = { ...criarMovel('fogo', { x: 300, y: 450 }, CASA, 'oculto'), secret: true }
    const mapa: MapData = {
      ...createEmptyMap('m', 'Galpão', 24, 20, CASA),
      props: [doExtintor],
      regions: [sala('perto', 'Oficina', 350, 200, 550, 400), sala('atras', 'Depósito', 700, 200, 900, 400)],
      walls: [parede('muro', 650, 0, 650, 1000)],
      tokens: [ficha('ana', 300, 350), ficha('bia', 250, 300)],
    }
    // A lareira já apagada não é fogo: só com ela perto, nenhuma carga sai.
    const semNada = mesa({ ...mapa, props: [doExtintor, { ...criarMovel('lareiraDeCima', { x: 200, y: 300 }, CASA, 'lareira'), mobiliaVersao: 'apagada' }] })
    const comOculto: MapData = { ...setRoomHazard(mapa, 'atras', 'fogo', () => 'h1'), props: [doExtintor, oculto] }
    const soAtras = mesa(comOculto)
    const pede = { type: 'extintor.usar', propId: 'extintor' } as const
    expect(soAtras.pede('ana', pede)).toEqual([{ type: 'extintor.resposta', propId: 'extintor', como: 'semFogo' }])
    expect(soAtras.pede('ana', pede)).toEqual(semNada.pede('ana', pede))
    expect(soAtras.peca('extintor')?.extintor?.usadas).toBeUndefined()

    // A fogueira e o muro de fogo, deste só uma ponta: o meio está longe demais e atrás da parede.
    const traco = muroDoTraco([{ x: 500, y: 800 }, { x: 1150, y: 950 }], CASA)
    if (traco === null) throw new Error('traço curto demais para virar muro')
    const muroDeFogo: Prop = { ...criarMovel('muroDeFogo', traco, CASA, 'chamas'), width: traco.width, height: traco.height, tracado: traco.tracado }
    const comTudo = setRoomHazard(comOculto, 'perto', 'fogo', () => 'h1')
    const m = mesa({ ...comTudo, props: [...comTudo.props, criarMovel('fogueira', { x: 200, y: 500 }, CASA, 'fogueira'), muroDeFogo] })
    expect(m.pede('ana', pede)).toEqual([{ type: 'extintor.resposta', propId: 'extintor', como: 'apagou' }])
    expect(m.agora().hazards?.flatMap(({ roomIds }) => roomIds)).toEqual(['atras'])
    expect(['oculto', 'fogueira', 'chamas'].map((id) => m.peca(id)?.hidden === true)).toEqual([false, true, true])
    expect(m.peca('extintor')?.extintor?.usadas).toBe(1)
    expect(m.fio()).not.toMatch(/"cargas"|"usadas"|"alcance":12|oculto/)
  })
})
