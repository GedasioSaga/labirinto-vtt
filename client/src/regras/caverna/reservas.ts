/**
 * O QUE A ROCHA NÃO COBRE: o que o mestre já pôs no andar. Sala, cômodo fechado só por paredes, Chão e Caminho nunca são
 * escritos por gesto nenhum da caverna. Água, trilho, barranco, abismo, bairro e a volta de ficha, objeto, pino e porta só
 * seguram a rocha que nasce sozinha. O chão que forra mais da metade do mapa é o fundo da cena, e não segura nada. Pura.
 */
import { compileFloor } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { FloorPiece, MapData } from '../../types/map'
import type { NoPiso } from '../../types/mapa/pisos'
import { caixaDosPontos, dentroDoContorno, distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { obstaculosDoCampo, obstaculosDoMapa } from '../cidade/obstaculos'
import { casinhaDe, espacoDoPiso, casinhasAoLado, naBeiraDeFora } from '../moradia/espacoDeParedes'
import { CLAREIRA, DE_OUTRO, SEM_ROCHA_SOZINHA, type FichaNoCaminho } from './gestos'
import { CELULAS, cadaCelula, type MedidaDaMalha } from './malha'
import { salasDaCaverna } from './salas'

/** Em volta de ficha, objeto, pino e porta, em quadrados do mapa. */
const EM_VOLTA = 1.5
/** O que a rocha não encosta quando o mestre enche por cima de uma ficha, além do corpo dela. */
const FOLGA_DA_FICHA = 0.4
const PARTE_QUE_JA_E_FUNDO = 0.5

/** As coisas do andar com cara de térreo: as contas da cidade só olham o térreo. */
function comoTerreo<T extends NoPiso>(lista: readonly T[] | undefined, piso: number): T[] {
  return (lista ?? []).filter((item) => pisoDe(item) === piso).map((item) => (piso === 0 ? item : { ...item, piso: 0 }))
}

/** O que segura a rocha e só muda quando o mestre constrói. Ficha, objeto e pino ficam de fora: andam a cada arrasto. */
const PARADAS = ['regions', 'floor', 'walls', 'stairs', 'aguas', 'abismos', 'abismoPintado', 'barranco', 'trilhos', 'penhascos', 'drawings', 'pocas', 'cidade', 'width', 'height', 'grid'] as const satisfies readonly (keyof MapData)[]
let ultimas: { readonly pecas: readonly unknown[]; readonly bits: Uint8Array } | null = null

/** Um valor por célula do mapa: 0, `DE_OUTRO`, `SEM_ROCHA_SOZINHA` ou `CLAREIRA` (`gestos.ts`). Entre um traço e outro só o que anda é contado de novo. */
export function reservasDoMapa(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Uint8Array {
  const pecas = [piso, grade, medida.L, medida.A, ...PARADAS.map((k) => map[k])]
  if (ultimas === null || !ultimas.pecas.every((p, k) => p === pecas[k])) ultimas = { pecas, bits: reservasParadas(map, piso, grade, medida) }
  const bits = ultimas.bits.slice()
  const quadrado = map.grid / grade
  for (const t of map.tokens) if (pisoDe(t) === piso) clarear(bits, medida, t.x / grade, t.y / grade, (tokenSizeInSquares(t) / 2 + EM_VOLTA) * quadrado)
  for (const o of map.props) if (pisoDe(o) === piso) clarear(bits, medida, o.x / grade, o.y / grade, Math.hypot(o.width, o.height) / 2 / grade + EM_VOLTA * quadrado)
  for (const pino of map.pins) if (pisoDe(pino) === piso) clarear(bits, medida, pino.x / grade, pino.y / grade, EM_VOLTA * quadrado)
  return bits
}

/** A clareira em volta de uma coisa. O que já é de outro, ou já segura a rocha, continua como está. */
function clarear(bits: Uint8Array, medida: MedidaDaMalha, x: number, y: number, raio: number): void {
  cadaCelula(medida, [x - raio, y - raio, x + raio, y + raio], (q, u, v) => { if (bits[q] === 0 && Math.hypot(u - x, v - y) <= raio) bits[q] = CLAREIRA })
}

/** Quantas células têm o meio dentro da caixa (em quadrados). */
function cabemNa({ L, A }: MedidaDaMalha, x0: number, y0: number, x1: number, y1: number): number {
  const entre = (de: number, ate: number, n: number): number => Math.max(0, Math.min(n - 1, Math.floor(ate * CELULAS - 0.5)) - Math.max(0, Math.ceil(de * CELULAS - 0.5)) + 1)
  return entre(x0, x1, L) * entre(y0, y1, A)
}

const ehRetanguloLiso = ({ shape, rotation = 0, modifiers }: FloorPiece): boolean => shape.kind === 'rect' && rotation === 0 && Object.values(modifiers).every((v) => v === undefined || v === 0)

function reservasParadas(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Uint8Array {
  const { L, A } = medida
  const bits = new Uint8Array(L * A)
  const teto = L * A * PARTE_QUE_JA_E_FUNDO
  const segurar = (q: number): void => { if (bits[q] !== DE_OUTRO) bits[q] = SEM_ROCHA_SOZINHA }
  const quadrado = map.grid / grade

  const { cidade: _cidade, ...semCidade } = map
  const andar: MapData = {
    ...semCidade,
    // Parede solta não reserva: a rocha encosta nela. A porta, sim.
    walls: comoTerreo(map.walls, piso).filter((w) => w.door !== null),
    regions: [], tokens: [], pins: [], props: [],
    stairs: comoTerreo(map.stairs, piso), aguas: comoTerreo(map.aguas, piso), abismos: comoTerreo(map.abismos, piso),
    ...(piso === 0 ? {} : { abismoPintado: undefined, barranco: undefined }),
    trilhos: comoTerreo(map.trilhos, piso), penhascos: comoTerreo(map.penhascos, piso), drawings: comoTerreo(map.drawings, piso), pocas: comoTerreo(map.pocas, piso),
  }
  for (const barrado of [obstaculosDoMapa(andar, grade), ...(piso === 0 ? [obstaculosDoCampo(andar, grade)] : [])]) {
    for (const { p, r } of barrado.linhas) {
      for (let k = 0; k < Math.max(1, p.length - 1); k += 1) {
        const [a, b] = [p[k], p[k + 1] ?? p[k]]
        cadaCelula(medida, caixaDosPontos([a, b], r), (q, x, y) => { if (distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) <= r) segurar(q) })
      }
    }
    for (const { p } of barrado.areas) cadaCelula(medida, caixaDosPontos(p, 0.25), (q, x, y) => { if (dentroDoContorno(p, x, y)) segurar(q) })
  }
  for (const w of andar.walls) clarear(bits, medida, (w.x1 + w.x2) / 2 / grade, (w.y1 + w.y2) / 2 / grade, EM_VOLTA * quadrado + Math.hypot(w.x2 - w.x1, w.y2 - w.y1) / 2 / grade)
  if (piso === 0) {
    for (const bairro of map.cidade?.bairros ?? []) {
      const contorno = bairro.contorno.map(([x, y]): Ponto => [(x * (map.cidade?.grade ?? grade)) / grade, (y * (map.cidade?.grade ?? grade)) / grade])
      cadaCelula(medida, caixaDosPontos(contorno), (q, x, y) => { if (dentroDoContorno(contorno, x, y)) segurar(q) })
    }
  }

  // Região sem parede (uma área pintada) só segura a rocha sozinha; a Sala é dela inteira.
  for (const r of map.regions) {
    if (pisoDe(r) !== piso || r.room !== undefined || r.points.length < 3) continue
    const contorno = r.points.map((p): Ponto => [p.x / grade, p.y / grade])
    const dela: number[] = []
    cadaCelula(medida, caixaDosPontos(contorno), (q, x, y) => { if (dentroDoContorno(contorno, x, y)) dela.push(q) })
    if (dela.length < teto) dela.forEach(segurar)
  }
  for (const sala of salasDaCaverna(map.regions, piso, grade)) {
    for (let j = 0; j < sala.h && sala.j0 + j < A; j += 1) for (let i = 0; i < sala.w && sala.i0 + i < L; i += 1) if (sala.bits[j * sala.w + i] === 1) bits[(sala.j0 + j) * L + sala.i0 + i] = DE_OUTRO
  }
  for (const peca of map.floor) {
    if (pisoDe(peca) !== piso || peca.hidden === true || peca.op !== 'add') continue
    const { sample, bounds } = compileFloor([peca])
    if (bounds === null) continue
    // O chão que forra o mapa é o fundo da cena: o retângulo liso responde pelo tamanho, sem olhar milhões de células.
    if (ehRetanguloLiso(peca) && cabemNa(medida, bounds.minX / grade, bounds.minY / grade, bounds.maxX / grade, bounds.maxY / grade) >= teto) continue
    const dela: number[] = []
    cadaCelula(medida, [bounds.minX / grade, bounds.minY / grade, bounds.maxX / grade, bounds.maxY / grade], (q, x, y) => { if (sample(x * grade, y * grade) <= 0) dela.push(q) })
    if (dela.length < teto) for (const q of dela) bits[q] = DE_OUTRO
  }
  for (const dele of comodosDeParedes(map, piso, grade, medida, teto)) for (const q of dele) bits[q] = DE_OUTRO
  return bits
}

/** As células de cada cômodo fechado só por paredes, uma lista por cômodo: os que dividem uma parede não se juntam. O que chega à beira do mapa é rua; o que ocupa meio mapa é a cena. */
export function comodosDeParedes(map: MapData, piso: number, grade: number, medida: MedidaDaMalha, teto: number): number[][] {
  if (!map.walls.some((w) => pisoDe(w) === piso)) return []
  const espaco = espacoDoPiso(map, piso)
  /** 1 = rua; de 2 em diante, um cômodo cada. */
  const dono = new Int32Array(espaco.colunas * espaco.linhas)
  const encher = (inicio: readonly number[], numero: number): number => {
    const fila = inicio.slice()
    for (const i of fila) dono[i] = numero
    for (let k = 0; k < fila.length; k += 1) {
      if (naBeiraDeFora(espaco, fila[k])) continue
      for (const v of casinhasAoLado(espaco, fila[k])) {
        if (dono[v] !== 0) continue
        dono[v] = numero
        fila.push(v)
      }
    }
    return fila.length
  }
  // Da rua para dentro: as casinhas encostadas na beira que não têm parede no meio.
  const rua: number[] = []
  for (let i = 0; i < dono.length; i += 1) {
    if (naBeiraDeFora(espaco, i)) dono[i] = 1
    else if (casinhasAoLado(espaco, i).some((v) => naBeiraDeFora(espaco, v))) rua.push(i)
  }
  encher(rua, 1)
  const tamanhos = [0, 0]
  for (let i = 0; i < dono.length; i += 1) if (dono[i] === 0) tamanhos.push(encher([i], tamanhos.length))
  const casinhasPorCelula = (espaco.passo * CELULAS) / grade
  const deles = new Map<number, number[]>()
  cadaCelula(medida, [0, 0, medida.L / CELULAS, medida.A / CELULAS], (q, x, y) => {
    const i = casinhaDe(espaco, x * grade, y * grade)
    const numero = i < 0 ? 1 : dono[i]
    if (numero <= 1 || tamanhos[numero] * casinhasPorCelula * casinhasPorCelula >= teto) return
    const dele = deles.get(numero)
    if (dele === undefined) deles.set(numero, [q])
    else dele.push(q)
  })
  return [...deles.values()]
}

/** Os objetos e os pinos do andar. O pincel do mestre passa por baixo deles se ele quiser; o abismo que nasce sozinho, na pronta, contorna. */
export function objetosNoCaminho(map: Pick<MapData, 'props' | 'pins' | 'grid'>, piso: number, grade: number): FichaNoCaminho[] {
  const folga = FOLGA_DA_FICHA * map.grid
  return [
    ...map.props.filter((o) => pisoDe(o) === piso).map((o) => ({ x: o.x / grade, y: o.y / grade, raio: (Math.hypot(o.width, o.height) / 2 + folga) / grade })),
    ...map.pins.filter((p) => pisoDe(p) === piso).map((p) => ({ x: p.x / grade, y: p.y / grade, raio: (map.grid / 2 + folga) / grade })),
  ]
}

/** As fichas do andar que a rocha contorna. */
export function fichasNoCaminho(map: Pick<MapData, 'tokens' | 'grid'>, piso: number, grade: number): FichaNoCaminho[] {
  return map.tokens.filter((t) => pisoDe(t) === piso).map((t) => ({ x: t.x / grade, y: t.y / grade, raio: ((tokenSizeInSquares(t) / 2 + FOLGA_DA_FICHA) * map.grid) / grade }))
}
