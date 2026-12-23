/**
 * A FORMA DO MONTE do desabamento de pedra (`../pedraDesabada.ts`), vista de cima: onde passa a crista, até onde as
 * pedras descem e para que lado. São dois montes:
 * - o SOLTO é ralo nos quatro lados e serve em qualquer lugar do mapa;
 * - o DE CORREDOR vai de parede a parede: à esquerda e à direita ele acaba reto, na linha da pegada, e o vão fecha
 *   inteiro. Fora do corredor de largura exata ele lê como um retângulo colado, e por isso não é o de partida.
 *
 * Tudo em px, no referencial do objeto. Os dois ficam em tabela porque a sombra do monte pergunta a beira umas vinte
 * vezes por pixel.
 */
import { emGrade, lugaresDaBeira } from '../../../../carimbos/pintados/_chaoSujo'
import type { Caixa, Ponto } from '../formas'
import { ruido } from '../motor'

export interface Monte {
  /** As pedras que passam da linha da pegada, à esquerda e à direita, são cortadas nela. */
  readonly cortado: boolean
  /** O comprimento da beira solta: é ele que diz quanto pedrisco rolou. */
  readonly volta: number
  /** A altura no ponto: 1 na crista, 0 na beira, negativa fora do monte. */
  alto(x: number, y: number): number
  /** Quantos px o ponto passa da beira solta; negativo dentro. `parte` encolhe o monte para a crista (1 = inteiro). */
  fora(parte: number, x: number, y: number): number
  /** Quantos px o ponto passa da linha da parede. No monte solto não há parede. */
  daParede(x: number): number
  /** Para que lado o monte desce no ponto: um passo de comprimento 1. */
  desce(x: number, y: number): Ponto
  /** A caixa do monte encolhido a `parte`. */
  caixa(parte: number): Caixa
  /** Um lugar perto da beira solta: `onde` e `lado` (0 a 1) escolhem o ponto dela, `corre` anda por ela e `longe` sai do monte. */
  naBeira(onde: number, lado: number, corre: number, longe: number): Ponto
}

interface Pegada {
  readonly w: number
  readonly h: number
  readonly hw: number
  readonly hh: number
}

/** Quanto a tabela passa da pegada (px): a sombra é medida fora dela. */
const FOLGA = 24

// ---------- de parede a parede ----------

/** O valor da tabela num lugar com fração. Arredondado, a beira saía em degraus. */
function valorEm(tabela: Float64Array, lugar: number): number {
  const i = Math.floor(lugar)
  return tabela[i] + (tabela[i + 1] - tabela[i]) * (lugar - i)
}

/** O tampão: por coluna de 1 px, onde passa a crista e até onde ele desce para cima e para baixo. */
export function monteDeCorredor({ w, hw, hh }: Pegada): Monte {
  const colunas = Math.ceil(w) + 2 * FOLGA
  const xDe = (i: number): number => i - FOLGA - hw
  const tabela = (altura: (x: number) => number): Float64Array => Float64Array.from({ length: colunas }, (_, i) => hh * altura(xDe(i)))
  const cristas = tabela((x) => 0.09 * Math.sin(x * 0.034 + 1.1) + 0.14 * ruido(x * 0.03 + 9, 3.3))
  const cima = tabela((x) => -0.8 - 0.24 * ruido(x * 0.05 + 31, 5.7))
  const baixo = tabela((x) => 0.82 + 0.24 * ruido(x * 0.05 + 77, 8.1))
  const lugarDe = (x: number): number => Math.max(0, Math.min(colunas - 1.001, x + hw + FOLGA))
  return {
    cortado: true,
    volta: 2 * w,
    alto(x, y) {
      const lugar = lugarDe(x)
      const crista = valorEm(cristas, lugar)
      return 1 - (y < crista ? (crista - y) / (crista - valorEm(cima, lugar)) : (y - crista) / (valorEm(baixo, lugar) - crista))
    },
    fora(parte, x, y) {
      const lugar = lugarDe(x)
      const crista = valorEm(cristas, lugar)
      return Math.max(crista + (valorEm(cima, lugar) - crista) * parte - y, y - crista - (valorEm(baixo, lugar) - crista) * parte)
    },
    daParede: (x) => Math.abs(x) - hw,
    desce: (x, y) => [0, y < valorEm(cristas, lugarDe(x)) ? -1 : 1],
    caixa(parte) {
      let y0 = 0
      let y1 = 0
      cristas.forEach((crista, i) => {
        y0 = Math.min(y0, crista + (cima[i] - crista) * parte)
        y1 = Math.max(y1, crista + (baixo[i] - crista) * parte)
      })
      return [-hw, y0, hw, y1]
    },
    naBeira(onde, lado, corre, longe) {
      const x = (onde - 0.5) * w * 0.96 + corre
      const para = lado > 0.5 ? 1 : -1
      return [x, valorEm(para > 0 ? baixo : cima, lugarDe(x)) + para * longe]
    },
  }
}

// ---------- solto ----------

/** Quanto o contorno puxa para o quadrado (2 = redondo): em elipse certa, o monte lia como um prato. */
const QUADRADO = 2.5
/** Em frações do meio lado menor: até onde a beira vai, quanto as barrigas largas e as curtas dela saem, e o máximo. */
const BEIRA = 0.8
const BARRIGA_LARGA = 0.36
const BARRIGA_CURTA = 0.2
const BEIRA_MAIOR = 0.92
/** Quanto a crista sai do meio, na mesma medida. */
const CRISTA_TORTA = 0.3
/** O passo da tabela, e o da diferença que diz para onde o monte desce (px). */
const PASSO = 2
const DIFERENCA = 3
/** O vão entre dois ninhos de pedrisco na beira, em px, e o sorteio deles. */
const VAO_DOS_NINHOS = 26
const SEMENTE_DOS_NINHOS = 4546

/** O monte que caiu no aberto: a crista corre pelo lado comprido da pegada e a beira é torta na volta inteira. */
export function monteSolto({ w, h, hw, hh }: Pegada): Monte {
  const miolo = Math.min(hw, hh)
  const alcance = miolo * BEIRA
  // Na pegada enorme o passo cresce junto: a beira dela não pede mais ponto que a da pequena.
  const passo = PASSO * Math.max(1, miolo / 120)
  const tabela = emGrade([-hw - FOLGA, -hh - FOLGA, hw + FOLGA, hh + FOLGA], passo, (x, y) => {
    const tx = x + miolo * CRISTA_TORTA * ruido(x * 0.019 + 13, y * 0.019 + 4)
    const ty = y + miolo * CRISTA_TORTA * ruido(x * 0.019 + 57, y * 0.019 + 21)
    const u = Math.max(0, Math.abs(tx) - (hw - miolo)) / miolo
    const v = Math.max(0, Math.abs(ty) - (hh - miolo)) / miolo
    const beira = Math.min(BEIRA_MAIOR, BEIRA + BARRIGA_LARGA * ruido(x * 0.024 + 31, y * 0.024 + 5.7) + BARRIGA_CURTA * ruido(x * 0.061 + 77, y * 0.061 + 8.1))
    return 1 - (u ** QUADRADO + v ** QUADRADO) ** (1 / QUADRADO) / beira
  })
  const alto = (x: number, y: number): number => tabela.d(x, y)
  const fora = (parte: number, x: number, y: number): number => (1 - parte - tabela.d(x, y)) * alcance
  const desce = (x: number, y: number): Ponto => {
    const gx = alto(x - DIFERENCA, y) - alto(x + DIFERENCA, y)
    const gy = alto(x, y - DIFERENCA) - alto(x, y + DIFERENCA)
    const m = Math.hypot(gx, gy) || 1
    return [gx / m, gy / m]
  }
  const ninhos = lugaresDaBeira({ b: [-hw, -hh, hw, hh], d: (x, y) => fora(1, x, y) }, 0, VAO_DOS_NINHOS, SEMENTE_DOS_NINHOS)
  return {
    cortado: false,
    volta: 1.4 * (w + h),
    alto,
    fora,
    daParede: () => -Infinity,
    desce,
    caixa(parte) {
      let [x0, y0, x1, y1] = [0, 0, 0, 0]
      for (let y = -hh; y <= hh; y += passo) for (let x = -hw; x <= hw; x += passo) {
        if (fora(parte, x, y) > 0) continue
        x0 = Math.min(x0, x - passo)
        y0 = Math.min(y0, y - passo)
        x1 = Math.max(x1, x + passo)
        y1 = Math.max(y1, y + passo)
      }
      return [x0, y0, x1, y1]
    },
    naBeira(onde, _lado, corre, longe) {
      const ninho = ninhos[Math.min(ninhos.length - 1, Math.floor(onde * ninhos.length))]
      const x = ninho.x - Math.sin(ninho.fora) * corre
      const y = ninho.y + Math.cos(ninho.fora) * corre
      // A beira faz curva: quem andou reto por ela é posto de volta à distância pedida.
      const falta = longe - fora(1, x, y)
      const [dx, dy] = desce(x, y)
      return [x + dx * falta, y + dy * falta]
    },
  }
}
