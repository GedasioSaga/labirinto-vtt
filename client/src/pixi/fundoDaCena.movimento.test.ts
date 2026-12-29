import { Container } from 'pixi.js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { definirMovimento } from '../lib/movimento'
import type { ViagemDaCena } from '../regras/veiculo/viagem'
import type { DesenhoNoPalco, MovimentoDoFundo, PedidoDoDesenho } from './fundo/desenhoNoPalco'
import { criarFundoDaCena, type FundoEscolhido } from './fundoDaCena'

const movimentos = vi.hoisted((): MovimentoDoFundo[] => [])
// Sem placa no jsdom: aqui só importa quantas vezes, e com que números, o fundo manda o desenho se mexer.
vi.mock('./fundo/criarDesenho', () => ({
  criarDesenho: async (pedido: PedidoDoDesenho): Promise<DesenhoNoPalco> => ({
    nos: [new Container(), new Container()],
    escuroDeFabrica: 0,
    aceitar: (novo) => novo.fundo === pedido.fundo,
    tingir: () => undefined,
    sincronizar: () => undefined,
    mover: (m) => {
      movimentos.push(m)
      return false
    },
    destruir: () => undefined,
  }),
}))

const QUADRO_MS = 1000 / 60
const MAPA = { largura: 12800, altura: 9600, casa: 64 }
const MAR: FundoEscolhido = { paisagem: 'marAberto', tamanho: 62, desfoque: 2, escuro: 18, mexe: 60 }
const VIAGEM: ViagemDaCena = { ritmo: 2, frente: 'direita', fundo: 60, balanco: 30, som: 50 }

type Batida = (t: { deltaMS: number; elapsedMS: number }) => void
let inscritos: Batida[] = []
let reduzido = false
const ticker = {
  add: (fn: Batida) => void inscritos.push(fn),
  remove: (fn: Batida) => void (inscritos = inscritos.filter((f) => f !== fn)),
}
/** Anda os segundos pedidos a 60 quadros por segundo e devolve quantas vezes o desenho se mexeu. */
function andar(segundos: number): number {
  const antes = movimentos.length
  for (let i = 0; i < Math.round(segundos * 60); i += 1) for (const bate of [...inscritos]) bate({ deltaMS: QUADRO_MS, elapsedMS: QUADRO_MS })
  return movimentos.length - antes
}

async function abrir(fundo: FundoEscolhido) {
  const palco = new Container()
  const mundo = palco.addChild(new Container())
  const naTela: string[] = []
  const noPalco = criarFundoDaCena({
    palco,
    mundo,
    tela: () => ({ width: 800, height: 600 }),
    // O relógio do fundo só usa `add` e `remove`.
    movimento: { ticker: ticker as never, parado: () => reduzido, pedir: () => undefined },
    aoTrocar: (p) => naTela.push(p),
  })
  noPalco.mostrar(fundo, MAPA)
  await vi.waitFor(() => {
    // A cor lisa de espera desbota no mesmo relógio, e entra nele por último.
    inscritos.at(-1)?.({ deltaMS: 300, elapsedMS: 0 })
    expect(naTela).toContain(fundo.paisagem)
  })
  return noPalco
}

let agora = 0
beforeEach(() => {
  inscritos = []
  movimentos.length = 0
  reduzido = false
  agora = 0
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
})
afterEach(() => {
  definirMovimento('sistema')
  vi.restoreAllMocks()
})

it('parado não gasta; vivo anda até 20 vezes por segundo; na viagem corre para trás do veículo, e na parada, ou com "Fundo correndo" desligado, congela', async () => {
  const quieto = await abrir(MAR)
  expect(inscritos, 'sem vida nem viagem, nenhum relógio').toHaveLength(0)

  quieto.mostrar({ ...MAR, vida: 50 }, MAPA)
  const porSegundo = andar(3) / 3
  expect(porSegundo).toBeGreaterThan(15)
  expect(porSegundo).toBeLessThanOrEqual(20)
  expect(movimentos.at(-1)).toMatchObject({ forca: 0.5, casas: [0, 0], correu: false })
  quieto.mostrar(MAR, MAPA)
  expect(inscritos, 'desligou: o relógio para').toHaveLength(0)

  // Já aberta há tempo: o veículo arranca, em vez de aparecer correndo.
  agora = 10_000
  for (const [frente, eixo] of [['direita', 0], ['cima', 1]] as const) {
    const antes = movimentos.at(-1)?.casas ?? [0, 0]
    quieto.viajar({ ...VIAGEM, frente })
    andar(0.2)
    const noArranque = movimentos.at(-1)?.velocidade ?? 0
    andar(3)
    const correndo = movimentos.at(-1)
    expect(noArranque).toBeLessThan(0.5)
    expect(correndo?.velocidade, 'mar no rápido com o fundo em 60').toBeCloseTo(3)
    const andou = [(correndo?.casas[0] ?? 0) - antes[0], (correndo?.casas[1] ?? 0) - antes[1]]
    // `casas` é por onde o veículo já passou: direita soma em x, e cima desce em y, como na tela.
    expect(frente === 'direita' ? andou[eixo] : -andou[eixo]).toBeGreaterThan(5)
    expect(Math.abs(andou[1 - eixo])).toBeLessThan(0.001)
    quieto.viajar(null)
    andar(2)
    expect(movimentos.at(-1)?.velocidade).toBe(0)
    const parou = movimentos.at(-1)?.casas
    expect(andar(1), 'parado, o relógio sai').toBe(0)
    expect(movimentos.at(-1)?.casas).toEqual(parou)
    expect(inscritos).toHaveLength(0)
  }

  // "Fundo correndo" desligado no meio da viagem é uma freada: o último quadro não pode ficar congelado, borrado.
  quieto.viajar(VIAGEM)
  andar(3)
  quieto.viajar({ ...VIAGEM, fundo: 0 })
  expect(andar(0.2), 'freia aos poucos').toBeGreaterThan(0)
  expect(movimentos.at(-1)?.velocidade).toBeGreaterThan(0)
  andar(2)
  expect(movimentos.at(-1)).toMatchObject({ velocidade: 0, viajando: false })
  expect(inscritos).toHaveLength(0)
  // Outra cena aberta no meio da corrida, e ela não é de veículo nenhum: abre parada, sem herdar a velocidade.
  quieto.viajar(VIAGEM)
  andar(3)
  quieto.mostrar(MAR, { ...MAPA, largura: 6400 })
  quieto.viajar(null)
  expect(movimentos.at(-1)).toMatchObject({ velocidade: 0, viajando: false, correu: false })
  expect(inscritos).toHaveLength(0)

  reduzido = true
  const semMovimento = await abrir({ ...MAR, vida: 100 })
  semMovimento.viajar(VIAGEM)
  expect(inscritos, 'quem pede menos movimento vê o fundo parado').toHaveLength(0)
  quieto.destruir()
  semMovimento.destruir()
})

it('animações reduzidas com o mar na tela: ele para no quadro seguinte, na onda em que estava, e volta dali, com o veículo arrancando', async () => {
  const mar = await abrir({ ...MAR, vida: 60 })
  // Já aberto há tempo: o veículo arranca, em vez de aparecer correndo.
  agora = 10_000
  mar.viajar(VIAGEM)
  andar(3)
  const antes = movimentos.at(-1)
  expect(antes?.fase).toBeGreaterThan(0)

  // "Efeitos do mapa" desligado não avisa ninguém: quem percebe é a batida seguinte.
  reduzido = true
  andar(1 / 60)
  const parou = movimentos.at(-1)
  expect(inscritos, 'um quadro depois, nenhum relógio').toHaveLength(0)
  expect(parou).toMatchObject({ forca: 0.6, velocidade: 0, viajando: false })
  expect(Math.abs((parou?.fase ?? 0) - (antes?.fase ?? 0)), 'a mesma onda').toBeLessThan(0.1)

  // Ligou de novo: a escolha das animações avisa, e ele volta no mesmo passo.
  reduzido = false
  definirMovimento('ligadas')
  expect(inscritos).toHaveLength(1)
  expect(movimentos.at(-1)?.fase, 'segue da onda em que parou').toBe(parou?.fase)
  andar(0.2)
  expect(movimentos.at(-1)?.velocidade, 'o veículo arranca').toBeLessThan(0.5)
  andar(3)
  expect(movimentos.at(-1)?.velocidade).toBeCloseTo(3)
  mar.destruir()
})
