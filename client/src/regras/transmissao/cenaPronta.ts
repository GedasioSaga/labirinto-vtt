/**
 * A CENA PRONTA "BASE DE TRANSMISSÃO" (30/12/2026): a base murada numa ponta de pedra à beira do mar, com a torre-farol, as antenas, o pátio, a
 * sala de rádio mobiliada e o caminho de quem chega por terra. Tudo o que está aqui o mestre também faz à mão, com as mesmas peças. A cena entra
 * por cima do que existe e nada sai; o mapa só cresce, e só se for menor que ela. Pura.
 */
import { addDoorOnWall } from '../../lib/fabricaDoMapa/portas'
import { corProntaDaAgua } from '../../lib/agua/dados'
import { buildRoomFromDraft } from '../../lib/drawingFactory'
import { addRoom } from '../../lib/fabricaDoMapa/salas'
import { buildCorridorShape, buildFormaLivre } from '../../lib/floorTool'
import type { Agua, Carimbo, FloorPiece, FloorShape, MapData, RegionPoint, Wall } from '../../types/map'
import { comFundoEHora, naGrade, objetoNoMapa, xy, type CenaFeita, type DeAntesDaCena, type HoraDaCena, type ObjetoDaCena, type Ponto } from '../cenaPronta/apoio'
import { LADOS_DA_CENA } from '../cenaPronta/lados'
import { mobiliarSala } from '../interior/aplicar'

const [LARGURA_DA_CENA, ALTURA_DA_CENA] = LADOS_DA_CENA.baseDeTransmissao

/** A costa, do norte ao sul: a ponta de pedra entra no mar para o leste. */
const COSTA: readonly Ponto[] = [[0, 9], [7, 6.2], [15, 5.4], [23.6, 4.9], [32, 3], [41, 3.8], [48.5, 8.4], [52.6, 14.6], [54.4, 22], [52.4, 29.6], [48, 35.6], [40.4, 39.8], [31, 40.4], [22.6, 40.2], [15.6, 41.6], [11.4, 43.4], [9.6, 46]]
/** Quantos passos entre dois pontos da costa: a curva sai lisa, e o contorno fica pequeno no arquivo. */
const PASSOS_DA_COSTA = 4

/** A curva que passa pelos pontos (Catmull-Rom), em casas. */
function curva(pontos: readonly Ponto[], passos: number): Ponto[] {
  const saida: Ponto[] = []
  for (let i = 0; i + 1 < pontos.length; i += 1) {
    const [a, b, c, d] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(pontos.length - 1, i + 2)]]
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos
      const em = (eixo: 0 | 1): number => 0.5 * (2 * b[eixo] + (c[eixo] - a[eixo]) * t + (2 * a[eixo] - 5 * b[eixo] + 4 * c[eixo] - d[eixo]) * t * t + (3 * b[eixo] - a[eixo] - 3 * c[eixo] + d[eixo]) * t * t * t)
      saida.push([Math.round(em(0) * 100) / 100, Math.round(em(1) * 100) / 100])
    }
  }
  return [...saida, pontos[pontos.length - 1]]
}

/** O muro em volta, do lado sul do portão ao lado norte dele. O portão fecha o vão. */
const MURO: readonly Ponto[] = [[17.97, 28.17], [19.4, 31.6], [32, 35.6], [44.6, 31], [48, 20], [43, 11], [30, 8.6], [17, 12], [15.4, 22], [16.43, 24.47]]
/** Quanto o muro tem de grosso, em casas. */
const GROSSURA_DO_MURO = 0.9
const MATERIAL_DO_MURO = 'pedra-branca-com-faixa'

/** A sala de rádio, em casas: os cantos, a porta que dá para o pátio, e a vez do sorteio dos móveis. */
const SALA = { de: [22, 23.6], ate: [31, 30.6], porta: [28.6, 23.6], vez: 3 } as const
const LARGURA_DA_PORTA = 1.2

interface Chao {
  readonly forma: FloorShape | null
  readonly material: string
  readonly borda?: number
}

const livre = (...pontos: readonly Ponto[]): FloorShape | null => buildFormaLivre(pontos.map(xy))
const caminho = (largura: number, ...pontos: readonly Ponto[]): FloorShape | null => buildCorridorShape(pontos.map(xy), largura)

/** O chão, do de baixo para o de cima. A rocha passa da costa: a água a cobre, e não sobra vão entre as duas. */
const CHAOS: readonly Chao[] = [
  { forma: livre([0, 8], ...curva([[7, 5.2], [15, 4.4], [23.6, 3.9], [32, 2], [41.4, 2.8], [49.4, 7.6], [53.6, 14.2], [55.4, 22], [53.4, 30], [48.8, 36.4], [40.8, 40.8], [31, 41.4], [22.6, 41.2], [16, 42.6], [12.2, 44.2], [10.6, 46]], 3), [0, 46]), material: 'rocha-de-caverna', borda: 0.6 },
  { forma: livre(...curva([[0, 11.2], [6.4, 9], [13.4, 8.2], [22, 7], [31.6, 5.6], [40.4, 6.6], [46.6, 11], [50.2, 17], [51.2, 23], [49.2, 29], [45.4, 33.8], [38.8, 37.4], [30.6, 38], [21.8, 37.6], [14, 38.8], [8.6, 42], [6.4, 46]], 3), [0, 46]), material: 'grama-calma', borda: 0.8 },
  { forma: caminho(3, [0, 34.4], [4.6, 33.8], [9, 31.6], [13, 28.6], [17.2, 26.3]), material: 'cascalho', borda: 0.7 },
  { forma: livre(...MURO), material: 'laje-de-base' },
  // A faixa pintada leva do portão ao torreão da ponta, pela frente da sala.
  { forma: livre([17.75, 22], [18.25, 22], [18.25, 26.6], [17.75, 26.6]), material: 'laje-de-base-faixa-azul-em-pe' },
  { forma: livre([17.75, 21.75], [46.4, 21.75], [46.4, 22.25], [17.75, 22.25]), material: 'laje-de-base-faixa-azul' },
  { forma: livre(...([SALA.de, [SALA.ate[0], SALA.de[1]], SALA.ate, [SALA.de[0], SALA.ate[1]]] as const)), material: 'taco-espinha' },
]

/** O que se ergue na cena, na ordem de desenho. */
const OBJETOS: readonly ObjetoDaCena[] = [
  { tipo: 'circuloDePouso', em: [39.4, 26.8], giro: 12 },
  { tipo: 'torreFarol', em: [23.6, 16.4], giro: 14 },
  { tipo: 'torreDeHastes', em: [33.6, 14.4], versao: 'grande', giro: -8 },
  { tipo: 'antenaGiratoria', em: [40.9, 16.6], versao: 'colossal', giro: 9 },
  // Os torreões ficam em cinco das quinas, e a do norte e a do portão ficam nuas.
  { tipo: 'torreaoComFaixa', em: [17, 12] },
  { tipo: 'torreaoComFaixa', em: [43, 11], versao: 'comTelhado' },
  { tipo: 'torreaoComFaixa', em: [48, 20], versao: 'comCanhao', giro: -8 },
  { tipo: 'torreaoComFaixa', em: [32, 35.6], versao: 'gasto' },
  { tipo: 'torreaoComFaixa', em: [19.4, 31.6], versao: 'comTelhado', giro: 40, vezes: [0.86, 0.86] },
  // A entrada: o portão aberto no vão do muro, as duas guaritas e os sacos de areia.
  { tipo: 'portaoDaBase', em: [17.2, 26.3], versao: 'aberto', giro: 67.4 },
  { tipo: 'guaritaDePedra', em: [14.3, 23.4], giro: 60 },
  { tipo: 'guaritaDePedra', em: [15.9, 30.4], versao: 'comAmeias', giro: 74 },
  { tipo: 'sacosDeAreia', em: [12.2, 25.2], versao: 'emCurva', giro: -104 },
  { tipo: 'sacosDeAreia', em: [20.3, 29.2], versao: 'pilhaAlta', giro: 71 },
  // O caminho de quem chega: a corrente de um lado, a mureta do outro.
  { tipo: 'posteComCorrente', em: [4, 31.7], giro: -14, vezes: [1.9, 1] },
  { tipo: 'posteComCorrente', em: [9.4, 28.6], versao: 'caida', giro: -35, vezes: [1.3, 1] },
  { tipo: 'muretaDaBase', em: [8.9, 34.4], versao: 'comPilares', giro: -30, vezes: [1.7, 1] },
  { tipo: 'muretaDaBase', em: [3.2, 36.7], versao: 'gasta', giro: -9 },
  // A força da base, encostada no muro do norte, e o pátio.
  { tipo: 'geradorDeFora', em: [28.9, 11.6], giro: -14 },
  { tipo: 'caixaDeForca', em: [30.3, 19.4], versao: 'aberta', giro: 8 },
  { tipo: 'geradorDeFora', em: [32.8, 27.8], versao: 'antigo', giro: 90 },
  { tipo: 'posteDeAltoFalantes', em: [35.2, 23.6], giro: 20 },
  { tipo: 'posteDeAltoFalantes', em: [17.5, 19.2], versao: 'dois', giro: -30 },
  { tipo: 'holofoteDeVigia', em: [44.6, 24.2], versao: 'comGrade', giro: -72 },
  { tipo: 'barril', em: [33.6, 31.8] },
  { tipo: 'caixa', em: [34.7, 32.2], giro: 17 },
  { tipo: 'barril', em: [27.2, 11.2] },
  { tipo: 'laranjeiraEmCanteiro', em: [32.3, 24.1] },
  { tipo: 'laranjeiraEmCanteiro', em: [37.6, 32] },
  { tipo: 'bancoDePraca', em: [40.6, 31], giro: -20 },
  { tipo: 'canosDeParede', em: [26.8, 31.1], versao: 'comRegistro', vezes: [1.7, 1] },
  // Do lado de fora do muro: os mastros, os cata-ventos e o holofote da ponta.
  { tipo: 'antenaMastro', em: [47.4, 13.2], versao: 'comPratos', giro: 24 },
  { tipo: 'antenaMastro', em: [25.4, 37.2], versao: 'comHastes', giro: -11 },
  { tipo: 'antenaMastro', em: [10.6, 20], giro: 9 },
  { tipo: 'heliceDeVento', em: [11.4, 13] },
  { tipo: 'heliceDeVento', em: [4, 17], versao: 'seisPas', vezes: [0.8, 0.8] },
  { tipo: 'holofoteDeVigia', em: [51.2, 24.8], giro: -84 },
  { tipo: 'muretaDaBase', em: [51.4, 19.2], versao: 'comPilares', giro: 76, vezes: [1.2, 1] },
  // A trepadeira que cai do muro, por dentro no norte e por fora no sul.
  { tipo: 'trepadeiraDeParede', em: [22.2, 11.2], giro: -14.7, vezes: [1.5, 1] },
  { tipo: 'trepadeiraDeParede', em: [26.6, 34.5], versao: 'comFlores', giro: 17.6, vezes: [1.9, 1] },
  { tipo: 'trepadeiraDeParede', em: [38.6, 34], versao: 'rala', giro: -20, vezes: [1.3, 1] },
  { tipo: 'trepadeiraDeParede', em: [23.9, 31.1], versao: 'rala' },
]

/** As plantas e as pedras: o carimbo, o lugar, o tamanho em casas e o giro. */
const CARIMBOS: readonly (readonly [tipo: string, em: Ponto, casas: number, giro: number])[] = [
  ['rochedo-facetado', [52.2, 11.2], 2.6, 20], ['pedra-grande', [55, 19.4], 2.4, 130], ['rochedo-facetado-ardosia', [51.8, 32.6], 3, 70], ['pedra-grande-gasta', [44.6, 38.6], 2.6, 210],
  ['rochedo-facetado', [35.4, 40.6], 2.4, 300], ['pedra-de-margem', [19, 41.6], 1.4, 15], ['pedra-grande', [36.6, 3], 2.2, 80], ['rochedo-facetado-ardosia', [19.6, 5], 2.4, 160], ['pedra-de-margem', [27.4, 4.2], 1.3, 200],
  ['palmeira', [11.6, 36.6], 3.6, 0], ['palmeira', [6.6, 26.4], 3.2, 0], ['palmeira', [37.4, 36.4], 3.4, 0], ['palmeira', [21.8, 8.4], 3, 0],
  ['moita-densa', [14.6, 16.4], 1.8, 0], ['moita-em-roseta', [3.4, 22.4], 1.4, 40], ['moita-densa-comprida', [3, 14], 2, 10], ['moita-em-roseta-trio', [15.4, 34.6], 2, 120],
  ['touceira-de-capim-tripla', [47.8, 30.4], 1.8, 0], ['touceira-de-capim', [34, 7], 1.1, 60], ['ilha-de-mato-grande', [7, 38.6], 3, 0], ['ilha-de-mato', [30.6, 37], 1.6, 80],
  ['hera-em-cacho', [44.6, 13.4], 1.8, 60], ['hera-em-cacho-pontas', [16.1, 17.2], 1.8, 96], ['hera-em-cacho-tufo', [46.6, 25], 1.3, 108], ['tapete-de-musgo-ralo', [21, 13.8], 2, 0],
]

const MAR: Pick<Agua, 'cor' | 'corPronta'> = { cor: corProntaDaAgua('mar'), corPronta: 'mar' }
const FUNDO: Readonly<Record<HoraDaCena, NonNullable<MapData['ladoDeFora']>>> = {
  dia: { paisagem: 'marAberto', altura: 'rente', vida: 50, cor: MAR.cor },
  noite: { paisagem: 'marAberto', altura: 'rente', vida: 50, cor: MAR.cor, hora: 'noite' },
}

/** O mapa com a base de transmissão por cima, no andar dado, com o canto em `canto` (em casas). `fimDoMar` = até onde o mar vai; ausente, até a beira do mapa. */
export function comABaseDeTransmissao(map: MapData, piso: number, hora: HoraDaCena, novoId: () => string, canto: Ponto = [0, 0], { fimDoMar }: DeAntesDaCena = {}): CenaFeita {
  const { grid } = map
  const doPiso = piso === 0 ? {} : { piso }
  const px = ([x, y]: Ponto): RegionPoint => ({ x: (canto[0] + x) * grid, y: (canto[1] + y) * grid })
  const [largura, altura] = [Math.max(map.width, canto[0] + LARGURA_DA_CENA), Math.max(map.height, canto[1] + ALTURA_DA_CENA)]

  // No mapa vazio o mar vai da costa até a beira dele, também quando ele é maior que a cena. Entre as coisas do mestre, só até o fim da caixa dela.
  const [fimX, fimY] = fimDoMar === undefined ? [largura - canto[0], altura - canto[1]] : [fimDoMar[0] - canto[0], fimDoMar[1] - canto[1]]
  const mar: Agua = { id: novoId(), tipo: 'mar', ...MAR, reto: true, barra: true, pontos: [...curva(COSTA, PASSOS_DA_COSTA), [COSTA[COSTA.length - 1][0], fimY], [fimX, fimY], [fimX, 0], [0, 0]].map((p) => px([p[0], p[1]])), ...doPiso }
  const floor = CHAOS.flatMap(({ forma, material, borda }): FloorPiece[] => forma === null ? [] : [{ id: novoId(), op: 'add', modifiers: {}, shape: naGrade(forma, grid, canto), ...doPiso, material, ...(borda === undefined ? {} : { borda }) }])

  // O muro é baixo: barra o passo e deixa ver por cima, e a luz do farol passa.
  const muro = MURO.slice(0, -1).map((a, i): Wall => {
    const [de, ate] = [px(a), px(MURO[i + 1])]
    return { id: novoId(), x1: de.x, y1: de.y, x2: ate.x, y2: ate.y, blocksLight: false, blocksMove: true, door: null, thickness: Math.round(GROSSURA_DO_MURO * grid), material: MATERIAL_DO_MURO, ...doPiso }
  })
  const { region, walls } = buildRoomFromDraft(novoId(), [novoId(), novoId(), novoId(), novoId()], px(SALA.de), px(SALA.ate), undefined, undefined, 'Sala de rádio')
  const daSala = walls.map((w): Wall => ({ ...w, material: MATERIAL_DO_MURO, ...doPiso }))
  const comSala = addDoorOnWall(addRoom({ ...map, width: largura, height: altura, walls: [...map.walls, ...muro] }, { ...region, ...doPiso }, daSala), daSala[0].id, px(SALA.porta), LARGURA_DA_PORTA * grid, 'normal')

  const comPecas: MapData = {
    ...comSala,
    floor: [...map.floor, ...floor],
    aguas: [...(map.aguas ?? []), mar],
    props: [...map.props, ...OBJETOS.map((o) => objetoNoMapa(o, grid, piso, novoId, canto))],
    carimbos: [...(map.carimbos ?? []), ...CARIMBOS.map(([tipo, em, casas, giro]): Carimbo => ({ id: novoId(), tipo, ...px(em), tamanho: casas * grid, giro, ...doPiso }))],
  }
  const { map: mobiliada } = mobiliarSala(comPecas, { salaId: region.id, modeloId: 'salaDeRadio', modo: 'somar', vez: SALA.vez }, novoId)
  return comFundoEHora(mobiliada, hora, FUNDO[hora], 'Nesta cena só se anda e se vê no Chão. Para os jogadores verem o mar, deixe "Fora do Chão" livre na página Cena.')
}
