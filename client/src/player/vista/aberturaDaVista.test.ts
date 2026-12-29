/**
 * ABRIR SEM TRAVAR (bugs 102 e 103, 22/12/2026): o que a primeira pintura da
 * jogadora fazia esperando, numa tarefa só de 406 a 542 ms, sai antes dela. A
 * ordem dentro do `PlayerView` é do `PlayerView.abertura.test.tsx`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Renderer } from 'pixi.js'
import { mapaSintetico } from '../../../desempenho/mapaSintetico'
import { buildFloorOutline, mapFloorClip } from '../../lib/floorContour'
import { chaoQueLimita } from '../../lib/offFloor'
import { criarRevisao } from '../../pixi/mapaDeLuz'
import { penumbraCompila } from '../../pixi/mapaDePenumbra'
import { CHAO, LADO_DO_BLOCO, ROCHA, gravarBloco } from '../../regras/caverna/malha'
import type { MapData } from '../../types/map'
import { DEFAULT_PLAYER_SETTINGS } from '../painel/ajustes'
import { compilarAntesDaCena, esperarAVezDoPixi, type VistaQueAbre } from './aberturaDaVista'
import { pecasDaLuz } from './chaoNaCena'

vi.mock('../../lib/floorContour', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../lib/floorContour')>()
  return { ...real, buildFloorOutline: vi.fn(real.buildFloorOutline) }
})

const LINK_STATUS = 0x8b82
const COMPLETION_STATUS_KHR = 0x91b1

/** Uma placa de mentira: cada programa termina na segunda pergunta; `esperas` conta as leituras que param a página. */
function placa() {
  const perguntas = new Map<object, number>()
  const conta = { ligados: 0, esperas: 0 }
  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS,
    isContextLost: () => false,
    getExtension: (nome: string) => (nome === 'KHR_parallel_shader_compile' ? {} : null),
    createShader: () => ({}),
    createProgram: () => ({}),
    shaderSource: () => {},
    compileShader: () => {},
    attachShader: () => {},
    linkProgram: () => {
      conta.ligados += 1
    },
    getShaderParameter: () => true,
    getProgramParameter: (programa: object, nome: number) => {
      const antes = perguntas.get(programa) ?? 0
      if (nome === COMPLETION_STATUS_KHR) {
        perguntas.set(programa, antes + 1)
        return antes >= 1
      }
      if (nome === LINK_STATUS && antes < 2) conta.esperas += 1
      return true
    },
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    deleteProgram: () => {},
    deleteShader: () => {},
  }
  const desenhar = vi.fn()
  return { renderer: { gl, limits: { maxBatchableTextures: 16 }, render: desenhar } as unknown as Renderer, conta, desenhar } // placa de mentira: a abertura só usa `gl`, `limits` e `render`
}

beforeEach(() => {
  vi.stubGlobal('WebGL2RenderingContext', class {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('abrir o mapa da jogadora sem travar', () => {
  it('os shaders da primeira pintura compilam com a página livre: a cena pergunta pela penumbra e a resposta já está pronta', async () => {
    const { renderer, conta, desenhar } = placa()
    desenhar.mockImplementationOnce(() => expect(conta).toEqual({ ligados: 4, esperas: 0 }))
    await compilarAntesDaCena(renderer, false)
    // Os dois do Pixi (formas e lote) e os dois da penumbra, sem nenhuma leitura que espere a placa.
    expect(conta).toEqual({ ligados: 4, esperas: 0 })
    expect(penumbraCompila(renderer)).toBe(true)
    expect(conta).toEqual({ ligados: 4, esperas: 0 })
    // O primeiro uso de cada um (as formas e os dois passos do borrão) já saiu, fora da tela, depois de compilados.
    expect(desenhar).toHaveBeenCalledTimes(3)
  })

  it('o contorno do chão pintado e o da borda que segura a luz já estão feitos quando a cena pede', async () => {
    const map = mapaSintetico({ lado: 50 })
    const vista: VistaQueAbre = { map, vision: [], explored: undefined, settings: DEFAULT_PLAYER_SETTINGS, luz: { periodo: 'noite', cor: '#203050', forca: 0.6 } }
    await esperarAVezDoPixi(() => vista, false)
    const conta = vi.mocked(buildFloorOutline)
    const feitos = conta.mock.results.map((r) => r.value as unknown)
    // Os mesmos argumentos da pintura (`redrawFloor`) e do mapa de luz (`visionSegments`): os guardados, sem refazer.
    expect(feitos).toContain(buildFloorOutline(map.floor, { step: map.floorStyle.sampleStep, clip: mapFloorClip(map) }))
    expect(feitos).toContain(buildFloorOutline(chaoQueLimita(map)))
  })

  it('o mapa que muda de tamanho redesenha as luzes, e o que não mexe nelas não', () => {
    const map = mapaSintetico({ lado: 50 })
    const revisao = criarRevisao()
    const primeira = revisao.de(pecasDaLuz(map))
    expect(revisao.de(pecasDaLuz({ ...map, tokens: [...map.tokens] }))).toBe(primeira)
    const maisLargo = revisao.de(pecasDaLuz({ ...map, width: map.width + 1 }))
    expect(maisLargo).not.toBe(primeira)
    expect(revisao.de(pecasDaLuz({ ...map, width: map.width + 1, height: map.height - 1 }))).not.toBe(maisLargo)
  })

  it('a rocha que ela passa a conhecer redesenha as luzes, e a mesma rocha de novo não', () => {
    const map = mapaSintetico({ lado: 50 })
    const comRocha = (codigo: number): MapData => ({ ...map, cavernaVista: [gravarBloco('0,0', new Uint8Array(LADO_DO_BLOCO * LADO_DO_BLOCO).fill(codigo))] })
    const revisao = criarRevisao()
    const fechada = revisao.de(pecasDaLuz(comRocha(ROCHA)))
    expect(revisao.de(pecasDaLuz(comRocha(ROCHA)))).toBe(fechada)
    expect(revisao.de(pecasDaLuz(comRocha(CHAO)))).not.toBe(fechada)
  })
})
