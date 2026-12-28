import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cartaDoKit, fichaDoKit } from '../../lib/livros/saudeEmLote.testkit'
import type { Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'

/**
 * "CORRIGIR EM LOTE" na tela, com o disco de mentira: a cópia de antes vem
 * ANTES da gravação, um grupo é uma gravação só, um Desfazer devolve tudo, e o
 * que foi pulado continua pulado depois de parar no meio.
 */

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn(), convertFileSrc: (caminho: string) => caminho }))

/** O que chegou ao disco, em ordem. */
let passos: string[] = []
let copiaFalha = false
vi.mock('../../lib/pastasDeMapas', async (original) => ({
  ...(await original<typeof import('../../lib/pastasDeMapas')>()),
  guardarRpgAntesDaCorrecao: async () => {
    if (copiaFalha) throw new Error('disco cheio')
    passos.push('cópia')
  },
}))

const { PaginaSaude } = await import('./PaginaSaude')
const { useMundoDoLivroStore } = await import('../../stores/mundoDoLivroStore')

/** Dois grupos: os usos por batalha (4 cartas, 3 fichas) e o gasto de SP (2 cartas). */
const FICHAS: Personagem[] = [
  fichaDoKit('bia', 'Bia', [cartaDoKit('usos', 0), cartaDoKit('sp', 0)]),
  fichaDoKit('caio', 'Caio', [cartaDoKit('usos', 1), cartaDoKit('usos', 2)]),
  fichaDoKit('duda', 'Duda', [cartaDoKit('usos', 3), cartaDoKit('sp', 1)]),
]

let disco: Personagem[] = []
let host: HTMLDivElement
let root: Root

const desenhar = () => root.render(<PaginaSaude personagens={disco} sistema={SISTEMA_ONE_PIECE} />)

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

beforeEach(() => {
  disco = FICHAS
  passos = []
  copiaFalha = false
  localStorage.clear()
  useMundoDoLivroStore.setState({
    aberto: { sistemaId: SISTEMA_ONE_PIECE.id, pastaId: 'pasta_1', origem: 'inicio' },
    mudar: async (mudanca) => {
      disco = mudanca([...disco])
      passos.push('gravação')
      desenhar()
    },
  })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const botao = (comeco: string): HTMLButtonElement => {
  const achado = [...host.querySelectorAll('button')].find((candidato) => candidato.textContent?.trim().startsWith(comeco))
  if (achado === undefined) throw new Error(`sem o botão "${comeco}": ${host.textContent ?? ''}`)
  return achado
}
/** Espera o disco de mentira e o quadro em que o foco volta ao botão. */
const agir = (acao: () => void) =>
  act(async () => {
    acao()
    await new Promise((pronto) => setTimeout(pronto, 30))
  })
const clicar = (comeco: string) => agir(() => botao(comeco).click())
const teclar = (tecla: string): KeyboardEvent => new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true })
const pergunta = (): string => host.querySelector('h3')?.textContent ?? ''
const tempos = (): string[] => disco.flatMap((ficha) => ficha.abas.habilidades.filter((carta) => carta.id.startsWith('usos')).map((carta) => carta.campos.tempo))

describe('Corrigir em lote: a tela', () => {
  it('copia antes de gravar, grava o grupo de uma vez, desfaz tudo num clique e lembra o que foi pulado', async () => {
    const deAntes = tempos()
    await agir(desenhar)
    await clicar('Corrigir em lote')
    expect(pergunta()).toBe('Pergunta 1 de 2 · Tempo')
    expect(document.activeElement).toBe(host.querySelector('h3'))

    // A ficha da Duda sai do grupo na caixa dela.
    const daDuda = [...host.querySelectorAll('label')].find((rotulo) => rotulo.querySelector('b')?.textContent === 'Duda')?.querySelector('input')
    await agir(() => daDuda?.click())
    expect(botao('Aplicar').textContent).toBe('Aplicar em 3 cartas')

    // Sem a cópia, nada se grava, e a pergunta fica como estava.
    copiaFalha = true
    await clicar('Aplicar')
    expect(passos).toEqual([])
    expect([pergunta(), botao('Aplicar').textContent, tempos()]).toEqual(['Pergunta 1 de 2 · Tempo', 'Aplicar em 3 cartas', deAntes])

    copiaFalha = false
    await agir(() => host.querySelector('h3')?.dispatchEvent(teclar('Enter')))
    expect(passos).toEqual(['cópia', 'gravação'])
    expect(tempos()).toEqual(['2 vezes por batalha', '3 vezes por batalha', '4 vezes por batalha', deAntes[3]])
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Gravado em 3 cartas de 2 fichas')
    expect(pergunta()).toBe('Pergunta 2 de 2 · Custo')

    await clicar('Desfazer')
    expect(passos).toEqual(['cópia', 'gravação', 'gravação'])
    expect(disco).toEqual(FICHAS)
    expect([pergunta(), botao('Aplicar').textContent]).toEqual(['Pergunta 1 de 2 · Tempo', 'Aplicar em 4 cartas'])

    // Pulou, parou com o Esc (o livro não fecha atrás) e voltou depois: a pulada não aparece de novo.
    await clicar('Pular este grupo')
    const esc = teclar('Escape')
    await agir(() => host.querySelector('h3')?.dispatchEvent(esc))
    expect(esc.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(botao('Continuar em lote'))
    await clicar('Continuar em lote')
    expect(pergunta()).toBe('Pergunta 1 de 1 · Custo')
    await clicar('Aplicar')
    expect(pergunta()).toBe('Você pulou 4 cartas')
    await clicar('Rever as puladas')
    expect([pergunta(), botao('Aplicar').textContent]).toEqual(['Pergunta 1 de 1 · Tempo', 'Aplicar em 4 cartas'])
  })
})
