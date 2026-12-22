/**
 * AS VERSÕES DO TAPETE RASGADO (22/12/2026). O mesmo pano velho (`tapeteRasgado.ts`), estragado de quatro jeitos:
 *
 * - RETANGULAR (a de sempre): o canto comido, dois rombos e uma mordida.
 * - REDONDO: o disco com uma fatia arrancada, dois rombos e a franja que sobrou em tufos. É sempre um círculo, do
 *   tamanho do lado menor da pegada: oval, ele lia como outro tapete.
 * - PASSADEIRA PARTIDA: a passadeira rasgada ao meio, com os dois pedaços fora de esquadro e o piso no vão. O vão tem
 *   sempre o mesmo tamanho: quem estica são os pedaços.
 * - PONTA QUEIMADA: a ponta da direita comida pelo fogo, com a beira tostada, os furos de brasa e a fuligem no piso.
 */
import { misturar, type Rgb } from '../../../ruido'
import { caixa, elipse, type Caixa, type Forma } from '../formas'
import { ruido, type Textura } from '../motor'
import type { MontarMovel } from '../contexto'
import { cobre, tingir } from '../tapete'
import { assentarPano, escuroDoPano, formaGuardada, PASSO_DA_FRANJA, pintarFranja, VOLTA } from '../apoioDosTapetes'
import { BEIRA_DO_TRAPO, corDoFiapo, FILETES_VELHOS, FOLGA_DO_FIAPO, porFiapos, porPanoVelho, rasgar, texDoPanoVelho, tonsApagados, type PanoVelho, type Rombo } from '../tapeteRasgado'
import type { VersoesDesenhadas } from '.'

// ---------- redondo ----------

const FRANJA_VELHA = 6
/** Até onde, para dentro da beira antiga, o risquinho da franja continua (px): a beira roída o descobre. */
const RAIZ_DA_FRANJA = 5

const montarRedondo: MontarMovel = (c, cena) => {
  const raio = Math.min(c.hw, c.hh) - FRANJA_VELHA
  const fora = raio + FRANJA_VELHA
  const beira = elipse(0, 0, raio, raio)
  const tons = tonsApagados(c.m.tecido.rgb)
  const rombos: readonly Rombo[] = [
    // Longe um do outro e de tamanhos bem diferentes: dois rombos iguais em cima da mordida viravam uma cara.
    { x: raio * 0.86, y: -raio * 0.42, rx: raio * 0.5, ry: raio * 0.3, giro: -0.5 },
    { x: -raio * 0.3, y: raio * 0.36, rx: raio * 0.25, ry: raio * 0.15, giro: -0.4 },
    { x: -raio * 0.52, y: -raio * 0.8, rx: raio * 0.16, ry: raio * 0.24, giro: 0.6 },
    { x: raio * 0.36, y: raio * 0.62, rx: raio * 0.09, ry: raio * 0.07, giro: 0 },
  ]
  const corpo = rasgar(beira, rombos, 5)
  cena.corDoPiso = escuroDoPano(tons.campo)
  // A franja que sobrou, em tufos: onde o disco foi mordido ela foi junto.
  const voltas = Math.round((VOLTA * raio) / PASSO_DA_FRANJA)
  const franja: Textura = (_u, _v, x, y, _p, s, S) => {
    const daRaiz = Math.hypot(x, y) - raio + RAIZ_DA_FRANJA
    const ang = Math.atan2(y, x)
    pintarFranja(s, daRaiz, (ang / VOLTA) * voltas * PASSO_DA_FRANJA, FRANJA_VELHA + RAIZ_DA_FRANJA, voltas, 9, S)
    const dentro = 1 - (RAIZ_DA_FRANJA + 2) / raio
    const sobrou = ruido(Math.cos(ang) * 2.6 + 3, Math.sin(ang) * 2.6 + 8) + 0.16
    if (daRaiz < 0 || sobrou < 0 || corpo.d(x * dentro, y * dentro) > 0) s[5] = 0
  }
  cena.partes.push(c.peca(elipse(0, 0, fora, fora), { classe: 'liso', rgb: tons.franja }, { bisel: 0, contorno: 0, textura: franja }))
  porFiapos(c, cena, { corpo, beira, ate: beira, cor: corDoFiapo(tons), atravessam: 0.24, semente: 4 })
  porPanoVelho(c, cena, {
    corpo,
    beira,
    tons,
    filetes: [{ a: 6, meia: 0.8, forca: 0.85 }, { a: 9.2, meia: 0.5, forca: 0.6 }],
    vincos: [
      { x: raio * 0.3, y: raio * 0.36, rumo: -0.6, comprimento: raio * 1.1, largura: 3.2, forca: 0.24 },
      { x: -raio * 0.45, y: -raio * 0.42, rumo: 0.7, comprimento: raio * 0.9, largura: 2.8, forca: 0.18 },
    ],
    nodoas: [{ x: raio * 0.3, y: raio * 0.2, r: raio * 0.25, forca: 0.24 }],
    desbotado: [-raio * 0.05, -raio * 0.1, raio * 0.6, raio * 0.5],
  })
}

// ---------- passadeira partida ----------

/** O vão entre os dois pedaços (px) e quanto cada um gira (radianos). */
const VAO = 15
const GIROS: readonly [number, number] = [-0.03, 0.062]
/** A faixa clara de cada lado comprido (px da beira). */
const FAIXA_DE = 6
const FAIXA_ATE = 12.5

const montarPassadeiraPartida: MontarMovel = (c, cena) => {
  const deitado = c.w >= c.h
  const L = (deitado ? c.hw : c.hh) - FOLGA_DO_FIAPO - 1
  const M = (deitado ? c.hh : c.hw) - FOLGA_DO_FIAPO - 3.5
  const tons = tonsApagados(c.m.tecido.rgb)
  cena.corDoPiso = escuroDoPano(tons.campo)
  const claro = misturar(tons.campo, tons.fio, 0.85)
  for (const [i, sinal] of [-1, 1].entries()) {
    const co = Math.cos(GIROS[i])
    const si = Math.sin(GIROS[i])
    const desvio = sinal * 1.6
    // Só a metade dele: a conta de um pedaço não anda pelo outro.
    const metade: Caixa = deitado
      ? [sinal < 0 ? -c.hw : -VAO, -c.hh, sinal < 0 ? VAO : c.hw, c.hh]
      : [-c.hw, sinal < 0 ? -c.hh : -VAO, c.hw, sinal < 0 ? VAO : c.hh]
    const pegada = caixa(...metade)
    // O pedaço no eixo dele: `u` ao comprido, `v` de través, já desfeito o giro.
    const noPedaco = (x: number, y: number): readonly [number, number] => {
      const p = deitado ? x : y
      const q = (deitado ? y : x) - desvio
      return [p * co + q * si, -p * si + q * co]
    }
    const beira: Forma = {
      b: pegada.b,
      d(x, y) {
        const [u, v] = noPedaco(x, y)
        return Math.max(Math.abs(u) - L, Math.abs(v) - M)
      },
    }
    // O rasgo sobe de través, em diagonal, com degraus grandes: pano parte ao longo do fio.
    const cortado: Forma = {
      b: pegada.b,
      d(x, y) {
        const [u, v] = noPedaco(x, y)
        const degrau = ruido(v * 0.13 + 4, 2.5) * 13 + ruido(v * 0.5, 8.5) * 5
        return Math.max(beira.d(x, y), VAO / 2 - sinal * (u - v * 0.16 - degrau * (sinal > 0 ? 1 : 0.8)))
      },
    }
    const rombos: readonly Rombo[] = sinal < 0
      ? [{ x: deitado ? -L * 0.5 : M * 0.42, y: deitado ? M * 0.42 : -L * 0.5, rx: 9.5, ry: 6.3, giro: -0.7 }]
      : [{ x: deitado ? L + 2 : M * 0.8, y: deitado ? M * 0.8 : L + 2, rx: 15, ry: 11, giro: 0.7 }]
    const corpo = rasgar(cortado, rombos, 6 + i * 5)
    porFiapos(c, cena, { corpo, beira, ate: pegada, cor: corDoFiapo(tons), atravessam: 0.1, semente: 5 + i })
    const velho: PanoVelho = {
      corpo,
      beira,
      tons,
      filetes: [],
      vincos: deitado
        ? [{ x: sinal * L * 0.5, y: M * 0.2, rumo: 1.1, comprimento: M * 1.7, largura: 3.2, forca: 0.24 }]
        : [{ x: M * 0.2, y: sinal * L * 0.5, rumo: 0.4, comprimento: M * 1.7, largura: 3.2, forca: 0.24 }],
      nodoas: [{ x: deitado ? sinal * L * 0.46 : -M * 0.3, y: deitado ? -M * 0.3 : sinal * L * 0.46, r: 13, forca: 0.24 }],
      desbotado: deitado ? [sinal * L * 0.5, 0, L * 0.5, M * 0.45] : [0, sinal * L * 0.5, M * 0.45, L * 0.5],
    }
    const pano = texDoPanoVelho(velho)
    const textura: Textura = (u0, v0, x, y, p, s, S) => {
      const [u, v] = noPedaco(x, y)
      const doLado = M - Math.abs(v)
      const inteira = Math.min(1, Math.max(0, (ruido(u * 0.09 + 5, v * 0.09) + 0.3) * 5))
      tingir(s, claro, cobre(Math.max(FAIXA_DE - doLado, doLado - FAIXA_ATE), S) * inteira)
      tingir(s, tons.fundo, cobre(Math.abs(doLado - (FAIXA_DE + FAIXA_ATE) / 2) - 0.6, S) * 0.6 * inteira)
      pano(u0, v0, x, y, p, s, S)
    }
    assentarPano(cena, corpo)
    cena.partes.push(c.peca(corpo, { classe: 'liso', rgb: tons.campo }, { ...BEIRA_DO_TRAPO, textura }))
  }
}

// ---------- ponta queimada ----------

/** Do lado queimado, quanto do pano o fogo levou, em média (px), e as larguras do carvão, do tostado e do chamuscado. */
const COMIDO_PELO_FOGO = 25
const CARVAO = 2.6
const TOSTADO = 8
const CHAMUSCADO = 21
const COR_DO_CARVAO: Rgb = [70, 51, 42]
const COR_DO_TOSTADO: Rgb = [104, 70, 45]
const COR_DO_CHAMUSCADO: Rgb = [146, 106, 66]
const COR_DA_CINZA: Rgb = [150, 138, 126]
/** Até onde a fuligem mancha o piso além da linha do fogo (px). */
const ALCANCE_DA_FULIGEM = 24

/** Abaixo desta largura (px) o fogo levou menos: no tapete pequeno não sobrava pano. */
const LARGURA_INTEIRA = 134
/** A grade da linha do fogo (px): a língua mais fina tem seis, e o corpo a mede de novo mais miúdo. */
const PASSO_DO_FOGO = 0.9
/** Os furos de brasa, em px a partir da ponta queimada e em fração da meia altura. */
const FUROS: readonly (readonly [number, number, number])[] = [
  [51, -0.36, 4.6],
  [43, 0.42, 3.4],
  [63, 0.16, 2.6],
]

const montarPontaQueimada: MontarMovel = (c, cena) => {
  const a = c.hw - FOLGA_DO_FIAPO
  const b = c.hh - FOLGA_DO_FIAPO
  const beira = caixa(-a, -b, a, b, 2)
  const tons = tonsApagados(c.m.tecido.rgb)
  // A linha do fogo: línguas largas e recortes redondos, que é como o pano queima. Positiva onde já não há pano.
  const k = Math.min(1, c.w / LARGURA_INTEIRA)
  const fogo = (x: number, y: number): number => x - (a - k * (COMIDO_PELO_FOGO - ruido(y * 0.055 + 3, 1.5) * 34 + Math.abs(ruido(y * 0.17 + 9, x * 0.05)) * 13))
  const furos = FUROS.map(([dx, fy, r]) => [a - dx * k, fy * b, r * k] as const)
  // Quanto falta, a partir do ponto, até a beira queimada mais perto (px).
  const ateOFogo = formaGuardada({
    b: beira.b,
    d(x, y) {
      let d = fogo(x, y)
      const torto = ruido(x * 0.3, y * 0.3) * 2
      for (const [fx, fy, r] of furos) d = Math.max(d, r + torto - Math.hypot(x - fx, y - fy))
      return d
    },
  }, PASSO_DO_FOGO)
  const comRasgos = rasgar(beira, [
    { x: -a * 0.6, y: b + 3, rx: 11, ry: 8, giro: 0 },
    { x: -a * 0.38, y: -b * 0.3, rx: 7.5, ry: 5.5, giro: 0.6 },
  ], 8)
  const corpo = formaGuardada({ b: beira.b, d: (x, y) => Math.max(comRasgos.d(x, y), ateOFogo.d(x, y)) })
  cena.corDoPiso = [100, 72, 54]
  // A fuligem no piso acompanha a linha do fogo e rareia para fora, sem beira.
  const fuligem = caixa(a - COMIDO_PELO_FOGO - 22, -c.hh, c.hw, c.hh, 10)
  const texFuligem: Textura = (_u, _v, x, y, _p, s) => {
    const t = Math.max(0, fogo(x, y)) / ALCANCE_DA_FULIGEM
    const daBeira = Math.min(1, Math.max(0, (c.hh - Math.abs(y)) / 9)) * Math.min(1, Math.max(0, (c.hw - x) / 7))
    s[5] = Math.exp(-t * t * 2.2) * daBeira * Math.min(1, Math.max(0, 0.72 + ruido(x * 0.17, y * 0.17 + 4) * 0.7 + ruido(x * 0.5, y * 0.5) * 0.4))
  }
  cena.partes.push(c.peca(fuligem, { classe: 'liso', rgb: [72, 56, 47] }, { bisel: 0, contorno: 0, alfa: 0.5, textura: texFuligem }))
  // O fio solto também queimou: nenhum passa da linha do fogo.
  const pegada = caixa(-c.hw, -c.hh, c.hw, c.hh)
  porFiapos(c, cena, { corpo: comRasgos, beira, ate: { b: pegada.b, d: (x, y) => Math.max(pegada.d(x, y), ateOFogo.d(x, y) + 4) }, cor: corDoFiapo(tons), atravessam: 0.24, semente: 3 })
  const velho: PanoVelho = {
    corpo,
    beira,
    tons,
    filetes: FILETES_VELHOS,
    vincos: [
      { x: -a * 0.3, y: b * 0.45, rumo: -0.5, comprimento: 62, largura: 3.4, forca: 0.22 },
      { x: a * 0.2, y: -b * 0.5, rumo: 0.8, comprimento: 46, largura: 2.8, forca: 0.18 },
    ],
    nodoas: [{ x: -a * 0.5, y: b * 0.36, r: 13, forca: 0.24 }],
    desbotado: [-a * 0.2, 0, a * 0.5, b * 0.5],
  }
  const pano = texDoPanoVelho(velho)
  const textura: Textura = (u, v, x, y, p, s, S) => {
    pano(u, v, x, y, p, s, S)
    const t = -ateOFogo.d(x, y) + ruido(x * 0.24, y * 0.24 + 2) * 5
    if (t >= CHAMUSCADO) return
    tingir(s, COR_DO_CHAMUSCADO, 0.55 * Math.min(1, (CHAMUSCADO - t) / 9))
    tingir(s, COR_DO_TOSTADO, 0.85 * Math.min(1, Math.max(0, (TOSTADO - t) / 4)))
    const carvao = Math.min(1, Math.max(0, (CARVAO - t) / 1.6))
    tingir(s, COR_DO_CARVAO, carvao)
    // A cinza que ainda não caiu: um fio claro e falhado rente ao fogo.
    tingir(s, COR_DA_CINZA, Math.max(0, 1 - Math.abs(t - 0.9) / 0.9) * Math.min(1, Math.max(0, ruido(x * 0.35 + 8, y * 0.35) * 5)) * 0.7)
  }
  assentarPano(cena, corpo)
  cena.partes.push(c.peca(corpo, { classe: 'liso', rgb: tons.campo }, { ...BEIRA_DO_TRAPO, textura }))
}

export const versoesDoTapeteRasgado: VersoesDesenhadas = {
  redondo: montarRedondo,
  passadeiraPartida: montarPassadeiraPartida,
  pontaQueimada: montarPontaQueimada,
}
