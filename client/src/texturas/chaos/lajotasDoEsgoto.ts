import { empacotar, fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * LAJOTAS DO ESGOTO (pedido de 08/12/2026: "to tentando fazer um esgotos mas ta faltand a texuta"): o chão seco das
 * galerias, lajotas QUADRADAS de pedra gasta, uma por casa e na linha da grade, na cor de areia suja. A pedra é lavada e
 * pisada (cada lajota de um tom: uma mais parda, uma mais cinza, uma rara encardida, uma rara desbotada), com o canto
 * roído e a beira mais suja que o meio; umas lajotas racharam, outras foram trocadas por duas metades. A JUNTA é escura
 * e encardida, e o LIMO verde sobe dela para a beira da pedra nos trechos úmidos. As MANCHAS MOLHADAS são largas e
 * foscas (a pedra escurece e esverdeia, sem espelho d'água): é o chão que nunca seca, não a poça do Tijolo de esgoto.
 *
 * Diferente das Lajotas de pedra (claras ou grafite, retangulares, em fiada) e do Tijolo de esgoto (tijolo pardo
 * miúdo, com poças que refletem): aqui a pedra é grande, quadrada, cor de areia, e a água só deixa a mancha.
 */

const CASAS = 8
const SEMENTE = 12610

/** Meia junta e o raio do canto gasto, em casas (sorteados por lajota). */
const MEIA_JUNTA = [0.018, 0.026] as const
const CANTO = [0.03, 0.09] as const
/** A beira roída: o quanto ela serpenteia, em casas, e a escala do ruído que a rói. */
const ROIDO = 0.009
/** O quanto cada lajota sai do lugar (casas, para cada lado) e o quanto a beira de cada lado encolhe a mais. */
const DESALINHO = 0.012
const ENCOLHE = 0.008
/** Uma lajota em `PARTIDA` foi trocada por duas metades (a junta corta o meio, deitada ou em pé). */
const PARTIDA = 0.16
/** O ombro gasto que pega a luz de cima à esquerda, e a lajota um nada torta. */
const OMBRO = { largura: 0.05, inclinacao: 0.2 } as const
const LUZ_DO_RELEVO = 0.24
const TORTO = 0.025
/** A passagem da pedra para a junta, em casas a partir da borda: macia, sem fio de 1 px. */
const PASSAGEM = { dentro: -0.008, fora: 0.008 } as const
const VARIACAO = 0.05
const ENCARDIDA_RARA = { chance: 0.06, tinta: 0.22, luz: -0.04 } as const
const DESBOTADA_RARA = { chance: 0.05, tinta: 0.2, luz: 0.03 } as const
const MANCHA = 0.05
const PORO = 0.035
/** A beira da lajota junta sujeira: escurece nesta largura (casas) a partir da junta. */
const SUJEIRA_NA_BEIRA = { largura: 0.09, forca: 0.09 } as const
/** A rachadura: chance por lajota, largura (casas) e o quanto escurece. */
const RACHADURA = { chance: 0.13, largura: 0.011, escuro: 0.22, torcao: 0.035 } as const
/** As manchas molhadas: o ruído largo (poucas por ladrilho), o limiar, e o quanto a pedra escurece e esverdeia. */
const ESCALA_DA_MANCHA = 5
const MOLHADO = { de: 0.15, ate: 0.45, tinta: 0.3, escuro: 0.13 } as const
/** O limo: na beira da pedra (casas a partir da junta), onde o ruído do limo passa do limiar. */
const LIMO = { beira: 0.1, de: 0.05, ate: 0.45, forca: 0.5 } as const

/** Areia suja (matiz ~40°, croma contido): o azul nunca acima do verde, nada amarelo-vivo. */
const TONS: readonly Rgb[] = [rgb('#8b7f65'), rgb('#857a61'), rgb('#90836a'), rgb('#7f755e'), rgb('#887c63'), rgb('#7c735d')]
const ENCARDIDA = rgb('#5b5847')
const DESBOTADA = rgb('#9a9280')
/** A pedra molhada: parda-esverdeada e escura. */
const MOLHADA = rgb('#575741')
/** O limo verde-oliva, apagado. */
const COR_DO_LIMO = rgb('#56603a')
/** A junta: argamassa suja e a de limo. */
const COR_DA_JUNTA = rgb('#45402f')
const JUNTA_DE_LIMO = rgb('#404830')

function naVolta(t: number): number {
  return t - Math.floor(t)
}

interface Lajota {
  /** Id da lajota (ou da metade) para os sorteios. */
  id: number
  /** O ponto em coordenadas da lajota, em casas, com (0, 0) no meio dela. */
  px: number
  py: number
  /** Meia largura e meia altura da pedra (sem a junta). */
  ax: number
  ay: number
}

/** A lajota (ou a metade dela) do ponto (x, y) em casas do ladrilho. */
function lajotaNoPonto(x: number, y: number): Lajota {
  const coluna = Math.floor(x)
  const fila = Math.floor(y)
  const casa = (fila % CASAS) * CASAS + (coluna % CASAS)
  let px = x - coluna - 0.5
  let py = y - fila - 0.5
  let mx = 0.5
  let my = 0.5
  let id = casa * 2
  if (hash(casa, 10, SEMENTE) < PARTIDA) {
    // Duas metades: a junta do meio, deitada ou em pé.
    if (hash(casa, 11, SEMENTE) < 0.5) {
      const lado = px < 0 ? -1 : 1
      px -= lado * 0.25
      mx = 0.25
      id += lado < 0 ? 0 : 1
    } else {
      const lado = py < 0 ? -1 : 1
      py -= lado * 0.25
      my = 0.25
      id += lado < 0 ? 0 : 1
    }
  }
  px -= (hash(id, 1, SEMENTE + 20) - 0.5) * 2 * DESALINHO
  py -= (hash(id, 2, SEMENTE + 20) - 0.5) * 2 * DESALINHO
  const meiaJunta = MEIA_JUNTA[0] + (MEIA_JUNTA[1] - MEIA_JUNTA[0]) * hash(id, 3, SEMENTE + 20)
  return { id, px, py, ax: mx - meiaJunta - hash(id, 4, SEMENTE + 20) * ENCOLHE, ay: my - meiaJunta - hash(id, 5, SEMENTE + 20) * ENCOLHE }
}

/** A distância (casas) do ponto à rachadura da lajota, ou `Infinity` se ela não rachou. */
function distanciaARachadura(l: Lajota, uu: number, vv: number): number {
  if (hash(l.id, 30, SEMENTE) >= RACHADURA.chance) return Number.POSITIVE_INFINITY
  // Uma linha torta pelo meio da pedra, num ângulo sorteado, que morre antes de cruzar a lajota inteira.
  const angulo = hash(l.id, 31, SEMENTE) * Math.PI
  const nx = Math.cos(angulo)
  const ny = Math.sin(angulo)
  const cx = (hash(l.id, 32, SEMENTE) - 0.5) * l.ax
  const cy = (hash(l.id, 33, SEMENTE) - 0.5) * l.ay
  const ao = (l.px - cx) * -ny + (l.py - cy) * nx
  const torto = fbm(uu, vv, 32, 2, SEMENTE + 34) * RACHADURA.torcao
  const atravessada = (l.px - cx) * nx + (l.py - cy) * ny
  const comprimento = 0.25 + hash(l.id, 35, SEMENTE) * 0.2
  const some = passoSuave(comprimento, comprimento - 0.12, Math.abs(atravessada))
  return some <= 0 ? Number.POSITIVE_INFINITY : Math.abs(ao + torto) / some
}

/** A cor das lajotas do esgoto no ponto (u, v) do ladrilho de 8 casas. */
export function texturaLajotasDoEsgoto(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const l = lajotaNoPonto(uu * CASAS, vv * CASAS)

  // A borda da lajota: caixa de canto arredondado, roída pelo ruído.
  const r = CANTO[0] + (CANTO[1] - CANTO[0]) * hash(l.id, 6, SEMENTE)
  const sx = Math.abs(l.px) - (l.ax - r)
  const sy = Math.abs(l.py) - (l.ay - r)
  const ox = Math.max(sx, 0)
  const oy = Math.max(sy, 0)
  const fora = Math.sqrt(ox * ox + oy * oy)
  const roido = (valor(uu * 160, vv * 160, 160, SEMENTE + 1) - 0.5) * 2 * ROIDO
  const borda = fora + Math.min(Math.max(sx, sy), 0) - r + roido
  let nx = 0
  let ny = 0
  if (fora > 0) {
    nx = (Math.sign(l.px) * ox) / fora
    ny = (Math.sign(l.py) * oy) / fora
  } else if (sx > sy) nx = Math.sign(l.px)
  else ny = Math.sign(l.py)

  // A pedra: o tom, a mancha do veio, o poro e a beira mais suja que o meio.
  let c = TONS[Math.floor(hash(l.id, 7, SEMENTE) * TONS.length) % TONS.length]
  let k = (hash(l.id, 8, SEMENTE) - 0.5) * 2 * VARIACAO
  const sorte = hash(l.id, 9, SEMENTE)
  if (sorte < ENCARDIDA_RARA.chance) {
    c = misturar(c, ENCARDIDA, ENCARDIDA_RARA.tinta)
    k += ENCARDIDA_RARA.luz
  } else if (sorte > 1 - DESBOTADA_RARA.chance) {
    c = misturar(c, DESBOTADA, DESBOTADA_RARA.tinta)
    k += DESBOTADA_RARA.luz
  }
  k += fbm(naVolta(uu + hash(l.id, 12, SEMENTE)), naVolta(vv + hash(l.id, 13, SEMENTE)), 16, 3, SEMENTE + 2) * MANCHA
  k += (valor(uu * 448, vv * 448, 448, SEMENTE + 3) - 0.5) * PORO
  k -= passoSuave(SUJEIRA_NA_BEIRA.largura, 0, -borda) * SUJEIRA_NA_BEIRA.forca
  const rachadura = distanciaARachadura(l, uu, vv)
  k -= passoSuave(RACHADURA.largura, RACHADURA.largura * 0.3, rachadura) * RACHADURA.escuro
  c = luz(c, k)
  // O ombro gasto pega a luz de cima à esquerda; cada lajota um nada torta.
  const ombro = OMBRO.inclinacao * (1 - passoSuave(0, OMBRO.largura, -borda))
  const dhx = -nx * ombro + (hash(l.id, 14, SEMENTE) - 0.5) * 2 * TORTO
  const dhy = -ny * ombro + (hash(l.id, 15, SEMENTE) - 0.5) * 2 * TORTO
  c = luz(c, (luzNaInclinacao(dhx, dhy) - LUZ_NO_PLANO) * LUZ_DO_RELEVO)

  // O úmido: a mancha molhada larga e o limo que sobe da junta para a beira da pedra.
  const molhado = passoSuave(MOLHADO.de, MOLHADO.ate, fbm(uu, vv, ESCALA_DA_MANCHA, 4, SEMENTE + 4))
  const campoDoLimo = passoSuave(LIMO.de, LIMO.ate, fbm(uu, vv, 4, 3, SEMENTE + 5))
  const limo = passoSuave(LIMO.beira, 0, -borda) * campoDoLimo * (0.45 + 0.55 * molhado)
  c = misturar(c, COR_DO_LIMO, limo * LIMO.forca)
  c = luz(misturar(c, MOLHADA, molhado * MOLHADO.tinta), -molhado * MOLHADO.escuro)

  // A junta: escura, verde onde o limo pega, e mais escura ainda no molhado.
  const junta = luz(misturar(COR_DA_JUNTA, JUNTA_DE_LIMO, campoDoLimo), (valor(uu * 256, vv * 256, 256, SEMENTE + 6) - 0.5) * 0.1 - molhado * 0.1)
  const naJunta = passoSuave(PASSAGEM.dentro, PASSAGEM.fora, borda)
  return empacotar(misturar(c, junta, naJunta))
}
