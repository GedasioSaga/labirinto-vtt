/**
 * A ILHA, O CAIS E AS LUZES PELO CARTÃO (P58), só por botões e réguas: cada mudança é um Ctrl+Z e o cartão volta com ela; o que não se
 * escolheu não se mexe; e a cidade acesa continua sendo a mesma cidade.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cidadeErguida, comIlhas } from '../../regras/cidade/mar/mar.testkit'
import { ilhaDaTela, terrasDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import { pontoNaTerra } from '../../regras/cidade/mar/ilhas/terras'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { ruasDaTela } from '../../regras/cidade/ruas'
import { brancaEAzul } from '../../regras/cidade/pronta/brancaEAzul'
import { lerReceita, receitaEmTexto, type ReceitaDaCidade } from '../../regras/cidade/receita'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { CartaoDoBairro } from './CartaoDoBairro'

/** As contas correm na própria página, sem worker: num PC ocupado passam dos 5 s de sempre. */
const TETO_DA_PROVA_MS = 180_000
let caixa: HTMLDivElement
let raiz: Root

const agora = () => useMapStore.getState()
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome || b.getAttribute('aria-label') === nome)
  if (achado === undefined) throw new Error(`sem o botão ${nome}: ${caixa.textContent}`)
  return achado
}
const chave = (nome: string): HTMLInputElement => {
  const achada = [...caixa.querySelectorAll('label')].find((l) => l.textContent === nome)?.querySelector('input') ?? null
  if (achada === null) throw new Error(`sem a chave ${nome}: ${caixa.textContent}`)
  return achada
}
const clicar = (nome: string): void => act(() => botao(nome).click())
/** Arrasta a régua até o valor e solta. */
function arrastar(id: string, valor: number): void {
  const regua = caixa.querySelector<HTMLInputElement>(`#${id}`)
  if (regua === null) throw new Error(`sem a régua ${id}: ${caixa.textContent}`)
  act(() => {
    regua.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(regua, String(valor))
    regua.dispatchEvent(new Event('input', { bubbles: true }))
    regua.dispatchEvent(new Event('pointerup', { bubbles: true }))
  })
}
/** Espera o mapa mudar, confere que foi um passo só, e o desfaz e refaz: tem de voltar ao mesmo mapa. */
async function umCtrlZ(mudar: () => void): Promise<void> {
  const [antes, passos] = [agora().map, agora().past.length]
  mudar()
  await act(async () => { await vi.waitFor(() => expect(agora().map).not.toBe(antes), { timeout: 90_000, interval: 5 }) })
  expect(agora().past.length).toBe(passos + 1)
  const depois = agora().map
  act(() => agora().undo())
  expect(agora().map).toBe(antes)
  act(() => agora().redo())
  expect(agora().map).toBe(depois)
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: ESCOLHAS_DA_CIDADE, deOutroTipo: {}, semente: 11, obra: null, pergunta: null })
  act(() => {
    agora().loadMap(cidadeErguida(comIlhas({ quantas: 5, ligacao: 'pontes' }), 4))
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    useFerramentaDoBairro.setState({ modo: 'mover', escolhido: null })
    raiz.render(<CartaoDoBairro />)
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('a ilha muda pelo cartão dela e as outras não; as luzes acendem, dizem quando não vão aparecer, e a cidade segue sendo a mesma; cada um, um Ctrl+Z', async () => {
  const terras = terrasDaTela(agora().map)
  const menor = [...(terras?.todas ?? [])].filter((t) => t.ehIlha).sort((a, b) => a.area - b.area)[0]
  if (terras === null) throw new Error('sem mar')
  const [x, y] = pontoNaTerra(terras, menor)
  const daqui = () => {
    const { escolhido } = useFerramentaDoBairro.getState()
    return escolhido?.tipo === 'ilha' ? ilhaDaTela(agora().map, [escolhido.x, escolhido.y]) : null
  }
  act(() => useFerramentaDoBairro.getState().escolher({ tipo: 'ilha', x, y }))
  await umCtrlZ(() => clicar('Meia-lua'))
  expect(daqui()?.medida.forma).toBe('lua')
  await umCtrlZ(() => clicar('Mata fechada'))
  expect([daqui()?.tem, daqui()?.casas]).toEqual(['mata', 0])

  // O Cais e a Água estão no cartão porque há mar. O cais posto muda de largura, e o chão dele não se escolhe.
  act(() => useFerramentaDoBairro.getState().setModo('cais'))
  clicar('Píer de madeira')
  expect(caixa.querySelector('#lb-cais-largura')).not.toBeNull()
  clicar('Farol')
  expect(caixa.querySelector('#lb-cais-largura')).toBeNull()
  act(() => useFerramentaDoBairro.getState().setModo('agua'))
  clicar('Terra')
  clicar('Contorno')
  expect(caixa.querySelector('#lb-agua-pincel')).toBeNull()
  expect(useFerramentaDoBairro.getState().aguaNova).toMatchObject({ faz: 'terra', jeito: 'contorno' })
  act(() => useFerramentaDoBairro.getState().setModo('mover'))
  const doPier = ruasDaTela(agora().map).find(({ rua }) => rua.obra?.feitio === 'pier')?.rua
  if (doPier === undefined) throw new Error('sem píer')
  act(() => useFerramentaDoBairro.getState().escolher({ tipo: 'rua', id: doPier.id }))
  expect(caixa.textContent).toContain('Píer de madeira')
  expect(caixa.textContent).not.toContain('Chão')
  await umCtrlZ(() => arrastar('lb-cais-largura', 4))
  expect(ruasDaTela(agora().map).find(({ rua }) => rua.id === doPier.id)?.rua.largura).toBeCloseTo(4)

  act(() => useFerramentaDoBairro.getState().escolher(null))
  const casas = agora().map.cidade?.casas
  // A cidade de antes das luzes está apagada, e a cena de mapa novo é sempre de dia: o cartão diz e resolve.
  expect(chave('Luzes acesas à tarde e à noite').checked).toBe(false)
  await umCtrlZ(() => act(() => chave('Luzes acesas à tarde e à noite').click()))
  expect(agora().map.cidade?.luzes).toBe(0.7)
  await umCtrlZ(() => arrastar('lb-cidade-luzes', 0.4))
  expect(agora().map.cidade?.luzes).toBe(0.4)
  expect(agora().map.cidade?.casas).toBe(casas)
  await umCtrlZ(() => clicar('Fazer esta cena seguir o Período'))
  expect(agora().map.externa).toBe(true)
  expect(caixa.textContent).not.toContain('Fazer esta cena seguir')
  await umCtrlZ(() => act(() => chave('Luzes acesas à tarde e à noite').click()))
  expect(agora().map.cidade?.luzes).toBe(0)
}, TETO_DA_PROVA_MS)

it('a receita refaz as mesmas escolhas, diz o pedaço que não entendeu, e colada enche o cartão sem trocar a cidade', () => {
  // As luzes e a cor da hora como a cidade nova nasce: o que é de fábrica não vai no texto.
  const comLuz = { ...ESCOLHAS_DA_CIDADE, luzes: 0.7, corDaHora: 1 }
  const casos: readonly ReceitaDaCidade[] = [
    { semente: 7, botao: 'pronta', escolhas: comLuz },
    { semente: 0, botao: 'encher', escolhas: { ...comLuz, casas: 8000, luzes: 0, bairros: 12, tracado: 'grade', muralhas: 2, praca: false, telhados: ['barro', 'palha'], juntas: 0.35 } },
    { semente: 123456, botao: 'pronta', escolhas: brancaEAzul(comLuz, 'costeira') },
    { semente: 999_999, botao: 'encher', escolhas: { ...brancaEAzul({ ...comLuz, luzes: 0.4 }, 'arquipelago'), casas: 3000 } },
    { semente: 5, botao: 'pronta', escolhas: { ...comIlhas({ quantas: 12, forma: 'atol', distancia: 14, farol: false }), luzes: 0.7, corDaHora: 0.5, noMar: { barcos: 3, mata: 0.9, rochas: 0 } } },
  ]
  for (const caso of casos) expect(lerReceita(receitaEmTexto(caso))).toEqual({ semente: caso.semente, botao: caso.botao, escolhas: caso.escolhas })
  expect(receitaEmTexto(casos[0])).toBe('murada 7')
  expect(receitaEmTexto(casos[4])).toBe('arquipelago 5 quantas=12 forma=atol distancia=14 farol=nao barcos=3 mata=0.9 rochas=0 hora=0.5')
  for (const [texto, pedaco] of [['arquipelago 5 quantas=99', 'quantas=99'], ['arquipelago 5 formato=atol', 'formato=atol'], ['costeira 5 estilo=roxa', 'estilo=roxa'], ['murada 5 muralhas', 'muralhas'], ['costeira cinco', 'cinco'], ['vila 5', 'murada, costeira']]) {
    const lida = lerReceita(texto)
    expect('erro' in lida ? lida.erro : texto).toContain(pedaco)
  }

  const antes = agora().map
  const colar = (texto: string): void => {
    const campo = caixa.querySelector<HTMLInputElement>('#lb-cidade-semente')
    if (campo === null) throw new Error('sem o campo da semente')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, texto)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  colar('arquipelago 5 quantas=12 formato=atol')
  expect(caixa.querySelector('[role="alert"]')?.textContent).toContain('formato=atol')
  colar('Arquipelago 5 quantas=12 forma=atol')
  expect(caixa.querySelector('[role="alert"]')).toBeNull()
  expect(useObraDaCidade.getState()).toMatchObject({ semente: 5, escolhas: { tipo: 'arquipelago', ilhas: { quantas: 12, forma: 'atol' } } })
  expect(botao('Erguer a da receita')).toBeDefined()
  expect(agora().map).toBe(antes)
  colar('6')
  expect(caixa.textContent).not.toContain('Erguer a da receita')
})
