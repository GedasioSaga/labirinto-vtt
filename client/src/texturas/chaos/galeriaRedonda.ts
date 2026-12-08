import { empacotar, fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * GALERIA REDONDA (pedido de 08/12/2026, o esgoto: "o que mais tiver na foto que ainda não temos"): o chão das salas
 * redondas e dos túneis de cano, pedra talhada ASSENTADA EM ANÉIS. O ladrilho do app parte da origem do mundo
 * (`pixi/drawTexturas.ts`, "A grade dos ladrilhos parte da origem do mundo"), então o chão não sabe onde a sala está:
 * os anéis são de um RETICULADO FIXO, um medalhão de 8 casas de diâmetro centrado no canto de casa (4, 4) de cada
 * ladrilho, ou seja nos pontos (4 + 8k, 4 + 8m) casas do mapa. A Sala Circular com o centro num desses pontos tem
 * anéis de verdade em volta do centro; fora deles, o que se vê são arcos de pedra.
 *
 * Os medalhões se encostam no meio de cada lado do ladrilho, e o vão entre quatro deles (em volta do canto do
 * ladrilho) é calçado com os anéis de um segundo medalhão, centrado no canto e cortado pelos círculos: de longe, um
 * desenho de rodas encostadas; de perto, fiadas de pedra em arco por toda parte. A fiada de fora de cada roda é o
 * MEIO-FIO, pedra mais escura e comprida, que desenha o círculo; no meio, uma pedra redonda.
 *
 * Na cor das Lajotas do esgoto (areia suja, um nada mais cinza), com a mesma junta encardida, o mesmo limo e as
 * mesmas manchas molhadas foscas: as duas convivem no mesmo mapa. Diferente da Calçada em leque (cubo miúdo de
 * granito em escamas, a praça da cidade): aqui a pedra é grande e os arcos fecham em roda.
 */

const CASAS = 8
const SEMENTE = 12740

/** O raio da roda (casas): encosta no meio de cada lado do ladrilho. */
const RAIO = 4
/** A pedra do meio e as fiadas: o raio dela e quantas fiadas até a beira da roda (a última é o meio-fio). */
const PEDRA_DO_MEIO = 0.42
const FIADAS = 7
const FIADA = (RAIO - PEDRA_DO_MEIO) / FIADAS
/** O comprimento da pedra ao longo do arco (casas): a das fiadas e a do meio-fio. */
const COMPRIMENTO = 0.56
const COMPRIMENTO_DO_MEIO_FIO = 0.85
/** Meia junta e o raio do canto gasto, em casas (sorteados por pedra). */
const MEIA_JUNTA = [0.017, 0.024] as const
const CANTO = [0.025, 0.06] as const
const ROIDO = 0.008
/** O ombro gasto que pega a luz de cima à esquerda, e a pedra um nada torta. */
const OMBRO = { largura: 0.045, inclinacao: 0.22 } as const
const LUZ_DO_RELEVO = 0.24
const TORTO = 0.025
const PASSAGEM = { dentro: -0.008, fora: 0.008 } as const
const VARIACAO = 0.055
const MANCHA = 0.045
const PORO = 0.035
const SUJEIRA_NA_BEIRA = { largura: 0.07, forca: 0.08 } as const
/** O meio-fio: mais escuro e mais frio que as fiadas. */
const MEIO_FIO = { tinta: 0.35, luz: -0.03 } as const
const ESCALA_DA_MANCHA = 5
const MOLHADO = { de: 0.15, ate: 0.45, tinta: 0.3, escuro: 0.12 } as const
const LIMO = { beira: 0.08, de: 0.05, ate: 0.45, forca: 0.5 } as const

/** Areia suja um nada mais cinza que as Lajotas do esgoto. */
const TONS: readonly Rgb[] = [rgb('#857c66'), rgb('#7f7761'), rgb('#8a806a'), rgb('#7a725e'), rgb('#837a64'), rgb('#77705c')]
const COR_DO_MEIO_FIO = rgb('#625f50')
const MOLHADA = rgb('#565641')
const COR_DO_LIMO = rgb('#56603a')
const COR_DA_JUNTA = rgb('#45402f')
const JUNTA_DE_LIMO = rgb('#404830')

function naVolta(t: number): number {
  return t - Math.floor(t)
}

interface PedraDaRoda {
  /** Id da pedra para os sorteios. */
  id: number
  /** A borda (casas; negativa dentro da pedra) e a normal da borda no mundo. */
  borda: number
  nx: number
  ny: number
  meioFio: boolean
}

/**
 * A pedra da roda centrada em (dx, dy) = (0, 0), no ponto (dx, dy) em casas. `roda` separa os sorteios das duas
 * rodas (a do meio do ladrilho e a do canto).
 */
function pedraDaRoda(dx: number, dy: number, roda: number, roido: number): PedraDaRoda {
  const r = Math.hypot(dx, dy)
  if (r < PEDRA_DO_MEIO) {
    // A pedra redonda do meio.
    const meiaJunta = MEIA_JUNTA[0]
    const borda = r - (PEDRA_DO_MEIO - meiaJunta) + roido
    return { id: roda * 4096, borda, nx: r > 0 ? dx / r : 0, ny: r > 0 ? dy / r : 0, meioFio: false }
  }
  const fiada = Math.min(FIADAS - 1, Math.floor((r - PEDRA_DO_MEIO) / FIADA))
  const meioFio = fiada === FIADAS - 1
  const rMeio = PEDRA_DO_MEIO + (fiada + 0.5) * FIADA
  const n = Math.max(5, Math.round((2 * Math.PI * rMeio) / (meioFio ? COMPRIMENTO_DO_MEIO_FIO : COMPRIMENTO)))
  // Cada fiada começa num ponto sorteado: as juntas de uma fiada não continuam na de cima.
  const a = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * n + hash(roda, fiada, SEMENTE)
  const indice = ((Math.floor(a) % n) + n) % n
  const id = roda * 4096 + (fiada + 1) * 128 + indice
  const meiaJunta = MEIA_JUNTA[0] + (MEIA_JUNTA[1] - MEIA_JUNTA[0]) * hash(id, 1, SEMENTE)
  // Coordenadas da pedra: ao longo do arco (px) e ao longo do raio (py), em casas.
  const arco = (2 * Math.PI * r) / n
  const px = (a - Math.floor(a) - 0.5) * arco
  const py = r - rMeio
  const ax = arco / 2 - meiaJunta
  const ay = FIADA / 2 - meiaJunta
  const raioDoCanto = Math.min(CANTO[0] + (CANTO[1] - CANTO[0]) * hash(id, 2, SEMENTE), ax * 0.9, ay * 0.9)
  const sx = Math.abs(px) - (ax - raioDoCanto)
  const sy = Math.abs(py) - (ay - raioDoCanto)
  const ox = Math.max(sx, 0)
  const oy = Math.max(sy, 0)
  const fora = Math.sqrt(ox * ox + oy * oy)
  const borda = fora + Math.min(Math.max(sx, sy), 0) - raioDoCanto + roido
  let tx = 0
  let rr = 0
  if (fora > 0) {
    tx = (Math.sign(px) * ox) / fora
    rr = (Math.sign(py) * oy) / fora
  } else if (sx > sy) tx = Math.sign(px)
  else rr = Math.sign(py)
  // A normal da pedra, do quadro dela (ao longo do arco, ao longo do raio) para o mundo.
  const er = { x: dx / r, y: dy / r }
  return { id, borda, nx: tx * -er.y + rr * er.x, ny: tx * er.x + rr * er.y, meioFio }
}

/** A cor da galeria redonda no ponto (u, v) do ladrilho de 8 casas. */
export function texturaGaleriaRedonda(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const x = uu * CASAS
  const y = vv * CASAS
  const roido = (valor(uu * 160, vv * 160, 160, SEMENTE + 1) - 0.5) * 2 * ROIDO

  // A roda do meio do ladrilho ganha dentro do círculo; fora dele, a do canto, cortada pelo círculo (a junta dobra ali).
  const doMeio = Math.hypot(x - CASAS / 2, y - CASAS / 2)
  let p: PedraDaRoda
  if (doMeio < RAIO) p = pedraDaRoda(x - CASAS / 2, y - CASAS / 2, 1, roido)
  else {
    p = pedraDaRoda(x < CASAS / 2 ? x : x - CASAS, y < CASAS / 2 ? y : y - CASAS, 2, roido)
    const corte = MEIA_JUNTA[0] - (doMeio - RAIO)
    if (corte > p.borda) p = { ...p, borda: corte, nx: -(x - CASAS / 2) / doMeio, ny: -(y - CASAS / 2) / doMeio }
  }

  let c = TONS[Math.floor(hash(p.id, 3, SEMENTE) * TONS.length) % TONS.length]
  let k = (hash(p.id, 4, SEMENTE) - 0.5) * 2 * VARIACAO
  if (p.meioFio) {
    c = misturar(c, COR_DO_MEIO_FIO, MEIO_FIO.tinta)
    k += MEIO_FIO.luz
  }
  k += fbm(naVolta(uu + hash(p.id, 5, SEMENTE)), naVolta(vv + hash(p.id, 6, SEMENTE)), 16, 3, SEMENTE + 2) * MANCHA
  k += (valor(uu * 448, vv * 448, 448, SEMENTE + 3) - 0.5) * PORO
  k -= passoSuave(SUJEIRA_NA_BEIRA.largura, 0, -p.borda) * SUJEIRA_NA_BEIRA.forca
  c = luz(c, k)
  const ombro = OMBRO.inclinacao * (1 - passoSuave(0, OMBRO.largura, -p.borda))
  const dhx = -p.nx * ombro + (hash(p.id, 7, SEMENTE) - 0.5) * 2 * TORTO
  const dhy = -p.ny * ombro + (hash(p.id, 8, SEMENTE) - 0.5) * 2 * TORTO
  c = luz(c, (luzNaInclinacao(dhx, dhy) - LUZ_NO_PLANO) * LUZ_DO_RELEVO)

  const molhado = passoSuave(MOLHADO.de, MOLHADO.ate, fbm(uu, vv, ESCALA_DA_MANCHA, 4, SEMENTE + 4))
  const campoDoLimo = passoSuave(LIMO.de, LIMO.ate, fbm(uu, vv, 4, 3, SEMENTE + 5))
  const limo = passoSuave(LIMO.beira, 0, -p.borda) * campoDoLimo * (0.45 + 0.55 * molhado)
  c = misturar(c, COR_DO_LIMO, limo * LIMO.forca)
  c = luz(misturar(c, MOLHADA, molhado * MOLHADO.tinta), -molhado * MOLHADO.escuro)

  const junta = luz(misturar(COR_DA_JUNTA, JUNTA_DE_LIMO, campoDoLimo), (valor(uu * 256, vv * 256, 256, SEMENTE + 6) - 0.5) * 0.1 - molhado * 0.1)
  const naJunta = passoSuave(PASSAGEM.dentro, PASSAGEM.fora, p.borda)
  return empacotar(misturar(c, junta, naJunta))
}
