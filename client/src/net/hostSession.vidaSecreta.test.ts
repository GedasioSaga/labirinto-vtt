import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../lib/dados3d/acaso'
import { createEmptyMap } from '../lib/mapFactory'
import type { Figurante } from '../lib/vida/tipos'
import { type ConeDaFicha, conesDasFichasComVida } from '../lib/vida/cones'
import { ALCANCE_DO_TIRO, ondaDoBarulho } from '../lib/vida/ouvir'
import { lerAparencia } from '../lib/vida/gente/aparencia'
import { type AvisosDaCena, SEM_AVISOS } from '../lib/vida/tiro'
import type { MapData, Region, RegionPoint, Token } from '../types/map'
// O bloco da auditoria do R0.3 (no fim) monta paredes; import à parte para as linhas de antes ficarem como estavam.
import type { Wall } from '../types/mapa/paredes'
// O bloco do R2.1 (no fim): o jeito e o dia da ficha.
import { type DiaDaFicha, JEITOS_DA_FICHA, type JeitoDaFicha } from '../types/mapa/diaDaFicha'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import type { VidaNoFio } from './protocoloDaVida'

/**
 * GENTE DE FUNDO SEM VAZAR (R0.2a de `docs/planos/imersao/ROTINA-ARQUITETURA.md`, §1, §3 e §4 item 2), no
 * molde de `hostSession.zonaOculta.test.ts`: duas mesas iguais, com o mesmo relógio falso, uma com figurantes
 * em sala secreta, em zona oculta, fora da vista e em outra cena, a outra sem eles. A mesa com eles difunde a
 * cada tique da vida (o passo deles); a sem eles, só quando o que ela tem muda. As duas mandam as MESMAS
 * mensagens, nos MESMOS instantes: o figurante escondido não aparece, não muda o número de quem se vê e não
 * produz envio nenhum.
 *
 * O `rev` e a `base` ENTRAM na comparação (R0.2b, §4 item 2, "O número de versão passa a ser de cada jogadora"):
 * o `rev` é de cada conexão e só sobe quando sai uma tela para ela (`net/sessao/revPorConexao.ts`). Quando era um
 * só para a mesa, o tique da gente escondida subia o contador, e o pulo entre dois patches da jogadora contava que
 * algo andou fora da vista dela. O bloco do R0.2b, no fim, tem o caso do `rev` (3 envios sem mudança para a Ana e
 * 1 com mudança: `rev = base + 1`), as fichas com vida andando no segredo, a TV e a "Ana (2)".
 */

const CODE = 'VIDA01'
const CHAVE_DA_TV = 'chave-da-tv-da-praca'
const GRID = 50
const RADIUS = 700
const TIQUE_MS = 200
const TIQUES = 8

interface Caixa {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const PRACA: Caixa = { minX: 50, minY: 50, maxX: 1150, maxY: 750 }
/** Ao lado da praça, sem parede no meio: a visão da Ana passa por cima dele, e só o segredo o protege. */
const COFRE: Caixa = { minX: 1150, minY: 300, maxX: 1350, maxY: 500 }
/** Além do raio da Ana. */
const BECO: Caixa = { minX: 1700, minY: 50, maxX: 1950, maxY: 750 }
/** Zona oculta dentro da praça, à vista da Ana. */
const TENDA: Caixa = { minX: 900, minY: 100, maxX: 1100, maxY: 250 }

function retangulo(b: Caixa): RegionPoint[] {
  return [
    { x: b.minX, y: b.minY },
    { x: b.maxX, y: b.minY },
    { x: b.maxX, y: b.maxY },
    { x: b.minX, y: b.maxY },
  ]
}

const sala = (id: string, caixa: Caixa, extra: Partial<Region> = {}): Region => ({ id, points: retangulo(caixa), tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: `Sala ${id}` }, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra })
const figurante = (id: number, area: string, x: number, y: number, ang = 0): Figurante => ({ id, area, x, y, ang, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })

const chao = { id: 'chao', shape: { kind: 'rect' as const, cx: 1000, cy: 400, w: 2000, h: 800 }, op: 'add' as const, modifiers: {} }

/** A praça é igual nas duas mesas: as áreas de gente existem nas duas (o que muda é só quem anda nelas). */
function praca(t: number, guardas: readonly Token[] = []): MapData {
  const ana = t >= 3 ? ficha('f-ana', 720, 420) : ficha('f-ana', 700, 400)
  return {
    ...createEmptyMap('m-praca', 'Praça', 40, 16, GRID),
    floor: [chao],
    regions: [sala('r-praca', PRACA), sala('r-cofre', COFRE, { secret: true }), sala('r-beco', BECO)],
    concealZones: [{ id: 'z-tenda', name: 'Tenda do mestre', revealed: false, points: retangulo(TENDA) }],
    // A ficha com vida vai pelo recorte comum das fichas, sem o campo `vida`.
    tokens: [ficha('npc-vida', 500, 300, { vida: { sala: 'r-praca' } }), ana, ficha('f-bia', 600, 500), ...guardas],
    gente: [
      { id: 'g-praca', sala: 'r-praca', quantidade: 3 },
      { id: 'g-tenda', sala: 'r-praca', quantidade: 2 },
      { id: 'g-cofre', sala: 'r-cofre', quantidade: 2 },
      { id: 'g-beco', sala: 'r-beco', quantidade: 2 },
    ],
  }
}

const OUTRA: MapData = { ...createEmptyMap('m-outra', 'Outra', 40, 16, GRID), floor: [chao], regions: [sala('r-salao', { minX: 50, minY: 50, maxX: 1950, maxY: 750 })], gente: [{ id: 'g-outra', sala: 'r-salao', quantidade: 2 }] }

/** Os três da praça à vista da Ana: andam nos tiques pares. */
const aVista = (t: number): Figurante[] => {
  const k = Math.floor(t / 2)
  return [figurante(1, 'g-praca', 300 + 20 * k, 200, 0.5), figurante(2, 'g-praca', 400, 600 - 20 * k, 2), figurante(3, 'g-praca', 600 + 10 * k, 650, 4)]
}

/** Os escondidos andam a cada tique: cada um num segredo diferente. */
const ESCONDIDOS: Readonly<Record<string, (t: number) => { praca: Figurante[]; outra: Figurante[] }>> = {
  'sala secreta': (t) => ({ praca: [figurante(10, 'g-cofre', 1200 + 5 * t, 350), figurante(11, 'g-cofre', 1300 - 5 * t, 450)], outra: [] }),
  'zona oculta': (t) => ({ praca: [figurante(40, 'g-tenda', 950 + 5 * t, 150), figurante(41, 'g-tenda', 1050 - 5 * t, 200)], outra: [] }),
  'fora da vista': (t) => ({ praca: [figurante(20, 'g-beco', 1750 + 10 * t, 300), figurante(21, 'g-beco', 1800, 500 + 10 * t)], outra: [] }),
  'outra cena': (t) => ({ praca: [], outra: [figurante(30, 'g-outra', 500 + 10 * t, 400), figurante(31, 'g-outra', 700, 300 + 10 * t)] }),
}
const TODOS_OS_ESCONDIDOS = (t: number): { praca: Figurante[]; outra: Figurante[] } => {
  const partes = Object.values(ESCONDIDOS).map((parte) => parte(t))
  return { praca: partes.flatMap((p) => p.praca), outra: partes.flatMap((p) => p.outra) }
}

interface Roteiro {
  /** A gente de cada cena no tique `t` (a praça e a outra cena). */
  gente: (t: number) => { praca: readonly Figurante[]; outra: readonly Figurante[] }
  /** Em que tiques a mesa difunde: o passo da gente (tique da vida) ou a ficha da Ana que andou. */
  difunde: (t: number) => boolean
  /** A TV da mesa (`role: 'table'`) entra junto, com a praça escolhida pelo mestre. */
  tv?: boolean
  /** R0.3: fichas com vida a mais na praça (as mesmas nas duas mesas). */
  guardas?: readonly Token[]
  /** R0.3: os cones e os avisos da praça e da outra cena no tique `t` (o que o `vidaStore` poria na cena). */
  avisos?: (t: number, mapa: MapData) => { praca: { cones?: ConeDaFicha[]; avisos?: AvisosDaCena }; outra: { cones?: ConeDaFicha[]; avisos?: AvisosDaCena } }
  /** R0.2b: fichas com vida na praça e na outra cena no tique `t` (andando numa mesa, paradas na outra). */
  fichasComVida?: (t: number) => { praca: readonly Token[]; outra: readonly Token[] }
  /**
   * R0.2b, a troca de ficha na mesma conexão: a Ana cai, volta por outra conexão como "Ana (2)", joga com a ficha
   * da visita (a conexão já tem tela) e o mestre diz "É ela": a mesma conexão passa a ser a Ana.
   */
  anaVoltaComoOutra?: true
  /** R1: as áreas de gente da praça no lugar das de sempre (com o que faz, a hora, o susto, a roupa e o balanço). */
  genteDoMapa?: NonNullable<MapData['gente']>
  /** R4.3: os objetos da praça no tique `t` (o sino marcado como alarme, ou não). */
  props?: (t: number) => MapData['props']
}

/** A conexão em que a Ana volta como "Ana (2)" (`Roteiro.anaVoltaComoOutra`). */
const CONEXAO_DA_VOLTA = 'c-ana-2'
const FICHA_DA_VISITA = ficha('f-visita', 650, 450)

interface Envio {
  tique: number
  clientId: string
  msg: HostMessage
}

/** A mesa inteira: a Ana avisa que lê a vida; a Bia é a página antiga (avisa só o remendo e o grupo). */
function mesa(r: Roteiro): Envio[] {
  let agora = 1_000_000
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: mulberry32(11), tableKey: CHAVE_DA_TV })
  const mundo = (t: number): HostWorld => {
    const gente = r.gente(t)
    const fichas = r.fichasComVida?.(t)
    const daPraca = praca(t, [...(r.guardas ?? []), ...(fichas?.praca ?? []), ...(r.anaVoltaComoOutra === true ? [FICHA_DA_VISITA] : [])])
    const comGente = r.genteDoMapa === undefined ? daPraca : { ...daPraca, gente: r.genteDoMapa }
    const mapa = r.props === undefined ? comGente : { ...comGente, props: r.props(t) }
    const outra = fichas === undefined ? OUTRA : { ...OUTRA, tokens: [...OUTRA.tokens, ...fichas.outra] }
    const avisos = r.avisos?.(t, mapa)
    return {
      open: { sceneId: 'praca', name: 'Praça', map: mapa, ...(gente.praca.length > 0 ? { gente: gente.praca } : {}), ...avisos?.praca },
      background: [{ sceneId: 'outra', name: 'Outra', map: outra, ...(gente.outra.length > 0 ? { gente: gente.outra } : {}), ...avisos?.outra }],
    }
  }
  const saida: Envio[] = []
  const guarda = (tique: number, res: HostResult): void => {
    for (const o of res.outbound) saida.push({ tique, clientId: o.clientId, msg: o.msg })
  }
  const inicio = mundo(0)
  let ana = ''
  for (const [clientId, nome, fichaId] of [['c-ana', 'Ana', 'f-ana'], ['c-bia', 'Bia', 'f-bia']] as const) {
    const res = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, inicio)
    const welcome = res.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(-1, res)
    s.assignToken(welcome.playerId, fichaId)
    if (clientId === 'c-ana') ana = welcome.playerId
  }
  guarda(-1, s.handleMessage('c-ana', { type: 'view.patches', grupo: true, vida: true }, inicio))
  guarda(-1, s.handleMessage('c-bia', { type: 'view.patches', grupo: true }, inicio))
  if (r.tv === true) {
    guarda(-1, s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, inicio))
    s.setTableScene('praca')
  }
  // A ficha dada depois da entrada: o app difunde na hora, nas duas mesas.
  guarda(-1, s.broadcast(inicio))
  if (r.anaVoltaComoOutra === true) {
    guarda(-1, s.disconnect('c-ana'))
    const volta = s.handleMessage(CONEXAO_DA_VOLTA, { type: 'join', code: CODE, name: 'ana' }, inicio)
    const outra = volta.outbound[0]?.msg
    if (outra?.type !== 'welcome' || volta.returnCandidate === undefined) throw new Error('esperava a "Ana (2)" com a pergunta ao mestre')
    guarda(-1, volta)
    guarda(-1, s.handleMessage(CONEXAO_DA_VOLTA, { type: 'view.patches', grupo: true, vida: true }, inicio))
    s.assignToken(outra.playerId, FICHA_DA_VISITA.id)
    // A "Ana (2)" joga: a conexão já tem tela, com o número dela, quando o mestre diz "É ela".
    guarda(-1, s.broadcast(inicio))
    guarda(-1, s.confirmReturn(outra.playerId, ana, inicio))
    // O "É ela" muda o grupo que a Bia vê: o app difunde na hora, nas duas mesas, antes do primeiro tique. Sem isto a
    // mesa que difunde a cada tique entregaria a troca no tique 0, e a parada só no 3.
    guarda(-1, s.broadcast(inicio))
  }
  for (let t = 0; t < TIQUES; t += 1) {
    agora += TIQUE_MS
    if (r.difunde(t)) guarda(t, s.broadcast(mundo(t)))
  }
  return saida
}

/** A mesa sem os escondidos difunde só quando o que ela tem muda: a gente à vista (tiques pares) ou a Ana (tique 3). */
const SO_QUANDO_MUDA = (t: number): boolean => t % 2 === 0 || t === 3
const A_CADA_TIQUE = (): boolean => true

const genteDaAna = (saida: readonly Envio[]): VidaNoFio[] =>
  saida.flatMap((e) => (e.clientId === 'c-ana' && (e.msg.type === 'snapshot' || e.msg.type === 'patch') && e.msg.vida !== undefined ? [e.msg.vida] : []))

describe('hostSession: a gente de fundo chega à jogadora só pelo recorte (R0.2a)', () => {
  const semEles = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA })

  it.each([...Object.keys(ESCONDIDOS), 'tudo junto'])('figurante %s: as mensagens e os instantes são os da mesa sem ele', (caso) => {
    const escondidos = ESCONDIDOS[caso] ?? TODOS_OS_ESCONDIDOS
    const comEles = mesa({
      gente: (t) => ({ praca: [...escondidos(t).praca.slice(0, 1), ...aVista(t), ...escondidos(t).praca.slice(1)], outra: escondidos(t).outra }),
      difunde: A_CADA_TIQUE,
    })
    expect(comEles.length).toBe(semEles.length)
    // Uma por uma: a falha diz em que mensagem (e em que tique) o figurante escondido apareceu.
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
  })

  it('controle: a Ana recebe a gente à vista no patch, a ficha com vida chega sem o campo, e um figurante a mais à vista muda as mensagens', () => {
    const tipos = new Set(semEles.filter((e) => e.clientId === 'c-ana').map((e) => e.msg.type))
    expect([...tipos]).toEqual(expect.arrayContaining(['snapshot', 'patch']))
    const gente = genteDaAna(semEles)
    expect(gente.length).toBeGreaterThan(1)
    for (const v of gente) {
      expect(v.gente).toHaveLength(3)
      // Número sorteado de 0 a 4095, em ordem de número; posição em 1/16 de casa.
      expect(v.gente.map(([num]) => num)).toEqual([...v.gente.map(([num]) => num)].sort((a, b) => a - b))
    }
    expect(gente[0]?.gente.map(([, x, y]) => [x, y]).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))).toEqual([[96, 64], [128, 192], [192, 208]])
    // O número não muda enquanto o figurante segue à vista.
    expect(new Set(gente.flatMap((v) => v.gente.map(([num]) => num))).size).toBe(3)
    const json = JSON.stringify(semEles)
    expect(json).not.toContain('g-praca')
    const primeira = semEles.map((e) => (e.clientId === 'c-ana' ? e.msg : null)).find((msg) => msg?.type === 'snapshot')
    const npc = primeira?.type === 'snapshot' ? primeira.map.tokens.find((t) => t.id === 'npc-vida') : undefined
    expect(npc).toBeDefined()
    expect(npc !== undefined && 'vida' in npc).toBe(false)
    // Sensível: o figurante do cofre andando na praça (à vista) muda as mensagens.
    const comUmAMais = mesa({ gente: (t) => ({ praca: [...aVista(t), figurante(10, 'g-praca', 1000, 600)], outra: [] }), difunde: SO_QUANDO_MUDA })
    expect(JSON.stringify(comUmAMais)).not.toBe(json)
  })

  it('o número do figurante se renova quando ele sai da vista e volta', () => {
    // Um figurante só, que vai da praça (à vista) até o beco (fora do raio) e volta.
    const caminho = [800, 800, 1800, 1800, 800, 800]
    const saida = mesa({ gente: (t) => ({ praca: [figurante(5, t >= 2 && t <= 3 ? 'g-beco' : 'g-praca', caminho[t] ?? 800, 400)], outra: [] }), difunde: (t) => t < caminho.length })
    const gente = genteDaAna(saida)
    const [antes, sumiu, voltou] = [gente[0], gente[1], gente[2]]
    expect(antes?.gente).toHaveLength(1)
    expect(sumiu?.gente).toEqual([])
    expect(voltou?.gente).toHaveLength(1)
    const [n1] = antes?.gente[0] ?? []
    const [n2] = voltou?.gente[0] ?? []
    expect(n1).toBeTypeOf('number')
    expect(n2).toBeTypeOf('number')
    expect(n2).not.toBe(n1)
  })

  it('página antiga: não recebe gente, nem envio por causa dela; as mensagens são as da mesa sem figurante nenhum', () => {
    const daBia = (saida: readonly Envio[]): Envio[] => saida.filter((e) => e.clientId === 'c-bia')
    const semNinguem = mesa({ gente: () => ({ praca: [], outra: [] }), difunde: (t) => t === 3 })
    const comTodos = mesa({ gente: (t) => ({ praca: [...aVista(t), ...TODOS_OS_ESCONDIDOS(t).praca], outra: TODOS_OS_ESCONDIDOS(t).outra }), difunde: A_CADA_TIQUE })
    expect(daBia(comTodos)).toEqual(daBia(semNinguem))
    expect(JSON.stringify(daBia(comTodos))).not.toContain('"vida"')
    // Controle: a Ana, na mesma mesa, recebe a gente.
    expect(genteDaAna(comTodos).length).toBeGreaterThan(0)
  })

  it('TV da mesa: com a gente escondida andando, ela recebe as mesmas mensagens, nos mesmos instantes, da mesa sem ela', () => {
    const daTV = (saida: readonly Envio[]): Envio[] => saida.filter((e) => e.clientId === 'c-tv')
    const semElesComTV = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, tv: true })
    const comElesComTV = mesa({ gente: (t) => ({ praca: [...aVista(t), ...TODOS_OS_ESCONDIDOS(t).praca], outra: TODOS_OS_ESCONDIDOS(t).outra }), difunde: A_CADA_TIQUE, tv: true })
    // Controle: a TV recebe a mudança de verdade (a Ana anda no tique 3 e a visão do grupo muda com ela).
    expect(daTV(semElesComTV).map((e) => e.tique)).toContain(3)
    // Os instantes primeiro: a falha mostra cada tique em que a TV pulsou por causa da gente escondida.
    expect(daTV(comElesComTV).map((e) => e.tique), 'tiques das mensagens à TV').toEqual(daTV(semElesComTV).map((e) => e.tique))
    expect(comElesComTV).toEqual(semElesComTV)
  })
})

/**
 * CONE E ALERTA SEM VAZAR (R0.3, §3): guardas com vida no cofre (sala secreta), na tenda (zona oculta) e no beco (fora
 * da vista), girando o cone a cada tique e com a marca "!" em cima. A mesa com eles manda as mesmas mensagens, nos
 * mesmos instantes, da mesa em que eles não têm cone nem marca. A ficha com vida da praça (à vista) tem cone e "?"
 * nas duas.
 */
describe('hostSession: o cone e o alerta do guarda chegam à jogadora só pelo recorte (R0.3)', () => {
  const GUARDAS: Readonly<Record<string, Token>> = {
    'sala secreta': ficha('g-cofre', 1250, 400, { vida: { sala: 'r-cofre' } }),
    'zona oculta': ficha('g-tenda', 1000, 180, { vida: { sala: 'r-praca' } }),
    'fora da vista': ficha('g-beco', 1800, 400, { vida: { sala: 'r-beco' } }),
  }
  const todos = Object.values(GUARDAS)
  const MARCA_DA_PRACA = { tokenId: 'npc-vida', sinal: '?' as const, ate: Number.POSITIVE_INFINITY }
  /** A praça só com a ficha à vista: cone parado para o leste e "?". */
  const soAVista = (_t: number, mapa: MapData) => ({
    praca: { cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0]])), avisos: { marcas: [MARCA_DA_PRACA], ondas: [] } },
    outra: {},
  })
  const semEles = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, guardas: todos, avisos: soAVista })
  const vidaDaAna = (saida: readonly Envio[]): VidaNoFio[] => genteDaAna(saida)

  it.each([...Object.keys(GUARDAS), 'todos juntos'])('guarda %s: o cone girando e o "!" não mudam as mensagens nem os instantes', (caso) => {
    const escondidos = caso in GUARDAS ? [GUARDAS[caso]?.id ?? ''] : todos.map((g) => g.id)
    const comEles = mesa({
      gente: (t) => ({ praca: aVista(t), outra: [] }),
      difunde: A_CADA_TIQUE,
      guardas: todos,
      avisos: (t, mapa) => ({
        praca: {
          cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0], ...escondidos.map((id): [string, number] => [id, t * 0.4])])),
          avisos: { marcas: [MARCA_DA_PRACA, ...escondidos.map((tokenId) => ({ tokenId, sinal: '!' as const, ate: Number.POSITIVE_INFINITY }))], ondas: [] },
        },
        outra: {},
      }),
    })
    expect(comEles.length).toBe(semEles.length)
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
  })

  it('controle: a Ana recebe o cone cortado e o "?" da ficha à vista; o guarda do cofre na praça muda as mensagens', () => {
    const vidas = vidaDaAna(semEles)
    expect(vidas.length).toBeGreaterThan(0)
    for (const v of vidas) {
      expect(v.cones).toHaveLength(1)
      expect(v.marcas).toEqual([['npc-vida', 0]])
      // A ponta é a ficha (500, 300) em 1/16 de casa (grade de 50).
      expect(v.cones?.[0]?.slice(0, 2)).toEqual([160, 96])
    }
    expect(JSON.stringify(semEles)).not.toContain('g-cofre')
    // Sensível: o mesmo guarda, andando na praça (à vista), manda o cone e a marca.
    const naPraca = ficha('g-cofre', 700, 600, { vida: { sala: 'r-praca' } })
    const visivel = mesa({
      gente: (t) => ({ praca: aVista(t), outra: [] }),
      difunde: SO_QUANDO_MUDA,
      guardas: [naPraca],
      avisos: (_t, mapa) => ({
        praca: { cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0], ['g-cofre', Math.PI]])), avisos: { ...SEM_AVISOS, marcas: [MARCA_DA_PRACA, { tokenId: 'g-cofre', sinal: '!', ate: Number.POSITIVE_INFINITY }] } },
        outra: {},
      }),
    })
    const ultima = vidaDaAna(visivel).at(-1)
    expect(ultima?.cones).toHaveLength(2)
    expect(ultima?.marcas).toEqual([['g-cofre', 1], ['npc-vida', 0]])
  })
})

/**
 * O QUE A AUDITORIA DO R0.3 ACHOU (14/12/2026), cada caso vermelho antes do conserto:
 * - a zona oculta é chão para a jogadora (0.6.39): o cone e a onda dela são feitos na geometria que ELA conhece, e a mesa
 *   com a tenda (zona com paredes dentro) dá a ela o mesmo cone e a mesma onda da mesma praça sem a tenda;
 * - a onda de outro piso não chega; a onda que nasce em sala secreta fechada ou em zona oculta não chega;
 * - a onda vai sem o alcance e sem o custo absoluto: o custo conta a partir da primeira casa que ela vê;
 * - com o relógio da vida parado, a vida segue a vista dela (a que ficou atrás da parede não fica com a gente de antes);
 * - depois da queda, a conexão nova não herda a vida nem as ondas que a velha já tinha.
 */
describe('hostSession: a vida da jogadora depois da auditoria do R0.3', () => {
  const OLHO = { x: 800, y: 180 }
  /** As paredes da tenda, por dentro da zona: moram nela, e a jogadora não as conhece. */
  const paredesDaTenda = (): Wall[] =>
    [
      [920, 120, 1080, 120],
      [1080, 120, 1080, 230],
      [1080, 230, 920, 230],
      [920, 230, 920, 120],
    ].map(([x1 = 0, y1 = 0, x2 = 0, y2 = 0], i) => ({ id: `w-tenda-${i}`, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }))
  /** A praça com o guarda olhando para a tenda; `zona` põe a tenda (a zona e as paredes dela). */
  function pracaDaAuditoria(zona: boolean, ana: RegionPoint = { x: 700, y: 400 }, extra: Partial<MapData> = {}): MapData {
    return {
      ...createEmptyMap('m-praca', 'Praça', 40, 16, GRID),
      floor: [chao],
      regions: [sala('r-praca', PRACA), sala('r-cofre', COFRE, { secret: true })],
      walls: zona ? paredesDaTenda() : [],
      concealZones: zona ? [{ id: 'z-tenda', name: 'Tenda do mestre', revealed: false, points: retangulo(TENDA) }] : [],
      tokens: [ficha('npc-vida', OLHO.x, OLHO.y, { vida: { sala: 'r-praca' } }), ficha('f-ana', ana.x, ana.y)],
      ...extra,
    }
  }
  interface Passo {
    mapa: MapData
    gente?: readonly Figurante[]
    cones?: readonly ConeDaFicha[]
    avisos?: AvisosDaCena
    /** Quanto o relógio anda antes deste broadcast (padrão: um tique). */
    ms?: number
    /** A conexão da Ana cai antes deste passo, e ela volta por outra (com o `resume`). */
    queda?: boolean
  }
  /** A Ana sozinha, que lê a vida; cada passo é um broadcast. Devolve a vida de cada tela que ela recebe (`null` = sem o campo). */
  function vidasDaAna(passos: readonly Passo[]): Array<VidaNoFio | null> {
    let agora = 1_000_000
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: mulberry32(11) })
    const mundo = (p: Passo): HostWorld => ({
      open: { sceneId: 'praca', name: 'Praça', map: p.mapa, ...(p.gente === undefined ? {} : { gente: p.gente }), ...(p.cones === undefined ? {} : { cones: p.cones }), ...(p.avisos === undefined ? {} : { avisos: p.avisos }) },
      background: [],
    })
    const vidas: Array<VidaNoFio | null> = []
    let conexao = 'c-ana'
    const guarda = (res: HostResult): void => {
      for (const o of res.outbound) if (o.clientId === conexao && (o.msg.type === 'snapshot' || o.msg.type === 'patch')) vidas.push(o.msg.vida ?? null)
    }
    const [primeiro, ...resto] = passos
    if (primeiro === undefined) return vidas
    const entrada = s.handleMessage(conexao, { type: 'join', code: CODE, name: 'Ana' }, mundo(primeiro))
    const welcome = entrada.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'f-ana')
    guarda(s.handleMessage(conexao, { type: 'view.patches', grupo: true, vida: true }, mundo(primeiro)))
    guarda(s.broadcast(mundo(primeiro)))
    for (const p of resto) {
      agora += p.ms ?? TIQUE_MS
      if (p.queda === true) {
        s.disconnect(conexao)
        conexao = 'c-ana-2'
        guarda(s.handleMessage(conexao, { type: 'join', code: CODE, name: 'Ana', resume: welcome.resumeToken }, mundo(p)))
        guarda(s.handleMessage(conexao, { type: 'view.patches', grupo: true, vida: true }, mundo(p)))
      }
      guarda(s.broadcast(mundo(p)))
    }
    return vidas
  }
  const ondaEm = (mapa: MapData, origem: RegionPoint, piso = 0, id = 1): AvisosDaCena => ({ marcas: [], ondas: [{ id, onda: ondaDoBarulho(mapa, origem, ALCANCE_DO_TIRO, piso), piso, ate: Number.POSITIVE_INFINITY }] })
  /** O guarda olhando para a tenda e o tiro na praça. */
  const passoDaTenda = (zona: boolean): Passo => {
    const mapa = pracaDaAuditoria(zona)
    return { mapa, cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0]])), avisos: ondaEm(mapa, { x: 600, y: 300 }) }
  }
  const ondasDe = (vidas: ReadonlyArray<VidaNoFio | null>): number[][] => vidas.flatMap((v) => v?.ondas ?? [])

  it('zona oculta: o cone e a onda da Ana são os da mesma praça sem a tenda (a geometria dela, sem corte na borda da zona)', () => {
    const com = passoDaTenda(true)
    const sem = passoDaTenda(false)
    // O mestre vê a tenda: o cone dele para nas paredes dela.
    expect(com.cones).not.toEqual(sem.cones)
    const vidasCom = vidasDaAna([com, com])
    const vidasSem = vidasDaAna([sem, sem])
    // Controle: a Ana recebe o cone e a onda.
    expect(vidasSem.some((v) => (v?.cones?.length ?? 0) > 0)).toBe(true)
    expect(ondasDe(vidasSem)).toHaveLength(1)
    // O cone ponto a ponto e a onda casa a casa.
    expect(vidasCom).toEqual(vidasSem)
  })

  it('onda de outro piso não chega à jogadora do térreo', () => {
    const mapa = pracaDaAuditoria(false)
    expect(ondasDe(vidasDaAna([{ mapa, avisos: ondaEm(mapa, { x: 600, y: 300 }, 1) }]))).toEqual([])
    // Controle: a mesma onda no piso dela chega.
    expect(ondasDe(vidasDaAna([{ mapa, avisos: ondaEm(mapa, { x: 600, y: 300 }, 0) }]))).toHaveLength(1)
  })

  it.each([
    ['sala secreta fechada', false, { x: 1250, y: 400 }],
    ['zona oculta', true, { x: 1000, y: 180 }],
  ] as const)('onda que nasce em %s não chega à jogadora', (_caso, zona, origem) => {
    const mapa = pracaDaAuditoria(zona)
    expect(ondasDe(vidasDaAna([{ mapa, avisos: ondaEm(mapa, origem) }]))).toEqual([])
  })

  it('a onda vai sem o alcance e sem o custo absoluto: conta a partir da primeira casa que ela vê', () => {
    // O tiro longe, à esquerda da praça: a casa mais perto que ela vê já está a vários passos da origem.
    const mapa = pracaDaAuditoria(false, { x: 1000, y: 600 })
    const [onda] = ondasDe(vidasDaAna([{ mapa, avisos: ondaEm(mapa, { x: 100, y: 100 }) }]))
    expect(onda).toBeDefined()
    const custos = (onda ?? []).slice(4).filter((c) => c >= 0)
    expect(Math.min(...custos)).toBe(0)
    expect(onda?.[3]).toBe(Math.max(...custos) + 1)
    expect(onda?.[3]).not.toBe(ALCANCE_DO_TIRO)
  })

  it('relógio da vida parado: a Ana passa para trás da parede e deixa de ver a gente do outro lado', () => {
    const parede: Wall = { id: 'w-meio', x1: 1000, y1: 0, x2: 1000, y2: 800, blocksLight: true, blocksMove: true, door: null }
    const comAna = (x: number): MapData => pracaDaAuditoria(false, { x, y: 400 }, { walls: [parede], regions: [sala('r-oeste', { minX: 50, minY: 50, maxX: 950, maxY: 750 }), sala('r-leste', { minX: 1050, minY: 50, maxX: 1950, maxY: 750 })], tokens: [ficha('f-ana', x, 400)], gente: [{ id: 'g-oeste', sala: 'r-oeste', quantidade: 2 }] })
    // A MESMA lista nos três broadcasts: o relógio da vida não andou.
    const gente = [figurante(1, 'g-oeste', 300, 300), figurante(2, 'g-oeste', 400, 400)]
    const vidas = vidasDaAna([
      { mapa: comAna(500), gente },
      { mapa: comAna(500), gente },
      { mapa: comAna(1700), gente, ms: 1000 },
    ])
    expect(vidas.find((v) => (v?.gente.length ?? 0) > 0)?.gente).toHaveLength(2)
    expect(vidas.at(-1)?.gente ?? []).toEqual([])
  })

  it('relógio da vida parado: a época da cena muda, e a gente que a Ana vê troca de roupa na hora, com a mesma cara', () => {
    const mapa = pracaDaAuditoria(false, { x: 700, y: 400 }, { gente: [{ id: 'g-praca', sala: 'r-praca', quantidade: 1 }] })
    const gente = [figurante(1, 'g-praca', 500, 300)]
    // A MESMA lista e a mesma vista: só a época é outra.
    const vidas = vidasDaAna([{ mapa, gente }, { mapa: { ...mapa, epoca: 'moderno' }, gente }])
    const roupas = vidas.flatMap((v) => (v?.gente ?? []).map((f) => lerAparencia(f[4])))
    const [antes, depois] = [roupas.at(0), roupas.at(-1)]
    expect([antes?.moderno, depois?.moderno]).toEqual([undefined, true])
    expect(depois?.cara).toBe(antes?.cara)
  })

  it('queda: a conexão nova não herda a vida nem as ondas que a velha já recebeu', () => {
    const mapa = pracaDaAuditoria(false)
    const avisos = ondaEm(mapa, { x: 600, y: 300 })
    const vidas = vidasDaAna([{ mapa, avisos }, { mapa, avisos, queda: true }])
    // A onda ainda no ar chega às duas páginas: a nova não tem a da velha.
    expect(ondasDe(vidas)).toHaveLength(2)
  })
})

/**
 * O NÚMERO DE VERSÃO É DE CADA CONEXÃO (R0.2b, §4 item 2): uma ficha com vida andando na sala secreta e outra na
 * outra cena, a cada tique, contra a mesma mesa com as duas paradas. As mensagens saem iguais campo a campo, `rev`
 * e `base` incluídos, nos mesmos instantes: o tique escondido não sobe o número de ninguém. Vale também com a TV na
 * mesa e com a "Ana (2)" que vira Ana na mesma conexão; nos dois, a tela nova (a Ana anda no tique 3) chega com o
 * número seguinte ao da última tela daquela conexão.
 */
describe('hostSession: o número de versão é de cada conexão (R0.2b)', () => {
  const ANDANDO = (t: number): { praca: Token[]; outra: Token[] } => ({
    praca: [ficha('vida-cofre', 1200 + 10 * t, 400, { vida: { sala: 'r-cofre' } })],
    outra: [ficha('vida-outra', 500 + 10 * t, 400, { vida: { sala: 'r-salao' } })],
  })
  const PARADAS = (): { praca: Token[]; outra: Token[] } => ANDANDO(0)
  /** A gente à vista parada: a primeira coisa que a Ana vê mudar é ela mesma andando, no tique 3. */
  const genteParada = (): { praca: Figurante[]; outra: Figurante[] } => ({ praca: aVista(0), outra: [] })
  const SO_A_ANA_ANDA = (t: number): boolean => t === 3
  /** Cada caso: o nome, o que muda na mesa e a conexão em que a Ana está no fim. */
  const CASOS: ReadonlyArray<readonly [string, Partial<Roteiro>, string]> = [
    ['as jogadoras', {}, 'c-ana'],
    ['a TV na mesa', { tv: true }, 'c-ana'],
    ['a "Ana (2)" que vira Ana na mesma conexão', { anaVoltaComoOutra: true }, CONEXAO_DA_VOLTA],
  ]

  interface Tela {
    tique: number
    tipo: 'snapshot' | 'delta' | 'patch'
    rev: number
    base?: number
  }
  /** As telas que saíram para `clientId`, em ordem: só elas levam `rev`. */
  const telasDe = (saida: readonly Envio[], clientId: string): Tela[] =>
    saida.flatMap((e): Tela[] => {
      if (e.clientId !== clientId) return []
      if (e.msg.type === 'patch') return [{ tique: e.tique, tipo: 'patch', rev: e.msg.rev, base: e.msg.base }]
      if (e.msg.type === 'snapshot' || e.msg.type === 'delta') return [{ tique: e.tique, tipo: e.msg.type, rev: e.msg.rev }]
      return []
    })

  it.each(CASOS)('com %s: as mensagens, `rev` e `base` incluídos, e os instantes são os da mesa com as fichas paradas', (_caso, extra) => {
    const paradas = mesa({ gente: genteParada, difunde: SO_A_ANA_ANDA, fichasComVida: PARADAS, ...extra })
    const andando = mesa({ gente: genteParada, difunde: A_CADA_TIQUE, fichasComVida: ANDANDO, ...extra })
    // Os instantes primeiro: a falha mostra quem recebeu algo a mais, e em que tique.
    expect(andando.map((e) => [e.tique, e.clientId, e.msg.type]), 'quem recebeu o quê, em que tique').toEqual(paradas.map((e) => [e.tique, e.clientId, e.msg.type]))
    andando.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(paradas[i]))
  })

  it.each(CASOS)('com %s: 3 envios sem mudança para a Ana e 1 com; o patch dela chega com rev = base + 1', (_caso, extra, conexaoDaAna) => {
    const andando = mesa({ gente: genteParada, difunde: A_CADA_TIQUE, fichasComVida: ANDANDO, ...extra })
    const daAna = telasDe(andando, conexaoDaAna)
    // Nos tiques 0, 1 e 2 a mesa difunde e nada sai para ela; no 3 ela anda, e mais nada muda depois.
    expect(daAna.filter((tela) => tela.tique >= 0).map((tela) => tela.tique)).toEqual([3])
    const [antes, nova] = daAna.slice(-2)
    expect(nova?.tipo).toBe('patch')
    expect(nova?.base).toBe(antes?.rev)
    expect(nova?.rev).toBe((antes?.rev ?? Number.NaN) + 1)
    // Cada conexão conta só o que saiu para ela: começa do zero (a primeira tela é a 1) e sobe de 1 em 1, e o patch
    // parte da tela de antes. Vale para a Bia, para a TV e para a conexão em que a Ana caiu.
    for (const clientId of new Set(andando.map((e) => e.clientId))) {
      const telas = telasDe(andando, clientId)
      telas.forEach((tela, i) => {
        expect(tela.rev, `${clientId}, tela ${i}`).toBe((telas[i - 1]?.rev ?? 0) + 1)
        if (tela.tipo === 'patch') expect(tela.base, `${clientId}, base da tela ${i}`).toBe(telas[i - 1]?.rev)
      })
    }
    // A TV também recebe a tela nova no tique 3 (a visão do grupo anda com a Ana).
    if (extra.tv === true) expect(telasDe(andando, 'c-tv').map((tela) => tela.tique)).toContain(3)
  })
})

describe('hostSession: o jeito e o dia da ficha não chegam à jogadora (R2.1)', () => {
  /** Um dia com as cinco formas de "onde" que passam pelo fio do mestre: ronda, móvel e ponto. */
  const diaEm = (x: number, y: number): DiaDaFicha => ({
    dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x, y }, { x: x + 100, y }] } },
    tarde: { faz: 'trabalha', onde: { t: 'movel', id: 'p-banca', x, y } },
    noite: { faz: 'dorme', onde: { t: 'ponto', x, y } },
  })
  const comVida = (token: Token, jeito: JeitoDaFicha): Token => ({ ...token, vida: { jeito, dia: diaEm(token.x, token.y) } })
  /** Uma ficha de cada jeito na sala secreta (o cofre, ao lado da praça e sem parede no meio). */
  const NO_COFRE = JEITOS_DA_FICHA.map((jeito, i) => [ficha(`cofre-${jeito}`, 1180 + 30 * i, 340 + 25 * i), jeito] as const)
  /** E uma à vista da Ana, na praça. */
  const A_VISTA = ficha('vista-guarda', 650, 300)
  const semVida = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, guardas: [...NO_COFRE.map(([t]) => t), A_VISTA] })

  it('uma ficha de cada jeito na sala secreta e uma à vista: as mesmas mensagens, nos mesmos instantes, da mesa sem vida', () => {
    const comElas = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, guardas: [...NO_COFRE.map(([t, jeito]) => comVida(t, jeito)), comVida(A_VISTA, 'guarda')] })
    expect(comElas.map((e) => [e.tique, e.clientId, e.msg.type]), 'quem recebeu o quê, em que tique').toEqual(semVida.map((e) => [e.tique, e.clientId, e.msg.type]))
    comElas.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semVida[i]))
  })

  it('controle: a ficha à vista chega à Ana sem o campo, as do cofre não chegam, e o que a Ana vê da ficha muda as mensagens', () => {
    const json = JSON.stringify(semVida)
    expect(json).toContain('vista-guarda')
    for (const [t] of NO_COFRE) expect(json).not.toContain(t.id)
    // Sensível: a ficha à vista com outra cor (o que o protótipo fazia ao dar o jeito) muda o que a Ana recebe.
    const comCor = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, guardas: [...NO_COFRE.map(([t]) => t), { ...A_VISTA, color: '#b5493f' }] })
    expect(JSON.stringify(comCor)).not.toBe(json)
  })
})

/**
 * Cidade viva, contrato da V4: a pessoa do censo (`Token.censo`: semente, zona e número) é do mestre. A ficha à vista da
 * Ana com o censo manda as mesmas mensagens, nos mesmos instantes, da mesma ficha sem ele (`tokenForPlayer` é lista branca).
 */
describe('hostSession: a pessoa do censo da ficha não chega à jogadora (Cidade viva, V4)', () => {
  it('a ficha à vista com o censo: as mesmas mensagens da mesa sem ele; a mesma ficha com outra cor muda as mensagens', () => {
    const A_VISTA = ficha('vista-figura', 650, 300)
    const praca = (t: number) => ({ praca: aVista(t), outra: [] })
    const semCenso = mesa({ gente: praca, difunde: SO_QUANDO_MUDA, guardas: [A_VISTA] })
    const comCenso = mesa({ gente: praca, difunde: SO_QUANDO_MUDA, guardas: [{ ...A_VISTA, censo: { semente: 'tasmaturi', zona: 'z_cais', n: 12 } }] })
    expect(JSON.stringify(semCenso), 'a ficha está na vista da Ana').toContain('vista-figura')
    expect(comCenso.map((e) => [e.tique, e.clientId, e.msg.type]), 'quem recebeu o quê, em que tique').toEqual(semCenso.map((e) => [e.tique, e.clientId, e.msg.type]))
    comCenso.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semCenso[i]))
    // Sensível: um campo que vai (a cor) na mesma ficha muda o que a Ana recebe.
    const comCor = mesa({ gente: praca, difunde: SO_QUANDO_MUDA, guardas: [{ ...A_VISTA, color: '#b5493f' }] })
    expect(JSON.stringify(comCor)).not.toBe(JSON.stringify(semCenso))
  })
})

/**
 * R1 (a gente que o mestre monta): a área com tudo ligado (o que faz, a hora, o susto, a roupa e o balanço) numa sala
 * secreta, e a figura do cofre que vira ficha ("Falo com aquele ali") fora da vista dela. A jogadora recebe as mesmas
 * mensagens, nos mesmos instantes (`rev` e `base` incluídos), da mesa sem nada disso.
 */
describe('hostSession: a área da gente e o figurante virado ficha não vazam (R1)', () => {
  const AREAS_DO_R1: NonNullable<MapData['gente']> = [
    { id: 'g-praca', sala: 'r-praca', quantidade: 3 },
    { id: 'g-tenda', sala: 'r-praca', quantidade: 2 },
    {
      id: 'g-cofre',
      sala: 'r-cofre',
      quantidade: 40,
      fazer: 'fila',
      porHora: { ligada: true, dia: 100, tarde: 60, noite: 10 },
      susto: { ligado: true, volta: 60 },
      roupaDoLugar: { ligada: true, lugar: 'militar' },
      balanco: { ligado: true, forca: 1.4 },
    },
    { id: 'g-beco', sala: 'r-beco', quantidade: 2 },
  ]
  /** No tique 4 a figura do cofre vira a Moça do cesto, Morador, no mesmo lugar. */
  const VIROU = 4
  const moca = (x: number, y: number): Token => ficha('t-moca', x, y, { name: 'Moça do cesto', color: '#3f5a7a', npc: true, vida: { sala: 'r-cofre', jeito: 'morador' } })
  const roteiro = (onde: { x: number; y: number }) => ({
    gente: (t: number) => ({ praca: [...aVista(t), ...(t < VIROU ? [figurante(50, 'g-cofre', onde.x, onde.y)] : [])], outra: [] }),
    fichasComVida: (t: number) => ({ praca: t >= VIROU ? [moca(onde.x, onde.y)] : [], outra: [] }),
  })
  const semEles = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA })

  it('área com tudo ligado na sala secreta e a figura que vira ficha fora da vista: as mesmas mensagens, nos mesmos instantes', () => {
    const comEles = mesa({ ...roteiro({ x: 1250, y: 420 }), difunde: A_CADA_TIQUE, genteDoMapa: AREAS_DO_R1 })
    expect(comEles.map((e) => [e.tique, e.clientId, e.msg.type]), 'quem recebeu o quê, em que tique').toEqual(semEles.map((e) => [e.tique, e.clientId, e.msg.type]))
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
    const json = JSON.stringify(comEles)
    for (const segredo of ['g-cofre', 'fila', 'militar', 't-moca', 'Moça do cesto']) expect(json, segredo).not.toContain(segredo)
  })

  it('controle: a mesma figura virada ficha à vista da Ana muda as mensagens', () => {
    const aVistaDela = mesa({ ...roteiro({ x: 650, y: 450 }), difunde: A_CADA_TIQUE, genteDoMapa: AREAS_DO_R1 })
    expect(JSON.stringify(aVistaDela)).toContain('Moça do cesto')
  })
})

/**
 * R3 (o barulho e os olhos): o que o barulho, o arisco e a suspeita mudam no mestre nunca chega a quem não podia saber.
 * Cada caso põe na praça o que o `vidaStore` poria (a onda e as marcas com causa) e compara, mensagem a mensagem e nos
 * mesmos instantes (`rev` e `base` incluídos), com a mesa sem eles. O guarda arisco está À VISTA dela: só a causa
 * (`lib/nevoa/vidaParaJogador.ts`, "?" só com causa que ela vê) segura a marca.
 */
describe('hostSession: barulho, arisco e suspeita não vazam (R3)', () => {
  const ARISCO = ficha('g-arisco', 700, 600, { vida: { sala: 'r-praca', jeito: 'guarda' } })
  const NO_COFRE = ficha('g-cofre', 1250, 400, { vida: { sala: 'r-cofre', jeito: 'guarda' } })
  const guardas = [ARISCO, NO_COFRE]
  const MARCA_DA_PRACA = { tokenId: 'npc-vida', sinal: '?' as const, ate: Number.POSITIVE_INFINITY }
  const base = (mapa: MapData, extra: Partial<AvisosDaCena> = {}) => ({
    praca: { cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0]])), avisos: { marcas: [MARCA_DA_PRACA, ...(extra.marcas ?? [])], ondas: extra.ondas ?? [] } },
    outra: {},
  })
  const semEles = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas, avisos: (_t, mapa) => base(mapa) })
  const CASOS: Readonly<Record<string, (t: number, mapa: MapData) => Partial<AvisosDaCena>>> = {
    'barulho na sala secreta (a onda presa no cofre e o "?" do guarda de lá)': (t, mapa) => {
      const cofre = mapa.regions.find((r) => r.id === 'r-cofre')
      return {
        marcas: [{ tokenId: 'g-cofre', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'barulho', ouviram: [] } }],
        ondas: t < 2 ? [] : [{ id: 300 + t, onda: ondaDoBarulho(mapa, { x: 1250, y: 400 }, 18), piso: 0, ate: Number.POSITIVE_INFINITY, ...(cofre === undefined ? {} : { presaEm: cofre }) }],
      }
    },
    'guarda arisco de um barulho que ela não ouviu': () => ({ marcas: [{ tokenId: 'g-arisco', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'barulho', ouviram: ['p-outra'] } }] }),
    'suspeita subindo fora da vista (o guarda à vista estranhou uma ficha que ela não vê)': () => ({ marcas: [{ tokenId: 'g-arisco', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'ficha', tokenId: 'f-escondida' } }] }),
    'o "?" que o mestre pôs': () => ({ marcas: [{ tokenId: 'g-arisco', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'mestre' } }] }),
  }

  it.each(Object.keys(CASOS))('%s: as mesmas mensagens nos mesmos instantes', (caso) => {
    const fazer = CASOS[caso]
    if (fazer === undefined) throw new Error(caso)
    const comEles = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas, avisos: (t, mapa) => base(mapa, fazer(t, mapa)) })
    expect(comEles.length).toBe(semEles.length)
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
  })

  it('controle: a marca sem causa sobre o mesmo guarda à vista chega a ela', () => {
    const comMarca = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas, avisos: (_t, mapa) => base(mapa, { marcas: [{ tokenId: 'g-arisco', sinal: '?', ate: Number.POSITIVE_INFINITY }] }) })
    expect(genteDaAna(comMarca).at(-1)?.marcas).toEqual([['g-arisco', 0], ['npc-vida', 0]])
  })
})

/**
 * R2.4 (o acervo dos jeitos, o lápis e "Meus jeitos"): a ficha com um jeito guardado, a ronda desenhada à mão, a cor do
 * mestre, a atenção e o cone ligado chega à jogadora igual à ficha sem vida. Nem o nome do jeito guardado, nem a cor.
 */
describe('hostSession: o jeito guardado, a ronda do lápis e a cor não chegam à jogadora (R2.4)', () => {
  const COR_DO_MESTRE = '#3a7d44'
  const vidaDoTome = (x: number, y: number): NonNullable<Token['vida']> => ({
    jeito: 'guarda',
    meuJeito: 'jeito_guarda_do_tome',
    cor: COR_DO_MESTRE,
    atencao: 'esperto',
    cone: true,
    dia: {
      dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x, y }, { x: x + 150, y }, { x: x + 150, y: y + 100 }], desenhada: true } },
      tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x, y }, { x: x + 150, y }, { x: x + 150, y: y + 100 }], desenhada: true } },
      noite: { faz: 'fica', onde: { t: 'ponto', x, y } },
    },
  })
  const A_VISTA = ficha('vista-tome', 650, 300)
  const NO_COFRE = ficha('cofre-tome', 1250, 400)
  const semVida = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA, guardas: [A_VISTA, NO_COFRE] })

  it('à vista e na sala secreta: as mesmas mensagens, nos mesmos instantes, da mesa sem vida; nem a cor nem o jeito guardado saem', () => {
    const comElas = mesa({
      gente: (t) => ({ praca: aVista(t), outra: [] }),
      difunde: SO_QUANDO_MUDA,
      guardas: [{ ...A_VISTA, vida: vidaDoTome(A_VISTA.x, A_VISTA.y) }, { ...NO_COFRE, vida: vidaDoTome(NO_COFRE.x, NO_COFRE.y) }],
    })
    expect(comElas.map((e) => [e.tique, e.clientId, e.msg.type]), 'quem recebeu o quê, em que tique').toEqual(semVida.map((e) => [e.tique, e.clientId, e.msg.type]))
    comElas.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semVida[i]))
    const json = JSON.stringify(comElas)
    expect(json).toContain('vista-tome')
    for (const segredo of [COR_DO_MESTRE, 'jeito_guarda_do_tome', 'desenhada', 'esperto']) expect(json, segredo).not.toContain(segredo)
  })
})

/**
 * R4 (o guarda que investiga): o guarda correndo atrás de uma ficha fora da vista da Ana, o "!" do flagra cuja causa
 * ela não vê, o "Ao flagrar" na ficha e o alcance na sala secreta (a ficha presa, congelada) chegam a ela iguais à mesa
 * sem nada disso: as mesmas mensagens, nos mesmos instantes, `rev` e `base` incluídos. O guarda que flagrou está À
 * VISTA dela: só a causa (`lib/nevoa/vidaParaJogador.ts`) segura o "!".
 */
describe('hostSession: a caçada e o alcance do guarda não vazam (R4)', () => {
  const MARCA_DA_PRACA = { tokenId: 'npc-vida', sinal: '?' as const, ate: Number.POSITIVE_INFINITY }
  const avisosDaPraca = (mapa: MapData, marcas: AvisosDaCena['marcas'] = []) => ({
    praca: { cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0]])), avisos: { marcas: [MARCA_DA_PRACA, ...marcas], ondas: [] } },
    outra: {},
  })
  const vigia = (aoFlagrar?: 'pergunta') => ficha('g-vigia', 700, 600, { vida: { sala: 'r-praca', jeito: 'guarda', ...(aoFlagrar === undefined ? {} : { aoFlagrar }) } })
  /** No cofre: o Tomé parado e a Cris parada (a mesa sem caçada). */
  const parados = () => ({ praca: [ficha('g-tome', 1180, 340, { vida: { sala: 'r-cofre', jeito: 'guarda' } }), ficha('f-cris', 1300, 460)], outra: [] })
  /** No cofre: o Tomé corre atrás da Cris, alcança no tique 4 e o mestre a prende no 6 (congelada). */
  const cacada = (t: number) => ({
    praca: [
      ficha('g-tome', 1180 + Math.min(t, 4) * 20, 340 + Math.min(t, 4) * 20, { vida: { sala: 'r-cofre', jeito: 'guarda', aoFlagrar: 'corre' } }),
      ficha('f-cris', 1300 - Math.min(t, 4) * 5, 460, t >= 6 ? { congelado: true } : {}),
    ],
    outra: [],
  })
  const FLAGRAS: AvisosDaCena['marcas'] = [
    { tokenId: 'g-vigia', sinal: '!', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'ficha', tokenId: 'f-cris' } },
    { tokenId: 'g-tome', sinal: '!', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'ficha', tokenId: 'f-cris' } },
  ]

  /** 28/12/2026: na caçada o vigia também fala em balão, por causa da Cris, que a Ana não vê. */
  const vigiaQueFala = (): Token => {
    const base = vigia('pergunta')
    return { ...base, fala: 'FALA_DO_VIGIA', falaPor: { tipo: 'ficha', tokenId: 'f-cris' }, vida: { ...base.vida, falas: { ligada: true, estranha: 'FRASE_DO_VIGIA' } } }
  }

  it('caçada fora da vista e alcance na sala secreta: as mesmas mensagens, nos mesmos instantes, da mesa calma', () => {
    const calma = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas: [vigia()], fichasComVida: parados, avisos: (_t, mapa) => avisosDaPraca(mapa) })
    const comCacada = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas: [vigiaQueFala()], fichasComVida: cacada, avisos: (t, mapa) => avisosDaPraca(mapa, t >= 1 ? FLAGRAS : []) })
    expect(comCacada.length).toBe(calma.length)
    comCacada.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(calma[i]))
    for (const segredo of ['pergunta', 'FALA_DO_VIGIA', 'FRASE_DO_VIGIA', 'falaPor']) expect(JSON.stringify(comCacada)).not.toContain(segredo)
  })

  it('controle: o "!" do vigia sem causa chega a ela (R4)', () => {
    const semCausa = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: A_CADA_TIQUE, guardas: [vigia()], fichasComVida: parados, avisos: (_t, mapa) => avisosDaPraca(mapa, [{ tokenId: 'g-vigia', sinal: '!', ate: Number.POSITIVE_INFINITY }]) })
    expect(genteDaAna(semCausa).at(-1)?.marcas).toEqual([['g-vigia', 1], ['npc-vida', 0]])
  })
})

/**
 * R4.3 e R4.4 (o alarme, o nível da cena e a luta): o sino à vista dela marcado como alarme, o alarme do cofre tocando
 * (a onda presa na sala secreta e os guardas de lá chamados), a cena em Caçada (os guardas do cofre indo ver uma ficha
 * que ela não vê e a moradora de lá se recolhendo) e uma luta no cofre (a gente de lá fugindo, o NPC parado) chegam a
 * ela iguais à mesa calma: as mesmas mensagens, nos mesmos instantes, `rev` e `base` incluídos. O nível e a corda nunca
 * entram no mundo da sala; aqui entra o que eles mudam.
 */
describe('hostSession: o alarme, o nível da cena e a luta não vazam (R4.3 e R4.4)', () => {
  const MARCA_DA_PRACA = { tokenId: 'npc-vida', sinal: '?' as const, ate: Number.POSITIVE_INFINITY }
  const SINO = { id: 'p-sino', src: '', x: 640, y: 380, width: 40, height: 40, linkedMapPath: null }
  const SINO_DO_COFRE = { id: 'p-sino-cofre', src: '', x: 1250, y: 430, width: 40, height: 40, linkedMapPath: null }
  const semAlarme = (): MapData['props'] => [SINO, SINO_DO_COFRE]
  const comAlarme = (): MapData['props'] => [
    { ...SINO, alarme: { alcance: 40 } },
    { ...SINO_DO_COFRE, alarme: { alcance: 60 } },
  ]
  const avisosDaPraca = (mapa: MapData, extra: Partial<AvisosDaCena> = {}) => ({
    praca: { cones: conesDasFichasComVida(mapa, new Map([['npc-vida', 0]])), avisos: { marcas: [MARCA_DA_PRACA, ...(extra.marcas ?? [])], ondas: extra.ondas ?? [] } },
    outra: {},
  })
  const guardaDoCofre = (x: number, y: number) => ficha('g-tome', x, y, { vida: { sala: 'r-cofre', jeito: 'guarda', aoFlagrar: 'alarme' } })
  const moradora = (x: number, y: number) => ficha('t-moca', x, y, { vida: { sala: 'r-cofre', jeito: 'morador' } })
  /** A mesa calma: o guarda e a moradora parados no cofre, a gente de lá parada. */
  const parados = () => ({ praca: [guardaDoCofre(1180, 340), moradora(1320, 360)], outra: [] })
  const genteParada = (t: number) => ({ praca: [...aVista(t), figurante(10, 'g-cofre', 1200, 350), figurante(11, 'g-cofre', 1300, 450)], outra: [] })
  const calma = () => mesa({ gente: genteParada, difunde: A_CADA_TIQUE, fichasComVida: parados, props: semAlarme, avisos: (_t, mapa) => avisosDaPraca(mapa) })
  const CASOS: Readonly<Record<string, () => Envio[]>> = {
    'o sino à vista dela marcado como alarme': () => mesa({ gente: genteParada, difunde: A_CADA_TIQUE, fichasComVida: parados, props: comAlarme, avisos: (_t, mapa) => avisosDaPraca(mapa) }),
    'o alarme do cofre tocando (a onda presa e o guarda de lá chamado)': () =>
      mesa({
        gente: genteParada,
        difunde: A_CADA_TIQUE,
        fichasComVida: (t) => ({ praca: [guardaDoCofre(1180 + Math.min(t, 4) * 15, 340), moradora(1320, 360)], outra: [] }),
        props: comAlarme,
        avisos: (t, mapa) => {
          const cofre = mapa.regions.find((r) => r.id === 'r-cofre')
          return avisosDaPraca(mapa, {
            marcas: t >= 2 ? [{ tokenId: 'g-tome', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'mestre' } }] : [],
            ondas: t < 2 ? [] : [{ id: 400 + t, onda: ondaDoBarulho(mapa, { x: 1250, y: 430 }, 60), piso: 0, ate: Number.POSITIVE_INFINITY, ...(cofre === undefined ? {} : { presaEm: cofre }) }],
          })
        },
      }),
    'a cena em Caçada (o guarda do cofre vai ver uma ficha que ela não vê; a moradora se recolhe)': () =>
      mesa({
        gente: genteParada,
        difunde: A_CADA_TIQUE,
        fichasComVida: (t) => ({ praca: [guardaDoCofre(1180 + t * 10, 340 + t * 5), moradora(1320 - t * 8, 360 + t * 4)], outra: [] }),
        props: comAlarme,
        avisos: (_t, mapa) => avisosDaPraca(mapa, { marcas: [{ tokenId: 'g-tome', sinal: '?', ate: Number.POSITIVE_INFINITY, causa: { tipo: 'ficha', tokenId: 'f-escondida' } }] }),
      }),
    'uma luta no cofre (a gente de lá foge, o guarda fica parado)': () =>
      mesa({
        gente: (t) => ({ praca: [...aVista(t), figurante(10, 'g-cofre', 1200 + 15 * t, 350), figurante(11, 'g-cofre', 1300 - 10 * t, 450 + 5 * t)], outra: [] }),
        difunde: A_CADA_TIQUE,
        fichasComVida: parados,
        props: comAlarme,
        avisos: (_t, mapa) => avisosDaPraca(mapa),
      }),
  }

  it.each(Object.keys(CASOS))('%s: as mesmas mensagens nos mesmos instantes da mesa calma', (caso) => {
    const fazer = CASOS[caso]
    if (fazer === undefined) throw new Error(caso)
    const semNada = calma()
    const comEles = fazer()
    expect(comEles.length).toBe(semNada.length)
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semNada[i]))
    const json = JSON.stringify(comEles)
    for (const segredo of ['alarme', 'alcance', 'cacada', 'p-sino-cofre']) expect(json, segredo).not.toContain(segredo)
  })
})

/**
 * QUEM ESTÁ SENTADO SEM VAZAR (Cidade viva, C4): os figurantes escondidos (no cofre, na tenda, no beco e na outra cena)
 * estão todos sentados. A mesa com eles manda as mesmas mensagens, nos mesmos instantes, da mesa sem eles. Na praça, um
 * dos três à vista está sentado: a Ana recebe o número dele em `vida.sentados`, e é um dos números da gente dela. Nada
 * do assento (a chave, a chegada, o tempo) vai.
 */
describe('hostSession: quem está sentado chega à jogadora só pelo recorte (Cidade viva, C4)', () => {
  const sentar = (f: Figurante): Figurante => ({ ...f, sentadoEm: { chave: `cadeira-${f.id}#0`, ponto: { x: f.x, y: f.y }, chegada: { x: f.x, y: f.y + 25 }, olha: 1, ficaMs: 60_000, fase: 'sentado', desde: 0 } })
  const comUmSentado = (t: number): Figurante[] => aVista(t).map((f) => (f.id === 1 ? sentar(f) : f))
  const semEles = mesa({ gente: (t) => ({ praca: comUmSentado(t), outra: [] }), difunde: SO_QUANDO_MUDA })

  it.each([...Object.keys(ESCONDIDOS), 'tudo junto'])('figurante sentado %s: as mensagens e os instantes são os da mesa sem ele', (caso) => {
    const escondidos = ESCONDIDOS[caso] ?? TODOS_OS_ESCONDIDOS
    const comEles = mesa({ gente: (t) => ({ praca: [...escondidos(t).praca.map(sentar), ...comUmSentado(t)], outra: escondidos(t).outra.map(sentar) }), difunde: A_CADA_TIQUE })
    expect(comEles.length).toBe(semEles.length)
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
  })

  it('controle: o sentado à vista chega como um dos números da gente dela, e nada do assento vai', () => {
    const vidas = genteDaAna(semEles)
    expect(vidas.length).toBeGreaterThan(1)
    for (const v of vidas) {
      expect(v.sentados).toHaveLength(1)
      const numeros = v.gente.map(([n]) => n)
      for (const n of v.sentados ?? []) expect(numeros).toContain(n)
    }
    const json = JSON.stringify(semEles)
    for (const segredo of ['cadeira-', 'chegada', 'ficaMs', 'sentadoEm']) expect(json).not.toContain(segredo)
    // Sensível: sem ninguém sentado, o campo não sai.
    const ninguem = mesa({ gente: (t) => ({ praca: aVista(t), outra: [] }), difunde: SO_QUANDO_MUDA })
    expect(JSON.stringify(ninguem)).not.toContain('sentados')
  })
})

/**
 * O MORADOR NA CAMA SEM VAZAR (26/12/2026): ele não tem área (vai de casa em casa), então o recorte olha a Sala onde o ponto
 * cai, o teto, a visão e o piso. Os mesmos escondidos de sempre, agora moradores dormindo: a mesa manda as mesmas mensagens.
 */
describe('hostSession: o morador que dorme chega à jogadora só pelo recorte (quem mora onde)', () => {
  const dormir = (f: Figurante): Figurante => ({ ...f, area: 'casa:casa-9', morador: { casa: 'casa-9', n: f.id, piso: 0, cama: `cama-${f.id}#0`, meta: 'cama', fase: 'dorme', desde: 0, trecho: null } })
  const comUmDormindo = (t: number): Figurante[] => aVista(t).map((f) => (f.id === 1 ? dormir(f) : f))
  const semEles = mesa({ gente: (t) => ({ praca: comUmDormindo(t), outra: [] }), difunde: SO_QUANDO_MUDA })

  it.each([...Object.keys(ESCONDIDOS), 'tudo junto'])('morador dormindo %s: as mensagens e os instantes são os da mesa sem ele', (caso) => {
    const escondidos = ESCONDIDOS[caso] ?? TODOS_OS_ESCONDIDOS
    const comEles = mesa({ gente: (t) => ({ praca: [...escondidos(t).praca.map(dormir), ...comUmDormindo(t)], outra: escondidos(t).outra.map(dormir) }), difunde: A_CADA_TIQUE })
    expect(comEles.length).toBe(semEles.length)
    comEles.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semEles[i]))
  })

  it('controle: o que dorme à vista chega como um dos números da gente dela, e nada da casa nem da cama vai', () => {
    for (const v of genteDaAna(semEles)) {
      expect(v.deitados).toHaveLength(1)
      const numeros = v.gente.map(([n]) => n)
      for (const n of v.deitados ?? []) expect(numeros).toContain(n)
    }
    const json = JSON.stringify(semEles)
    for (const segredo of ['casa-9', 'cama-', 'morador', 'moradia']) expect(json).not.toContain(segredo)
  })
})

/**
 * A LOJA SEM VAZAR (27/12/2026): dono, equipe, fila, boato, quem ouviu e a mercadoria debaixo do balcão são só do mestre. Com uma isca em cada
 * campo, a mesa manda as MESMAS mensagens da loja que só tem lojista; o boato sai uma vez, só na resposta a quem falou com ele.
 */
describe('hostSession: a loja da aba População não conta nada à jogadora', () => {
  type Loja = NonNullable<NonNullable<MapData['moradia']>['lojas']>[number]
  const movel = (id: string, mobilia: 'balcao' | 'catre', x: number, y: number): MapData['props'][number] => ({ id, x, y, width: 50, height: 50, src: '', linkedMapPath: null, mobilia })
  const NUA: Loja = { id: 'loja-isca', lugar: { sala: 'r-praca' }, banca: 'p-banca' }
  const ISCAS: Loja = { ...NUA, dono: { casa: 'casa-isca', n: 1 }, balcao: 'o-balcao', fila: 2, equipe: { ajudantes: 1, vigia: true }, paga: 77, boato: { texto: 'boato-isca', ouviram: ['ouvinte-isca'] }, ficha: 'ficha-isca' }
  const mundo = (loja: Loja, comIscas: boolean): HostWorld => ({
    open: {
      sceneId: 'praca',
      name: 'Praça',
      map: {
        ...praca(0),
        props: [movel('o-balcao', 'balcao', 700, 340), ...[0, 1, 2, 3, 4, 5].map((i) => movel(`o-cama-${i}`, 'catre', 150 + 60 * i, 150))],
        pins: [{ id: 'p-banca', x: 700, y: 360, kind: 'exclamacao', description: 'Banca', image: null, loja: [{ id: 'corda', nome: 'Corda', preco: '30' }, ...(comIscas ? [{ id: 'm-isca', nome: 'mercadoria-isca', preco: '5', escondida: true as const }] : [])] }],
        moradia: { casas: [{ id: 'casa-isca', lugar: { sala: 'r-praca' }, moradores: 6 }], lojas: [loja] },
      },
      gente: aVista(0).map((f) => (comIscas && f.id === 1 ? { ...f, morador: { casa: 'casa-isca', n: 1, piso: 0, cama: null, meta: 'balcao' as const, fase: 'atende' as const, desde: 0, trecho: null, naLoja: { lojaId: 'loja-isca', papel: 'fila' as const, lugar: 0 } } } : f)),
    },
    background: [],
  })
  function mesaDaLoja(world: HostWorld) {
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => 1_000_000, randomId: () => `id-${(n += 1)}`, sorteDaGente: mulberry32(11) })
    for (const [clientId, nome, fichaId] of [['c-ana', 'Ana', 'f-ana'], ['c-bia', 'Bia', 'f-bia']] as const) {
      const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, world).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, fichaId)
    }
    return { telas: () => s.broadcast(world).outbound, falar: () => s.handleMessage('c-ana', { type: 'balcao.falar', pinId: 'p-banca' }, world) }
  }

  it('uma isca em cada campo: as mensagens são as da loja sem eles, e só "há quem atenda" sai', () => {
    const telas = mesaDaLoja(mundo(ISCAS, true)).telas()
    expect(telas).toEqual(mesaDaLoja(mundo(NUA, false)).telas())
    const json = JSON.stringify(telas)
    expect(json).toContain('"balcao":{"aberta":true}')
    for (const segredo of ['-isca', 'moradia', 'naLoja', 'ouviram', '"fila"', 'equipe', 'escondida', '"banca"']) expect(json, segredo).not.toContain(segredo)
  })

  it('o boato vai só na resposta a quem falou, sem o resto da loja', () => {
    const { outbound } = mesaDaLoja(mundo(ISCAS, true)).falar()
    expect(outbound.map((o) => o.clientId)).toEqual(['c-ana'])
    expect(outbound[0]?.msg).toEqual({ type: 'balcao.conversa', pinId: 'p-banca', ofertas: [], boato: 'boato-isca' })
  })
})
