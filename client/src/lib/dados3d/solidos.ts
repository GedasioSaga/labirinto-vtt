/**
 * DADOS 3D, os sólidos com a numeração de mesa de verdade: d4 (lido pela ponta), d6 com números (opostas
 * somam 7), d8 (9), d10 de 0 a 9 (9), a dezena do d100 de 00 a 90, d12 (13) e o d20 aprovado (21).
 * Cada face guarda "marcas": o texto, onde ele fica no plano da face e para onde é o "em pé" dele.
 * Porte de docs/design/dado-de-teste/dados-3d.html:1128-1372. Puro: sem DOM nem canvas.
 */
import { DIRECAO_DO_OLHO } from './camera'
import { cruz, escalar, girar, media, normalizar, ponto, qDe, qEixo, qMul, rumo, somar, subtrair, type Quaternio, type Vetor } from './vetores'

/** Unidades do plano da marca: 100 = 1 unidade do modelo (o d20 tem raio 1). */
export const ESCALA_LOCAL = 100
export const FONTE_DO_NUMERO = "'Bahnschrift Condensed', Bahnschrift, 'Arial Narrow', sans-serif"
const PHI = (1 + Math.sqrt(5)) / 2

export type TipoDoSolido = 'd4' | 'd6' | 'd8' | 'd10' | 'd100-dezena' | 'd12' | 'd20'
/** Os 3 primeiros vértices da face no plano da marca (de onde sai a afim para a tela). */
export type PlanoDaMarca = [[number, number], [number, number], [number, number]]

export interface Marca {
  texto: string
  tamanho: number
  /** O traço embaixo do 6 e do 9. */
  sublinhar: boolean
  /** No d4, o vértice a que o número pertence; nos outros, null. */
  vertice: number | null
  centro: Vetor
  cima: Vetor
  local: PlanoDaMarca
  fonte: string
}

export interface Face {
  indices: readonly number[]
  centro: Vetor
  normal: Vetor
  marcas: readonly Marca[]
}

export interface FaceNumerada extends Face {
  valor: number
}

interface SolidoComum {
  tipo: TipoDoSolido
  lados: number
  vertices: readonly Vetor[]
  /** Distância do centro a uma face: a altura do centro com o dado deitado. */
  inraio: number
  raio: number
  /** O raio que separa os dados na mesa: entre o de dentro e o de fora, porque eles giram. */
  contato: number
}

export interface SolidoDeFace extends SolidoComum {
  leitura: 'face'
  faces: readonly FaceNumerada[]
}

export interface SolidoDeVertice extends SolidoComum {
  leitura: 'vertice'
  faces: readonly Face[]
  valoresVertice: readonly number[]
}

export type Solido = SolidoDeFace | SolidoDeVertice

interface FaceEmObra {
  indices: number[]
  centro: Vetor
  normal: Vetor
  valor: number | null
  marcas: Marca[]
}

/** Falha de montagem (um sólido mal descrito): é erro de programa, nunca de dado do jogo. */
function exigir<T>(valor: T | undefined, motivo: string): T {
  if (valor === undefined) throw new Error(`dados3d: ${motivo}`)
  return valor
}

function montarFaces(vertices: readonly Vetor[], listas: readonly number[][]): FaceEmObra[] {
  return listas.map((indices) => {
    const pontos = indices.map((i) => vertices[i])
    const centro = media(pontos)
    let normal = normalizar(cruz(subtrair(pontos[1], pontos[0]), subtrair(pontos[2], pontos[0])))
    if (ponto(normal, centro) < 0) normal = escalar(normal, -1)
    return { indices: [...indices], centro, normal, valor: null, marcas: [] }
  })
}

/** As faces de um sólido convexo pelas normais: os vértices mais longe na direção da normal, em volta dela. */
function facesPorNormais(vertices: readonly Vetor[], normais: readonly Vetor[], ladosDaFace: number): FaceEmObra[] {
  return montarFaces(
    vertices,
    normais.map((n0) => {
      const n = normalizar(n0)
      const alcance = vertices.map((v) => ponto(v, n))
      const maior = Math.max(...alcance)
      const indices = alcance.flatMap((d, i) => (d > maior - 1e-6 ? [i] : []))
      if (indices.length !== ladosDaFace) throw new Error(`dados3d: face com ${indices.length} vértices (esperava ${ladosDaFace})`)
      const centro = media(indices.map((i) => vertices[i]))
      const u = rumo(centro, vertices[indices[0]])
      const w = cruz(n, u)
      const angulo = (i: number): number => {
        const d = subtrair(vertices[i], centro)
        return Math.atan2(ponto(d, w), ponto(d, u))
      }
      return indices.sort((a, b) => angulo(a) - angulo(b))
    }),
  )
}

/** A face do outro lado (normais opostas). */
export function oposta<F extends Face>(faces: readonly F[], face: F): F {
  return exigir(
    faces.find((outra) => outra !== face && ponto(outra.normal, face.normal) < -0.999),
    'face sem oposta',
  )
}

/** Numera em pares opostos: a primeira face de cada par leva o próximo número, a oposta leva soma - ele. */
function numerarOpostas(faces: FaceEmObra[], soma: number, primeiro = 1): void {
  let proximo = primeiro
  for (const face of faces) {
    if (face.valor !== null) continue
    face.valor = proximo
    oposta(faces, face).valor = soma - proximo
    proximo += 1
  }
}

interface PedidoDaMarca {
  texto: string
  tamanho: number
  centro?: Vetor
  cima: Vetor
  sublinhar?: boolean
  vertice?: number | null
}

/** Uma marca: a afim do plano dela para a tela sai dos 3 primeiros vértices da face. */
function criarMarca(face: FaceEmObra, vertices: readonly Vetor[], pedido: PedidoDaMarca): Marca {
  const centro = pedido.centro ?? face.centro
  const direita = cruz(pedido.cima, face.normal)
  const noPlano = (i: number): [number, number] => {
    const d = subtrair(vertices[i], centro)
    return [ponto(d, direita) * ESCALA_LOCAL, -ponto(d, pedido.cima) * ESCALA_LOCAL]
  }
  return {
    texto: pedido.texto,
    tamanho: pedido.tamanho,
    sublinhar: pedido.sublinhar ?? false,
    vertice: pedido.vertice ?? null,
    centro,
    cima: pedido.cima,
    local: [noPlano(face.indices[0]), noPlano(face.indices[1]), noPlano(face.indices[2])],
    fonte: `700 ${pedido.tamanho}px ${FONTE_DO_NUMERO}`,
  }
}

const comRaio = (lista: readonly Vetor[], raio: number): Vetor[] => lista.map((v) => escalar(normalizar(v), raio))

function medidas(vertices: readonly Vetor[], faces: readonly Face[]): Pick<SolidoComum, 'inraio' | 'raio' | 'contato'> {
  const raio = Math.max(...vertices.map((v) => Math.hypot(v[0], v[1], v[2])))
  return { inraio: ponto(faces[0].normal, faces[0].centro), raio, contato: 0.85 * raio }
}

function solidoDeFace(tipo: TipoDoSolido, lados: number, vertices: readonly Vetor[], obra: readonly FaceEmObra[]): SolidoDeFace {
  const faces = obra.map((f): FaceNumerada => {
    if (f.valor === null) throw new Error(`dados3d: ${tipo} com face sem número`)
    return { indices: f.indices, centro: f.centro, normal: f.normal, marcas: f.marcas, valor: f.valor }
  })
  return { tipo, lados, leitura: 'face', vertices, faces, ...medidas(vertices, faces) }
}

const ehSeisOuNove = (valor: number): boolean => valor === 6 || valor === 9
function numeroDa(face: FaceEmObra): number {
  if (face.valor === null) throw new Error('dados3d: marca antes do número')
  return face.valor
}

// d20: o icosaedro do protótipo aprovado, com a mesma numeração (opostas somam 21).
const ICOSAEDRO: readonly Vetor[] = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]]
function criarD20(): SolidoDeFace {
  const vertices = comRaio(ICOSAEDRO, 1)
  const faces = montarFaces(vertices, [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
  numerarOpostas(faces, 21)
  for (const face of faces) {
    const valor = numeroDa(face)
    face.marcas = [criarMarca(face, vertices, { texto: String(valor), tamanho: valor >= 10 ? 44 : 50, cima: rumo(face.centro, vertices[face.indices[0]]), sublinhar: ehSeisOuNove(valor) })]
  }
  return solidoDeFace('d20', 20, vertices, faces)
}

// d12: dodecaedro; as normais das faces apontam para (0, ±φ, ±1) e permutações cíclicas. Opostas somam 13.
function criarD12(): SolidoDeFace {
  const ip = 1 / PHI
  const base: Vetor[] = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1], [0, ip, PHI], [0, ip, -PHI], [0, -ip, PHI], [0, -ip, -PHI], [ip, PHI, 0], [ip, -PHI, 0], [-ip, PHI, 0], [-ip, -PHI, 0], [PHI, 0, ip], [PHI, 0, -ip], [-PHI, 0, ip], [-PHI, 0, -ip]]
  const vertices = comRaio(base, 1.06)
  const normais: Vetor[] = []
  for (const s1 of [1, -1]) for (const s2 of [1, -1]) normais.push([0, s1 * PHI, s2], [s1 * PHI, s2, 0], [s2, 0, s1 * PHI])
  const faces = facesPorNormais(vertices, normais, 5)
  numerarOpostas(faces, 13)
  for (const face of faces) {
    const valor = numeroDa(face)
    face.marcas = [criarMarca(face, vertices, { texto: String(valor), tamanho: valor >= 10 ? 46 : 54, cima: rumo(face.centro, vertices[face.indices[0]]), sublinhar: ehSeisOuNove(valor) })]
  }
  return solidoDeFace('d12', 12, vertices, faces)
}

// d8: octaedro; opostas somam 9.
function criarD8(): SolidoDeFace {
  const vertices = comRaio([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], 1.16)
  const normais: Vetor[] = []
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) normais.push([x, y, z])
  const faces = facesPorNormais(vertices, normais, 3)
  numerarOpostas(faces, 9)
  for (const face of faces) {
    face.marcas = [criarMarca(face, vertices, { texto: String(numeroDa(face)), tamanho: 60, cima: rumo(face.centro, vertices[face.indices[0]]) })]
  }
  return solidoDeFace('d8', 8, vertices, faces)
}

// d6: cubo com NÚMEROS (decisão do dono); opostas somam 7, 1-2-3 em volta de um canto como nos dados de mesa.
function criarD6(): SolidoDeFace {
  const base: Vetor[] = []
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) base.push([x, y, z])
  const vertices = comRaio(base, 1.3)
  const faces = facesPorNormais(vertices, [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [-1, 0, 0]], 4)
  faces.forEach((face, i) => {
    face.valor = i + 1
  })
  for (const face of faces) {
    const meioDaAresta = media([vertices[face.indices[0]], vertices[face.indices[1]]])
    face.marcas = [criarMarca(face, vertices, { texto: String(numeroDa(face)), tamanho: 78, cima: rumo(face.centro, meioDaAresta) })]
  }
  return solidoDeFace('d6', 6, vertices, faces)
}

// d4: tetraedro lido pelo vértice de cima. Cada face mostra os números dos 3 cantos dela, perto de cada canto,
// em pé para quem olha a ponta: o número de cima aparece igual nas três faces que tocam a ponta.
function criarD4(): SolidoDeVertice {
  const vertices = comRaio([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], 1.5)
  const valoresVertice = [1, 2, 3, 4]
  const obra = montarFaces(vertices, [[1, 2, 3], [0, 3, 2], [0, 1, 3], [0, 2, 1]])
  for (const face of obra) {
    face.marcas = face.indices.map((i) =>
      criarMarca(face, vertices, {
        texto: String(valoresVertice[i]),
        tamanho: 66,
        centro: somar(face.centro, escalar(subtrair(vertices[i], face.centro), 0.5)),
        cima: rumo(face.centro, vertices[i]),
        vertice: i,
      }),
    )
  }
  const faces = obra.map((f): Face => ({ indices: f.indices, centro: f.centro, normal: f.normal, marcas: f.marcas }))
  return { tipo: 'd4', lados: 4, leitura: 'vertice', vertices, faces, valoresVertice, ...medidas(vertices, faces) }
}

// d10: trapezoedro pentagonal (10 pipas). Polos em ±y, anel de cima em +z0 e anel de baixo em -z0, girado 36°.
// Pipa plana quando H = z0 (1 + cos 36°) / (1 - cos 36°). Faces 0 a 9, opostas somam 9; no d100, a dezena (00 a 90).
function criarD10(dezena: boolean): SolidoDeFace {
  const c36 = Math.cos(Math.PI / 5)
  const H = 1
  const z0 = (H * (1 - c36)) / (1 + c36)
  const base: Vetor[] = [[0, H, 0], [0, -H, 0]]
  for (let k = 0; k < 5; k += 1) base.push([Math.cos((k * 2 * Math.PI) / 5), z0, Math.sin((k * 2 * Math.PI) / 5)])
  for (let k = 0; k < 5; k += 1) base.push([Math.cos(((k + 0.5) * 2 * Math.PI) / 5), -z0, Math.sin(((k + 0.5) * 2 * Math.PI) / 5)])
  const maior = Math.max(...base.map((v) => Math.hypot(v[0], v[1], v[2])))
  const vertices = base.map((v) => escalar(v, 1.12 / maior))
  const listas: number[][] = []
  for (let k = 0; k < 5; k += 1) listas.push([0, 2 + k, 7 + k, 2 + ((k + 1) % 5)])
  for (let k = 0; k < 5; k += 1) listas.push([1, 7 + k, 2 + ((k + 1) % 5), 7 + ((k + 1) % 5)])
  const faces = montarFaces(vertices, listas)
  // Em volta de um polo os pares, em volta do outro os ímpares (opostas somam 9).
  const pares = [0, 6, 2, 8, 4]
  faces.slice(0, 5).forEach((face, k) => {
    face.valor = pares[k]
    oposta(faces, face).valor = 9 - pares[k]
  })
  for (const face of faces) {
    const valor = numeroDa(face)
    const polo = vertices[face.indices[0]]
    const ponta = vertices[face.indices[2]]
    face.marcas = [
      criarMarca(face, vertices, {
        texto: dezena ? `${valor}0` : String(valor),
        tamanho: dezena ? 40 : 52,
        // Na parte larga da pipa, um pouco acima da diagonal; o "em pé" aponta para o polo.
        centro: somar(polo, escalar(subtrair(ponta, polo), 0.62)),
        cima: rumo(ponta, polo),
        sublinhar: !dezena && ehSeisOuNove(valor),
      }),
    ]
  }
  return solidoDeFace(dezena ? 'd100-dezena' : 'd10', 10, vertices, faces)
}

export const D4 = criarD4()
export const D6 = criarD6()
export const D8 = criarD8()
export const D10 = criarD10(false)
export const D10_DEZENA = criarD10(true)
export const D12 = criarD12()
export const D20 = criarD20()

export const SOLIDOS: Readonly<Record<TipoDoSolido, Solido>> = { d4: D4, d6: D6, d8: D8, d10: D10, 'd100-dezena': D10_DEZENA, d12: D12, d20: D20 }

/** O índice do vértice mais alto numa orientação. */
export function verticeDeCima(solido: Solido, q: Quaternio): number {
  let melhor = 0
  let maior = -Infinity
  solido.vertices.forEach((v, i) => {
    const y = girar(q, v)[1]
    if (y > maior) {
      maior = y
      melhor = i
    }
  })
  return melhor
}

/** A face mais alta numa orientação. */
export function faceDeCima<F extends Face>(faces: readonly F[], q: Quaternio): F {
  let melhor = faces[0]
  let maior = -Infinity
  for (const face of faces) {
    const y = girar(q, face.normal)[1]
    if (y > maior) {
      maior = y
      melhor = face
    }
  }
  return melhor
}

/** O que o dado mostra: o número da face de cima, ou do vértice de cima no d4. */
export function leituraDoSolido(solido: Solido, q: Quaternio): number {
  if (solido.leitura === 'vertice') return solido.valoresVertice[verticeDeCima(solido, q)]
  return faceDeCima(solido.faces, q).valor
}

/** A marca que o olho lê: a da face de cima; no d4, a do vértice de cima na face mais de frente para a câmera. */
export function marcaDeLeitura(solido: Solido, q: Quaternio): { face: Face; marca: Marca } {
  if (solido.leitura === 'face') {
    const face = faceDeCima(solido.faces, q)
    return { face, marca: face.marcas[0] }
  }
  const iv = verticeDeCima(solido, q)
  let escolhida: Face | undefined
  let maisDeFrente = -Infinity
  for (const face of solido.faces) {
    if (!face.indices.includes(iv)) continue
    const frente = ponto(girar(q, face.normal), DIRECAO_DO_OLHO)
    if (frente > maisDeFrente) {
      maisDeFrente = frente
      escolhida = face
    }
  }
  const face = exigir(escolhida, 'd4 sem face na ponta')
  return { face, marca: exigir(face.marcas.find((m) => m.vertice === iv), 'd4 sem número na ponta') }
}

/** A orientação de repouso com `alvo` para cima e o número dele em pé para quem olha a mesa. */
export function orientacaoFinal(solido: Solido, alvo: number, guinada: number, lado: number): Quaternio {
  let normal: Vetor
  let cimaLocal: Vetor
  if (solido.leitura === 'vertice') {
    const iv = solido.valoresVertice.indexOf(alvo)
    if (iv < 0) throw new RangeError(`dados3d: o ${solido.tipo} não tem ${alvo}`)
    normal = normalizar(solido.vertices[iv])
    const vizinhas = solido.faces.filter((f) => f.indices.includes(iv))
    cimaLocal = exigir(vizinhas[lado % vizinhas.length].marcas.find((m) => m.vertice === iv), 'd4 sem número na ponta').cima
  } else {
    const face = solido.faces.find((f) => f.valor === alvo)
    if (!face) throw new RangeError(`dados3d: o ${solido.tipo} não tem ${alvo}`)
    normal = face.normal
    cimaLocal = face.marcas[0].cima
  }
  const deita = qDe(normal, [0, 1, 0])
  const cima = girar(deita, cimaLocal)
  const psi = Math.PI - Math.atan2(cima[0], cima[2]) + guinada
  return qMul(qEixo([0, 1, 0], psi), deita)
}

/** O quanto o centro precisa subir para nenhum vértice entrar na mesa. */
export function alturaDoApoio(solido: Solido, q: Quaternio, escala: number): number {
  let menor = Infinity
  for (const v of solido.vertices) menor = Math.min(menor, girar(q, v)[1])
  return -menor * escala
}
