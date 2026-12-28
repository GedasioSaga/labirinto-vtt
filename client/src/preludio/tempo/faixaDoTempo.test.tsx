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
beforeEach(async () => {
  Element.prototype.setPointerCapture = () => undefined
  Element.prototype.scrollIntoView = () => undefined
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 900, bottom: 600, x: 0, y: 0, width: 900, height: 600, toJSON: () => ({}) })
  localStorage.clear()
  noDisco = TEMPO
  useAvisoDoRascunho.setState({ aviso: null })
  useMesaNaJanela.setState({ ligada: false, estado: null })
  usePreludio.setState({
    carga: { t: 'pronta' },
    travado: false,
    campanhaId: null,
    campanhas: [{ id: 'mar', nome: 'Mar inventado', cor: null }],
    verbetes: new Map(['ana', 'bruno'].map((id) => [id, verbeteNovo('personagem', id, { campanhas: ['mar'] }, () => id)])),
    tempo: { tempo: TEMPO, soLeitura: null },
    avisoDoTempo: null,
  })
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => raiz.render(<LinhaDoTempo />))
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
const quandos = () => Object.fromEntries((usePreludio.getState().tempo.tempo?.eventos ?? []).map(({ id, quando }) => [id, quando]))
const DE_ANTES = Object.fromEntries(EVENTOS.map(({ id, quando }) => [id, quando]))

/** Pega a peça pelo meio e a leva até o começo dela cair neste ano da régua. */
async function levarAoAno(id: string, ano: number) {
  const peca = um(`[data-peca-evento="${id}"]`)
  const marca = [...document.querySelectorAll<HTMLElement>('.fd-marca--ano')].find((cada) => cada.textContent === String(ano))
  if (marca === undefined) throw new Error(`a régua não mostra ${ano}`)
  const deX = xDe(peca) + xDe(um('.fd-mundo')) + 80
  const dados = { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', clientY: 120 }
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointerdown', { ...dados, clientX: deX })))
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointermove', { ...dados, clientX: xDe(marca) + 82 })))
  await act(async () => void peca.dispatchEvent(new PointerEvent('pointerup', { ...dados, clientX: xDe(marca) + 82 })))
}

it('arrastar de 1520 a 1524 muda só a data daquele evento, e a Lista mostra a mesma coisa', async () => {
  await levarAoAno('naufragio', 1524)
  expect(quandos()).toEqual({ ...DE_ANTES, naufragio: { era: 'era-1', ano: 1524 } })
  expect(noDisco.eventos.find(({ id }) => id === 'naufragio')).toEqual({ ...EVENTOS[0], quando: { era: 'era-1', ano: 1524 } })
  await clicar('Lista')
  expect([...document.querySelectorAll<HTMLElement>('[data-ano="1524"] [data-evento]')].map((cartao) => cartao.dataset.evento).sort()).toEqual(['feira', 'naufragio'])
  await clicar('Desfazer')
  expect(quandos()).toEqual(DE_ANTES)
})

it('dois personagens são duas trilhas; Segredos desligado tira a peça e o ano; na janela, o hoje do mapa vem pelo fio', async () => {
  await act(async () => {
    const separar = um('.fd-separar select')
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(separar, 'personagem')
    separar.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect([...document.querySelectorAll('button.fd-nome')].map((nome) => nome.textContent)).toEqual(['ana', 'bruno'])
  expect(naTela()).toEqual(['ana|naufragio', 'ana|feira', 'bruno|feira', 'bruno|pacto'])
  expect(marcas()).toContain('1531')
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

it('com um evento por salvar, o arrasto e a troca de vista ficam parados, com o motivo', async () => {
  await act(async () => um('[data-peca-evento="feira"]').click())
  await clicar('Editar')
  const resumo = um('.fd-gaveta textarea')
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(resumo, 'O barqueiro mente.')
    resumo.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await levarAoAno('naufragio', 1524)
  expect(quandos()).toEqual(DE_ANTES)
  expect(useAvisoDoRascunho.getState().aviso).toBe('Na Linha do tempo há um evento que ainda não foi salvo: salve ou cancele antes.')
  await clicar('Lista')
  expect(document.querySelector<HTMLTextAreaElement>('.fd-gaveta textarea')?.value).toBe('O barqueiro mente.')
})
