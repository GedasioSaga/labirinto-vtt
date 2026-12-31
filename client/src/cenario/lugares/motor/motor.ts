// O MOTOR: pinta a lista de passos da encenação com a placa de vídeo. Não conhece animação nenhuma; só programa, textura, alvo e mistura.
// Cada tela tem um motor. Quem quer trocar de animação na mesma tela sem compilar de novo chama segura() e, no fim, solta().
import { PROGRAMAS_BASE, VERTICE_PECA, VERTICE_TELA } from '../pintura/base'
import { PROGRAMAS } from '../estilos/indice'
import type { Mistura, Passo, Valor } from './tipos'

const FONTES: Record<string, string> = { ...PROGRAMAS_BASE, ...PROGRAMAS }
const NUMEROS_DA_PECA = 24
/** Uma textura na placa. `w` e `h` faltam na que veio direto de uma imagem. */
export interface Textura {
  id: WebGLTexture
  w: number
  h: number
  mip: boolean
}
interface NovaTextura {
  w?: number
  h?: number
  dados?: Uint8Array | null
  fonte?: TexImageSource | null
  mip?: boolean
  repete?: boolean
  espelha?: boolean
}
interface Uniforme {
  onde: WebGLUniformLocation | null
  tipo: number
}
interface Programa {
  obj: WebGLProgram
  partes: WebGLShader[]
  /** `null` enquanto a placa compila. */
  lugares: Map<string, Uniforme> | null
}
interface OndePintar {
  comuns: Record<string, Valor>
  comunsDeTextura: Record<string, string>
  texturas: Record<string, Textura>
  /** O tamanho do palco em pontos. */
  tela: [number, number]
  /** Uma textura no lugar da tela, para aquecer sem aparecer. */
  em?: Textura | null
}
export type Motor = ReturnType<typeof criarMotor>

const CONTEXTO: WebGLContextAttributes = { alpha: false, antialias: true, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }
export const respiro = (): Promise<void> => new Promise((segue) => (typeof document === 'undefined' || document.hidden ? setTimeout(segue, 0) : requestAnimationFrame(() => segue())))

const motores = new WeakMap<HTMLCanvasElement, Motor>()
export function motorDe(canvas: HTMLCanvasElement): Motor | null {
  const gl = canvas.getContext('webgl2', CONTEXTO)
  if (!gl || gl.isContextLost()) return null
  const feito = motores.get(canvas) ?? criarMotor(gl, canvas)
  motores.set(canvas, feito)
  return feito
}

function criarMotor(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
  const aoLado = gl.getExtension('KHR_parallel_shader_compile')
  const MISTURAS: Record<Mistura, [number, number, number, number]> = { cheia: [gl.ONE, gl.ZERO, gl.ONE, gl.ZERO], normal: [gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA], soma: [gl.ONE, gl.ONE, gl.ZERO, gl.ONE], multiplica: [gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE] }
  const programas = new Map<string, Programa>()
  let base: { vao: WebGLVertexArrayObject; cantos: WebGLBuffer; pecas: WebGLBuffer; moldura: WebGLFramebuffer; dados: Float32Array } | null = null
  let usos = 0

  function levantar() {
    if (base) return
    const vao = gl.createVertexArray()
    const [cantos, pecas] = [gl.createBuffer(), gl.createBuffer()]
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, cantos)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.enableVertexAttribArray(0)
    gl.bindBuffer(gl.ARRAY_BUFFER, pecas)
    for (let i = 0; i < 6; i++) { gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, NUMEROS_DA_PECA * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1) }
    base = { vao, cantos, pecas, moldura: gl.createFramebuffer(), dados: new Float32Array(NUMEROS_DA_PECA * 256) }
  }
  function derrubar() {
    for (const p of programas.values()) gl.deleteProgram(p.obj)
    programas.clear()
    if (base) { gl.deleteVertexArray(base.vao); gl.deleteBuffer(base.cantos); gl.deleteBuffer(base.pecas); gl.deleteFramebuffer(base.moldura) }
    base = null
  }
  // Sem isto a placa que saiu não volta. O que ela guardava morreu junto: quem ainda está na tela monta de novo (`criarLugar`).
  canvas.addEventListener('webglcontextlost', (saiu) => saiu.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => {
    programas.clear()
    base = null
    if (usos > 0) levantar()
  })
  /** Um programa pode ser desenhado em tela cheia ou em peças: o vértice muda, então são dois. */
  const chave = (passo: Passo): string => (passo.s ? `${passo.p}+` : passo.p)
  function mandarCompilar(qual: string): Programa {
    const nome = qual.replace('+', '')
    const obj = gl.createProgram()
    const fontes: [number, string][] = [[gl.VERTEX_SHADER, qual.endsWith('+') ? VERTICE_PECA : VERTICE_TELA], [gl.FRAGMENT_SHADER, FONTES[nome]]]
    const partes = fontes.map(([tipo, fonte]) => { const s = gl.createShader(tipo); if (s === null) throw new Error('a placa de vídeo saiu'); gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(obj, s); return s })
    gl.linkProgram(obj)
    const p: Programa = { obj, partes, lugares: null }
    programas.set(qual, p)
    return p
  }
  /** Só pergunta quando a placa já terminou: perguntar antes para a página inteira. */
  function conferir(qual: string, p: Programa): boolean {
    if (p.lugares) return true
    if (aoLado && !gl.getProgramParameter(p.obj, aoLado.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(p.obj, gl.LINK_STATUS)) throw new Error(`${qual}: ${p.partes.map((s) => gl.getShaderInfoLog(s)).join(' ')} ${gl.getProgramInfoLog(p.obj)}`)
    for (const s of p.partes) { gl.detachShader(p.obj, s); gl.deleteShader(s) }
    p.partes = []
    const lugares = new Map<string, Uniforme>()
    const n = gl.getProgramParameter(p.obj, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p.obj, i); if (a) lugares.set(a.name, { onde: gl.getUniformLocation(p.obj, a.name), tipo: a.type }) }
    p.lugares = lugares
    return true
  }

  function escrever({ onde, tipo }: Uniforme, v: number | readonly number[]): void {
    if (typeof v === 'number') { if (tipo === gl.FLOAT) gl.uniform1f(onde, v) } else if (tipo === gl.FLOAT_VEC2) gl.uniform2f(onde, v[0], v[1])
    else if (tipo === gl.FLOAT_VEC3) gl.uniform3f(onde, v[0], v[1], v[2])
    else if (tipo === gl.FLOAT_VEC4) gl.uniform4f(onde, v[0], v[1], v[2], v[3])
  }

  return {
    gl,
    segura(): void { levantar(); usos++ },
    solta(): void { usos = Math.max(0, usos - 1); if (usos === 0) derrubar() },
    /** Joga fora os desenhos já compilados que não estão na lista. */
    soFica(quais: ReadonlySet<string>): void { for (const [q, p] of programas) if (!quais.has(q)) { gl.deleteProgram(p.obj); programas.delete(q) } },
    /** Compila o que falta sem travar: a placa trabalha ao lado e a página pergunta de quadro em quadro. */
    async preparar(passos: readonly Passo[], vale: () => boolean = () => true): Promise<void> {
      const quais = [...new Set(passos.map(chave))]
      for (const q of quais) if (!programas.has(q)) { mandarCompilar(q); if (!aoLado) await respiro(); if (!vale()) return }
      const pronto = (q: string): boolean => { const p = programas.get(q); return p === undefined || conferir(q, p) }
      // Pergunta a todos: um que ainda compila não segura os que já terminaram.
      while (vale() && !quais.map(pronto).every(Boolean)) await respiro()
    },
    textura({ w = 0, h = 0, dados = null, fonte = null, mip = false, repete = false, espelha = false }: NovaTextura): Textura {
      const id = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, id)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      if (fonte) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte)
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, dados)
      const borda = repete ? gl.REPEAT : espelha ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borda)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borda)
      if (mip) gl.generateMipmap(gl.TEXTURE_2D)
      return { id, w, h, mip }
    },
    apagar(t: Textura): void { gl.deleteTexture(t.id) },
    pintar(passos: readonly Passo[], { comuns, comunsDeTextura, texturas, tela, em = null }: OndePintar): void {
      if (!base || gl.isContextLost()) return
      gl.bindVertexArray(base.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, base.pecas)
      gl.enable(gl.BLEND)
      for (const passo of passos) {
        const p = programas.get(chave(passo))
        if (!p?.lugares) continue
        const quantas = passo.s ? passo.s.length / NUMEROS_DA_PECA : 1
        if (quantas === 0) continue
        const alvo = passo.para ? texturas[passo.para] : em
        gl.bindFramebuffer(gl.FRAMEBUFFER, alvo ? base.moldura : null)
        if (alvo) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, alvo.id, 0)
        const [w, h] = passo.para && alvo ? [alvo.w, alvo.h] : tela
        gl.viewport(0, 0, alvo?.w ?? w, alvo?.h ?? h)
        if (passo.limpa) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
        gl.useProgram(p.obj)
        gl.blendFuncSeparate(...MISTURAS[passo.mistura ?? 'normal'])
        const valores: Record<string, Valor> = { ...comuns, ...passo.u, uTela: [w, h], uVira: alvo ? 1 : -1, uArea: passo.area ?? [0, 0, w, h] }
        const imagens: Record<string, string> = { ...comunsDeTextura, ...passo.t }
        let vaga = 0
        for (const [nome, lugar] of p.lugares) {
          if (lugar.tipo === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + vaga); gl.bindTexture(gl.TEXTURE_2D, texturas[imagens[nome]]?.id ?? null); gl.uniform1i(lugar.onde, vaga); vaga++; continue }
          const v = valores[nome]
          if (v !== undefined && v !== null) escrever(lugar, v)
        }
        gl.activeTexture(gl.TEXTURE0)
        for (let i = 1; i <= 6; i++) if (passo.s) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i)
        if (passo.s) {
          if (base.dados.length < passo.s.length) base.dados = new Float32Array(passo.s.length * 2)
          base.dados.set(passo.s)
          gl.bufferData(gl.ARRAY_BUFFER, base.dados.subarray(0, passo.s.length), gl.STREAM_DRAW)
        }
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, quantas)
        if (passo.para && alvo?.mip) { gl.bindTexture(gl.TEXTURE_2D, alvo.id); gl.generateMipmap(gl.TEXTURE_2D) }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    },
  }
}
