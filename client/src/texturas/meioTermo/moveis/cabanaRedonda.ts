/**
 * CABANA REDONDA VISTA DE CIMA (22/12/2026, item 16 do goal), 4 x 4 casas: só o telhado aparece, um cone de tábuas curtas que
 * saem do meio em três camadas. Para a choupana do mato, o posto do bandido e a casa do pântano; a ferramenta Telhado vai até
 * oito lados e corre a tábua reta, e esta é a redonda, em leque.
 *
 * Como lê a 25% de zoom: um sol de madeira, claro em cima à esquerda e escuro do outro lado, com o aro de ferro no meio. Cada
 * tábua é um plano só, com o tom da ponta do cone para onde ela cai: é a troca seca de uma tábua para a outra que faz o leque.
 * Com a luz correndo macia pela volta, o cone lia como um prato torneado.
 *
 * As camadas são uma peça só: o pixel desce da camada de cima para a de baixo até achar tábua, e a ponta desigual de cada uma
 * faz a sombra na de baixo.
 */
import { hash, limitar01, misturar, rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { poligono, type Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import { levada } from './apoioDosCaixotes'
import { liso, luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { disco } from './apoioDasReferencias'
import { porTom } from './apoioDaRuinaDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { arcoDePedra, discoArrastado, luzDaQueda, novoPonto, porBico, porSombraAlta, redonda, texturaDaCinta, tonsDe, VOLTA } from './apoioDasTorresECabana'
import type { TonsDaPedra } from './pedraPartida'

/** O lado do desenho (px): as 4 casas da pegada. */
export const LADO_DA_CABANA = 224
/** A altura em casas, para a sombra. */
export const ALTURA_DA_CABANA = 1.6
/** O escuro da madeira velha na sombra: o piso de luz da cena. */
export const ESCURO_DA_CABANA = rgb('#4d3f34')
/** A tábua trocada há pouco, no meio das velhas. */
const NOVA: TonsDaPedra = [rgb('#6b4d33'), rgb('#8d6644'), rgb('#b98f63')]

/** Uma camada de tábuas: até onde a ponta vai, a largura da tábua ali e quanto as pontas desencontram (px). */
export interface Camada {
  readonly raio: number
  readonly largura: number
  readonly desigual: number
}

export interface Leque {
  /** De cima para baixo. */
  readonly camadas: readonly Camada[]
  readonly luz: Ponto
  readonly tons: TonsDaPedra
  readonly sem: number
  /** Quanto de neve há no rumo (vx, vy), a `r` px do bico e a `doDegrau` px de onde a camada de cima acaba (px; negativo = sem neve). */
  readonly neve?: (camada: number, vx: number, vy: number, r: number, doDegrau: number) => number
}

interface TabuaDoLeque {
  readonly tom: number
  readonly ponta: number
  readonly vies: number
  readonly nova: number
  /** O rumo da beira de `ao` menor olha tanto assim para a luz; a outra beira olha o contrário. */
  readonly beira: number
  readonly olha: number
}

const ALTO_DA_NEVE = rgb('#e2e8ec')
const BEIRA_DA_NEVE = rgb('#a3b3c6')
const SOMBRA_DO_MONTE = 3.6

/** O leque de tábuas: três sortes de risco (o veio, a fresta e a ponta serrada) e a sombra da camada de cima. */
export function texturaDoLeque(o: Leque): Textura {
  const planta = redonda()
  const p = novoPonto()
  // A água de trás é escura, mas cada tábua dela ainda se vê: com o ganho das pedras o cone ficava metade preto.
  const cai = luzDaQueda(0.75, 1.35)
  const [lx, ly] = o.luz
  const camadas = o.camadas.map((k, j) => {
    const n = Math.round((VOLTA * k.raio) / k.largura)
    const h = (i: number, q: number): number => hash(((i % n) + n) % n, o.sem + j * 41 + q, 4861)
    const beiras = Array.from({ length: n + 1 }, (_, i) => ((i + (h(i, 1) - 0.5) * 0.42) / n) * VOLTA)
    const tabuas = Array.from({ length: n }, (_, i): TabuaDoLeque => {
      const meio = (beiras[i] + beiras[i + 1]) / 2
      const olha = Math.cos(meio) * lx + Math.sin(meio) * ly
      return {
        tom: 0.22 - 0.07 * j + cai(olha) + (h(i, 2) - 0.5) * 0.6,
        ponta: k.raio + (h(i, 3) - 0.62) * k.desigual,
        vies: (h(i, 4) - 0.5) * 5,
        nova: h(i, 5) < 0.1 ? 0.66 : 0,
        beira: Math.sin(meio) * lx - Math.cos(meio) * ly,
        olha,
      }
    })
    return { ...k, n, beiras, tabuas }
  })
  return (_u, _v, x, y, _p, s, escala) => {
    planta.ler(x, y, p)
    const r = p.desce
    let resta = 1
    let tom = 0
    let nova = 0
    let sombra = 0
    let neve = -99
    let naNeve = 0
    for (let j = 0; j < camadas.length; j += 1) {
      const k = camadas[j]
      let ao = p.ao
      if (ao < k.beiras[0]) ao += VOLTA
      let i = Math.min(k.n - 1, Math.max(0, Math.floor((ao / VOLTA) * k.n)))
      if (ao < k.beiras[i]) i -= 1
      else if (i < k.n - 1 && ao >= k.beiras[i + 1]) i += 1
      if (i < 0) i = 0
      const t = k.tabuas[i]
      const a0 = (ao - k.beiras[i]) * r
      const a1 = (k.beiras[i + 1] - ao) * r
      const q = a0 / (a0 + a1 || 1)
      const ponta = t.ponta + t.vies * (q - 0.5) + 2 * ruido(ao * k.raio * 0.5 + j * 31, i * 3.7)
      const cobre = limitar01((ponta - r) * escala + 0.5)
      if (cobre > 0) {
        const de = (q - 0.5) * (a0 + a1)
        let aqui = t.tom + 0.95 * ruido(de * 0.5 + i * 7.3 + j * 31, r * 0.034 + i * 3.1) + 0.6 * ruido(de * 1.6 + i * 5.1, r * 0.08 + j * 9)
        if (a0 < 1.5) aqui += t.beira * 1.5 * (1 - a0 / 1.5)
        if (a1 < 1.5) aqui -= t.beira * 1.5 * (1 - a1 / 1.5)
        const fresta = a0 < a1 ? a0 : a1
        if (fresta < 0.7) aqui -= 1.1 * (1 - fresta / 0.7)
        if (ponta - r < 2) aqui += (0.5 + 0.3 * Math.max(0, t.olha)) * (1 - (ponta - r) / 2)
        // Dois pregos perto da ponta de cada tábua.
        const noPrego = Math.abs(Math.abs(q - 0.5) - 0.24) * (a0 + a1)
        const doPrego = Math.sqrt(noPrego * noPrego + (r - ponta + 5.5) * (r - ponta + 5.5))
        if (doPrego < 1.3) aqui -= 0.95 * limitar01((1 - doPrego) * escala + 0.5)
        aqui -= sombra
        const peso = cobre * resta
        tom += aqui * peso
        nova += t.nova * peso
        if (o.neve !== undefined && cobre > 0.5) {
          neve = o.neve(j, p.nx, p.ny, r, j === 0 ? r : r - camadas[j - 1].raio)
          naNeve = sombra
        }
        resta -= peso
        if (cobre >= 1) break
      }
      const daPonta = r - ponta
      const larga = 8 - 3.4 * t.olha
      sombra = daPonta < larga ? (1.05 + 0.25 * t.olha) * (1 - Math.max(0, daPonta) / larga) : 0
    }
    if (resta >= 1) {
      s[5] = 0
      return
    }
    const cheio = 1 - resta
    porTom(s, o.tons, tom / cheio, 1)
    if (nova > 0) {
      const r0 = s[0]
      const g0 = s[1]
      const b0 = s[2]
      porTom(s, NOVA, tom / cheio, 1)
      const k = 1 - nova / cheio
      s[0] += (r0 - s[0]) * k
      s[1] += (g0 - s[1]) * k
      s[2] += (b0 - s[2]) * k
    }
    s[3] += 0.12 * ruido(x * 0.06 + o.sem, y * 0.06)
    if (neve > -SOMBRA_DO_MONTE) {
      const cobre = limitar01(neve * escala * 0.7 + 0.5)
      const olha = p.nx * lx + p.ny * ly
      tingir(s, ALTO_DA_NEVE, cobre)
      // O monte tem grossura: a beira dele é azulada, faz sombra na tábua e leva a do degrau de cima. Chapado, lia como furo.
      s[3] = s[3] * (1 - cobre) - 0.34 * (1 - cobre) * limitar01(1 + neve / SOMBRA_DO_MONTE) - 0.16 * cobre * naNeve
      tingir(s, BEIRA_DA_NEVE, cobre * limitar01(0.26 - 0.55 * olha + 0.8 * limitar01(1 - neve / 4.4)))
    }
    s[5] = cheio
    semEstourar(s)
  }
}

/** O pardo que o sol e a chuva dão à tábua de telhado, seja qual for a madeira. */
const DO_TEMPO = rgb('#7a5b40')
/** A madeira do mestre em três tons, puxada para esse pardo: a velha do programa é cinza, e a cabana inteira lia como ardósia. */
export const madeiraDaCabana = (c: ContextoDoMovel): TonsDaPedra => tonsDe({ ...c.m.madeira, rgb: misturar(c.m.madeira.rgb, DO_TEMPO, 0.56) }, [0.58, 0.95, 1.36], 214)
export const ferroDaCabana = (c: ContextoDoMovel): TonsDaPedra => tonsDe(c.m.ferragens, [0.66, 1.24, 2.05], 210)

/** Uma estaca deitada para fora: a ponta serrada (a do engradado, por baixo do beiral) ou aparada em bico, com o corte claro. */
export interface Estaca {
  readonly de: number
  readonly ate: number
  readonly ang: number
  readonly meia: number
  /** O comprimento do bico (px); 0 = serrada. */
  readonly bico: number
  readonly sem: number
}

export function porEstaca(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, q: Estaca, projeta?: number): void {
  const L = q.ate - q.de
  const m = q.meia
  const lugar = { x: Math.cos(q.ang) * q.de, y: Math.sin(q.ang) * q.de, ang: q.ang }
  const desvio = (hash(q.sem, 1, 4871) - 0.5) * m * 0.5
  const forma = levada(q.bico > 0 ? poligono([[0, -m], [L - q.bico, -m], [L, desvio], [L - q.bico, m], [0, m]]) : poligono([[0, -m], [L, -m * 0.94], [L, m * 0.94], [0, m]]), lugar)
  const [lx, ly] = luzNaCoisa(c.giro, q.ang)
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const tom = 0.1 + (hash(q.sem, 2, 4871) - 0.5) * 0.5
  cena.partes.push(
    c.peca(forma, liso(tons[1]), {
      bisel: 0,
      contorno: 0.22,
      semente: q.sem % 997,
      projeta: projeta === undefined ? undefined : { dist: projeta, forca: 0.4, suave: 1.6 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const dx = x - lugar.x
        const dy = y - lugar.y
        const px = dx * co + dy * si
        const py = dy * co - dx * si
        // Um pau roliço: a luz corre de través; no bico, dois cortes de facão de cor nova.
        const volta = (py / m) * 1.25
        let t = tom + 2.1 * (volta * ly) + 0.25 * lx + 0.6 * ruido(px * 0.06 + q.sem, py * 0.8) + 0.3 * ruido(px * 0.2, py * 1.9 + q.sem)
        const noBico = limitar01((px - L + q.bico + 0.9 * ruido(py * 0.8, q.sem)) * escala + 0.5)
        if (q.bico > 0 && noBico > 0) {
          const doCorte = 0.25 + (py > desvio * 0.6 ? 1 : -1) * 1.05 * ly + 0.3 * ruido(px * 0.3, py * 0.9)
          porTom(s, tons, t, 1)
          const r0 = s[0]
          const g0 = s[1]
          const b0 = s[2]
          porTom(s, CORTE, doCorte, 1)
          s[0] = r0 + (s[0] - r0) * noBico
          s[1] = g0 + (s[1] - g0) * noBico
          s[2] = b0 + (s[2] - b0) * noBico
        } else {
          if (q.bico === 0 && L - px < 1.8) t += 0.5
          porTom(s, tons, t, 1)
        }
        semEstourar(s)
      },
    }),
  )
}

/** O corte novo do facão na ponta da estaca. */
const CORTE: TonsDaPedra = [rgb('#7f5f3c'), rgb('#b08c5c'), rgb('#d8bd8c')]

/** O que muda de uma cabana de tábuas para a outra. */
export interface CabanaDeTabuas {
  readonly camadas: readonly Camada[]
  readonly sem: number
  readonly neve?: Leque['neve']
}

/** A sombra e o contato do telhado. */
export function sombraDaCabana(c: ContextoDoMovel, cena: Cena, raio: number): void {
  cena.corDoPiso = ESCURO_DA_CABANA
  const alto = ALTURA_DA_CABANA * 56
  porSombraAlta(cena, disco(0, 0, raio), discoArrastado(c.giro, 0, 0, raio, alto), alto, 4.5, 0.24, 0.34)
}

/** O engradado: as pontas dos paus que saem por baixo do beiral, como dentes de engrenagem. */
export function porEngradado(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, quantas: number, ate: number): void {
  for (let i = 0; i < quantas; i += 1) {
    const h = (k: number): number => hash(i, k, 4881) - 0.5
    porEstaca(c, cena, tons, { de: ate - 26, ate: ate - 0.6 + h(1) * 2.4 - 1.2, ang: ((i + 0.5 + h(2) * 0.24) / quantas) * VOLTA, meia: 4.7 + h(3) * 0.8, bico: 0, sem: 70 + i })
  }
}

export function porCabanaDeTabuas(c: ContextoDoMovel, cena: Cena, q: CabanaDeTabuas): void {
  const tons = madeiraDaCabana(c)
  const ferro = ferroDaCabana(c)
  const beira = q.camadas[q.camadas.length - 1].raio
  sombraDaCabana(c, cena, beira - 1)
  porEngradado(c, cena, tons, 26, 112)
  cena.partes.push(
    c.peca(disco(0, 0, beira + 5), c.m.madeira, {
      bisel: 0,
      contorno: 0,
      tabua: 0,
      semente: 3,
      projeta: { dist: 5, forca: 0.5, suave: 2 },
      textura: texturaDoLeque({ camadas: q.camadas, luz: luzNaCoisa(c.giro, 0), tons, sem: q.sem, neve: q.neve }),
    }),
  )
  const aro = q.camadas[1].raio - 15
  cena.partes.push(
    c.peca(arcoDePedra(0, 0, aro - 3.2, aro + 3.2, 0, VOLTA), liso(ferro[1]), { bisel: 0, contorno: 0.2, semente: 31, projeta: { dist: 1.8, forca: 0.42, suave: 1.1 }, textura: texturaDaCinta(c.giro, ferro, redonda(), [aro - 3.2, aro + 3.2], (VOLTA * aro) / 14) }),
  )
  porBico(c, cena, ferro, 0, 0, 11)
}

const DE_PARTIDA: CabanaDeTabuas = {
  sem: 5,
  camadas: [{ raio: 43, largura: 18, desigual: 9 }, { raio: 75, largura: 19.5, desigual: 11 }, { raio: 103, largura: 19, desigual: 11 }],
}

export const montarCabanaRedonda: MontarMovel = (c, cena) => noTamanho(c, cena, [LADO_DA_CABANA, LADO_DA_CABANA], (nova) => porCabanaDeTabuas(c, nova, DE_PARTIDA))
