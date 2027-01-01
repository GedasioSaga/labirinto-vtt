/**
 * A GENTE DA CIDADE NO FIO: duas mesas iguais, uma com moradores, ofícios, horários, riqueza, perigo, personagens nas casas, gente marcada nas ruas
 * e a loja secreta, e a outra sem nada disso. A jogadora e a TV da mesa recebem exatamente as mesmas mensagens das duas.
 */
import { describe, expect, it, vi } from 'vitest'
import { alternarOlhoDosJogadores } from '../lib/camadas/estado'
import { buildPin } from '../lib/mapFactory'
import type { Figurante } from '../lib/vida/tipos'
import { comBairro, mapaDeCapim } from '../regras/cidade/cidadeGrande.testkit'
import type { Ponto } from '../regras/cidade/contas'
import { abrirDoMapa } from '../regras/construtor/combinar'
import type { GestoDoConstrutor } from '../regras/construtor/gestos'
import { fazerNoLugar } from '../regras/construtor/noLugar'
import { paraHoje } from '../regras/construtor/paraHoje'
import { ateOFim } from '../regras/construtor/prontas'
import { lojaNova } from '../regras/loja/regrasDoPino'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import type { Cidade as CidadeDaPopulacao } from '../types/populacao'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'
import { criarBancada, semAventura } from './visaoDeTeste/visaoDeTeste.fixture'

const G = 64
const RAIO = 10 * G
const CODE = 'CD12AB'
const TV = 'chave-da-tv-0123456789abcdef'
const ZONA = 'z-cais'
/** Ela chega pela beira do bairro e depois entra: as casas de lá longe ela nunca vê. */
const PASSOS: readonly Ponto[] = [[4, 24], [5, 26]]
const ZILDA = 'Zilda do Cais'

const vila: CidadeDaPopulacao = {
  id: 'c1', nome: 'Vila', semente: 'maré', epoca: 'medieval', moradores: 900, cenas: [],
  zonas: [{ id: ZONA, nome: 'Cais', uso: 'porto', padrao: 'rico', moradores: 900 }],
  consultados: [{ zona: ZONA, n: 3, oficio: 'ferreiro', memorias: [{ sessao: 1, texto: 'Viu o navio.' }], desde: 1, vista: 1 }],
  mudados: [{ zona: ZONA, n: 4, nome: 'Rosa do Cais', nota: 'deve dinheiro' }],
}
const ficha = (id: string, [x, y]: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })

function faz(map: MapData, gestos: readonly GestoDoConstrutor[]): MapData {
  return gestos.reduce((agora, gesto) => {
    const aberto = ateOFim(abrirDoMapa(agora, [vila]))
    const { feito, map: depois } = fazerNoLugar(aberto.cidade, agora, gesto, null, [vila])
    if (!feito.ok) throw new Error(`${gesto.tipo}: ${feito.frase}`)
    return paraHoje(depois, aberto, aberto.cidade).map
  }, map)
}

/** O bairro já no Construtor, sem gente nenhuma marcada. */
const semGente: MapData = faz({ ...comBairro(mapaDeCapim(48, G), [[6, 6], [42, 6], [42, 42], [6, 42]], 7), offFloor: 'free' }, [])
const BAIRRO = semGente.cidade?.bairros[0].id ?? 0
/** Uma casa que ela vê, uma na zona oculta, uma na sala secreta e uma longe: cada uma com um personagem do mestre. */
const ESCONDIDA = { x0: 6, y0: 14, x1: 13, y1: 21 }
const SECRETA = { x0: 6, y0: 28, x1: 13, y1: 34 }
const casaPerto = ([x, y]: Ponto): number => [...(ateOFim(abrirDoMapa(semGente)).cidade.mesa.t.casas.values())].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0].id
const comGente: MapData = (() => {
  const map = faz(semGente, [
    { tipo: 'ligarAZona', id: BAIRRO, zona: ZONA, porCasa: 3 },
    { tipo: 'mudarGente', id: BAIRRO, partes: { sai: -2, volta: 3, perigo: 0.9, porCasa: [2, 5] } },
    { tipo: 'pintarGente', onde: { como: 'forma', contorno: [[6, 6], [20, 6], [20, 42], [6, 42]] }, quanto: 2 },
    { tipo: 'genteNaRua', id: BAIRRO, quanta: 60 },
    ...([[9, 24], [9, 17], [9, 31], [36, 24]] as const).map((onde, k): GestoDoConstrutor => ({ tipo: 'npcNaCasa', casa: casaPerto(onde), npc: { nome: `${ZILDA} ${k}`, oficio: 'ferreiro' } })), // as const: pares de números
  ])
  const loja = { ...buildPin('pin_loja', { x: 8 * G, y: 24 * G }, 'exclamacao'), ...lojaNova(), secret: true }
  return { ...map, pins: [...map.pins, loja] }
})()

const pontos = ({ x0, y0, x1, y1 }: typeof ESCONDIDA): { x: number; y: number }[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * G, y: y * G }))
const figurante = (id: number, [x, y]: Ponto): Figurante => ({ id, area: `bairro-${BAIRRO}`, x: x * G, y: y * G, ang: 0, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })

/** Tudo o que a jogadora e a TV recebem enquanto ela anda. */
function noFio(map: MapData, { gente = [], npcs = [] }: { readonly gente?: readonly Figurante[]; readonly npcs?: readonly Token[] } = {}): readonly { readonly para: string; readonly msg: HostMessage }[] {
  let [n, agora] = [0, 1_000]
  const s = createHostSession({ code: CODE, visionRadius: RAIO, now: () => agora, tableKey: TV, sorteDaGente: () => 0.5, randomId: () => `id-${(n += 1)}` })
  const mundo = (passo: number) => ({ open: { sceneId: map.id, name: 'Vila', map: { ...map, tokens: [ficha('ana', PASSOS[passo]), ...npcs] }, ...(gente.length > 0 ? { gente } : {}) }, background: [] })
  const entrada = s.handleMessage('ana', { type: 'join', code: CODE, name: 'ana' }, mundo(0)).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const patches = s.handleMessage('ana', { type: 'view.patches', grupo: true, vida: true }, mundo(0)).outbound
  const daTv = s.handleMessage('tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: TV }, mundo(0)).outbound
  s.setTableScene(map.id)
  const andando = PASSOS.flatMap((_, passo) => {
    agora += 1_000
    return s.broadcast(mundo(passo)).outbound
  })
  return [...entrada, ...patches, ...daTv, ...andando].map((o) => ({ para: o.clientId, msg: o.msg }))
}

/** O que nunca pode estar no que ela recebe. */
const SEGREDOS = [ZILDA, 'Rosa do Cais', 'deve dinheiro', 'Viu o navio', ZONA, 'pin_loja', '"construtor"', '"quemMora"', '"npcs"', '"familia"', `bairro-${BAIRRO}`]

describe('a gente da cidade fica com o mestre', () => {
  it.each<readonly [string, (map: MapData) => MapData]>([
    ['casa vista e casa não vista', (map) => map],
    ['zona oculta', (map) => ({ ...map, concealZones: [{ id: 'z', name: 'Cofre', points: pontos(ESCONDIDA), revealed: false }] })],
    ['sala secreta', (map) => ({ ...map, regions: [{ id: 'r', points: pontos(SECRETA), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Adega' } }] })],
    ['telhado escondido', (map) => alternarOlhoDosJogadores(map, 'telhados')],
  ])('%s: as mesmas mensagens com e sem ela, para a jogadora e para a TV da mesa', (_, arruma) => {
    const [com, sem] = [arruma(comGente), arruma(semGente)].map((map) => noFio(map))
    expect(new Set(com.map((m) => m.para))).toEqual(new Set(['ana', 'tv']))
    expect(com.length).toBeGreaterThan(3)
    expect(com).toEqual(sem)
    const fio = JSON.stringify(com)
    for (const segredo of SEGREDOS) expect(fio, segredo).not.toContain(segredo)
  })

  it('a janela da Visão de jogador recebe o mesmo mapa com e sem ela', async () => {
    const naJanela = async (map: MapData): Promise<MapData | undefined> => {
      semAventura()
      useMapStore.getState().loadMap({ ...map, tokens: [ficha('ana', PASSOS[1])] })
      const { controlador, jogarCom } = criarBancada()
      const janela = await jogarCom('ana')
      await vi.waitFor(() => expect(janela.conexao().getState().map?.casasVistas).toBeDefined(), { timeout: 2_000 })
      const recebido = janela.conexao().getState().map
      controlador.fechar()
      return recebido
    }
    const com = await naJanela(comGente)
    expect(com?.casasVistas?.length).toBeGreaterThan(0)
    expect(com).toEqual(await naJanela(semGente))
    for (const segredo of SEGREDOS) expect(JSON.stringify(com), segredo).not.toContain(segredo)
  })

  it('quem anda na rua chega só de perto, sem dizer de que bairro é, e o NPC solto só à vista e sem o nome', () => {
    const [perto, longe] = [figurante(1, [3, 24]), figurante(2, [44, 44])]
    const so = noFio(comGente, { gente: [perto] })
    expect(noFio(comGente, { gente: [perto, longe] })).toEqual(so)
    expect(noFio(comGente, { gente: [longe] })).toEqual(noFio(comGente))
    const daAna = so.flatMap(({ para, msg }) => (para === 'ana' && (msg.type === 'snapshot' || msg.type === 'patch') && msg.vida !== undefined ? [msg.vida] : []))
    expect(daAna.length).toBeGreaterThan(0)
    for (const segredo of [`bairro-${BAIRRO}`, ZONA, 'Cais']) expect(JSON.stringify(so), segredo).not.toContain(segredo)

    const guarda = ficha('guarda', [3, 25], { name: 'Guarda Nogueira', npc: true, publicName: null })
    const espia = ficha('espia', [44, 40], { name: 'Espia da Torre', npc: true, publicName: null })
    const comNpcs = noFio(comGente, { npcs: [guarda, espia] })
    expect(comNpcs).toEqual(noFio(comGente, { npcs: [guarda] }))
    const fio = JSON.stringify(comNpcs)
    expect(fio).toContain('"guarda"')
    for (const segredo of ['Nogueira', 'Espia', '"espia"']) expect(fio, segredo).not.toContain(segredo)
  })
})
