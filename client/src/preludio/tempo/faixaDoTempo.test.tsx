/**
 * A FAIXA DO TEMPO pela mão do mestre: é outra vista dos mesmos eventos da Lista, e nunca uma segunda linha do tempo.
 * Dados inventados (repositório público); o disco é de mentira.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import type { Evento, Tempo } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { useAvisoDoRascunho } from '../estado/rascunhos'
import { useMesaNaJanela } from '../janela/mesaNaJanela'
import { lerRecadoDaMesa, recadoDaMesa } from '../janela/protocolo'
import { LinhaDoTempo } from './LinhaDoTempo'

vi.setConfig({ testTimeout: 60_000 })
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))

const evento = (id: string, titulo: string, ano: number, verbetes: string[], segredo = false): Evento => ({ id, titulo, quando: { era: 'era-1', ano }, resumo: '', segredo, verbetes, campanhaId: 'mar' })
const EVENTOS = [evento('naufragio', 'Naufrágio inventado', 1520, ['ana']), evento('feira', 'Feira inventada', 1524, ['ana', 'bruno']), evento('pacto', 'Pacto inventado', 1531, ['bruno'], true)]
const TEMPO: Tempo = { formato: 1, eras: [{ id: 'era-1', nome: 'Era inventada', campanhaId: 'mar' }], faixas: [], eventos: EVENTOS }
let noDisco = TEMPO
vi.mock('../../lib/preparo/disco', async (original) => ({
  ...(await original<typeof import('../../lib/preparo/disco')>()),
  lerTempo: async () => ({ estado: 'ok', valor: noDisco, aviso: null }),
  gravarTempo: async (tempo: Tempo) => {
    noDisco = tempo
  },
}))

let raiz: Root
let altura = 600
let largura = 900
const abrir = () =>
  act(async () => {
    raiz = createRoot(document.body.appendChild(document.createElement('div')))
    raiz.render(<LinhaDoTempo />)
  })
beforeEach(async () => {
  altura = 600
  largura = 900
  Element.prototype.setPointerCapture = () => undefined
  Element.prototype.scrollIntoView = () => undefined
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.matches('.fd-gaveta') ? new DOMRect(600, 0, 300, altura) : new DOMRect(0, 0, largura, altura)
  })
  localStorage.clear()
  noDisco = TEMPO
  useAvisoDoRascunho.setState({ aviso: null })
  useMesaNaJanela.setState({ ligada: false, estado: null })
  usePreludio.setState({
    carga: { t: 'pronta' },
    travado: false,
    campanhaId: null,
    campanhas: [{ id: 'mar', nome: 'Mar inventado' }],
    verbetes: new Map(['ana', 'bruno'].map((id) => [id, verbeteNovo('personagem', id, { campanhas: ['mar'] }, () => id)])),
    tempo: { tempo: TEMPO, soLeitura: null },
    avisoDoTempo: null,
  })
  await abrir()
})
afterEach(async () => {
  await act(async () => raiz.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

const um = (seletor: string): HTMLElement => {
  const achado = document.querySelector<HTMLElement>(seletor)
  if (achado === null) throw new Error(`sem ${seletor}`)
  return achado
}
const clicar = (texto: string) =>
  act(async () => {
    const botao = [...document.querySelectorAll('button')].find((cada) => cada.textContent === texto)
    if (botao === undefined) throw new Error(`sem o botão "${texto}"`)
    botao.click()
  })
const naTela = () => [...document.querySelectorAll<HTMLElement>('[data-peca]')].filter((peca) => !peca.hidden).map((peca) => peca.dataset.peca)
const marcas = () => [...document.querySelectorAll<HTMLElement>('.fd-marca')].filter((marca) => !marca.hidden).map((marca) => marca.textContent)
const xDe = (elemento: HTMLElement) => Number(/-?[\d.]+/.exec(elemento.style.transform)?.[0])
const yDe = (elemento: HTMLElement) => Number(/, (-?[\d.]+)px/.exec(elemento.style.transform)?.[1])
/** Estes passam a ser os eventos da linha, com a faixa aberta. */
const com = (...eventos: Evento[]) =>
  act(async () => {
    noDisco = { ...TEMPO, eventos }
    usePreludio.setState({ tempo: { tempo: noDisco, soLeitura: null } })
  })
const quandos = () => Object.fromEntries((usePreludio.getState().tempo.tempo?.eventos ?? []).map(({ id, quando }) => [id, quando]))
const DE_ANTES = Object.fromEntries(EVENTOS.map(({ id, quando }) => [id, quando]))

/** Pega a peça pelo meio e a leva até o começo dela cair neste ano da régua; `soltarEmY` = a que altura a mão larga. */
async function levarAoAno(id: string, ano: number, soltarEmY = 120) {
  const peca = um(`[data-peca-evento="${id}"]`)
  const marca = [...document.querySelectorAll<HTMLElement>('.fd-marca--ano')].find((cada) => cada.textContent === String(ano))
  if (marca === undefined) throw new Error(`a régua não mostra ${ano}`)
  const deX = xDe(peca) + xDe(um('.fd-mundo')) + 80
  const dados = { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', clientY: 120 }
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointerdown', { ...dados, clientX: deX })))
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointermove', { ...dados, clientX: xDe(marca) + 82, clientY: soltarEmY })))
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointerup', { ...dados, clientX: xDe(marca) + 82, clientY: soltarEmY })))
}

/** Escreve no campo como o teclado: sem o `value` do próprio navegador, o React não vê a mudança. */
const escreverNoResumo = (texto: string) =>
  act(async () => {
    const resumo = um('.lt-form__texto')
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(resumo, texto)
    resumo.dispatchEvent(new Event('input', { bubbles: true }))
  })
const resumoEscrito = () => document.querySelector<HTMLTextAreaElement>('.lt-form__texto')?.value

it('arrastar de 1520 a 1524 muda só a data daquele evento, e a Lista mostra a mesma coisa; solto fora da faixa, nada muda', async () => {
  await levarAoAno('naufragio', 1524, altura + 60)
  expect(quandos()).toEqual(DE_ANTES)
  await levarAoAno('naufragio', 1524)
  expect(quandos()).toEqual({ ...DE_ANTES, naufragio: { era: 'era-1', ano: 1524 } })
  expect(noDisco.eventos.find(({ id }) => id === 'naufragio')).toEqual({ ...EVENTOS[0], quando: { era: 'era-1', ano: 1524 } })
  await clicar('Lista')
  expect([...document.querySelectorAll<HTMLElement>('[data-ano="1524"] [data-evento]')].map((cartao) => cartao.dataset.evento).sort()).toEqual(['feira', 'naufragio'])
  await clicar('Desfazer')
  expect(quandos()).toEqual(DE_ANTES)
})

it('dois personagens são duas trilhas, e o clique fica na peça clicada; Segredos desligado tira a peça e o ano; na janela, o hoje do mapa vem pelo fio', async () => {
  // Só cabe uma trilha na altura: ir à peça errada tiraria a clicada da tela.
  altura = 170
  await act(async () => {
    const separar = um('.fd-separar select')
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(separar, 'personagem')
    separar.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect([...document.querySelectorAll('button.fd-nome')].map((nome) => nome.textContent)).toEqual(['ana', 'bruno'])
  expect(naTela()).toEqual(['ana|naufragio', 'ana|feira', 'bruno|feira', 'bruno|pacto'])
  expect(marcas()).toContain('1531')
  await act(async () => um('[data-peca="bruno|feira"]').click())
  const yDaClicada = yDe(um('[data-peca="bruno|feira"]')) + yDe(um('.fd-mundo'))
  expect(yDaClicada).toBeGreaterThanOrEqual(66)
  expect(yDaClicada).toBeLessThanOrEqual(altura - 44)
  await act(async () => void um('.fd-ev__editar').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(document.querySelector('.fd-gaveta')).toBeNull()
  expect(document.activeElement).toBe(um('[data-peca="bruno|feira"]'))
  // Uma caixa que abre por cima tira altura da faixa, e um ano novo estica a linha: a trilha que se olhava não sai do lugar.
  const olhado = yDe(um('.fd-mundo'))
  expect(olhado).toBeLessThan(0)
  altura = 160
  await com(...EVENTOS, evento('tratado', 'Tratado inventado', 1540, ['ana', 'bruno']))
  expect(yDe(um('.fd-mundo'))).toBe(olhado)
  await com(...EVENTOS)

  await clicar('Segredos')
  expect(naTela()).toEqual(['ana|naufragio', 'ana|feira', 'bruno|feira'])
  expect(marcas()).not.toContain('1531')

  expect(um('.fd-hoje').hidden).toBe(true)
  const calendario = { meses: [{ nome: 'Brasamora', dias: 30 }, { nome: 'Ventosa', dias: 30 }], semana: [], luas: [], estacoes: [], inicio: { ano: 1527, mes: 0, dia: 1, semana: 0 } }
  const recado = recadoDaMesa('sessao-inventada', { tipo: 'estado', estado: { mapa: null, cena: null, pino: null, hoje: { dia: 35, calendario, pastaId: null } } })
  const lido = lerRecadoDaMesa(structuredClone(recado), 'sessao-inventada')
  if (lido?.tipo !== 'estado') throw new Error('o estado não passou pelo fio')
  await act(async () => useMesaNaJanela.setState({ ligada: true, viva: true, estado: lido.estado }))
  expect(um('.fd-hoje').hidden).toBe(false)
  expect(marcas()).toContain('1527')
})

it('com um evento por salvar, o arrasto e a troca de vista ficam parados, com o motivo, e a tela não troca de vista sozinha', async () => {
  await act(async () => um('[data-peca-evento="feira"]').click())
  await clicar('Editar')
  await escreverNoResumo('O barqueiro mente.')
  await levarAoAno('naufragio', 1524)
  expect(quandos()).toEqual(DE_ANTES)
  expect(useAvisoDoRascunho.getState().aviso).toBe('Na Linha do tempo há um evento que ainda não foi salvo: salve ou cancele antes.')
  await clicar('Lista')
  expect(document.querySelector('.fd-gaveta')).not.toBeNull()
  expect(resumoEscrito()).toBe('O barqueiro mente.')
  await clicar('Cancelar Esc')

  // Sem evento datado quem está na tela é a Lista. A data que volta (um Desfazer, a outra janela) chamaria a Faixa, e o que se escreve sumiria.
  await act(async () => usePreludio.setState({ tempo: { tempo: { ...TEMPO, eventos: [] }, soLeitura: null } }))
  await clicar('+ Novo evento')
  await escreverNoResumo('A ilha afunda.')
  await act(async () => usePreludio.setState({ tempo: { tempo: TEMPO, soLeitura: null } }))
  expect(resumoEscrito()).toBe('A ilha afunda.')
  await clicar('Cancelar Esc')
  expect(naTela()).toHaveLength(EVENTOS.length)
})

/** Os eventos cuja peça aparece inteira, de lado a lado. */
const inteirosNaTela = () =>
  [...document.querySelectorAll<HTMLElement>('[data-peca]')]
    .filter((peca) => {
      const x = xDe(peca) + xDe(um('.fd-mundo'))
      return !peca.hidden && x >= 0 && x + 168 <= largura
    })
    .map((peca) => peca.dataset.pecaEvento)

it('reaberta numa tela menor, quem via a linha inteira continua vendo todos; a vista que só mostraria o vazio abre com os eventos', async () => {
  const CHAVE = 'lb-preparo:vista:tempo:faixa'
  const esperarGuardar = () => act(async () => new Promise((pronto) => setTimeout(pronto, 450)))
  const reabrir = async (noutraLargura: number) => {
    await act(async () => raiz.unmount())
    largura = noutraLargura
    await abrir()
  }
  await clicar('Eras')
  await esperarGuardar()
  await reabrir(420)
  expect(inteirosNaTela()).toEqual(['naufragio', 'feira', 'pacto'])

  // A linha cresce com a faixa aberta: um evento num ano novo, e outro que a mão tira de um ano que era de dois.
  const CINCO = ['naufragio', 'feira', 'pacto', 'cerco', 'tratado']
  await reabrir(900)
  await com(...EVENTOS, evento('cerco', 'Cerco inventado', 1531, []), evento('tratado', 'Tratado inventado', 1540, []))
  expect(inteirosNaTela()).toEqual(CINCO)
  await levarAoAno('cerco', 1535)
  expect(quandos().cerco).toEqual({ era: 'era-1', ano: 1535 })
  expect(inteirosNaTela()).toEqual(CINCO)
  await esperarGuardar()
  await reabrir(420)
  expect(inteirosNaTela()).toEqual(CINCO)
  await com(...EVENTOS)

  await act(async () => raiz.unmount())
  localStorage.setItem(CHAVE, JSON.stringify({ campanha: 'mar', t: 'perto', z: 40, data: { era: 'era-1', ano: 1527 } }))
  await abrir()
  expect(inteirosNaTela()).toEqual(['naufragio', 'feira', 'pacto'])

  // Guardada antes desta versão, com um evento à vista: abre como estava.
  await act(async () => raiz.unmount())
  localStorage.setItem(CHAVE, JSON.stringify({ campanha: 'mar', z: 2, data: { era: 'era-1', ano: 1524 } }))
  await abrir()
  await esperarGuardar()
  expect(inteirosNaTela()).toEqual(['feira'])
  expect(JSON.parse(localStorage.getItem(CHAVE) ?? '')).toMatchObject({ t: 'perto', z: 2 })
})

it('Meses vai ao mês com evento mais perto do que se olha, ou do Hoje, com os vizinhos juntos; clicar de novo não anda', async () => {
  const comMes = (id: string, ano: number, mes: number): Evento => ({ ...evento(id, id, ano, []), quando: { era: 'era-1', ano, mes } })
  const [naufragio, feira] = EVENTOS
  if (naufragio === undefined || feira === undefined) throw new Error('faltam eventos')
  await com(naufragio, feira, comMes('pacto', 1531, 3), comMes('tratado', 1531, 5))
  await clicar('Meses')
  expect(inteirosNaTela()).toEqual(['pacto', 'tratado'])
  const parada = um('.fd-mundo').style.transform
  await clicar('Meses')
  expect(um('.fd-mundo').style.transform).toBe(parada)

  await clicar('Eras')
  await com(naufragio, comMes('cerco', 1520, 1), feira, comMes('pacto', 1531, 3), comMes('tratado', 1531, 5))
  const calendario = { meses: Array.from({ length: 12 }, (_, indice) => ({ nome: `Lua ${indice + 1}`, dias: 30 })), semana: [], luas: [], estacoes: [], inicio: { ano: 1520, mes: 0, dia: 1, semana: 0 } }
  await act(async () => useMesaNaJanela.setState({ ligada: true, viva: true, estado: { mapa: null, cena: null, pino: null, hoje: { dia: 35, calendario, pastaId: null } } }))
  await clicar('Eras')
  await clicar('Meses')
  expect(inteirosNaTela()).toEqual(['naufragio', 'cerco'])
})
