import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListaDePontos, Ponto, PontoNoDrive } from '../lib/pontos/ponteDosPontos'
import type { PassoDaVolta, ResultadoDaVolta } from '../tipos/voltaNoTempo'
import { VoltarNoTempo, type VoltarNoTempoProps } from './VoltarNoTempo'

/** A tela "Voltar no tempo": o que o mestre lê, clica e o que ela conta quando a volta não acontece. */

const hora = (dia: number, h: number, min: number): number => new Date(2026, 11, dia, h, min).getTime()
const HOJE: Ponto = { id: 'p3', quando: hora(14, 21, 40), motivo: 'salvar', arquivos: 9, bytes: 900, mudaram: 3 }
const GUARDADO: Ponto = { id: 'p2', quando: hora(13, 22, 5), motivo: 'antes-de-restaurar', arquivos: 9, bytes: 900, mudaram: 1 }
const ANTIGO: Ponto = { id: 'p1', quando: hora(12, 21, 40), motivo: 'abrir', arquivos: 8, bytes: 800, mudaram: null }
const LISTA: ListaDePontos = { pontos: [HOJE, GUARDADO, ANTIGO], bytes: 9.2 * 1024 * 1024, bytesDaLixeira: 0 }
const VAZIA: ListaDePontos = { pontos: [], bytes: 0, bytesDaLixeira: 0 }
const REMOTO: PontoNoDrive = { driveId: 'd0', id: 'p0', quando: hora(1, 20, 0), motivo: 'salvar', arquivos: 7, bytes: 700 }

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.setSystemTime(hora(14, 23, 0))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

async function abrir(trocas: Partial<VoltarNoTempoProps> = {}): Promise<VoltarNoTempoProps> {
  const props: VoltarNoTempoProps = {
    onBack: vi.fn(),
    listar: async () => LISTA,
    voltar: vi.fn(async (): Promise<ResultadoDaVolta> => ({ t: 'desistiu' })),
    listarNoDrive: async () => [],
    trazer: async () => null,
    ...trocas,
  }
  await act(async () => root.render(<VoltarNoTempo {...props} />))
  return props
}

const botoes = (): string[] => [...container.querySelectorAll('button')].map((b) => b.textContent ?? '')

function botao(nome: string): HTMLButtonElement {
  const achado = [...container.querySelectorAll('button')].find((b) => b.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão "${nome}" entre ${botoes().join(' | ')}`)
  return achado
}

function data(texto: string): HTMLInputElement {
  const achada = [...container.querySelectorAll('label')].find((l) => l.textContent === texto)?.querySelector('input')
  if (!achada) throw new Error(`sem a data "${texto}"`)
  return achada
}

const clicar = (alvo: HTMLElement) => act(async () => alvo.click())
const esc = () => act(async () => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))

describe('a tela Voltar no tempo', () => {
  it('lista por dia, e só volta depois de escolher a data e confirmar', async () => {
    const { voltar } = await abrir()
    expect([...container.querySelectorAll('ul[aria-label]')].map((dia) => [dia.getAttribute('aria-label'), dia.textContent])).toEqual([
      ['Hoje', 'Hoje, 21h40 · ao salvar · 3 arquivos mudaram'],
      ['Ontem', 'Ontem, 22h05 · guardado antes de voltar · 1 arquivo mudou'],
      ['sáb., 12/12', 'sáb., 12/12, 21h40 · ao abrir'],
    ])
    expect(container.textContent).toContain('As datas ocupam 9,2 MB neste PC.')
    expect(botao('Voltar para esta data…').disabled).toBe(true)

    await clicar(data('sáb., 12/12, 21h40 · ao abrir'))
    await clicar(botao('Voltar para esta data…'))
    expect(container.querySelector('[role="group"][aria-label="Confirmar a volta"]')?.textContent).toContain(
      'Mapas, aventuras e fichas voltam a ser os de 12/12 às 21h40. O de agora fica guardado nesta lista. Mapas criados depois continuam, em Fora das pastas. ' +
        'Ficha de jogador criada depois continua, porque está no Lobby. O Labirinto vai reiniciar. Se houver outro Labirinto aberto, feche antes.',
    )
    expect(document.activeElement).toBe(botao('Manter o de agora'))
    expect(voltar).not.toHaveBeenCalled()
    await clicar(botao('Voltar para esta data'))
    expect(voltar).toHaveBeenCalledWith(ANTIGO, expect.any(Function))
  })

  it('Esc na confirmação só a fecha; fora dela, sai da tela', async () => {
    const { onBack, voltar } = await abrir()
    await clicar(data('Hoje, 21h40 · ao salvar · 3 arquivos mudaram'))
    await clicar(botao('Voltar para esta data…'))
    await esc()
    expect(document.activeElement).toBe(botao('Voltar para esta data…'))
    expect(onBack).not.toHaveBeenCalled()
    await esc()
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(voltar).not.toHaveBeenCalled()
  })

  it('enquanto a volta anda conta o passo e não deixa sair; se não voltou, diz por quê, ficha por ficha', async () => {
    let responder: (resultado: ResultadoDaVolta) => void = () => undefined
    const voltar = (_ponto: Ponto, andar: (passo: PassoDaVolta) => void) => {
      andar('guardando')
      return new Promise<ResultadoDaVolta>((pronto) => (responder = pronto))
    }
    const { onBack } = await abrir({ voltar })
    await clicar(data('Hoje, 21h40 · ao salvar · 3 arquivos mudaram'))
    await clicar(botao('Voltar para esta data…'))
    await clicar(botao('Voltar para esta data'))
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Guardando a campanha de agora…')
    expect(botao('Voltar').disabled).toBe(true)
    await esc()
    expect(onBack).not.toHaveBeenCalled()

    await act(async () => responder({ t: 'nao-voltou', mensagem: 'O Lobby recusaria as fichas abaixo.', fichas: [{ nome: 'Ficha de teste', motivo: 'é grande demais' }] }))
    const alerta = container.querySelector('[role="alert"]')
    expect(alerta?.textContent).toContain('O Lobby recusaria as fichas abaixo.')
    expect(alerta?.textContent).toContain('Ficha de teste: é grande demais')
    expect(botao('Voltar').disabled).toBe(false)
    expect(document.activeElement).toBe(botao('Voltar para esta data…'))
  })

  it('sem data nenhuma, diz quando nasce a primeira; sem conseguir ler, mostra a frase e tenta de novo', async () => {
    await abrir({ listar: async () => VAZIA })
    expect(container.textContent).toContain('A primeira aparece aqui logo depois do próximo Salvar.')
    act(() => root.unmount())

    root = createRoot(container)
    const listar = vi.fn<() => Promise<ListaDePontos>>().mockRejectedValueOnce(new Error('Outro Labirinto está aberto.')).mockResolvedValue(LISTA)
    await abrir({ listar })
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Outro Labirinto está aberto.')
    await clicar(botao('Tentar de novo'))
    expect(data('Hoje, 21h40 · ao salvar · 3 arquivos mudaram').checked).toBe(false)
  })
})

describe('a parte do Google Drive', () => {
  it('sem conta ou sem nada a mais lá, não aparece', async () => {
    await abrir({ listarNoDrive: async () => [{ ...REMOTO, id: HOJE.id }] })
    expect(container.textContent).not.toContain('No Google Drive')
  })

  it('Trazer para este PC põe a data na lista, já escolhida e com o foco', async () => {
    const trazido: Ponto = { ...ANTIGO, id: REMOTO.id, quando: REMOTO.quando, motivo: 'salvar' }
    const listar = vi.fn<() => Promise<ListaDePontos>>().mockResolvedValueOnce(LISTA).mockResolvedValue({ ...LISTA, pontos: [...LISTA.pontos, trazido] })
    const trazer = vi.fn(async () => ({ id: REMOTO.id }))
    await abrir({ listar, listarNoDrive: async () => [REMOTO], trazer })
    expect(container.textContent).toContain('No Google Drive')
    await clicar(botao('Trazer para este PC'))
    expect(trazer).toHaveBeenCalledWith('d0')
    const chegou = data('ter., 01/12, 20h00 · ao salvar')
    expect(chegou.checked).toBe(true)
    expect(document.activeElement).toBe(chegou)
    expect(container.textContent).not.toContain('No Google Drive')
  })
})
