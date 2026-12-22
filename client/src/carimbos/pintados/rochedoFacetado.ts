/**
 * ROCHEDO FACETADO (22/12/2026): a pedra angulosa e alta, que vale por parede no combate. Como lê a 25% de zoom: um
 * caroço de quinas vivas, claro em cima e com duas ou três faces escuras embaixo à direita.
 *
 * Oito rochedos escritos à mão em planos (`_rochaGrande.ts`), como aparecem na tela: girar o carimbo troca a pedra. A
 * sombra jogada no chão é do programa; aqui só o contato do pé.
 *
 * O com capim tem touceiras secas no pé, nascidas debaixo da pedra, e poucas: em volta toda elas liam como juba.
 *
 * O que não deu certo: um tampo redondo com a mesma aba em volta lia como pedra lapidada, e o fio de luz em toda aresta,
 * como desenho de arame. O tampo saiu do meio, cada lado ganhou um ombro, e a aresta só brilha em trechos.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateOQuadro } from './_capimETufos'
import { porFio } from './_capimSecoEAlto'
import { sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { ARDOSIA, ARENITO, GRANITO, TERRA, type EscadaDaPedra } from './_pedrasSoltas'
import { escuroDaRocha, fazerBloco, formaDoBloco, girar, porTrincaDaRocha, texturaDoBloco, type BlocoEscrito } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3.2

interface Desenho {
  /** Do que fica embaixo ao que fica em cima. */
  readonly blocos: readonly BlocoEscrito[]
  /** O fundo escuro de uma fenda, por baixo dos blocos (px, na tela). */
  readonly fenda?: readonly Ponto[]
}

const DESENHOS: readonly Desenho[] = [
  // Poliedro: o tampo virado para a luz, a crista e um degrau quebrado saindo de baixo.
  {
    blocos: [
      { x: 22, y: 22, alto: 22, lascas: 1, lados: [[4, 58, 1.3], [44, 52, 1.1], [86, 42, 1.2], [126, 54, 1.5], [206, 60, 2], [304, 52, 2]], tampos: [[70, 0, 0.12]] },
      { x: -8, y: -8, alto: 58, lascas: 3, lados: [[12, 70, 1.35], [60, 58, 1.2], [106, 54, 1.4], [152, 66, 2.1], [198, 72, 3], [240, 60, 3.4], [288, 58, 2.6], [332, 68, 1.7]], tampos: [[212, 0, 0.16], [34, 10, 0.26]], trincas: [[[-74, 16], [16, -10]], [[-16, 50], [-26, -28]]] },
    ],
  },
  // Bloco comprido, partido em dois andares.
  {
    blocos: [
      { x: 36, y: 10, alto: 24, lascas: 2, lados: [[4, 48, 1.4], [46, 46, 1.1], [92, 36, 1.2], [190, 50, 2], [268, 40, 2.4], [318, 44, 2]], tampos: [[80, 0, 0.12]] },
      { x: -18, y: -4, alto: 52, lascas: 2, lados: [[20, 62, 1.5], [74, 44, 1.2], [100, 42, 1.4], [158, 62, 2.1], [200, 60, 3.2], [258, 42, 3], [284, 46, 2.4], [334, 62, 1.8]], tampos: [[218, 0, 0.16], [62, 4, 0.28]], trincas: [[[6, 44], [-16, -30]]] },
    ],
  },
  // Rachado ao meio.
  {
    fenda: [[-22, -50], [30, -48], [22, 46], [-42, 48]],
    blocos: [
      { x: -36, y: 4, alto: 52, lascas: 2, lados: [[14, 31, 3.2], [74, 60, 1.25], [128, 52, 1.6], [186, 46, 2.8], [232, 54, 3], [276, 58, 2.4]], tampos: [[208, 0, 0.16], [66, 14, 0.3]] },
      { x: 38, y: -2, alto: 46, lascas: 2, lados: [[6, 46, 1.35], [48, 48, 1.1], [92, 56, 1.2], [194, 34, 3], [262, 58, 2.5], [316, 48, 1.8]], tampos: [[215, 0, 0.14], [40, 6, 0.28]] },
    ],
  },
  // Cunha: um tampo só, inclinado, a face alta do outro lado e uma laje no pé.
  {
    blocos: [
      { x: -32, y: 36, alto: 18, lascas: 1, lados: [[20, 38, 1.4], [84, 32, 1.1], [140, 38, 1.3], [196, 38, 2], [280, 30, 2]], tampos: [[100, 0, 0.15]] },
      { x: 6, y: -6, alto: 58, lascas: 2, lados: [[22, 72, 1.35], [72, 54, 1.2], [120, 58, 1.6], [170, 74, 2.6], [212, 70, 3], [256, 60, 2.6], [304, 60, 2]], tampos: [[196, -18, 0.34], [36, 20, 0.7]], trincas: [[[-72, 14], [8, 4]]] },
    ],
  },
  // Amontoado: uma grande e duas médias.
  {
    blocos: [
      { x: -46, y: 34, alto: 30, lascas: 2, lados: [[10, 36, 1.5], [64, 34, 1.2], [112, 30, 1.3], [168, 34, 2.2], [214, 36, 3], [280, 34, 2.2]], tampos: [[214, 0, 0.14], [50, 4, 0.28]] },
      { x: 46, y: 32, alto: 34, lascas: 2, lados: [[6, 36, 1.3], [52, 36, 1.1], [98, 34, 1.3], [156, 36, 2], [220, 36, 2.8], [292, 36, 2]], tampos: [[220, 0, 0.14], [30, 4, 0.3]] },
      { x: 0, y: -18, alto: 56, lascas: 2, lados: [[16, 62, 1.35], [66, 56, 1.2], [112, 52, 1.5], [168, 60, 2.4], [214, 62, 3.2], [264, 50, 2.8], [322, 58, 1.9]], tampos: [[210, 0, 0.16], [40, 8, 0.27]], trincas: [[[4, 46], [-20, -14]]] },
    ],
  },
  // De três faces: a ponta fora do meio, e as cristas descem dela.
  {
    blocos: [{ x: 0, y: 0, alto: 62, lascas: 2, lados: [[14, 78, 1.2], [58, 72, 1.05], [96, 62, 1.25], [140, 70, 1.7], [190, 78, 2.6], [238, 66, 3], [284, 62, 2.4], [330, 74, 1.6]], tampos: [[224, -4, 0.22], [100, 4, 0.24], [6, 4, 0.36]], trincas: [[[-50, 50], [-10, 4]], [[-62, 20], [-6, 34]]] }],
  },
  // Laje tombada: o tampo inteiro para a luz e a quebra grossa do outro lado.
  {
    blocos: [
      { x: 12, y: 30, alto: 16, lascas: 1, lados: [[8, 58, 1.4], [70, 40, 1.1], [110, 40, 1.3], [180, 60, 2], [300, 40, 2]], tampos: [[90, 0, 0.1]] },
      { x: -2, y: -8, alto: 46, lascas: 3, lados: [[28, 68, 1.9], [70, 60, 1.7], [108, 60, 1.9], [162, 72, 2.6], [206, 74, 3.2], [250, 62, 3], [296, 62, 2.6], [340, 74, 2]], tampos: [[214, -20, 0.2]], trincas: [[[62, -34], [-30, 18]], [[2, -62], [20, -6]]] },
    ],
  },
  // Quilha: comprida na diagonal, com a crista de ponta a ponta.
  {
    blocos: [{ x: 0, y: 0, alto: 54, lascas: 3, lados: [[-32, 84, 1.7], [10, 66, 1.3], [44, 48, 1.1], [78, 56, 1.25], [138, 84, 2], [172, 72, 2.6], [222, 46, 3], [262, 56, 2.8], [306, 76, 2.2]], tampos: [[222, 0, 0.24], [44, 4, 0.34]], trincas: [[[-20, 56], [-34, -4]]] }],
  },
]

// ---------- o capim do pé ----------

const PALHA: readonly Rgb[] = ['#7a5f3c', '#94784b', '#ae965f', '#c2b27a', '#d0c392'].map(rgb)
const PALHA_FUNDA = rgb('#5f4930')
const PALHA_CLARA = rgb('#e2d9ae')
/** Quantas touceiras, os fios de cada uma e o comprimento deles, em px. */
const TOUCEIRAS = 6
const FIOS = [8, 14] as const
const FIO = [11, 24] as const
/** Quanto o fio nasce para dentro da pedra, em px, e meia abertura da touceira, em radianos. */
const DEBAIXO_DA_PEDRA = 5
const ABRE = 1.05

/** Onde a rocha acaba no rumo `r`, vindo de fora. */
function beiraNoRumo(formas: readonly Forma[], r: number, meio: number): number {
  let longe = meio * 1.35
  while (longe > 0 && formas.every((f) => f.d(Math.cos(r) * longe, Math.sin(r) * longe) > 0)) longe -= 1
  return longe
}

/** As touceiras de capim seco em volta do pé, por baixo da rocha. */
function porCapimNoPe(c: ContextoDoCarimbo, cena: Cena, formas: readonly Forma[]): void {
  const meio = (CASAS * c.g) / 2
  const sorte = sorteioDaPeca(c.semente, 8900)
  for (let t = 0; t < TOUCEIRAS; t += 1) {
    const rumo = ((t + 0.15 + 0.7 * sorte(t, 1)) / TOUCEIRAS) * VOLTA + c.giro
    const longe = beiraNoRumo(formas, rumo, meio) - DEBAIXO_DA_PEDRA
    const fios = Math.round(FIOS[0] + (FIOS[1] - FIOS[0]) * sorte(t, 2))
    const alto = 0.65 + 0.35 * sorte(t, 3)
    for (let i = 0; i < fios; i += 1) {
      const n = t * 20 + i
      const lado = (sorte(n, 4) - 0.5) * 2
      const x = Math.cos(rumo) * longe - Math.sin(rumo) * lado * fios * 0.9
      const y = Math.sin(rumo) * longe + Math.cos(rumo) * lado * fios * 0.9
      const para = rumo + lado * ABRE + (sorte(n, 5) - 0.5) * 0.4
      const comprimento = Math.min((FIO[0] + (FIO[1] - FIO[0]) * sorte(n, 6)) * alto, ateOQuadro(x, y, para, meio) - 1)
      if (comprimento < 6) continue
      const cor = tomDaEscada(PALHA, 0.6 + 3.2 * sorte(n, 7))
      const curva = (sorte(n, 8) - 0.5) * 0.5
      porFio(c, cena, { x, y, rumo: para, comprimento, largura: 2 + 0.7 * sorte(n, 9), arco: curva * 0.5, gancho: curva, pe: 0.9, fita: 0.7 }, { cor, fio: misturar(cor, PALHA_CLARA, 0.5), forcaDoFio: 0.4, dobra: 0.12, fundo: PALHA_FUNDA, pe: 0.8, peCheio: 0.2, peFim: 0.6 }, { semente: 900 + n, sombra: 0.24, alto: 1, solta: 2 })
    }
  }
}

function rochedo(id: string, nome: string, escada: EscadaDaPedra, comCapim = false): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    // Os planos foram escritos como a pedra aparece na tela, já no giro do desenho dela.
    const giro = c.giro - (c.semente * Math.PI) / 4
    if (desenho.fenda !== undefined) {
      const fundo = poligono(desenho.fenda.map((p) => girar(giro, p)))
      cena.partes.push(c.peca(fundo, { classe: 'liso', rgb: escada[0] }, { bisel: 0, contorno: 0, tom: 0.62, suave: 4, semente: 90 }))
    }
    const prontos = desenho.blocos.map((escrito, k) => {
      const numero = c.semente * 7 + k + 1
      const bloco = fazerBloco(escrito, giro, numero)
      return { escrito, numero, bloco, forma: formaDoBloco(bloco) }
    })
    if (comCapim) porCapimNoPe(c, cena, prontos.map((p) => p.forma))
    prontos.forEach(({ escrito, numero, bloco, forma }, k) => {
      cena.sombras.push(contato(forma, 0.28))
      cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 1.6, contorno: 0.18, semente: 1 + k * 7, textura: texturaDoBloco(bloco, escada), projeta: { dist: 5, forca: 0.4, suave: 3 } }))
      escrito.trincas?.forEach(([de, ate], i) => {
        const [ax, ay] = girar(giro, de)
        const [bx, by] = girar(giro, ate)
        porTrincaDaRocha(c.peca, cena, [bloco.x + ax, bloco.y + ay], [bloco.x + bx, bloco.y + by], forma, escada, i === 0 ? 1.3 : 0.9, numero * 5 + i)
      })
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1.5, sombra: 'deitada', montar })
}

export const carimbo = rochedo('rochedo-facetado', 'Rochedo facetado', GRANITO)
export const ardosia = rochedo('rochedo-facetado-ardosia', 'Rochedo de ardósia', ARDOSIA)
export const terra = rochedo('rochedo-facetado-terra', 'Rochedo de terra', TERRA)
/** O mesmo rochedo em arenito, para deserto e cânion. */
export const areia = rochedo('rochedo-facetado-areia', 'Rochedo de arenito', ARENITO)
/** Com touceiras de capim seco no pé, para campo e beira de estrada. */
export const comCapim = rochedo('rochedo-facetado-capim', 'Rochedo com capim seco', GRANITO, true)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, ...ARENITO, ...PALHA, PALHA_CLARA]
