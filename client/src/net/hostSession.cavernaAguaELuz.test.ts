/**
 * A ÁGUA, A LAVA E A LUZ DA CAVERNA NO FIO: elas aparecem para a jogadora junto com a caverna, e nada do que ela recebe conta o resto. Todas
 * as situações da névoa vão na mesma prova, porque consertadas uma por vez uma abre a outra:
 *
 *  1. lago, lava e tocha num salão que ela não viu, de dia e na cena escura;
 *  2. o mesmo atrás de uma parede de 1, de 2 e de 4 células;
 *  3. a beira que entra por baixo da rocha;          4. o rio que segue por baixo da pedra até outro salão;
 *  5. a lava, o passo que ela barra e o brilho dela; 6. posta, mudada e apagada longe dela;
 *  7. zona oculta em cima da água inteira e pela metade;
 *  8. sala secreta com água e tocha dentro;          9. camadas Chão, Objetos e Terreno escondidas;
 * 10. a água de outro andar, e vista de cima, à vista e na lembrança; de cima, a pedra maciça cobre o rio que passa por baixo dela;
 * 11. duas jogadoras, TV, Visão de jogador e mesa retomada;
 * 12. a imagem para os jogadores;                   13. a tocha que clareia o salão dela na cena escura;
 * 14. companheiros que chegam no andar do pino, dentro da caverna dele.
 * O que é só do mestre (a marca de quem a Caverna pôs) nunca vai.
 */
import { describe, expect, it } from 'vitest'
import { comAguas } from '../lib/agua/dados'
import { filterMapForGroup, filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { validateTokenMove } from '../lib/moveValidation'
import { pintarAgua, type CaraDaAgua } from '../regras/caverna/aguaDaCaverna'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encherOResto, type CenaDaCaverna, type GestoFeito } from '../regras/caverna/gestos'
import { criarLuz, type TipoDeLuz } from '../regras/caverna/luzDaCaverna'
import { CELULAS, CHAO, DESCONHECIDA, ROCHA, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { rochaNoPonto } from '../regras/caverna/paredes'
import { luzesDaLava } from '../regras/luz/lavaQueClareia'
import type { FloorPiece, MapData, Pin, Token } from '../types/map'
import { createHostSession, type HostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, [x, y]: Lugar, piso?: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })
const abrirMesa = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, ...extra })
}
function entrar(s: HostSession, quem: string, onde: MapData | HostWorld): string {
  const [welcome] = s.handleMessage(quem, { type: 'join', code: 'CD12AB', name: quem }, onde).outbound.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, quem)
  return welcome.playerId
}
const para = (quem: string, { outbound }: ReturnType<HostSession['broadcast']>): HostMessage[] => outbound.filter((o) => o.clientId === quem).map((o) => o.msg)
type Tela = Extract<HostMessage, { type: 'snapshot' }>
function telaDe(mensagens: readonly HostMessage[]): Tela {
  const ultima = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m] : [])).at(-1)
  if (ultima === undefined) throw new Error('esperava snapshot')
  return ultima
}

/** Tudo o que o cliente da Ana recebe enquanto a mesa passa por estes mapas, um por passo. */
function fioDaAna(mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  entrar(s, 'ana', mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return mapas.flatMap((m) => para('ana', s.broadcast(m)))
}
function telaDaAna(mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, 'ana', mapas[0])
  return telaDe(mapas.flatMap((m) => para('ana', s.broadcast(m)))).map
}

// ---------------------------------------------------------------- a caverna, a água e a luz

const JEITO = { casca: 3, irregular: 0 }
const CARA = { grao: 3, aparencia: APARENCIA_PADRAO }
const com = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito, piso = 0): MapData => comOGesto(map, piso, gesto(cenaDaCaverna(map, piso, JEITO)), CARA)
const abre = (map: MapData, pontos: readonly Lugar[], largura: number, piso = 0): MapData => com(map, (c) => cavar(c, pontos.map(([x, y]) => [x, y]), largura), piso)

const AGUA: CaraDaAgua = { cor: '#2f6670', margemMolhada: 60 }
const LAVA: CaraDaAgua = { cor: '#c65a28', liquido: 'lava', barra: true, brilhoDaLava: 70, margemMolhada: 70 }
interface Molha {
  readonly id: string
  readonly cara?: CaraDaAgua
  readonly tipo?: 'lago' | 'rio'
  readonly piso?: number
}
/** O pincel de Água por estes pontos. A água de um pincel só leva o `id` pedido. */
function molha(map: MapData, pontos: readonly Lugar[], largura: number, { id, cara = AGUA, tipo = 'lago', piso = 0 }: Molha): MapData {
  let n = 0
  const novoId = (): string => `${id}${(n += 1) === 1 ? '' : `-${n}`}`
  const feita = pintarAgua({ cena: cenaDaCaverna(map, piso, JEITO), piso, grade: G, grid: G, aguas: map.aguas ?? [] }, pontos.map(([x, y]) => [x, y]), { tipo, cara, largura, novoId })
  expect(feita.aguas.length, `${id}: molhou`).toBeGreaterThan(map.aguas?.length ?? 0)
  return comAguas(feita.caixa === null ? map : comOGesto(map, piso, { cena: feita.cena, caixa: feita.caixa }, CARA), [...feita.aguas])
}
const acende = (map: MapData, [x, y]: Lugar, id: string, tipo: TipoDeLuz = 'tocha', piso = 0): MapData => ({ ...map, props: [...map.props, { ...criarLuz(tipo, { tamanho: 1, cor: '#88ccff' }, { x: x * G, y: y * G }, map, piso, id), ...(piso === 0 ? {} : { piso }) }] })

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' }
const AQUI: Lugar = [10, 9]
const LONGE: Lugar = [42, 9]
/** O salão dela vai de x 3,5 a 16,5 e de y 6,5 a 11,5; o outro fica longe, sem ligação. */
const so = abre(com(vazio, encherOResto), [[6, 9], [14, 9]], 5)
const mina = abre(so, [[38, 9], [46, 9]], 5)
const lagoDela = (map: MapData): MapData => molha(map, [[5.5, 8], [7.5, 8]], 2, { id: 'lago-dela' })

const celula = (tela: MapData, [x, y]: Lugar): number => (tela.cavernaVista === undefined ? DESCONHECIDA : celulaEm(lerBlocos(tela.cavernaVista, DESCONHECIDA), Math.floor(x * CELULAS), Math.floor(y * CELULAS)))
const aguasDe = (tela: MapData): string[] => (tela.aguas ?? []).map((a) => a.id).sort()
const luzesDe = (tela: MapData): string[] => tela.props.map((p) => p.id).sort()
/** O recorte da água cobre este ponto. */
function molhado(tela: MapData, [x, y]: Lugar): boolean {
  return (tela.aguas ?? []).some(({ recorte }) => recorte?.celulas?.includes(`${Math.floor((x * G) / recorte.celula)},${Math.floor((y * G) / recorte.celula)}`) === true)
}
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const zonaEm = (lugar: Lugar, meio: number) => ({ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false })
const anda = (map: MapData, [x, y]: Lugar): boolean => validateTokenMove(map, { playerId: 'p1', tokenId: 'ana', x: x * G, y: y * G }, { p1: ['ana'] }).ok
const noEscuro = (map: MapData): MapData => ({ ...map, dark: true })

const DO_MESTRE = /daCaverna/
const PASSEIO: readonly Lugar[] = [AQUI, [6, 10.5], [13, 10.5], [15, 9]]
/** O que ela recebe no passeio é o mesmo com e sem o segredo, de dia e na cena escura. */
function nadaMuda(sem: MapData, segredo: MapData, nome: string): void {
  for (const luz of [(m: MapData): MapData => m, noEscuro]) {
    const fio = fioDaAna(PASSEIO.map((p) => comAna(luz(segredo), p)))
    expect(fio, nome).toEqual(fioDaAna(PASSEIO.map((p) => comAna(luz(sem), p))))
    expect(JSON.stringify(fio), nome).not.toMatch(DO_MESTRE)
  }
}

describe('a água, a lava e a luz da caverna no fio da jogadora', () => {
  it('as situações da névoa: ela só recebe a água e a luz do que conhece, e o resto não deixa rastro', () => {
    // 1. O que há no salão que ela não viu não muda nada no que ela recebe, com e sem água e luz no dela.
    const comAsDela = acende(lagoDela(mina), [12, 6.8], 'tocha-dela')
    const enche = (map: MapData, [x, y]: Lugar): MapData => acende(acende(molha(molha(map, [[x - 3, y], [x - 1, y]], 2, { id: 'lago-de-la' }), [[x + 3, y], [x + 4, y]], 2, { id: 'lava-de-la', cara: LAVA }), [x, y - 2.2], 'tocha-de-la'), [x + 1, y], 'cristal-de-la', 'cristal')
    for (const base of [mina, comAsDela]) nadaMuda(base, enche(base, LONGE), 'no salão que ela não viu')
    const aqui = telaDaAna([comAna(enche(comAsDela, LONGE), AQUI)])
    expect([aguasDe(aqui), luzesDe(aqui)]).toEqual([['lago-dela'], ['tocha-dela']])
    expect([aqui.props[0]?.luz, molhado(aqui, [6.5, 8]), molhado(aqui, [10, 8])]).toEqual([{ cor: '#88ccff' }, true, false])

    // 2. Atrás de parede de 1, de 2 e de 4 células.
    for (const grossura of [0.5, 1, 2]) {
      const y = 11.5 + grossura + 1.5
      const vizinho = abre(comAsDela, [[6, y], [14, y]], 3)
      const cheio = acende(molha(molha(vizinho, [[6, y - 0.5], [9, y - 0.5]], 2, { id: 'lago-de-la' }), [[12, y - 0.5], [14, y - 0.5]], 2, { id: 'lava-de-la', cara: LAVA }), [10.5, y - 1.2], 'tocha-de-la')
      nadaMuda(vizinho, cheio, `parede de ${grossura * CELULAS} células`)
    }

    // 3. A beira que entra na rocha: nenhum pedaço de água além do que ela conhece da caverna.
    const naBeira = telaDaAna([comAna(molha(mina, [[7, 7], [13, 7]], 2, { id: 'beira' }), AQUI)])
    expect(molhado(naBeira, [10, 7])).toBe(true)
    const recorte = naBeira.aguas?.[0].recorte
    const semCaverna = (recorte?.celulas ?? []).map((c) => c.split(',').map(Number)).filter(([i, j]) => celula(naBeira, [((i + 0.5) * (recorte?.celula ?? 0)) / G, ((j + 0.5) * (recorte?.celula ?? 0)) / G]) === DESCONHECIDA)
    expect(semCaverna).toEqual([])

    // 4. O rio que passa por baixo da pedra e sai no outro salão: ela recebe até onde a ponta redonda dele cai na névoa, e nada do que segue.
    const doRio = telaDaAna([comAna(molha(mina, [[8, 9.5], [44, 9.5]], 1.5, { id: 'rio', tipo: 'rio' }), [15, 9])])
    const pontosDoRio = (doRio.aguas?.[0].recorte?.trechos ?? []).flatMap((t) => t.pontos.filter((_, k) => k % 2 === 0)).map((x) => x / G)
    expect([doRio.aguas?.[0].recorte?.trechos?.length, Math.min(...pontosDoRio) < 9, Math.max(...pontosDoRio) < 20]).toEqual([1, true, true])

    // 5. A lava: barra o passo na mesa e na tela, e o brilho nasce só no pedaço que ela recebeu.
    const comLava = molha(mina, [[7, 7.5], [7, 10.5]], 1.5, { id: 'lava', cara: LAVA })
    const daLava = telaDaAna([comAna(comLava, AQUI)])
    expect([daLava.aguas?.[0].liquido, daLava.aguas?.[0].brilhoDaLava, daLava.aguas?.[0].margemMolhada]).toEqual(['lava', 70, 70])
    expect([anda(comAna(comLava, AQUI), [5, 9]), anda(comAna(comLava, AQUI), [9, 9])]).toEqual([false, true])
    const brilhos = luzesDaLava(daLava.aguas, daLava, 0)
    expect(brilhos.length).toBeGreaterThan(0)
    expect(brilhos.filter(({ x, y }) => !molhado(daLava, [x / G, y / G]))).toEqual([])

    // 6. Posta, mudada e apagada longe dela. A tocha só aparece quando ela olha. A água segue a regra de toda Água do programa: no lugar
    // que ela já conhece, vale a de agora.
    const viu = [comAna(mina, AQUI), comAna(mina, LONGE)]
    expect(luzesDe(telaDaAna([...viu, comAna(comAsDela, LONGE)]))).toEqual([])
    expect([luzesDe, aguasDe].map((quais) => quais(telaDaAna([...viu, comAna(comAsDela, LONGE), comAna(comAsDela, AQUI)])))).toEqual([['tocha-dela'], ['lago-dela']])
    const apagou = telaDaAna([comAna(comAsDela, AQUI), comAna(comAsDela, LONGE), comAna(mina, LONGE), comAna(mina, AQUI)])
    expect([aguasDe(apagou), luzesDe(apagou)]).toEqual([[], []])

    // 7. A zona oculta: em cima da água inteira ela não existe; no túnel que a zona fechou, o pedaço de lá de dentro não muda nada. No meio do
    // salão aberto, a água que só passa pela zona segue inteira, como toda Água: cortada ali, a borda reta diria onde a zona está.
    const comZona = (map: MapData): MapData => ({ ...map, concealZones: [zonaEm([7, 9], 1.6)] })
    nadaMuda(comZona(mina), comZona(acende(molha(mina, [[6.6, 9], [7.4, 9]], 1.5, { id: 'na-zona' }), [7, 9], 'na-zona', 'lampiao')), 'zona em cima da água inteira')
    const comTunel: MapData = { ...abre(so, [[14, 9], [24, 9]], 2.5), concealZones: [zonaEm([21, 9], 4.5)] }
    const [entra, atravessa] = [17.6, 18.4].map((x) => telaDaAna([comAna(molha(comTunel, [[9, 9], [x, 9]], 2, { id: 'pela-metade' }), [14, 9])]))
    expect([molhado(atravessa, [14, 9]), molhado(atravessa, [18, 9])]).toEqual([true, false])
    expect(atravessa.aguas?.[0].recorte?.celulas).toEqual(entra.aguas?.[0].recorte?.celulas)
    const pedacos = (atravessa.aguas?.[0].recorte?.margens ?? []).flat().filter((_, k) => k % 2 === 0)
    expect(Math.max(...pedacos) / G, 'a margem dela para onde a zona fechou o túnel').toBeLessThan(17)

    // 8. A sala secreta fechada: a água e a tocha que moram nela não vão.
    const NA_SALA: Lugar = [10, 13]
    const comSala = abre({ ...so, regions: [{ id: 'r', points: quadrado(NA_SALA, 1.5), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true }] }, [[10, 11], NA_SALA], 1.5)
    nadaMuda(comSala, acende(molha(comSala, [[9.8, 13.2], [10.2, 13.2]], 1, { id: 'na-sala' }), [10, 13], 'na-sala', 'cristal'), 'dentro da sala secreta')

    // 9. Cada camada escondida leva o que mora nela.
    const semCamada = (map: MapData, camada: 'chao' | 'objetos' | 'terreno'): MapData => ({ ...map, versaoDasCamadas: 2, ocultasDoJogador: [camada] })
    nadaMuda(semCamada(mina, 'chao'), semCamada(lagoDela(mina), 'chao'), 'camada Chão escondida')
    nadaMuda(semCamada(mina, 'objetos'), semCamada(acende(mina, [12, 6.8], 'tocha'), 'objetos'), 'camada Objetos escondida')
    const semTerreno = telaDaAna([comAna(semCamada(comAsDela, 'terreno'), AQUI)])
    expect([semTerreno.cavernaVista, aguasDe(semTerreno), luzesDe(semTerreno)]).toEqual([undefined, ['lago-dela'], ['tocha-dela']])

    // 10. A água de outro andar não vai a quem está no térreo; de cima, ela vai com o pedaço da caverna que se vê, e fica na lembrança.
    const emCima = abre(com(mina, encherOResto, 1), [[6, 9], [14, 9]], 5, 1)
    nadaMuda(emCima, acende(molha(emCima, [[8, 9], [12, 9]], 2, { id: 'no-alto', piso: 1 }), [10, 7], 'no-alto', 'tocha', 1), 'no andar de cima')
    const passarela: FloorPiece = { id: 'passarela', shape: { kind: 'rect', cx: 25 * G, cy: 9 * G, w: 17 * G, h: 8 * G }, op: 'add', modifiers: {}, piso: 1 }
    const comPassarela: MapData = { ...acende(molha(comAsDela, [[14, 9.5], [15.5, 9.5]], 1.5, { id: 'na-beira' }), LONGE, 'tocha-de-la'), externa: true, floor: [passarela] }
    const deCima = (lugares: readonly Lugar[]) => {
      const s = abrirMesa()
      entrar(s, 'ana', comAna(comPassarela, lugares[0], 1))
      return telaDe(lugares.flatMap((p) => para('ana', s.broadcast(comAna(comPassarela, p, 1)))))
    }
    for (const lugares of [[[17.5, 9]], [[17.5, 9], [31, 9]]] satisfies Lugar[][]) {
      const tela = deCima(lugares)
      const baixo = tela.alto?.abaixo?.map
      expect([baixo?.aguas?.map((a) => a.id), baixo?.cavernaVista !== undefined], `de cima, passo ${lugares.length}`).toEqual([['na-beira'], true])
      expect(JSON.stringify(tela)).not.toMatch(/tocha-de-la/)
      expect(JSON.stringify(tela)).not.toMatch(DO_MESTRE)
    }

    // 11. Cada uma com o que viu; a TV e a Visão de jogador mostram o mesmo que ela, e a mesa retomada devolve o que ela já conhecia.
    const cheia = enche(comAsDela, LONGE)
    const separadas: MapData = { ...cheia, tokens: [ficha('ana', AQUI), ficha('bia', LONGE)] }
    const mesa = abrirMesa()
    for (const quem of ['ana', 'bia']) entrar(mesa, quem, separadas)
    const saiu = mesa.broadcast(separadas)
    const [daAna, daBia] = ['ana', 'bia'].map((quem) => telaDe(para(quem, saiu)).map)
    expect([aguasDe(daAna), luzesDe(daAna)]).toEqual([['lago-dela'], ['tocha-dela']])
    expect([aguasDe(daBia), luzesDe(daBia)]).toEqual([['lago-de-la', 'lava-de-la'], ['cristal-de-la', 'tocha-de-la']])
    for (const vista of [filterMapForPlayer(comAna(cheia, AQUI), 'p1', { p1: ['ana'] }, RAIO).map, filterMapForGroup(comAna(cheia, AQUI), [{ tokenIds: ['ana'], visionRadius: RAIO }]).map]) {
      expect([vista.aguas, luzesDe(vista)]).toEqual([daAna.aguas, ['tocha-dela']])
      expect(JSON.stringify(vista)).not.toMatch(DO_MESTRE)
    }
    const ontem = abrirMesa()
    entrar(ontem, 'ana', comAna(cheia, AQUI))
    for (const p of [AQUI, [25, 9]] satisfies Lugar[]) ontem.broadcast(comAna(cheia, p))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    const retomou = telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(cheia, [25, 9])).outbound.map((o) => o.msg)).map
    expect(aguasDe(retomou)).toEqual(['lago-dela'])

    // 12. A imagem para os jogadores não leva a água nem a tocha da zona oculta.
    const daImagem = mapForImageExport(comAna(comZona(acende(molha(molha(acende(mina, [12, 6.8], 'fora'), [[12, 9], [14, 9]], 2, { id: 'fora' }), [[6.6, 9], [7.4, 9]], 1, { id: 'na-zona' }), [7, 9], 'na-zona', 'lampiao')), AQUI), { grid: false, masterOnly: false })
    expect([aguasDe(daImagem), luzesDe(daImagem)]).toEqual([['fora'], ['fora']])

    // 13. Na cena escura, a tocha encostada na rocha clareia o salão, e é por ela que a jogadora o descobre.
    const [apagado, aceso] = [mina, acende(mina, [5, 6.8], 'tocha')].map((map) => telaDaAna([comAna(noEscuro(map), [11, 9])]))
    expect([apagado, aceso].map((tela) => celula(tela, [5.25, 9]))).toEqual([DESCONHECIDA, CHAO])

    // 14. Quem viaja junto para um pino do andar de cima chega na caverna daquele andar, e não na pedra.
    const soEmCima = abre(com(vazio, encherOResto, 1), [[10, 9], [14, 9]], 2.5, 1)
    const pino = (id: string, [x, y]: Lugar, sceneId: string, pinId: string, piso?: number): Pin => ({ id, x: x * G, y: y * G, kind: 'viagem', description: id, image: null, destino: { sceneId, pinId }, ...(piso === undefined ? {} : { piso }) })
    const mundo: HostWorld = {
      open: { sceneId: 'salao', name: 'Salão', map: { ...vazio, tokens: [ficha('ana', [5.5, 5.5]), ficha('bia', [6.5, 5.5]), ficha('caio', [5.5, 6.5])], pins: [pino('ida', [5.5, 4.5], 'gruta', 'volta')] } },
      background: [{ sceneId: 'gruta', name: 'Gruta', map: { ...soEmCima, pins: [pino('volta', [12.5, 9.5], 'salao', 'ida', 1)] } }],
    }
    const viagem = abrirMesa()
    for (const quem of ['ana', 'bia', 'caio']) entrar(viagem, quem, mundo)
    viagem.broadcast(mundo)
    const pedido = viagem.handleMessage('ana', { type: 'pin.travel.request', pinId: 'ida' }, mundo).travelRequest
    const chegadas = viagem.approveTravelTogether(pedido?.requestId ?? '', mundo).map((r) => r.applyTransfer)
    expect(chegadas.map((c) => c?.piso)).toEqual([1, 1, 1])
    expect(chegadas.filter((c) => c === undefined || rochaNoPonto(soEmCima, c, 1))).toEqual([])
  }, 120_000)

  it('de cima ela vê a pedra por cima, longe do salão também, e do chão só a que encosta nele', () => {
    const passarela: FloorPiece = { id: 'passarela', shape: { kind: 'rect', cx: 25 * G, cy: 9 * G, w: 17 * G, h: 8 * G }, op: 'add', modifiers: {}, piso: 1 }
    const map: MapData = { ...mina, externa: true, floor: [passarela] }
    const s = abrirMesa()
    entrar(s, 'ana', comAna(map, [25, 6], 1))
    const baixo = telaDe(para('ana', s.broadcast(comAna(map, [25, 6], 1)))).alto?.abaixo?.map
    expect(baixo === undefined ? [] : [celula(baixo, [25, 3]), celula(baixo, [25, 8])], 'de cima: ao lado da passarela e debaixo dela').toEqual([ROCHA, DESCONHECIDA])
    expect(celula(telaDaAna([comAna(map, AQUI)]), [10, 3]), 'do chão').toBe(DESCONHECIDA)
  })
})
