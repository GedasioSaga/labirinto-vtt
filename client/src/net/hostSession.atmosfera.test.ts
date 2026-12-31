import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { ouvirRaios } from '../lib/raiosNaTela'
import { quantoAbafa } from '../regras/atmosfera/abafado'
import { telhadoEmCima } from '../regras/atmosfera/altos'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encherOResto } from '../regras/caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { emNumeros } from '../regras/cidade/imperio/corpos'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { comNivel } from '../regras/veiculo/noAr'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Prop, Region, Token, Wall } from '../types/map'
import type { AtmosferaPorHora, RaioNaTela } from '../types/mapa/atmosfera'
import { createHostSession } from './hostSession'
import type { RaioNaCena } from './sessao/raiosNaSessao'
import { ANA, MAPA_LAB, carregarMesaDeDuasCenas, criarBancada, editorSerializado, semAventura } from './visaoDeTeste/visaoDeTeste.fixture'

/**
 * A ATMOSFERA NA SALA (31/12/2026): a jogadora recebe só os números que a tela desenha, e o lugar do raio só chega a quem o está vendo. Cada linha
 * da tabela é um jeito de esconder o ponto: quem não o vê recebe EXATAMENTE a mesma coisa que receberia se não houvesse nada ali. As situações:
 * parede, zona oculta, objeto escondido, sala secreta, outro andar, casa de telhado, caverna, noite, tocha, lembrança, TV, bordo do dirigível no
 * alto, recarregar a página e Visão de jogador.
 */
const CODE = 'AB12CD'
const G = 50

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const torre = (extra: Partial<Prop> = {}): Prop => ({ id: 'torre', src: '', x: 625, y: 225, width: 50, height: 50, linkedMapPath: null, mobilia: 'torreDeVigia', ...extra })
const retangulo = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
const sala = (id: string, extra: Partial<Region>): Region => ({ id, points: retangulo(550, 150, 700, 300), tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, ...extra })
const mapa = (partes: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Campo', 3000, 800, G), externa: true, tokens: [ficha('bia', 400, 225), ficha('duda', 2700, 225)], ...partes })

const NOME_SECRETO = 'tempestadeRoxa'
const DA_CENA: AtmosferaPorHora = {
  sempre: { pronta: NOME_SECRETO, ajustes: { chuva: 0.3 }, onde: 'mestre', jogo: { raioFere: { dano: 37, casas: 3 } } },
  noite: { pronta: 'nevasca', ajustes: { neve: 0.123 } },
}

function abrir(map: MapData, doGrupo?: () => AtmosferaPorHora | undefined) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: 'chave', getPeriodo: () => 'dia', getAtmosferaDoGrupo: doGrupo })
  const voltar = new Map<string, string>()
  for (const id of ['bia', 'duda']) {
    const entrou = s.handleMessage(id, { type: 'join', code: CODE, name: id }, map).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, id)
    voltar.set(id, entrou.resumeToken)
  }
  s.setTableScene(map.id)
  s.handleMessage('tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: 'chave' }, map)
  const telas = (agora: MapData) => new Map(s.broadcast(agora).outbound.flatMap(({ clientId, msg }) => (msg.type === 'snapshot' ? [[clientId, msg] as const] : [])))
  const primeira = telas(map)
  const cair = (agora: MapData, raio: Partial<RaioNaCena> = {}) =>
    Object.fromEntries(s.cairRaio(agora.id, { ponto: { x: 625, y: 225 }, piso: 0, forca: 1, atraso: 0.3, ...raio }, agora).outbound.map(({ clientId, msg }) => [clientId, msg]))
  return { s, primeira, telas, cair, voltar }
}

/** Rocha no campo todo, menos em volta de cada uma: a torre fica noutro salão, sem ligação. */
function naCaverna(map: MapData): MapData {
  const cara = { grao: 3, aparencia: APARENCIA_PADRAO }
  const cena = (m: MapData) => cenaDaCaverna(m, 0, { casca: 3, irregular: 0 })
  const cheia = comOGesto(map, 0, encherOResto(cena(map)), cara)
  return [[8, 4.5], [12.5, 4.5], [54, 4.5]].reduce((m, [x, y]) => comOGesto(m, 0, cavar(cena(m), [[x, y]], 3), cara), cheia)
}

/** A Bia a bordo do dirigível, no alto. */
function noAlto(): Pick<MapData, 'tokens'> {
  const balao: Prop = { id: 'balao', src: '', x: 400, y: 225, width: 7 * G, height: 3.5 * G, linkedMapPath: null, mobilia: 'dirigivelPequeno' }
  const { tokens } = comNivel(objetoViraVeiculo(mapa({ props: [balao] }), 'balao', 'v'), 'v', 'alto')
  return { tokens: tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['bia'] } })) }
}

const SEGREDOS = [NOME_SECRETO, 'nevasca', '0.123', '"dano"', 'raioFere', '"onde"', '"atmosfera"']

describe('a atmosfera na sala', () => {
  it('a tela dela leva só os números, a do grupo chega sem o mapa mudar, e o que muda no jogo encurta a visão', () => {
    const { primeira } = abrir(mapa({ atmosfera: DA_CENA }))
    for (const quem of ['bia', 'tv']) {
      const tela = primeira.get(quem)
      const texto = JSON.stringify(tela)
      expect(tela?.map.atmosferaNaTela?.n, quem).toMatchObject({ chuva: 0.3, raiosPorMinuto: 7 })
      for (const segredo of SEGREDOS) expect(texto, `${quem}: ${segredo}`).not.toContain(segredo)
    }

    let doGrupo: AtmosferaPorHora | undefined
    const semNada = mapa()
    const sala = abrir(semNada, () => doGrupo)
    expect(sala.primeira.get('bia')?.map).not.toHaveProperty('atmosferaNaTela')
    const alcance = (tela: ReturnType<typeof sala.telas>) => Math.max(...(tela.get('bia')?.vision ?? []).flat().map((p) => p.x)) - 400
    const inteiro = alcance(sala.primeira)
    doGrupo = { sempre: { pronta: 'nevasca', jogo: { visao: 0.4 } } }
    const comNeve = sala.telas(semNada)
    expect(comNeve.get('bia')?.map.atmosferaNaTela?.n.neve).toBeGreaterThan(0.9)
    expect(alcance(comNeve) / inteiro).toBeCloseTo(0.4, 1)
  })

  const zona = { id: 'zona', name: 'Zona', points: retangulo(550, 150, 700, 300), revealed: false }
  const muro = [parede('m', 500, 0, 500, 800)]
  const semLugar = { type: 'raio', forca: 0.9, atraso: 0.4 }
  const comLugar = { type: 'raio', forca: 1, atraso: 0.3, x: 625, y: 225 }
  const deTelhado = sala('casa', { room: { shape: 'rect', name: 'Casa', roof: true } })
  const daNoite: Partial<MapData> = { periodoFixo: 'noite', visaoPorPeriodo: { noite: 3 } }
  const gruta = { width: 60, height: 16 }
  const casos: [string, Partial<MapData>, Partial<MapData>][] = [
    ['atrás da parede', { walls: muro, props: [torre()] }, { walls: muro }],
    ['a torre na zona oculta', { concealZones: [zona], props: [torre()] }, { concealZones: [zona] }],
    ['a torre que o mestre escondeu', { props: [torre({ hidden: true })] }, {}],
    ['a sala secreta fechada', { regions: [sala('cripta', { secret: true, room: { shape: 'rect', name: 'Cripta' } })], props: [torre()] }, { regions: [sala('cripta', { secret: true, room: { shape: 'rect', name: 'Cripta' } })] }],
    ['a torre de outro andar', { props: [torre({ piso: 1 })] }, {}],
    ['a torre dentro da casa de telhado', { regions: [deTelhado], props: [torre()] }, { regions: [deTelhado] }],
    ['a torre noutro salão da caverna', naCaverna(mapa({ ...gruta, props: [torre()] })), naCaverna(mapa(gruta))],
    ['de noite, longe da luz dela', { ...daNoite, props: [torre()] }, daNoite],
    ['a bordo do dirigível no alto, por cima da zona oculta', { ...noAlto(), concealZones: [zona], props: [torre()] }, { ...noAlto(), concealZones: [zona] }],
  ]
  it.each(casos)('%s: o raio não conta o lugar, nem que há algo ali', (_nome, comTorre, semTorre) => {
    const [com, sem] = [mapa(comTorre), mapa(semTorre)]
    const aqui = abrir(com)
    const alvo = { alvo: 'torre', piso: com.props[0].piso ?? 0 }
    // O do relógio: nada a ninguém, como se a torre não existisse. O do mestre: só o clarão e o trovão, com a distância em degraus.
    expect(aqui.cair(com, { numero: 7, ...alvo })).toEqual({})
    const doMestre = aqui.cair(com, alvo)
    expect(doMestre).toEqual({ bia: semLugar, duda: { type: 'raio', forca: 0.55, atraso: 2.2 }, tv: expect.not.objectContaining({ x: expect.anything() }) })
    expect(JSON.stringify([...aqui.primeira.get('bia')?.map.props ?? []])).toBe(JSON.stringify([...abrir(sem).primeira.get('bia')?.map.props ?? []]))
    // A mesma torre, às claras: quem vê recebe o ponto, e quem está longe não.
    const asClaras = mapa({ props: [torre()] })
    const claro = abrir(asClaras).cair(asClaras, { numero: 7, alvo: 'torre' })
    expect(claro).toEqual({ bia: { numero: 7, ...comLugar }, tv: expect.objectContaining({ x: 625, y: 225 }) })
  })

  it('o telhado que ela vê, a tocha na noite e o alto do dirigível mostram o raio; a torre que ela só lembra, não', () => {
    const casa = mapa({ regions: [deTelhado] })
    expect(abrir(casa).cair(casa, { telhado: deTelhado.points }).bia).toEqual(comLugar)
    const comTocha = mapa({ ...daNoite, props: [torre(), torre({ id: 'tocha', y: 275, mobilia: 'tochaDePe' })] })
    expect(abrir(comTocha).cair(comTocha, { alvo: 'torre' }).bia).toEqual(comLugar)
    const doAlto = mapa({ ...noAlto(), walls: muro, props: [torre()] })
    expect(abrir(doAlto).cair(doAlto, { alvo: 'torre' }).bia, 'por cima do muro').toEqual(comLugar)

    const vista = mapa({ props: [torre()] })
    const mesa = abrir(vista)
    const fechou = { ...vista, walls: muro }
    mesa.telas(fechou)
    expect(mesa.cair(fechou, { alvo: 'torre' }).bia).toEqual(semLugar)
    expect(mesa.cair(fechou, { numero: 9, alvo: 'torre' })).toEqual({})
  })

  it('o monumento da capital é um telhado como os outros: o raio aparece a quem vê a volta dele, e lá dentro a chuva fica abafada', () => {
    const topo = { x: 700, y: 225 }
    const templo = emNumeros({ f: 0, x: topo.x / G, y: topo.y / G, giro: 0, w: 5, d: 5, z0: 0, z1: 9, topo: 'telha', tom: [200, 200, 200] })
    const capital = mapa({ cidade: { grade: G, proximo: 1, bairros: [], casas: [], quintal: [], obras: [[templo]] } })
    const noTopo = (map: MapData) => abrir(map).cair(map, { ponto: topo, telhado: telhadoEmCima(map, topo, 0) ?? [] }).bia
    expect(noTopo(capital)).toEqual({ ...comLugar, ...topo })
    expect(noTopo({ ...capital, walls: muro }), 'atrás do muro').toEqual(semLugar)
    // Ela vem da rua e entra: o prédio só é dela depois de visto por fora.
    const mesa = abrir(capital)
    const entrou = { ...capital, tokens: [ficha('bia', topo.x, topo.y), ficha('duda', 2700, 225)] }
    const abafado = [mesa.primeira, mesa.telas(entrou)].map((telas) => {
      const tela = telas.get('bia')
      return tela === undefined ? null : quantoAbafa(tela.map, ['bia'])
    })
    expect(abafado, 'na rua e lá dentro').toEqual([0, 0.8])
  })

  it('recarregar a página traz a mesma atmosfera, e o raio continua sem lugar para ela', () => {
    const map = mapa({ atmosfera: DA_CENA, walls: muro, props: [torre()] })
    const mesa = abrir(map)
    const volta = mesa.s.handleMessage('bia-de-novo', { type: 'join', code: CODE, name: 'bia', resume: mesa.voltar.get('bia') }, map).outbound.map(({ msg }) => msg)
    const tela = volta.find((msg) => msg.type === 'snapshot')
    expect(tela?.map.atmosferaNaTela).toEqual(mesa.primeira.get('bia')?.map.atmosferaNaTela)
    for (const segredo of SEGREDOS) expect(JSON.stringify(volta), segredo).not.toContain(segredo)
    expect(mesa.cair(map, { alvo: 'torre' })['bia-de-novo']).toEqual(semLugar)
  })

  it('a área de raios fica com o mestre: a tela dela é a mesma com e sem ela, e o raio que cai lá é igual ao do clique', () => {
    const comum = { atmosfera: DA_CENA, walls: muro, props: [torre()] }
    const sem = abrir(mapa(comum))
    const areasDeRaios = [{ id: 'canto-do-raio', forma: { tipo: 'circulo' as const, x: 625, y: 225, raio: 150 }, porMinuto: 33, forca: 0.5, fere: { dano: 41, casas: 2 } }]
    const map = mapa({ ...comum, areasDeRaios })
    const com = abrir(map)
    for (const quem of ['bia', 'duda', 'tv']) expect(com.primeira.get(quem)?.map, quem).toEqual(sem.primeira.get(quem)?.map)
    // Atrás do muro ela lê força e distância, e "sem som" chega sem o lugar.
    expect(com.cair(map, { alvo: 'torre' }).bia).toEqual(semLugar)
    expect(com.cair(map, { alvo: 'torre', forca: 0.5, mudo: true }).bia).toEqual({ ...semLugar, forca: semLugar.forca / 2, mudo: true })
  })

  describe('na Visão de jogador', () => {
    afterEach(() => {
      semAventura()
      vi.useRealTimers()
    })

    it('a janela de teste recebe só os números e o raio sem lugar, e o editor não muda', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      carregarMesaDeDuasCenas()
      const lab = useMapStore.getState().map
      useMapStore.setState({ map: { ...lab, atmosfera: DA_CENA, walls: [...lab.walls, parede('m', 500, 0, 500, 500)], props: [torre()] } })
      const antes = editorSerializado()
      const bancada = criarBancada()
      const raios: RaioNaTela[] = []
      const parar = ouvirRaios((raio) => raios.push(raio))
      const { conexao } = await bancada.jogarCom(ANA.id)
      const tela = conexao().getState().map
      expect(tela?.atmosferaNaTela?.n).toMatchObject({ chuva: 0.3, raiosPorMinuto: 7 })
      for (const segredo of SEGREDOS) expect(JSON.stringify(tela), segredo).not.toContain(segredo)
      bancada.controlador.ponte()?.cairRaio(MAPA_LAB, { ponto: { x: 625, y: 225 }, piso: 0, forca: 1, atraso: 0.3, alvo: 'torre' })
      await vi.waitFor(() => expect(raios).toHaveLength(1))
      expect(raios[0]).toEqual({ forca: 0.9, atraso: 0.4 })
      expect(editorSerializado()).toBe(antes)
      parar()
      bancada.controlador.fechar()
    })
  })
})
