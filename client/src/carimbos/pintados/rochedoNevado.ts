/**
 * ROCHEDO COM NEVE (22/12/2026): a pedra grande no inverno, a irmã nevada da `pedraGrande.ts`. Monta serra, costa gelada
 * e boca de caverna no gelo. Como lê a 25% de zoom: uma almofada branca com a cinta azul-ardósia embaixo e à direita.
 *
 * Cinco versões: quase toda coberta, metade do tampo, manchas do degelo, comprida e afundada na neve. A pedra é a de
 * sempre (`_pedrasSoltas.ts`), mais escura e mais fria, com quinas, quebras e dobras escritas à mão em cada desenho; a
 * neve é a de `_pedrasComNeve.ts`, e cobre primeiro o lado da luz.
 *
 * O que não deu certo: a neve do pé na volta inteira (lia como beira de adesivo), a beira em recorte miúdo (cobertura de
 * bolo) ou em fiapos (tinta espirrada), e o fosso escuro em volta da pedra afundada (rosca).
 */
import type { Rgb } from '../../texturas/ruido'
import { dentroDe, uniao, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { ARDOSIA_FRIA, fazerNeve, pincelada, porNeve, porRisco, TONS_DA_NEVE, type Campo, type Neve } from './_pedrasComNeve'
import { fazerPedra, girarPonto, texturaDaPedraSolta, tracoQueAfina, type Canto, type Dobra, type PedraPronta, type Quebra } from './_pedrasSoltas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3.4
const GRAU = Math.PI / 180

/** Uma dobra da saia: de que canto ela sai, quantos px entra na pedra e quanto vira no caminho (graus). */
type Vinco = readonly [canto: number, entra: number, vira: number]

interface Desenho {
  readonly cantos: readonly Canto[]
  readonly quebras: readonly Quebra[]
  readonly vincos: readonly Vinco[]
}

const PEDRAS: readonly Desenho[] = [
  // Almofada.
  { cantos: [[86, -4, 0.9], [80, 34, 1.3], [40, 66, 0.8], [-22, 70, 1.2], [-66, 48, 0.8], [-88, 8, 1.3], [-70, -40, 0.7], [-30, -66, 1.1], [34, -64, 0.8], [72, -40, 1.2]], quebras: [[48, 20, 0.16]], vincos: [[1, 44, 50], [3, 40, -60], [5, 36, 40]] },
  // Feijão raso.
  { cantos: [[88, 10, 0.9], [70, 46, 1.2], [26, 60, 0.8], [-24, 54, 1.1], [-64, 58, 0.8], [-88, 20, 1.3], [-76, -28, 0.8], [-36, -54, 1.1], [6, -44, 1], [44, -56, 0.8], [78, -30, 1.2]], quebras: [[20, 26, 0.18]], vincos: [[2, 44, -50], [8, 40, 60], [5, 34, 50]] },
  // De três quinas.
  { cantos: [[86, 22, 0.9], [52, 58, 1.3], [-4, 76, 0.8], [-48, 72, 1.2], [-70, 28, 0.8], [-80, -20, 1.2], [-46, -60, 0.8], [4, -58, 1.1], [48, -36, 0.8], [80, -8, 1.2]], quebras: [[70, 16, 0.16]], vincos: [[1, 46, 55], [4, 40, -50], [7, 34, 40]] },
  // Gota.
  { cantos: [[89, 2, 0.9], [58, 34, 1.3], [10, 56, 0.8], [-36, 74, 1.2], [-76, 44, 0.8], [-84, -6, 1.3], [-56, -50, 0.8], [-8, -60, 1.1], [42, -46, 0.8], [76, -24, 1.2]], quebras: [[10, 18, 0.16]], vincos: [[2, 44, 60], [4, 38, -40], [8, 36, -50]] },
  // Quadrado torto.
  { cantos: [[80, -30, 0.9], [86, 20, 1.3], [54, 62, 0.8], [-6, 64, 1.2], [-58, 68, 0.8], [-80, 26, 1.2], [-76, -30, 0.8], [-40, -66, 1.2], [20, -72, 0.8], [58, -58, 1.1]], quebras: [[130, 22, 0.16]], vincos: [[1, 44, 50], [3, 46, 60], [6, 34, -40]] },
  // De dois ombros.
  { cantos: [[88, -2, 0.9], [76, 42, 1.2], [36, 64, 0.8], [-2, 54, 1], [-40, 66, 1], [-78, 40, 1.3], [-88, -10, 0.8], [-58, -48, 1.2], [-12, -58, 0.8], [30, -68, 1.1], [70, -42, 0.8]], quebras: [[60, 24, 0.16]], vincos: [[3, 46, 50], [1, 34, -50], [8, 34, 50]] },
  // Lasca larga.
  { cantos: [[90, 14, 0.9], [56, 52, 1.3], [2, 60, 0.8], [-54, 52, 1.2], [-86, 16, 0.8], [-72, -32, 1.2], [-28, -58, 0.8], [24, -66, 1.2], [64, -34, 0.8]], quebras: [[30, 20, 0.18]], vincos: [[2, 46, 60], [4, 36, -50], [7, 40, 50]] },
  // Bota.
  { cantos: [[82, -26, 0.9], [84, 18, 1.3], [46, 46, 0.8], [10, 58, 1.1], [-26, 76, 0.8], [-66, 54, 1.2], [-76, 6, 0.8], [-68, -40, 1.1], [-26, -66, 0.8], [24, -60, 1.2], [60, -54, 0.8]], quebras: [[45, 14, 0.16]], vincos: [[2, 46, -60], [5, 38, 50], [9, 34, 40]] },
]

const COMPRIDAS: readonly Desenho[] = [
  { cantos: [[89, -6, 0.9], [76, 26, 1.3], [30, 42, 0.8], [-26, 38, 1.2], [-70, 42, 0.8], [-88, 8, 1.2], [-72, -28, 0.8], [-24, -40, 1.2], [30, -44, 0.8], [70, -32, 1.1]], quebras: [[40, 10, 0.14]], vincos: [[2, 36, 60], [7, 30, -50]] },
  // Dobrada.
  { cantos: [[86, 24, 0.9], [52, 46, 1.3], [4, 36, 0.8], [-44, 42, 1.2], [-82, 28, 0.8], [-84, -12, 1.2], [-48, -38, 0.8], [2, -34, 1.1], [44, -28, 0.8], [78, -8, 1.2]], quebras: [[100, 6, 0.14]], vincos: [[2, 34, -60], [6, 32, 50]] },
  // Cunha.
  { cantos: [[89, 12, 0.9], [44, 34, 1.3], [-8, 44, 0.8], [-56, 52, 1.2], [-84, 18, 0.8], [-74, -30, 1.2], [-30, -46, 0.8], [18, -36, 1.2], [62, -18, 0.8]], quebras: [[20, 10, 0.16]], vincos: [[1, 32, 50], [3, 38, -60]] },
  // Losango.
  { cantos: [[90, -10, 0.9], [52, 28, 1.3], [10, 46, 0.8], [-34, 36, 1.2], [-78, 30, 0.8], [-88, -6, 1.2], [-50, -34, 0.8], [-6, -48, 1.2], [40, -42, 0.8]], quebras: [[60, 8, 0.14]], vincos: [[2, 38, 60], [6, 30, 40]] },
  // Caixão.
  { cantos: [[82, -30, 0.9], [88, 6, 1.2], [62, 38, 0.8], [8, 40, 1.3], [-44, 36, 0.8], [-84, 22, 1.2], [-82, -20, 0.8], [-40, -42, 1.2], [14, -36, 0.8], [50, -44, 1.1]], quebras: [[30, 16, 0.14]], vincos: [[3, 36, -60], [8, 32, 50]] },
  // Banana rasa.
  { cantos: [[87, -18, 0.9], [80, 20, 1.3], [38, 44, 0.8], [-12, 50, 1.2], [-60, 36, 0.8], [-88, 2, 1.2], [-70, -28, 0.8], [-24, -26, 1], [22, -30, 1], [60, -42, 0.8]], quebras: [[80, 12, 0.14]], vincos: [[2, 36, 50], [4, 32, -50]] },
  // Quebrada.
  { cantos: [[88, 4, 0.9], [66, 36, 1.3], [20, 34, 0.8], [-22, 46, 1.2], [-68, 40, 0.8], [-88, -2, 1.2], [-58, -36, 0.8], [-16, -32, 1.1], [26, -46, 0.8], [68, -34, 1.2]], quebras: [[50, 12, 0.16]], vincos: [[2, 38, 60], [7, 32, 50]] },
  // Navio.
  { cantos: [[90, 2, 0.9], [48, 36, 1.3], [-6, 40, 0.8], [-58, 44, 1.2], [-78, 10, 0.8], [-80, -28, 1.1], [-36, -46, 0.8], [20, -40, 1.2], [66, -26, 0.8]], quebras: [[35, 8, 0.14]], vincos: [[2, 34, -60], [6, 34, 50]] },
]

/** Quantos px o corte da metade coberta anda em cada desenho, para a neve ficar com perto de metade do tampo em todos. */
const CORTE_DA_METADE = [7, 7, 7, 21, 11, 7, 11, 3] as const

type Cobertura = 'quase' | 'metade' | 'manchas' | 'comprido' | 'afundado'

/** Para que lado a pincelada corre, em graus na tela: subindo para a direita, atravessada na luz, que é onde a onda aparece. */
const RUMO_DA_PINCELADA = -50

type Sorte = (i: number, k: number) => number

/** Até onde a neve do rochedo afundado vai, em px do meio: dentro do quadro com folga. */
const RAIO_DO_MONTE = 91

/**
 * Até onde cada neve pode chegar, em px: a capa para fora da quina, e a do pé para fora e para dentro da beira. Além disso
 * o ponto nem sorteia a pincelada, que é o que mais pesa.
 */
const ATE_A_CAPA = 28
const ATE_O_PE = { fora: 10, dentro: 7 } as const
const ATE_O_MONTE = { fora: 44, dentro: 36 } as const
const SEM_NEVE = -9

/** O sorteio dos vales de cada desenho, escolhido a olho entre cinco: os outros faziam osso, peixe, pata e rosto. */
const DEGELOS = [211, 211, 211, 307, 71, 307, 131, 401] as const

/**
 * O degelo do rochedo com manchas: a capa inteira cortada por vales tortos, com pedaços grandes de um lado deles e
 * pequenos do outro. Manchas postas uma a uma liam como almofadas largadas, como riscos de garra ou como um rosto; os
 * pedaços de uma capa só se encaixam uns nos outros.
 */
function campoDoDegelo(rumo: number, salto: number, desenho: number): Campo {
  const vale = pincelada(rumo, 58, 42, salto + DEGELOS[desenho % DEGELOS.length])
  return (x, y) => {
    const n = vale(x, y)
    return Math.max(n - 0.07, -n - 0.17) * 62
  }
}

function neveDoRochedo(c: ContextoDoCarimbo, pronta: PedraPronta, cobertura: Cobertura, sorte: Sorte): Neve {
  const salto = c.semente * 7.3 + 3
  const rumo = (RUMO_DA_PINCELADA + (sorte(1, 1) - 0.5) * 50) * GRAU
  const lobos = pincelada(rumo, 62, 27, salto)
  const rasgo = pincelada(rumo, 34, 13, salto + 19)
  const recorte = pincelada(rumo, 60, 20, salto + 31)
  const onda = pincelada(rumo, 80, 30, salto + 57)
  const degelo = campoDoDegelo(rumo, salto, c.semente)
  // A metade coberta é sempre a de um lado perto da luz.
  const lado = Math.atan2(LUZ_Y, LUZ_X) + (sorte(2, 1) - 0.5) * 110 * GRAU
  const lx = Math.cos(lado)
  const ly = Math.sin(lado)
  const corte = CORTE_DA_METADE[c.semente % CORTE_DA_METADE.length]
  const fundo = cobertura === 'afundado'
  const ate = fundo ? ATE_O_MONTE : ATE_O_PE
  // A neve do rochedo afundado acompanha a pedra, estreita contra o vento e larga do outro lado.
  const saida = (55 + (sorte(4, 1) - 0.5) * 150) * GRAU
  const [x0, y0, x1, y1] = pronta.forma.b
  return fazerNeve({
    pedra: pronta,
    folga: fundo ? RAIO_DO_MONTE + 3 - Math.min(-x0, -y0, x1, y1) : 10,
    rolo: 7,
    roloDoPe: 3,
    estufa: [30, 4.5],
    daPedra: 12,
    // No degelo a sobra pequena some inteira: um pingo sozinho no tampo lia como olho.
    ilha: cobertura === 'manchas' ? 170 : 60,
    furo: 50,
    onda: (x, y) => onda(x, y) * 7,
    recorte: (x, y, dentro) => dentro - 17 + recorte(x, y) * 26,
    sombra: 16,
    redonda: 3,
    capa: (x, y, quina) => {
      if (quina < -ATE_A_CAPA) return SEM_NEVE
      const naLuz = (x * LUZ_X + y * LUZ_Y) / 90
      const onde = ruido(x * 0.028 + salto * 3, y * 0.028)
      const beira = lobos(x, y) * 22 + rasgo(x, y) * 12 * Math.max(0, Math.min(1, onde * 5 + 0.4))
      const capa = quina + 1 + Math.max(0, naLuz) * 9 + beira
      // Na metade coberta a neve vai até a quina; quem rasga é o corte que a separa da metade nua.
      if (cobertura === 'metade') return Math.min(quina + 3 + Math.max(0, naLuz) * 9 + beira * 0.55, x * lx + y * ly + corte + onde * 30 + beira * 1.1)
      if (cobertura === 'manchas') return Math.min(capa + 2, degelo(x, y) + rasgo(x, y) * 7)
      return capa
    },
    pe: (x, y, fora) => {
      if (fora > ate.fora || fora < -ate.dentro) return SEM_NEVE
      if (fundo) {
        const doLado = Math.max(0, (x * Math.cos(saida) + y * Math.sin(saida)) / Math.hypot(x, y))
        const larga = 5 + 19 * doLado + ruido(x * 0.02 + salto, y * 0.02) * 24 + lobos(x + 40, y) * 10 + rasgo(x, y) * 6
        // Do lado da luz ela sobe e se junta à capa; do outro só encosta no pé. Com o fosso escuro na volta inteira, lia como rosca.
        const naLuz = (x * LUZ_X + y * LUZ_Y) / 70
        return Math.min(larga - fora, RAIO_DO_MONTE - Math.hypot(x, y), fora + Math.max(2.5, 10 + naLuz * 18 + ruido(x * 0.035, y * 0.035 + salto) * 16))
      }
      const doPe = (ruido(x * 0.021 + salto, y * 0.021 + salto) + ruido(x * 0.07, y * 0.07 + salto) * 0.35 + 0.03) * 26
      return Math.min(Math.min(8, doPe) - fora + rasgo(x, y) * 3, fora + Math.min(7, doPe * 0.8))
    },
  })
}

/** As dobras da pedra: a linha de cada uma, de fora para dentro, em px sem giro. */
function dobrasDa({ cantos, vincos }: Desenho): Dobra[] {
  return vincos.map(([i, entra, vira]) => {
    const [x, y] = cantos[i]
    const linha: Ponto[] = [[x * 1.03, y * 1.03]]
    const passos = 6
    let rumo = Math.atan2(-y, -x) - (vira * GRAU) / 2
    for (let k = 0; k < passos; k += 1) {
      const [px, py] = linha[k]
      linha.push([px + (Math.cos(rumo) * entra) / passos, py + (Math.sin(rumo) * entra) / passos])
      rumo += (vira * GRAU) / (passos - 1)
    }
    return { linha, larga: 7, forca: 0.4 }
  })
}

/** O traço escuro de cada dobra: grosso na junta com o chão, fino para dentro. */
function porDobras(c: ContextoDoCarimbo, cena: Cena, dobras: readonly Dobra[], pedra: Forma): void {
  const dentro: Forma = { b: pedra.b, d: (x, y) => pedra.d(x, y) + 0.4 }
  dobras.forEach(({ linha }, i) => {
    const noLugar = linha.map(([x, y]) => girarPonto(c.giro, x, y))
    cena.partes.push(c.peca(dentroDe(tracoQueAfina(noLugar, 2.1, 0.25), dentro), { classe: 'liso', rgb: ARDOSIA_FRIA[0] }, { bisel: 0, contorno: 0, alfa: 0.85, suave: 0.6, tom: 0.84, semente: 30 + i }))
  })
}

/**
 * As vírgulas: onde o vento cavou a neve. Longe da beira e longe umas das outras, todas para o mesmo lado: cada uma para
 * um lado, duas em cima e uma embaixo viravam um rosto.
 */
function porVirgulas(c: ContextoDoCarimbo, cena: Cena, neve: Neve, quantas: number, sorte: Sorte): void {
  const postas: Ponto[] = []
  const doVento = RUMO_DA_PINCELADA + (sorte(5, 1) > 0.5 ? 180 : 0) + (sorte(5, 2) - 0.5) * 50
  const curva = sorte(5, 3) > 0.5 ? 0.8 : -0.8
  for (let i = 0; i < 80 && postas.length < quantas; i += 1) {
    const x = (sorte(i, 11) - 0.5) * 150
    const y = (sorte(i, 12) - 0.5) * 120
    const rumo = (doVento + (sorte(i, 14) - 0.5) * 24) * GRAU
    const L = 13 + 8 * sorte(i, 15)
    const linha = [0, 0.25, 0.5, 0.75, 1].map((t): Ponto => {
      const a = rumo + curva * (t - 0.3)
      return [x + Math.cos(a) * L * t, y + Math.sin(a) * L * t]
    })
    if (linha.some(([a, b]) => neve.forma.d(a, b) > -11) || postas.some(([a, b]) => Math.hypot(a - x, b - y) < 42)) continue
    postas.push([x, y])
    porRisco(c, cena, neve.forma, linha, 1.35, 60 + postas.length * 3)
  }
}

const VIRGULAS: Readonly<Record<Cobertura, readonly number[]>> = {
  quase: [3, 2, 2, 3, 1, 2, 3, 2],
  metade: [1, 2, 1, 1, 2, 1, 1, 2],
  manchas: [0, 1, 0, 1, 0, 0, 1, 0],
  comprido: [2, 1, 2, 1, 3, 2, 1, 2],
  // Uma só: duas em cima do fosso escuro viravam um rosto.
  afundado: [1, 1, 1, 1, 1, 1, 1, 1],
}
/** Cada versão começa em outra pedra: o mesmo giro de duas versões não dá a mesma silhueta. */
const COMECA_EM: Readonly<Record<Cobertura, number>> = { quase: 0, metade: 3, manchas: 6, comprido: 0, afundado: 5 }

function rochedo(id: string, nome: string, cobertura: Cobertura): CarimboPintado {
  const desenhos = cobertura === 'comprido' ? COMPRIDAS : PEDRAS
  const menor = cobertura === 'afundado' ? 0.8 : 0.96
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x3e, 0x45, 0x4d]
    const sorte = sorteioDaPeca(c.semente, 9400)
    const desenho = desenhos[(c.semente + COMECA_EM[cobertura]) % desenhos.length]
    const cantos = desenho.cantos.map(([x, y, s]): Canto => [x * menor, y * menor, s])
    const dobras = dobrasDa({ ...desenho, cantos })
    const pronta = fazerPedra({ x: 0, y: 0, cantos, giro: c.giro, alto: 36 * menor, saia: 23 * menor, redondo: 0.28, macio: 0.5, pende: [0.03, 0.025], treme: 1.7, quebras: desenho.quebras, dobras, numero: c.semente + 21 })
    const neve = neveDoRochedo(c, pronta, cobertura, sorte)
    cena.sombras.push(contato(uniao(pronta.forma, neve.forma), 0.26))
    cena.partes.push(c.peca(pronta.forma, { classe: 'pedra', pedra: 'granito', rgb: ARDOSIA_FRIA[2] }, { bisel: 1.8, contorno: 0.18, tom: 0.97 + 0.06 * sorte(0, 1), semente: 1, textura: texturaDaPedraSolta(pronta, ARDOSIA_FRIA, { grao: 0.5, fio: 0.24, pe: 0.12 }) }))
    porDobras(c, cena, dobras, pronta.forma)
    porNeve(c, cena, neve, 3.4, 50)
    porVirgulas(c, cena, neve, VIRGULAS[cobertura][c.semente % 8], sorte)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1.3, sombra: 'deitada', montar })
}

export const carimbo = rochedo('rochedo-nevado', 'Rochedo com neve', 'quase')
export const metade = rochedo('rochedo-nevado-metade', 'Rochedo com neve na metade', 'metade')
export const manchas = rochedo('rochedo-nevado-manchas', 'Rochedo com manchas de neve', 'manchas')
export const comprido = rochedo('rochedo-nevado-comprido', 'Rochedo comprido com neve', 'comprido')
export const afundado = rochedo('rochedo-nevado-afundado', 'Rochedo afundado na neve', 'afundado')

export const paleta: readonly Rgb[] = [...ARDOSIA_FRIA, ...TONS_DA_NEVE]
