import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExitPassage, Pin, PinBlockReason, PinPassage } from '../../types/map'
import { PinTravelControls, type PinTravelControlsProps, type PinTravelExitView } from '../PinTravelControls'

/*
 * CARACTERIZAÇÃO DO PAINEL DE VIAGEM DO PINO (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12): o HTML que o painel desenha hoje, gravado
 * ANTES de partir o arquivo — a encruzilhada no modo passe com tudo ligado
 * (nome e modo por saída, dois lados, dá vista, passe), a trancada com motivo
 * e a chegada oculta — e o "Nome da saída" (grava ao sair, Esc devolve).
 */

const nada = (): void => {}
const PAR: Pin = { id: 'p', x: 0, y: 0, kind: 'viagem', description: '', image: null }

function ligada(id: string, rotulo: string, passagem?: ExitPassage): PinTravelExitView {
  const view: PinTravelExitView = { id, rotulo, travel: { status: 'ligado', sceneId: `cena-${rotulo}`, sceneName: rotulo, partner: PAR } }
  if (passagem !== undefined) view.passagem = passagem
  return view
}

const ENCRUZILHADA: readonly PinTravelExitView[] = [ligada('principal', 'Cripta'), ligada('saida_torre', 'Torre', 'trancada'), ligada('saida_poco', 'Poço')]

function props(passage: PinPassage, motivo: PinBlockReason | undefined, extra: Partial<PinTravelControlsProps> = {}): PinTravelControlsProps {
  return {
    exits: ENCRUZILHADA,
    scenes: [],
    pinsIn: () => [],
    onLinkNew: nada,
    onLinkExisting: nada,
    onUnlink: nada,
    onRename: nada,
    onGo: nada,
    passage,
    onPassageChange: nada,
    onExitPassageChange: nada,
    keyName: 'Chave de ferro',
    onKeyChange: nada,
    acceptsAttempts: false,
    onAcceptsAttemptsChange: nada,
    motivo,
    onMotivoChange: nada,
    passItem: 'Crachá',
    onPassItemChange: nada,
    passTokens: [
      { id: 't1', nome: 'Luffy', marcada: true },
      { id: 't2', nome: 'Zoro', marcada: false },
    ],
    onPassTokenToggle: nada,
    onOneWayChange: nada,
    onBothSidesChange: nada,
    arrivalOnly: false,
    daVista: 3,
    onDaVistaChange: nada,
    ...extra,
  }
}

describe('viagem do pino — caracterização (Fase 3)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  // O desenho dos ícones não é do painel: só a tag abre o lugar dele.
  const html = () => container.innerHTML.replace(/<svg[^>]*>[^]*?<\/svg>/g, '<svg/>')

  it('encruzilhada no modo passe, com tudo ligado', () => {
    act(() => root.render(<PinTravelControls {...props('passe', undefined)} />))
    expect(html()).toMatchSnapshot()
  })

  it('trancada com motivo, sem tentativas', () => {
    act(() => root.render(<PinTravelControls {...props('trancada', 'desabou')} />))
    expect(html()).toMatchSnapshot()
  })

  it('pino comum, sem dar vista', () => {
    act(() => root.render(<PinTravelControls {...props('pede', undefined, { exits: [ligada('principal', 'Cripta')], daVista: null })} />))
    expect(html()).toMatchSnapshot()
  })

  it('chegada oculta', () => {
    act(() => root.render(<PinTravelControls {...props('pede', undefined, { exits: [ligada('principal', 'Cripta')], arrivalOnly: true })} />))
    expect(html()).toMatchSnapshot()
  })

  it('o "Nome da saída" grava ao sair do campo e o Esc devolve o gravado', () => {
    const onRename = vi.fn()
    act(() => root.render(<PinTravelControls {...props('pede', undefined, { onRename })} />))
    const campos = Array.from(container.querySelectorAll('label'))
      .filter((rotulo) => rotulo.textContent === 'Nome da saída')
      .map((rotulo) => document.getElementById(rotulo.htmlFor))
      .filter((campo): campo is HTMLInputElement => campo instanceof HTMLInputElement)
    expect(campos.map((campo) => campo.value)).toEqual(['Cripta', 'Torre', 'Poço'])
    const torre = campos[1]
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => {
      setter?.call(torre, 'Torre alta')
      torre?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => void torre?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(torre?.value).toBe('Torre')
    act(() => {
      setter?.call(torre, 'Torre alta')
      torre?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => {
      torre?.focus()
      torre?.blur()
    })
    expect(onRename).toHaveBeenCalledWith('saida_torre', 'Torre alta')
  })
})
