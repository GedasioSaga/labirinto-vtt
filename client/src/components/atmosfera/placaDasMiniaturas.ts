import { fracoesDaCor } from '../../lib/corDoAmbiente'
import { novosNumerosDoCeu, numerosDoCeu } from '../../pixi/atmosfera/ceuEVeu'
import { PIXEL_DO_CEU, PIXEL_DO_VEU, VERTICE_DO_CEU } from '../../pixi/atmosfera/glsl'
import { pixelsDoRuido } from '../../pixi/drawNeblina'
import { luzesComAtmosfera } from '../../regras/atmosfera/noClima'
import { brilhoDoClarao } from '../../regras/atmosfera/raios'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { CIDADE, PIXEL_DA_CIDADE, PIXEL_DO_QUE_CAI, PIXEL_DOS_CANTOS, pintarCidade, VERTICE_DA_MINIATURA } from './desenhoDaMiniatura'

/**
 * A PLACA DAS MINIATURAS: a tela WebGL que desenha todas, cada uma no recorte dela, com o mesmo céu e o mesmo véu do mapa. Ela NUNCA vai para a página:
 * quem aparece é a cópia de `miniaturas.ts`. Uma tela WebGL na página vira um retângulo branco com uma carinha quando a placa de vídeo cai (31/12/2026).
 */
export interface Recorte {
  readonly x: number
  /** De cima para baixo, como na página. */
  readonly y: number
  readonly w: number
  readonly h: number
}

export interface DesenhoDaMiniatura {
  readonly n: NumerosDaAtmosfera
  readonly vento: readonly [number, number]
  readonly recorte: Recorte
}

export interface PlacaDasMiniaturas {
  readonly tela: HTMLCanvasElement
  /** Desenha tudo; `false` = a placa ainda não está pronta, ou caiu. */
  desenhar: (miniaturas: readonly DesenhoDaMiniatura[], largura: number, altura: number, parada: boolean) => boolean
  soltar: () => void
}

const LADO_DO_RUIDO = 128
const RAIO_DO_CANTO_PX = 6
/** O instante da miniatura parada: a nuvem e a névoa já formadas. */
const PARADA_S = 37
/** Na miniatura a nuvem anda mais: no passo do mapa ela pareceria parada. */
const NUVEM_POR_SEGUNDO = [0.006, 0.05] as const
/** De quanto em quanto cada tempestade em miniatura solta o raio dela (s). */
const ENTRE_RAIOS_S = 4.5
const ALTURA_EM_NUMERO = { chao: 0, cintura: 1, acima: 2 } as const
const OLHAR_O_PROGRAMA_MS = 60

type Programas = Readonly<Record<'cidade' | 'ceu' | 'cai' | 'veu' | 'cantos', WebGLProgram>>
const TEXTOS: Readonly<Record<keyof Programas, readonly [string, string]>> = {
  cidade: [VERTICE_DA_MINIATURA, PIXEL_DA_CIDADE],
  ceu: [VERTICE_DO_CEU, PIXEL_DO_CEU],
  cai: [VERTICE_DA_MINIATURA, PIXEL_DO_QUE_CAI],
  veu: [VERTICE_DO_CEU, PIXEL_DO_VEU],
  cantos: [VERTICE_DA_MINIATURA, PIXEL_DOS_CANTOS],
}

function comecarPrograma(gl: WebGL2RenderingContext, [vertice, pixel]: readonly [string, string]): WebGLProgram | null {
  const programa = gl.createProgram()
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, vertice], [gl.FRAGMENT_SHADER, pixel]] as const) {
    const shader = gl.createShader(tipo)
    if (programa === null || shader === null) return null
    gl.shaderSource(shader, texto)
    gl.compileShader(shader)
    gl.attachShader(programa, shader)
    gl.deleteShader(shader)
  }
  gl.bindAttribLocation(programa, 0, 'aPosition')
  gl.linkProgram(programa)
  return programa
}

/** Os cinco programas, compilados em segundo plano quando a placa deixa: abrir o cartão não trava o app. */
function aoCompilar(gl: WebGL2RenderingContext, vivo: () => boolean, pronto: (programas: Programas) => void): void {
  const [cidade, ceu, cai, veu, cantos] = [TEXTOS.cidade, TEXTOS.ceu, TEXTOS.cai, TEXTOS.veu, TEXTOS.cantos].map((texto) => comecarPrograma(gl, texto))
  if (cidade === null || ceu === null || cai === null || veu === null || cantos === null) return
  const programas: Programas = { cidade, ceu, cai, veu, cantos }
  const lista = Object.values(programas)
  const emParalelo = gl.getExtension('KHR_parallel_shader_compile')
  const olhar = (): void => {
    if (!vivo()) return
    if (emParalelo !== null && lista.some((p) => gl.getProgramParameter(p, emParalelo.COMPLETION_STATUS_KHR) !== true)) {
      window.setTimeout(olhar, OLHAR_O_PROGRAMA_MS)
      return
    }
    const ruim = lista.find((p) => gl.getProgramParameter(p, gl.LINK_STATUS) !== true)
    if (ruim === undefined) pronto(programas)
    else console.warn('[atmosfera] a miniatura não compilou nesta placa', gl.getProgramInfoLog(ruim))
  }
  olhar()
}

function textura(gl: WebGL2RenderingContext, lugar: number, repete: boolean, por: () => void): void {
  gl.activeTexture(gl.TEXTURE0 + lugar)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  por()
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const volta = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, volta)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, volta)
}

const LUGAR = { uRuido: 0, uCidade: 1, uAltos: 2, uSeco: 3 } as const

function porTexturas(gl: WebGL2RenderingContext): boolean {
  const cidade = pintarCidade()
  if (cidade === null) return false
  textura(gl, LUGAR.uRuido, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, LADO_DO_RUIDO, LADO_DO_RUIDO, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixelsDoRuido(LADO_DO_RUIDO)))
  textura(gl, LUGAR.uCidade, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cidade.cor))
  textura(gl, LUGAR.uAltos, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cidade.altos))
  textura(gl, LUGAR.uSeco, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)))
  return true
}

/** Tudo o que mora na placa menos os programas: some com ela, e nasce de novo na volta. */
function arrumarPlaca(gl: WebGL2RenderingContext): boolean {
  if (!porTexturas(gl)) return false
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.enable(gl.BLEND)
  gl.enable(gl.SCISSOR_TEST)
  return true
}

const resto = (v: number): number => v - Math.floor(v)
/** Da vista da miniatura (y para baixo) para a tela. */
const PROJECAO = new Float32Array([2 / CIDADE.largura, 0, 0, 0, -2 / CIDADE.altura, 0, -1, 1, 1])
const IDENTIDADE = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])

export interface AvisosDaPlaca {
  /** Os programas estão prontos: pode desenhar. Também depois de cada volta. */
  readonly pronta: () => void
  readonly caiu: () => void
  /** O navegador devolveu a placa: ela compila de novo, e `pronta` vem em seguida. */
  readonly voltou: () => void
}

/** `null` = este computador não deu uma placa agora. */
export function criarPlacaDasMiniaturas(avisos: AvisosDaPlaca): PlacaDasMiniaturas | null {
  const tela = document.createElement('canvas')
  const gl = tela.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (gl === null || !arrumarPlaca(gl)) return null

  /** Sobe a cada queda e a cada volta: a compilação de antes não responde por esta. */
  let vez = 0
  let programas: Programas | null = null
  const doCeu = novosNumerosDoCeu()
  let onde = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  const lugarDe = (p: WebGLProgram, nome: string): WebGLUniformLocation | null => {
    const dele = onde.get(p) ?? new Map<string, WebGLUniformLocation | null>()
    onde.set(p, dele)
    if (!dele.has(nome)) dele.set(nome, gl.getUniformLocation(p, nome))
    return dele.get(nome) ?? null
  }

  function compilar(): void {
    const minha = vez
    if (gl === null) return
    aoCompilar(gl, () => minha === vez, (prontos) => {
      programas = prontos
      avisos.pronta()
    })
  }

  // Sem o `preventDefault` o navegador nem tenta devolver a placa.
  const caiu = (evento: Event): void => {
    evento.preventDefault()
    vez += 1
    programas = null
    onde = new Map()
    avisos.caiu()
  }
  const voltou = (): void => {
    vez += 1
    if (!arrumarPlaca(gl)) return
    avisos.voltou()
    compilar()
  }
  tela.addEventListener('webglcontextlost', caiu)
  tela.addEventListener('webglcontextrestored', voltou)

  /** Desenha com `p`: os números pelo tamanho de cada um. */
  function passar(p: WebGLProgram, numeros: Readonly<Record<string, number | Float32Array | number[]>>): void {
    gl?.useProgram(p)
    for (const [nome, lugar] of Object.entries(LUGAR)) gl?.uniform1i(lugarDe(p, nome), lugar)
    for (const [nome, valor] of Object.entries(numeros)) {
      const lugar = lugarDe(p, nome)
      if (lugar === null) continue
      if (typeof valor === 'number') gl?.uniform1f(lugar, valor)
      else if (valor.length === 2) gl?.uniform2fv(lugar, valor)
      else if (valor.length === 3) gl?.uniform3fv(lugar, valor)
      else if (valor.length === 4) gl?.uniform4fv(lugar, valor)
      else gl?.uniformMatrix3fv(lugar, false, valor)
    }
    gl?.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  function desenharUma(ps: Programas, { n, vento, recorte: { x, y, w, h } }: DesenhoDaMiniatura, t: number, parada: boolean, indice: number): void {
    if (gl === null) return
    const deBaixo = tela.height - y - h
    gl.viewport(x, deBaixo, w, h)
    gl.scissor(x, deBaixo, w, h)
    const desdeORaio = (t + indice * 1.7) % ENTRE_RAIOS_S
    const temRaio = n.raiosPorMinuto > 0
    // Parada, a tempestade mostra o raio já aceso, sem pulsar.
    const brilho = !temRaio ? 0 : parada ? 0.5 : brilhoDoClarao(desdeORaio)
    const anda = t * (NUVEM_POR_SEGUNDO[0] + (NUVEM_POR_SEGUNDO[1] - NUVEM_POR_SEGUNDO[0]) * n.velocidadeDaNuvem)
    const forca = Math.hypot(...vento)
    const [rx, ry] = forca > 0.04 ? [vento[0] / forca, vento[1] / forca] : [1, 0]
    numerosDoCeu(doCeu, {
      n, vento, tempo: t, clarao: brilho * n.clarao, foco: [0.6, 0.12], raio: null, casaProtege: 0, abafado: 0,
      vista: { x: 0, y: 0, largura: CIDADE.largura, altura: CIDADE.altura }, mapa: { ...CIDADE, grid: 1 },
      deriva: [resto(0.13 - rx * anda), resto(0.57 - ry * anda), resto(0.71 - (0.8 * rx - 0.6 * ry) * anda * 2.5), resto(0.29 - (0.6 * rx + 0.8 * ry) * anda * 2.5)],
    })
    const noCeu = { ...doCeu, uGrade: 1, uTempo: t, uProjectionMatrix: PROJECAO, uWorldTransformMatrix: IDENTIDADE, uTransformMatrix: IDENTIDADE }
    const daNevoa = { uTempo: t, uNevoa: [...fracoesDaCor(n.corDaNevoa), n.nevoa * (0.6 + 0.4 * n.densidadeDaNevoa)], uBruma: [ALTURA_EM_NUMERO[n.alturaDaNevoa], luzesComAtmosfera(n), n.neve] }
    gl.blendFunc(gl.ONE, gl.ZERO)
    passar(ps.cidade, { ...daNevoa, uLuz: doCeu.uLuz })
    // O mesmo "multiplicar" do mapa.
    gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA)
    passar(ps.ceu, noCeu)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    passar(ps.cai, { ...daNevoa, uAspecto: w / h, uVento: [...vento], uCai: [n.chuva, n.neve, n.cinzas, n.areia], uMais: [n.brasas, brilho, resto(Math.floor((t + indice * 1.7) / ENTRE_RAIOS_S) * 0.37 + indice * 0.13)] })
    passar(ps.veu, noCeu)
    gl.blendFunc(gl.ZERO, gl.SRC_ALPHA)
    passar(ps.cantos, { uCanto: [w, h, RAIO_DO_CANTO_PX * (window.devicePixelRatio || 1)] })
  }

  compilar()
  return {
    tela,
    desenhar(miniaturas, largura, altura, parada) {
      if (programas === null || gl.isContextLost()) return false
      // Mudar o tamanho apaga a tela: só quando muda mesmo.
      if (tela.width !== largura || tela.height !== altura) [tela.width, tela.height] = [largura, altura]
      const t = parada ? PARADA_S : (Date.now() / 1000) % 3600
      for (const [i, miniatura] of miniaturas.entries()) desenharUma(programas, miniatura, t, parada, i)
      return true
    },
    soltar() {
      vez += 1
      programas = null
      tela.removeEventListener('webglcontextlost', caiu)
      tela.removeEventListener('webglcontextrestored', voltou)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
