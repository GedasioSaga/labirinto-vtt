/**
 * Leitor do modelo 3D do Kirin (`kirin-3d/modelo.json`, gerado por docs/design/kirin-3d/exportar.py).
 *
 * O arquivo guarda malha, linhas, ossos e pesos comprimidos em base64. `lerModeloDoKirin3d` devolve tudo em
 * arrays tipados prontos para a cena (e para `SkinnedMesh`), sem depender do three.js. `posarPontos` é a conta
 * de referência em CPU (hierarquia de ossos e mistura por pesos): serve para testar pose sem renderizar.
 *
 * Eixos: x direita, y cima, z para quem olha; altura do Kirin = 1; origem no centro do traço.
 *
 * Ossos: a matriz de repouso está no espaço do modelo. Em todo osso o eixo local Y aponta ao longo do osso,
 * X é a DOBRA (ângulo positivo traz a ponta para a câmera; na mandíbula abre a boca) e Z é o balanço no plano
 * do desenho (positivo = anti-horário visto de frente). Os ângulos são Euler XYZ em radianos, como em
 * `osso.rotation.set(x, y, z)` do three.js.
 */

/** O arquivo como sai do exportar.py. */
export interface ArquivoDoModeloDoKirin3d {
  cabecalho: {
    formato: string
    versao: number
    variante: string
    eixos: string
    contagens: { vertices: number; triangulos: number; pecas: number; ossos: number; pontosDeLinha: number; tracos: number }
    caixa: { min: number[]; max: number[] }
    larguraMaxima: number
    partes: string[]
    origem: { arquivo: string; larguraPx: number; alturaDaImagemPx: number; centroPx: number[]; alturaPx: number }
    caixaDoDesenho: { x0: number; y0: number; x1: number; y1: number }
  }
  pecas: PecaDoKirin3d[]
  ossos: { nome: string; pai: number; repouso: number[]; eixoDeDobra: number[]; limites: { x: number[]; y: number[]; z: number[] }; oQueFaz: string }[]
  malha: { posicoes: string; normais: string; ossos: string; pesos: string; pecas: string; indices: string }
  linhas: { posicoes: string; ossos: string; pesos: string; larguras: string; chegadas: string; tracos: TracoDoModeloDoKirin3d[] }
  olho: OlhoDoKirin3d
}

/** Uma peça da malha: um trecho contíguo de vértices e de índices. */
export interface PecaDoKirin3d {
  nome: string
  /** 'grossa', 'fina', 'boca', 'olho' ou 'corte' (as tampas do corte da boca, com vértices próprios). */
  tipo: string
  /** Cavidade escura: a placa do fundo da boca e as tampas do corte. A cena pinta de escuro, sem brilho. */
  cavidade: boolean
  primeiroVertice: number
  vertices: number
  primeiroIndice: number
  indices: number
}

/** Um traço do desenho já em 3D: um trecho contíguo dos pontos de linha. */
export interface TracoDoModeloDoKirin3d {
  inicio: number
  quantidade: number
  /** Índice em `pecas` da peça onde o traço está assentado. */
  peca: number
  /** Índice do traço no traco.json (um traço do desenho pode virar vários aqui, um por peça). */
  traco: number
  /** `ordem` do traço no desenho. */
  ordem: number
  /** Índice em `cabecalho.partes`. */
  parte: number
  fechado: boolean
}

interface ElipseDoOlhoDoKirin3d {
  centro: number[]
  meioEixoMaior: number
  meioEixoMenor: number
  /** Ângulo do eixo maior no plano do desenho, em radianos. */
  angulo: number
}

/** O olho: três camadas assentadas na cabeça. Anda inteiro com `ossos` e `pesos` (os do ponto onde está). */
export interface OlhoDoKirin3d {
  osso: number
  ossos: number[]
  pesos: number[]
  centro: number[]
  normal: number[]
  eixoMaior: number[]
  eixoMenor: number[]
  amendoa: ElipseDoOlhoDoKirin3d
  iris: ElipseDoOlhoDoKirin3d
  brilho: { centro: number[]; raio: number }
}

export interface OssoDoKirin3d {
  nome: string
  /** Índice do pai, ou -1 na raiz. O pai vem sempre antes do filho. */
  pai: number
  /** Matriz 4x4 de repouso no espaço do modelo, coluna por coluna (como `Matrix4.fromArray`). */
  repouso: Float64Array
  inversaDoRepouso: Float64Array
  /** Repouso em relação ao pai (o que vai em `Bone.matrix`). */
  local: Float64Array
  /** Eixo local que dobra a peça (sempre x). */
  eixoDeDobra: [number, number, number]
  /** Limites sugeridos, em graus, por eixo local. */
  limites: { x: [number, number]; y: [number, number]; z: [number, number] }
  oQueFaz: string
}

export interface ModeloDoKirin3d {
  cabecalho: ArquivoDoModeloDoKirin3d['cabecalho']
  pecas: PecaDoKirin3d[]
  ossos: OssoDoKirin3d[]
  malha: {
    /** x, y, z por vértice. */
    posicoes: Float32Array
    normais: Float32Array
    /** Projeção frontal: o x e o y de repouso, nas unidades do desenho (as do campo de distância 2D). */
    uvs: Float32Array
    /** 4 índices de osso por vértice. */
    ossos: Uint8Array
    /** 4 pesos por vértice; somam 1. */
    pesos: Float32Array
    /** Índice da peça de cada vértice. */
    pecas: Uint8Array
    indices: Uint16Array
  }
  linhas: {
    posicoes: Float32Array
    ossos: Uint8Array
    pesos: Float32Array
    /** Meia largura do traço em cada ponto (unidades do desenho, como no traco.json). */
    larguras: Float32Array
    /** Ordem de chegada do desenho em cada ponto, 0 a 1. */
    chegadas: Float32Array
    tracos: TracoDoModeloDoKirin3d[]
  }
  olho: OlhoDoKirin3d
}

/** Ângulos por nome de osso: [x, y, z] em radianos (Euler XYZ local). Osso ausente fica em repouso. */
export type AngulosDoKirin3d = Readonly<Record<string, readonly number[] | undefined>>

export const FORMATO_DO_MODELO_DO_KIRIN_3D = 'kirin-3d/modelo'
export const VERSAO_DO_MODELO_DO_KIRIN_3D = 1
/** Multiplique graus por isto para ter radianos. */
export const GRAUS = Math.PI / 180

const OSSOS_POR_PONTO = 4
const PESO_CHEIO = 255
const INT16_MINIMO = -32768
const FAIXA_DO_INT16 = 65535
const FAIXA_DO_INT8 = 127

function bytesDe(base64: string): Uint8Array {
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}

/** Inteiros de 16 bits em little-endian, qualquer que seja a máquina. */
function inteirosDe16(base64: string, comSinal: boolean): number[] {
  const bytes = bytesDe(base64)
  const vista = new DataView(bytes.buffer)
  const saida: number[] = []
  for (let i = 0; i + 1 < bytes.length; i += 2) saida.push(comSinal ? vista.getInt16(i, true) : vista.getUint16(i, true))
  return saida
}

function conferir(nome: string, tamanho: number, esperado: number): void {
  if (tamanho !== esperado) throw new Error(`modelo do Kirin 3D: ${nome} tem ${tamanho} valores, o cabeçalho pede ${esperado}`)
}

function posicoesDe(base64: string, caixa: { min: number[]; max: number[] }): Float32Array {
  const inteiros = inteirosDe16(base64, true)
  const saida = new Float32Array(inteiros.length)
  for (let i = 0; i < inteiros.length; i++) {
    const eixo = i % 3
    saida[i] = caixa.min[eixo] + ((inteiros[i] - INT16_MINIMO) / FAIXA_DO_INT16) * (caixa.max[eixo] - caixa.min[eixo])
  }
  return saida
}

/** Normais guardadas em 2 bytes (projeção no octaedro) de volta para x, y, z unitários. */
function normaisDe(base64: string): Float32Array {
  const bytes = new Int8Array(bytesDe(base64).buffer)
  const saida = new Float32Array((bytes.length / 2) * 3)
  for (let i = 0; i < bytes.length / 2; i++) {
    let x = bytes[i * 2] / FAIXA_DO_INT8
    let y = bytes[i * 2 + 1] / FAIXA_DO_INT8
    const z = 1 - Math.abs(x) - Math.abs(y)
    const dobra = Math.max(-z, 0)
    x += x >= 0 ? -dobra : dobra
    y += y >= 0 ? -dobra : dobra
    const tamanho = Math.hypot(x, y, z) || 1
    saida[i * 3] = x / tamanho
    saida[i * 3 + 1] = y / tamanho
    saida[i * 3 + 2] = z / tamanho
  }
  return saida
}

function pesosDe(base64: string): Float32Array {
  const bytes = bytesDe(base64)
  const saida = new Float32Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) saida[i] = bytes[i] / PESO_CHEIO
  return saida
}

function fracoesDe(base64: string, cheio: number): Float32Array {
  const inteiros = inteirosDe16(base64, false)
  const saida = new Float32Array(inteiros.length)
  for (let i = 0; i < inteiros.length; i++) saida[i] = (inteiros[i] / FAIXA_DO_INT16) * cheio
  return saida
}

// ── Matrizes 4x4 afins, coluna por coluna ────────────────────────────────────

/** saida = a · b. `saida` não pode ser `a` nem `b`. */
function multiplicar(saida: Float64Array, a: Float64Array, b: Float64Array): void {
  for (let coluna = 0; coluna < 4; coluna++) {
    for (let linha = 0; linha < 4; linha++) {
      let soma = 0
      for (let k = 0; k < 4; k++) soma += a[k * 4 + linha] * b[coluna * 4 + k]
      saida[coluna * 4 + linha] = soma
    }
  }
}

/** Inversa de uma matriz afim (rotação, escala e translação; última linha 0 0 0 1). */
function inverter(m: Float64Array): Float64Array {
  const [a, b, c, , d, e, f, , g, h, i] = m
  const determinante = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e)
  if (Math.abs(determinante) < 1e-12) throw new Error('modelo do Kirin 3D: matriz de repouso sem inversa')
  const r = [
    (e * i - f * h) / determinante,
    (c * h - b * i) / determinante,
    (b * f - c * e) / determinante,
    (f * g - d * i) / determinante,
    (a * i - c * g) / determinante,
    (c * d - a * f) / determinante,
    (d * h - e * g) / determinante,
    (b * g - a * h) / determinante,
    (a * e - b * d) / determinante,
  ]
  const [tx, ty, tz] = [m[12], m[13], m[14]]
  return Float64Array.of(
    r[0], r[1], r[2], 0,
    r[3], r[4], r[5], 0,
    r[6], r[7], r[8], 0,
    -(r[0] * tx + r[3] * ty + r[6] * tz), -(r[1] * tx + r[4] * ty + r[7] * tz), -(r[2] * tx + r[5] * ty + r[8] * tz), 1,
  ) // prettier-ignore
}

/** Rotação de Euler XYZ como no three.js (`Matrix4.makeRotationFromEuler`, ordem padrão). */
function girar(saida: Float64Array, x: number, y: number, z: number): void {
  const a = Math.cos(x)
  const b = Math.sin(x)
  const c = Math.cos(y)
  const d = Math.sin(y)
  const e = Math.cos(z)
  const f = Math.sin(z)
  saida.fill(0)
  saida[0] = c * e
  saida[4] = -c * f
  saida[8] = d
  saida[1] = a * f + b * e * d
  saida[5] = a * e - b * f * d
  saida[9] = -b * c
  saida[2] = b * f - a * e * d
  saida[6] = b * e + a * f * d
  saida[10] = a * c
  saida[15] = 1
}

function par(valores: number[]): [number, number] {
  return [valores[0], valores[1]]
}

/** Lê o modelo.json: descomprime os buffers e confere os tamanhos com o cabeçalho. Função pura. */
export function lerModeloDoKirin3d(arquivo: ArquivoDoModeloDoKirin3d): ModeloDoKirin3d {
  const { cabecalho } = arquivo
  if (cabecalho.formato !== FORMATO_DO_MODELO_DO_KIRIN_3D || cabecalho.versao !== VERSAO_DO_MODELO_DO_KIRIN_3D) {
    throw new Error(`modelo do Kirin 3D: formato ${cabecalho.formato} versão ${cabecalho.versao} não é lido por este leitor`)
  }
  const { vertices, triangulos, pontosDeLinha } = cabecalho.contagens
  conferir('pecas', arquivo.pecas.length, cabecalho.contagens.pecas)
  conferir('ossos', arquivo.ossos.length, cabecalho.contagens.ossos)
  conferir('tracos', arquivo.linhas.tracos.length, cabecalho.contagens.tracos)

  const posicoes = posicoesDe(arquivo.malha.posicoes, cabecalho.caixa)
  const uvs = new Float32Array(vertices * 2)
  for (let i = 0; i < vertices; i++) {
    uvs[i * 2] = posicoes[i * 3]
    uvs[i * 2 + 1] = posicoes[i * 3 + 1]
  }
  const malha = {
    posicoes,
    normais: normaisDe(arquivo.malha.normais),
    uvs,
    ossos: bytesDe(arquivo.malha.ossos),
    pesos: pesosDe(arquivo.malha.pesos),
    pecas: bytesDe(arquivo.malha.pecas),
    indices: Uint16Array.from(inteirosDe16(arquivo.malha.indices, false)),
  }
  conferir('malha.posicoes', malha.posicoes.length, vertices * 3)
  conferir('malha.normais', malha.normais.length, vertices * 3)
  conferir('malha.ossos', malha.ossos.length, vertices * OSSOS_POR_PONTO)
  conferir('malha.pesos', malha.pesos.length, vertices * OSSOS_POR_PONTO)
  conferir('malha.pecas', malha.pecas.length, vertices)
  conferir('malha.indices', malha.indices.length, triangulos * 3)

  const linhas = {
    posicoes: posicoesDe(arquivo.linhas.posicoes, cabecalho.caixa),
    ossos: bytesDe(arquivo.linhas.ossos),
    pesos: pesosDe(arquivo.linhas.pesos),
    larguras: fracoesDe(arquivo.linhas.larguras, cabecalho.larguraMaxima),
    chegadas: fracoesDe(arquivo.linhas.chegadas, 1),
    tracos: arquivo.linhas.tracos.map((traco) => ({ ...traco })),
  }
  conferir('linhas.posicoes', linhas.posicoes.length, pontosDeLinha * 3)
  conferir('linhas.ossos', linhas.ossos.length, pontosDeLinha * OSSOS_POR_PONTO)
  conferir('linhas.pesos', linhas.pesos.length, pontosDeLinha * OSSOS_POR_PONTO)
  conferir('linhas.larguras', linhas.larguras.length, pontosDeLinha)
  conferir('linhas.chegadas', linhas.chegadas.length, pontosDeLinha)

  const ossos: OssoDoKirin3d[] = []
  for (const [indice, osso] of arquivo.ossos.entries()) {
    if (osso.pai >= indice) throw new Error(`modelo do Kirin 3D: o osso ${osso.nome} vem antes do pai`)
    const repouso = Float64Array.from(osso.repouso)
    conferir(`repouso de ${osso.nome}`, repouso.length, 16)
    const local = new Float64Array(16)
    if (osso.pai < 0) local.set(repouso)
    else multiplicar(local, ossos[osso.pai].inversaDoRepouso, repouso)
    ossos.push({
      nome: osso.nome,
      pai: osso.pai,
      repouso,
      inversaDoRepouso: inverter(repouso),
      local,
      eixoDeDobra: [osso.eixoDeDobra[0], osso.eixoDeDobra[1], osso.eixoDeDobra[2]],
      limites: { x: par(osso.limites.x), y: par(osso.limites.y), z: par(osso.limites.z) },
      oQueFaz: osso.oQueFaz,
    })
  }
  return { cabecalho, pecas: arquivo.pecas.map((peca) => ({ ...peca })), ossos, malha, linhas, olho: arquivo.olho }
}

/**
 * Para cada osso, a matriz (16 números, coluna por coluna) que leva um ponto do repouso para a pose:
 * mundo do osso na pose · inversa do repouso. É o que `Skeleton.boneMatrices` guarda.
 */
export function calcularPeleDoKirin3d(modelo: ModeloDoKirin3d, angulos: AngulosDoKirin3d): Float64Array {
  const quantos = modelo.ossos.length
  const mundo = new Float64Array(quantos * 16)
  const pele = new Float64Array(quantos * 16)
  const giro = new Float64Array(16)
  const posado = new Float64Array(16)
  for (let i = 0; i < quantos; i++) {
    const osso = modelo.ossos[i]
    const angulo = angulos[osso.nome]
    girar(giro, angulo?.[0] ?? 0, angulo?.[1] ?? 0, angulo?.[2] ?? 0)
    multiplicar(posado, osso.local, giro)
    const doOsso = mundo.subarray(i * 16, i * 16 + 16)
    if (osso.pai < 0) doOsso.set(posado)
    else multiplicar(doOsso, mundo.subarray(osso.pai * 16, osso.pai * 16 + 16), posado)
    multiplicar(pele.subarray(i * 16, i * 16 + 16), doOsso, osso.inversaDoRepouso)
  }
  return pele
}

/**
 * Pose de referência em CPU: leva os pontos de linha (ou os vértices da malha) do repouso para a pose dada,
 * misturando os 4 ossos de cada ponto pelos pesos. Devolve x, y, z por ponto, na mesma ordem do modelo.
 */
export function posarPontos(modelo: ModeloDoKirin3d, angulos: AngulosDoKirin3d, quais: 'linhas' | 'malha' = 'linhas'): Float32Array {
  const { posicoes, ossos, pesos } = quais === 'malha' ? modelo.malha : modelo.linhas
  const pele = calcularPeleDoKirin3d(modelo, angulos)
  const saida = new Float32Array(posicoes.length)
  for (let i = 0; i < posicoes.length / 3; i++) {
    const x = posicoes[i * 3]
    const y = posicoes[i * 3 + 1]
    const z = posicoes[i * 3 + 2]
    let px = 0
    let py = 0
    let pz = 0
    for (let k = 0; k < OSSOS_POR_PONTO; k++) {
      const peso = pesos[i * OSSOS_POR_PONTO + k]
      if (peso === 0) continue
      const m = ossos[i * OSSOS_POR_PONTO + k] * 16
      px += peso * (pele[m] * x + pele[m + 4] * y + pele[m + 8] * z + pele[m + 12])
      py += peso * (pele[m + 1] * x + pele[m + 5] * y + pele[m + 9] * z + pele[m + 13])
      pz += peso * (pele[m + 2] * x + pele[m + 6] * y + pele[m + 10] * z + pele[m + 14])
    }
    saida[i * 3] = px
    saida[i * 3 + 1] = py
    saida[i * 3 + 2] = pz
  }
  return saida
}
