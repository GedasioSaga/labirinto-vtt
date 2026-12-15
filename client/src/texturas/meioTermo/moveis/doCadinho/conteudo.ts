/**
 * O QUE SE VÊ DENTRO DO CADINHO (14/12/2026): o metal derretido em âmbar escuro, com a crosta cinza quebrada em cinco
 * placas de beira avermelhada em volta de uma poça aberta (cheio), ou o fundo de borra fria com o gancho largado em cima
 * (vazio). Na 3/4 também a parede de dentro, do lado de trás, entre a beira e o fundo. A luz vem de cima à esquerda: a
 * beira faz sombra no que está embaixo dela.
 *
 * As placas são as células dos seis pontos de `SEMENTES` (a sexta é a poça), com a fenda torta pelo ruído; tudo é dito
 * no objeto sem giro e lido de volta (`noObjeto`), e a luz e a sombra são contadas na tela.
 */
import type { Rgb } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import { ruido } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { NIVEL, noLugar, noObjeto, PE_DA_BOCA, POTE, RAIO_DA_BOCA, ALTO_DA_BEIRA, type Cadinho } from './obra'

/** O metal da ficha, o fio mais quente no meio da fenda e o que esfria na beira das placas e junto da parede. */
const AMBAR: Rgb = [0xc9, 0x8b, 0x45]
const AMBAR_CLARO: Rgb = [0xd8, 0xa4, 0x64]
const AMBAR_FOSCO: Rgb = [0x94, 0x64, 0x46]
const BEIRA_VERMELHA: Rgb = [0x88, 0x4a, 0x3e]
/** O anel de brasa junto do aro, no metal: #9c4a32, com ~0,06 casa (3,4 px). */
const ANEL_BRASA: Rgb = [0x9c, 0x4a, 0x32]
const ANEL_DA_BOCA = 3.4
const CROSTA: Rgb = [0x58, 0x53, 0x5c]
const CROSTA_CLARA: Rgb = [0x74, 0x6e, 0x74]
const CROSTA_QUENTE: Rgb = [0x76, 0x46, 0x42]
/** A borra fria: cinza-ferrugem (#5a4c48 assentado na mesa), não o quase preto que engolia o gancho. */
const BORRA: Rgb = [0x6a, 0x58, 0x53]
const BORRA_CLARA: Rgb = [0x96, 0x84, 0x7a]
/** A escória que esfriou na borra: um âmbar apagado. */
const ESCORIA: Rgb = [0x6b, 0x4a, 0x30]
/** O ferro do gancho, mais claro que a borra para não sumir nela. */
const GANCHO_CLARO: Rgb = [0x7a, 0x74, 0x80]
/** A mancha de escória (px a partir do meio do pote, sem giro): longe do gancho, do lado do bico. */
const MANCHA_DE_ESCORIA = { x: 14, y: -13, r: 11 } as const
const VIDRADO: Rgb = [0x5a, 0x46, 0x66]
const FULIGEM: Rgb = [0x3c, 0x36, 0x40]

/**
 * As cinco placas e a poça (a última), em px a partir do meio do pote, sem giro. A poça fica junto do bico, onde o
 * último derrame quebrou a crosta. Nenhuma placa fica presa no meio: com uma placa cercada pelas outras, a crosta tinha
 * cara de bola de couro.
 */
const SEMENTES: readonly Ponto[] = [
  [-22, -14],
  [-12, 26],
  [6, -24],
  [12, 14],
  [-31, 9],
  [28, -2],
]
const POCA = SEMENTES.length - 1
/** O quanto cada placa é mais clara ou mais escura que a crosta (cada uma assentou de um jeito). */
const TOM_DAS_PLACAS = [1.04, 0.9, 1.1, 0.95, 0.86] as const

/** O gancho largado na borra: o cabo em T, a haste e a volta da ponta (px a partir do meio do pote, sem giro). */
const GANCHO: readonly Ponto[] = [
  [-24, -16],
  [10, 9],
  [14.4, 9.2],
  [17.6, 12],
  [17.8, 16.2],
  [14.8, 19],
  [10.8, 18.6],
]
const CABO_DO_GANCHO: readonly [Ponto, Ponto] = [
  [-21, -20.2],
  [-27, -11.8],
]
const RAIO_DO_GANCHO = 2.6

/** Para onde a luz vem, na planta da tela (comprimento 1), e quanto a sombra anda por px de altura. */
const RUMO_DA_LUZ: Ponto = [-0.79, -0.61]
const SOMBRA_POR_ALTURA: Ponto = [1, 0.774]

function misturar(s: Float32Array, a: Rgb, b: Rgb, t: number): void {
  for (let c = 0; c < 3; c += 1) s[c] = a[c] + (b[c] - a[c]) * t
}

/** A distância de (x, y) ao trecho de a a b e o lado (de -1 a 1, de través) em que ele está. */
function aoTrecho(x: number, y: number, a: Ponto, b: Ponto): { readonly d: number; readonly nx: number; readonly ny: number; readonly lado: number } {
  const [vx, vy] = [b[0] - a[0], b[1] - a[1]]
  const l2 = vx * vx + vy * vy
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / l2))
  const [dx, dy] = [x - a[0] - vx * t, y - a[1] - vy * t]
  const l = Math.sqrt(l2)
  return { d: Math.hypot(dx, dy), nx: -vy / l, ny: vx / l, lado: (dx * -vy + dy * vx) / l }
}

/** O que mora na boca, já no lugar da tela (px do protótipo, a partir do meio do pote). */
interface Mapa {
  readonly gancho: readonly Ponto[]
  readonly cabo: readonly [Ponto, Ponto]
  /** Os trechos do gancho (o cabo primeiro) e a caixa dele com folga para a sombra. */
  readonly trechos: readonly (readonly [Ponto, Ponto])[]
  readonly caixa: readonly [number, number, number, number]
  /** Um passo para a luz, no objeto sem giro: o ruído é lido no objeto, e a luz, na tela. */
  readonly paraALuz: Ponto
}

function mapaNaTela(q: Cadinho): Mapa {
  const girar = (p: Ponto): Ponto => naTela(q.quartos, p[0], p[1])
  const pontos = GANCHO.map(girar)
  const cabo: readonly [Ponto, Ponto] = [girar(CABO_DO_GANCHO[0]), girar(CABO_DO_GANCHO[1])]
  const trechos: (readonly [Ponto, Ponto])[] = [cabo]
  for (let i = 1; i < pontos.length; i += 1) trechos.push([pontos[i - 1], pontos[i]])
  const todos = [...pontos, ...cabo]
  const folga = RAIO_DO_GANCHO + 4
  return {
    gancho: pontos,
    cabo,
    trechos,
    caixa: [Math.min(...todos.map((p) => p[0])) - folga, Math.min(...todos.map((p) => p[1])) - folga, Math.max(...todos.map((p) => p[0])) + folga, Math.max(...todos.map((p) => p[1])) + folga],
    paraALuz: naTela((4 - q.quartos) % 4, RUMO_DA_LUZ[0] * 1.4, RUMO_DA_LUZ[1] * 1.4),
  }
}

/**
 * O metal com a crosta, num ponto da superfície (ox, oy no objeto sem giro; r do eixo). As células são achadas num chão
 * entortado pelo ruído (assim nenhuma beira sai reta), e a luz da beira caída de cada placa é contada na tela.
 */
function metalComCrosta(s: Float32Array, q: Cadinho, ox: number, oy: number, r: number): void {
  const wx = ox + 10 * ruido(ox * 0.05 + 1.3, oy * 0.05)
  const wy = oy + 10 * ruido(ox * 0.05 + 7.7, oy * 0.05 - 3.1)
  let d1 = 1e9
  let d2 = 1e9
  let i1 = 0
  for (let i = 0; i < SEMENTES.length; i += 1) {
    const d = Math.hypot(wx - SEMENTES[i][0], wy - SEMENTES[i][1])
    if (d < d1) {
      d2 = d1
      d1 = d
      i1 = i
    } else if (d < d2) d2 = d
  }
  // A fenda abre e fecha ao longo dela; o vão junto da parede também.
  const largura = 0.9 + 1.9 * degrau(-0.35, 0.45, ruido(ox * 0.055 + 4, oy * 0.055))
  const daFenda = (d2 - d1) / 2 - largura
  const [ux0, uy0] = r > 1e-3 ? [ox / r, oy / r] : [1, 0]
  const folga = 3.2 + 3 * degrau(-0.4, 0.5, ruido(ux0 * 2.6 + 7, uy0 * 2.6))
  const daBeira = RAIO_DA_BOCA - folga - r
  // Quanto se está dentro da placa (px): perto de zero, a beira dela.
  const naPlaca = i1 === POCA ? -1 : Math.min(daFenda, daBeira)
  if (naPlaca <= 0) {
    // O metal: claro no meio da poça e da fenda, fosco junto da placa, avermelhado junto da parede.
    const fundo = i1 === POCA ? Math.min((d2 - d1) / 2, -daBeira) : -naPlaca
    // Âmbar escuro na fenda toda; o claro é só um fio no meio dela (na poça, o miolo).
    misturar(s, AMBAR_FOSCO, AMBAR, degrau(0, 1.3, fundo))
    const fio = i1 === POCA ? degrau(4, 11, fundo) : degrau(largura - 0.55, largura - 0.12, fundo)
    puxar(s, AMBAR_CLARO, 0.7 * fio * (0.75 + 0.35 * ruido(ox * 0.21, oy * 0.21)))
    puxar(s, BEIRA_VERMELHA, 0.75 * degrau(RAIO_DA_BOCA - 5.5, RAIO_DA_BOCA - 0.5, r))
    // O anel junto do aro (~0,06 casa), em vermelho-brasa contido: separa a beira do âmbar (era do laranja das fendas).
    const anel = degrau(RAIO_DA_BOCA - ANEL_DA_BOCA - 0.6, RAIO_DA_BOCA - ANEL_DA_BOCA + 0.4, r)
    puxar(s, ANEL_BRASA, 0.92 * anel)
    // O corpo da fenda brilha pouco (lê como o âmbar escuro); quem acende é o fio do meio. O anel quase não acende.
    s[4] = (0.08 * degrau(0, 1.3, fundo) + 0.4 * fio) * (1 - 0.8 * anel)
    return
  }
  // A placa: cinza áspera, com a beira caída para fora (clara do lado da luz) e avermelhada de calor.
  const pelaBeira = daBeira < daFenda
  const [vx, vy] = pelaBeira ? [ux0, uy0] : [wx - SEMENTES[i1][0], wy - SEMENTES[i1][1]]
  const [tx, ty] = naTela(q.quartos, vx, vy)
  const l = Math.max(1e-3, Math.hypot(tx, ty))
  const caida = 1 - degrau(0, 3, naPlaca)
  const grao = ruido(ox * 0.19 + i1 * 9, oy * 0.19)
  const mancha = ruido(ox * 0.07 + 5, oy * 0.07 - i1 * 4)
  misturar(s, CROSTA, CROSTA_CLARA, degrau(-0.15, 0.6, grao) * 0.36)
  clarear(s, TOM_DAS_PLACAS[i1] * (1 + 0.16 * mancha) + 0.5 * caida * ((RUMO_DA_LUZ[0] * tx + RUMO_DA_LUZ[1] * ty) / l))
  // As rugas da crosta que esfriou: riscos escuros curtos e tortos, só em parte de cada placa (em toda ela viravam curva de nível).
  const ondeEnruga = degrau(0.15, 0.55, ruido(ox * 0.05 + 2 + i1 * 5, oy * 0.05 - 6))
  clarear(s, 1 - 0.16 * ondeEnruga * degrau(0.06, 0.02, Math.abs(ruido(ox * 0.13 + i1 * 3, oy * 0.13 + 8))))
  puxar(s, CROSTA_QUENTE, 0.65 * degrau(3.6, 0, naPlaca))
  s[4] = 0.25 * degrau(1.6, 0, naPlaca)
}

/** A borra fria no fundo do pote vazio, com os calombos, as veias, a ferrugem e o vidrado roxo. */
function borraFria(s: Float32Array, m: Mapa, ox: number, oy: number, r: number): void {
  const altura = (a: number, b: number): number => 0.55 * ruido(a * 0.15, b * 0.15) + ruido(a * 0.05 + 3, b * 0.05)
  const h = altura(ox, oy)
  const relevo = h - altura(ox + m.paraALuz[0], oy + m.paraALuz[1])
  misturar(s, BORRA, BORRA_CLARA, degrau(-0.2, 0.7, h) * 0.45)
  clarear(s, 1 + Math.max(-0.35, Math.min(0.35, relevo * 1.4)))
  const veia = Math.abs(ruido(ox * 0.09 + 11, oy * 0.09))
  clarear(s, 1 - 0.25 * degrau(0.05, 0.01, veia))
  puxar(s, VIDRADO, 0.55 * degrau(0.32, 0.5, ruido(ox * 0.11 - 4, oy * 0.11 + 2)))
  const ferrugem = degrau(0.22, 0.55, ruido(ox * 0.045 + 7, oy * 0.045))
  if (ferrugem > 0.02) enferrujar(s, 0.5 * ferrugem, 0.6, 0.3)
  // A borra subiu e grudou na parede: um anel mais claro junto dela.
  puxar(s, BORRA_CLARA, 0.35 * degrau(RAIO_DA_BOCA - 5, RAIO_DA_BOCA - 1, r))
  // A escória: uma placa torta de âmbar apagado, com a beira comida.
  const e = MANCHA_DE_ESCORIA
  const naEscoria = Math.hypot(ox - e.x + 0.5 * (oy - e.y), (oy - e.y) * 1.7) / e.r + 0.6 * ruido(ox * 0.2 + 5, oy * 0.2 - 3)
  puxar(s, ESCORIA, 0.78 * degrau(1.02, 0.8, naEscoria))
}

/** O gancho largado em cima da borra, com a sombra dele (x, y na tela). */
function gancho(s: Float32Array, q: Cadinho, m: Mapa, x: number, y: number): void {
  if (x < m.caixa[0] || y < m.caixa[1] || x > m.caixa[2] || y > m.caixa[3]) return
  let perto = { d: 1e9, nx: 0, ny: 1, lado: 0 }
  let sombra = 1e9
  for (const [a, b] of m.trechos) {
    const t = aoTrecho(x, y, a, b)
    if (t.d < perto.d) perto = t
    sombra = Math.min(sombra, aoTrecho(x - 2.6, y - 2, a, b).d)
  }
  if (sombra < RAIO_DO_GANCHO + 2) clarear(s, 1 - 0.5 * degrau(RAIO_DO_GANCHO + 1.6, RAIO_DO_GANCHO - 0.6, sombra))
  if (perto.d > RAIO_DO_GANCHO) return
  const t = Math.max(-1, Math.min(1, perto.lado / RAIO_DO_GANCHO))
  const alto = Math.sqrt(1 - t * t)
  const direta = (-0.62 * perto.nx - 0.48 * perto.ny) * t + 0.62 * alto
  pintarTom(q.ferro, direta, s)
  puxar(s, GANCHO_CLARO, 0.45)
  puxar(s, q.ferro.faixa, 0.45 * Math.exp(-((t + 0.45) ** 2) / 0.05))
  const velha = degrau(0, 0.4, ruido(x * 0.2, y * 0.2))
  if (velha > 0.02) enferrujar(s, 0.55 * velha, 0.55, direta)
  clarear(s, degrau(RAIO_DO_GANCHO + 0.2, RAIO_DO_GANCHO - 0.7, perto.d) * 0.25 + 0.75)
}

/** A parede de dentro, do lado de trás (só na 3/4): `x` na planta da tela e a altura `z` (px do protótipo). */
function paredeDeDentro(s: Float32Array, q: Cadinho, x: number, z: number): void {
  const lado = Math.max(-1, Math.min(1, x / RAIO_DA_BOCA))
  const fundo = Math.sqrt(1 - lado * lado)
  const direta = 0.62 * lado - 0.48 * fundo + 0.3
  pintarTom(q.escuro, direta, s)
  puxar(s, FULIGEM, 0.45)
  // Em volta da parede (px); cada giro muda a sorte dos escorridos, que não precisam girar junto.
  const ao = Math.asin(lado) * RAIO_DA_BOCA + q.quartos * 41
  // Os escorridos de metal que respingou e endureceu, da beira para baixo, e a marca de até onde o metal chegava.
  puxar(s, BORRA_CLARA, 0.4 * degrau(0.28, 0.5, ruido(ao * 0.17, z * 0.012 + 2)) * degrau(NIVEL.vazio, NIVEL.vazio + 18, z))
  const marca = PE_DA_BOCA - 2 + 1.6 * ruido(ao * 0.09, 1.3)
  clarear(s, 1 - 0.4 * degrau(2.6, 0.6, Math.abs(z - marca)))
  puxar(s, BORRA_CLARA, 0.3 * degrau(2.2, 0.4, Math.abs(z - marca + 2.6)))
  clarear(s, 0.72 + 0.28 * degrau(NIVEL.vazio, PE_DA_BOCA, z))
}

/** O miolo do pote, dentro da beira: o metal (ou a borra e o gancho) e, na 3/4, a parede de dentro. */
export function interior(q: Cadinho, olhar: Olhar): PecaNaVista {
  const { k, versao } = q
  const nivel = NIVEL[versao]
  const m = mapaNaTela(q)
  const R = RAIO_DA_BOCA
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  // A sombra da beira: quanto mais fundo o que está embaixo, mais longe ela cai e mais se espalha.
  const h = ALTO_DA_BEIRA - nivel
  const espalha = 1.6 + h * 0.06
  return {
    forma: elipse(cx, cy - olhar * PE_DA_BOCA * k, R * k, R * k),
    mat: q.mat,
    o: {
      bisel: 0,
      contorno: 0.24,
      metal: 0,
      semente: 69100,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = (X - cx) / k
        let y = (Y - cy) / k
        if (olhar === 1) {
          const meia = Math.sqrt(Math.max(0, R * R - x * x))
          const z = -y - meia
          if (z > nivel) {
            paredeDeDentro(s, q, x, z)
            assentar(s)
            s[3] = 0
            return
          }
          y += nivel
        }
        const [ox, oy] = noObjeto(q, x * k, y * k)
        const r = Math.hypot(x, y)
        const sombra = degrau(R - espalha, R + espalha, Math.hypot(x - h * SOMBRA_POR_ALTURA[0], y - h * SOMBRA_POR_ALTURA[1]))
        if (versao === 'cheio') {
          s[4] = 0
          metalComCrosta(s, q, ox, oy, r)
          clarear(s, 1 - (s[4] > 0.5 ? 0.18 : 0.42) * sombra)
        } else {
          borraFria(s, m, ox, oy, r)
          gancho(s, q, m, x, y)
          clarear(s, 1 - 0.3 * sombra)
          assentar(s)
        }
        // A cor já sai pronta: a luz do material não clareia o metal nem a borra.
        s[3] = 0
      },
    },
  }
}
