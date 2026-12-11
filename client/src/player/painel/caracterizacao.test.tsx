import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StorageLike } from '../playerConnection'
import * as superficie from '../PlayerPanel'
import {
  DEFAULT_PLAYER_SETTINGS,
  PLAYER_SETTINGS_KEY,
  PlayerPanel,
  efeitosDoMapaLigados,
  followsOwnToken,
  loadPlayerSettings,
  savePlayerSettings,
  type PlayerCharacter,
  type PlayerPanelChat,
} from '../PlayerPanel'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `PlayerPanel.tsx`): a superfície do
 * módulo, os ajustes guardados e o HTML do painel em várias formas, gravados
 * no código de antes do corte. Mover os ajustes, as props e as peças pequenas
 * para `painel/` não pode mudar um caractere.
 */

const NADA = (): void => {}
const FABIO: PlayerCharacter = { id: 'tok-fabio', name: 'Capa azul' }
const TIZIU: PlayerCharacter = { id: 'tok-tiziu', name: 'Menino', contrato: { tarefa: 'levar o recado', ate: null, visao: false } }
const LOBO: PlayerCharacter = { id: 'tok-lobo', name: 'Lobo', emprestada: true }

function memoria(inicial: Record<string, string> = {}): StorageLike & { dados: Record<string, string> } {
  const dados = { ...inicial }
  return {
    dados,
    getItem: (chave) => dados[chave] ?? null,
    setItem: (chave, valor) => {
      dados[chave] = valor
    },
    removeItem: (chave) => {
      delete dados[chave]
    },
  }
}

const QUEBRADA: StorageLike = {
  getItem: () => {
    throw new Error('bloqueado')
  },
  setItem: () => {
    throw new Error('cheio')
  },
  removeItem: NADA,
}

describe('PlayerPanel: a superfície e os ajustes (Fase 3)', () => {
  it('a superfície do módulo continua a mesma', () => {
    expect(Object.keys(superficie).sort()).toEqual([
      'BAR_WIDTH_VAR',
      'DEFAULT_PLAYER_SETTINGS',
      'EXPLORED_BRIGHTNESS_MAX',
      'EXPLORED_BRIGHTNESS_MIN',
      'PANEL_SPACE_VAR',
      'PLAYER_SETTINGS_KEY',
      'PlayerPanel',
      'efeitosDoMapaLigados',
      'followsOwnToken',
      'loadPlayerSettings',
      'savePlayerSettings',
    ])
    expect([superficie.BAR_WIDTH_VAR, superficie.PANEL_SPACE_VAR, PLAYER_SETTINGS_KEY]).toEqual(['--pp-bar-w', '--pp-painel-ocupa', 'labirinto.jogador.ajustes'])
    expect([superficie.EXPLORED_BRIGHTNESS_MIN, superficie.EXPLORED_BRIGHTNESS_MAX]).toEqual([0.3, 0.8])
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({ exploredBrightness: 0.45, showGrid: false, showNames: true })
  })

  it('ler: sem armazenamento, vazio, torto ou bloqueado vale o padrão (cópia nova)', () => {
    for (const storage of [null, memoria(), memoria({ [PLAYER_SETTINGS_KEY]: '{' }), memoria({ [PLAYER_SETTINGS_KEY]: '7' }), QUEBRADA]) {
      const lido = loadPlayerSettings(storage)
      expect(lido).toEqual(DEFAULT_PLAYER_SETTINGS)
      expect(lido).not.toBe(DEFAULT_PLAYER_SETTINGS)
    }
  })

  it('ler: o 0,55 sem versão vira o padrão; com versão fica; fora da faixa é preso', () => {
    const ler = (valor: object): unknown => loadPlayerSettings(memoria({ [PLAYER_SETTINGS_KEY]: JSON.stringify(valor) }))
    expect(ler({ exploredBrightness: 0.55 })).toEqual({ exploredBrightness: 0.45, showGrid: false, showNames: true })
    expect(ler({ exploredBrightness: 0.55, versao: 2 })).toEqual({ exploredBrightness: 0.55, showGrid: false, showNames: true })
    expect(ler({ exploredBrightness: 5, showGrid: true, showNames: false })).toEqual({ exploredBrightness: 0.8, showGrid: true, showNames: false })
    expect(ler({ exploredBrightness: -1, showGrid: 'sim' })).toEqual({ exploredBrightness: 0.3, showGrid: false, showNames: true })
    expect(ler({ followOwnToken: false, mapEffects: false })).toEqual({ ...DEFAULT_PLAYER_SETTINGS, followOwnToken: false, mapEffects: false })
    expect(ler({ followOwnToken: 1, mapEffects: 'nao' })).toEqual(DEFAULT_PLAYER_SETTINGS)
  })

  it('guardar: com a versão; armazenamento cheio não lança', () => {
    const guardado = memoria()
    savePlayerSettings(guardado, { ...DEFAULT_PLAYER_SETTINGS, mapEffects: false })
    expect(guardado.dados[PLAYER_SETTINGS_KEY]).toBe('{"exploredBrightness":0.45,"showGrid":false,"showNames":true,"mapEffects":false,"versao":2}')
    expect(() => savePlayerSettings(QUEBRADA, DEFAULT_PLAYER_SETTINGS)).not.toThrow()
    expect(() => savePlayerSettings(null, DEFAULT_PLAYER_SETTINGS)).not.toThrow()
  })

  it('efeitos e câmera que segue: o padrão e a escolha', () => {
    expect(efeitosDoMapaLigados(DEFAULT_PLAYER_SETTINGS)).toBe(true)
    expect(efeitosDoMapaLigados({ ...DEFAULT_PLAYER_SETTINGS, mapEffects: false })).toBe(false)
    expect(followsOwnToken(DEFAULT_PLAYER_SETTINGS)).toBe(false)
    expect(followsOwnToken({ ...DEFAULT_PLAYER_SETTINGS, followOwnToken: true })).toBe(true)
  })
})

/** Os ids do `useId` dependem de quantos já nasceram: o snapshot guarda só a forma. */
function semIds(html: string): string {
  return html.replace(/«r[0-9a-z]+»|:r[0-9a-z]+:|_r_[0-9a-z]+_/g, 'ID')
}

type Props = Parameters<typeof PlayerPanel>[0]
type Extra = Partial<Props>

function chat(cena: readonly string[]): PlayerPanelChat {
  return { log: { cena: [], global: [] }, unread: { cena, global: [] }, status: undefined, selfName: 'Ana', onSend: () => true, onRead: NADA }
}

const CASOS: readonly [string, Extra][] = [
  ['o de sempre', {}],
  ['ajudante e emprestado', { characters: [FABIO, TIZIU, LOBO] }],
  ['sem personagem', { characters: [] }],
  [
    'modo batalha com peça',
    { batalha: true, andou: 3, ferramenta: 'circulo', measureArmed: true, onFerramenta: NADA, compartilharComMestre: { ligado: true, onChange: NADA } },
  ],
  ['batalha sem medir', { batalha: true, ferramenta: 'cone' }],
  ['sinalizar ligado', { signalArmed: true }],
  ['destino ligado e marca', { destinationArmed: true, onToggleDestination: NADA, hasDestination: true, onClearDestination: NADA }],
  ['anotar ligado', { noteArmed: true, onToggleNote: NADA }],
  ['medir ligado', { measureArmed: true }],
  ['laser ligado', { laserArmed: true }],
  [
    'barra cheia',
    {
      onStepAway: NADA,
      onSignOut: NADA,
      onOpenFicha: NADA,
      documentos: { novos: 12, aberto: false, onAbrir: NADA },
      hide: { hidden: false, waiting: false, onRequest: NADA },
      party: [
        { playerId: 'p2', name: 'Lia', where: 'aqui' },
        { playerId: 'p3', name: 'Rui', where: 'longe' },
        { playerId: 'p4', name: 'Bia', where: 'fora' },
      ],
      elsewhere: [
        { tokenId: 'batedor', name: 'Batedor', room: 'Poço de corda' },
        { tokenId: 'sombra', name: 'Sombra', room: '' },
      ],
    },
  ],
  ['barra da batalha', { barraDaBatalha: true, onOpenFicha: NADA, documentos: { novos: 2, aberto: true, onAbrir: NADA } }],
  ['escondido esperando', { hide: { hidden: true, waiting: true, onRequest: NADA } }],
  ['chat com menção e dados', { chat: chat(['m1']), onRollDice: NADA }],
  ['ajustes mexidos', { settings: { exploredBrightness: 0.8, showGrid: true, showNames: false, followOwnToken: true, mapEffects: false } }],
]

describe('PlayerPanel: caracterização do HTML (Fase 3)', () => {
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
    vi.unstubAllGlobals()
  })

  function render(extra: Extra): void {
    act(() =>
      root.render(
        <PlayerPanel
          characters={[FABIO]}
          characterColor="#3b82f6"
          settings={DEFAULT_PLAYER_SETTINGS}
          onSettingsChange={NADA}
          onFocusToken={NADA}
          signalArmed={false}
          onToggleSignal={NADA}
          measureArmed={false}
          onToggleMeasure={NADA}
          laserArmed={false}
          onToggleLaser={NADA}
          onRenameToken={NADA}
          onChangeTokenPhoto={async () => {}}
          {...extra}
        />,
      ),
    )
  }

  function botao(texto: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === texto)
  }

  it.each(CASOS)('%s', (_nome, extra) => {
    render(extra)
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('"Sair" pergunta antes', () => {
    render({ onSignOut: NADA })
    act(() => botao('Sair')?.click())
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('as abas Lugares e Dados', () => {
    render({ onRollDice: NADA })
    act(() => botao('Lugares')?.click())
    expect(semIds(container.innerHTML)).toMatchSnapshot()
    act(() => botao('Dados')?.click())
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('na gaveta do celular', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 699px)',
      media: query,
      addEventListener: NADA,
      removeEventListener: NADA,
    }))
    render({})
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })
})
