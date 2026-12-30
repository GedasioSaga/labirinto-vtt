/**
 * NUVEM SOLTA (30/12/2026, bases no céu): a nuvem parada que passa por cima dos objetos, dos telhados e das pontes, com o vazio aparecendo nas
 * beiradas dela. Fica na faixa do ar, como a sombra de nuvem. A que anda, com velocidade e transparência na ficha, é o objeto do mesmo nome.
 *
 * Oito desenhos em cada peça: os montes giram com o carimbo e a luz não, e cada um tem o sorteio dele. Puro.
 */
import { sorte } from '../../regras/cidade/contas'
import { fbm, passoSuave } from '../../texturas/ruido'
import type { Rgb } from '../../texturas/meioTermo/moveis/motor'
import { QUADRO_CENTRADO } from './definicao'
import type { CarimboDePixels } from './pintura'

interface JeitoDaNuvem {
  readonly luz: Rgb
  readonly sombra: Rgb
  /** O quanto ela tapa no meio. */
  readonly alfa: number
  /** A largura dela dividida pela altura. */
  readonly comprida: number
}

const BRANCA: JeitoDaNuvem = { luz: [0xf2, 0xf2, 0xee], sombra: [0xa9, 0xb9, 0xcd], alfa: 0.94, comprida: 1.7 }
const DA_NOITE: JeitoDaNuvem = { luz: [0x8b, 0x9d, 0xc2], sombra: [0x36, 0x44, 0x64], alfa: 0.92, comprida: 1.7 }
/** Metade do quadro que a nuvem usa: o resto é a folga para a beira desmanchada não ser cortada. */
const MEIA = 0.42
const MONTES = 11
/** De quantas em quantas linhas o pintor devolve a vez. */
const LINHAS_POR_PASSO = 16

type Monte = readonly [x: number, y: number, raio: number]

/** Os montes do desenho `variante`, em partes do quadro, com o meio no zero: mais gordos no meio da nuvem. */
function montesDe(variante: number, grao: number, comprida: number): readonly Monte[] {
  const giro = (variante * Math.PI) / 4
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const baixa = MEIA / comprida
  return Array.from({ length: MONTES }, (_, i): Monte => {
    const acaso = (n: number): number => sorte(grao, variante, i, n)
    const u = (i / (MONTES - 1)) * 2 - 1
    const grosso = 1 - 0.6 * u * u
    const raio = baixa * (0.34 + 0.4 * grosso * (0.55 + 0.45 * acaso(1)))
    const [x, y] = [u * (MEIA - raio) * 0.94 + (acaso(2) - 0.5) * 0.05, (acaso(3) - 0.5) * baixa * 0.9 * grosso]
    return [x * c - y * s, x * s + y * c, raio * 1.35]
  })
}

function nuvem(id: string, nome: string, casas: number, grao: number, jeito: JeitoDaNuvem): CarimboDePixels {
  return {
    id,
    nome,
    casas,
    altura: 0,
    sombra: 'nenhuma',
    *pixels(variante, lado) {
      const pixels = new Uint8ClampedArray(lado * lado * 4)
      const montes = montesDe(variante, grao, jeito.comprida)
      const corpo = (x: number, y: number): number => {
        let soma = 0
        for (const [mx, my, r] of montes) {
          const d = ((x - mx) ** 2 + (y - my) ** 2) / (r * r)
          if (d < 1) soma += (1 - d) * (1 - d)
        }
        return soma
      }
      const semente = 6300 + grao * 40 + variante
      const passo = 0.022
      for (let j = 0; j < lado; j += 1) {
        for (let i = 0; i < lado; i += 1) {
          const [u, v] = [(i + 0.5) / lado, (j + 0.5) / lado]
          const [x, y] = [(u - 0.5) * QUADRO_CENTRADO.lado, (v - 0.5) * QUADRO_CENTRADO.lado]
          const d = corpo(x, y)
          if (d <= 0) continue
          const felpa = 0.4 * fbm(u, v, 5, 5, semente) + 0.2 * fbm(u, v, 21, 2, semente + 7)
          const naBeira = 1 - passoSuave(0.43, 0.485, Math.hypot(x, y))
          const alfa = jeito.alfa * passoSuave(0.1, 0.55, d + Math.min(1, d * 5) * felpa) * naBeira
          if (alfa <= 0) continue
          const ladoDaLuz = Math.max(-1, Math.min(1, corpo(x + passo, y + passo * 1.3) - corpo(x - passo, y - passo * 1.3)))
          const claro = Math.max(0, Math.min(1, 0.56 + 0.62 * ladoDaLuz + 0.32 * fbm(u, v, 8, 4, semente + 13)))
          const o = (j * lado + i) * 4
          for (let k = 0; k < 3; k += 1) pixels[o + k] = jeito.sombra[k] + (jeito.luz[k] - jeito.sombra[k]) * claro
          pixels[o + 3] = 255 * alfa
        }
        if (j % LINHAS_POR_PASSO === LINHAS_POR_PASSO - 1) yield
      }
      return pixels
    },
  }
}

export const branca = nuvem('nuvem-solta', 'Nuvem solta', 5, 1, BRANCA)
export const comprida = nuvem('nuvem-solta-comprida', 'Nuvem comprida', 8, 2, { ...BRANCA, comprida: 3 })
export const rala = nuvem('nuvem-solta-rala', 'Nuvem rala', 6, 3, { ...BRANCA, alfa: 0.5 })
export const daNoite = nuvem('nuvem-solta-da-noite', 'Nuvem da noite', 5, 4, DA_NOITE)
