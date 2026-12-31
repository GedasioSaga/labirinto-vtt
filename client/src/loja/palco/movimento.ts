/** O QUE VOA: a mercadoria da prateleira para a bandeja, e a moeda da bolsa para o balcão. Tudo em `transform`, curto, e some no modo calmo. */
import type { Fotos } from './fotos'
import { animar } from './pecas'

export const SAI = 'cubic-bezier(0.23, 1, 0.32, 1)'
const PASSA = 'cubic-bezier(0.77, 0, 0.175, 1)'

/** Um retângulo na régua do palco. */
export interface Lugar {
  x: number
  y: number
  w: number
  h: number
}
export interface Movimento {
  /** O lugar de um elemento, na régua do palco. */
  lugarDe(no: Element): Lugar
  /** Leva uma cópia da foto de um lugar a outro e chama `fim`. No modo calmo, chega direto. */
  voar(foto: HTMLCanvasElement, de: Lugar, para: Lugar, fim: () => void, como?: { ms?: number; arco?: number }): void
  /** Um punhado de moedas, uma atrás da outra. */
  jogarMoedas(quantas: number, de: Lugar, para: Lugar, aoCair: () => void): void
  /** Um tranco pequeno de quem recebeu. */
  receber(no: Element): void
  /** A recusa: a coisa balança de um lado para o outro. */
  recusar(no: Element): void
}

/** `camada`: o vidro por cima do palco. `escala()`: quantos pixels da tela valem um do palco. */
export function criarMovimento(camada: HTMLElement, fotos: Pick<Fotos, 'tamanhoDe'>, calmo: () => boolean, escala: () => number): Movimento {
  return {
    lugarDe(no) {
      const a = no.getBoundingClientRect()
      const b = camada.getBoundingClientRect()
      const k = escala()
      return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k }
    },
    voar(foto, de, para, fim, { ms = 330, arco = 46 } = {}) {
      if (calmo()) return fim()
      const { w, h } = fotos.tamanhoDe(foto)
      const no = document.createElement('div')
      no.className = 'voo__coisa'
      no.append(foto)
      camada.append(no)
      const [x0, y0, x1, y1] = [de.x + de.w / 2, de.y + de.h / 2, para.x + para.w / 2, para.y + para.h / 2]
      const [e0, e1] = [de.h / h, para.h / h]
      const passo = (x: number, y: number, e: number): string => `translate(${x - w / 2}px, ${y - h / 2}px) scale(${e})`
      const meio = passo((x0 + x1) / 2, Math.min(y0, y1) + Math.abs(y1 - y0) * 0.25 - arco, (e0 + e1) / 2)
      const anima = animar(no, [{ transform: passo(x0, y0, e0), easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' }, { transform: meio, offset: 0.46, easing: 'cubic-bezier(0.45, 0, 0.7, 0.6)' }, { transform: passo(x1, y1, e1) }], { duration: ms, fill: 'both' })
      const chegou = (): void => {
        no.remove()
        fim()
      }
      if (anima === null) return chegou()
      anima.onfinish = chegou
      anima.oncancel = chegou
    },
    jogarMoedas(quantas, de, para, aoCair) {
      if (calmo()) return aoCair()
      const n = Math.min(9, Math.max(3, Math.round(Math.sqrt(quantas))))
      for (let i = 0; i < n; i++) {
        const no = document.createElement('i')
        no.className = 'moeda voo__moeda'
        camada.append(no)
        const [x0, y0] = [de.x + de.w / 2 + (i % 3) * 14 - 14, de.y + de.h / 2 + (i % 2) * 10]
        const [x1, y1] = [para.x + para.w / 2 + ((i * 7) % 5) * 9 - 18, para.y + para.h / 2]
        const em = (x: number, y: number): string => `translate(${x}px, ${y}px)`
        const anima = animar(no, [{ transform: em(x0, y0), opacity: 0 }, { transform: em(x0, y0), opacity: 1, offset: 0.08, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: em((x0 + x1) / 2, Math.min(y0, y1) - 90 - (i % 3) * 22), opacity: 1, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' }, { transform: em(x1, y1), opacity: 1 }], { duration: 430, delay: i * 45, fill: 'both' })
        const caiu = (): void => {
          no.remove()
          if (i === 0) aoCair()
        }
        if (anima === null) caiu()
        else anima.onfinish = caiu
      }
    },
    receber(no) {
      if (!calmo()) animar(no, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 190, easing: SAI })
    },
    recusar(no) {
      if (!calmo()) animar(no, [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260, easing: PASSA })
    },
  }
}
