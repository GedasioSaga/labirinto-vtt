import { Container } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import type { DesenhoNoPalco, PedidoDoDesenho, QuadroDoFundo } from './fundo/desenhoNoPalco'
import { criarFundoDaCena, type FundoEscolhido } from './fundoDaCena'

const criados = vi.hoisted((): { pedido: PedidoDoDesenho; quadros: QuadroDoFundo[]; destruido: boolean }[] => [])
// A placa e o canvas não existem no jsdom: aqui só importa o que o fundo pede ao desenho.
vi.mock('./fundo/criarDesenho', () => ({
  criarDesenho: async (pedido: PedidoDoDesenho): Promise<DesenhoNoPalco> => {
    const eu = { pedido, quadros: [] as QuadroDoFundo[], destruido: false }
    criados.push(eu)
    return {
      nos: [new Container({ label: 'desenho' }), new Container({ label: 'desenho' })],
      escuroDeFabrica: 0,
      aceitar: (novo) => novo.fundo === pedido.fundo && novo.lado === pedido.lado,
      tingir: () => undefined,
      sincronizar: (quadro) => { eu.quadros.push(quadro) },
      destruir: () => { eu.destruido = true },
    }
  },
}))

it('um desenho para as duas cópias: a cor muda sem outro desenho, outro fundo troca, e a imagem exportada não pede pedaço novo', async () => {
  const palco = new Container()
  const mundo = palco.addChild(new Container())
  const mapa = { largura: 12800, altura: 9600, casa: 64 }
  const ceu: FundoEscolhido = { paisagem: 'nuvens', tamanho: 62, desfoque: 2, escuro: 18, mexe: 60 }
  const naTela: string[] = []
  const pintando: boolean[] = []
  const fundo = criarFundoDaCena({ palco, mundo, tela: () => ({ width: 800, height: 600 }), aoTrocar: (p) => naTela.push(p), aoPintar: (sim) => pintando.push(sim) })
  const mostrar = async (escolhido: FundoEscolhido) => {
    const antes = naTela.length
    fundo.mostrar(escolhido, mapa, true)
    return vi.waitFor(() => expect(naTela.length).toBeGreaterThan(antes))
  }

  await mostrar(ceu)
  expect(criados.map((c) => [c.pedido.fundo, c.pedido.lado])).toEqual([['nuvens', 200]])
  expect(palco.children.map((no) => [no.label, no.children.some((n) => n.label === 'desenho')])).toEqual([['fundoDaCena', true], [mundo.label, false], ['fundoNoNuncaVisto', true]])

  fundo.mostrar({ ...ceu, cor: '#aa7755' }, mapa, true)
  expect(criados).toHaveLength(1)
  fundo.comTamanho({ width: 4000, height: 3000 }, () => undefined)
  expect(criados[0].quadros.find((q) => q.tela.width === 4000)?.dePassagem).toBe(true)
  expect(criados[0].quadros.at(-1)).toMatchObject({ tela: { width: 800 }, dePassagem: false })

  await mostrar({ ...ceu, paisagem: 'rio' })
  expect(criados.map((c) => [c.pedido.fundo, c.destruido])).toEqual([['nuvens', true], ['rio', false]])
  // O aviso do painel acende em cada desenho novo e apaga no fim; a cor que muda sozinha não o acende.
  await vi.waitFor(() => expect(pintando).toEqual([true, false, true, false]))
  fundo.destruir()
  expect(criados[1].destruido).toBe(true)
})
