import { Container, Geometry, GlProgram, Mesh, Shader, UniformGroup, type Renderer, type TextureSource } from 'pixi.js'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { fracoesDaCor } from '../../lib/corDoAmbiente'
import { aquecerPrograma } from '../aquecerPrograma'
import { telaVazia, texturaDoRuido } from '../drawNeblina'
import { PIXEL_DO_CEU, PIXEL_DO_VEU, VERTICE_DO_CEU } from './glsl'

/**
 * O CÉU E O VÉU NO PALCO (31/12/2026): dois retângulos do tamanho da vista, com os mesmos números (`numerosDoCeu`, que as miniaturas também
 * usam). O céu fica embaixo da neblina e multiplica o mapa; o véu, por cima de tudo o que é do mapa. Os shaders compilam em segundo plano.
 */

/** O que muda a cada quadro. As medidas são em px de mundo. */
export interface InstanteDoCeu {
  readonly n: NumerosDaAtmosfera
  readonly vista: { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }
  readonly mapa: { readonly largura: number; readonly altura: number; readonly grid: number }
  readonly tempo: number
  readonly deriva: readonly [number, number, number, number]
  readonly vento: readonly [number, number]
  /** 0 a 1. */
  readonly clarao: number
  /** Em fração da tela. */
  readonly foco: readonly [number, number]
  readonly raio: { readonly x: number; readonly y: number; readonly forca: number } | null
  /** Quanto a casa tapa o céu nesta tela: a jogadora está nela; o mestre vê o telhado por cima. */
  readonly casaProtege: number
  /** 0 a 1: quem está dentro de casa ou na caverna não tem o céu na beira da tela. */
  readonly abafado: number
}

export interface NumerosDoCeu {
  readonly uVista: Float32Array
  readonly uMapa: Float32Array
  readonly uDeriva: Float32Array
  readonly uVento: Float32Array
  readonly uLuz: Float32Array
  readonly uNuvens: Float32Array
  readonly uLuzes: Float32Array
  readonly uResto: Float32Array
  readonly uBranco: Float32Array
  readonly uVinheta: Float32Array
  readonly uFoco: Float32Array
  readonly uRaio: Float32Array
}

export const novosNumerosDoCeu = (): NumerosDoCeu => ({
  uVista: new Float32Array(4), uMapa: new Float32Array(2), uDeriva: new Float32Array(4), uVento: new Float32Array(2), uLuz: new Float32Array(4), uNuvens: new Float32Array(4),
  uLuzes: new Float32Array(4), uResto: new Float32Array(4), uBranco: new Float32Array(4), uVinheta: new Float32Array(4), uFoco: new Float32Array(2), uRaio: new Float32Array(4),
})

/** Até onde vai o clarão em volta do raio, em casas. */
const CLARAO_DO_RAIO_EM_CASAS = 11
/** A massa de nuvem na beira só aparece com o céu carregado: metade das nuvens é só sombra no chão. */
const massaNasBeiras = (nuvens: number): number => Math.min(1, Math.max(0, (nuvens - 0.4) / 0.35))

/** Os números do instante nos lugares que o shader lê. */
export function numerosDoCeu(v: NumerosDoCeu, { n, vista, mapa, deriva, vento, clarao, foco, raio, casaProtege, abafado }: InstanteDoCeu): void {
  v.uVista.set([vista.x, vista.y, Math.max(1, vista.largura), Math.max(1, vista.altura)])
  v.uMapa.set([Math.max(1, mapa.largura), Math.max(1, mapa.altura)])
  v.uDeriva.set(deriva)
  v.uVento.set(vento)
  v.uLuz.set([...fracoesDaCor(n.corDaLuz), n.luz])
  v.uNuvens.set([n.nuvens, n.tamanhoDaNuvem, massaNasBeiras(n.nuvens), clarao])
  v.uLuzes.set([n.fachos, n.aurora, n.sol, n.eclipse])
  v.uResto.set([n.geada, n.fumacaAlta, casaProtege, abafado])
  v.uBranco.set([...fracoesDaCor(n.corDaBrancura), n.brancura])
  v.uVinheta.set([...fracoesDaCor(n.corDaVinheta), n.vinheta])
  v.uFoco.set(foco)
  v.uRaio.set(raio === null ? [0, 0, 1, 0] : [raio.x, raio.y, mapa.grid * CLARAO_DO_RAIO_EM_CASAS, raio.forca])
}

const temCeu = (n: NumerosDaAtmosfera, clarao: number): boolean => n.nuvens > 0 || n.fachos > 0 || n.aurora > 0 || n.sol > 0 || n.eclipse > 0 || clarao > 0
const temVeu = (n: NumerosDaAtmosfera, clarao: number): boolean =>
  massaNasBeiras(n.nuvens) > 0 || n.fumacaAlta > 0 || n.brancura > 0 || n.fachos > 0 || n.aurora > 0 || n.vinheta > 0 || n.geada > 0 || clarao > 0

let programas: { readonly ceu: GlProgram; readonly veu: GlProgram } | null = null
const osProgramas = (): { readonly ceu: GlProgram; readonly veu: GlProgram } =>
  (programas ??= {
    ceu: new GlProgram({ vertex: VERTICE_DO_CEU, fragment: PIXEL_DO_CEU, name: 'atmosfera-ceu' }),
    veu: new GlProgram({ vertex: VERTICE_DO_CEU, fragment: PIXEL_DO_VEU, name: 'atmosfera-veu' }),
  })

export function aquecerOCeu(renderer: Renderer): Promise<boolean> {
  const { ceu, veu } = osProgramas()
  const aviso = '[atmosfera] o shader não compilou nesta placa; a atmosfera fica só com a cor e a névoa'
  return Promise.all([aquecerPrograma(renderer, ceu, aviso), aquecerPrograma(renderer, veu, aviso)]).then((prontos) => prontos.every(Boolean))
}

export interface CeuEVeu {
  readonly ceu: Container
  readonly veu: Container
  /** Decide, a cada quadro, o que aparece; `null` = nada. */
  mostrar: (n: NumerosDaAtmosfera | null, clarao: number) => void
  /** Põe os números, na hora do desenho: a vista já é a da câmera deste quadro. */
  desenhar: (instante: InstanteDoCeu) => void
  setSeco: (seco: TextureSource | null) => void
  destruir: () => void
}

export function criarCeuEVeu(): CeuEVeu {
  const { ceu: doCeu, veu: doVeu } = osProgramas()
  const valores = novosNumerosDoCeu()
  const vec = (value: Float32Array, type: 'vec2<f32>' | 'vec4<f32>') => ({ value, type })
  const ajustes = new UniformGroup({
    uVista: vec(valores.uVista, 'vec4<f32>'), uMapa: vec(valores.uMapa, 'vec2<f32>'), uGrade: { value: 1, type: 'f32' }, uTempo: { value: 0, type: 'f32' },
    uDeriva: vec(valores.uDeriva, 'vec4<f32>'), uVento: vec(valores.uVento, 'vec2<f32>'), uLuz: vec(valores.uLuz, 'vec4<f32>'), uNuvens: vec(valores.uNuvens, 'vec4<f32>'),
    uLuzes: vec(valores.uLuzes, 'vec4<f32>'), uResto: vec(valores.uResto, 'vec4<f32>'), uBranco: vec(valores.uBranco, 'vec4<f32>'), uVinheta: vec(valores.uVinheta, 'vec4<f32>'),
    uFoco: vec(valores.uFoco, 'vec2<f32>'), uRaio: vec(valores.uRaio, 'vec4<f32>'),
  })
  const ruido = texturaDoRuido()
  const vazia = telaVazia()
  const malha = (glProgram: GlProgram, nome: string): Mesh<Geometry, Shader> => {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]),
    })
    const mesh = new Mesh<Geometry, Shader>({ geometry, shader: new Shader({ glProgram, resources: { atmosfera: ajustes, uRuido: ruido, uSeco: vazia } }) })
    mesh.label = nome
    mesh.eventMode = 'none'
    mesh.visible = false
    return mesh
  }
  const [ceu, veu] = [malha(doCeu, 'ceuDaAtmosfera'), malha(doVeu, 'veuDaAtmosfera')]
  ceu.blendMode = 'multiply'
  return {
    ceu,
    veu,
    mostrar(n, clarao) {
      ceu.visible = n !== null && temCeu(n, clarao)
      veu.visible = n !== null && temVeu(n, clarao)
    },
    desenhar(instante) {
      numerosDoCeu(valores, instante)
      ajustes.uniforms.uGrade = Math.max(1, instante.mapa.grid)
      ajustes.uniforms.uTempo = instante.tempo
      ajustes.update()
    },
    setSeco(seco) {
      for (const mesh of [ceu, veu]) if (mesh.shader !== null) mesh.shader.resources.uSeco = seco ?? vazia
    },
    destruir() {
      for (const mesh of [ceu, veu]) mesh.destroy()
      ruido.destroy()
      vazia.destroy()
    },
  }
}
