import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VerComoE } from './VerComoE'

/*
 * O Fogo e a Bolha rodam num iframe: tecla apertada lá dentro nunca chega à página, e o Esc da janela não fechava. O
 * jsdom não roda o jogo, mas diz quem tem o foco, que é o que decide.
 */

let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // A conferência da rota do jogo (HEAD): aqui não há mestre para servir.
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })))
  const caixa = document.createElement('div')
  document.body.append(caixa)
  raiz = createRoot(caixa)
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

const assentar = () => act(async () => void (await new Promise((pronto) => setTimeout(pronto, 5))))

/** O CSS como está no disco (ver `components/CollapsibleSection.test.tsx`: `?raw` e `new URL` não leem o arquivo). */
async function css(caminho: string): Promise<string> {
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), caminho), 'utf8')
}

describe('"Ver como é" do caça-níquel', () => {
  it('a alavanca e as fichas de aposta, que as frases mandam usar, aparecem no exemplo', async () => {
    // A semente zero cai na máquina antiga, a da alavanca.
    vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    const estilo = document.createElement('style')
    estilo.textContent = (await css('verComoE.css')) + (await css('../cassino/tela/cassino.css'))
    document.body.append(estilo)
    await act(async () => raiz.render(<VerComoE jogo="cassino" aoFechar={() => undefined} />))
    await vi.waitFor(async () => {
      await assentar()
      expect(document.querySelector('.vce-palco .cas-alavanca')).not.toBeNull()
    }, 20_000)
    const exibicao = [...document.querySelectorAll('.vce-palco :is(.cas-alavanca, .cas-aposta button)')].map((no) => getComputedStyle(no).display)
    expect(exibicao.length).toBeGreaterThan(1)
    expect(exibicao).not.toContain('none')
    vi.restoreAllMocks()
  }, 60_000)
})

describe('"Ver como é" dos jogos do Godot', () => {
  it('o jogo não leva o teclado, nem quando pega o foco sozinho no meio: Esc fecha', async () => {
    for (const jogo of ['bolha', 'fogo'] as const) {
      const aoFechar = vi.fn()
      await act(async () => raiz.render(<VerComoE key={jogo} jogo={jogo} aoFechar={aoFechar} />))
      await vi.waitFor(async () => {
        await assentar()
        expect(document.querySelector('.vce-palco iframe'), jogo).not.toBeNull()
      }, 20_000)
      const fechar = document.querySelector('.vce-botao--principal')
      expect(document.activeElement, `${jogo}: ao abrir`).toBe(fechar)

      // O Godot liga e chama `canvas.focus()` por conta própria: o quadro fica com o foco e a página recebe `blur`.
      document.querySelector<HTMLIFrameElement>('.vce-palco iframe')?.focus()
      expect(document.activeElement?.tagName, `${jogo}: o quadro pegou o foco`).toBe('IFRAME')
      window.dispatchEvent(new Event('blur'))
      await assentar()
      expect(document.activeElement, `${jogo}: no meio`).toBe(fechar)
      fechar?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      expect(aoFechar, `${jogo}: Esc no meio`).toHaveBeenCalledTimes(1)
    }
  }, 60_000)
})
