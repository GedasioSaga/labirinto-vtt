/**
 * Dados 3D, C3 (docs/design/dados-3d/PLANO.md): o efeito 'teste' montado de verdade no EfeitosDaBatalha (a fila do Palco,
 * o ramo do 'teste', o tocarTeste3D e a região viva). Só a mesa 3D é de mentira: o jsdom não tem canvas 2D, e o que ela
 * desenha já tem prova própria (lib/dados3d/solidos.test.ts e as folhas de contato da E10).
 * - O som: o 'dado' que o app já tem toca UMA vez por efeito 'teste' (também com 3 testes na mesma mesa e com 3 testes
 *   num lote só), e a reação segue com o 'dado' dela. Vermelho: tmp/dados-3d/vermelhos/C3-somDoTeste-mutacao.log.
 * - O anúncio: o texto que vai para o aria-live é o do teste (a conta, a CD ou quem resiste e a palavra do teste), e
 *   nenhuma origem, lado ou veredito mostra "Esquivou"/"Desviou", nem na região viva nem na caixa.
 *   Vermelho: tmp/dados-3d/vermelhos/C3-anuncioDoTeste-mutacao.log.
 * - C2: no StrictMode (o app e o site em desenvolvimento montam o efeito duas vezes), a região viva continua no DOM. O
 *   `parar` do Palco esvaziava a camada inteira, também o span do React. Vermelho: tmp/dados-3d/vermelhos/C2-regiaoVivaNoStrictMode.log.
 */
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORIGENS_DO_TESTE, type EfeitoDaBatalha, type LadoDoTeste, type OrigemDoTeste, type TesteNaTela } from '../../lib/batalha/combate'
import { tocarNoQuadro } from '../../lib/sons/sonsDoCombate'
import type { MesaDeDados, PedidoDaMesa } from '../dados3d/mesaDeDados'
import { EfeitosDaBatalha } from './EfeitosDaBatalha'

vi.mock('../../lib/sons/sonsDoCombate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/sons/sonsDoCombate')>()),
  tocarNoQuadro: vi.fn(),
}))

// A mesa assenta na hora: revela o veredito e devolve as faces pedidas (o que a mesa de verdade faz no fim do arremesso).
vi.mock('../dados3d/mesaDeDados', () => ({
  criarMesaDeDados: (pai: HTMLElement): MesaDeDados => {
    const elemento = document.createElement('div')
    pai.appendChild(elemento)
    return {
      elemento,
      rolar: async (pedido: PedidoDaMesa) => {
        pedido.aoRevelar?.()
        return { leituras: pedido.dados.map((dado) => dado.valor), ocultos: 0, interrompida: false }
      },
      pular: () => undefined,
      parar: () => elemento.remove(),
      rolando: () => false,
    }
  },
}))

/** Mais que a fila inteira de cada passo (o teste anda em até 1,5 s e a caixa sai 460 ms depois; a reação, ~1,3 s). */
const ESVAZIA_A_FILA_MS = 10_000
const NOMES = new Map([
  ['tok_vincent', 'Vincent G.'],
  ['tok_goblin', 'Goblin'],
  ['tok_orc', 'Orc'],
  ['tok_jug', 'Juggernaut'],
])
const nomeDe = (tokenId: string): string => NOMES.get(tokenId) ?? tokenId
/** Toda ficha à vista: a reação só toca com a ficha na tela. */
const consulta = () => ({ x: 200, y: 160, raio: 24 })
const NAO_DIZ_REACAO = /esquiv|desvi/i
const LADOS: readonly LadoDoTeste[] = ['quemUsa', 'alvo']

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  // O jsdom não tem WAAPI: a animação acaba na hora (o Palco só usa finished, finish e cancel).
  Reflect.set(Element.prototype, 'animate', () => ({ finished: Promise.resolve(), finish: () => undefined, cancel: () => undefined }))
  vi.mocked(tocarNoQuadro).mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  mostrar([])
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.useRealTimers()
})

function mostrar(efeitos: readonly EfeitoDaBatalha[]): void {
  act(() => root.render(<EfeitosDaBatalha efeitos={efeitos} consulta={consulta} nomeDe={nomeDe} imagemDe={() => null} />))
}

async function esvaziarAFila(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ESVAZIA_A_FILA_MS)
  })
}

const sons = (): string[] => vi.mocked(tocarNoQuadro).mock.calls.map(([som]) => som)
const anuncio = (): string => container.querySelector('[aria-live="polite"]')?.textContent ?? ''
const caixas = (): HTMLElement[] => [...container.querySelectorAll<HTMLElement>('.dados3d-teste')]

const efeitoDoTeste = (seq: number, origem: OrigemDoTeste, testes: readonly TesteNaTela[]): EfeitoDaBatalha => ({ seq, tipo: 'teste', origem, testes })

function testeContraCd(tokenId: string, lado: LadoDoTeste, atributo: string, d20: number, modificador: number, cd: number): TesteNaTela {
  const total = d20 + modificador
  return { tokenId, lado, atributo, d20, modificador, total, contra: { tipo: 'cd', cd }, passou: total >= cd }
}

const marcaNoQuinze = testeContraCd('tok_vincent', 'quemUsa', 'Percepção', 15, 0, 15)

describe('Dados 3D, C3: o efeito teste montado no EfeitosDaBatalha', () => {
  it("toca o 'dado' uma vez por efeito teste (com 1 teste, com 3 na mesma mesa e com 3 efeitos num lote) e a reação segue com o dela", async () => {
    mostrar([efeitoDoTeste(1, 'marca', [marcaNoQuinze])])
    expect(sons()).toEqual(['dado'])
    expect(caixas()).toHaveLength(1)
    await esvaziarAFila()
    expect(sons()).toEqual(['dado'])
    expect(caixas()).toHaveLength(0)

    // A zona pega 3 fichas: um efeito, uma mesa, um som.
    const zona = [testeContraCd('tok_goblin', 'alvo', 'Espírito', 14, 2, 15), testeContraCd('tok_orc', 'alvo', 'Espírito', 6, 2, 15), testeContraCd('tok_vincent', 'alvo', '', 1, 0, 15)]
    mostrar([efeitoDoTeste(2, 'zona', zona)])
    expect(caixas().map((caixa) => caixa.dataset.quantos)).toEqual(['3'])
    await esvaziarAFila()
    expect(sons()).toEqual(['dado', 'dado'])

    // Um lote com 3 efeitos 'teste' (origens diferentes): um 'dado' para cada, nenhum a mais.
    const sair = testeContraCd('tok_goblin', 'alvo', 'Força', 9, 0, 12)
    mostrar([efeitoDoTeste(3, 'marca', [marcaNoQuinze]), efeitoDoTeste(4, 'sairDoSelo', [sair]), efeitoDoTeste(5, 'fimDaVez', [sair])])
    await esvaziarAFila()
    expect(sons()).toEqual(['dado', 'dado', 'dado', 'dado', 'dado'])

    // A reação continua o hexágono 2D, com o 'dado' dela, e sem caixa 3D.
    mostrar([{ seq: 6, tipo: 'reacao', golpeId: 'golpe_1', tokenId: 'tok_orc', d20: 15, modificador: 0, total: 15 }])
    expect(container.querySelectorAll('.bt-dado')).toHaveLength(1)
    expect(caixas()).toHaveLength(0)
    await esvaziarAFila()
    expect(sons()).toEqual(['dado', 'dado', 'dado', 'dado', 'dado', 'dado'])
  })

  it('o aria-live diz a conta, contra o quê e a palavra do teste; nenhuma origem, lado ou veredito diz Esquivou ou Desviou', async () => {
    mostrar([efeitoDoTeste(1, 'marca', [marcaNoQuinze])])
    expect(anuncio()).toBe('Vincent G., Percepção: 15 · CD 15 · Marcado')
    await esvaziarAFila()

    // O 20 natural só é dito: o total decide.
    mostrar([efeitoDoTeste(2, 'marca', [testeContraCd('tok_vincent', 'quemUsa', 'Percepção', 20, -2, 19)])])
    expect(anuncio()).toBe('Vincent G., Percepção: 20 natural, 20 − 2 = 18 · CD 19 · Não marcou')
    await esvaziarAFila()

    // Sair do selo, resistido por quem pôs.
    const resistido: TesteNaTela = { tokenId: 'tok_goblin', lado: 'alvo', atributo: 'Força', d20: 9, modificador: 0, total: 9, contra: { tipo: 'rolagem', tokenId: 'tok_jug', atributo: 'Força', d20: 11, modificador: 1, total: 12 }, passou: false }
    mostrar([efeitoDoTeste(3, 'sairDoSelo', [resistido])])
    expect(anuncio()).toBe('Goblin, Força: 9 · contra Força de Juggernaut 12 · Não saiu')
    await esvaziarAFila()

    // Vários testes na mesma mesa: um anúncio, um pedaço por teste.
    mostrar([efeitoDoTeste(4, 'zona', [testeContraCd('tok_goblin', 'alvo', 'Espírito', 14, 2, 15), testeContraCd('tok_vincent', 'alvo', '', 1, 0, 15)])])
    expect(anuncio()).toBe('Goblin, Espírito: 14 + 2 = 16 · CD 15 · Resistiu; Vincent G.: 1 natural, 1 · CD 15 · Não resistiu')
    await esvaziarAFila()

    // A varredura: cada origem (também a de outra versão), dos dois lados, passando e falhando, na região viva e na caixa.
    const ditos: string[] = []
    let seq = 10
    for (const origem of ORIGENS_DO_TESTE)
      for (const lado of LADOS)
        for (const cd of [5, 25]) {
          seq += 1
          mostrar([efeitoDoTeste(seq, origem, [testeContraCd('tok_orc', lado, 'Agilidade', 12, 3, cd)])])
          expect(anuncio()).toMatch(/^Orc, Agilidade: 12 \+ 3 = 15 · CD (5|25) · \S/)
          expect(caixas()).toHaveLength(1)
          ditos.push(`${origem}/${lado}/${cd}: ${anuncio()} | caixa: ${caixas().map((caixa) => caixa.textContent ?? '').join(' ')}`)
          await esvaziarAFila()
        }
    expect(ditos).toHaveLength(ORIGENS_DO_TESTE.length * 4)
    expect(ditos.filter((dito) => NAO_DIZ_REACAO.test(dito))).toEqual([])
  })

  it('no StrictMode (o app em desenvolvimento monta o efeito duas vezes), a região viva continua no DOM e anuncia o teste', async () => {
    const noStrictMode = (efeitos: readonly EfeitoDaBatalha[]) =>
      act(() =>
        root.render(
          <StrictMode>
            <EfeitosDaBatalha efeitos={efeitos} consulta={consulta} nomeDe={nomeDe} imagemDe={() => null} />
          </StrictMode>,
        ),
      )
    noStrictMode([])
    noStrictMode([efeitoDoTeste(1, 'sairDoSelo', [testeContraCd('tok_goblin', 'alvo', 'Força', 15, 0, 5)])])
    expect(anuncio()).toBe('Goblin, Força: 15 · CD 5 · Saiu')
    await esvaziarAFila()
  })
})
