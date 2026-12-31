/**
 * AS CENAS PRONTAS DO RELEVO: os mesmos gestos do mestre, em fila. O que está aqui, ele também faz à mão. A cena entra por cima do
 * que existe e nada sai; o mapa só cresce, e só se for menor que ela. Pura.
 */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { VIVA_DE_FABRICA } from '../../lib/agua/viva'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { comPiso } from '../../lib/pisos'
import type { FloorPiece, MapData, Prop, TipoMobilia, Wall } from '../../types/map'
import type { MaterialDoRelevo } from '../../types/mapa/relevo'
import type { CaraDaAgua } from '../caverna/aguaDaCaverna'
import type { Ponto } from '../cidade/contas'
import { relevoDoAndar } from './dePe'
import { passarPincel, pintar, porLago, porMontanha, porPassagem, porPenhasco, porRio, type AguaDoGesto, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import { PEDRA_NO, podeTerEnfeite } from './lugarDosEnfeites'
import { malhaDoPiso } from './malha'
import { CARA_PADRAO } from './medidas'
import { alturasDoAndar, celulasOcupadas, cenaDoRelevo, comABase, comACaraDoRelevo, comOGestoNoRelevo, type RelevoNoMapa } from './noMapa'
import { plantasDaCara, type PlantasDoRelevo } from './plantas'

/** `novoId`: a água que nasce com o rio e o lago é do mapa, e duas cenas postas não podem ter a mesma. */
type Gesto = (cena: CenaDoRelevo, novoId: () => string) => FeitoNoRelevo

/** Um objeto da cena, em quadrados a partir do meio do andar mais alto. */
interface ObjetoDaCena {
  readonly tipo: TipoMobilia
  readonly x: number
  readonly y: number
  readonly giro?: number
}

export interface CenaPronta {
  readonly id: string
  readonly nome: string
  readonly dica: string
  readonly largura: number
  readonly altura: number
  readonly gestos: readonly Gesto[]
  /** O chão do piso que ainda não tem um. Ausente = grama. */
  readonly base?: MaterialDoRelevo
  /** Névoa nos andares de baixo, só no piso que ainda não tinha relevo. */
  readonly nevoa?: number
  readonly objetos?: readonly ObjetoDaCena[]
  /** O que o cartão diz depois de pôr. */
  readonly recado?: string
}

const estrada = (...p: Ponto[]): Gesto => (c) => pintar(c, p, { tamanho: 3, material: 'terra' })
const CARA_DA_AGUA: CaraDaAgua = { cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa', barra: true, ...VIVA_DE_FABRICA }
const aguaNova = (novoId: () => string): AguaDoGesto => ({ id: novoId(), cara: CARA_DA_AGUA })
const rio = (...p: Ponto[]): Gesto => (c, novoId) => porRio(c, p, { largura: 4, agua: aguaNova(novoId) })
/** Um alto de um andar só, sem escada: as mesas do desfiladeiro. */
const mesa = (x: number, y: number, raio: number, altura: number, semente: number, material: MaterialDoRelevo = 'pedra'): Gesto => (c) => porMontanha(c, { x, y, raio, altura, andares: 1, irregular: 0.5, escadas: false, semente, material })

const PENHASCOS: CenaPronta = {
  id: 'penhascos',
  nome: 'Penhascos com estrada',
  dica: 'Um vale com a estrada de terra, seis altos em volta, escada, rampa e uma ponte de corda por cima.',
  largura: 72,
  altura: 54,
  gestos: [
    (c) => porPenhasco(c, [[25, -1], [27, 7], [24, 16], [26, 26], [22, 36], [13, 43], [5, 45], [-1, 44]], { lado: -1, fundo: 30, altura: 6 }),
    (c) => porMontanha(c, { x: 44, y: 7, raio: 8.5, altura: 6, andares: 1, irregular: 0.55, escadas: false, semente: 5 }),
    (c) => porPenhasco(c, [[58, -1], [57, 8], [61, 16], [73, 19]], { lado: 1, fundo: 22, altura: 7 }),
    (c) => porPenhasco(c, [[73, 33], [64, 33], [55, 37], [48, 44], [44, 55]], { lado: 1, fundo: 26, altura: 5 }),
    (c) => porMontanha(c, { x: 67, y: 48, raio: 8, altura: 4, andares: 1, irregular: 0.4, escadas: false, semente: 9 }),
    (c) => porMontanha(c, { x: 8, y: 10, raio: 9, altura: 5, andares: 1, irregular: 0.5, escadas: true, semente: 21 }),
    estrada([32, -1], [32.5, 8], [35, 15], [41, 23], [40, 32], [34, 42], [30, 55]),
    estrada([41, 23], [50, 27], [61, 26], [73, 27]),
    estrada([40, 31], [36, 31], [31, 30]),
    (c) => porPassagem(c, [32, 30], [17, 29], { que: 'escada', largura: 2 }),
    estrada([39, 33], [43, 34], [46, 36]),
    (c) => porPassagem(c, [45, 35.5], [57, 41.5], { que: 'rampa', largura: 3 }),
    (c) => porPassagem(c, [24, 12], [39, 9], { que: 'corda', largura: 1.5 }),
  ],
}

const DESFILADEIRO: CenaPronta = {
  id: 'desfiladeiro',
  nome: 'Desfiladeiro com rio',
  dica: 'Um rio cai em cachoeira entre altos de pedra e outro se junta a ele no fundo, com três pontes por cima.',
  largura: 72,
  altura: 54,
  nevoa: 0.2,
  gestos: [
    (c) => passarPincel(c, [[16, -1], [40, -1]], { tamanho: 13, sobe: 4 }),
    mesa(12, 13, 13, 8, 31),
    mesa(40, 16, 11, 8, 32),
    mesa(18, 39, 13, 8, 33),
    mesa(47, 42, 12, 7, 34),
    mesa(67, 14, 10, 4, 35, 'grama'),
    mesa(68, 48, 9, 5, 36, 'grama'),
    (c) => porMontanha(c, { x: 6, y: 9, raio: 7, altura: 4, andares: 1, irregular: 0.4, escadas: true, semente: 37, material: 'pedra' }),
    rio([27, -1], [27, 8], [26, 17], [29, 26], [33, 33], [32, 42], [35, 55]),
    rio([73, 31], [62, 30], [52, 27], [42, 29], [33, 33]),
    (c) => porPassagem(c, [18, 13.5], [37, 14.5], { que: 'pedra', largura: 2 }),
    (c) => porPassagem(c, [39, 23], [23, 34], { que: 'corda', largura: 1.5 }),
    (c) => porPassagem(c, [24, 41], [45, 41], { que: 'pedra', largura: 2 }),
  ],
}

const ACAMPAMENTO: CenaPronta = {
  id: 'acampamento',
  nome: 'Acampamento no topo',
  dica: 'Barracas e fogueira no alto de uma montanha de três andares, com um lago no caminho e névoa lá embaixo.',
  recado: 'Fica mais bonito à noite: troque a hora na Luz do mapa.',
  largura: 94,
  altura: 74,
  base: 'pedra',
  nevoa: 0.85,
  gestos: [
    (c) => porMontanha(c, { x: 54, y: 39, raio: 30, altura: 20, andares: 3, irregular: 0.4, escadas: true, semente: 14, material: 'pedra' }),
    (c) => porMontanha(c, { x: 13, y: 47, raio: 12, altura: 9, andares: 2, irregular: 0.4, escadas: true, semente: 45, material: 'pedra' }),
    (c) => porPassagem(c, [15, 44], [33, 44], { que: 'corda', largura: 1.5 }),
    (c, novoId) => porLago(c, [[44.5, 49.2], [50.5, 50.4]], { tamanho: 5, agua: aguaNova(novoId) }),
    (c) => porMontanha(c, { x: 11, y: 11, raio: 9, altura: 7, andares: 1, irregular: 0.6, escadas: false, semente: 46, material: 'pedra' }),
  ],
  objetos: [
    { tipo: 'fogueira', x: 0, y: 0 },
    { tipo: 'bancoDeTronco', x: -2.2, y: 0.5, giro: 90 },
    { tipo: 'bancoDeTronco', x: 2.2, y: 1, giro: 90 },
    { tipo: 'tenda', x: -7.1, y: -0.3 },
    { tipo: 'tenda', x: 0.2, y: -4.2 },
    { tipo: 'tenda', x: 4.3, y: -0.9 },
    { tipo: 'tenda', x: 5.9, y: 2.1 },
    { tipo: 'tenda', x: -4.9, y: 4 },
    { tipo: 'barril', x: 2.6, y: -5.4 },
    { tipo: 'barril', x: -7.2, y: 2.2 },
    { tipo: 'mastroComBandeira', x: 0, y: 5.3 },
    { tipo: 'mastroComBandeira', x: 4.6, y: 4 },
  ],
}

export const CENAS_PRONTAS: readonly CenaPronta[] = [PENHASCOS, DESFILADEIRO, ACAMPAMENTO]

/** O meio do andar mais alto do piso, em quadrados. */
function meioDoTopo({ piso, medida }: CenaDoRelevo): Ponto {
  const M = malhaDoPiso(piso, medida)
  const topo = M.H.reduce((a, b) => Math.max(a, b), 0)
  let [n, x, y] = [0, 0, 0]
  for (let q = 0; q < M.H.length; q += 1) {
    if (M.H[q] !== topo || M.face[q] === 1) continue
    n += 1
    x += q % M.L
    y += Math.floor(q / M.L)
  }
  return n === 0 ? [0, 0] : [x / n / 2, y / n / 2]
}

type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]
/** O meio de alguma coisa e a metade do lado dela. */
interface Lugar {
  readonly x: number
  readonly y: number
  readonly meio: number
}

/** A parede passa por dentro da caixa? Só encostar no lado de fora não conta. */
function paredeNaCaixa({ x1, y1, x2, y2 }: Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>, [cx0, cy0, cx1, cy1]: Caixa): boolean {
  let [entra, sai] = [0, 1]
  for (const [passo, folga] of [[x1 - x2, x1 - cx0], [x2 - x1, cx1 - x1], [y1 - y2, y1 - cy0], [y2 - y1, cy1 - y1]]) {
    if (passo === 0 && folga <= 0) return false
    if (passo < 0) entra = Math.max(entra, folga / passo)
    if (passo > 0) sai = Math.min(sai, folga / passo)
  }
  return entra < sai
}

/** Até onde o objeto se afasta do lugar dele para não cair em cima de uma pedra, em quadrados, do mais perto ao mais longe. */
const DESVIOS: readonly Ponto[] = Array.from({ length: 81 }, (_, k): Ponto => [((k % 9) - 4) / 2, (Math.floor(k / 9) - 4) / 2]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))

/** Até onde um desnível ainda traz mais pedra, em quadrados: as distâncias em que se olha em volta. */
const PERTO_DA_BEIRA = [0.6, 1.3, 2.2, 3.1]

/** O objeto só entra em lugar livre, com a caixa inteira: nada do que já estava ali sai nem fica por baixo dele, e ele não invade Sala, casa nem cômodo. */
function comOsObjetos(map: MapData, piso: number, objetos: readonly ObjetoDaCena[], novoId: () => string): { readonly map: MapData; readonly faltaram: number } {
  const cena = cenaDoRelevo(map, piso)
  const { grade } = cena.piso
  const [cx, cy] = meioDoTopo(cena)
  const daqui = <T extends { readonly piso?: number }>(lista: readonly T[]): T[] => lista.filter((v) => pisoDe(v) === piso)
  const paredes = daqui(map.walls)
  const ocupadas = celulasOcupadas(map, piso, cena)
  const { L, A } = cena.medida
  const naCasaDeAlguem = ([x0, y0, x1, y1]: Caixa): boolean => {
    for (let j = Math.max(0, Math.floor((y0 / grade) * 2)); j < Math.min(A, (y1 / grade) * 2); j += 1) for (let i = Math.max(0, Math.floor((x0 / grade) * 2)); i < Math.min(L, (x1 / grade) * 2); i += 1) if (ocupadas[j * L + i] === 1) return true
    return false
  }
  const cheios = [
    ...daqui(map.props).map((p) => ({ x: p.x, y: p.y, meio: Math.max(p.width, p.height) / 2 })),
    ...daqui(map.tokens).map((t) => ({ x: t.x, y: t.y, meio: (t.size * map.grid) / 2 })),
    ...daqui(map.pins).map((p) => ({ x: p.x, y: p.y, meio: map.grid / 2 })),
  ]
  const { mato, pedras } = plantasDaCara(alturasDoAndar(map, piso)?.cara ?? CARA_PADRAO)
  const malha = relevoDoAndar(map, piso)?.malha
  /** O nível do chão ali, em quadrados; `null` = a face em pé, ou fora do mapa. */
  const nivel = (x: number, y: number): number | null => {
    if (malha === undefined) return 0
    const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
    const q = j * malha.L + i
    return i < 0 || j < 0 || i >= malha.L || j >= malha.A || malha.face[q] === 1 ? null : malha.H[q]
  }
  const emVolta = (x: number, y: number, raios: readonly number[]): (number | null)[] => raios.flatMap((r) => Array.from({ length: 8 }, (_, k) => nivel(x + Math.cos((k * Math.PI) / 4) * r, y + Math.sin((k * Math.PI) / 4) * r)))
  const pedraNo = (x: number, y: number): number => {
    const h = nivel(x, y) ?? 0
    const outros = emVolta(x, y, PERTO_DA_BEIRA).filter((v) => v !== h)
    if (outros.length === 0) return PEDRA_NO.aberto
    return outros.some((v) => v === null || v > h) ? PEDRA_NO.pe : PEDRA_NO.alto
  }
  const seTocam = (a: Lugar, b: Lugar): boolean => Math.abs(a.x - b.x) < a.meio + b.meio && Math.abs(a.y - b.y) < a.meio + b.meio
  const livre = (l: Lugar): boolean => {
    const caixa: Caixa = [l.x - l.meio, l.y - l.meio, l.x + l.meio, l.y + l.meio]
    return !cheios.some((c) => seTocam(c, l)) && !naCasaDeAlguem(caixa) && !paredes.some((w) => paredeNaCaixa(w, caixa))
  }
  const moveis = objetos.map(({ tipo, x, y, giro }) => {
    const movel = criarMovel(tipo, { x: (cx + x) * grade, y: (cy + y) * grade }, grade, novoId())
    return { movel: comPiso(giro === undefined ? movel : { ...movel, rotation: giro }, piso), lugar: { x: movel.x, y: movel.y, meio: Math.max(movel.width, movel.height) / 2 } }
  })
  const lugares = moveis.map(({ lugar }) => lugar)
  const novos: Prop[] = []
  for (const [k, { movel, lugar }] of moveis.entries()) {
    if (!livre(lugar)) continue
    // As pedras e o mato do relevo são pintura e nascem do lugar: quem desvia é o objeto, sem encostar mais nos outros da cena.
    const daCena = lugares.filter((outro, i) => i !== k && !seTocam(outro, lugar))
    const [dx, dy] = DESVIOS.find(([u, v]) => {
      const ali = { ...lugar, x: lugar.x + u * grade, y: lugar.y + v * grade }
      const [x, y, meio] = [ali.x / grade, ali.y / grade, ali.meio / grade]
      return nivel(x, y) === nivel(lugar.x / grade, lugar.y / grade) && emVolta(x, y, [meio]).every((h) => h === nivel(x, y)) && !podeTerEnfeite(x, y, meio, Math.max(mato, pedras), pedraNo) && !daCena.some((outro) => seTocam(outro, ali)) && livre(ali)
    }) ?? [0, 0]
    lugares[k] = { ...lugar, x: lugar.x + dx * grade, y: lugar.y + dy * grade }
    novos.push({ ...movel, x: lugares[k].x, y: lugares[k].y })
  }
  return { map: novos.length === 0 ? map : { ...map, props: [...map.props, ...novos] }, faltaram: objetos.length - novos.length }
}

/**
 * O Chão que ia de ponta a ponta do mapa pequeno vai de ponta a ponta do que cresceu: sem isso sobra uma emenda reta onde o mapa
 * acabava, e a parte nova fica fora do Chão.
 */
function comOChaoAteABorda(antes: MapData, maior: MapData, piso: number): MapData {
  const { grid } = antes
  const [largura, altura] = [maior.width * grid, maior.height * grid]
  const cobria = (x0: number, y0: number, x1: number, y1: number): boolean => x0 <= grid / 2 && y0 <= grid / 2 && x1 >= antes.width * grid - grid / 2 && y1 >= antes.height * grid - grid / 2
  const crescer = (peca: FloorPiece): FloorPiece => {
    const { shape, op, rotation = 0 } = peca
    if (pisoDe(peca) !== piso || op !== 'add' || rotation !== 0) return peca
    if (shape.kind === 'rect') {
      const [x0, y0, x1, y1] = [shape.cx - shape.w / 2, shape.cy - shape.h / 2, shape.cx + shape.w / 2, shape.cy + shape.h / 2]
      if (!cobria(x0, y0, x1, y1)) return peca
      const [w, h] = [Math.max(x1, largura) - x0, Math.max(y1, altura) - y0]
      return { ...peca, shape: { ...shape, cx: x0 + w / 2, cy: y0 + h / 2, w, h } }
    }
    if (shape.kind !== 'blocos') return peca
    const { cell, cells } = shape
    const tem = new Set(cells.map(({ col, row }) => `${col},${row}`))
    const novas = Array.from({ length: Math.ceil(altura / cell) }, (_, row) => Array.from({ length: Math.ceil(largura / cell) }, (_v, col) => ({ col, row }))).flat().filter(({ col, row }) => !tem.has(`${col},${row}`))
    // Um buraco no mapa de antes: ele não ia de ponta a ponta, e a forma é do mestre.
    return novas.some(({ col, row }) => (col + 0.5) * cell < antes.width * grid && (row + 0.5) * cell < antes.height * grid) ? peca : { ...peca, shape: { ...shape, cells: [...cells, ...novas] } }
  }
  return { ...maior, floor: maior.floor.map(crescer) }
}

/** O mapa com a cena por cima. O gesto que não coube no que já existia fica de fora, com o recado dele. `plantas` = as que o mestre escolheu para o relevo que nasce agora. */
export function comACenaPronta(map: MapData, piso: number, { largura, altura, gestos, base = 'grama', nevoa, objetos = [], recado }: CenaPronta, novoId: () => string = () => crypto.randomUUID(), plantas: Partial<PlantasDoRelevo> = {}): RelevoNoMapa {
  const maior = map.width >= largura && map.height >= altura ? map : comOChaoAteABorda(map, { ...map, width: Math.max(map.width, largura), height: Math.max(map.height, altura) }, piso)
  const comChao = cenaDoRelevo(maior, piso).piso.base === undefined ? comABase(maior, piso, base) : maior
  const inicio = cenaDoRelevo(comChao, piso)
  const avisos: string[] = []
  const aguas: AguaDoGesto[] = []
  const pronto = gestos.reduce<CenaDoRelevo>((cena, gesto) => {
    const feito = gesto(cena, novoId)
    avisos.push(...feito.avisos)
    aguas.push(...(feito.aguas ?? []))
    return { ...cena, piso: feito.piso }
  }, inicio)
  const comRelevo = comOGestoNoRelevo(comChao, piso, { piso: pronto.piso, id: null, avisos, aguas })
  // A névoa é a cara do piso inteiro: a de quem já tem relevo fica como o mestre deixou.
  const semRelevoAntes = (alturasDoAndar(map, piso)?.formas.length ?? 0) === 0
  const comCara = comACaraDoRelevo(comRelevo.map, piso, { ...(nevoa !== undefined && semRelevoAntes ? { nevoa } : {}), ...(alturasDoAndar(map, piso) === undefined ? plantas : {}) })
  const { map: feito, faltaram } = comOsObjetos(comCara, piso, objetos, novoId)
  const dosObjetos = faltaram === 0 ? [] : [faltaram === 1 ? '1 objeto da cena não achou lugar livre.' : `${faltaram} objetos da cena não acharam lugar livre.`]
  return { ...comRelevo, map: feito, avisos: [...comRelevo.avisos, ...dosObjetos, ...(recado === undefined ? [] : [recado])] }
}
