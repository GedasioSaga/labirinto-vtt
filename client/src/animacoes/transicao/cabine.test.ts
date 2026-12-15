import * as THREE from 'three'
import { afterAll, describe, expect, it } from 'vitest'
import type { CriarCena } from '../../transicoes/tipos'
import criarDescendo from './cabine-descendo'
import metaDescendo from './cabine-descendo.json'
import criarSubindo from './cabine-subindo'
import metaSubindo from './cabine-subindo.json'
import { alturaDaCabine, ROTEIRO_DA_CABINE as R, type Sentido } from './_roteiroDaCabine'
import { pistasDaCabine } from './_somDaCabine'

/**
 * A "Cabine" (item 3c de docs/planos/mecanicas-novas/PLANO.md): a cabine de
 * transporte sobe ou desce um andar entre cenas. A grade fecha, o freio solta,
 * a cabine viaja e assenta no andar de chegada, e o preto. Até 5 s.
 */

/** jsdom não tem canvas 2D: um contexto que aceita tudo basta para montar as texturas. */
function contextoFalso(): CanvasRenderingContext2D {
  const gradiente = { addColorStop: () => undefined }
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4) }),
    createRadialGradient: () => gradiente,
    createLinearGradient: () => gradiente,
  }
  return new Proxy(alvo, { get: (o, chave) => (chave in o ? o[chave] : () => undefined) }) as unknown as CanvasRenderingContext2D
}

const getContextOriginal = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: contextoFalso, configurable: true, writable: true })
afterAll(() => {
  if (getContextOriginal) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', getContextOriginal)
})

const PASSO = 0.01
const CENAS: ReadonlyArray<[string, CriarCena, Sentido]> = [
  ['subindo', criarSubindo, 1],
  ['descendo', criarDescendo, -1],
]

function abrir(criar: CriarCena, reduzirMovimento: boolean) {
  const cena = criar(THREE, { reduzirMovimento })
  cena.ajustarTela(16 / 9)
  const cabine = cena.scene.getObjectByName('cabine')
  const lampada = cena.scene.getObjectByName('lampada-da-cabine')
  const barras = cena.scene.getObjectByName('grade-barras')
  if (!cabine || !(lampada instanceof THREE.SpotLight) || !(barras instanceof THREE.InstancedMesh)) throw new Error('cena sem cabine, lâmpada ou grade')
  const matriz = new THREE.Matrix4()
  const ponto = new THREE.Vector3()
  return {
    em(t: number) {
      const { fade } = cena.atualizar(t)
      barras.getMatrixAt(barras.count - 1, matriz)
      return {
        fade,
        cabine: cabine.position.y,
        olho: cena.camera.position.y,
        inclinacao: cena.camera.rotation.x,
        rolagem: cena.camera.rotation.z,
        lampada: lampada.intensity,
        barraDaFrente: ponto.setFromMatrixPosition(matriz).x,
      }
    },
  }
}

function tempos(): number[] {
  const lista: number[] = []
  for (let i = 0; i * PASSO <= R.duracao + 1e-9; i++) lista.push(Math.round(i * PASSO * 1000) / 1000)
  return lista
}

describe('cabine subindo e descendo', () => {
  it.each(CENAS)('%s: sai do andar, anda um andar inteiro só no sentido e assenta no de chegada', (_nome, criar, sentido) => {
    const cena = abrir(criar, false)
    const amostras = tempos().map((t) => ({ t, ...cena.em(t) }))
    const primeira = amostras[0]
    const ultima = amostras[amostras.length - 1]
    expect(primeira.cabine).toBe(0)
    expect(primeira.olho).toBeCloseTo(R.olho, 9)
    expect(ultima.cabine).toBeCloseTo(sentido * R.andar, 9)
    // Na viagem, nenhuma amostra anda contra o sentido; antes dela, só a folga do cabo (1,2 cm).
    const viagem = amostras.filter((a) => a.t >= R.viagem[0] && a.t <= R.viagem[1])
    for (let i = 1; i < viagem.length; i++) expect(sentido * (viagem[i].cabine - viagem[i - 1].cabine)).toBeGreaterThanOrEqual(-1e-9)
    for (const a of amostras.filter((a) => a.t < R.viagem[0])) expect(Math.abs(a.cabine)).toBeLessThanOrEqual(0.012 + 1e-9)
    // Na chegada passa do piso no máximo 2,5 cm e volta: depois do assento, parada no andar.
    const depois = amostras.filter((a) => a.t > R.viagem[1])
    expect(Math.max(...depois.map((a) => Math.abs(a.cabine - sentido * R.andar)))).toBeLessThanOrEqual(0.025)
    for (const a of depois.filter((a) => a.t >= R.viagem[1] + R.assento)) expect(a.cabine).toBeCloseTo(sentido * R.andar, 9)
    // A grade está dobrada na direita no começo e fechada (barra da frente na esquerda) antes de o freio soltar.
    expect(primeira.barraDaFrente).toBeGreaterThan(0.3)
    expect(amostras.find((a) => a.t === R.partida)?.barraDaFrente).toBeCloseTo(-0.53, 6)
  })

  it('entra do preto, fica visível na viagem e volta ao preto; o .json bate com o roteiro e não passa de 5 s', () => {
    const cena = abrir(criarSubindo, false)
    expect(cena.em(0).fade).toBe(1)
    expect(cena.em(R.fadeEntrada).fade).toBe(0)
    expect(cena.em(R.viagem[1]).fade).toBe(0)
    expect(cena.em(R.duracao).fade).toBe(1)
    for (const meta of [metaSubindo, metaDescendo]) {
      expect(meta.duracaoNaturalS).toBe(R.duracao)
      expect(meta.duracaoNaturalS).toBeLessThanOrEqual(5)
      expect(meta.quadroDaMiniaturaS).toBeGreaterThan(R.viagem[0])
      expect(meta.quadroDaMiniaturaS).toBeLessThan(R.viagem[1])
    }
    expect(metaSubindo.nome).toBe('Cabine subindo')
    expect(metaDescendo.nome).toBe('Cabine descendo')
  })
})

describe('cabine com movimento reduzido', () => {
  it.each(CENAS)('%s: câmera sem tremor nem aceno, lâmpada sem piscar, um corte seco no meio da viagem', (_nome, criar, sentido) => {
    const cena = abrir(criar, true)
    const amostras = tempos().map((t) => ({ t, ...cena.em(t) }))
    const mudancas = amostras.filter((a, i) => i > 0 && a.olho !== amostras[i - 1].olho)
    expect(mudancas).toHaveLength(1)
    expect(mudancas[0].t).toBeCloseTo(R.corteReduzido, 9)
    expect(mudancas[0].cabine).toBe(sentido * R.andar)
    expect(new Set(amostras.map((a) => a.inclinacao)).size).toBe(1)
    expect(new Set(amostras.map((a) => a.rolagem))).toEqual(new Set([0]))
    expect(new Set(amostras.map((a) => a.lampada)).size).toBe(1)
    // O corte acontece com a tela preta: mergulho curto, claro de novo 0,3 s antes e depois.
    expect(cena.em(R.corteReduzido).fade).toBe(1)
    expect(cena.em(R.corteReduzido - 0.3).fade).toBe(0)
    expect(cena.em(R.corteReduzido + 0.3).fade).toBe(0)
    expect(abrir(criar, false).em(R.corteReduzido).fade).toBe(0)
  })
})

describe('som da cabine', () => {
  it.each([1, -1] as const)('sentido %d: pistas em ordem, antes da cortina, e o sopro quando o olho cruza a laje', (sentido) => {
    const pistas = pistasDaCabine(sentido)
    for (let i = 1; i < pistas.length; i++) expect(pistas[i].t).toBeGreaterThanOrEqual(pistas[i - 1].t)
    for (const p of pistas) {
      expect(p.t).toBeGreaterThan(0)
      expect(p.t).toBeLessThan(R.fadeSaida[0])
    }
    expect(pistas.filter((p) => p.tipo === 'elo').every((p) => p.t > R.grade[0] && p.t < R.grade[1])).toBe(true)
    expect(pistas.find((p) => p.tipo === 'trinco')?.t).toBe(R.grade[1])
    expect(pistas.find((p) => p.tipo === 'chegada')?.t).toBe(R.viagem[1])
    const laje = pistas.find((p) => p.tipo === 'laje')
    if (!laje) throw new Error('sem a pista da laje')
    // O olho no meio da laje entre os dois andares (36 cm de laje, o meio a 18 cm do piso de cima).
    const olho = alturaDaCabine(laje.t, false, sentido) + R.olho
    const meioDaLaje = sentido === 1 ? R.andar - 0.18 : -0.18
    expect(olho).toBeCloseTo(meioDaLaje, 3)
  })
})
