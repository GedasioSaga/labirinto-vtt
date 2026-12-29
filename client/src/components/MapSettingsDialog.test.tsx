import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useConfiguracoesDoMapaStore } from '../stores/configuracoesDoMapaStore'
import type { MeasurementMode } from '../types/map'
import { MapSettingsButton, type MapSettingsProps } from './MapSettingsDialog'
import { MEASUREMENT_MODE_DESCRIPTIONS } from './MapScaleControls'

function makeProps(overrides: { measurementMode?: MeasurementMode; withImage?: boolean } = {}) {
  const onMeasurementModeChange = vi.fn()
  const onMapSizeApply = vi.fn()
  const props: MapSettingsProps = {
    grid: {
      showGrid: true,
      onShowGridChange: vi.fn(),
      gridShape: 'square',
      onGridShapeChange: vi.fn(),
      snapTargets: { token: true, wall: true, prop: false },
      onSnapTargetChange: vi.fn(),
      gridSettings: { color: '#ffffff', opacity: 0.3, lineWidth: 1, lineStyle: 'solid' },
      onGridSettingsChange: vi.fn(),
    },
    gridAlign: {
      backgroundFilename: overrides.withImage ? 'masmorra.png' : null,
      imageWidth: overrides.withImage ? 1280 : null,
      imageHeight: overrides.withImage ? 960 : null,
      cellSize: 64,
      offset: { x: 0, y: 0 },
      onOffsetChange: vi.fn(),
      onApply: vi.fn(),
      onPreviewChange: vi.fn(),
    },
    mapScale: {
      scale: { unitsPerCell: 1.5, unit: 'm', precision: 1 },
      onScaleChange: vi.fn(),
      measurementMode: overrides.measurementMode ?? 'chessboard',
      onMeasurementModeChange,
      gridShape: 'square',
    },
    scenarioLink: { scenarioLink: null, onScenarioLinkChange: vi.fn() },
    mapSize: { width: 30, height: 10, onApply: onMapSizeApply },
  }
  return { props, onMeasurementModeChange, onMapSizeApply }
}

describe('MapSettingsButton / MapSettingsDialog', () => {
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
    vi.restoreAllMocks()
  })

  const render = (props: MapSettingsProps) => act(() => root.render(<MapSettingsButton {...props} />))
  const gear = () => {
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Configurações do mapa"]')
    if (!button) throw new Error('engrenagem não renderizada')
    return button
  }
  // A janela vai por portal para o body, fora do container.
  const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')
  const modeSelect = () => {
    const select = document.body.querySelector<HTMLSelectElement>('#lb-scale-mode')
    if (!select) throw new Error('select de modo de medição ausente')
    return select
  }
  const openDialog = () => {
    gear().focus()
    act(() => gear().click())
  }

  it('"Alinhar à imagem" sem imagem tem o botão que a importa', () => {
    const onImportarFundo = vi.fn()
    render({ ...makeProps().props, onImportarFundo })
    openDialog()
    const botao = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Importar imagem de fundo')
    act(() => botao?.click())
    expect(onImportarFundo).toHaveBeenCalledOnce()
  })

  it('aberta pela frase do Jumpscare, vai direto a Armadilhas; saindo do editor, a janela não fica pedida', () => {
    render(makeProps().props)
    act(() => useConfiguracoesDoMapaStore.getState().abrir('armadilhas'))
    expect(document.body.querySelector('.gr-dlg-duas__secao[data-gr-foco]')?.id).toMatch(/-armadilhas$/)
    act(() => root.render(null))
    expect(useConfiguracoesDoMapaStore.getState().aberta).toBe(false)
  })

  it('a engrenagem abre a janela modal com título e foco no primeiro campo', () => {
    render(makeProps().props)
    expect(dialog()).toBeNull()
    expect(gear().getAttribute('aria-expanded')).toBe('false')

    openDialog()

    const opened = dialog()
    expect(opened).not.toBeNull()
    expect(opened?.getAttribute('aria-modal')).toBe('true')
    const titleId = opened?.getAttribute('aria-labelledby') ?? ''
    expect(document.getElementById(titleId)?.textContent).toBe('Configurações do mapa')
    expect(gear().getAttribute('aria-expanded')).toBe('true')
    // Primeiro campo = o "Mostrar grade", que subiu para o alto (24/12/2026), e não o botão Fechar.
    const active = document.activeElement
    expect(opened?.contains(active)).toBe(true)
    expect(active?.closest('label')?.textContent ?? active?.getAttribute('aria-label') ?? '').toContain('Mostrar grade')
  })

  it('pedido de 07/10/2026: a janela não tem mais "Visão dos jogadores" nem "Andar do prédio"', () => {
    render({ ...makeProps().props, sceneFloor: { andar: undefined, onChange: vi.fn() } })
    openDialog()
    expect(document.body.querySelector('#lb-scene-vision')).toBeNull()
    expect(dialog()?.textContent).not.toContain('Visão dos jogadores')
    expect(dialog()?.textContent).not.toContain('Andar do prédio')
  })

  it('Esc fecha a janela e devolve o foco à engrenagem', () => {
    render(makeProps().props)
    openDialog()
    const opened = dialog()
    if (!opened) throw new Error('janela não abriu')

    act(() => {
      opened.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(gear())
    expect(gear().getAttribute('aria-expanded')).toBe('false')
  })

  it('Esc não chega aos atalhos do editor (window)', () => {
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    try {
      render(makeProps().props)
      openDialog()
      act(() => {
        dialog()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
      expect(onWindowKey).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', onWindowKey)
    }
  })

  it('clique no fundo fecha; clique dentro da janela não fecha', () => {
    render(makeProps().props)
    openDialog()
    const backdrop = document.body.querySelector<HTMLElement>('.gr-dlg-fundo')
    const opened = dialog()
    if (!backdrop || !opened) throw new Error('janela não abriu')

    act(() => {
      opened.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      opened.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      opened.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(dialog()).not.toBeNull()

    act(() => {
      backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      backdrop.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(dialog()).toBeNull()
  })

  it('o select de medição mostra só os modos da grade quadrada e chama o callback com o modo escolhido', () => {
    const { props, onMeasurementModeChange } = makeProps()
    render(props)
    openDialog()

    const select = modeSelect()
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      'chessboard',
      'alternating',
      'euclidean',
      'manhattan',
    ])
    expect(select.value).toBe('chessboard')

    act(() => {
      select.value = 'manhattan'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onMeasurementModeChange).toHaveBeenCalledTimes(1)
    expect(onMeasurementModeChange).toHaveBeenCalledWith('manhattan')
  })

  it('a explicação abaixo do select acompanha o modo escolhido', () => {
    render(makeProps({ measurementMode: 'chessboard' }).props)
    openDialog()
    const hint = () => document.body.querySelector('#lb-scale-mode-hint')?.textContent
    expect(hint()).toBe(MEASUREMENT_MODE_DESCRIPTIONS.chessboard)
    expect(modeSelect().getAttribute('aria-describedby')).toBe('lb-scale-mode-hint')

    render(makeProps({ measurementMode: 'manhattan' }).props)
    expect(hint()).toBe(MEASUREMENT_MODE_DESCRIPTIONS.manhattan)
    expect(MEASUREMENT_MODE_DESCRIPTIONS.manhattan).not.toBe(MEASUREMENT_MODE_DESCRIPTIONS.chessboard)
  })

  it('grade hex oferece só Hexagonal e Euclidiana', () => {
    const { props } = makeProps()
    render({ ...props, mapScale: { ...props.mapScale, gridShape: 'hex', measurementMode: 'hex' } })
    openDialog()
    expect(Array.from(modeSelect().options).map((option) => option.value)).toEqual(['hex', 'euclidean'])
  })

  it('Alinhar grade: sem imagem mostra só a explicação; com imagem mostra os campos', () => {
    render(makeProps({ withImage: false }).props)
    openDialog()
    expect(document.body.querySelector('#lb-gridalign-cols')).toBeNull()
    expect(dialog()?.textContent).toContain('Este mapa ainda não tem nenhuma')

    act(() => dialog()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    render(makeProps({ withImage: true }).props)
    openDialog()
    expect(document.body.querySelector('#lb-gridalign-cols')).not.toBeNull()
  })

  it('sem a prop showScenarioLink o Link de cenário não aparece (FEATURES.scenarioLink)', () => {
    render(makeProps().props)
    openDialog()
    expect(dialog()).not.toBeNull()
    expect(document.body.querySelector('#lb-scenario-link')).toBeNull()
    expect(dialog()?.textContent).not.toContain('Link de cenário')
    expect(dialog()?.textContent).not.toContain('Endereço do cenário')
  })

  it('Link de cenário tem nome acessível e frase explicando o campo', () => {
    act(() => root.render(<MapSettingsButton {...makeProps().props} showScenarioLink />))
    openDialog()
    const input = document.body.querySelector<HTMLInputElement>('#lb-scenario-link')
    const label = document.body.querySelector('label[for="lb-scenario-link"]')
    expect(input).not.toBeNull()
    expect(label?.textContent).toBe('Endereço do cenário')
    expect(document.body.querySelector('#lb-scenario-link-hint')?.textContent).toContain('não vai para os jogadores')
  })

  describe('Tamanho do mapa', () => {
    const field = (id: 'lb-mapsize-width' | 'lb-mapsize-height') => {
      const input = document.body.querySelector<HTMLInputElement>(`#${id}`)
      if (!input) throw new Error(`campo #${id} ausente`)
      return input
    }
    const type = (input: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      act(() => {
        setter?.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    const applyButton = () => {
      const button = document.body.querySelector<HTMLButtonElement>('#lb-mapsize-apply')
      if (!button) throw new Error('botão Aplicar tamanho ausente')
      return button
    }
    const submit = () => {
      const form = applyButton().form
      if (!form) throw new Error('Aplicar tamanho fora de um formulário')
      // Enter num campo de uma linha envia o formulário; o jsdom não simula a
      // submissão implícita, então o teste pede a mesma submissão direto.
      act(() => form.requestSubmit())
    }

    it('abre com o tamanho atual em casas, rótulos ligados aos campos e a explicação de onde entra o espaço novo', () => {
      render(makeProps().props)
      openDialog()
      expect(field('lb-mapsize-width').value).toBe('30')
      expect(field('lb-mapsize-height').value).toBe('10')
      expect(document.body.querySelector('label[for="lb-mapsize-width"]')?.textContent).toBe('Largura (casas)')
      expect(document.body.querySelector('label[for="lb-mapsize-height"]')?.textContent).toBe('Altura (casas)')
      expect(dialog()?.textContent).toContain('Tamanho do mapa')
      expect(document.body.querySelector('#lb-mapsize-hint')?.textContent).toContain('à direita e embaixo')
      // Nada mudou ainda: não há o que aplicar.
      expect(applyButton().disabled).toBe(true)
    })

    it('Mina +20 casas: largura 50 e Aplicar chama onApply(50, 10) uma vez', () => {
      const { props, onMapSizeApply } = makeProps()
      render(props)
      openDialog()
      type(field('lb-mapsize-width'), '50')
      expect(applyButton().disabled).toBe(false)
      expect(applyButton().textContent).toBe('Aplicar 50 × 10')

      applyButton().focus()
      act(() => applyButton().click())

      expect(onMapSizeApply).toHaveBeenCalledTimes(1)
      expect(onMapSizeApply).toHaveBeenCalledWith(50, 10)
      // O botão vai desabilitar com o tamanho novo: o foco passa ao campo e não cai fora da janela.
      expect(document.activeElement).toBe(field('lb-mapsize-width'))
    })

    it('Enter no campo aplica, sem precisar do botão', () => {
      const { props, onMapSizeApply } = makeProps()
      render(props)
      openDialog()
      type(field('lb-mapsize-height'), '14')
      submit()
      expect(onMapSizeApply).toHaveBeenCalledWith(30, 14)
      // A janela continua aberta: aplicar o tamanho não é fechar as configurações.
      expect(dialog()).not.toBeNull()
    })

    it('valor inválido não aplica, diz o que corrigir junto ao campo, mantém o que foi digitado e foca o campo', () => {
      const { props, onMapSizeApply } = makeProps()
      render(props)
      openDialog()
      const width = field('lb-mapsize-width')
      type(width, '0')
      submit()

      expect(onMapSizeApply).not.toHaveBeenCalled()
      expect(width.value).toBe('0')
      expect(width.getAttribute('aria-invalid')).toBe('true')
      const errorId = width.getAttribute('aria-describedby') ?? ''
      expect(errorId).toContain('lb-mapsize-width-error')
      expect(document.getElementById('lb-mapsize-width-error')?.textContent).toBe('Use um número inteiro de 1 a 500.')
      expect(document.activeElement).toBe(width)

      // O erro some assim que o valor fica válido.
      type(width, '42')
      expect(document.getElementById('lb-mapsize-width-error')).toBeNull()
      expect(width.getAttribute('aria-invalid')).toBe(null)
      submit()
      expect(onMapSizeApply).toHaveBeenCalledWith(42, 10)
    })

    it('campo vazio ou com fração não aplica; acima do teto de 500 casas aplica 500 e avisa', () => {
      const { props, onMapSizeApply } = makeProps()
      render(props)
      openDialog()
      type(field('lb-mapsize-height'), '')
      submit()
      expect(document.getElementById('lb-mapsize-height-error')?.textContent).toBe('Use um número inteiro de 1 a 500.')
      type(field('lb-mapsize-height'), '2.5')
      submit()
      expect(onMapSizeApply).not.toHaveBeenCalled()
      expect(field('lb-mapsize-height').value).toBe('2.5')
      // O teto da decisão 18 (E15), caça 12/11 P22: 2000 vira 500, com o aviso do app, e aplica.
      type(field('lb-mapsize-height'), '2000')
      expect(document.getElementById('lb-mapsize-teto')?.textContent).toBe('O mapa tem no máximo 500 casas de lado. Acima disso ele pesa demais para você e para os jogadores.')
      expect(applyButton().textContent).toBe('Aplicar 30 × 500')
      submit()
      expect(onMapSizeApply).toHaveBeenCalledWith(30, 500)
      expect(document.getElementById('lb-mapsize-height-error')).toBeNull()
      expect(field('lb-mapsize-height').value).toBe('500')
      expect(document.getElementById('lb-mapsize-teto')?.textContent).toBe('O mapa tem no máximo 500 casas de lado. Acima disso ele pesa demais para você e para os jogadores.')
      // A próxima tecla tira o aviso.
      type(field('lb-mapsize-height'), '40')
      expect(document.getElementById('lb-mapsize-teto')?.textContent).toBe('')
    })

    it('quando o mapa muda de tamanho por fora, os campos acompanham', () => {
      const { props } = makeProps()
      render(props)
      openDialog()
      render({ ...props, mapSize: { ...props.mapSize, width: 50, height: 12 } })
      expect(field('lb-mapsize-width').value).toBe('50')
      expect(field('lb-mapsize-height').value).toBe('12')
      expect(applyButton().disabled).toBe(true)
    })
  })
})
