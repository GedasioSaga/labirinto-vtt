/**
 * AS PEÇAS E A MESA DA TABELA (`hostSession.oQueElaViu.test.ts`): uma peça de cada tipo, que a mesa põe num lugar, e outra diferente
 * no mesmo lugar; o roteiro de uma mesa, passo a passo; e tudo o que a jogadora recebe em cada passo.
 */
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { pieceBounds } from '../lib/floorSdf'
import { createEmptyMap } from '../lib/mapFactory'
import { drawingOutline } from '../lib/nevoa/pincelNoChao'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { bytesDe, gravarBits, lerBits, porBit } from '../regras/gas'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encher } from '../regras/caverna/gestos'
import { terrenoDeFabrica } from '../regras/cidade/emVolta/escolhasDoTerreno'
import { ESTILO_DE_FABRICA } from '../regras/cidade/estilo'
import { FABRICA_DO_IMPERIO } from '../regras/cidade/imperio/estilos'
import { gravarQuintal, lerBlocoDoQuintal, type PecaDoQuintal } from '../regras/cidade/blocoDoQuintal'
import { MURALHA_PADRAO, partesDaMuralha, pecasDaMuralha, quedaDaMuralha } from '../regras/cidade/muralha'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from '../regras/cidade/noMapa'
import { MATERIAL_DA_RUA, pecaDaRua } from '../regras/cidade/ruas'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { areaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import { pinturaPorLugar } from '../regras/formaDoTraco/porLugar'
import { curvarParede } from '../regras/paredeCurva/noMapa'
import type { AbismoPintado, BarrancoDoMapa, FloorPiece, FloorShape, MapData, Periodo, RegionPoint, Token, Wall } from '../types/map'
import type { QuadradoAlto } from '../types/mapa/terreno'
import { createHostSession, tableSceneKey, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

export const G = 50
/** Seis casas de visão num mapa de 48 por 24: quem está perto de uma ponta não vê a outra. */
export const RAIO = 6 * G
export const [COLUNAS, LINHAS] = [48, 24]
export type Lugar = readonly [x: number, y: number]

export const pontos = (...lugares: Lugar[]): RegionPoint[] => lugares.map(([x, y]) => ({ x: x * G, y: y * G }))
export const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => pontos([x0, y0], [x1, y0], [x1, y1], [x0, y1])
export const vazio: MapData = { ...createEmptyMap('m', 'Mapa', COLUNAS, LINHAS, G), offFloor: 'free' }
export const ficha = (id: string, [x, y]: Lugar, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
export const muro = (id: string, [x1, y1]: Lugar, [x2, y2]: Lugar, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null, ...extra })

/** As listas do mapa que as peças da tabela enchem. */
type Lista = 'floor' | 'texturas' | 'aguas' | 'regions' | 'walls' | 'drawings' | 'lines' | 'props' | 'neblinaPintada' | 'ambientePintado' | 'penhascos' | 'pocas' | 'carimbos' | 'trilhos' | 'abismos'
export type Pecas = Partial<Pick<MapData, Lista>>
/** O mapa com mais estas peças no fim de cada lista. */
export function comPecas(map: MapData, pecas: Pecas): MapData {
  return {
    ...map,
    ...(pecas.floor === undefined ? {} : { floor: [...map.floor, ...pecas.floor] }),
    ...(pecas.texturas === undefined ? {} : { texturas: [...(map.texturas ?? []), ...pecas.texturas] }),
    ...(pecas.aguas === undefined ? {} : { aguas: [...(map.aguas ?? []), ...pecas.aguas] }),
    ...(pecas.regions === undefined ? {} : { regions: [...map.regions, ...pecas.regions] }),
    ...(pecas.walls === undefined ? {} : { walls: [...map.walls, ...pecas.walls] }),
    ...(pecas.drawings === undefined ? {} : { drawings: [...map.drawings, ...pecas.drawings] }),
    ...(pecas.lines === undefined ? {} : { lines: [...map.lines, ...pecas.lines] }),
    ...(pecas.props === undefined ? {} : { props: [...map.props, ...pecas.props] }),
    ...(pecas.neblinaPintada === undefined ? {} : { neblinaPintada: [...(map.neblinaPintada ?? []), ...pecas.neblinaPintada] }),
    ...(pecas.ambientePintado === undefined ? {} : { ambientePintado: [...(map.ambientePintado ?? []), ...pecas.ambientePintado] }),
    ...(pecas.penhascos === undefined ? {} : { penhascos: [...(map.penhascos ?? []), ...pecas.penhascos] }),
    ...(pecas.pocas === undefined ? {} : { pocas: [...(map.pocas ?? []), ...pecas.pocas] }),
    ...(pecas.carimbos === undefined ? {} : { carimbos: [...(map.carimbos ?? []), ...pecas.carimbos] }),
    ...(pecas.trilhos === undefined ? {} : { trilhos: [...(map.trilhos ?? []), ...pecas.trilhos] }),
    ...(pecas.abismos === undefined ? {} : { abismos: [...(map.abismos ?? []), ...pecas.abismos] }),
  }
}

/** Uma peça de três casas por duas em volta deste lugar. `outra`: a mesma peça depois de o mestre mexer nela. */
export interface Molde {
  id: string
  em: Lugar
  outra: boolean
  /** De que coluna a que coluna, no lugar das três casas. */
  vao?: readonly [x0: number, x1: number]
}
type Montar = (map: MapData, molde: Molde) => MapData
const peca = (monta: (molde: Molde) => Pecas): Montar => (map, molde) => comPecas(map, monta(molde))
/** A mudada é mais curta. */
const vaoDe = ({ em: [x], outra, vao }: Molde): readonly [number, number] => vao ?? [x - 1.5, x + (outra ? 0.5 : 1.5)]
const corpo = (molde: Molde): RegionPoint[] => caixa(vaoDe(molde)[0], molde.em[1] - 1, vaoDe(molde)[1], molde.em[1] + 1)
/** Um ponto por casa, como a mão do mestre risca. */
const risco = (molde: Molde): RegionPoint[] => {
  const [[de, ate], y] = [vaoDe(molde), molde.em[1]]
  return pontos(...Array.from({ length: Math.ceil(ate - de) }, (_, i): Lugar => [de + i, y]), [ate, y])
}
/** As pinceladas que enchem a peça, como o mestre pinta uma área: baixa, que o pincel da área grande é maior. */
const emArea = (m: Molde): { pontos: RegionPoint[]; raio: number }[] => {
  const [[de, ate], y] = [vaoDe(m), m.em[1]]
  const area = areaDoTraco('retangulo', [[de, y - 0.6], [ate, y + 0.6]], { tamanho: 1 })
  return area === null ? [] : pinturaPorLugar(area, [], G).deFora.map((p) => ({ pontos: pontos(...p.pontos), raio: p.raio * G }))
}
/** A beira da água é uma curva só, de ponto a ponto: com um ponto por casa, o que muda numa ponta não mexe na outra. */
const margem = (molde: Molde): RegionPoint[] => {
  const naAltura = (dy: number): RegionPoint[] => risco({ ...molde, em: [molde.em[0], molde.em[1] + dy] })
  return [...naAltura(-1), ...naAltura(1).reverse()]
}
const retangulo = (molde: Molde): FloorShape => {
  const [de, ate] = vaoDe(molde)
  return { kind: 'rect', cx: ((de + ate) / 2) * G, cy: molde.em[1] * G, w: (ate - de) * G, h: 2 * G }
}
const piso = (monta: (molde: Molde) => Omit<FloorPiece, 'id' | 'op' | 'modifiers'> & Partial<Pick<FloorPiece, 'modifiers'>>): Montar =>
  peca((m) => ({ floor: [{ id: m.id, op: 'add', modifiers: {}, fillColor: '#884400', ...monta(m) }] }))
const emBlocos = (m: Molde): FloorShape => ({ kind: 'blocos', cell: G, cells: casasDe(m).map(([col, row]) => ({ col, row })) })
/** As casas em que a peça está, em duas linhas. */
const casasDe = (molde: Molde): Lugar[] => {
  const [[de, ate], y] = [vaoDe(molde).map(Math.round), Math.floor(molde.em[1])]
  return Array.from({ length: ate - de }, (_, i) => de + i).flatMap((x): Lugar[] => [[x, y - 1], [x, y]])
}
/** O pincel não pinta duas vezes a mesma casa. */
const aindaNao = (molde: Molde, pintadas: readonly { x: number; y: number }[]): { x: number; y: number }[] =>
  casasDe(molde).filter(([x, y]) => !pintadas.some((q) => q.x === x && q.y === y)).map(([x, y]) => ({ x, y }))
const redondo = (molde: Molde): { cx: number; cy: number; meia: number } => {
  const [de, ate] = vaoDe(molde)
  return { cx: ((de + ate) / 2) * G, cy: molde.em[1] * G, meia: ((ate - de) / 2) * G }
}
const DESENHO = { color: '#112233', width: 2, filled: true, fillAlpha: 1 }
const DO_PINCEL = { quadrado: G, origem: { x: 0, y: 0 } }
const barrancoDe = ({ barranco }: MapData): BarrancoDoMapa => barranco ?? { ...DO_PINCEL, riscos: [], quadrados: [], rampas: [] }
const cavadoEm = ({ abismoPintado }: MapData): AbismoPintado => abismoPintado ?? { ...DO_PINCEL, quadrados: [] }
const cidadeLisa = (map: MapData): MapData => ({ ...map, cidade: map.cidade ?? { grade: G, proximo: 1, bairros: [], casas: [], quintal: [] } })
const sala = (molde: Molde, teto: boolean): Pecas => {
  const [a, , c] = corpo(molde)
  const { region, walls } = buildRoomFromDraft(molde.id, [`${molde.id}-n`, `${molde.id}-l`, `${molde.id}-s`, `${molde.id}-o`], a, c, undefined, undefined, `Sala ${molde.id}`)
  return { regions: [{ ...region, room: { shape: 'rect', name: `Sala ${molde.id}`, ...(teto ? { roof: true } : {}) } }], walls }
}

/** A força das ruas acesas da mesa que as tem. */
const RUAS_ACESAS = 0.7
/** A casa da cidade, em px: com ela o templo tem duas casas do mapa por três. */
const CASA_DA_CIDADE = 4
const cidadeDe = ({ cidade }: MapData, grade = CASA_DA_CIDADE): NonNullable<MapData['cidade']> =>
  cidade ?? { grade, proximo: 1, bairros: [], casas: [], quintal: [], imperio: FABRICA_DO_IMPERIO, monumentos: [], aquedutos: [], obras: [] }

function comMonumento(map: MapData, qual: 'templo' | 'biblioteca', [x, y]: Lugar): MapData {
  const { grade } = cidadeDe(map)
  return comACidade(map, contaDoGesto(cenaDoMapa(map), { tipo: 'porMonumento', qual, em: [(x * G) / grade, (y * G) / grade] }))
}
/** Um muro da cidade de longe a longe, na linha do meio do mapa, com ou sem a passagem que uma rua abre nele. */
export function muroComPassagem(tem: boolean): MapData {
  const rua: FloorPiece = { id: 'r', op: 'add', modifiers: {}, rua: true, soPintura: true, material: 'paralelepipedo', shape: { kind: 'corridor', points: pontos([12, 10.5], [12, 13.5]).map((p) => ({ ...p, width: 1.5 * G })) } }
  const naCidade = cidadeLisa(tem ? comPecas(vazio, { floor: [rua] }) : vazio)
  const gesto = gestoNoMapa(naCidade, { tipo: 'puxarMuralha', traco: [[3, 12], [22, 12]], medidas: { ...MURALHA_PADRAO, largura: 1.5 } })
  if (gesto === null) throw new Error('o muro não coube')
  return { ...comACidade(naCidade, contaDoGesto(cenaDoMapa(naCidade), gesto)), floor: [] }
}
/** Um monumento de dez casas do mapa por quinze, do qual ela só vê um lado de cada vez, e o mesmo mapa sem ele. */
export function monumentoGrande(qual: 'templo' | 'biblioteca', em: Lugar): { com: MapData; sem: MapData } {
  const sem: MapData = { ...vazio, cidade: cidadeDe(vazio, 20) }
  return { com: comMonumento(sem, qual, em), sem }
}
/** A mesma cidade com outras cores, outras luzes, nas janelas e nas ruas, e outro império. */
export const comOutraCara = (map: MapData): MapData => ({ ...map, cidade: { ...cidadeDe(map), estilo: ESTILO_DE_FABRICA, luzes: 0.8, ruasAcesas: 0.3, imperio: { ...FABRICA_DO_IMPERIO, estilo: 'deserto' } } })

/** Uma rua da cidade de uma ponta à outra, com o que mais ela tiver. */
function comRua(map: MapData, m: Molde, extra: Pick<FloorPiece, 'largo' | 'obra'>): MapData {
  const naCidade = risco(m).map(({ x, y }): readonly [number, number] => [x / CASA_DA_CIDADE, y / CASA_DA_CIDADE])
  const rua = pecaDaRua(m.id, naCidade, 8, MATERIAL_DA_RUA, CASA_DA_CIDADE)
  if (rua === null) throw new Error('esperava a rua')
  const cidade = cidadeDe(map)
  return { ...comPecas(map, { floor: [{ ...rua, rua: true, ...extra }] }), cidade: { ...cidade, proximo: cidade.proximo + 1 } }
}

export const TIPOS = {
  'chão': peca((m) => ({ floor: [{ id: m.id, op: 'add', modifiers: {}, shape: retangulo(m), fillColor: '#884400' }] })),
  plataforma: peca((m) => ({ floor: [{ id: m.id, op: 'add', modifiers: {}, shape: retangulo(m), flutua: { cara: 'ferro', altura: 60 }, material: 'ferro-rebitado-latao' }] })),
  ponte: peca((m) => ({ floor: [{ id: m.id, op: 'add', modifiers: {}, shape: { kind: 'corridor', points: risco(m).map((p) => ({ ...p, width: 1.5 * G })) }, flutua: { cara: 'ponte' } }] })),
  tinta: peca((m) => ({ texturas: [{ id: m.id, tipo: 'pincel', textura: 'grama', forca: 1, raio: G / 2, pontos: risco(m) }] })),
  balde: peca((m) => ({ texturas: [{ id: m.id, tipo: 'balde', textura: 'grama', forca: 1, alvo: { tipo: 'area', pontos: corpo(m) } }] })),
  'tinta em área': peca((m) => ({ texturas: emArea(m).map((p) => ({ id: m.id, tipo: 'pincel', textura: 'grama', forca: 1, ...p })) })),
  'neblina em área': peca((m) => ({ neblinaPintada: emArea(m).map((p) => ({ id: m.id, tipo: 'pincel', forca: 1, ...p })) })),
  'ambiente em área': peca((m) => ({ ambientePintado: emArea(m).map((p) => ({ id: m.id, tipo: 'pincel', efeito: 'neve', forca: 1, ...p })) })),
  lago: peca((m) => ({ aguas: [{ id: m.id, tipo: 'lago', pontos: margem(m), cor: '#3a7ca5' }] })),
  'lago recolorido': peca((m) => ({ aguas: [{ id: m.id, tipo: 'lago', pontos: margem({ ...m, outra: false }), cor: m.outra ? '#224411' : '#3a7ca5' }] })),
  rio: peca((m) => ({ aguas: [{ id: m.id, tipo: 'rio', pontos: risco(m), cor: '#3a7ca5', largura: 1 }] })),
  lava: peca((m) => ({ aguas: [{ id: m.id, tipo: 'lago', pontos: margem(m), cor: '#dd4411', liquido: 'lava' }] })),
  sala: peca((m) => sala(m, false)),
  parede: peca((m) => ({ walls: [muro(m.id, [vaoDe(m)[0], m.em[1]], [vaoDe(m)[1], m.em[1]])] })),
  desenho: peca((m) => ({ drawings: [{ id: m.id, kind: 'polygon', points: corpo(m), color: '#112233', width: 2, filled: true, fillAlpha: 1 }] })),
  curva: peca((m) => ({ drawings: [{ id: m.id, kind: 'curve', points: risco(m).map((p, i) => ({ x: p.x, y: p.y + (i % 2) * 0.4 * G })), color: '#112233', width: 4 }] })),
  linha: peca((m) => ({ lines: [{ id: m.id, points: risco(m), closed: false, dotted: false, color: '#332211', width: 4 }] })),
  relevo: (map, molde) => {
    const [{ id, em: [, y] }, [de, ate]] = [molde, vaoDe(molde)]
    const antes = map.alturas?.[0] ?? { grade: G, proximo: 1, formas: [], cara: CARA_PADRAO }
    const celulas = gravarMancha(Array.from({ length: Math.round((ate - de) * 2) }, (_, i) => Array.from({ length: 4 }, (_v, j) => celula(Math.round(de * 2) + i, Math.round(y * 2) - 2 + j))).flat())
    return celulas === null ? map : { ...map, alturas: [{ ...antes, proximo: antes.proximo + 1, formas: [...antes.formas, { id, tipo: 'pincel', sobe: 1, celulas }] }] }
  },
  caverna: (map, { em: [x, y], outra }) =>
    comOGesto(map, 0, encher(cenaDaCaverna(map, 0, { casca: 1, irregular: 0 }), [[x - 1, y], [x + (outra ? 0 : 1), y]], 1), { grao: 3, aparencia: APARENCIA_PADRAO }),
  // Fechada, no meio do campo: o salão e a casca de rocha em volta.
  'caverna cavada': (map, { em: [x, y], outra }) =>
    comOGesto(map, 0, cavar(cenaDaCaverna(map, 0, { casca: 1, irregular: 0 }), [[x - 1, y], [x + (outra ? 0 : 1), y]], 2), { grao: 3, aparencia: APARENCIA_PADRAO }),
  'móvel': peca((m) => ({ props: [{ id: m.id, src: '', x: m.em[0] * G, y: m.em[1] * G, width: 2 * G, height: G, linkedMapPath: null, mobilia: 'mesa', ...(m.outra ? { rotation: 90 } : {}) }] })),
  telhado: peca((m) => sala(m, true)),
  neblina: peca((m) => ({ neblinaPintada: [{ id: m.id, tipo: 'pincel', forca: 1, raio: G / 2, pontos: risco(m) }] })),
  ambiente: peca((m) => ({ ambientePintado: [{ id: m.id, tipo: 'pincel', efeito: 'neve', forca: 1, raio: G / 2, pontos: risco(m) }] })),
  penhasco: peca((m) => ({ penhascos: [{ id: m.id, modo: 'riscar', raio: G / 2, pontos: risco(m) }] })),
  'poça': peca((m) => ({ pocas: [{ id: m.id, x: m.em[0] * G, y: m.em[1] * G, raio: m.outra ? 0.6 : 1.2, liquido: 'agua' }] })),
  'gás': (map, molde) => {
    const [y, [de, ate]] = [molde.em[1], vaoDe(molde)]
    const antes = map.gas?.gases[0]?.casas[0]?.bits
    const bits = antes === undefined ? new Uint8Array(bytesDe(COLUNAS * LINHAS)) : lerBits(antes, COLUNAS * LINHAS)
    for (let c = Math.floor(de); c < ate; c += 1) for (let l = Math.floor(y - 1); l < y + 1; l += 1) porBit(bits, l * COLUNAS + c, true)
    return { ...map, gas: { casa: G, colunas: COLUNAS, linhas: LINHAS, gases: [{ id: 'gas', cor: '#8fa27a', casas: [{ piso: 0, bits: gravarBits(bits) }] }] } }
  },
  carimbo: peca((m) => ({ carimbos: [{ id: m.id, tipo: 'pinheiro', x: m.em[0] * G, y: m.em[1] * G, tamanho: m.outra ? G : 2 * G, giro: 0 }] })),
  trilho: peca((m) => ({ trilhos: [{ id: m.id, tipo: 'carga', bitola: 1, pontos: risco(m) }] })),
  abismo: peca((m) => ({ abismos: [{ id: m.id, pontos: corpo(m) }] })),
  monumento: (map, { em, outra }) => comMonumento({ ...map, cidade: cidadeDe(map) }, outra ? 'biblioteca' : 'templo', em),
  'terreno da cidade': (map, m) => ({
    ...comPecas(map, { floor: [{ id: m.id, op: 'add', modifiers: {}, shape: retangulo({ ...m, outra: false }), material: m.outra ? 'areia-do-deserto' : 'areia-de-ferro' }] }),
    cidade: { ...cidadeDe(map), terreno: terrenoDeFabrica(m.outra ? 'deserto' : 'ferro') },
  }),
  'campo da cidade': (map, m) => ({
    ...comPecas(map, { floor: [{ id: m.id, op: 'add', modifiers: {}, shape: retangulo({ ...m, outra: false }), material: m.outra ? 'pantano-em-volta' : 'neve-em-volta' }] }),
    cidade: { ...cidadeDe(map), terreno: terrenoDeFabrica(m.outra ? 'pantano' : 'neve') },
  }),
  'muralha em degrau': (map, m) => {
    const cidade = cidadeDe(map)
    const naCidade = ([x, y]: Lugar): Lugar => [(x * G) / CASA_DA_CIDADE, (y * G) / CASA_DA_CIDADE]
    const [x, y] = m.em
    // De uma coluna a outra é a divisa entre dois degraus; sozinha, a volta do de cima.
    const p: Lugar[] = m.vao === undefined ? [[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1]] : m.vao.map((coluna): Lugar => [coluna, y])
    const traco = { id: cidade.proximo, p: p.map(naCidade), fechada: m.vao === undefined, ...MURALHA_PADRAO, degrau: m.outra ? 4 : 9 }
    return { ...map, cidade: { ...cidade, proximo: cidade.proximo + 1, muralhas: [...(cidade.muralhas ?? []), { ...traco, portoes: [], pecas: pecasDaMuralha(partesDaMuralha(traco, []), traco.largura, quedaDaMuralha(traco)) }] } }
  },
  'parque da cidade': (map, m) => comRua(map, m, { largo: m.outra ? 'praca' : 'parque' }),
  'ponte com torres': (map, m) => comRua(map, m, { obra: { trechos: [[m.outra ? 'pedra' : 'torres', 0, 200]] } }),
  'rua acesa': (map, m) => {
    const acesa = comRua(map, m, {})
    return { ...acesa, cidade: { ...cidadeDe(acesa), ruasAcesas: RUAS_ACESAS } }
  },
  'chão girado': piso((m) => ({ shape: retangulo(m), rotation: 10 })),
  'chão redondo': piso((m) => ({ shape: { kind: 'ellipse', cx: redondo(m).cx, cy: redondo(m).cy, rx: redondo(m).meia, ry: G } })),
  // De bico para cima: dos lados, o de seis lados só chega a esta parte do raio.
  'chão polígono': piso((m) => ({ shape: { kind: 'polygon', cx: redondo(m).cx, cy: redondo(m).cy, radius: redondo(m).meia / Math.cos(Math.PI / 6), sides: 6 } })),
  'chão torto': piso((m) => {
    const [[de, ate], y] = [vaoDe(m), m.em[1]]
    return { shape: { kind: 'poly', points: pontos([de, y - 1], [ate, y - 0.6], [ate - 0.1, y + 1], [de, y + 0.8]) } }
  }),
  'chão de borda irregular': piso((m) => ({ shape: retangulo(m), modifiers: { rounding: 20, noise: { amplitude: 4, scale: 40, seed: 3 } } })),
  'chão de blocos': piso((m) => ({ shape: emBlocos(m) })),
  'desenho redondo': peca((m) => ({ drawings: [{ id: m.id, kind: 'circle', cx: redondo(m).cx, cy: redondo(m).cy, radius: redondo(m).meia, ...DESENHO }] })),
  'desenho em retângulo': peca((m) => ({ drawings: [{ id: m.id, kind: 'rect', x: vaoDe(m)[0] * G, y: (m.em[1] - 1) * G, w: (vaoDe(m)[1] - vaoDe(m)[0]) * G, h: 2 * G, ...DESENHO }] })),
  'desenho à mão': peca((m) => ({ drawings: [{ id: m.id, kind: 'freehand', points: risco(m), color: '#112233', width: 2 }] })),
  'parede curva': (map, m) => curvarParede(comPecas(map, { walls: [muro(m.id, [vaoDe(m)[0], m.em[1]], [vaoDe(m)[1], m.em[1]])] }), m.id, [{ x: redondo(m).cx, y: (m.em[1] - 1.5) * G }]),
  barranco: (map, m) => ({ ...map, barranco: { ...barrancoDe(map), riscos: [...barrancoDe(map).riscos, { id: m.id, lado: 1, pontos: risco(m) }] } }),
  'barranco pintado': (map, m) => ({ ...map, barranco: { ...barrancoDe(map), quadrados: [...barrancoDe(map).quadrados, ...aindaNao(m, barrancoDe(map).quadrados).map((q): QuadradoAlto => ({ ...q, alturas: ['medio'] }))] } }),
  'abismo pintado': (map, m) => ({ ...map, abismoPintado: { ...cavadoEm(map), quadrados: [...cavadoEm(map).quadrados, ...aindaNao(m, cavadoEm(map).quadrados)] } }),
  muralha: (map, m) => {
    // Com as torres das pontas, o muro mais curto que o gesto levanta.
    const [x0, x1] = m.vao ?? [m.em[0] - 3, m.em[0] + (m.outra ? 2.5 : 3)]
    const naCidade = cidadeLisa(map)
    const gesto = gestoNoMapa(naCidade, { tipo: 'puxarMuralha', traco: [[x0, m.em[1]], [x1, m.em[1]]], medidas: { ...MURALHA_PADRAO, largura: 1.5 } })
    return gesto === null ? naCidade : comACidade(naCidade, contaDoGesto(cenaDoMapa(naCidade), gesto))
  },
  'rua da cidade': (map, m) => {
    const y = m.em[1]
    const rua: FloorPiece = { id: m.id, op: 'add', modifiers: {}, rua: true, soPintura: true, material: 'paralelepipedo', shape: { kind: 'corridor', points: pontos([vaoDe(m)[0], y], [vaoDe(m)[1], y]).map((p) => ({ ...p, width: 1.5 * G })) } }
    return comPecas(cidadeLisa(map), { floor: [rua] })
  },
  'bosque da cidade': (map, m) => ({
    ...map,
    cidade: { ...cidadeDe(map), quintal: gravarQuintal([...cidadeDe(map).quintal.flatMap(lerBlocoDoQuintal), ...(m.outra ? [-1, 0] : [-1, 0, 1]).map((d): PecaDoQuintal => ({ tipo: 'objeto', peca: 'copa0', x: ((m.em[0] + d) * G) / CASA_DA_CIDADE, y: (m.em[1] * G) / CASA_DA_CIDADE, giro: 0, tam: 3 }))]) },
  }),
  porta: peca((m) => ({ walls: [muro(m.id, [m.em[0] - 1, m.em[1]], [m.em[0] + 1, m.em[1]], { door: { open: m.outra, locked: false, kind: 'normal' } })] })),
  escada: (map, m) => ({
    ...map,
    stairs: [...map.stairs, { id: m.id, shape: 'straight', direction: 'up', segments: [{ x1: (m.em[0] - 1) * G, y1: m.em[1] * G, x2: (m.em[0] + (m.outra ? 0.5 : 1)) * G, y2: m.em[1] * G }], stepWidth: G }],
  }),
  marcador: (map, m) => ({ ...map, markers: [...map.markers, { id: m.id, cx: m.em[0] * G, cy: m.em[1] * G, w: G, h: G, rotation: 0, color: m.outra ? '#ff0000' : '#00ff00' }] }),
  luz: (map, m) => ({ ...map, lights: [...map.lights, { id: m.id, x: m.em[0] * G, y: m.em[1] * G, radius: 3 * G, color: m.outra ? '#ff0000' : '#ffeeaa', intensity: 0.8 }] }),
} satisfies Record<string, Montar>
export type Tipo = keyof typeof TIPOS
/** As que vão de uma coluna a outra. */
export const COMPRIDAS: ReadonlySet<Tipo> = new Set<Tipo>([
  'chão', 'plataforma', 'ponte', 'tinta', 'tinta em área', 'neblina em área', 'ambiente em área', 'balde', 'lago', 'lago recolorido', 'rio', 'lava', 'sala', 'parede', 'desenho', 'curva', 'linha', 'relevo', 'telhado', 'neblina', 'ambiente', 'penhasco', 'gás', 'trilho', 'abismo', 'terreno da cidade', 'campo da cidade',
  'chão girado', 'chão redondo', 'chão polígono', 'chão torto', 'chão de borda irregular', 'chão de blocos', 'desenho redondo', 'desenho em retângulo', 'desenho à mão', 'parede curva', 'barranco', 'barranco pintado', 'abismo pintado', 'muralha', 'muralha em degrau', 'rua da cidade', 'parque da cidade', 'ponte com torres', 'rua acesa',
])
/** Mais curta, a peça é outra também na ponta de cá: a inclinação, a curva e o passo das torres saem do tamanho dela. */
export const PELO_TAMANHO: ReadonlySet<Tipo> = new Set<Tipo>(['chão girado', 'chão redondo', 'chão polígono', 'chão torto', 'desenho redondo', 'parede curva', 'muralha', 'muralha em degrau'])
/** As pintadas por área: o pincel que as enche é outro em cada tamanho. */
export const EM_AREA: ReadonlySet<Tipo> = new Set<Tipo>(['tinta em área', 'neblina em área', 'ambiente em área'])
/** As que o mestre desenha ponto a ponto. */
export const DE_PONTOS: ReadonlySet<Tipo> = new Set<Tipo>(['balde', 'desenho', 'abismo', 'chão torto'])
/** A cidade é sempre do térreo. */
export const SO_NO_TERREO: ReadonlySet<Tipo> = new Set<Tipo>(['monumento', 'muralha', 'muralha em degrau', 'bosque da cidade'])
export const NOMES_DOS_TIPOS = Object.keys(TIPOS).filter((nome): nome is Tipo => nome in TIPOS)
export const por = (tipo: Tipo, map: MapData, id: string, em: Lugar, outra = false, vao?: Molde['vao']): MapData => TIPOS[tipo](map, { id, em, outra, vao })

/** De quanto é o dente, em casas: mais do que a folga com que uma forma só encosta no lugar. */
const DENTE = 0.9
/** O contorno com um dente no lugar do terceiro vértice, o canto de baixo e do fim. */
function dentado(contorno: readonly RegionPoint[]): RegionPoint[] {
  const [a, antes, canto, depois] = contorno
  const [vindo, indo] = [antes, depois].map((p): RegionPoint => {
    const parte = (DENTE * G) / Math.hypot(p.x - canto.x, p.y - canto.y)
    return { x: canto.x + (p.x - canto.x) * parte, y: canto.y + (p.y - canto.y) * parte }
  })
  return [a, antes, vindo, { x: vindo.x + indo.x - canto.x, y: vindo.y + indo.y - canto.y }, indo, depois]
}
/** As peças de `DE_PONTOS` deste mapa com outro canto. */
export const comDente = (map: MapData): MapData => ({
  ...map,
  drawings: map.drawings.map((d) => (d.kind === 'polygon' ? { ...d, points: dentado(d.points) } : d)),
  floor: map.floor.map((f) => (f.shape.kind === 'poly' ? { ...f, shape: { ...f.shape, points: dentado(f.shape.points) } } : f)),
  ...(map.abismos === undefined ? {} : { abismos: map.abismos.map((a) => ({ ...a, pontos: dentado(a.pontos) })) }),
  ...(map.texturas === undefined ? {} : { texturas: map.texturas.map((x) => (x.tipo === 'balde' && x.alvo.tipo === 'area' ? { ...x, alvo: { ...x.alvo, pontos: dentado(x.alvo.pontos) } } : x)) }),
})

/** O mapa sem peça nenhuma. O das peças da cidade já tem a cidade em que elas ficam. */
export function semNada(tipo: Tipo): MapData {
  if (tipo === 'muralha' || tipo === 'rua da cidade') return cidadeLisa(vazio)
  if (tipo === 'bosque da cidade') return { ...vazio, cidade: cidadeDe(vazio) }
  if (tipo === 'rua acesa') return { ...vazio, cidade: { ...cidadeDe(vazio), ruasAcesas: RUAS_ACESAS } }
  return tipo === 'monumento' || tipo === 'muralha em degrau' || tipo === 'parque da cidade' || tipo === 'ponte com torres' ? { ...vazio, cidade: cidadeDe(vazio) } : vazio
}

/** Os lugares do chão, dos desenhos e do muro desta tela que ficam nesta caixa, em casas. */
export function lugaresNaCaixa({ floor, drawings, casasVistas }: MapData, x0: number, y0: number, x1: number, y1: number): Lugar[] {
  const lugares = (casasVistas ?? []).map(({ c: [x, y] }): Lugar => [x, y])
  for (const { shape } of floor) if (shape.kind === 'poly') lugares.push(...shape.points.map((p): Lugar => [p.x / G, p.y / G]))
  for (const d of drawings) if (d.kind === 'polygon') lugares.push(...d.points.map((p): Lugar => [p.x / G, p.y / G]))
  return lugares.filter(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1)
}

/** Até que coluna vão o chão, os desenhos, as paredes e o muro desta tela. */
export function ultimaColuna({ floor, drawings, walls, casasVistas = [], gradeDasCasas = G }: MapData): number {
  const colunas = [...floor.map((f) => pieceBounds(f).maxX), ...drawings.flatMap((d) => (d.kind === 'text' ? [] : drawingOutline(d).points.map((p) => p.x))), ...walls.flatMap((w) => [w.x1, w.x2]), ...casasVistas.map(({ c: [x] }) => x * gradeDasCasas)]
  return Math.max(0, ...colunas.map((x) => x / G))
}

/** O mapa com tudo o que há nele num piso de cima. */
export function noPiso(map: MapData, piso: number): MapData {
  const la = <T extends object>(lista: readonly T[]): (T & { piso: number })[] => lista.map((item) => ({ ...item, piso }))
  return {
    ...map,
    floor: la(map.floor),
    regions: la(map.regions),
    walls: la(map.walls),
    drawings: la(map.drawings),
    lines: la(map.lines),
    props: la(map.props),
    stairs: la(map.stairs),
    ...(map.texturas === undefined ? {} : { texturas: la(map.texturas) }),
    ...(map.aguas === undefined ? {} : { aguas: la(map.aguas) }),
    ...(map.neblinaPintada === undefined ? {} : { neblinaPintada: la(map.neblinaPintada) }),
    ...(map.ambientePintado === undefined ? {} : { ambientePintado: la(map.ambientePintado) }),
    ...(map.penhascos === undefined ? {} : { penhascos: la(map.penhascos) }),
    ...(map.pocas === undefined ? {} : { pocas: la(map.pocas) }),
    ...(map.carimbos === undefined ? {} : { carimbos: la(map.carimbos) }),
    ...(map.trilhos === undefined ? {} : { trilhos: la(map.trilhos) }),
    ...(map.abismos === undefined ? {} : { abismos: la(map.abismos) }),
    lights: la(map.lights),
    markers: la(map.markers),
    ...(map.barranco === undefined ? {} : { barranco: { ...map.barranco, riscos: la(map.barranco.riscos), quadrados: la(map.barranco.quadrados) } }),
    ...(map.abismoPintado === undefined ? {} : { abismoPintado: { ...map.abismoPintado, quadrados: la(map.abismoPintado.quadrados) } }),
    ...(map.alturas === undefined ? {} : { alturas: la(map.alturas) }),
    ...(map.cavernas === undefined ? {} : { cavernas: la(map.cavernas) }),
    ...(map.gas === undefined ? {} : { gas: { ...map.gas, gases: map.gas.gases.map((g) => ({ ...g, casas: la(g.casas) })) } }),
  }
}

/** Até quanto do lado, em px, o vértice ainda está na reta dos vizinhos. */
const NA_RETA_PX = 1e-6
/** A visão é comparada pela forma: o anel sem o ponto igual ao de antes nem o que está na reta entre os vizinhos. */
function soAForma(anel: readonly RegionPoint[]): RegionPoint[] {
  const pontas = anel.filter((p, i) => i === 0 || p.x !== anel[i - 1].x || p.y !== anel[i - 1].y)
  return pontas.filter((p, i) => {
    const [a, b] = [pontas[(i + pontas.length - 1) % pontas.length], pontas[(i + 1) % pontas.length]]
    const [ux, uy, vx, vy] = [p.x - a.x, p.y - a.y, b.x - p.x, b.y - p.y]
    return ux * vx + uy * vy <= 0 || Math.abs(ux * vy - uy * vx) > NA_RETA_PX * Math.hypot(b.x - a.x, b.y - a.y)
  })
}

/** Um passo da mesa: o mapa de agora e onde cada jogadora está. */
export interface Passo {
  map: MapData
  ana: Lugar
  /** O piso em que a Ana está. */
  piso?: number
  bia?: Lugar
  /** O andar que se vê pela abertura do chão deste. */
  embaixo?: MapData
  /** A Ana recarrega a página antes deste passo. */
  volta?: true
  /** Aonde ela tenta ir depois de receber a tela, daí mesmo e uma tentativa de cada vez. */
  anda?: readonly Lugar[]
}
export interface Recebido {
  /** O que ela recebeu em cada passo. */
  passos: string[]
  /** A tela dela no fim. */
  tela: MapData
}

const CHAVE_DA_TV = 'chave-da-tv-desta-mesa-de-teste-0123456789'

/** Tudo o que a Ana (ou a TV da mesa) recebe enquanto a mesa passa por estes passos, com cada id sorteado trocado pela ordem em que apareceu. */
export function recebe(passos: readonly Passo[], periodo: Periodo | null = null, quem: 'ana' | 'tv' = 'ana'): Recebido {
  let n = 0
  const mapas = passos.map(({ map, ana, piso, bia, embaixo }): HostWorld => ({
    open: { sceneId: 'cena', name: 'Cena', map: { ...map, tokens: [...map.tokens, ficha('ana', ana, piso === undefined ? {} : { piso }), ...(bia === undefined ? [] : [ficha('bia', bia)])] } },
    background: embaixo === undefined ? [] : [{ sceneId: 'embaixo', name: 'Embaixo', map: embaixo }],
  }))
  const s = createHostSession({ code: 'VIU123', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9, getPeriodo: () => periodo, tableKey: CHAVE_DA_TV })
  let voltar = ''
  let conexao: string = quem
  const entrar = (cliente: string, nome: string, map: HostWorld, resume?: string): HostMessage[] => {
    const mensagens = s.handleMessage(cliente, { type: 'join', code: 'VIU123', name: nome, ...(resume === undefined ? {} : { resume }) }, map).outbound
    const welcome = mensagens.map((o) => o.msg).find((m) => m.type === 'welcome')
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    if (resume === undefined) s.assignToken(welcome.playerId, nome)
    if (nome === 'ana') voltar = welcome.resumeToken
    return mensagens.filter((o) => o.clientId === cliente).map((o) => o.msg)
  }
  entrar('ana', 'ana', mapas[0])
  if (passos.some((p) => p.bia !== undefined)) entrar('bia', 'bia', mapas[0])
  if (quem === 'tv') {
    s.handleMessage('tv', { type: 'join', code: 'VIU123', name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, mapas[0])
    s.setTableScene(tableSceneKey(mapas[0].open))
  }
  const nomes = new Map<string, string>()
  let tela: MapData | undefined
  const falas = mapas.map((map, i) => {
    const mensagens: HostMessage[] = []
    if (passos[i].volta) {
      s.disconnect(conexao)
      conexao = `ana-${i}`
      mensagens.push(...entrar(conexao, 'ana', map, voltar))
    }
    mensagens.push(...s.broadcast(map).outbound.filter((o) => o.clientId === conexao).map((o) => o.msg))
    for (const m of mensagens) if (m.type === 'snapshot') tela = m.map
    for (const [k, [x, y]] of (passos[i].anda ?? []).entries()) {
      const pedido = { type: 'token.move', reqId: `anda-${i}-${k}`, tokenId: 'ana', x: x * G, y: y * G }
      mensagens.push(...s.handleMessage(conexao, pedido, map).outbound.filter((o) => o.clientId === conexao).map((o) => o.msg))
    }
    return JSON.stringify(mensagens.map((m) => (m.type === 'snapshot' ? { ...m, vision: m.vision.map(soAForma) } : m))).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => {
      const nome = nomes.get(id) ?? `trecho-${nomes.size}`
      nomes.set(id, nome)
      return nome
    })
  })
  if (tela === undefined) throw new Error('esperava snapshot')
  return { passos: falas, tela }
}
