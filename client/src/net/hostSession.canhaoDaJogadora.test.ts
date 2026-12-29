/**
 * A JOGADORA NO CANHÃO (item 0 da fila de 25/12/2026): ela pega o canhão do grupo, mira, atira e larga; quem confere é o
 * mestre. O 1º caso é o que ela consegue e cada recusa; o 2º, quando o canhão se solta sozinho; o 3º, o segredo: atirar
 * onde há uma ficha oculta, uma sala secreta ou uma zona oculta responde byte a byte o mesmo que atirar no vazio. O 4º, o
 * resultado: só depois da decisão do mestre, só a ela, e só com quem a tela dela mostrava na queda e ainda mostra. O 5º, a
 * parede que ela não conhece: a bala para nela, e o que chega à Bia é o mesmo de quando não há parede; a que mora na zona
 * oculta não segura a bala dela, nem a da camada que os jogadores não veem. O 6º, a mira em
 * cima da parede: a porta arromba, a secreta não se denuncia, e no escuro nada muda para a Bia. O 7º, a bala que cai
 * fora da vista: quem atirou vê o disparo até onde a vista vai, e a queda não viaja. O 8º, o torreão com canhão, que tapa a
 * visão: não tapa a de quem está encostada nele. O 9º, de onde ela pega: da beira da peça, em qualquer lado e giro. O 10º, a
 * peça que atravessa a muralha. O 11º, até onde ela anda sem largar. O último, a parede entre ela e a peça.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { bocaDoCanhao, canhaoPadraoDaPeca, frenteDaPeca, mirar, pegosPelasBalas, resolverCanhao, soltarTiro, type Atingido } from '../regras/canhao'
import { paredesDoTiro, portasArrombadas } from '../regras/paradaDoTiro'
import type { DoorState, MapData, Prop, Token, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { AcoesDoCanhao, QuemNoCanhao, TiroDaJogadora, TiroDoMestre } from './canhaoNoHost'
import { parseCanhaoHostMessage } from './protocoloDoCanhao'

const CODE = 'CN12AB'
const G = 50
const CANHAO = 'p-canhao'
/** A muralha alcança de 2,5 a 17 casas; a boca fica 1,4 casa à direita do centro. */
const ALVO = { x: 17 * G, y: 5 * G }

const ficha = (id: string, name: string, col: number, lin: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x: col * G, y: lin * G, size: 1, image: null, ...extra })
const peca = (extra: Partial<Prop> = {}): Prop => ({
  id: CANHAO, src: '', x: 5 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha',
  canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' }, ...extra,
})
/** O canhão com "Para na parede" desligada: a bala chega ao alvo atrás dela. */
const ATRAVESSA: Partial<MapData> = { props: [peca({ canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', paraNaParede: false } })] }
const parede: Wall = { id: 'w-meio', x1: 13 * G, y1: 0, x2: 13 * G, y2: 10 * G, blocksLight: true, blocksMove: true, door: null }

function patio(extra: Partial<MapData> = {}): MapData {
  return {
    ...createEmptyMap('m-patio', 'Patio', 30, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }],
    props: [peca()],
    tokens: [ficha('tok-bia', 'Bia', 3.5, 5), ficha('tok-ana', 'Ana', 5, 3.5)],
    ...extra,
  }
}

function mesa(map: MapData, visionRadius = 1400) {
  let n = 0
  const relogio = { agora: 0 }
  /** O tiro como a sessão o entrega, mais quem o app conta na queda. */
  const tiros: Array<TiroDaJogadora & { readonly atingidos: readonly Atingido[] }> = []
  const app = { mestreCom: '', quem: [] as readonly QuemNoCanhao[] }
  const canhao: AcoesDoCanhao = {
    mestreEstaCom: (id) => app.mestreCom === id,
    mudouQuemUsa: (quem) => { app.quem = quem },
    tiroDaJogadora: (tiro) => { tiros.push({ ...tiro, atingidos: pegosPelasBalas(tiro.canhao, tiro.tiro, map, tiro.mapaDaBala(map)) }) },
    sorte: () => 0.5,
  }
  const s = createHostSession({ code: CODE, visionRadius, now: () => relogio.agora, randomId: () => `id-${(n += 1)}`, canhao })
  const mundo = (m: MapData): HostWorld => ({ open: { sceneId: 's-patio', name: 'Patio', map: m }, background: [] })
  const tudo: HostResult[] = []
  const guarda = (r: HostResult) => { tudo.push(r); return r }
  const ids = new Map<string, string>()
  for (const [conexao, nome, token] of [['c-bia', 'Bia', 'tok-bia'], ['c-ana', 'Ana', 'tok-ana']] as const) {
    const welcome = guarda(s.handleMessage(conexao, { type: 'join', code: CODE, name: nome }, mundo(map))).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    ids.set(conexao, welcome.playerId)
    s.assignToken(welcome.playerId, token)
  }
  guarda(s.broadcast(mundo(map)))
  /** O que cada tela lê do canhão nesta resposta. */
  const doCanhao = (r: HostResult, conexao: string) => r.outbound.filter((o) => o.clientId === conexao && o.msg.type.startsWith('canhao.')).map((o) => o.msg)
  const pede = (conexao: string, msg: Record<string, unknown>, m: MapData = map) => doCanhao(guarda(s.handleMessage(conexao, msg, mundo(m))), conexao)
  const pega = (conexao: string, m: MapData = map) => pede(conexao, { type: 'canhao.pegar', propId: CANHAO }, m)
  const atira = (conexao: string, em = ALVO, m: MapData = map) => pede(conexao, { type: 'canhao.atirar', propId: CANHAO, x: em.x, y: em.y, firmeza: 1 }, m)
  return { s, mundo, relogio, tiros, app, tudo, doCanhao, pega, atira, pede, guarda, ids }
}

describe('a jogadora no canhão', () => {
  it('a Bia pega, mira, atira e acerta; o mestre propõe o dano; cada recusa diz por quê', () => {
    const map = patio({ tokens: [...patio().tokens, ficha('tok-orc', 'Orc', 17, 5)] })
    const t = mesa(map)
    expect(t.pega('c-bia')).toEqual([expect.objectContaining({ type: 'canhao.naMao', peca: CANHAO, modelo: 'muralha', alcance: 17 })])
    expect(t.app.quem).toEqual([expect.objectContaining({ peca: CANHAO, nome: 'Bia' })])
    // Um canhão, uma pessoa: a Ana, encostada também, lê que está em uso.
    expect(t.pega('c-ana')).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'emUso' }])
    // A mira ainda está entrando: cedo demais.
    expect(t.atira('c-bia')).toEqual([expect.objectContaining({ type: 'canhao.nao', porque: 'recarga' })])
    t.relogio.agora = 3000
    // O alcance e a abertura são do mestre, não da página.
    expect(t.atira('c-bia', { x: 29 * G, y: 5 * G })).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'longeDemais' }])
    expect(t.atira('c-bia', { x: 7 * G, y: 5 * G })).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'pertoDemais' }])
    expect(t.atira('c-bia', { x: 1 * G, y: 5 * G })).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'naoVira' }])
    expect(t.tiros).toHaveLength(0)

    const tiro = t.guarda(t.s.handleMessage('c-bia', { type: 'canhao.atirar', propId: CANHAO, x: ALVO.x, y: ALVO.y, firmeza: 1 }, t.mundo(map)))
    expect(t.doCanhao(tiro, 'c-bia').map((m) => m.type)).toEqual(['canhao.foi', 'canhao.tiro'])
    expect(t.doCanhao(tiro, 'c-ana').map((m) => m.type)).toEqual(['canhao.tiro'])
    expect(t.tiros).toHaveLength(1)
    expect(t.tiros[0]).toMatchObject({ nome: 'Bia', atingidos: [{ id: 'tok-orc', dano: 160 }] })
    // Dois cliques seguidos: um tiro só.
    expect(t.atira('c-bia')).toEqual([expect.objectContaining({ type: 'canhao.nao', porque: 'recarga' })])

    // Fora de pausa.
    t.relogio.agora = 9000
    t.s.setScenePaused('s-patio', true, t.mundo(map))
    expect(t.atira('c-bia')).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'pausa' }])
    t.s.setScenePaused('s-patio', false, t.mundo(map))
    expect(t.pede('c-bia', { type: 'canhao.largar' })).toEqual([])
    expect(t.app.quem).toEqual([])

    // Quem não pode pegar lê o motivo; o canhão inimigo e o desligado nunca se dizem canhão.
    const porque = (extra: Partial<Prop>, tokens = map.tokens, mestreCom = '') => {
      const outra = mesa(patio({ props: [peca(extra)], tokens }))
      outra.app.mestreCom = mestreCom
      const [msg] = outra.pega('c-bia')
      return msg?.type === 'canhao.nao' ? msg.porque : msg?.type
    }
    expect(porque({}, [ficha('tok-bia', 'Bia', 5, 9), ficha('tok-ana', 'Ana', 5, 3.5)])).toBe('longe')
    expect(porque({}, [ficha('tok-bia', 'Bia', 3.5, 5, { congelado: true }), ficha('tok-ana', 'Ana', 5, 3.5)])).toBe('congelada')
    expect(porque({ canhao: { modelo: 'muralha', lado: 'grupo', quem: 'mestre' } })).toBe('soMestre')
    expect(porque({ canhao: { modelo: 'muralha', lado: 'inimigo', quem: 'todos' } })).toBe('indisponivel')
    expect(porque({ canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', desligado: true } })).toBe('indisponivel')
    expect(porque({ canhao: undefined })).toBe('indisponivel')
    expect(porque({}, map.tokens, CANHAO)).toBe('emUso')
  })

  it('andar, sair do piso, cair, o mestre tirar, mover, fechar ou desligar: o canhão se solta sozinho, diz por quê e o próximo pega', () => {
    const map = patio()
    const longe = patio({ tokens: [ficha('tok-bia', 'Bia', 4, 8), ficha('tok-ana', 'Ana', 5, 3.5)] })
    const outroPiso = patio({ tokens: [ficha('tok-bia', 'Bia', 3.5, 5, { piso: 1 }), ficha('tok-ana', 'Ana', 5, 3.5)] })
    const desligado = patio({ props: [peca({ canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', desligado: true } })] })
    const movido = patio({ props: [peca({ y: 8 * G })] })
    const soDoMestre = patio({ props: [peca({ canhao: { modelo: 'muralha', lado: 'grupo', quem: 'mestre' } })] })
    // O canhão que gira ou anda com ela junto (o convés do navio) não larga.
    const andouJunto = patio({ props: [peca({ x: 6 * G })], tokens: [ficha('tok-bia', 'Bia', 4.5, 5), ficha('tok-ana', 'Ana', 5, 3.5)] })
    const casos: ReadonlyArray<readonly [string, (t: ReturnType<typeof mesa>) => HostResult, string | null]> = [
      ['andou', (t) => t.s.broadcast(t.mundo(longe)), 'andou'],
      ['trocou de piso', (t) => t.s.broadcast(t.mundo(outroPiso)), 'andou'],
      ['o mestre desligou', (t) => t.s.broadcast(t.mundo(desligado)), 'mudou'],
      ['o mestre tirou', (t) => t.s.tirarDoCanhao(CANHAO), 'mestre'],
      ['o mestre moveu o canhão', (t) => t.s.broadcast(t.mundo(movido)), 'moveu'],
      ['o canhão andou com ela e depois o mestre o moveu', (t) => (t.s.broadcast(t.mundo(andouJunto)), t.s.broadcast(t.mundo(patio({ tokens: andouJunto.tokens, props: [peca({ x: 9 * G })] })))), 'moveu'],
      ['foi levada para outra cena, com o mesmo id de mapa', (t) => t.s.broadcast({ open: { sceneId: 's-porto', name: 'Porto', map: { ...map, props: [] } }, background: [] }), 'cena'],
      ['virou "Só o mestre"', (t) => t.s.broadcast(t.mundo(soDoMestre)), 'soMestre'],
      ['caiu', (t) => t.s.disconnect('c-bia'), null],
    ]
    for (const [caso, faz, porque] of casos) {
      const t = mesa(map)
      expect(t.pega('c-bia')[0]?.type, caso).toBe('canhao.naMao')
      expect(t.doCanhao(faz(t), 'c-bia'), caso).toEqual(porque === null ? [] : [{ type: 'canhao.largou', peca: CANHAO, porque }])
      expect(t.app.quem, caso).toEqual([])
      if (['andou', 'mestre', null].includes(porque)) expect(t.pega('c-ana')[0]?.type, caso).toBe('canhao.naMao')
    }
    const junto = mesa(map)
    junto.pega('c-bia')
    expect(junto.doCanhao(junto.s.broadcast(junto.mundo(andouJunto)), 'c-bia')).toEqual([])
    expect(junto.app.quem).toHaveLength(1)
    // O tiro que sai depois de ela já ter andado não vale, mesmo antes da próxima tela.
    junto.relogio.agora = 3000
    expect(junto.atira('c-bia', ALVO, longe)).toEqual([{ type: 'canhao.largou', peca: CANHAO, porque: 'andou' }])
    expect(junto.tiros).toHaveLength(0)
  })

  it('segredo: ficha oculta, sala secreta ou zona oculta no alvo respondem igual ao vazio; só o mestre sabe quem foi pego', () => {
    const emVolta = [{ x: 15 * G, y: 3 * G }, { x: 19 * G, y: 3 * G }, { x: 19 * G, y: 7 * G }, { x: 15 * G, y: 7 * G }]
    const vilao = (extra: Partial<Token> = {}) => ficha('tok-segredo', 'Vilao', 17, 5, extra)
    const base = patio().tokens
    const alvos: Record<string, Partial<MapData>> = {
      'ficha oculta': { tokens: [...base, vilao({ hidden: true })] },
      'sala secreta': { tokens: [...base, vilao()], regions: [{ id: 'r-secreta', name: 'Cripta', points: emVolta, secret: true }] as unknown as MapData['regions'] }, // só o que o recorte lê da sala secreta
      'zona oculta': { tokens: [...base, vilao()], concealZones: [{ id: 'z-oculta', name: 'Emboscada', points: emVolta, revealed: false }] },
    }
    /** Tudo o que as duas telas recebem do canhão, do pegar ao tiro. */
    const conversa = (extra: Partial<MapData>) => {
      const t = mesa(patio(extra))
      const pegou = t.pega('c-bia')
      t.relogio.agora = 3000
      const r = t.guarda(t.s.handleMessage('c-bia', { type: 'canhao.atirar', propId: CANHAO, x: ALVO.x, y: ALVO.y, firmeza: 1 }, t.mundo(patio(extra))))
      return { fio: JSON.stringify([pegou, r.outbound.map((o) => o.msg)]), tiros: t.tiros, tudo: JSON.stringify(t.tudo.map((x) => x.outbound)) }
    }
    const cenas: Record<string, Partial<MapData>> = { 'no escuro, atrás da parede': { walls: [parede], ...ATRAVESSA }, 'no claro': {} }
    for (const [onde, cena] of Object.entries(cenas)) {
      const vazio = conversa(cena)
      expect(vazio.tiros[0]?.atingidos).toEqual([])
      for (const [caso, extra] of Object.entries(alvos)) {
        const com = conversa({ ...cena, ...extra })
        // O controle: a regra pegou a ficha, e só o mestre fica sabendo.
        expect(com.tiros[0]?.atingidos, `${caso}, ${onde}`).toEqual([expect.objectContaining({ id: 'tok-segredo', dano: 160 })])
        expect(com.fio, `${caso}, ${onde}`).toBe(vazio.fio)
        for (const segredo of ['tok-segredo', 'Vilao', 'r-secreta', 'Cripta', 'z-oculta', 'Emboscada', '"dano"', '"lado"']) expect(com.tudo, `${caso}, ${onde}: ${segredo}`).not.toContain(segredo)
      }
    }
  })

  it('o resultado: nada antes da decisão; depois, só à Bia e só quem ela viu ser pego; pegar um oculto lê igual a não pegar ninguém', () => {
    const base = patio().tokens
    const orc = ficha('tok-orc', 'Orc', 17, 5)
    const vilao = ficha('tok-segredo', 'Vilao', 17.4, 5, { hidden: true })
    /** Atira, a bala cai em quem está no mapa e o mestre decide, com o mapa `depois` já na tela dela. */
    const decide = (tokens: Token[], extra: Partial<MapData> = {}, depois?: Token[]) => {
      const map = patio({ tokens: [...base, ...tokens], ...extra })
      const t = mesa(map)
      t.pega('c-bia')
      t.relogio.agora = 3000
      t.atira('c-bia')
      const [dela] = t.tiros
      if (dela === undefined) throw new Error('o tiro não saiu')
      dela.caiu(dela.atingidos.map((a) => a.id))
      expect(JSON.stringify(t.tudo.map((r) => r.outbound)), 'nada antes da decisão').not.toContain('canhao.resultado')
      if (depois !== undefined) t.s.broadcast(t.mundo({ ...map, tokens: [...base, ...depois] }))
      const diz = (decisao: 'valeu' | 'naoVale' | 'desfeito') => t.s.resultadoDoCanhao(dela.tiro.id, decisao).outbound
      return { pegos: dela.atingidos.map((a) => a.id), diz }
    }
    const aVista = decide([orc, vilao])
    expect(aVista.pegos, 'o controle: a bala pegou os dois').toEqual(['tok-orc', 'tok-segredo'])
    expect(aVista.diz('valeu')).toEqual([{ clientId: 'c-bia', msg: { type: 'canhao.resultado', decisao: 'valeu', pegos: ['Orc'] } }])
    expect(aVista.diz('desfeito')).toEqual([{ clientId: 'c-bia', msg: { type: 'canhao.resultado', decisao: 'desfeito', pegos: [] } }])
    expect(aVista.diz('desfeito'), 'desfeito uma vez só').toEqual([])
    expect(decide([orc]).diz('naoVale')).toEqual([{ clientId: 'c-bia', msg: { type: 'canhao.resultado', decisao: 'naoVale', pegos: ['Orc'] } }])
    // Ninguém, o oculto, quem está atrás da parede e quem se escondeu antes da decisão: a mesma resposta, nenhuma.
    const calados = [decide([]), decide([vilao]), decide([orc], { walls: [parede], ...ATRAVESSA }), decide([orc], {}, [{ ...orc, hidden: true }])]
    expect(calados.map((c) => c.pegos.length)).toEqual([0, 1, 1, 1])
    for (const c of calados) for (const decisao of ['valeu', 'naoVale', 'desfeito'] as const) expect(c.diz(decisao)).toEqual([])
  })

  it('a parede que ela não conhece: a bala para lá, e nem o tempo, nem o tremor, nem a mira contam à Bia', () => {
    const tiroNela = (walls: Wall[]) => {
      const map = patio({ walls, tokens: [...patio().tokens, ficha('tok-orc', 'Orc', 17, 5)] })
      const t = mesa(map, 6 * G)
      const fio = JSON.stringify([t.pega('c-bia'), (t.relogio.agora = 3000), t.atira('c-bia')])
      return { fio, tiro: t.tiros[0], tela: JSON.stringify(t.tudo.map((r) => r.outbound)) }
    }
    const [com, sem] = [tiroNela([parede]), tiroNela([])]
    expect(com.tela, 'o controle: ela não conhece a parede').not.toContain('w-meio')
    expect(com.tiro?.tiro.quedas[0]?.x).toBeCloseTo(12.85 * G)
    expect([com.tiro?.atingidos, sem.tiro?.atingidos.map((a) => a.id)]).toEqual([[], ['tok-orc']])
    expect(com.fio).toBe(sem.fio)
  })

  it('a parede e a construção na zona oculta, ou na sala secreta fechada: a bala dela cai onde cairia no pátio vazio; sem o segredo, para', () => {
    const emVolta = [{ x: 11 * G, y: 2 * G }, { x: 15 * G, y: 2 * G }, { x: 15 * G, y: 8 * G }, { x: 11 * G, y: 8 * G }]
    const zona: Partial<MapData> = { concealZones: [{ id: 'segredo-zona', name: 'segredo-zona', points: emVolta, revealed: false }] }
    const secreta: Partial<MapData> = { regions: [{ id: 'segredo-sala', points: emVolta, tag: 'segredo-sala', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }] }
    const segura: Record<string, Partial<MapData>> = {
      parede: { walls: [{ ...parede, id: 'segredo-muro', y1: 3 * G, y2: 7 * G }] },
      construção: { props: [peca(), { ...peca(), id: 'segredo-torre', x: 13 * G, y: 5 * G, width: 2 * G, height: 2 * G, mobilia: 'torreaoComCanhao', canhao: undefined }] },
    }
    const tiroNela = (extra: Partial<MapData>) => {
      const t = mesa(patio(extra))
      const fio = JSON.stringify([t.pega('c-bia'), (t.relogio.agora = 3000), t.atira('c-bia')])
      return { fio, queda: t.tiros[0]?.tiro.quedas[0], tela: JSON.stringify(t.tudo.map((r) => r.outbound)) }
    }
    const vazio = tiroNela({})
    for (const [caso, noMeio] of Object.entries(segura)) {
      expect(tiroNela(noMeio).queda?.x, `o controle: ${caso} no claro segura`).toBeLessThan(13 * G)
      for (const [onde, segredo] of Object.entries({ 'na zona': zona, 'na sala secreta': secreta })) {
        const com = tiroNela({ ...noMeio, ...segredo })
        expect(com.queda, `${caso} ${onde}`).toEqual(vazio.queda)
        expect(com.fio, `${caso} ${onde}`).toBe(vazio.fio)
        expect(com.tela, `${caso} ${onde}`).not.toContain('segredo')
      }
    }
    // A camada que o mestre esconde dos jogadores: a vista dela atravessa a parede de lá, e a bala também. A construção segue na dela.
    const semVerParedes = { versaoDasCamadas: 2, ocultasDoJogador: ['paredes'] } satisfies Partial<MapData>
    const [naCamada, semParede] = [tiroNela({ ...segura.parede, ...semVerParedes }), tiroNela(semVerParedes)]
    expect(naCamada.queda, 'parede na camada oculta').toEqual(vazio.queda)
    expect(naCamada.fio, 'parede na camada oculta').toBe(semParede.fio)
    expect(naCamada.tela, 'parede na camada oculta').not.toContain('segredo')
  })

  it('a mira em cima da parede: no claro, a porta arromba e a secreta não se denuncia; no escuro, parede, porta e nada contam o mesmo à Bia', () => {
    const NO_VAO = { x: 13 * G, y: 5 * G }
    const comPorta = (door: Partial<DoorState>): Wall[] => [
      { ...parede, id: 'w-cima', y2: 4.5 * G }, { ...parede, id: 'w-porta', y1: 4.5 * G, y2: 5.5 * G, door: { open: false, locked: true, kind: 'normal', ...door } }, { ...parede, id: 'w-baixo', y1: 5.5 * G },
    ]
    const tiroNela = (walls: Wall[], vista?: number) => {
      const map = patio({ walls })
      const t = mesa(map, vista)
      const fio = JSON.stringify([t.pega('c-bia'), (t.relogio.agora = 3000), t.atira('c-bia', NO_VAO)], (_, v: unknown) => (typeof v === 'number' ? Number(v.toFixed(6)) : v))
      const [dela] = t.tiros
      if (dela === undefined) throw new Error('o tiro não saiu')
      return { fio, queda: (dela.tiro.quedas[0]?.x ?? 0) / G, abriu: portasArrombadas(dela.canhao, dela.tiro, map) }
    }
    const [inteira, secreta, trancada] = [[parede], comPorta({ secret: true }), comPorta({})].map((w) => tiroNela(w))
    expect(trancada).toMatchObject({ queda: expect.closeTo(12.85, 5), abriu: ['w-porta'] })
    expect(secreta).toEqual(inteira)
    expect(secreta).toMatchObject({ queda: expect.closeTo(12.85, 5), abriu: [] })
    const noEscuro = [[], [parede], comPorta({}), comPorta({ secret: true })].map((w) => tiroNela(w, 6 * G))
    expect(noEscuro.map((n) => n.abriu.length), 'o controle: a porta que ela não vê abriu, e só o mestre sabe').toEqual([0, 0, 1, 0])
    for (const n of noEscuro) expect(n.fio).toBe(noEscuro[0]?.fio)
  })

  it('a bala que cai fora da vista: quem atirou vê o disparo até o limite da vista e lê que caiu fora; a queda não viaja', () => {
    /** O tiro como a página de cada uma o lê, depois do fio. */
    const lido = (r: HostResult, t: ReturnType<typeof mesa>, conexao: string) => {
      const msg = t.doCanhao(r, conexao).find((m) => m.type === 'canhao.tiro')
      const lida = msg === undefined ? null : parseCanhaoHostMessage(JSON.parse(JSON.stringify(msg)))
      return lida?.type === 'canhao.tiro' ? lida.tiro : null
    }
    const atira = (em: { x: number; y: number }, vista: number, extra: Partial<MapData> = {}) => {
      const map = patio(extra)
      const t = mesa(map, vista * G)
      t.pega('c-bia')
      t.relogio.agora = 3000
      const r = t.s.handleMessage('c-bia', { type: 'canhao.atirar', propId: CANHAO, x: em.x, y: em.y, firmeza: 1 }, t.mundo(map))
      return { bia: lido(r, t, 'c-bia'), ana: lido(r, t, 'c-ana'), boca: t.tiros[0]?.tiro.origem, fio: JSON.stringify(r.outbound) }
    }
    const longe = atira(ALVO, 6)
    expect(longe.bia).toMatchObject({ quedas: [], origem: longe.boca, foraDaVista: true })
    const [saida] = longe.bia?.saidas ?? []
    // Da Bia, em 3,5 casas, a vista vai até 9,5: a bala some ali, longe da queda.
    expect((saida?.x ?? 0) / G).toBeGreaterThan(8.5)
    expect((saida?.x ?? 0) / G).toBeLessThanOrEqual(9.5)
    expect(longe.fio).not.toContain(String(ALVO.x))
    // A Ana vê o canhão atirar; o recado é de quem atirou.
    expect(longe.ana?.saidas).toHaveLength(1)
    expect(longe.ana?.foraDaVista).toBeUndefined()
    // A boca comprida no escuro: quem atira vê o clarão mesmo assim, e a bala sair.
    const comprido = atira({ x: 20 * G, y: 5 * G }, 3, { props: [peca({ mobilia: 'canhaoLongo', x: 8 * G, width: 10 * G })], tokens: [ficha('tok-bia', 'Bia', 8, 6.2), ficha('tok-ana', 'Ana', 1, 1)] })
    expect((comprido.boca?.x ?? 0) / G, 'o controle: a boca está fora da vista').toBeGreaterThan(11)
    expect(comprido.bia).toMatchObject({ quedas: [], origem: comprido.boca, foraDaVista: true, saidas: [{ x: (comprido.boca?.x ?? 0) + 2 * G }] })
    expect(comprido.ana?.origem, 'quem não vê a boca só sente o chão').toBeUndefined()
    // À vista, nada muda.
    const perto = atira({ x: 9 * G, y: 5 * G }, 6)
    expect(perto.bia?.quedas).toHaveLength(1)
    expect([perto.bia?.saidas, perto.bia?.foraDaVista]).toEqual([undefined, undefined])
  })

  it('o torreão com canhão não tapa a vista de quem está encostada nele; a de quem está longe, tapa', () => {
    /** O torreão de 5x5 no meio, o Orc do outro lado. A Bia encosta; a Ana, atrás dela, não. */
    const veemOOrc = (canhao: Prop['canhao'], daBia = 8.2) => {
      const torreao = peca({ mobilia: 'torreaoComCanhao', x: 10 * G, y: 5 * G, width: 5 * G, height: 5 * G, rotation: 270, canhao })
      const t = mesa(patio({ props: [torreao], tokens: [ficha('tok-bia', 'Bia', 10, daBia), ficha('tok-ana', 'Ana', 10, 9.5), ficha('tok-orc', 'Orc', 10, 1)] }))
      return ['c-bia', 'c-ana'].map((conexao) => JSON.stringify(t.tudo.flatMap((r) => r.outbound).filter((o) => o.clientId === conexao)).includes('tok-orc'))
    }
    expect(veemOOrc({ modelo: 'muralha', lado: 'grupo', quem: 'todos' })).toEqual([true, false])
    expect(veemOOrc({ modelo: 'muralha', lado: 'grupo', quem: 'todos' }, 9.4), 'longe dele, tapa').toEqual([false, false])
    // O que ela não pode pegar continua uma torre comum.
    for (const canhao of [undefined, { modelo: 'muralha', lado: 'inimigo', quem: 'todos' }, { modelo: 'muralha', lado: 'grupo', quem: 'todos', desligado: true }] as const) expect(veemOOrc(canhao)).toEqual([false, false])
  })

  /** O nome e o tamanho com que cada uma das 13 peças nasce, em casas. */
  const BOCAS = [
    ['canhaoDeMuralha', 3, 1.5], ['canhaoLongo', 8, 1], ['canhaoDeCasamata', 5, 2], ['canhao', 2, 1], ['torreaoComCanhao', 5, 5], ['torretaEmDomo', 3, 3], ['cupulaBlindada', 6, 6],
    ['canhaoColossal', 12, 4], ['canhaoColossalDeFrente', 12, 12], ['morteiroDeCerco', 2, 2], ['canhaoOrgao', 2, 1.5], ['canhaoAntiaereo', 2, 2], ['canhaoDeJato', 3, 1.5],
  ] as const satisfies ReadonlyArray<readonly [Prop['mobilia'], number, number]>

  it('nas 13 bocas, em 0, 45 e 90 graus, ela pega da culatra, dos dois lados e da boca, e atira; longe demais, lê por quê', () => {
    const MEIO = 20
    const erros: string[] = []
    for (const [mobilia, w, h] of BOCAS) {
      for (const giro of [0, 45, 90]) {
        const canhao = canhaoPadraoDaPeca(mobilia)
        const arma = peca({ mobilia, x: MEIO * G, y: MEIO * G, width: w * G, height: h * G, rotation: giro, canhao })
        const a = (giro * Math.PI) / 180
        /** A Bia no ponto `ao` × `de` da peça, em casas, no giro dela. */
        const comABia = (ao: number, de: number): MapData => patio({
          width: 40, height: 40,
          floor: [{ id: 'chao', shape: { kind: 'rect', cx: MEIO * G, cy: MEIO * G, w: 40 * G - 20, h: 40 * G - 20 }, op: 'add', modifiers: {} }],
          props: [arma], tokens: [ficha('tok-bia', 'Bia', MEIO + ao * Math.cos(a) - de * Math.sin(a), MEIO + ao * Math.sin(a) + de * Math.cos(a)), ficha('tok-ana', 'Ana', 1, 1)],
        })
        const colada = { culatra: [-w / 2 - 0.5, 0], 'um lado': [0, h / 2 + 0.5], 'outro lado': [0, -h / 2 - 0.5], boca: [w / 2 + 0.5, 0], quina: [-w / 2 - 0.4, h / 2 + 0.4] } as const
        const resolvido = resolverCanhao(canhao)
        const boca = bocaDoCanhao(arma)
        const alvo = { x: boca.x + Math.cos(frenteDaPeca(arma)) * (resolvido.min + 1) * G, y: boca.y + Math.sin(frenteDaPeca(arma)) * (resolvido.min + 1) * G }
        const t = mesa(comABia(-w / 2 - 0.5, 0), 40 * G)
        for (const [onde, [ao, de]] of Object.entries(colada)) {
          const map = comABia(ao, de)
          t.guarda(t.s.broadcast(t.mundo(map)))
          const pegou = t.pega('c-bia', map)[0]
          t.relogio.agora += 60_000
          const atirou = t.atira('c-bia', alvo, map)[0]
          if (pegou?.type !== 'canhao.naMao' || atirou?.type !== 'canhao.foi') erros.push(`${mobilia} a ${giro} graus, ${onde}: ${JSON.stringify(pegou)} ${JSON.stringify(atirou)}`)
          t.relogio.agora += 60_000
          t.pede('c-bia', { type: 'canhao.largar' }, map)
        }
        const longe = comABia(-w / 2 - 2.2, 0)
        t.guarda(t.s.broadcast(t.mundo(longe)))
        const recusa = t.pega('c-bia', longe)[0]
        if (recusa?.type !== 'canhao.nao' || recusa.porque !== 'longe') erros.push(`${mobilia} a ${giro} graus, longe: ${JSON.stringify(recusa)}`)
      }
    }
    expect(erros).toEqual([])
  })

  it('nas 13 bocas atravessando a muralha, em 0, 45 e 90 graus: por dentro ela pega; por fora, colada no cano, lê por quê', () => {
    const MEIO = 20
    const erros: string[] = []
    for (const [mobilia, w, h] of BOCAS) {
      for (const giro of [0, 45, 90]) {
        const arma = peca({ mobilia, x: MEIO * G, y: MEIO * G, width: w * G, height: h * G, rotation: giro, canhao: canhaoPadraoDaPeca(mobilia) })
        const frente = frenteDaPeca(arma)
        const a = (giro * Math.PI) / 180
        // A janela de través, no meio da peça: a vista passa, a mão não.
        const muralha: Wall = { ...parede, id: 'w-muralha', blocksLight: false, janela: true, x1: (MEIO - Math.sin(frente) * 25) * G, y1: (MEIO + Math.cos(frente) * 25) * G, x2: (MEIO + Math.sin(frente) * 25) * G, y2: (MEIO - Math.cos(frente) * 25) * G }
        const comABia = (ao: number, de: number): MapData => patio({
          width: 40, height: 40,
          floor: [{ id: 'chao', shape: { kind: 'rect', cx: MEIO * G, cy: MEIO * G, w: 40 * G - 20, h: 40 * G - 20 }, op: 'add', modifiers: {} }], walls: [muralha],
          props: [arma], tokens: [ficha('tok-bia', 'Bia', MEIO + ao * Math.cos(a) - de * Math.sin(a), MEIO + ao * Math.sin(a) + de * Math.cos(a)), ficha('tok-ana', 'Ana', 1, 1)],
        })
        // O colossal pintado de frente tem a culatra na quina de baixo, à direita; os outros, na ponta de trás.
        const deFrente = mobilia === 'canhaoColossalDeFrente'
        const lugares = deFrente
          ? { culatra: [w / 2 + 0.4, h / 2 + 0.4], 'lado de dentro': [w / 2 + 0.5, 0], 'boca por fora': [-w / 2 - 0.4, -h / 2 - 0.4], 'lado de fora': [-w / 2 - 0.5, 0] }
          : { culatra: [-w / 2 - 0.5, 0], 'lado de dentro': [-0.6, h / 2 + 0.5], 'boca por fora': [w / 2 + 0.5, 0], 'lado de fora': [0.6, -h / 2 - 0.5] }
        const t = mesa(comABia(1, 1), 40 * G)
        for (const [onde, [ao = 0, de = 0]] of Object.entries(lugares)) {
          const map = comABia(ao, de)
          t.guarda(t.s.broadcast(t.mundo(map)))
          const [msg] = t.pega('c-bia', map)
          const disse = msg?.type === 'canhao.nao' ? msg.porque : msg?.type
          if (disse !== (onde.includes('fora') ? 'longe' : 'canhao.naMao')) erros.push(`${mobilia} a ${giro} graus, ${onde}: ${disse}`)
          t.pede('c-bia', { type: 'canhao.largar' }, map)
        }
      }
    }
    expect(erros).toEqual([])
  })

  it('com o canhão na mão, ela só larga onde não poderia mais pegar, com 0,25 casa de folga', () => {
    /** A casamata de 5x2 no meio (de 7,5 a 12,5 e de 4 a 6); a Bia pega da culatra e vai para `bia`. */
    const cena = (bia: readonly [number, number], walls: Wall[] = []) =>
      patio({ props: [peca({ mobilia: 'canhaoDeCasamata', x: 10 * G, y: 5 * G, width: 5 * G, height: 2 * G })], tokens: [ficha('tok-bia', 'Bia', ...bia), ficha('tok-ana', 'Ana', 1, 1)], walls })
    const vai = (bia: readonly [number, number], depois: Wall[] = [], antes: Wall[] = depois) => {
      const t = mesa(cena([7, 5], antes))
      expect(t.pega('c-bia')[0]?.type).toBe('canhao.naMao')
      const [msg] = t.doCanhao(t.guarda(t.s.broadcast(t.mundo(cena(bia, depois)))), 'c-bia')
      return msg?.type === 'canhao.largou' ? msg.porque : 'na mão'
    }
    // Colada, em volta da peça, e na beirada da folga (a pega vai a 1,7 casa).
    for (const onde of [[7, 5.6], [7.2, 6.4], [9, 6.5], [13, 5], [5.8, 5], [5.6, 5]] as const) expect(vai(onde), String(onde)).toBe('na mão')
    for (const onde of [[5.5, 5], [9, 9]] as const) expect(vai(onde), String(onde)).toBe('andou')
    const t = mesa(cena([5.6, 5]))
    expect(t.pega('c-bia')[0], 'na folga ela segura, mas não pega').toMatchObject({ type: 'canhao.nao', porque: 'longe' })
    // Do outro lado da muralha ela não segura; a porta que fecha entre as duas também a solta, e ninguém andou.
    const muralha: Wall = { ...parede, id: 'w-muralha', x1: 10 * G, x2: 10 * G }
    expect(vai([12, 6.5], [muralha])).toBe('andou')
    expect(vai([9, 6.5], [muralha])).toBe('na mão')
    const porta = (open: boolean): Wall => ({ ...parede, id: 'w-porta', x1: 7.3 * G, x2: 7.3 * G, door: { open, locked: false, kind: 'normal' } })
    expect(vai([7, 5], [porta(false)], [porta(true)])).toBe('mudou')
  })

  it('através da parede ela não pega, nem da culatra nem do lado; pela porta aberta, pega', () => {
    /** O canhão de casamata, de 5x2, no meio; a parede entre ele e a Bia, a 0,2 casa da peça. */
    const pega = (bia: readonly [number, number], walls: Wall[], rotation = 0) => {
      const map = patio({ props: [peca({ mobilia: 'canhaoDeCasamata', x: 10 * G, y: 5 * G, width: 5 * G, height: 2 * G, rotation })], tokens: [ficha('tok-bia', 'Bia', ...bia), ficha('tok-ana', 'Ana', 10, 6.5)], walls })
      const t = mesa(map)
      // A Ana, do lado de cá da parede, mostra que o canhão está livre; ela larga e a Bia pede.
      expect(t.pega('c-ana')[0]).toMatchObject({ type: 'canhao.naMao' })
      t.pede('c-ana', { type: 'canhao.largar' })
      const [msg] = t.pega('c-bia')
      return msg?.type === 'canhao.nao' ? msg.porque : msg?.type
    }
    const naCulatra: Wall = { ...parede, id: 'w-culatra', x1: 7.3 * G, x2: 7.3 * G }
    const deTraves: Wall = { ...parede, id: 'w-lado', x1: 0, x2: 30 * G, y1: 3.8 * G, y2: 3.8 * G }
    // A janela deixa ver o canhão inteiro: quem segura a mão é a parede, não a vista.
    const janela = (w: Wall): Wall => ({ ...w, blocksLight: false, janela: true })
    const porta = (open: boolean): DoorState => ({ open, locked: false, kind: 'normal' })
    expect(pega([6.6, 5], [])).toBe('canhao.naMao')
    expect(pega([6.6, 5], [janela(naCulatra)])).toBe('longe')
    expect(pega([6.6, 5], [{ ...janela(naCulatra), grade: true }])).toBe('longe')
    expect(pega([10, 3.2], [])).toBe('canhao.naMao')
    expect(pega([10, 3.2], [janela(deTraves)])).toBe('longe')
    expect(pega([6.6, 5], [{ ...naCulatra, door: porta(true) }])).toBe('canhao.naMao')
    expect(pega([6.6, 5], [{ ...naCulatra, door: porta(false) }])).not.toBe('canhao.naMao')
    // O canhão torto na seteira: a quina mais perto da Bia já passou da parede, o corpo dele está do lado dela.
    expect(pega([10.5, 8], [janela({ ...naCulatra, id: 'w-seteira', x1: 11 * G, x2: 11 * G })], 45)).toBe('canhao.naMao')
  })
})

describe('a bala para no que cada tela tem (28/12/2026)', () => {
  it('a do mestre passa pela parede que nenhuma jogadora da cena tem na tela, na queda, em quem ela pega e na porta de trás; com uma sabendo e a outra não, cada tela vê a bala parar onde ela conhece', () => {
    const emVolta = [{ x: 11 * G, y: 2 * G }, { x: 15 * G, y: 2 * G }, { x: 15 * G, y: 8 * G }, { x: 11 * G, y: 8 * G }]
    const muro: Wall = { ...parede, id: 'segredo-muro', y1: 3 * G, y2: 7 * G }
    const sala = { regions: [{ id: 'segredo-sala', points: emVolta, tag: 'segredo-sala', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }] } satisfies Partial<MapData>
    const portaDeTras: Wall = { ...parede, id: 'w-porta', x1: 16 * G, x2: 16 * G, y1: 4.5 * G, y2: 5.5 * G, door: { open: false, locked: true, kind: 'normal' } }
    const tokens = [...patio().tokens, ficha('tok-orc', 'Orc', 15.5, 5)]
    const semVerParedes = { versaoDasCamadas: 2, ocultasDoJogador: ['paredes'] } satisfies Partial<MapData>

    /** O tiro do mestre como o editor o monta: a mira, a carta e a porta no mapa da bala. */
    const doMestre = (t: ReturnType<typeof mesa>, map: MapData) => {
      const [p] = map.props
      if (p.canhao === undefined) throw new Error('a peça do teste não é canhão')
      const canhao = resolverCanhao(p.canhao)
      const origem = bocaDoCanhao(p)
      const mira = mirar(canhao, origem, frenteDaPeca(p), ALVO, G)
      if (mira.recusa !== null) throw new Error(mira.recusa)
      const daBala = t.s.mapaDaBala(map, 0)
      const solto = soltarTiro(canhao, origem, mira, 1, () => 0.5, G, paredesDoTiro(daBala, p))
      const tiro: TiroDoMestre = {
        id: 'tiro-do-mestre', peca: p.id, mapId: map.id, modelo: canhao.modelo, forma: canhao.forma, voo: solto.voo, area: canhao.area, tremor: canhao.tremor, inimigo: false,
        efeitos: canhao.efeitos, origem, boca: origem, quedas: solto.quedas, miradas: solto.miradas, rumos: solto.rumos,
      }
      const r = t.guarda(t.s.tiroDeCanhao(tiro, t.mundo(map)))
      return {
        queda: solto.quedas[0]?.x, pegos: pegosPelasBalas(canhao, tiro, map, daBala).map((a) => a.id), portas: portasArrombadas(canhao, tiro, map, daBala),
        daBia: t.doCanhao(r, 'c-bia'), daAna: t.doCanhao(r, 'c-ana'),
      }
    }
    const sozinho = (extra: Partial<MapData>) => {
      const map = patio({ tokens, ...extra })
      return doMestre(mesa(map), map)
    }
    const vazio = sozinho({ walls: [portaDeTras] })
    expect.soft([vazio.pegos, vazio.portas], 'o controle: o Orc e a porta de trás').toEqual([['tok-orc'], ['w-porta']])
    expect.soft(sozinho({ walls: [muro, portaDeTras] }).queda, 'o controle: a parede à vista segura').toBeLessThan(13 * G)
    const segredos: Record<string, Partial<MapData>> = {
      'na sala secreta': sala,
      'na zona oculta': { concealZones: [{ id: 'segredo-zona', name: 'segredo-zona', points: emVolta, revealed: false }] },
    }
    for (const [onde, segredo] of Object.entries(segredos)) expect.soft(sozinho({ walls: [muro, portaDeTras], ...segredo }), onde).toEqual(vazio)
    // A porta fica na camada Portas, à vista: só a parede some da tela dela.
    expect.soft(sozinho({ walls: [muro, portaDeTras], ...semVerParedes }), 'na camada escondida').toEqual(sozinho({ walls: [portaDeTras], ...semVerParedes }))

    // A Ana já entrou na sala, e a Bia não.
    const comAAnaSabendo = (extra: Partial<MapData>) => {
      const map = patio({ tokens, ...extra })
      const t = mesa(map)
      t.s.broadcast(t.mundo({ ...map, tokens: tokens.map((f) => (f.id === 'tok-ana' ? { ...f, x: 14 * G, y: 5 * G } : f)) }))
      t.s.broadcast(t.mundo(map))
      return { t, map }
    }
    const quedaEm = (msgs: readonly { type: string }[]): unknown => msgs.flatMap((m) => (m.type === 'canhao.tiro' && 'tiro' in m ? [m.tiro] : []))[0]
    const [com, sem] = [comAAnaSabendo({ walls: [muro], ...sala }), comAAnaSabendo({})]
    const [tiroCom, tiroSem] = [doMestre(com.t, com.map), doMestre(sem.t, sem.map)]
    expect.soft(tiroCom.queda, 'uma delas tem a parede na tela: a bala para').toBeCloseTo(12.85 * G)
    expect.soft(quedaEm(tiroCom.daAna), 'a Ana, no tiro do mestre').toMatchObject({ quedas: [{ x: expect.closeTo(12.85 * G, 0) }] })
    expect.soft(tiroCom.daBia, 'a Bia, no tiro do mestre').toEqual(tiroSem.daBia)
    const daAna = ({ t, map }: ReturnType<typeof comAAnaSabendo>) => {
      t.relogio.agora = 60_000
      t.pega('c-ana', map)
      t.relogio.agora = 63_000
      const r = t.guarda(t.s.handleMessage('c-ana', { type: 'canhao.atirar', propId: CANHAO, x: ALVO.x, y: ALVO.y, firmeza: 1 }, t.mundo(map)))
      return { daAna: t.doCanhao(r, 'c-ana'), daBia: t.doCanhao(r, 'c-bia') }
    }
    const [delaCom, delaSem] = [daAna(com), daAna(sem)]
    expect.soft(quedaEm(delaCom.daAna), 'a Ana, no tiro dela').toMatchObject({ quedas: [{ x: expect.closeTo(12.85 * G, 0) }] })
    expect.soft(delaCom.daBia, 'a Bia, no tiro da Ana').toEqual(delaSem.daBia)
    expect.soft(delaSem.daBia, 'o controle: a Bia vê o tiro da Ana').toHaveLength(1)

    // A emboscada: o canhão mora na mesma zona da parede, e ela está aberta só à Ana.
    const zonaDoCanhao = { id: 'segredo-zona', name: 'segredo-zona', points: [{ x: 2 * G, y: 2 * G }, { x: 15 * G, y: 2 * G }, { x: 15 * G, y: 8 * G }, { x: 2 * G, y: 8 * G }], revealed: false }
    const emboscada = (walls: Wall[]) => {
      const map = patio({ tokens: [ficha('tok-bia', 'Bia', 18, 8.5), ficha('tok-ana', 'Ana', 10, 8.6)], concealZones: [zonaDoCanhao], walls })
      const t = mesa(map)
      t.s.setSecretReveal('segredo-zona', [t.ids.get('c-ana') ?? ''])
      t.s.broadcast(t.mundo(map))
      return doMestre(t, map)
    }
    const [deTras, deTrasSemMuro] = [emboscada([muro]), emboscada([])]
    expect.soft(quedaEm(deTras.daAna), 'a Ana, com a emboscada aberta a ela').toMatchObject({ quedas: [{ x: expect.closeTo(12.85 * G, 0) }] })
    expect.soft(quedaEm(deTrasSemMuro.daBia), 'o controle: a Bia vê a bala cair').toMatchObject({ quedas: [expect.anything()] })
    expect.soft(deTras.daBia, 'a Bia, que não conhece o canhão nem a parede').toEqual(deTrasSemMuro.daBia)

    // Nenhuma jogadora com esta cena na tela: valem as paredes do mapa.
    const outra = { ...com.map, id: 'm-outro' }
    expect.soft(com.t.s.mapaDaBala(outra, 0)).toBe(outra)
  })
})
