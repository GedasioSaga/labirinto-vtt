import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContaDeJogador } from '../../../lib/contasDosJogadores'
import type { RpgDaPasta } from '../../../lib/pastasDeMapas'
import { novoPersonagem, type Personagem } from '../../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../../lib/sistemaOnePiece'
import { useContasStore } from '../../../stores/contasStore'
import { JogadoresDoLobby } from '../JogadoresDoLobby'

/*
 * CARACTERIZAÇÃO DA ABA "JOGADORES DO LOBBY" (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12): o HTML que a aba desenha hoje, gravado ANTES
 * de partir o arquivo — fora do app (sem publicar), com uma conta com e-mail,
 * uma sem e uma repetida, fichas com e sem dono — e os pedaços que abrem por
 * clique: o "Trocar o e-mail", o "Tirar do Lobby", o convite com o nome
 * sugerido do e-mail e o PIN só com números, e o Convidar com os erros.
 */

const PIN: ContaDeJogador['pin'] = { algoritmo: 'PBKDF2-SHA256', iteracoes: 1, sal: 'c2Fs', hash: 'aGFzaA==' }

function conta(id: string, nome: string, email?: string): ContaDeJogador {
  return { id, nome, pin: PIN, aparelhos: [], criada: 0, ...(email === undefined ? {} : { email }) }
}

const CONTAS: ContaDeJogador[] = [conta('c1', 'Bia', 'bia@example.com'), conta('c2', 'Caio'), conta('c3', 'Dani', 'bia@example.com')]

function ficha(id: string, nome: string, dono?: string): Personagem {
  const nova = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', nome), id }
  return dono === undefined ? nova : { ...nova, dono }
}

const RPG: RpgDaPasta = { personagens: [ficha('f-luffy', 'Luffy', 'c1'), ficha('f-zoro', 'Zoro'), { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Buggy'), id: 'f-buggy' }] }

/** Os ids do React (`«r1»`, `_r_1_`, `:r1:`) viram `id-N` na ordem em que aparecem. */
function normalizarIds(html: string): string {
  const vistos = new Map<string, string>()
  return html.replace(/«[^»]+»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, (id) => {
    const ja = vistos.get(id)
    if (ja !== undefined) return ja
    const novo = `id-${vistos.size}`
    vistos.set(id, novo)
    return novo
  })
}

describe('jogadores do Lobby — caracterização (Fase 3)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    useContasStore.setState({ arquivo: { soComConta: false, contas: CONTAS }, aviso: null, podeGravar: true, lidas: true, carregar: async () => {} })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  // O desenho dos ícones não é da aba: só a tag abre o lugar dele.
  const html = () => normalizarIds(document.body.innerHTML).replace(/<svg[^>]*>[^]*?<\/svg>/g, '<svg/>')

  async function abrir(onMudar = vi.fn(async () => {})) {
    await act(async () => {
      root.render(<JogadoresDoLobby pasta={{ id: 'pasta-1', nome: 'Grand Line' }} rpg={RPG} sistema={SISTEMA_ONE_PIECE} onMudar={onMudar} />)
    })
    await act(async () => {})
    return onMudar
  }

  function botao(rotulo: string): HTMLButtonElement {
    const achado = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.getAttribute('aria-label') === rotulo || b.textContent?.trim() === rotulo)
    if (achado === undefined) throw new Error(`sem o botão ${rotulo}`)
    return achado
  }

  function digitar(campo: HTMLInputElement, valor: string): void {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => {
      setter?.call(campo, valor)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  it('em repouso, fora do app', async () => {
    await abrir()
    expect(html()).toMatchSnapshot()
  })

  it('o "Trocar o e-mail" e o "Tirar do Lobby" abertos', async () => {
    await abrir()
    act(() => botao('Trocar o e-mail de Bia').click())
    expect(html()).toMatchSnapshot('trocar o e-mail')
    const tirar = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.getAttribute('aria-label')?.startsWith('Tirar Dani'))
    expect(tirar).toBeDefined()
    act(() => tirar?.click())
    expect(html()).toMatchSnapshot('tirar do Lobby')
  })

  it('o convite sugere o nome pelo e-mail, guarda só os números do PIN e mostra os erros ao convidar', async () => {
    await abrir()
    const convite = document.body.querySelector<HTMLFormElement>('form.jl-convite')
    expect(convite).not.toBeNull()
    const campos = Array.from(convite?.querySelectorAll<HTMLInputElement>('input') ?? [])
    const [email, nome, pin] = campos
    expect(campos).toHaveLength(3)
    if (email === undefined || nome === undefined || pin === undefined) return
    digitar(email, 'ana.lima-souza@example.com')
    act(() => {
      email.focus()
      email.blur()
    })
    digitar(pin, 'a1b2c3d4e5f6g7h8i9')
    expect([email.value, nome.value, pin.value]).toMatchSnapshot('campos')
    digitar(email, 'bia@example.com')
    digitar(pin, '12')
    act(() => void convite?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    await act(async () => {})
    expect(normalizarIds(convite?.outerHTML ?? '')).toMatchSnapshot('erros')
  })

  it('trocar o dono no cartão passa pelo onMudar', async () => {
    const onMudar = await abrir()
    const zoro = Array.from(document.body.querySelectorAll<HTMLSelectElement>('select')).find((select) => select.closest('[data-ficha="f-zoro"]') !== null)
    expect(zoro).toBeDefined()
    if (zoro === undefined) return
    await act(async () => {
      zoro.value = 'c2'
      zoro.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onMudar).toHaveBeenCalledTimes(1)
  })
})
