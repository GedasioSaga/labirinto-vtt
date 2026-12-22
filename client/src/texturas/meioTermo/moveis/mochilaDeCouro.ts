/**
 * MOCHILA DE COURO (22/12/2026, item 16 do goal, família "Pólvora, caixa e mochila", 0,7 x 0,8 casa): a mochila de
 * viagem largada no chão. Fica ao lado da barraca, da cama da estalagem ou do corpo caído, e diz que alguém dormiu ali.
 *
 * A 25% de zoom sobram três faixas: o caramelo claro da aba, o escuro do couro embaixo dela e o rolo cinza de través no
 * pé. O ROLO é que a separa de um baú ou de uma bolsa de sela, e por isso ele sai mais largo que a mochila dos dois lados.
 * De perto, quem diz mochila são as tiras de ombro sobrando em volta e as duas correias com fivela.
 *
 * O volume é um estofo só (`almofada` e `relevo`, dos fardos): a aba segue o mesmo morro do corpo, um nada mais alta. O
 * chanfro do motor não serve aqui, ele deixava a mochila chata como uma pasta.
 *
 * Aqui ficam a mochila FECHADA (o desenho de partida) e as partes que as outras versões reusam
 * (`versoes/mochilaDeCouroVersoes.ts`). Material: `pano` (as listras da coberta e o pano que sai dela). O couro, o latão
 * e a lã cinza são fixos.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, dentroDe, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type Projecao } from './motor'
import { levada, porNoLugar, sombraNoChao, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { almofada, relevo, semEstourar, vala, type Altura, type FormaCheia } from './apoioDosFardosSacosEVasos'
import { aoLongo, correia, costurar, COURO, COURO_ESCURO, curva, ESCURO_DO_COURO, fivelaDeCorreia, graoDoCouro } from './apoioDaPolvoraCaixaEMochila'

/** A medida em que a mochila é desenhada (px do protótipo) e a altura dela, em casas. */
const PEGADA_DA_MOCHILA: Ponto = [39.2, 44.8]
export const ALTURA_DA_MOCHILA = 0.25

export function naMochila(c: ContextoDoMovel, cena: Cena, desenhar: (alvo: Cena) => void): void {
  noTamanho(c, cena, PEGADA_DA_MOCHILA, (alvo) => {
    alvo.corDoPiso = ESCURO_DO_COURO
    desenhar(alvo)
  })
}

// ---------- o corpo ----------

/** O estofo da mochila cheia (px). */
export const ESTOFO_DA_MOCHILA = 8.5

export interface Bolsa extends Lugar {
  readonly a: number
  readonly b: number
  readonly alto: number
  readonly sem: number
  readonly cor?: Rgb
  readonly tom?: number
  /** O que afunda ou ergue o couro além do estofo: a dobra, a boca frouxa. */
  readonly amassa?: Altura
  readonly projeta?: Projecao
}

export interface BolsaPronta {
  readonly por: Por
  readonly cheia: FormaCheia
  /** O alto do couro em cada ponto, no referencial da bolsa. */
  readonly cume: Altura
}

/** A luz do couro: ele aguenta mais claro que o pano, e é do clarão que vem o volume. */
const LUZ_DO_COURO = { teto: 0.34, piso: 0.4, alto: 0.24, forca: 0.95 } as const

/** Uma bolsa de couro estofada: o corpo da mochila, o bolso, a bolsa pequena. */
export function bolsa(c: ContextoDoMovel, cena: Cena, q: Bolsa): BolsaPronta {
  const { a, b, alto, sem } = q
  const por = porNoLugar(c, cena, q)
  const cheia = almofada(a, b, { quina: 0.94, torta: 0.045, sem })
  const cume: Altura = (px, py) => alto * cheia.estofo(px, py) + (q.amassa?.(px, py) ?? 0)
  const grao = graoDoCouro(sem)
  const luz = relevo(luzNaCoisa(c.giro, q.ang), (px, py) => cume(px, py) + ruido(px * 0.13 + sem, py * 0.13) * 1.3, { ...LUZ_DO_COURO, topo: alto })
  por(cheia.forma, liso(q.cor ?? COURO), {
    tabua: 0,
    bisel: 0,
    contorno: 0.24,
    tom: q.tom ?? 0.94,
    semente: sem,
    projeta: q.projeta,
    textura: noLugar(q, (px, py, s, escala) => {
      grao(px, py, s, escala)
      luz(px, py, s, escala)
    }),
  })
  return { por, cheia, cume }
}

// ---------- a aba ----------

/** O clarão do couro lustrado no alto da aba: a força e os raios (px). */
const LUSTRE = 0.25
const RAIOS_DO_LUSTRE: Ponto = [8.5, 4.2]

export interface Aba {
  readonly pontos: readonly Ponto[]
  readonly sem: number
  /** O meio do clarão, antes de ele andar para o lado da luz. */
  readonly lustre: Ponto
  readonly cor?: Rgb
  readonly tom?: number
}

/** O quanto a costura corre para dentro da beira da aba (px). */
const RECUO_DA_COSTURA = 2

/** A aba por cima da bolsa: a mesma ladeira, um couro mais alta, com a costura clara em volta e o lustre no alto. */
export function aba(c: ContextoDoMovel, lugar: Lugar, { por, cume }: BolsaPronta, q: Aba): Forma {
  const { pontos, sem } = q
  const forma = poligono(curva(pontos, 4, true))
  const [cx, cy] = pontos.reduce<Ponto>(([x, y], p) => [x + p[0] / pontos.length, y + p[1] / pontos.length], [0, 0])
  const dentro = pontos.map(([x, y]): Ponto => {
    const l = Math.hypot(x - cx, y - cy)
    return [x - ((x - cx) / l) * RECUO_DA_COSTURA, y - ((y - cy) / l) * RECUO_DA_COSTURA]
  })
  const medir = aoLongo(curva(dentro, 4, true), true)
  const direcao = luzNaCoisa(c.giro, lugar.ang)
  const grao = graoDoCouro(sem)
  const luz = relevo(direcao, (px, py) => cume(px, py) + ruido(px * 0.11 + sem, py * 0.11) * 1.5, { ...LUZ_DO_COURO, topo: ESTOFO_DA_MOCHILA })
  const [lx, ly] = [q.lustre[0] + direcao[0] * 5, q.lustre[1] + direcao[1] * 5]
  por(forma, liso(q.cor ?? COURO), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.24,
    tom: q.tom ?? 1.08,
    semente: sem,
    projeta: { dist: 1.7, forca: 0.42, suave: 0.9 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      grao(px, py, s, escala)
      s[3] += LUSTRE * Math.exp(-(((px - lx) / RAIOS_DO_LUSTRE[0]) ** 2) - ((py - ly) / RAIOS_DO_LUSTRE[1]) ** 2)
      luz(px, py, s, escala)
      costurar(s, medir(px, py), escala)
    }),
  })
  return forma
}

// ---------- a coberta enrolada ----------

/** A lã cinza-clara da coberta. */
const LA_DA_COBERTA: Rgb = [0xb7, 0xb1, 0xa4]

export interface Coberta extends Lugar {
  /** Meio comprimento e raio (px). */
  readonly a: number
  readonly r: number
  readonly topo: number
  readonly listra: Rgb
  /** Onde cada correia aperta, ao comprido (px). */
  readonly amarras: readonly number[]
  readonly sem: number
}

/** Voltas do caracol e o quanto a ponta do rolo vira para quem olha (px). */
const VOLTAS_DO_CARACOL = 2.5
const PONTA_VIRADA = 2.7

/** O rolo de coberta: as listras dão a volta nele, a correia o aperta e as voltas aparecem na ponta. */
export function cobertaEnrolada(c: ContextoDoMovel, cena: Cena, q: Coberta): void {
  const { a, r, listra, amarras, sem } = q
  const por = porNoLugar(c, cena, q)
  const luz = luzNaCoisa(c.giro, q.ang)
  const aperto = (px: number): number => amarras.reduce((soma, x) => soma + vala(px - x, 2.3), 0)
  const reto = caixa(-a, -r, a, r, r * 0.4)
  const forma: Forma = { b: reto.b, d: (x, y) => reto.d(x, y) + r * 0.13 * aperto(x) }
  sombraNoChao(cena, levada(forma, q), q.topo, true)
  /** A luz do rolo no ponto: a volta do cilindro e a ladeira da correia que o aperta. */
  const daVolta = (px: number, py: number): number => claridade(luz, -(aperto(px + 0.4) - aperto(px)) * r * 0.5, inclinacaoDoRolo(py / r) * 0.74)
  por(forma, liso(LA_DA_COBERTA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.22,
    semente: sem,
    textura: noLugar(q, (px, py, s, escala) => {
      for (const lado of [-1, 1]) {
        const fora = a - lado * px
        tingir(s, listra, 0.88 * Math.max(traco(fora - 5.8, 1.7, escala), traco(fora - 9.3, 0.8, escala)))
      }
      const beirada = py - r * 0.36 - ruido(px * 0.16 + sem, 3) * 1.2
      s[3] += daVolta(px, py) + ruido(px * 0.5 + sem, py * 0.5) * 0.09 + Math.sin(px * 2.4 + py * 0.7) * 0.016 - 0.3 * traco(beirada, 0.42, escala) + 0.07 * traco(beirada + 0.9, 0.4, escala)
      semEstourar(s)
    }),
  })
  // O caracol, na ponta que vira para quem olha.
  const cx = a - PONTA_VIRADA * 0.72
  por(elipse(cx, 0, PONTA_VIRADA, r * 0.95), liso(LA_DA_COBERTA), {
    tabua: 0,
    bisel: 0.6,
    contorno: 0.26,
    tom: 0.94,
    semente: sem + 1,
    textura: noLugar(q, (px, py, s, escala) => {
      const [u, v] = [(px - cx) / PONTA_VIRADA, py / (r * 0.95)]
      const volta = Math.hypot(u, v) * VOLTAS_DO_CARACOL - Math.atan2(v, u) / (Math.PI * 2)
      const longe = (Math.abs(volta - Math.round(volta)) / VOLTAS_DO_CARACOL) * r
      s[3] += 0.03 - 0.52 * traco(longe, 0.42, escala)
      tingir(s, listra, 0.5 * traco(Math.hypot(u, v) - 0.72, 0.14, 1 / 0.14))
      semEstourar(s)
    }),
  })
  // As correias dão a volta no rolo e pegam a mesma luz dele.
  for (const x of amarras) {
    por(dentroDe(caixa(x - 1.4, -r - 1, x + 1.4, r + 1), { b: forma.b, d: (px, py) => forma.d(px, py) - 0.4 }), liso(COURO_ESCURO), {
      tabua: 0,
      bisel: 0.5,
      contorno: 0.24,
      semente: sem + 2,
      projeta: { dist: 0.8, forca: 0.36, suave: 0.6 },
      textura: noLugar(q, (px, py, s) => { s[3] += 0.08 + 1.1 * claridade(luz, 0, inclinacaoDoRolo(py / (r + 0.4)) * 0.7) + ruido(px * 0.5, py * 0.4 + sem) * 0.12 }),
    })
  }
}

// ---------- as tiras ----------

/** As duas tiras de ombro, largadas em volta do corpo, e a alça de mão no alto. */
export function tirasDeOmbro(c: ContextoDoMovel, cena: Cena, lugar: Lugar, k = 1): void {
  const por = porNoLugar(c, cena, lugar)
  const tiras: readonly (readonly Ponto[])[] = [
    [[-5, -16], [-11.8, -18.6], [-17, -14.4], [-17.6, -6.6], [-13, 0.6]],
    [[5, -16], [12.2, -18.2], [17.4, -13], [17.2, -5.4], [13, 1.4]],
  ]
  tiras.forEach((pontos, i) => {
    const volta = curva(pontos.map(([x, y]): Ponto => [x * k, y * k]), 5)
    cena.sombras.push({ forma: levada(poligono(volta), lugar), z: 2, forca: 0.2, suave: 1.2 })
    correia(c, por, lugar, { pontos: volta, m: 1.75 * k, sem: 1700 + i })
  })
  correia(c, por, lugar, { pontos: curva([[-4.4, -15], [-3.7, -18.1], [0, -19.1], [3.7, -18.1], [4.4, -15]].map(([x, y]): Ponto => [x * k, y * k]), 4), m: 1.2 * k, sem: 1703 })
}

/** A volta da aba fechada (px, em volta do meio do corpo). */
const ABA_FECHADA: readonly Ponto[] = [[-13, -13.2], [-9, -15.6], [0, -16.2], [9.2, -15.6], [13.2, -13], [14.2, -5], [13.6, 2.6], [9.6, 6.4], [0.2, 7.4], [-9.6, 6.6], [-13.7, 2.8], [-14.2, -5]]

export const montarMochilaDeCouro: MontarMovel = (c, cena) => {
  naMochila(c, cena, (alvo) => {
    const lugar: Lugar = { x: 0, y: -2, ang: 0 }
    tirasDeOmbro(c, alvo, lugar)
    cobertaEnrolada(c, alvo, { x: 0.2, y: 15.8, ang: -0.02, a: 18.7, r: 5.7, topo: 9, listra: c.m.pano.rgb, amarras: [-9.4, 8.6], sem: 1710 })
    for (const lado of [-1, 1]) {
      const onde: Lugar = { x: lado * 14.2, y: 3, ang: lado * 0.05 }
      const bolso = bolsa(c, alvo, { ...onde, a: 4.2, b: 6.6, alto: 4.4, tom: lado < 0 ? 0.86 : 1, sem: 1720 + lado, projeta: { dist: 1.6, forca: 0.34, suave: 1 } })
      correia(c, bolso.por, onde, { pontos: [[-3.9, -1.8], [3.9, -1.8]], m: 0.8, sobre: bolso.cume, sem: 1722 })
    }
    const cheia = bolsa(c, alvo, { ...lugar, a: 14.6, b: 15.8, alto: ESTOFO_DA_MOCHILA, tom: 0.92, sem: 1730, projeta: { dist: 2.8, forca: 0.44, suave: 1.6 } })
    sombraNoChao(alvo, levada(cheia.cheia.forma, lugar), c.g * ALTURA_DA_MOCHILA, true)
    // O bolso da frente, meio coberto pela aba.
    bolsa(c, alvo, { x: 0, y: lugar.y + 8.6, ang: 0, a: 9.4, b: 5, alto: 3.4, tom: 0.9, sem: 1740, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
    aba(c, lugar, cheia, { pontos: ABA_FECHADA, sem: 1750, lustre: [0.6, -5.4] })
    for (const x of [-6.3, 6.5]) {
      correia(c, cheia.por, lugar, { pontos: [[x, -4.6], [x * 1.01, 3], [x * 1.02, 11.6]], m: 1.75, sobre: cheia.cume, sem: 1760 })
      fivelaDeCorreia(cheia.por, x * 1.02, 8.6, 1.75, 1762)
    }
  })
}
