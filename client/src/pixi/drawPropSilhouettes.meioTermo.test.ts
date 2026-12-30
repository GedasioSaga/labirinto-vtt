import { afterEach, describe, expect, it, vi } from 'vitest'
import { Graphics, type Texture } from 'pixi.js'
import type { Prop, TipoMobilia } from '../types/map'
import { trocarObraNoTeste } from '../lib/estiloDoMapa'
import { criarMovel } from '../lib/mobilia'
import { ehMovelDeImagem } from '../lib/mobilia/moveisDeImagem'
import { TIPOS_MOBILIA } from '../lib/mobilia/tipos'
import { ehMovelDeApoio } from '../regras/interior/acabamento/superficies'
import { alturaDoTampo, alturasDasCoisas } from '../regras/interior/alturaDoTampo'
import { GRADE_DE_REFERENCIA, montarCena } from '../texturas/meioTermo/moveis'
import { perfilDoTresQuartos, subidaDoPontoNaTresQuartos } from '../texturas/meioTermo/moveis/tresQuartos'
import { chaveDoMovel } from './moveis/chaveDoMovel'
import { G } from '../texturas/meioTermo/moveis/contexto'
import { carregarMoveisDoMeioTermo, drawPropSilhouettes, PROP_SILHOUETTE_FILL_COLOR } from './drawPropSilhouettes'
import { RasterDosMoveis, trocarRasterNoTeste, type ImagemDoMovel } from './rasterDosMoveis'

/**
 * Com a chave de obra do Meio-Termo, o móvel com textura sai como IMAGEM
 * (`rasterDosMoveis.ts`): o desenho de linhas fica só enquanto ela não está
 * pronta; pronta, o `Graphics` se repinta sozinho e o provisório SAI (a chave
 * de repintura do jogador não muda). O giro gira a imagem sem gerar outra.
 * Desligada, nenhum caminho novo roda.
 */

type Instruction = Graphics['context']['instructions'][number]

/** Onde se mede a altura do tampo, em frações da pegada a partir do meio dela. */
const PONTOS_DO_TAMPO: readonly (readonly [number, number])[] = [[0, 0], [-0.35, -0.2], [0.35, -0.2]]
/**
 * Os móveis que já vêm com um aparelho desenhado num desses pontos: mede-se a tábua livre, ao lado dele. Pela altura do aparelho, o que
 * o mestre põe em cima do móvel ficaria no ar.
 */
const PONTOS_DA_TABUA_LIVRE: Readonly<Partial<Record<TipoMobilia, typeof PONTOS_DO_TAMPO>>> = {
  // Os aparelhos embutidos enchem o fundo: quem conta é a tábua do operador, na frente (`superficies.ts`).
  bancadaDeRadio: [[0, 0.3], [-0.35, 0.3], [0.35, 0.3]],
  // O punho da alavanca fica bem no meio, e o manômetro, na ponta esquerda do fundo: a beira da frente da chapa.
  mesaDeComando: [[0, 0.3], [-0.35, 0.3], [0.35, 0.3]],
  // O braço da luminária passa por cima da ponta direita do fundo: a ponta da frente.
  bancadaDeInventor: [[0, 0], [-0.35, -0.2], [0.35, 0.3]],
}

function barril(extra: Partial<Prop> = {}): Prop {
  return { id: 'b', src: '', x: 100, y: 100, width: 35, height: 35, linkedMapPath: null, mobilia: 'barril', mobiliaCor: '#8b6b47', ...extra }
}

function acoes(g: Graphics): string[] {
  return g.context.instructions.map((i) => i.action)
}

function imagem(g: Graphics): Extract<Instruction, { action: 'texture' }> {
  const achada = g.context.instructions.find((i): i is Extract<Instruction, { action: 'texture' }> => i.action === 'texture')
  if (achada === undefined) throw new Error('sem imagem')
  return achada
}

function rasterComFila(): { raster: RasterDosMoveis; rodar: () => void } {
  const fatias: (() => void)[] = []
  const raster = new RasterDosMoveis({ agendar: (fatia) => fatias.push(fatia) })
  trocarRasterNoTeste(raster)
  return {
    raster,
    rodar: () => {
      while (fatias.length > 0) fatias.shift()?.()
    },
  }
}

/**
 * A chave de repintura dos objetos do JOGADOR, copiada de
 * `player/PlayerView.tsx` (`redrawPropsLayer`): se ela não muda, o jogador não
 * repinta. A imagem que fica pronta não pode mudá-la; mudar um objeto, sim.
 */
function chaveDeRepinturaDoJogador(props: readonly Prop[], scale: number, res: number, grid: number): string {
  return JSON.stringify([props, scale, res, grid])
}

/** Alfa (0..255) da imagem no ponto (px do protótipo, em volta do centro do móvel). */
function alfaNoPonto(im: ImagemDoMovel, x: number, y: number): number {
  const { x0, y0, W } = im.limites
  const i = Math.floor((x - x0) * im.S)
  const j = Math.floor((y - y0) * im.S)
  const bytes = im.textura.source.resource
  if (!(bytes instanceof Uint8ClampedArray)) throw new Error('imagem sem bytes')
  return bytes[(j * W + i) * 4 + 3]
}

/** O centro da massa do alfa da imagem, em px do protótipo em volta do centro do móvel (y para baixo). */
function centroDaMassa(im: ImagemDoMovel): { x: number; y: number } {
  const { x0, y0, W, H } = im.limites
  const bytes = im.textura.source.resource
  if (!(bytes instanceof Uint8ClampedArray)) throw new Error('imagem sem bytes')
  let soma = 0
  let sx = 0
  let sy = 0
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const a = bytes[(j * W + i) * 4 + 3]
      soma += a
      sx += a * (x0 + (i + 0.5) / im.S)
      sy += a * (y0 + (j + 0.5) / im.S)
    }
  }
  if (soma === 0) throw new Error('imagem vazia')
  return { x: sx / soma, y: sy / soma }
}

/** Os números da matriz sem o -0 (o giro de 180 dá seno -0). */
function matriz(i: Extract<Instruction, { action: 'texture' }>): number[] {
  const m = i.data.transform
  return [m.a, m.b, m.c, m.d, m.tx, m.ty].map((v) => Math.round(v * 1e9) / 1e9 + 0)
}

afterEach(() => {
  trocarObraNoTeste(false)
  trocarRasterNoTeste(null)
  vi.restoreAllMocks()
})

describe('drawPropSilhouettes com o Meio-Termo ligado', () => {
  it('antes do módulo do Meio-Termo chegar, sai a mancha sem linhas; ele chegando, o Graphics se repinta e pede a imagem', async () => {
    trocarObraNoTeste(true)
    const { raster } = rasterComFila()
    const g = new Graphics()
    // A banca da feira nasce sem cor própria: a espera dela era uma caixa preta (28/12/2026).
    drawPropSilhouettes(g, [barril(), barril({ id: 'banca', x: 200, mobiliaCor: undefined })], 1, 1)
    expect(acoes(g)).toEqual(['fill', 'fill'])
    for (const i of g.context.instructions) expect(i.action === 'fill' ? i.data.style.color : 0).not.toBe(PROP_SILHOUETTE_FILL_COLOR)
    expect(raster.geradas).toBe(0)
    await carregarMoveisDoMeioTermo()
    expect(raster.geradas).toBeGreaterThan(0)
  })

  it('o provisório SAI quando a imagem fica pronta: o Graphics se repinta sozinho, sem mudar a chave do jogador', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { raster, rodar } = rasterComFila()
    const g = new Graphics()
    const props = [barril()]
    const chaveAntes = chaveDeRepinturaDoJogador(props, 1, 1, 50)

    expect(drawPropSilhouettes(g, props, 1, 1)).toBe(1)
    // Enquanto não fica pronta: só a mancha cheia na cor do barril (madeira: vermelho > verde > azul), sem contorno nem glifo.
    expect(acoes(g)).toEqual(['fill'])
    const mancha = g.context.instructions[0]
    const cor = mancha.action === 'fill' ? mancha.data.style.color : 0
    expect((cor >> 16) & 255).toBeGreaterThan((cor >> 8) & 255)
    expect((cor >> 8) & 255).toBeGreaterThan(cor & 255)
    expect(cor).not.toBe(PROP_SILHOUETTE_FILL_COLOR)

    rodar()
    // Pronta: só a imagem, nada do provisório (caixa, contorno, glifo).
    expect(acoes(g)).toEqual(['texture'])
    const textura: Texture = imagem(g).data.image
    const bytes = textura.source.resource
    expect(bytes instanceof Uint8ClampedArray && bytes.some((b) => b > 0)).toBe(true)
    expect(imagem(g).data.alpha).toBe(1)
    expect(raster.geradas).toBe(1)
    // A chave real do jogador: a imagem pronta não a muda (nada no objeto foi tocado); mudar o objeto muda.
    expect(chaveDeRepinturaDoJogador(props, 1, 1, 50)).toBe(chaveAntes)
    expect(chaveDeRepinturaDoJogador([barril({ mobiliaCor: '#5f4532' })], 1, 1, 50)).not.toBe(chaveAntes)

    // Repintado de novo pelo dono: a mesma imagem, sem gerar outra.
    drawPropSilhouettes(g, props, 1, 1)
    expect(acoes(g)).toEqual(['texture'])
    expect(imagem(g).data.image).toBe(textura)
    expect(raster.geradas).toBe(1)
  })

  it('no canto chanfrado da caixa e no vazio do L da cadeira de lado não fica pixel do provisório', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { raster, rodar } = rasterComFila()
    const caixa = barril({ mobilia: 'caixa', width: 40, height: 40, mobiliaCor: '#a3875f' })
    const cadeira = barril({ mobilia: 'cadeira', width: 25, height: 37.5, mobiliaVista: 'lado' })
    /** Alfa de peça: a sombra no chão mais forte fica em 0,34 x 255 = 87. Opaco: o critério das provas (242). */
    const ALFA_DE_PECA = 128
    const ALFA_OPACO = 242
    for (const prop of [caixa, cadeira]) {
      const g = new Graphics()
      // Câmera a 3x: nível 3, o pixel da imagem mais fino que o chanfro.
      drawPropSilhouettes(g, [prop], 3, 1)
      expect(acoes(g)).toContain('fill')
      rodar()
      // Nenhuma instrução do provisório (caixa cheia, contorno, glifo) sobra no Graphics.
      expect(acoes(g)).toEqual(['texture'])
      const im = raster.imagemDoMovel(prop, 3, 1)
      if (im === null) throw new Error('sem imagem')
      const hw = (im.casasW * G) / 2
      const hh = (im.casasH * G) / 2
      // Ali a imagem deixa o chão aparecer: um provisório por baixo apareceria junto (a caixa chapada e o traço).
      // No canto chanfrado, o pixel não é opaco (só a borda suavizada e a sombra de contato); no vazio do L, nem peça é.
      if (prop.mobilia === 'caixa') expect(alfaNoPonto(im, -hw + 0.01, -hh + 0.01), 'canto da caixa').toBeLessThan(ALFA_OPACO)
      else expect(alfaNoPonto(im, hw - 3, -hh + 3), 'vazio do L').toBeLessThan(ALFA_DE_PECA)
    }
  })

  // Caça 12/11/2026 (V2): o móvel derivado traz o quarto de volta PINTADO também de cima (antes só a 3/4 e a placa);
  // a tela gira só o resto. Com a imagem inteira girada, a sombra pintada ia junto (a 180, para cima à esquerda).
  it('o giro de 90, 180 e 270 vai pintado na imagem (uma por quarto de volta): a tela não gira nada e a sombra cai sempre para baixo à direita', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { raster, rodar } = rasterComFila()
    const g = new Graphics()
    const texturas = new Set<Texture>()
    for (const rotation of [0, 90, 180, 270]) {
      drawPropSilhouettes(g, [barril({ rotation })], 1, 1)
      rodar()
      const colada = imagem(g)
      // Uma imagem nova a cada quarto de volta, com o giro pintado: a tela não gira nada.
      expect(texturas.has(colada.data.image), `${rotation}°`).toBe(false)
      texturas.add(colada.data.image)
      expect(matriz(colada), `${rotation}°`).toEqual([1, 0, 0, 1, 100, 100])
      const im = raster.imagemDoMovel(barril({ rotation }), 1, 1)
      if (im === null) throw new Error('sem imagem')
      expect(im.giroPintado).toBe(rotation)
      // A imagem é posta pelo centro: a pegada fica em volta de (100, 100).
      expect(colada.data.dx).toBeLessThan(-17.5 + 1)
      expect(colada.data.dx + colada.data.dw).toBeGreaterThan(17.5)
      // A sombra pintada puxa a massa da imagem para baixo à direita, NA TELA (com o giro da matriz), em todos os giros.
      const centro = centroDaMassa(im)
      const [a, b, c, d] = matriz(colada)
      expect(a * centro.x + c * centro.y, `${rotation}° x na tela`).toBeGreaterThan(0)
      expect(b * centro.x + d * centro.y, `${rotation}° y na tela`).toBeGreaterThan(0)
    }
    expect(raster.geradas).toBe(4)
  })

  // Item 15, 23/12/2026: com uma subida só para todos, a maleta e os frascos da estante flutuavam na frente das prateleiras.
  it('na 3/4, o que está em cima de um móvel sobe a altura do tampo dele, e na mesa fica como estava', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { rodar } = rasterComFila()
    const g = new Graphics()
    const sobe = (movel: Prop['mobilia'], coisa: Prop['mobilia']): number => {
      if (movel === undefined || coisa === undefined) throw new Error('sem peça')
      const props: Prop[] = [criarMovel(movel, { x: 300, y: 300 }, GRADE_DE_REFERENCIA, 'movel'), { ...criarMovel(coisa, { x: 300, y: 300 }, GRADE_DE_REFERENCIA, 'coisa'), emCima: true }]
      drawPropSilhouettes(g, [props[1]], 1, 1, 'tres-quartos', GRADE_DE_REFERENCIA, undefined, alturasDasCoisas(props, 'tres-quartos'))
      rodar()
      return 300 - matriz(imagem(g))[5]
    }
    expect([sobe('mesa', 'garrafas'), sobe('balcao', 'garrafas'), sobe('estanteDeLivros', 'garrafas'), sobe('armario', 'garrafas')]).toEqual([28, 28, 80, 76])
    // O prato já traz a altura da mesa na imagem: na estante falta só o que ela passa da mesa.
    expect([sobe('mesa', 'pratos'), sobe('estanteDeLivros', 'pratos')]).toEqual([0, 52])
    // O móvel de imagem tem um desenho só, sem tampo que suba.
    expect(sobe('mesaRedondaDeSeis', 'garrafas')).toBe(0)
  })

  it('a altura de cada tampo é a que a 3/4 dele desenha', () => {
    const erradas = TIPOS_MOBILIA.flatMap((tipo) => {
      if (!ehMovelDeApoio(tipo) || ehMovelDeImagem(tipo)) return []
      const prop = criarMovel(tipo, { x: 0, y: 0 }, GRADE_DE_REFERENCIA, tipo)
      const chave = chaveDoMovel(prop, 1, 1)
      if (chave === null) return [`${tipo} sem desenho`]
      const cena = montarCena({ ...chave.desenho, giro: 0 })
      const perfil = perfilDoTresQuartos(chave.desenho.tipo, chave.desenho.lado)
      const pontos = (PONTOS_DA_TABUA_LIVRE[tipo] ?? PONTOS_DO_TAMPO).map(([x, y]) => subidaDoPontoNaTresQuartos(cena, perfil, (x * prop.width * G) / GRADE_DE_REFERENCIA, (y * prop.height * G) / GRADE_DE_REFERENCIA))
      // O foco da mesa de cirurgia passa por cima do meio dela: ali quem conta é a mesa, nas pontas.
      const desenhada = (Math.max(...pontos.slice(tipo === 'mesaDeCirurgia' ? 1 : 0)) * GRADE_DE_REFERENCIA) / G
      return Math.abs(desenhada - alturaDoTampo(tipo)) <= 4 ? [] : [`${tipo}: ${alturaDoTampo(tipo)} e a 3/4 sobe ${desenhada.toFixed(0)}`]
    })
    expect(erradas).toEqual([])
  })

  it('móvel não quadrado que reusa a imagem de um quase igual: estica x e y cada um pelo seu fator', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { raster, rodar } = rasterComFila()
    const cama = (height: number): Prop => barril({ mobilia: 'catre', width: 50, height, mobiliaCor: '#8b6b47' })
    const g = new Graphics()
    // 2,02 casas: desenhada com esta pegada; a de 1,96 casa cai na mesma chave (2,0) e estica.
    drawPropSilhouettes(g, [cama(101)], 1, 1)
    rodar()
    drawPropSilhouettes(g, [cama(98)], 1, 1)
    expect(raster.geradas).toBe(1)
    const im = raster.imagemDoMovel(cama(98), 1, 1)
    if (im === null) throw new Error('sem imagem')
    const colada = imagem(g)
    const kx = colada.data.dw / (im.limites.W / im.S)
    const ky = colada.data.dh / (im.limites.H / im.S)
    expect(kx).toBeCloseTo(50 / (1 * G), 9)
    expect(ky).toBeCloseTo(98 / (2.02 * G), 9)
    expect(Math.abs(kx - ky)).toBeGreaterThan(0.01)
    // A pegada desenhada (-hh..hh do protótipo) cai exatamente na altura do objeto.
    const topo = colada.data.dy + (-(im.casasH * G) / 2 - im.limites.y0) * ky
    expect(topo).toBeCloseTo(-49, 9)
  })

  it('objeto sem mobília (imagem solta) segue no desenho de sempre mesmo com a fila rodada; tapete e cerca, com textura desde a MT3, viram imagem', async () => {
    await carregarMoveisDoMeioTermo()
    trocarObraNoTeste(true)
    const { raster, rodar } = rasterComFila()
    const solto: Prop = { id: 's', src: '', x: 100, y: 100, width: 50, height: 50, linkedMapPath: null }
    const g = new Graphics()
    drawPropSilhouettes(g, [solto], 1, 1)
    rodar()
    drawPropSilhouettes(g, [solto], 1, 1)
    expect(acoes(g)).not.toContain('texture')
    expect(raster.geradas).toBe(0)
    const moveis = [barril({ mobilia: 'tapete', width: 150, height: 100 }), barril({ mobilia: 'cerca', width: 100, height: 12 })]
    const h = new Graphics()
    drawPropSilhouettes(h, moveis, 1, 1)
    rodar()
    drawPropSilhouettes(h, moveis, 1, 1)
    expect(acoes(h).filter((a) => a === 'texture')).toHaveLength(2)
    expect(raster.geradas).toBe(2)
  })
})

describe('drawPropSilhouettes com o Meio-Termo desligado', () => {
  it('nenhum caminho novo roda: nada de imagem pedida nem colada', () => {
    const { raster } = rasterComFila()
    const pedir = vi.spyOn(raster, 'imagemParaDesenhar')
    const g = new Graphics()
    drawPropSilhouettes(g, [barril(), barril({ mobilia: 'catre', width: 50, height: 100 })], 1, 1)
    expect(pedir).not.toHaveBeenCalled()
    expect(acoes(g)).not.toContain('texture')
    expect(raster.geradas).toBe(0)
  })

  it('lista mista (um móvel antigo e uma peça nova): a peça nova vira imagem e o móvel antigo nem pede a dele', async () => {
    await carregarMoveisDoMeioTermo()
    const { raster, rodar } = rasterComFila()
    const pedir = vi.spyOn(raster, 'imagemParaDesenhar')
    const antigo = barril()
    const nova = barril({ id: 'v', mobilia: 'vaso', x: 200, width: 25, height: 25, mobiliaCor: '#8a5a46' })
    const g = new Graphics()
    expect(drawPropSilhouettes(g, [antigo, nova], 1, 1)).toBe(2)
    rodar()
    expect(drawPropSilhouettes(g, [antigo, nova], 1, 1)).toBe(2)
    expect(pedir).toHaveBeenCalled()
    expect(pedir.mock.calls.map(([prop]) => prop.mobilia)).not.toContain('barril')
    // A peça nova numa imagem só; o barril no desenho de linhas de sempre (fundo, contorno e glifo).
    expect(acoes(g).filter((a) => a === 'texture')).toHaveLength(1)
    expect(acoes(g)).toContain('fill')
    expect(acoes(g)).toContain('stroke')
    expect(raster.geradas).toBe(1)
  })
})
