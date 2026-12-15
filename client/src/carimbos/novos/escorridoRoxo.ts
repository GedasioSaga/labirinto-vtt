import { css, misturar, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { contornos, fita, fundir, lerCampo, LUZ_X, LUZ_Y, ondular, pintarLuas, sorteio, tracar, type Campo, type Ponto } from './_beiraMole'

/**
 * Escorrido roxo: a borra que sai de uma junta de cano, de uma boca ou do pé de
 * uma parede e desce pelo piso. São duas idades da mesma sujeira. A velha secou
 * e ficou clara: um véu de fios largos, farto na junta, que some adiante, com a
 * crosta em falhas. A de agora é escura e grossa: 3 a 5 línguas de larguras e
 * comprimentos bem diferentes. Cada língua são dois ou três fios que correm
 * juntos, se largam e param em alturas diferentes: é isso que a faz afinar aos
 * poucos e dá a beira torta. Língua de um fio só, de largura igual, vira dedo.
 *
 * O GIRO É O RUMO: em 0° a borra desce; em 90° corre para a esquerda; em 180°
 * sobe; em 270° corre para a direita. A linha da junta fica a 0,71 do centro,
 * do lado de onde a borra vem, e a língua mais comprida passa 0,26 do centro.
 * Nos rumos em que isso não cabe no quadro, o desenho todo anda o que faltar
 * (sobe 0,44 em 180° e 0,17 em 90° e 270°). A luz não gira.
 *
 * Fica rente ao chão: sem sombra.
 */

const SOMBRA: Rgb = [26, 17, 32]
const BEIRA: Rgb = [49, 31, 63]
const FUNDO: Rgb = [74, 47, 94]
const MIOLO: Rgb = [96, 69, 117]
const LOMBO: Rgb = [125, 99, 144]
const SECO: Rgb = [139, 117, 155]
const CROSTA: Rgb = [183, 166, 196]

/** A junta de onde a borra sai, e até onde a língua mais comprida chega, ao longo do rumo. */
const JUNTA = -0.71
const PONTA_MAIS_LONGE = 0.26
/** Metade da largura da junta suja. */
const MEIA_JUNTA = 0.43
/** Até onde o desenho alcança sem o quadro cortar. */
const PISO_DO_QUADRO = 0.265
const LADO_DO_QUADRO = 0.715
const PONTOS_DO_FIO = 6
const PASSO_DA_GRADE = 0.026
/** O quanto do piso aparece através da borra. */
const PISO_QUE_APARECE = 0.1

/** Um fio de borra: `lado` atravessa o rumo, `comprido` é ao longo dele, a partir da junta. */
interface Fio {
  readonly lado: number
  readonly comprido: number
  readonly raio: number
  readonly torto: number
  /** O compasso em que ele serpenteia e engrossa: cada um no seu. */
  readonly compasso: number
}

/** O meio do fio na altura `t` (0 na junta, 1 na ponta), com o rumo para baixo. */
function meioDoFio(f: Fio, t: number): Ponto {
  return { x: f.lado + f.torto * Math.sin(t * 2.3) + Math.sin(t * 6 + f.compasso) * 0.01 * t, y: JUNTA + t * f.comprido }
}

/** Larga na junta, afina até um fio, e engorda de leve na ponta, na gota em que parou. */
function meiaDoFio(f: Fio, t: number): number {
  return f.raio * (0.44 + 0.56 * (1 - t) ** 1.5 + 0.08 * Math.sin(t * 8 + f.compasso) * t + (t > 0.86 ? (t - 0.86) * 2 : 0))
}

type Girar = (p: Ponto) => Ponto

/** A beira macia de um fio: fitas uma dentro da outra, em vezes a largura dele. */
const MACIO: readonly number[] = [1.2, 0.86, 0.5]
const CURTO: readonly number[] = [1.1, 0.65]

/** Pinta um fio: cheio na junta (`forte`) e ralo na ponta (`fraco`). */
function pintarFio(g: CanvasRenderingContext2D, girar: Girar, f: Fio, fitas: readonly number[], cor: Rgb, forte: number, fraco: number, dx = 0, dy = 0): void {
  const a = girar(meioDoFio(f, 0))
  const b = girar(meioDoFio(f, 1))
  const tinta = g.createLinearGradient(a.x, a.y, b.x, b.y)
  tinta.addColorStop(0, css(cor, forte))
  tinta.addColorStop(0.4, css(cor, forte * 0.7 + fraco * 0.3))
  tinta.addColorStop(1, css(cor, fraco))
  g.fillStyle = tinta
  const caminho = Array.from({ length: PONTOS_DO_FIO }, (_, k) => girar(meioDoFio(f, k / (PONTOS_DO_FIO - 1))))
  for (const k of fitas) {
    tracar(g, [fita(caminho, (t) => meiaDoFio(f, t) * k)], dx, dy)
    g.fill()
  }
}

/** A distância até a borra toda: os fios da mesma língua se grudam, as línguas mal se tocam, e o piso entorta a beira. */
function campoDaBorra(fios: readonly Fio[], s: number): Campo {
  return (x, y) => {
    let d = Infinity
    for (const f of fios) {
      const t = Math.min(1, Math.max(0, (y - JUNTA) / f.comprido))
      d = fundir(d, Math.hypot(x - meioDoFio(f, t).x, Math.max(0, y - JUNTA - f.comprido)) - meiaDoFio(f, t), 0.026)
    }
    return Math.max(d + ondular(x * 10, y * 8, s + 4) * 0.01 + ondular(x * 24, y * 18, s + 5) * 0.004, JUNTA - y)
  }
}

/** As línguas: uma comprida e larga, as outras desiguais, a espaços desiguais ao longo da junta. */
function montarLinguas(s: number): Fio[] {
  const quantas = 3 + Math.floor(sorteio(s, 1) * 2.99)
  const mestra = Math.floor(sorteio(s, 2) * quantas)
  return Array.from({ length: quantas }, (_, k) => ({
    lado: (((k + 0.5 + (sorteio(s, 10 + k) - 0.5) * 0.7) / quantas) * 2 - 1) * MEIA_JUNTA * 0.78,
    comprido: k === mestra ? 0.84 + sorteio(s, 3) * 0.08 : 0.28 + sorteio(s, 4 + k) ** 1.3 * 0.4,
    raio: (k === mestra ? 0.092 : 0.056) + sorteio(s, 16 + k) * 0.022,
    torto: (sorteio(s, 22 + k) - 0.5) * 0.14,
    compasso: sorteio(s, 28 + k) * 6.28,
  }))
}

/** Os fios de uma língua: um que vai até o fim e um ou dois que ficam pelo caminho, cada um para o seu lado. */
function desfiar(f: Fio, k: number, s: number): Fio[] {
  const lado = sorteio(s, 500 + k) < 0.5 ? -1 : 1
  const fios: Fio[] = [
    { ...f, raio: f.raio * 0.52 },
    { ...f, lado: f.lado + lado * f.raio * 0.5, comprido: f.comprido * (0.46 + sorteio(s, 510 + k) * 0.3), raio: f.raio * 0.46, torto: f.torto + lado * 0.035, compasso: f.compasso + 2 },
  ]
  if (f.comprido > 0.5) fios.push({ ...f, lado: f.lado - lado * f.raio * 0.55, comprido: f.comprido * (0.24 + sorteio(s, 520 + k) * 0.26), raio: f.raio * 0.44, torto: f.torto - lado * 0.03, compasso: f.compasso + 4 })
  return fios
}

/** Um punhado de fios sorteados ao longo da junta, do jeito pedido. */
function montarFios(s: number, quantos: number, de: number, meia: number, comprido: readonly [number, number], raio: readonly [number, number]): Fio[] {
  return Array.from({ length: quantos }, (_, k) => {
    const grosso = raio[0] + sorteio(s, de + 40 + k) * (raio[1] - raio[0])
    const lado = (((k + 0.5 + (sorteio(s, de + k) - 0.5) * 1.3) / quantos) * 2 - 1) * meia
    const cabe = MEIA_JUNTA - grosso
    return {
      lado: Math.min(cabe, Math.max(-cabe, lado)),
      comprido: comprido[0] + sorteio(s, de + 20 + k) ** 1.6 * (comprido[1] - comprido[0]),
      raio: grosso,
      torto: (sorteio(s, de + 60 + k) - 0.5) * 0.1,
      compasso: sorteio(s, de + 80 + k) * 6.28,
    }
  })
}

/** Da beira ao lombo das línguas: quanto para dentro, a cor e a força. */
const CAMADAS: readonly (readonly [nivel: number, cor: Rgb, alfa: number])[] = [
  [0.011, SOMBRA, 0.18],
  [0.001, BEIRA, 0.5],
  [-0.007, FUNDO, 0.55],
  [-0.014, misturar(FUNDO, MIOLO, 0.7), 0.45],
  [-0.021, misturar(MIOLO, LOMBO, 0.25), 0.38],
  [-0.03, misturar(MIOLO, LOMBO, 0.6), 0.32],
]

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  // O desenho é feito com o rumo para baixo e só então girado, ponto por ponto: a luz fica onde está.
  const cantos = [JUNTA, PONTA_MAIS_LONGE].flatMap((ao) => [-MEIA_JUNTA, MEIA_JUNTA].map((lado) => ({ x: lado * c - ao * s, y: lado * s + ao * c })))
  const sobe = Math.max(0, Math.max(...cantos.map((p) => p.y)) - PISO_DO_QUADRO)
  const anda = Math.max(0, Math.max(...cantos.map((p) => p.x)) - LADO_DO_QUADRO) - Math.max(0, -LADO_DO_QUADRO - Math.min(...cantos.map((p) => p.x)))
  const girar: Girar = (p) => ({ x: p.x * c - p.y * s - anda, y: p.x * s + p.y * c - sobe })

  for (const f of montarFios(semente, 6, 100, MEIA_JUNTA * 0.8, [0.26, 0.82], [0.065, 0.115])) pintarFio(g, girar, f, MACIO, SECO, 0.15, 0)
  for (const f of montarFios(semente, 6, 220, MEIA_JUNTA * 0.86, [0.1, 0.36], [0.026, 0.046])) pintarFio(g, girar, f, CURTO, misturar(FUNDO, BEIRA, 0.3), 0.36, 0.06)
  for (const f of montarFios(semente, 7, 340, MEIA_JUNTA * 0.8, [0.09, 0.28], [0.012, 0.026])) pintarFio(g, girar, f, CURTO, CROSTA, 0.2, 0)

  const linguas = montarLinguas(semente)
  const fios = linguas.flatMap((f, k) => desfiar(f, k, semente))
  const grade = lerCampo(campoDaBorra(fios, semente), -MEIA_JUNTA - 0.06, JUNTA - PASSO_DA_GRADE, MEIA_JUNTA + 0.06, PONTA_MAIS_LONGE + 0.04, PASSO_DA_GRADE)
  const noQuadro = (linhas: readonly (readonly Ponto[])[]): Ponto[][] => linhas.map((linha) => linha.map(girar))
  for (const [nivel, cor, alfa] of CAMADAS) {
    g.fillStyle = css(cor, alfa)
    tracar(g, noQuadro(contornos(grade, nivel)))
    g.fill()
  }
  pintarLuas(g, noQuadro(contornos(grade, -0.003)), [
    { dx: -LUZ_X * 0.015, dy: -LUZ_Y * 0.015, cor: css(SOMBRA, 0.26) },
    { dx: LUZ_X * 0.007, dy: LUZ_Y * 0.007, cor: css(LOMBO, 0.4) },
  ])
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = css(SOMBRA, PISO_QUE_APARECE)
  g.fillRect(-0.75, -1.2, 1.5, 1.5)
  g.globalCompositeOperation = 'source-over'

  // A ponta que foi mais longe ainda está molhada: um ponto de luz em cada língua.
  for (const f of linguas) {
    const p = girar(meioDoFio(f, 0.98))
    const r = f.raio * 0.3
    g.fillStyle = css(CROSTA, 0.36)
    g.beginPath()
    g.ellipse(p.x - r * 0.34, p.y - r * 0.4, r * 0.34, r * 0.26, 0, 0, Math.PI * 2)
    g.fill()
  }
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'escorrido-roxo',
  nome: 'Escorrido roxo',
  tamanho: 16,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [SOMBRA, BEIRA, FUNDO, MIOLO, LOMBO, SECO, CROSTA]
