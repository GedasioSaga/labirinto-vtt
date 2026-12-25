import { describe, expect, it } from 'vitest'
import { focoDeixaDesfazerGlobal, isEditableTarget, resolveShortcut, type ShortcutEvent } from './keymap'

// Achados 10 e 11 do passeio de 20/09/2026: atalho com o foco no painel.
// Réguas de ponta a ponta em `e2e/task-jornada-atalho-com-foco-no-painel.spec.ts`.

function evt(overrides: Partial<ShortcutEvent>): ShortcutEvent {
  return { key: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, targetTagName: '', ...overrides }
}

describe('isEditableTarget — só onde a tecla vira texto', () => {
  for (const tipo of ['text', 'search', 'number', 'email', 'url', 'tel', 'password', 'date', 'TEXT']) {
    it(`INPUT type=${tipo} é campo de texto`, () => {
      expect(isEditableTarget('INPUT', tipo)).toBe(true)
    })
  }

  for (const tipo of ['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file', 'image', 'Checkbox']) {
    it(`INPUT type=${tipo} NÃO é campo de texto`, () => {
      expect(isEditableTarget('INPUT', tipo)).toBe(false)
    })
  }

  it('INPUT sem tipo conhecido fica do lado seguro: é campo de texto', () => {
    expect(isEditableTarget('INPUT')).toBe(true)
    expect(isEditableTarget('INPUT', 'tipo-do-futuro')).toBe(true)
  })

  it('TEXTAREA, SELECT e contenteditable são edição; BUTTON, DIV e CANVAS não', () => {
    expect(isEditableTarget('TEXTAREA')).toBe(true)
    expect(isEditableTarget('SELECT')).toBe(true)
    expect(isEditableTarget('DIV', undefined, true)).toBe(true)
    expect(isEditableTarget('BUTTON')).toBe(false)
    expect(isEditableTarget('DIV')).toBe(false)
    expect(isEditableTarget('CANVAS')).toBe(false)
    expect(isEditableTarget('')).toBe(false)
  })
})

describe('resolveShortcut — foco num interruptor do painel', () => {
  it('W com o foco no checkbox "Mostrar grade" põe a Parede na mão', () => {
    expect(resolveShortcut(evt({ key: 'w', targetTagName: 'INPUT', targetInputType: 'checkbox' }))).toEqual({
      kind: 'selectTool',
      tool: 'wall',
    })
  })

  it('W com o foco num rádio ou num controle deslizante também vale', () => {
    expect(resolveShortcut(evt({ key: 'w', targetTagName: 'INPUT', targetInputType: 'radio' }))?.kind).toBe('selectTool')
    expect(resolveShortcut(evt({ key: 'w', targetTagName: 'INPUT', targetInputType: 'range' }))?.kind).toBe('selectTool')
  })

  it('W digitado no nome da sala (INPUT de texto) continua sendo letra', () => {
    expect(resolveShortcut(evt({ key: 'w', targetTagName: 'INPUT', targetInputType: 'text' }))).toBeNull()
  })

  it('W num contenteditable continua sendo letra', () => {
    expect(resolveShortcut(evt({ key: 'w', targetTagName: 'DIV', targetContentEditable: true }))).toBeNull()
  })
})

describe('resolveShortcut — seta com o foco num controle que usa as setas (13/12/2026)', () => {
  const SETAS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

  it.each(['range', 'radio', 'RANGE'])('INPUT %s: a seta é do controle (o "Raio de visão"), não empurra a seleção', (tipo) => {
    for (const key of SETAS) {
      expect(resolveShortcut(evt({ key, targetTagName: 'INPUT', targetInputType: tipo })), key).toBeNull()
      expect(resolveShortcut(evt({ key, shiftKey: true, targetTagName: 'INPUT', targetInputType: tipo })), `Shift+${key}`).toBeNull()
      expect(resolveShortcut(evt({ key, altKey: true, targetTagName: 'INPUT', targetInputType: tipo })), `Alt+${key}`).toBeNull()
    }
  })

  it('interruptor, botão e mapa não usam seta: ela continua empurrando', () => {
    const empurrao = { kind: 'nudge', dx: 1, dy: 0, fine: false }
    expect(resolveShortcut(evt({ key: 'ArrowRight', targetTagName: 'INPUT', targetInputType: 'checkbox' }))).toEqual(empurrao)
    expect(resolveShortcut(evt({ key: 'ArrowRight', targetTagName: 'BUTTON' }))).toEqual(empurrao)
    expect(resolveShortcut(evt({ key: 'ArrowRight', targetTagName: 'CANVAS' }))).toEqual(empurrao)
  })

  it('só a seta muda: Ctrl+Z, ? e Delete com o foco no controle deslizante seguem iguais', () => {
    const noDeslizante = { targetTagName: 'INPUT', targetInputType: 'range' }
    expect(resolveShortcut(evt({ key: 'z', ctrlKey: true, ...noDeslizante }))).toEqual({ kind: 'undo' })
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, ...noDeslizante }))).toEqual({ kind: 'showShortcuts' })
    expect(resolveShortcut(evt({ key: 'Delete', ...noDeslizante }))).toEqual({ kind: 'deleteSelected' })
  })
})

describe('resolveShortcut — a regra do ?', () => {
  // Sem pino selecionado o ? abre a tela de atalhos (keymap.telaDeAtalhos.test.ts);
  // aqui o pino está selecionado, e o ? é dele.
  it('? (Shift+/) com o pino selecionado pede a troca do tipo do pino', () => {
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, canTogglePinType: true }))).toEqual({ kind: 'togglePinType' })
  })

  it('? com o foco num botão do painel (o título, um rádio) também vale', () => {
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, targetTagName: 'BUTTON', canTogglePinType: true }))).toEqual({
      kind: 'togglePinType',
    })
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, targetTagName: 'H2', canTogglePinType: true }))).toEqual({
      kind: 'togglePinType',
    })
  })

  it('? dentro de campo de texto (a descrição do pino) é texto', () => {
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, targetTagName: 'TEXTAREA' }))).toBeNull()
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, targetTagName: 'INPUT', targetInputType: 'text' }))).toBeNull()
  })

  it('Ctrl+? e Alt+? não são o atalho', () => {
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, ctrlKey: true }))).toBeNull()
    expect(resolveShortcut(evt({ key: '?', shiftKey: true, altKey: true }))).toBeNull()
  })

  it('a barra sem Shift (/) não troca nada, e Shift+letra segue reservado', () => {
    expect(resolveShortcut(evt({ key: '/' }))).toBeNull()
    expect(resolveShortcut(evt({ key: 'W', shiftKey: true }))).toBeNull()
  })
})

describe('focoDeixaDesfazerGlobal — Ctrl+Z com o foco num controle sem texto (revisão da fatia 6)', () => {
  it.each(['range', 'checkbox', 'radio', 'color', 'RANGE'])('INPUT %s: o Ctrl+Z desfaz o mapa', (tipo) => {
    expect(focoDeixaDesfazerGlobal('INPUT', tipo)).toBe(true)
  })

  it.each(['text', 'number', 'search', 'email', 'password', 'url', 'tel'])('INPUT %s: o Ctrl+Z é do campo', (tipo) => {
    expect(focoDeixaDesfazerGlobal('INPUT', tipo)).toBe(false)
  })

  it('INPUT sem tipo (texto), TEXTAREA, SELECT e contenteditable: o Ctrl+Z é do campo', () => {
    expect(focoDeixaDesfazerGlobal('INPUT')).toBe(false)
    expect(focoDeixaDesfazerGlobal('TEXTAREA')).toBe(false)
    expect(focoDeixaDesfazerGlobal('SELECT')).toBe(false)
    expect(focoDeixaDesfazerGlobal('DIV', undefined, true)).toBe(false)
  })

  it('fora de campo (botão, canvas, corpo): o Ctrl+Z desfaz o mapa', () => {
    expect(focoDeixaDesfazerGlobal('BUTTON')).toBe(true)
    expect(focoDeixaDesfazerGlobal('CANVAS')).toBe(true)
    expect(focoDeixaDesfazerGlobal('BODY')).toBe(true)
  })
})
