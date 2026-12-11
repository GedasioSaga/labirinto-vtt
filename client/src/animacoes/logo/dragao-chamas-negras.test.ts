import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import criar, { estadoDoDragao, ROTEIRO_DO_DRAGAO } from './dragao-chamas-negras'
import meta from './dragao-chamas-negras.json'

/**
 * Dragão em chamas negras (pedido de 04/11/2026). Sem WebGL: a cena é montada
 * com um canvas 2D falso e um `Path2D` que aceita tudo, e o que se confere é o
 * estado que ela entrega à GPU (uniforms, malhas, câmera e o buffer das
 * fagulhas), quadro a quadro.
 */

/** jsdom não tem canvas 2D: um contexto que aceita tudo (getImageData volta zerado). */
function contextoFalso(): CanvasRenderingContext2D {
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4) }),
  }
  // Proxy que responde a qualquer método do contexto 2D: o tipo inteiro não cabe num objeto literal de teste.
  return new Proxy(alvo, { get: (o, chave) => (chave in o ? o[chave] : () => undefined) }) as unknown as CanvasRenderingContext2D
}

/** jsdom também não tem `Path2D` (o desenho da logo). */
function Path2DFalso(): object {
  return new Proxy({}, { get: () => () => undefined })
}

const getContextOriginal = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
beforeAll(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: contextoFalso, configurable: true, writable: true })
  vi.stubGlobal('Path2D', Path2DFalso)
})
afterAll(() => {
  if (getContextOriginal) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', getContextOriginal)
  vi.unstubAllGlobals()
})

/** Tudo o que a cena entrega para desenhar, achatado em números. */
function retrato(cena: ReturnType<typeof criar>): number[] {
  const numeros: number[] = []
  const anotar = (valor: unknown) => {
    if (typeof valor === 'number') numeros.push(valor)
    else if (typeof valor === 'boolean') numeros.push(valor ? 1 : 0)
    else if (valor instanceof THREE.Vector2 || valor instanceof THREE.Vector3) numeros.push(...valor.toArray())
  }
  cena.scene.traverse((objeto) => {
    anotar(objeto.visible)
    numeros.push(...objeto.position.toArray(), ...objeto.scale.toArray(), objeto.rotation.x, objeto.rotation.y, objeto.rotation.z)
    const malha = objeto as THREE.Mesh
    if (malha.material instanceof THREE.ShaderMaterial) {
      for (const nome of Object.keys(malha.material.uniforms).sort()) anotar(malha.material.uniforms[nome].value)
    }
    if (malha.geometry) {
      for (const nome of ['position', 'cor']) {
        const atributo = malha.geometry.getAttribute(nome)
        if (atributo instanceof THREE.BufferAttribute && atributo.usage === THREE.DynamicDrawUsage) numeros.push(...Array.from(atributo.array as Float32Array))
      }
    }
  })
  return numeros
}

/** Maior diferença entre dois retratos (do mesmo tamanho). */
function maiorDiferenca(a: number[], b: number[]): number {
  expect(a.length).toBe(b.length)
  return a.reduce((maior, valor, i) => Math.max(maior, Math.abs(valor - b[i])), 0)
}

/** O uniform da frente das chamas, lido da própria cena. */
function frenteNaCena(cena: ReturnType<typeof criar>): number {
  let frente = Number.NaN
  cena.scene.traverse((objeto) => {
    const material = (objeto as THREE.Mesh).material
    if (material instanceof THREE.ShaderMaterial && 'uFrente' in material.uniforms) frente = material.uniforms.uFrente.value as number
  })
  return frente
}

const R = ROTEIRO_DO_DRAGAO
const L = meta.loopInicioS
const P = meta.loopPeriodoS

describe('Dragão em chamas negras', () => {
  it('o .json e o roteiro da cena dizem o mesmo loop', () => {
    expect(meta.loopInicioS).toBe(R.loopInicio)
    expect(meta.loopPeriodoS).toBe(R.loopPeriodo)
    expect(meta.duracaoNaturalS).toBe(R.ardeFim)
    expect(meta.quadroDaMiniaturaS).toBeGreaterThanOrEqual(R.chamaFim)
  })

  it('atualizar é determinístico: o mesmo t dá o mesmo quadro, venha de onde vier', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of [0.5, 1.2, 2.4, 4, 6, 13.37]) {
        cena.atualizar(t)
        const antes = retrato(cena)
        cena.atualizar(t * 0.37 + 0.11)
        cena.atualizar(t + 2.9)
        cena.atualizar(t)
        expect(retrato(cena)).toEqual(antes)
      }
      // Outra montagem, mesmo t: mesmo quadro (sementes fixas).
      const outra = criar(THREE, { reduzirMovimento })
      cena.atualizar(2.4)
      outra.atualizar(2.4)
      expect(retrato(outra)).toEqual(retrato(cena))
      cena.descartar()
      outra.descartar()
    }
  })

  it('o fade fica em [0, 1]: preto no começo, cena à vista depois e em todo o loop', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      expect(cena.atualizar(0).fade).toBe(1)
      for (let i = 0; i <= 200; i++) {
        const t = i * 0.05
        const { fade } = cena.atualizar(t)
        expect(fade).toBeGreaterThanOrEqual(0)
        expect(fade).toBeLessThanOrEqual(1)
        if (t >= R.cortinaFim) expect(fade).toBe(0)
      }
      cena.descartar()
    }
  })

  it('o loop fecha: o quadro em loopInicioS é o mesmo de loopInicioS + loopPeriodoS (e de qualquer volta depois)', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const desvio of [0, 0.7, 1.9, 3.3]) {
        cena.atualizar(L + desvio)
        const primeira = retrato(cena)
        for (const volta of [1, 2, 7]) {
          cena.atualizar(L + desvio + volta * P)
          expect(maiorDiferenca(retrato(cena), primeira)).toBeLessThan(1e-6)
        }
      }
      cena.descartar()
    }
  })

  it('sem emenda: os uniforms andam pouco de um quadro a 60 Hz para o seguinte, inclusive na virada da volta', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const dt = 1 / 60
    for (const t of [L, L + P, L + 3 * P]) {
      const estadoAntes = estadoDoDragao(t - dt, false)
      const estadoDepois = estadoDoDragao(t, false)
      for (const chave of ['aceso', 'contorno', 'brasa', 'frente', 'ardor', 'calor', 'halo', 'fagulhas', 'escala'] as const) {
        expect(Math.abs(estadoDepois[chave] - estadoAntes[chave])).toBeLessThan(0.02)
      }
      // A fase dá a volta de 1 para 0, mas é periódica no shader: tanto faz.
      const salto = Math.abs(estadoDepois.fase - estadoAntes.fase)
      expect(Math.min(salto, 1 - salto)).toBeLessThan(0.01)
    }
    cena.descartar()
  })

  it('gráfico do movimento: a frente das chamas fica no pé até 1,6 s, só sobe até 3,2 s e fica no topo depois', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const amostras: [number, number][] = []
    for (let i = 0; i <= 120; i++) {
      const t = Math.round(i * 10) / 100
      cena.atualizar(t)
      amostras.push([t, frenteNaCena(cena)])
    }
    for (const [t, frente] of amostras) {
      expect(frente).toBeGreaterThanOrEqual(0)
      expect(frente).toBeLessThanOrEqual(1)
      if (t <= R.chamaInicio) expect(frente).toBe(0)
      if (t >= R.chamaFim) expect(frente).toBe(1)
    }
    const subindo = amostras.filter(([t]) => t >= R.chamaInicio && t <= R.chamaFim)
    for (let i = 1; i < subindo.length; i++) expect(subindo[i][1]).toBeGreaterThan(subindo[i - 1][1])
    // Sobe de verdade e sem degrau: nenhum passo de 0,1 s leva mais de 15% da altura.
    for (let i = 1; i < subindo.length; i++) expect(subindo[i][1] - subindo[i - 1][1]).toBeLessThan(0.15)
    cena.descartar()
  })

  it('movimento reduzido: nenhuma chama sobe, nenhuma fagulha, a câmera não treme; a logo escurece no lugar', () => {
    const cena = criar(THREE, { reduzirMovimento: true })
    const posicoes = new Set<string>()
    for (let i = 0; i <= 100; i++) {
      cena.atualizar(i * 0.1)
      expect(frenteNaCena(cena)).toBe(0)
      posicoes.add(cena.camera.position.toArray().join(','))
      const estado = estadoDoDragao(i * 0.1, true)
      expect(estado.ardor).toBe(0)
      expect(estado.fagulhas).toBe(0)
      expect(estado.escala).toBe(1)
    }
    expect(posicoes.size).toBe(1)
    let fagulhasVisiveis = false
    cena.scene.traverse((objeto) => {
      const malha = objeto as THREE.Mesh
      if (malha.material instanceof THREE.ShaderMaterial && malha.material.blending === THREE.AdditiveBlending && malha.visible) fagulhasVisiveis = true
    })
    expect(fagulhasVisiveis).toBe(false)
    expect(estadoDoDragao(R.chamaFim, true).carvao).toBe(1)
    cena.descartar()
  })
})
