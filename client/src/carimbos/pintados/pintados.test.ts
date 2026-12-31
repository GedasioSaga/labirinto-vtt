import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PedidoDePintura, RespostaDaPintura } from './arteDosPintados'
import { PINTADOS } from './indice'
import { pintarNoQuadro } from './pintarNoQuadro'
import { FAMILIAS_VISTAS_DE_CIMA, GRUPOS_VISTOS_DE_CIMA } from './tabela'

/**
 * AS PEÇAS VISTAS DE CIMA (22/12/2026, item 16): a tabela leve, que é o que o programa lê, diz o mesmo que os desenhos;
 * cada desenho cabe no quadro dele; e a fila que os pinta respeita a pressa e não perde pedido.
 */

/** Poucos texels bastam para ver se o desenho passou da beira, e são 8 desenhos de cada peça. */
const LADO_DO_TESTE = 40
/** Nesse tamanho a ponta de um capim que para rente à beira respinga um nada nela (medido: até 9 de 255); corte de verdade passa de 100. */
const RESPINGO_NA_BEIRA = 16
const PRAZO_DOS_DESENHOS_MS = 60_000

function ateOFim<T>(passos: Generator<void, T, void>): T {
  for (;;) {
    const passo = passos.next()
    if (passo.done === true) return passo.value
  }
}

/** O que a beira do quadro mostra (tem de ser nada) e se há desenho dentro dele. */
function lerOpacidade(pixels: Uint8ClampedArray, lado: number): { naBeira: number; dentro: number } {
  let [naBeira, dentro] = [0, 0]
  for (let i = 0; i < lado * lado; i += 1) {
    const [x, y] = [i % lado, Math.floor(i / lado)]
    const alfa = pixels[i * 4 + 3]
    if (x === 0 || y === 0 || x === lado - 1 || y === lado - 1) naBeira = Math.max(naBeira, alfa)
    else dentro = Math.max(dentro, alfa)
  }
  return { naBeira, dentro }
}

/** O trabalhador que só anota: quem responde é o teste. */
class TrabalhadorDeMentira {
  static abertos: TrabalhadorDeMentira[] = []
  onmessage: ((evento: { readonly data: RespostaDaPintura }) => void) | null = null
  onerror: ((evento: { readonly preventDefault: () => void }) => void) | null = null
  readonly pedidos: PedidoDePintura[] = []
  constructor() {
    TrabalhadorDeMentira.abertos.push(this)
  }
  postMessage(pedido: PedidoDePintura): void {
    this.pedidos.push(pedido)
  }
  terminate(): void {}
}

describe('peças vistas de cima', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    TrabalhadorDeMentira.abertos = []
  })

  it('a tabela leve repete a ficha de cada desenho, sem faltar nem sobrar, e todo grupo do painel tem peça', () => {
    const daTabela = new Map(FAMILIAS_VISTAS_DE_CIMA.flatMap((f) => Object.entries(f.pecas)))
    expect([...daTabela.keys()].sort()).toEqual([...PINTADOS.keys()].sort())
    for (const [id, { nome, casas, altura, sombra, traco }] of PINTADOS) expect({ ...daTabela.get(id), ladoCerto: undefined, brasa: undefined }, id).toEqual({ nome, casas, altura, sombra, traco })
    expect(new Set(FAMILIAS_VISTAS_DE_CIMA.map((f) => f.grupo))).toEqual(new Set(GRUPOS_VISTOS_DE_CIMA.map((g) => g.id)))
  })

  it('cada desenho aparece e cabe no quadro, nos oito giros', () => {
    const errados: string[] = []
    for (const [id, peca] of PINTADOS) {
      for (let variante = 0; variante < 8; variante += 1) {
        const { naBeira, dentro } = lerOpacidade(ateOFim(pintarNoQuadro(peca, variante, LADO_DO_TESTE)), LADO_DO_TESTE)
        if (naBeira > RESPINGO_NA_BEIRA || dentro === 0) errados.push(`${id} ${variante}: beira ${naBeira}, dentro ${dentro}`)
      }
    }
    expect(errados).toEqual([])
  }, PRAZO_DOS_DESENHOS_MS)

  it('a fila: um pedido por trabalhador, o esboço antes da arte cheia e a miniatura por último; o que cai não leva o pedido junto', async () => {
    vi.stubGlobal('Worker', TrabalhadorDeMentira)
    vi.stubGlobal('navigator', { hardwareConcurrency: 6 })
    vi.resetModules()
    const { pixelsDaPeca, VEZ } = await import('./arteDosPintados')
    const { abertos } = TrabalhadorDeMentira
    const pedir = (id: string, vez: 0 | 1 | 2) => pixelsDaPeca(id, 0, LADO_DO_TESTE, vez)

    const primeira = pedir('trevinho', VEZ.cheia)
    const miniatura = pedir('folha-avulsa', VEZ.miniatura)
    const cheia = pedir('pedra-media', VEZ.cheia)
    const esboco = pedir('pedra-media', VEZ.esboco)
    const idsDe = (t: TrabalhadorDeMentira) => t.pedidos.map((p) => p.pedido)
    // O segundo só abre quando o primeiro carregou, e leva o que tem mais pressa.
    expect(abertos.map(idsDe)).toEqual([[1]])
    abertos[0].onmessage?.({ data: { tipo: 'pronto' } })
    expect(abertos.map(idsDe)).toEqual([[1], [4]])
    const pintada = new Uint8ClampedArray([1, 2, 3, 4])
    abertos[0].onmessage?.({ data: { tipo: 'pintada', pedido: 1, pixels: pintada } })
    expect(await primeira).toBe(pintada)
    expect(abertos.map(idsDe)).toEqual([[1, 3], [4]])

    // Um cai: os dois pedidos que estavam com eles e o que esperava saem pintados pela página.
    abertos[1].onerror?.({ preventDefault: () => undefined })
    for (const pixels of await Promise.all([esboco, cheia, miniatura])) expect(pixels?.some((canal) => canal > 0)).toBe(true)
  }, PRAZO_DOS_DESENHOS_MS)
})
