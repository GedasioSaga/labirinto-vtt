import { Container, type Ticker } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import type { DesenhoNoPalco, PedidoDoDesenho, QuadroDoFundo } from './fundo/desenhoNoPalco'
import { FICHA_DO_FUNDO } from '../regras/fundoDaCena'
import { criarFundoDaCena, type FundoEscolhido } from './fundoDaCena'

const criados = vi.hoisted((): { pedido: PedidoDoDesenho; quadros: QuadroDoFundo[]; destruido: boolean }[] => [])
// A placa e o canvas não existem no jsdom: aqui só importa o que o fundo pede ao desenho.
vi.mock('./fundo/criarDesenho', () => ({
  criarDesenho: async (pedido: PedidoDoDesenho): Promise<DesenhoNoPalco> => {
    const eu = { pedido, quadros: [] as QuadroDoFundo[], destruido: false }
    criados.push(eu)
    const nos: DesenhoNoPalco['nos'] = [new Container({ label: 'desenho' }), new Container({ label: 'desenho' })]
    return {
      nos,
      escuroDeFabrica: 0,
      aceitar: (novo) => novo.fundo === pedido.fundo && novo.lado === pedido.lado,
      tingir: () => undefined,
      sincronizar: (quadro) => { eu.quadros.push(quadro) },
      destruir: () => {
        eu.destruido = true
        for (const no of nos) no.destroy()
      },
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

it('em outra cena o desenho velho sai na hora, fica o tom do novo, e ele aparece aos poucos; sem movimento, de uma vez', async () => {
  criados.length = 0
  const palco = new Container()
  const mundo = palco.addChild(new Container())
  const tiques = new Set<(t: Pick<Ticker, 'deltaMS'>) => void>()
  const bater = (deltaMS: number) => { for (const f of [...tiques]) f({ deltaMS }) }
  let parado = false
  const naTela: string[] = []
  const ticker: Pick<Ticker, 'add' | 'remove'> = {
    add: (f) => { tiques.add(f as never); return ticker as Ticker }, // só o `add` e o `remove` são usados aqui
    remove: (f) => { tiques.delete(f as never); return ticker as Ticker }, // idem
  }
  const fundo = criarFundoDaCena({ palco, mundo, tela: () => ({ width: 800, height: 600 }), movimento: { ticker, parado: () => parado, pedir: () => undefined }, aoTrocar: (p) => naTela.push(p) })
  const ir = (paisagem: string, cena: string) => fundo.mostrar({ paisagem, tamanho: 100, desfoque: 0, escuro: 0, mexe: 100 }, { largura: 800, altura: 500, casa: 50, cena }, true)
  /** O que se vê em cada cópia, na ordem de pintar: o desenho, ou a cor lisa com a força dela. */
  const vistos = () => palco.children.filter((no) => no !== mundo).map((no) => no.children.filter((n) => n.visible).map((n) => (n.label === 'desenho' ? 'desenho' : [n.tint, Number(n.alpha.toFixed(2))])))

  ir('mata', 'a')
  await vi.waitFor(() => expect(criados).toHaveLength(1))
  await vi.waitFor(() => expect(tiques.size).toBe(1))
  bater(300)
  expect(vistos()).toEqual([['desenho'], ['desenho']])

  ir('tunel', 'b')
  expect(criados[0].destruido, 'a mata não fica na cena do túnel nem um quadro').toBe(true)
  const tom = Number.parseInt(FICHA_DO_FUNDO.tunel.tom.slice(1), 16)
  expect(vistos()).toEqual([[[tom, 1]], [[tom, 1]]])
  await vi.waitFor(() => expect(vistos()).toEqual([['desenho', [tom, 1]], [[tom, 1], 'desenho']]))
  bater(125)
  expect(vistos()[0]).toEqual(['desenho', [tom, 0.13]])
  expect(naTela.at(-1)).toBe('mata')
  bater(130)
  expect([vistos(), tiques.size, naTela.at(-1)]).toEqual([[['desenho'], ['desenho']], 0, 'tunel'])

  parado = true
  ir('mata', 'a')
  await vi.waitFor(() => expect(naTela.at(-1)).toBe('mata'))
  expect([vistos(), tiques.size]).toEqual([[['desenho'], ['desenho']], 0])
  fundo.destruir()
})
