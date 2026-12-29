/**
 * O CLIQUE NO MEIO DOS CORTES (28/12/2026): a faixa "Vez de" passa, o corte do golpe já espera na fila e a caixa REAÇÃO está
 * à vista. O apertar pula a faixa; se o corte seguinte esconder a caixa antes de o dedo soltar, o soltar cai no mapa, o
 * navegador não gera o clique e o "Não reagir" se perde: o golpe seguia esperando. Quem esconde é o `onPalco`.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EfeitoDaBatalha } from '../../lib/batalha/combate'
import { EfeitosDaBatalha, type PalcoDosEfeitos } from './EfeitosDaBatalha'

/** Mais que os 300 ms em que o palco esconde a caixa, e menos que a faixa inteira. */
const A_CAIXA_VOLTOU_MS = 500
/** Quanto uma pessoa segura o botão do mouse num clique. */
const DEDO_MS = 90
/** O clique já chegou ao botão, e o corte ainda está nos 300 ms dele. */
const LOGO_DEPOIS_MS = 100

const GOLPE: EfeitoDaBatalha = { seq: 1, tipo: 'golpe', golpeId: 'golpe_1', atacanteTokenId: 'tok_pirata', nome: 'Mão nua', alvos: ['tok_heroina'], surpresa: false, overload: false }

let container: HTMLDivElement
let root: Root
let palco: PalcoDosEfeitos

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  // O jsdom não tem WAAPI: a animação acaba na hora, e os tempos do palco ficam por conta dos timers.
  Reflect.set(Element.prototype, 'animate', () => ({ finished: Promise.resolve(), finish: () => undefined, cancel: () => undefined }))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  palco = null
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.useRealTimers()
})

function mostrar(vez: string, efeitos: readonly EfeitoDaBatalha[]): void {
  act(() =>
    root.render(<EfeitosDaBatalha efeitos={efeitos} consulta={() => null} nomeDe={(tokenId) => tokenId} imagemDe={() => null} vez={{ chave: vez, nome: vez, minha: false }} onPalco={(agora) => (palco = agora)} />),
  )
}

/** Mais que a fila inteira: nenhuma animação sobra para depois do teste. */
const ESVAZIA_A_FILA_MS = 10_000
const passar = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const dedo = (tipo: 'pointerdown' | 'pointerup' | 'pointercancel'): void => act(() => void container.dispatchEvent(new Event(tipo, { bubbles: true })))

describe('o clique que pula a faixa da vez', () => {
  it.each(['pointerup', 'pointercancel'] as const)('com o corte do golpe na fila, a caixa só some depois de o dedo soltar (%s)', async (solta) => {
    // A batalha já corria (o que existe ao montar não toca); a vez passa para o Pirata e ele bate em seguida.
    mostrar('Heroína', [{ ...GOLPE, seq: 0 }])
    mostrar('Pirata', [{ ...GOLPE, seq: 0 }])
    mostrar('Pirata', [{ ...GOLPE, seq: 0 }, GOLPE])
    await passar(A_CAIXA_VOLTOU_MS)
    expect(palco, 'a faixa ainda passa, e a caixa já está à vista').toBeNull()

    dedo('pointerdown')
    await passar(DEDO_MS)
    expect(container.querySelector('.bt-ef-corte'), 'o apertar pulou a faixa, e o corte do golpe já toca').not.toBeNull()
    expect(palco, 'o corte escondeu a caixa com o dedo ainda no botão').toBeNull()

    dedo(solta)
    await passar(LOGO_DEPOIS_MS)
    expect(palco, 'o clique já chegou: agora o corte esconde a caixa, como sempre').toBe('golpe')
    await passar(ESVAZIA_A_FILA_MS)
    expect(palco).toBeNull()
  })
})
