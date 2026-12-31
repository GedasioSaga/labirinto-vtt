// Quatro provas, sem abrir navegador. Rodar da raiz do repositório: node --test docs/design/animacoes-de-lugar/fonte/lugares.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { ESTILOS } from './estilos/indice.js'
import { CALMA_S, CURTA_S, encenar } from './conta/encenar.js'
import { compor } from './conta/composicao.js'
import { criarLugar } from './criar.js'

const TONS = { sombra: [0.1, 0.1, 0.12], luz: [0.8, 0.75, 0.6], vivo: [0.7, 0.4, 0.2], brilho: 0.4 }
const NOME = { nome: 'Vila do Vale Alto', linha: 'onde o rio faz a curva' }
const PROPORCOES = [0.3, 0.63, 1, 1.6, 16 / 9, 3, 6, null]
const PALCOS = [[1920, 1080], [1280, 720], [780, 439], [900, 1200], [2560, 1080]]
const montar = (estilo, opcoes = {}, proporcao = 1.6, [W, H] = [1920, 1080]) => encenar(estilo, { W, H, proporcao, tons: TONS, opcoes: { ...NOME, ...opcoes } })
/** Tudo o que chega à placa: dois quadros iguais aqui são o mesmo quadro na tela. */
const visto = (q) => JSON.stringify([q.passos, q.comuns])
const numeros = (v) => (typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap(numeros) : v && typeof v === 'object' ? Object.values(v).flatMap(numeros) : [])

test('duração e fim: até 5 s de fábrica, 1 s na curta, e o fim fica parado', () => {
  for (const e of ESTILOS) {
    const inteira = montar(e)
    assert.ok(inteira.duracaoS >= 3 && inteira.duracaoS <= 5, `${e.apelido} dura ${inteira.duracaoS} s`)
    assert.equal(montar(e, { curta: true }).duracaoS, CURTA_S)
    assert.equal(montar(e, { reduzirMovimento: true }).duracaoS, CALMA_S)
    assert.equal(montar(e, { duracaoS: 99 }).duracaoS, 8)
    for (const c of [inteira, montar(e, { curta: true }), montar(e, { duracaoS: 8, forca: 1.8, particulas: 2, camera: 'baixo' })]) {
      const fim = visto(c.quadro(c.duracaoS))
      for (const x of [0.975, 0.99, 1.5]) assert.equal(visto(c.quadro(c.duracaoS * x)), fim, `${e.apelido} ainda se mexe em ${x}`)
    }
  }
})

test('pular em qualquer instante cai no mesmo fim, e nenhum quadro tem número quebrado', () => {
  for (const e of ESTILOS) for (const o of [{}, { curta: true }, { camera: 'longe', forca: 1.8 }, { reduzirMovimento: true }]) {
    const c = montar(e, o, 0.63)
    const fim = visto(c.quadro(c.duracaoS))
    for (let i = 0; i <= 40; i++) {
      const q = c.quadro((c.duracaoS * i) / 40)
      assert.ok(numeros([q.passos.map((p) => [p.u, p.s, p.area]), q.comuns]).every(Number.isFinite), `${e.apelido} quebrou em ${i}/40`)
      assert.equal(visto(c.quadro(c.duracaoS)), fim, `${e.apelido}: pular de ${i}/40 não deu no fim`)
    }
  }
})

test('imagem de qualquer forma: inteira, sem esticar, e o nome nunca em cima dela', () => {
  for (const e of ESTILOS) for (const palco of PALCOS) for (const p of PROPORCOES) for (const linha of ['', NOME.linha]) {
    const { k } = montar(e, { linha }, p, palco)
    const [x, y, w, h] = k.I
    const [W, H] = palco
    const onde = `${e.apelido} ${palco} ${p}`
    assert.ok(x >= -0.5 && y >= -0.5 && x + w <= W + 0.5 && y + h <= H + 0.5, `${onde}: a imagem sai do palco`)
    if (p !== null) assert.ok(Math.abs(w / h / p - 1) < 0.01, `${onde}: a imagem esticou`)
    const [a, b, c, d] = k.L
    assert.ok(a >= -0.5 && b >= -0.5 && a + c <= W + 0.5 && b + d <= H + 0.5, `${onde}: o nome sai do palco`)
    if (p !== null) assert.ok(a >= x + w || a + c <= x || b >= y + h || b + d <= y, `${onde}: o nome cobre a imagem`)
  }
  assert.deepEqual(compor(1440, 900, 1.6, false, false).imagem, [0, 0, 1440, 900])
})

/** Uma placa de vídeo de mentira que só conta o que foi criado e o que foi apagado. */
function placaDeMentira() {
  const vivos = new Map()
  const conta = (tipo) => (o) => { if (o) vivos.set(o, tipo); return o }
  const fontes = new WeakMap()
  const programa = new WeakMap()
  const proprios = {
    isContextLost: () => false, getExtension: () => ({ COMPLETION_STATUS_KHR: 'pronto' }),
    shaderSource: (s, f) => fontes.set(s, f), attachShader: (p, s) => { if (/^#version 300 es/.test(fontes.get(s) ?? '')) programa.set(p, [...(programa.get(p) ?? []), ...[...fontes.get(s).matchAll(/uniform (\w+) (\w+);/g)].map(([, type, name]) => ({ type, name }))]) },
    getProgramParameter: (p, q) => (q === 'ACTIVE_UNIFORMS' ? programa.get(p).length : true), getActiveUniform: (p, i) => programa.get(p)[i], getUniformLocation: (_, n) => ({ n }), getProgramInfoLog: () => '', getShaderInfoLog: () => '',
  }
  const gl = new Proxy(proprios, { get(alvo, nome) {
    if (nome in alvo) return alvo[nome]
    if (/^create/.test(nome)) return () => conta(nome.slice(6))({})
    if (/^delete/.test(nome)) return (o) => { assert.ok(vivos.delete(o), `${nome} em algo que não existia`) }
    if (/^[A-Z0-9_]+$/.test(nome)) return { FLOAT: 'float', FLOAT_VEC2: 'vec2', FLOAT_VEC3: 'vec3', FLOAT_VEC4: 'vec4', SAMPLER_2D: 'sampler2D' }[nome] ?? nome
    return () => {}
  } })
  return { gl, vivos }
}
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h } getContext() { const { width: w, height: h } = this; return { measureText: () => ({ width: 40 }), fillText() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(w * h * 4).map((_, i) => (i * 37) % 255) }) } } }

test('descartar não deixa sobra, e a mesma tela serve de novo', async () => {
  const { gl, vivos } = placaDeMentira()
  const ouvintes = new Set()
  const tela = { width: 320, height: 180, getContext: () => gl, addEventListener: (_, f) => ouvintes.add(f), removeEventListener: (_, f) => ouvintes.delete(f) }
  for (const e of ESTILOS) {
    const lugar = criarLugar(e, tela, { width: 1440, height: 900 }, { ...NOME, volume: 0 })
    await lugar.pronto
    assert.ok(vivos.size > 6, `${e.apelido} não montou nada`)
    lugar.atualizar(1)
    await lugar.ajustarTela(tela.width === 320 ? 400 : 320, 180)
    lugar.descartar()
    lugar.descartar()
    lugar.atualizar(2)
    assert.deepEqual([...vivos.values()], [], `${e.apelido} deixou sobra`)
  }
  // Sair no meio da montagem também não deixa nada.
  const cedo = criarLugar(ESTILOS[7], tela, null, { ...NOME, volume: 0 })
  cedo.descartar()
  await cedo.pronto
  assert.deepEqual([[...vivos.values()], ouvintes.size], [[], 0])
})
