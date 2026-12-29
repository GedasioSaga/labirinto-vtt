/**
 * BORDAS VIVAS no recorte do jogador (item 6, `lib/nevoa/bordasParaJogador.ts`): vão as peças que ele conhece, contadas sem
 * o segredo. O rio secreto não pode aparecer nem pela falta: o mato que ele empurraria nasce como se ele não existisse.
 */
import { describe, expect, it } from 'vitest'
import { contaDasBordas, lerBloco, pecasDaImagem, pecasDasBordas } from '../regras/bordas/pecas'
import type { Agua, Drawing, MapData, PinceladaDeTextura, Region, RegionPoint, Token, Wall } from '../types/map'
import type { BlocoDeBordas } from '../types/mapa/bordas'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { mapForImageExport } from './mapImageExport'

const G = 64
const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
const RAIO = 8 * G
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 6 * G, y: 4 * G, size: 1, image: null }
const POSSE = { p1: ['ana'] }
const TRILHA: Drawing = { id: 'trilha', kind: 'path', points: [ponto(0, 6), ponto(30, 6)], color: '#8a6a45', width: G }
const SECRETOS = {
  rio: { id: 'rio', tipo: 'rio', pontos: [ponto(8, -1), ponto(9, 5), ponto(8, 13)], cor: '#3f86a8', largura: 1.5, secret: true } satisfies Agua,
  desvio: { id: 'desvio', kind: 'path', points: [ponto(3, 6), ponto(4, 0)], color: '#8a6a45', width: G, secret: true } satisfies Drawing,
  sala: { id: 'cofre', points: [ponto(11, 7), ponto(14, 7), ponto(14, 10), ponto(11, 10)], tag: 'region', fillColor: '#8a7a64', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: '' } } satisfies Region,
  paredes: [[11, 7, 14, 7], [14, 7, 14, 10], [14, 10, 11, 10], [11, 10, 11, 7]].map(
    ([x1, y1, x2, y2], i): Wall => ({ id: `cofre-${i}`, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, regionId: 'cofre', regionEdgeIndex: i }),
  ),
}

const COFRE: RegionPoint[] = SECRETOS.sala.points
const calcado = (alvo: Extract<PinceladaDeTextura, { tipo: 'balde' }>['alvo']): PinceladaDeTextura[] => [{ id: 'calcado', tipo: 'balde', textura: 'calcamento', forca: 1, alvo }]
const NA_TRILHA: RegionPoint[] = [ponto(11, 4), ponto(14, 4), ponto(14, 8), ponto(11, 8)]
/** Em L, com um braço fino: a maior parte da caixa dela fica fora dela. */
const EM_L: RegionPoint[] = [ponto(11, 7), ponto(14, 7), ponto(14, 7.5), ponto(11.8, 7.5), ponto(11.8, 10), ponto(11, 10)]

/**
 * Cada forma que o recorte não entrega a ela. A que a conta tomava por trilha ou por água ganhava mato em volta; a que fica em
 * cima da trilha abria nela um vão sem mato. Os dois a desenhavam.
 */
const FORMAS_ESCONDIDAS: Record<string, Partial<MapData>> = {
  'balde de área na sala secreta': { regions: [{ ...SECRETOS.sala, filled: false }], walls: SECRETOS.paredes, texturas: calcado({ tipo: 'area', pontos: COFRE }) },
  'balde de área fechada por paredes invisíveis': { walls: SECRETOS.paredes.map((w) => ({ ...w, regionId: undefined, hidden: true, blocksLight: false })), texturas: calcado({ tipo: 'area', pontos: COFRE }) },
  'balde do desenho cheio que mora na sala secreta': {
    regions: [SECRETOS.sala],
    walls: SECRETOS.paredes,
    drawings: [{ id: 'piso', kind: 'rect', x: 11.05 * G, y: 7.05 * G, w: 2.9 * G, h: 2.9 * G, color: '#8a6a45', width: 0, filled: true, fillAlpha: 1 }],
    texturas: calcado({ tipo: 'desenho', id: 'piso' }),
  },
  'balde da sala em camada escondida dos jogadores': { regions: [{ ...SECRETOS.sala, secret: undefined }], ocultasDoJogador: ['salas'], versaoDasCamadas: 2, texturas: calcado({ tipo: 'regiao', id: 'cofre' }) },
  'chão calçado da sala secreta em L': {
    regions: [{ ...SECRETOS.sala, points: EM_L }],
    floor: [{ id: 'calcada', op: 'add', material: 'calcamento', borda: 0, soPintura: true, modifiers: {}, shape: { kind: 'poly', points: EM_L } }],
  },
  'trilha que passa pela sala secreta, com parede solta dentro': {
    regions: [{ ...SECRETOS.sala, points: NA_TRILHA }],
    walls: [{ ...SECRETOS.paredes[0], id: 'solta', regionId: undefined, x1: 12.5 * G, y1: 4 * G, x2: 12.5 * G, y2: 8 * G }],
  },
  'trilha que passa pela zona oculta': { concealZones: [{ id: 'zona', name: 'Zona', points: NA_TRILHA, revealed: false }] },
  'lago com os cantos de controle fora da sala secreta': { regions: [SECRETOS.sala], walls: SECRETOS.paredes, aguas: [{ id: 'lago', tipo: 'lago', cor: '#3f86a8', pontos: [ponto(12.5, 6.9), ponto(14.1, 8.5), ponto(12.5, 10.1), ponto(10.9, 8.5)] }] },
}

/**
 * Trilha que passa à vista dela, mas que o recorte não entrega: os únicos pontos do traço ao alcance dos olhos moram na sala
 * secreta. O mato em volta mostraria o caminho até lá.
 */
const PASSAGEM: Drawing = { id: 'passagem', kind: 'path', points: [ponto(-3, 9.5), ponto(12.5, 9.5), ponto(29, 9.5)], color: '#8a6a45', width: G }

/** Campo aberto com uma trilha; a ficha vê umas 8 casas. */
function cena(segredo: Partial<MapData>): MapData {
  return {
    ...createEmptyMap('m-bordas', 'Campo', 30, 12, G),
    bordas: { beira: { ligado: true, valor: 100 }, semente: 7 },
    tokens: [ANA],
    ...segredo,
    drawings: [TRILHA, ...(segredo.drawings ?? [])],
  }
}
const COM_SEGREDO = cena({ drawings: [SECRETOS.desvio], aguas: [SECRETOS.rio], regions: [SECRETOS.sala], walls: SECRETOS.paredes })
const SEM_SEGREDO = cena({})

describe('bordas vivas no recorte (item 6)', () => {
  it('o mapa com e sem rio, trilha e sala secretos manda a mesma lista, só do que ele conhece', () => {
    const { map: dela } = filterMapForPlayer(COM_SEGREDO, 'p1', POSSE, RAIO)
    const { map: semSegredo } = filterMapForPlayer(SEM_SEGREDO, 'p1', POSSE, RAIO)
    const pecas = (dela.bordasVistas ?? []).flatMap((b) => lerBloco(b, G))
    // Dentro da sala secreta fechada também: o vão sem mato teria o formato dela.
    const pecasDe = (m: MapData) => (m.bordasVistas ?? []).flatMap((b) => lerBloco(b, G))
    expect(pecasDe(dela)).toEqual(pecasDe(semSegredo))
    const quantasMudam = (segredo: Partial<MapData>) => {
      const antes = new Set(pecasDe(semSegredo).map((p) => JSON.stringify(p)))
      const agora = pecasDe(filterMapForPlayer(cena(segredo), 'p1', POSSE, RAIO).map).map((p) => JSON.stringify(p))
      return agora.filter((p) => !antes.has(p)).length + [...antes].filter((p) => !agora.includes(p)).length
    }
    expect(Object.fromEntries(Object.entries(FORMAS_ESCONDIDAS).map(([nome, segredo]) => [nome, quantasMudam(segredo)]))).toEqual(
      Object.fromEntries(Object.keys(FORMAS_ESCONDIDAS).map((nome) => [nome, 0])),
    )
    // O mato só vai com a beira que o chamou: sem a trilha da passagem, nenhuma peça na faixa dela que não seja da outra.
    const comPassagem = cena({ drawings: [PASSAGEM], regions: [SECRETOS.sala], walls: SECRETOS.paredes })
    const { map: semATrilha } = filterMapForPlayer(comPassagem, 'p1', POSSE, RAIO)
    expect(semATrilha.drawings.map((d) => d.id)).toEqual(['trilha'])
    const daPassagem = (m: readonly BlocoDeBordas[]) => m.flatMap((b) => lerBloco(b, G)).filter((p) => p.y > 8 * G)
    expect(daPassagem(pecasDasBordas(comPassagem)).length).toBeGreaterThan(10)
    expect(daPassagem(semATrilha.bordasVistas ?? [])).toEqual([])
    // A calçada de balde que entra num cômodo que ela ainda não viu também não vai, e o mato em volta fica com ela.
    const calcada: Drawing = { id: 'piso', kind: 'rect', x: 7 * G, y: 8.5 * G, w: 5 * G, h: 1.2 * G, color: '#8a6a45', width: 0, filled: true, fillAlpha: 1 }
    const comodo: Region = { ...SECRETOS.sala, secret: undefined, room: { shape: 'rect', name: '', comodo: true } }
    const comCalcada = cena({ drawings: [calcada], regions: [comodo], walls: SECRETOS.paredes, texturas: calcado({ tipo: 'desenho', id: 'piso' }) })
    const { map: semACalcada } = filterMapForPlayer(comCalcada, 'p1', POSSE, RAIO)
    expect(semACalcada.drawings.map((d) => d.id)).toEqual(['trilha'])
    expect(daPassagem(pecasDasBordas(comCalcada)).length).toBeGreaterThan(5)
    expect(daPassagem(semACalcada.bordasVistas ?? [])).toEqual([])
    // E a beira que ela ainda não enxerga também não se conta pelo mato da frente: o rio corre logo depois do que ela vê.
    const { map: aoLadoDoRio } = filterMapForPlayer(cena({ drawings: [], aguas: [{ id: 'adiante', tipo: 'rio', pontos: [ponto(14.9, -1), ponto(14.9, 13)], cor: '#3f86a8', largura: 1.5 }] }), 'p1', POSSE, RAIO)
    expect(aoLadoDoRio.aguas ?? []).toEqual([])
    expect(pecasDe(aoLadoDoRio).filter((p) => p.y < 4 * G || p.y > 8 * G)).toEqual([])
    // Não é igual por estar vazio, nem por mandar o mapa inteiro.
    expect(pecas.length).toBeGreaterThan(10)
    expect(Math.max(...pecas.map((p) => Math.hypot(p.x - ANA.x, p.y - ANA.y)))).toBeLessThan(10 * G)
    // A imagem exportada para os jogadores também não conta o rio secreto.
    const daImagem = (m: MapData) => pecasDaImagem(mapForImageExport(m, { grid: false, masterOnly: false }))
    expect(daImagem(SEM_SEGREDO).length).toBeGreaterThan(0)
    expect(daImagem(COM_SEGREDO)).toEqual(daImagem(SEM_SEGREDO))
    // O mestre, que vê o rio, tem outro mato.
    expect(pecasDasBordas(COM_SEGREDO)).not.toEqual(pecasDasBordas(SEM_SEGREDO))
    // A semente e a regra ficam com ele.
    expect(JSON.stringify(dela)).not.toMatch(/"semente"|"beira"/)
  })

  it('na cena grande, a mesa só conta os blocos perto do que ela conhece', () => {
    const estrada: MapData = {
      ...createEmptyMap('m-estrada', 'Estrada', 300, 12, G),
      bordas: { beira: { ligado: true, valor: 100 }, semente: 11 },
      tokens: [ANA],
      drawings: [{ ...TRILHA, points: [ponto(0, 6), ponto(300, 6)] }],
    }
    const dela = (filterMapForPlayer(estrada, 'p1', POSSE, RAIO).map.bordasVistas ?? []).flatMap((b) => lerBloco(b, G))
    // O que o mestre ainda tem de contar depois do recorte dela: quase todos os 76 blocos.
    const conta = contaDasBordas(estrada)
    let faltavam = 0
    while (conta.next().done !== true) faltavam += 1
    expect(faltavam).toBeGreaterThan(60)
    // E o mato dela é o mesmo do mapa inteiro.
    const todas = pecasDasBordas(estrada).flatMap((b) => lerBloco(b, G))
    const perto = todas.filter((p) => Math.hypot(p.x - ANA.x, p.y - ANA.y) < 6 * G)
    expect(perto.length).toBeGreaterThan(5)
    expect(dela).toEqual(expect.arrayContaining(perto))
    expect(todas).toEqual(expect.arrayContaining(dela))
  })
})
