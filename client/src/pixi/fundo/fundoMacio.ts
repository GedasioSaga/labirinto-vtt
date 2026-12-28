/**
 * O FUNDO MACIO (27/12/2026): o céu, a água, a areia e a neve de um mapa grande, sem ladrilho. O desenho sai da posição no
 * mapa. A parte cara é assada UMA vez em textura, na placa, aos poucos (nenhuma tarefa longa); por quadro a tela só a lê, com
 * um detalhe pequeno que aparece de perto. Cor, hora, desfoque e escuro mudam na hora, sem assar de novo.
 *
 * Placa que não aguenta (sem textura de ponto flutuante, shader que não compila) devolve `null`, e `fundoDaCena.ts` fica com o
 * ladrilho de antes.
 */
import { Buffer, BufferUsage, Container, Geometry, GlProgram, Mesh, RenderTexture, Shader, State, UniformGroup, type Renderer, type TextureSource } from 'pixi.js'
import { FICHA_DO_FUNDO } from '../../regras/fundoDaCena'
import type { Periodo } from '../../types/map'
import type { IdDoFundo } from '../../types/mapa/vista'
import { aquecerPrograma } from '../aquecerPrograma'
import { ALTURA_DO_DESERTO, coresDoDeserto, PIXEL_DO_DESERTO } from './areiaGrande'
import { ALTURA_DAS_NUVENS, coresDasNuvens, LUZ_DAS_NUVENS, PIXEL_DAS_NUVENS } from './ceuAberto'
import { coresDasEstrelas, coresDasNebulosas, NUMEROS_POR_ESTRELA, PIXEL_DAS_ESTRELAS, PIXEL_DAS_NEBULOSAS, sortearEstrelas, VERTICE_DAS_ESTRELAS } from './ceuDeEstrelas'
import { escalaDoMapa, escalaDoTamanho, lenteDoFundo, quadroDaImagem, type DesenhoNoPalco, type MovimentoDoFundo, type PedidoDoDesenho, type QuadroDoFundo } from './desenhoNoPalco'
import { ALTURA_DO_FUNDO_DO_MAR, coresDoFundoDoMar, PIXEL_DO_FUNDO_DO_MAR } from './fundoDoMarGrande'
import { LUZ_DO_CHAO } from './luzDoChao'
import { ALTURA_DA_TEMPESTADE, ALTURA_DO_MAR, coresDaTempestade, coresDoMar, LUZ_DAS_ONDAS, PIXEL_DA_TEMPESTADE, PIXEL_DO_MAR } from './marGrande'
import { ALTURA_DA_NEVE, coresDaNeve, PIXEL_DA_NEVE } from './neveGrande'
import { PIXEL_DO_DETALHE, PIXEL_DO_RUIDO_LARGO, VERTICE_DA_TELA, VERTICE_DE_ASSAR } from './ruidoDoFundo'
import { fracoes } from './tintasDoFundo'

const LADO_DO_DESENHO = 2048
const LADO_DO_LARGO = 1024
const LADO_DO_DETALHE = 512
/** Cada textura é assada em quadrados deste lado, uns poucos por quadro. */
const LADO_DO_QUADRADO = 512
const QUADRADOS_POR_QUADRO = 2
/** Quantas vezes o lado do mapa o desenho cobre antes de repetir: mais do que a tela alcança com o zoom mais longe. */
const COBRE = 1.45
const CORES_NO_SHADER = 8
/** O lado do desenho dos fundos rentes ao mapa: cobre o mapa de 200 x 200 e a margem antes de repetir. */
const PERIODO_DO_CHAO = 160

interface FichaMacia {
  /** Assado antes, para o mapa inteiro. Sem isto, a tela só usa o ruído largo e o detalhe. */
  readonly base?: { readonly altura: string; readonly luz: string }
  readonly pixel: string
  readonly cores: (cor: string, hora: Periodo) => readonly string[]
  /** O lado do desenho em casas dele, no mapa de 200 x 200. */
  readonly periodo: number
  readonly comEstrelas?: { readonly quantas: number; readonly menorLado: number }
  readonly escuroDeFabrica: number
}

const FICHAS: Partial<Readonly<Record<IdDoFundo, FichaMacia>>> = {
  nuvens: { base: { altura: ALTURA_DAS_NUVENS, luz: LUZ_DAS_NUVENS }, pixel: PIXEL_DAS_NUVENS, cores: coresDasNuvens, periodo: 320, escuroDeFabrica: 14 },
  marAberto: { base: { altura: ALTURA_DO_MAR, luz: LUZ_DAS_ONDAS }, pixel: PIXEL_DO_MAR, cores: coresDoMar, periodo: PERIODO_DO_CHAO, escuroDeFabrica: 0 },
  marDeTempestade: { base: { altura: ALTURA_DA_TEMPESTADE, luz: LUZ_DAS_ONDAS }, pixel: PIXEL_DA_TEMPESTADE, cores: coresDaTempestade, periodo: PERIODO_DO_CHAO, escuroDeFabrica: 0 },
  fundoDoMar: { base: { altura: ALTURA_DO_FUNDO_DO_MAR, luz: LUZ_DO_CHAO }, pixel: PIXEL_DO_FUNDO_DO_MAR, cores: coresDoFundoDoMar, periodo: PERIODO_DO_CHAO, escuroDeFabrica: 0 },
  deserto: { base: { altura: ALTURA_DO_DESERTO, luz: LUZ_DO_CHAO }, pixel: PIXEL_DO_DESERTO, cores: coresDoDeserto, periodo: PERIODO_DO_CHAO, escuroDeFabrica: 0 },
  neve: { base: { altura: ALTURA_DA_NEVE, luz: LUZ_DO_CHAO }, pixel: PIXEL_DA_NEVE, cores: coresDaNeve, periodo: PERIODO_DO_CHAO, escuroDeFabrica: 0 },
  estrelas: { pixel: PIXEL_DAS_NEBULOSAS, cores: coresDasEstrelas, periodo: 520, comEstrelas: { quantas: 6200, menorLado: 140 }, escuroDeFabrica: 24 },
}

export const ehMacio = (fundo: IdDoFundo): boolean => FICHAS[fundo] !== undefined

/* ------------------------------------------------------------ assar */

const programas = new Map<string, GlProgram>()
function programa(vertex: string, fragment: string, name: string): GlProgram {
  const guardado = programas.get(name)
  if (guardado !== undefined) return guardado
  const novo = new GlProgram({ vertex, fragment, name })
  programas.set(name, novo)
  return novo
}

const retangulo = (): Geometry =>
  new Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]) })

const proximoQuadro = (): Promise<void> => new Promise((pronto) => requestAnimationFrame(() => pronto()))

interface Forno {
  readonly renderer: Renderer
  /** O pedido ainda vale? `false` para no meio. */
  readonly vale: () => boolean
}

interface Assado {
  readonly programa: GlProgram
  readonly lado: number
  readonly formato?: 'rg16float'
  readonly recursos?: Record<string, TextureSource>
  readonly grao?: number
}

async function assar({ renderer, vale }: Forno, { programa: glProgram, lado, formato, recursos = {}, grao = 1 }: Assado): Promise<RenderTexture | null> {
  const textura = RenderTexture.create({
    width: lado, height: lado, resolution: 1, antialias: false, autoGenerateMipmaps: true,
    addressMode: 'repeat', scaleMode: 'linear', mipmapFilter: 'linear', ...(formato === undefined ? {} : { format: formato }),
  })
  const parte = new Float32Array([0, 0, LADO_DO_QUADRADO, lado])
  const geometry = retangulo()
  const shader = new Shader({ glProgram, resources: { ...recursos, forno: new UniformGroup({ uParte: { value: parte, type: 'vec4<f32>' }, uGrao: { value: grao, type: 'i32' } }) } })
  const mesh = new Mesh<Geometry, Shader>({ geometry, shader })
  // Os quatro canais são dados, e não cor: nada de misturar pela opacidade.
  mesh.state = new State()
  mesh.state.blend = false
  const palco = new Container()
  palco.addChild(mesh)
  let feitos = 0
  let inteira = true
  for (let y = 0; y < lado && inteira; y += LADO_DO_QUADRADO) {
    for (let x = 0; x < lado; x += LADO_DO_QUADRADO) {
      if (feitos > 0 && feitos % QUADRADOS_POR_QUADRO === 0) await proximoQuadro()
      if (!vale()) { inteira = false; break }
      parte[0] = x
      parte[1] = y
      renderer.render({ container: palco, target: textura, clear: feitos === 0, clearColor: [0, 0, 0, 0] })
      feitos += 1
    }
  }
  palco.destroy({ children: true })
  geometry.destroy(true)
  shader.destroy()
  if (!inteira) {
    textura.destroy(true)
    return null
  }
  textura.source.updateMipmaps()
  await proximoQuadro()
  return textura
}

/* ------------------------------------------------------------ na tela */

interface CopiaMacia {
  readonly no: Container
  readonly tela: Float32Array
  readonly cam: Float32Array
  readonly lente: Float32Array
  readonly medida: Float32Array
  readonly vida: Float32Array
  readonly anda: Float32Array
  readonly tinta: Float32Array
  readonly cor: Float32Array
  readonly nebulosas: { readonly a: Float32Array; readonly b: Float32Array } | null
  readonly soltar: () => void
}

/** O "Desfoque" (0 a 20 px) em níveis de redução da textura; até 3, o de fábrica das alturas, quase não se nota. */
const desfoqueEmNiveis = (px: number): number => (px <= 3 ? px * 0.06 : 0.18 + (px - 3) * 0.32)
/** E quanto do detalhe de perto sobra com ele. */
const detalheCom = (px: number): number => 1.12 / (1 + Math.max(0, px) * 0.05 + Math.max(0, px - 3) * 0.4)

/** De quantas em quantas casas a corrida dá a volta: antes que a conta da placa perca o ponto. Uma hora e tanto no rápido. */
const VOLTA_DA_CORRIDA = 40_000

/** Quantas vezes repetir os gomos para o desenho cobrir o mapa quando o "Tamanho" o encolhe. */
function graoPara(ficha: FichaMacia, lado: number, tamanho: number): number {
  const cobre = ficha.periodo * escalaDoMapa(lado) * escalaDoTamanho(tamanho)
  return Math.min(4, Math.max(1, Math.ceil((lado * COBRE) / cobre)))
}

export async function criarFundoMacio(renderer: Renderer, pedido: PedidoDoDesenho, vale: () => boolean): Promise<DesenhoNoPalco | null> {
  const ficha = FICHAS[pedido.fundo]
  if (ficha === undefined || !('gl' in renderer) || renderer.gl.getExtension('EXT_color_buffer_float') === null) return null
  const { base, comEstrelas } = ficha
  const daTela = programa(VERTICE_DA_TELA, ficha.pixel, `fundo-${pedido.fundo}`)
  const doLargo = programa(VERTICE_DE_ASSAR, PIXEL_DO_RUIDO_LARGO, 'fundo-largo')
  const doDetalhe = programa(VERTICE_DE_ASSAR, PIXEL_DO_DETALHE, 'fundo-detalhe')
  const daAltura = base === undefined ? null : programa(VERTICE_DE_ASSAR, base.altura, `fundo-${pedido.fundo}-altura`)
  const daLuz = base === undefined ? null : programa(VERTICE_DE_ASSAR, base.luz, `fundo-${pedido.fundo}-luz`)
  const dasEstrelas = comEstrelas === undefined ? null : programa(VERTICE_DAS_ESTRELAS, PIXEL_DAS_ESTRELAS, 'fundo-pontos')
  const todos = [daTela, doLargo, doDetalhe, daAltura, daLuz, dasEstrelas].filter((p): p is GlProgram => p !== null)
  const compilaram = await Promise.all(todos.map((p) => aquecerPrograma(renderer, p, '[fundo] o desenho novo não roda nesta placa; fica o de antes')))
  if (compilaram.includes(false) || !vale()) return null

  const forno = { renderer, vale }
  const grao = graoPara(ficha, pedido.lado, pedido.tamanho)
  const texturas: RenderTexture[] = []
  const guardar = (t: RenderTexture | null): TextureSource | null => {
    if (t === null) return null
    texturas.push(t)
    return t.source
  }
  const soltarTexturas = () => { for (const t of texturas.splice(0)) t.destroy(true) }
  const largo = guardar(await assar(forno, { programa: doLargo, lado: LADO_DO_LARGO }))
  const detalhe = largo === null ? null : guardar(await assar(forno, { programa: doDetalhe, lado: LADO_DO_DETALHE }))
  let desenho: TextureSource | null = null
  if (daAltura !== null && daLuz !== null && detalhe !== null) {
    const altura = await assar(forno, { programa: daAltura, lado: LADO_DO_DESENHO, formato: 'rg16float', grao })
    desenho = altura === null ? null : guardar(await assar(forno, { programa: daLuz, lado: LADO_DO_DESENHO, recursos: { uAltura: altura.source } }))
    altura?.destroy(true)
  }
  if (largo === null || detalhe === null || (daAltura !== null && desenho === null) || !vale()) {
    soltarTexturas()
    return null
  }

  const periodo = ficha.periodo * grao
  const geometria = retangulo()
  const pontos = comEstrelas === undefined ? null : new Buffer({ data: sortearEstrelas(periodo, comEstrelas.quantas * grao * grao), usage: BufferUsage.VERTEX | BufferUsage.COPY_DST })
  const estrelas = pontos === null ? null : new Geometry({
    topology: 'point-list',
    attributes: {
      aEstrela: { buffer: pontos, format: 'float32x4', stride: NUMEROS_POR_ESTRELA * 4, offset: 0 },
      aCor: { buffer: pontos, format: 'float32x3', stride: NUMEROS_POR_ESTRELA * 4, offset: 16 },
    },
  })

  const criarCopia = (porTras: boolean): CopiaMacia => {
    const no = new Container()
    const [tela, cam, lente, medida, tinta, cor] = [new Float32Array(2), new Float32Array(2), new Float32Array(4), new Float32Array(4), new Float32Array([1, 1, 1]), new Float32Array(CORES_NO_SHADER * 3)]
    const [vida, anda] = [new Float32Array(4), new Float32Array(2)]
    const comum = new UniformGroup({
      uTela: { value: tela, type: 'vec2<f32>' }, uCam: { value: cam, type: 'vec2<f32>' }, uLente: { value: lente, type: 'vec4<f32>' },
      uMedida: { value: medida, type: 'vec4<f32>' }, uVida: { value: vida, type: 'vec4<f32>' }, uAnda: { value: anda, type: 'vec2<f32>' }, uTinta: { value: tinta, type: 'vec3<f32>' }, uCor: { value: cor, type: 'vec3<f32>', size: CORES_NO_SHADER },
    })
    const nebulosas = comEstrelas === undefined ? null : { a: new Float32Array(15), b: new Float32Array(15) }
    const doCeu = nebulosas === null ? {} : { nebulosas: new UniformGroup({ uCorA: { value: nebulosas.a, type: 'vec3<f32>', size: 5 }, uCorB: { value: nebulosas.b, type: 'vec3<f32>', size: 5 } }) }
    const shader = new Shader({ glProgram: daTela, resources: { uLargo: largo, uDetalhe: detalhe, ...(desenho === null ? {} : { uDesenho: desenho }), comum, ...doCeu } })
    no.addChild(new Mesh<Geometry, Shader>({ geometry: geometria, shader }))
    let dosPontos: Shader | null = null
    if (estrelas !== null && dasEstrelas !== null) {
      dosPontos = new Shader({ glProgram: dasEstrelas, resources: { comum } })
      no.addChildAt(new Mesh<Geometry, Shader>({ geometry: estrelas, shader: dosPontos }), porTras ? 0 : 1)
    }
    return { no, tela, cam, lente, medida, vida, anda, tinta, cor, nebulosas, soltar: () => { shader.destroy(); dosPontos?.destroy() } }
  }
  const copias = [criarCopia(false), criarCopia(true)] as const

  const pintar = ({ cor = FICHA_DO_FUNDO[pedido.fundo].cor, hora, jaEscuro = false, desfoque = 0 }: PedidoDoDesenho): void => {
    const cores = ficha.cores(cor, jaEscuro ? 'dia' : hora)
    const doCeu = comEstrelas === undefined ? null : coresDasNebulosas(cor)
    for (const c of copias) {
      cores.forEach((q, i) => c.cor.set(fracoes(q), i * 3))
      if (doCeu !== null) { c.nebulosas?.a.set(doCeu.a); c.nebulosas?.b.set(doCeu.b) }
      c.medida.set([periodo, desfoqueEmNiveis(desfoque), detalheCom(desfoque), comEstrelas === undefined ? pedido.lado : Math.max(comEstrelas.menorLado, pedido.lado / escalaDoMapa(pedido.lado))])
    }
  }
  pintar(pedido)

  let movimento: MovimentoDoFundo | null = null
  const voltaDaCorrida = Math.round(VOLTA_DA_CORRIDA / periodo) * periodo

  return {
    nos: [copias[0].no, copias[1].no],
    escuroDeFabrica: ficha.escuroDeFabrica,
    aceitar(novo) {
      if (novo.fundo !== pedido.fundo || novo.lado !== pedido.lado || graoPara(ficha, novo.lado, novo.tamanho) !== grao) return false
      pintar(novo)
      return true
    },
    tingir(copia, tinta) {
      copias[copia].tinta.set(tinta)
    },
    mover(m) {
      movimento = m
      return false
    },
    sincronizar(quadroPedido: QuadroDoFundo) {
      const { quadro, k } = quadroDaImagem(quadroPedido)
      const { meio, pxPorCasa, escala, fundura } = lenteDoFundo(quadro)
      // A imagem exportada é a do fundo parado.
      const m = quadro.dePassagem ? null : movimento
      const [andaX, andaY] = m === null ? [0, 0] : [(m.casas[0] / escala) % voltaDaCorrida, (m.casas[1] / escala) % voltaDaCorrida]
      for (const c of copias) {
        c.no.scale.set(k)
        c.tela[0] = quadro.tela.width
        c.tela[1] = quadro.tela.height
        c.cam[0] = meio[0] + andaX
        c.cam[1] = meio[1] + andaY
        c.anda[0] = andaX
        c.anda[1] = andaY
        c.vida[0] = m?.fase ?? 0
        c.vida[1] = m?.forca ?? 0
        c.vida[2] = m?.correu === true ? 1 : 0
        c.lente[0] = pxPorCasa
        c.lente[1] = escala
        c.lente[2] = fundura
        c.lente[3] = quadro.dePassagem ? k : renderer.resolution
      }
    },
    destruir() {
      for (const c of copias) {
        c.no.destroy({ children: true })
        c.soltar()
      }
      geometria.destroy(true)
      estrelas?.destroy(true)
      soltarTexturas()
    },
  }
}
