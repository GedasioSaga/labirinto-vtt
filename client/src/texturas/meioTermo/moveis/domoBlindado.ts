/**
 * DOMO BLINDADO (14/12/2026): a calota de chapa em gomos que a torreta em domo (`torretaEmDomo.ts`) e o torreão com
 * canhão (`torreaoComCanhao.ts`) dividem: o casco, a FENDA de onde saem os canos, a tampa do alto, a escotilha e os
 * próprios canos. Não é um objeto: não tem registro nem ficha.
 *
 * A calota é meio elipsoide deitado numa base, e a conta é uma só para as duas vistas: de cima (olhar 0) e na 3/4
 * (olhar 1, em que um ponto a `z` px do chão aparece `z` px mais para cima). `olharOCasco` acha que ponto da chapa
 * aparece em cada ponto da tela; a junta, o amassado e a ferrugem são desenhados no casco e saem no lugar certo nas duas
 * vistas e nos quatro giros. A luz cai sempre de cima à esquerda da tela. Quem entrega as duas vistas ao programa é
 * `montarNasDuasVistas` (`tubosEmDuasVistas.ts`), e os canos são os trechos de lá.
 *
 * O desenho é feito em unidades do tamanho de partida (56 por casa) e escala inteiro por `k`. O referencial do domo é o
 * rumo dos canos: `ao` = para a frente, `a` = de través, a contar do meio dele.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { cadeia, capsula, caixa, elipse, elipseGirada, poligono, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { contornoDaCorrente, LUZ, luzDoTrecho, noTrecho, novoPontoVisto, olharOTubo, REBATIDA, secaoNaTela, uniaoDe, type Olhar, type PecaNaVista, type Trecho } from './tubosEmDuasVistas'

// ---------- a bancada ----------

/** Onde as peças de uma vista vão sendo postas, de baixo para cima; `k` = px do protótipo por unidade do desenho. */
export interface Bancada {
  readonly k: number
  readonly pecas: PecaNaVista[]
}

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO_DA_FORJA }

/** Põe uma peça pintada na bancada; as medidas das opções também são do desenho. */
export function por({ k, pecas }: Bancada, forma: Forma, pintura: Pintura, o: PecaNaVista['o'] = {}): void {
  pecas.push({
    forma: naEscala(forma, k),
    mat: TELA,
    o: {
      tabua: 0,
      contorno: 0.24,
      ...o,
      bisel: (o.bisel ?? 0) * k,
      suave: (o.suave ?? 0) * k,
      projeta: o.projeta === undefined ? undefined : { dist: o.projeta.dist * k, forca: o.projeta.forca, suave: (o.projeta.suave ?? 1) * k },
      textura: (_u, _v, x, y, p, s) => pintura(x / k, y / k, s, p),
    },
  })
}

/** O disco de raio `r`: o mesmo da elipse, com uma raiz só (são as formas maiores da cena). */
export function disco(cx: number, cy: number, r: number): Forma {
  return { b: [cx - r, cy - r, cx + r, cy + r], d: (x, y) => modulo(x - cx, y - cy) - r }
}

/**
 * A parede de pé de um corpo redondo na 3/4, só a meia-volta que olha para quem vê: do centro do alto (`deCima`) ao do pé
 * (`deBaixo`). A outra metade fica sempre debaixo do alto do corpo.
 */
export function paredeRedonda(cx: number, deCima: number, deBaixo: number, r: number): Forma {
  return {
    b: [cx - r, deCima - 1, cx + r, deBaixo + r],
    d(x, y) {
      const px = x < cx ? cx - x : x - cx
      return y > deBaixo ? modulo(px, y - deBaixo) - r : px - r
    },
  }
}

// ---------- o domo ----------

/** A abertura de onde saem os canos: um vão retangular aberto para a frente e para o alto, com a soleira na frente. */
export interface Fenda {
  /** Onde fica a parede do fundo e onde começa a soleira, para a frente do meio do domo. */
  readonly de: number
  readonly soleira: number
  /** Meia largura, de través. */
  readonly meia: number
  /** A altura do chão do vão e a da soleira. */
  readonly zFundo: number
  readonly zSoleira: number
}

/** Um referencial deitado na tela: o meio e o rumo dos canos, e de onde se olha. */
export interface Rumo {
  readonly olhar: Olhar
  readonly cx: number
  readonly cy: number
  readonly ux: number
  readonly uy: number
}

export interface Domo extends Rumo {
  /** A altura em que a calota assenta, o raio e quanto ela sobe. */
  readonly base: number
  readonly raio: number
  readonly alto: number
  readonly fenda: Fenda
}

/** O ponto do casco achado por `olharOCasco` (um só, reescrito a cada ponto). `z` = do chão. */
const CASCO = { z: 0, ao: 0, a: 0 }

/** Prepara o olhar sobre a calota inteira, sem o vão: fora da silhueta vale o ponto da beira mais perto. */
function olharOCasco(d: Domo): (X: number, Y: number) => void {
  const { olhar, cx, cy, ux, uy, base } = d
  const A = 1 / (d.raio * d.raio)
  const P = olhar * A + 1 / (d.alto * d.alto)
  return (X, Y) => {
    const x = X - cx
    const y0 = Y - cy + olhar * base
    const q = olhar * y0 * A
    const disc = q * q - P * ((x * x + y0 * y0) * A - 1)
    let z = ((disc > 0 ? Math.sqrt(disc) : 0) - q) / P
    if (z < 0) z = 0
    const y = y0 + olhar * z
    CASCO.z = base + z
    CASCO.ao = x * ux + y * uy
    CASCO.a = y * ux - x * uy
  }
}

/** A altura do casco (do chão) por cima do ponto (ao, a). */
export function tetoDoCasco(d: Domo, ao: number, a: number): number {
  return d.base + d.alto * Math.sqrt(Math.max(0, 1 - (ao * ao + a * a) / (d.raio * d.raio)))
}

/** Até onde vai a beira dos lados do vão: o ponto em que a chapa desce à altura da soleira. */
function fimDaBeira(d: Domo): number {
  const { soleira, meia, zSoleira } = d.fenda
  const sobe = (zSoleira - d.base) / d.alto
  return Math.max(soleira, Math.sqrt(Math.max(0, d.raio * d.raio * (1 - sobe * sobe) - meia * meia)))
}

/** Onde aparece na tela o ponto (ao, a) do domo à altura `z`. */
export function doDomoNaTela(d: Rumo, ao: number, a: number, z: number): Ponto {
  return [d.cx + d.ux * ao - d.uy * a, d.cy + d.uy * ao + d.ux * a - d.olhar * z]
}

/** A silhueta da calota na tela: um disco de cima; na 3/4, meia elipse alta em cima da meia-volta da base. */
export function silhuetaDaCalota(d: Domo): Forma {
  const meio = d.cy - d.olhar * d.base
  const deBaixo = disco(d.cx, meio, d.raio)
  if (d.olhar === 0) return deBaixo
  const alta = modulo(d.raio, d.alto)
  const deCima = elipse(d.cx, meio, d.raio, alta)
  return { b: [d.cx - d.raio, meio - alta, d.cx + d.raio, meio + d.raio], d: (x, y) => (y < meio ? deCima.d(x, y) : deBaixo.d(x, y)) }
}

/** Quantos px o ponto de `CASCO` está para dentro do vão (negativo = está na chapa). */
function dentroDoVao(f: Fenda): number {
  const { ao, a, z } = CASCO
  let d = ao - f.de
  const deLado = f.meia - (a < 0 ? -a : a)
  if (deLado < d) d = deLado
  const sobe = z - f.zSoleira
  return sobe < d ? sobe : d
}

// ---------- a chapa ----------

/** A pintura velha: quanto a cor do material perde para o cinza da própria luz, e a tinta da ruína por cima. */
const CINZA_DA_PINTURA = 0.34
const TINTA_DA_PINTURA: Rgb = [0.92, 0.86, 0.87]
const FUNDO_DA_PINTURA = 0.14
/** O vermelho leva uma tinta mais fria que as outras cores: com a delas, o vinho saía tijolo. */
const TINTA_DO_VERMELHO: Rgb = [0.9, 0.81, 0.94]
/** A cor é vermelha de todo quando o vermelho passa dos outros dois canais por tanto. */
const VERMELHO_CHEIO = 50

/**
 * Os tons da chapa pintada com a cor `cor` (a de um tecido): o azul sai ardósia, o vinho e o musgo saem apagados.
 * `fundura` menor que 1 = uma tinta mais escura.
 */
export function tonsDaPintura(cor: Rgb, fundura = 1): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const vermelho = passoSuave(0, VERMELHO_CHEIO, cor[0] - Math.max(cor[1], cor[2]))
  const velha = (i: 0 | 1 | 2): number => (cor[i] + (cinza - cor[i]) * CINZA_DA_PINTURA) * fundura
  const tinta = (i: 0 | 1 | 2): number => TINTA_DA_PINTURA[i] + (TINTA_DO_VERMELHO[i] - TINTA_DA_PINTURA[i]) * vermelho
  return tonsDe([velha(0), velha(1), velha(2)], [tinta(0), tinta(1), tinta(2)], FUNDO_DA_PINTURA)
}

/** Quanto o gomo é chato de través: 0 = a calota lisa, 1 = oito faces planas. */
const GOMO_CHATO = 0.66
const MEIA_JUNTA = 1.5
const LARGURA_DO_LABIO = 2.6
/** A moldura da fenda: a largura da tira de chapa grossa e o rebaixo em volta dela. */
const MOLDURA = 4.6
const REBAIXO_DA_MOLDURA = 1.6
/** O brilho: o meio-caminho entre a luz e o olho, em cada vista. */
const BRILHO: readonly (readonly [number, number, number])[] = [
  [-0.344, -0.267, 0.9],
  [-0.418, 0.153, 0.895],
]

/** Uma mossa de estilhaço no casco: onde, o raio e a força. */
export type Mossa = readonly [ao: number, a: number, raio: number]

export interface ChapaDoDomo {
  readonly tons: EscalaDeTons
  readonly gomos: number
  readonly semente: number
  readonly mossas: readonly Mossa[]
  /** A sombra que o casco faz em volta dele: a distância (px) e a força. */
  readonly sombra: { readonly dist: number; readonly forca: number }
  /** O raio da tampa do alto: as juntas param nela e a ferrugem nasce debaixo dela. */
  readonly tampa: number
  /** Quanto a tinta ainda brilha (1 = a chapa polida). */
  readonly brilho: number
}

/** A chapa pintada do casco: os gomos, as juntas, a moldura da fenda, as mossas e a ferrugem que desce do alto. */
function pinturaDoCasco(d: Domo, c: ChapaDoDomo): Pintura {
  const ver = olharOCasco(d)
  const { fenda, ux, uy, base, raio, alto } = d
  const passo = (Math.PI * 2) / c.gomos
  const meioPasso = passo / 2
  const A = 1 / (raio * raio)
  const B = 1 / (alto * alto)
  const noRumo = (v: readonly [number, number, number]): readonly [number, number, number] => [v[0] * ux + v[1] * uy, v[1] * ux - v[0] * uy, v[2]]
  const luz = noRumo(LUZ)
  const brilho = noRumo(BRILHO[d.olhar])
  const volta = noRumo(REBATIDA)
  const [claro, vivo] = [0.2 * c.brilho, 0.3 * c.brilho]
  return (X, Y, s, p) => {
    ver(X, Y)
    const { ao, a } = CASCO
    const z = CASCO.z - base
    const r = modulo(ao, a)
    const angulo = Math.atan2(a, ao)
    const volteado = Math.round(angulo / passo)
    const meio = volteado * passo
    const desvio = angulo - meio
    // O gomo de trás é um só dos dois lados da meia-volta.
    const gomo = (volteado + c.gomos) % c.gomos
    const cm = Math.cos(meio)
    const sm = Math.sin(meio)
    // A normal: a da calota, puxada de través para a do meio do gomo.
    const rr = r > 0.01 ? r : 0.01
    const hao = (ao / rr) * (1 - GOMO_CHATO) + cm * GOMO_CHATO
    const ha = (a / rr) * (1 - GOMO_CHATO) + sm * GOMO_CHATO
    const h = r * A
    const v = z * B
    const n = 1 / Math.sqrt((hao * hao + ha * ha) * h * h + v * v + 1e-12)
    const direta = (hao * h * luz[0] + ha * h * luz[1] + v * luz[2]) * n
    const noBrilho = (hao * h * brilho[0] + ha * h * brilho[1] + v * brilho[2]) * n
    const rebatida = (hao * h * volta[0] + ha * h * volta[1] + v * volta[2]) * n
    // O lugar na chapa: de través no gomo e descendo da tampa até a base.
    const desce = modulo(r, alto - z)
    const deTraves = desvio * 46 + gomo * 61
    let t = 0.045 + 0.36 * passoSuave(-0.12, 1, direta) + claro * passoSuave(0.82, 0.96, noBrilho) + vivo * passoSuave(0.925, 0.985, noBrilho)
    if (rebatida > 0) t += 0.09 * rebatida
    t += (hash(gomo + 20, c.semente, 7) - 0.5) * 0.09
    t += batida(r * Math.sin(desvio) * 1.1 + gomo * 47, desce, p) * (0.5 + t * 0.9)

    // A moldura: a tira de chapa grossa em volta do vão, com o rebaixo por fora.
    const atras = fenda.de - ao
    const aoLado = (a < 0 ? -a : a) - fenda.meia
    const daFenda = atras > 0 ? (aoLado > 0 ? modulo(atras, aoLado) : atras) : aoLado
    // Abaixo da soleira ela morre na chapa do beiço.
    const sobe = passoSuave(fenda.zSoleira - 3, fenda.zSoleira + 4, CASCO.z)
    const naMoldura = daFenda > 0 && daFenda < MOLDURA && sobe > 0
    if (naMoldura) {
      // Uma chapa só, por cima dos gomos: mais apagada que eles na luz e mais clara na sombra.
      t += (0.15 - t * 0.5) * sobe
      // A quina de fora, virada para longe do vão: clara do lado da luz, escura do outro; e o risco em que ela assenta.
      const rumo = atras > aoLado ? -luz[0] : a < 0 ? -luz[1] : luz[1]
      t += (passoSuave(MOLDURA - 2.1, MOLDURA - 0.9, daFenda) * 0.24 * rumo - passoSuave(MOLDURA - 0.9, MOLDURA - 0.2, daFenda) * (0.12 + 0.22 * Math.max(0, rumo))) * sobe
    } else if (daFenda >= MOLDURA && daFenda < MOLDURA + REBAIXO_DA_MOLDURA) {
      t -= 0.17 * sobe * (1 - (daFenda - MOLDURA) / REBAIXO_DA_MOLDURA)
    }

    // A junta entre dois gomos: o risco fundo e o lábio da chapa, aceso do lado que olha para a luz.
    const daJunta = r * Math.sin(meioPasso - (desvio < 0 ? -desvio : desvio))
    if (!naMoldura && daJunta < MEIA_JUNTA + LARGURA_DO_LABIO) {
      const longeDoAlto = passoSuave(c.tampa - 2, c.tampa + 7, r)
      const onde = meio + (desvio < 0 ? -meioPasso : meioPasso)
      const rumo = (-Math.sin(onde) * luz[0] + Math.cos(onde) * luz[1]) * (desvio < 0 ? -1 : 1)
      if (daJunta < MEIA_JUNTA) t -= (0.1 + t * 0.55) * (1 - (daJunta * daJunta) / (MEIA_JUNTA * MEIA_JUNTA)) * longeDoAlto
      const labio = 1 - Math.abs(daJunta - MEIA_JUNTA) / LARGURA_DO_LABIO
      if (labio > 0) t += rumo * (rumo > 0 ? 0.17 : 0.1) * labio * longeDoAlto * (0.7 + ruido(desce * 0.11 + p.su, gomo * 3.1) * 1.1)
    }

    for (const [mao, ma, tamanho] of c.mossas) {
      const dx = (ao - mao) / tamanho
      const dy = (a - ma) / tamanho
      if (dx < -2 || dx > 2 || dy < -2 || dy > 2) continue
      const longe = modulo(dx, dy * 1.2) + ruido(ao * 0.23 + p.su, a * 0.23 + p.sv) * 0.6
      if (longe > 1.35) continue
      // O lado do fundo virado para a luz clareia; a beira contra ela escurece.
      const tomba = -(dx * luz[0] + dy * luz[1])
      t += tomba * 0.3 * passoSuave(1.35, 0.75, longe) - 0.1 * passoSuave(0.8, 0.1, longe)
    }
    // O pé da calota, encostado na base, não vê o céu.
    if (z < 9) t -= 0.13 * (1 - z / 9) * (0.4 + t)
    tingir(s, c.tons, t)

    // A ferrugem nasce debaixo da tampa e no pé da chapa, e desce com a água, em línguas.
    const doAlto = (1 - (desce - c.tampa) / 34) * (0.5 + 0.5 * hash(gomo + 3, c.semente, 11))
    const doPe = passoSuave(raio * 0.86, raio * 1.14, desce) * 0.72
    const daJuntaMolhada = daJunta < 5 ? 0.42 * (1 - daJunta / 5) * passoSuave(20, 50, desce) : 0
    sujar(s, FERRUGEM, 0.5 * escorrido(deTraves, desce, Math.max(doAlto * 0.52, doPe, daJuntaMolhada), p))
  }
}

/** A folga (px) da caixa do vão: cabe nela o contorno e a quina da chapa. */
const FOLGA_DO_VAO = 6

/** Onde o vão aparece na tela, com folga: fora dali a chapa é inteira, e a conta do vão não precisa ser feita. */
function caixaDoVao(d: Domo): Caixa {
  const { de, meia } = d.fenda
  const n = 12
  const caixaToda = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      const ao = de + ((d.raio - de) * i) / n
      const a = meia * ((2 * j) / n - 1)
      const [X, Y] = doDomoNaTela(d, ao, a, tetoDoCasco(d, ao, a))
      if (X < caixaToda[0]) caixaToda[0] = X
      if (Y < caixaToda[1]) caixaToda[1] = Y
      if (X > caixaToda[2]) caixaToda[2] = X
      if (Y > caixaToda[3]) caixaToda[3] = Y
    }
  }
  const [x0, y0, x1, y1] = caixaToda
  return [x0 - FOLGA_DO_VAO, y0 - FOLGA_DO_VAO, x1 + FOLGA_DO_VAO, y1 + FOLGA_DO_VAO]
}

/** A segunda mão da chapa: até onde ela vai no rumo dos canos, a folga da silhueta e a caixa da tela em que ela serve. */
interface SegundaMao {
  readonly ate: number
  readonly folga: number
  readonly onde: Caixa
}

/** Onde a raiz dos canos e a sombra dela caem na tela: só ali a segunda mão da chapa faz falta. */
function caixaDaRaiz(d: Domo, canos: readonly CanoDoDomo[], ate: number): Caixa {
  const caixas = canos.map((c): Caixa => {
    const raio = Math.max(...c.luvas.map((l) => l.raio)) * (d.olhar === 1 ? 1.5 : 1) + 2
    const sombra = c.z - d.fenda.zSoleira + 6
    const [ax, ay] = doDomoNaTela(d, c.de - 2, c.a, c.z)
    const [bx, by] = doDomoNaTela(d, ate + 2, c.a, c.z)
    return [Math.min(ax, bx) - raio, Math.min(ay, by) - raio, Math.max(ax, bx) + raio + sombra, Math.max(ay, by) + raio + sombra]
  })
  return [Math.min(...caixas.map((c) => c[0])), Math.min(...caixas.map((c) => c[1])), Math.max(...caixas.map((c) => c[2])), Math.max(...caixas.map((c) => c[3]))]
}

/**
 * A calota com o vão aberto nela. `segunda` = a segunda mão, que tapa a raiz dos canos: só a parte de trás de `ate`, no
 * rumo deles (o beiço da frente é mais baixo que os canos), sem a chapa do lado do norte da tela (os canos passam na
 * frente dela) e parando `folga` px antes da silhueta.
 */
function formaDoCasco(d: Domo, segunda?: SegundaMao): Forma {
  const silhueta = silhuetaDaCalota(d)
  const ver = olharOCasco(d)
  const f = d.fenda
  if (segunda !== undefined) {
    const { ate, folga, onde } = segunda
    const norte = -d.ux
    const b = silhueta.b
    return {
      b: [Math.max(b[0], onde[0]), Math.max(b[1], onde[1]), Math.min(b[2], onde[2]), Math.min(b[3], onde[3])],
      d(x, y) {
        const daBeira = silhueta.d(x, y) + folga
        if (daBeira > 1.5) return daBeira
        ver(x, y)
        return Math.max(daBeira, dentroDoVao(f), CASCO.ao - ate, CASCO.a * norte - f.meia)
      },
    }
  }
  const [x0, y0, x1, y1] = caixaDoVao(d)
  return {
    b: silhueta.b,
    d(x, y) {
      const daBeira = silhueta.d(x, y)
      if (daBeira > 1.5 || x < x0 || x > x1 || y < y0 || y > y1) return daBeira
      ver(x, y)
      const noVao = dentroDoVao(f)
      return noVao > daBeira ? noVao : daBeira
    },
  }
}

// ---------- o vão ----------

/** Quanto da luz direta chega ao ponto (ao, a, z): 0 = na sombra, 1 = no sol. */
export type LuzNoPonto = (ao: number, a: number, z: number) => number

/** A luz dentro do vão, com a sombra da chapa em volta dele. */
function luzNoVao(d: Domo): LuzNoPonto {
  const { de, meia } = d.fenda
  const lao = LUZ[0] * d.ux + LUZ[1] * d.uy
  const la = LUZ[1] * d.ux - LUZ[0] * d.uy
  return (ao, a, z) => {
    const ateOFundo = lao < 0 ? Math.max(0, ao - de) / -lao : Infinity
    const ateOLado = la < 0 ? Math.max(0, a + meia) / -la : Math.max(0, meia - a) / Math.max(la, 1e-6)
    const t = ateOFundo < ateOLado ? ateOFundo : ateOLado
    return passoSuave(-5, 5, z + LUZ[2] * t - tetoDoCasco(d, ao + lao * t, a + la * t))
  }
}

/** Uma fiada de pontos da beira do vão, à altura do casco, de (ao0, a0) a (ao1, a1). */
function beiraDoVao(d: Domo, ao0: number, a0: number, ao1: number, a1: number): Ponto[] {
  const n = 10
  return Array.from({ length: n + 1 }, (_, i) => {
    const [ao, a] = [ao0 + ((ao1 - ao0) * i) / n, a0 + ((a1 - a0) * i) / n]
    return doDomoNaTela(d, ao, a, Math.max(d.fenda.zFundo, tetoDoCasco(d, ao, a)))
  })
}

/** O vão visto por dentro: o chão escuro, as paredes que olham para quem vê (só na 3/4) e a soleira de chapa grossa. */
function porOVao(b: Bancada, d: Domo, chapa: EscalaDeTons, ferro: EscalaDeTons, semente: number): void {
  const { fenda: f, ux, uy, olhar } = d
  const acesa = luzNoVao(d)
  /** O ponto da tela no plano deitado à altura `z`, no referencial do domo (em `NO_PLANO`). */
  const noPlano = (X: number, Y: number, z: number): void => {
    const x = X - d.cx
    const y = Y - d.cy + olhar * z
    NO_PLANO[0] = x * ux + y * uy
    NO_PLANO[1] = y * ux - x * uy
  }
  const deitada = (ao0: number, ao1: number, meia: number, z: number): Forma => {
    const [x0, y0] = doDomoNaTela(d, ao0, -meia, z)
    const [x1, y1] = doDomoNaTela(d, ao1, meia, z)
    return caixa(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1))
  }
  const chao: Pintura = (X, Y, s, p) => {
    noPlano(X, Y, f.zFundo)
    const [ao, a] = NO_PLANO
    const entra = passoSuave(f.de, f.soleira + 4, ao)
    tingir(s, ferro, 0.01 + 0.07 * entra + 0.26 * acesa(ao, a, f.zFundo) + batida(ao, a, p) * 0.35)
  }
  por(b, deitada(f.de - 3, f.soleira + 1, f.meia + 1.5, f.zFundo), chao, { contorno: 0, semente })

  if (olhar === 1) {
    if (uy > 0.5) {
      // A parede do fundo, de frente para quem olha.
      const parede = poligono([...beiraDoVao(d, f.de, -f.meia, f.de, f.meia), doDomoNaTela(d, f.de, f.meia, f.zFundo), doDomoNaTela(d, f.de, -f.meia, f.zFundo)])
      por(
        b,
        parede,
        (X, Y, s, p) => {
          const z = d.cy + uy * f.de - Y
          const a = -(X - d.cx) * uy
          tingir(s, ferro, 0.03 + 0.1 * passoSuave(f.zFundo, f.zFundo + 40, z) + 0.06 * acesa(f.de + 0.5, a, z) + batida(a, z, p) * 0.5)
        },
        { contorno: 0.2, semente: semente + 1 },
      )
    } else if (uy < -0.5) {
      // O degrau da soleira, visto por dentro.
      const [x0, y0] = doDomoNaTela(d, f.soleira, -f.meia, f.zSoleira)
      const [x1, y1] = doDomoNaTela(d, f.soleira, f.meia, f.zFundo)
      por(b, caixa(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)), (X, Y, s, p) => tingir(s, ferro, 0.07 + batida(X, Y, p) * 0.5), { contorno: 0.2, semente: semente + 2 })
    }
    if (uy < 0.5 && uy > -0.5) {
      // A parede do lado do norte da tela.
      const aDoNorte = -f.meia * ux
      const fim = Math.sqrt(Math.max(0, d.raio * d.raio - f.meia * f.meia))
      const parede = poligono([...beiraDoVao(d, f.de, aDoNorte, fim, aDoNorte), doDomoNaTela(d, f.de, aDoNorte, f.zFundo)])
      por(
        b,
        parede,
        (X, Y, s, p) => {
          const z = d.cy - f.meia - Y
          const ao = (X - d.cx) * ux
          tingir(s, ferro, 0.04 + 0.12 * passoSuave(f.zFundo, f.zFundo + 34, z) + batida(ao, z, p) * 0.5)
        },
        { contorno: 0.2, semente: semente + 3 },
      )
    }
  }

  // A soleira: a chapa grossa da frente, deitada, com a beira de dentro gasta.
  const raioDaSoleira = d.raio * Math.sqrt(Math.max(0, 1 - ((f.zSoleira - d.base) / d.alto) ** 2))
  const faixa = deitada(f.soleira, d.raio, f.meia, f.zSoleira)
  const [sx, sy] = doDomoNaTela(d, 0, 0, f.zSoleira)
  const disco = elipse(sx, sy, raioDaSoleira, raioDaSoleira)
  const soleira: Forma = { b: [Math.max(faixa.b[0], disco.b[0]), Math.max(faixa.b[1], disco.b[1]), Math.min(faixa.b[2], disco.b[2]), Math.min(faixa.b[3], disco.b[3])], d: (x, y) => Math.max(faixa.d(x, y), disco.d(x, y)) }
  por(
    b,
    soleira,
    (X, Y, s, p) => {
      noPlano(X, Y, f.zSoleira)
      const [ao, a] = NO_PLANO
      const beira = passoSuave(f.soleira + 2.6, f.soleira + 0.4, ao)
      tingir(s, chapa, 0.25 + 0.1 * acesa(ao, a, f.zSoleira) + 0.16 * beira + batida(ao * 1.4, a * 1.4, p) * 0.5)
      sujar(s, FERRUGEM, 0.4 * escorrido(a, ao * 2, 0.45, p))
    },
    { bisel: 1.1, semente: semente + 4 },
  )
}
const NO_PLANO = new Float64Array(2)

/**
 * O casco com a fenda aberta, de baixo para cima: o vão, a chapa inteira, os canos e, de novo, a parte da chapa que tapa
 * a raiz deles. Assim a sombra dos canos cai só no vão e no beiço da frente, e nunca no alto do domo.
 */
export function porOCasco(b: Bancada, d: Domo, chapa: ChapaDoDomo, ferro: EscalaDeTons, canos: readonly CanoDoDomo[]): void {
  const { de, meia, soleira, zSoleira } = d.fenda
  const { semente } = chapa
  const pintura = pinturaDoCasco(d, chapa)
  const fim = fimDaBeira(d)
  // A beira em dois pedaços: o lado do norte da tela, que os canos tapam, e o resto, que passa na frente deles.
  const doNorte = d.ux < 0 ? meia : -meia
  const aoNorte = beiraDoVao(d, fim, doNorte, de, doNorte)
  const deCa = [...beiraDoVao(d, de, doNorte, de, -doNorte), ...beiraDoVao(d, de, -doNorte, fim, -doNorte)]
  /** A quina da chapa cortada: um cordão em volta do vão, que pega a luz do alto. */
  const quina = (pontos: readonly Ponto[], meiaGrossura: number, n: number): void =>
    por(
      b,
      cadeia(pontos, meiaGrossura),
      (X, Y, s, p) => tingir(s, chapa.tons, 0.46 - (0.26 * ((X - d.cx) * 0.79 + (Y - d.cy + d.olhar * d.alto * 0.7) * 0.61)) / d.raio + ruido(X * 0.12 + p.su, Y * 0.12 + p.sv) * 0.3),
      { bisel: 1.2, contorno: 0.22, semente: semente + n, projeta: { dist: 1.6, forca: 0.3, suave: 1 } },
    )
  porOVao(b, d, chapa.tons, ferro, semente + 10)
  por(b, formaDoCasco(d), pintura, { bisel: 1.1, contorno: 0.26, semente, projeta: { ...chapa.sombra, suave: chapa.sombra.dist * 0.46 } })
  quina([doDomoNaTela(d, soleira, meia, zSoleira), doDomoNaTela(d, soleira, -meia, zSoleira)], 1.1, 1)
  quina(aoNorte, 1.35, 2)
  // Na 3/4 o cano de mais longe entra primeiro: o de perto passa na frente dele.
  const emFila = [...canos].sort((p, q) => (p.a - q.a) * (d.ux || 1))
  const acesa = luzNoVao(d)
  emFila.forEach((cano, i) => porOCano(b, d, cano, ferro, semente + 100 + i * 20, { altura: cano.z - zSoleira - 1, acesa }))
  // De costas para quem olha, os canos saem de trás da silhueta, e ela leva o contorno. Nas outras vistas a segunda mão é
  // igual à de baixo e para antes da beira: sem contorno nem quina, a emenda na soleira não aparece.
  const deCostas = d.olhar === 1 && d.uy < -0.5
  const onde = caixaDaRaiz(d, canos, fim)
  if (deCostas) por(b, formaDoCasco(d, { ate: fim, folga: 0, onde }), pintura, { bisel: 1.1, contorno: 0.26, semente })
  else por(b, formaDoCasco(d, { ate: fim, folga: 2.2, onde }), pintura, { contorno: 0, semente })
  if (d.ux === 0) quina(aoNorte, 1.35, 4)
  quina(deCa, 1.35, 3)
}

// ---------- o que assenta em cima do casco ----------

/** Um plano encostado no casco: o meio dele, os dois rumos da chapa e para onde ela olha. */
export interface Assento {
  /** O lugar na tela do ponto `u` px ladeira abaixo, `v` px de lado e `w` px para fora da chapa. */
  naTela(u: number, v: number, w: number): Ponto
  /** O disco de raio `raio` encostado na chapa, `w` px para fora dela. */
  disco(raio: number, w: number): Forma
  /** O ponto da tela de volta na chapa, `w` px para fora: escreve em `NA_CHAPA` (u, v). */
  naChapa(X: number, Y: number, w: number): void
  /** A luz que a chapa recebe aqui, de -1 a 1. */
  readonly luz: number
  /** O rumo da luz na chapa: quanto cada lado dela (u, v) olha para a luz. */
  readonly rumoDaLuz: Ponto
}
export const NA_CHAPA = new Float64Array(2)

export function assentoNoCasco(d: Domo, ao: number, a: number): Assento {
  const r = Math.max(0.01, modulo(ao, a))
  const z = tetoDoCasco(d, ao, a)
  const [nh, nv] = [r / (d.raio * d.raio), (z - d.base) / (d.alto * d.alto)]
  const nn = modulo(nh, nv)
  // O rumo ladeira abaixo, na tela.
  const rx = (d.ux * ao - d.uy * a) / r
  const ry = (d.uy * ao + d.ux * a) / r
  const N = [(rx * nh) / nn, (ry * nh) / nn, nv / nn]
  const U = [(rx * nv) / nn, (ry * nv) / nn, -nh / nn]
  const V = [-ry, rx, 0]
  const [mx, my] = doDomoNaTela(d, ao, a, z)
  const o = d.olhar
  // As colunas da conta: para onde andam na tela um px de `u`, de `v` e de `w`.
  const [ux, uy] = [U[0], U[1] - o * U[2]]
  const [vx, vy] = [V[0], V[1] - o * V[2]]
  const [wx, wy] = [N[0], N[1] - o * N[2]]
  const det = ux * vy - uy * vx
  return {
    naTela: (u, v, w) => [mx + ux * u + vx * v + wx * w, my + uy * u + vy * v + wy * w],
    disco(raio, w) {
      const [p, q, m] = [ux * ux + vx * vx, ux * uy + vx * vy, uy * uy + vy * vy]
      const media = (p + m) / 2
      const dif = modulo((p - m) / 2, q)
      return elipseGirada(mx + wx * w, my + wy * w, Math.sqrt(media + dif) * raio, Math.sqrt(Math.max(0.01, media - dif)) * raio, 0.5 * Math.atan2(2 * q, p - m))
    },
    naChapa(X, Y, w) {
      const x = X - mx - wx * w
      const y = Y - my - wy * w
      NA_CHAPA[0] = (x * vy - y * vx) / det
      NA_CHAPA[1] = (y * ux - x * uy) / det
    },
    luz: N[0] * LUZ[0] + N[1] * LUZ[1] + N[2] * LUZ[2],
    rumoDaLuz: [U[0] * LUZ[0] + U[1] * LUZ[1] + U[2] * LUZ[2], V[0] * LUZ[0] + V[1] * LUZ[1]],
  }
}

/** Os parafusos da moldura: de onde a onde no vão (0 = o fundo, 1 = a soleira), só de um lado; o outro espelha. */
const PARAFUSOS_DA_MOLDURA: readonly (readonly [aoLongo: number, deTraves: number])[] = [[-0.085, 0.5], [-0.085, 1.055], [0.42, 1.055], [0.86, 1.055]]

/** Os parafusos que prendem a moldura, só os que estão do lado de cá do domo. */
export function porOsParafusos(b: Bancada, d: Domo, ferro: EscalaDeTons, semente: number): void {
  const { de, soleira, meia } = d.fenda
  const ver = olharOCasco(d)
  PARAFUSOS_DA_MOLDURA.forEach(([t, u], i) => {
    for (const lado of [-1, 1]) {
      const ao = de + (soleira - de) * t
      const a = meia * u * lado
      const [X, Y] = doDomoNaTela(d, ao, a, tetoDoCasco(d, ao, a))
      ver(X, Y)
      if (modulo(CASCO.ao - ao, CASCO.a - a) > 1.5) continue
      const onde = assentoNoCasco(d, ao, a)
      por(b, onde.disco(1.55, 0.5), (_X, _Y, s) => tingir(s, ferro, 0.34 + 0.12 * onde.luz), { bisel: 1.3, contorno: 0.3, semente: semente + i * 2 + (lado + 1) / 2, projeta: { dist: 1, forca: 0.34, suave: 0.7 } })
    }
  })
}

/** A tampa do alto, por onde os gomos se encontram: um disco de ferro com o parafuso no meio. */
export function porATampa(b: Bancada, d: Domo, raio: number, ferro: EscalaDeTons, semente: number): void {
  const z = d.base + d.alto
  const [x, y] = doDomoNaTela(d, 0, 0, z - 1)
  const sobe = d.olhar * 3.2
  const lado = elipse(x, y, raio, raio)
  const alto = elipse(x, y - sobe, raio, raio)
  por(b, sobe > 0 ? uniao(lado, uniao(alto, caixa(x - raio, y - sobe, x + raio, y))) : lado, (X, Y, s, p) => tingir(s, ferro, 0.07 + 0.1 * passoSuave(x + raio, x - raio, X) + batida(X, Y, p) * 0.5), { semente, projeta: { dist: 1.8, forca: 0.34, suave: 1 } })
  por(
    b,
    elipse(x, y - sobe, raio - 0.4, raio - 0.4),
    (X, Y, s, p) => {
      const longe = modulo(X - x, Y - y + sobe)
      const rumo = (-(X - x) * 0.79 - (Y - y + sobe) * 0.61) / Math.max(longe, 0.5)
      const sulco = Math.abs(longe - raio * 0.62)
      let t = 0.3 + batida(X * 1.5, Y * 1.5, p) * 0.9
      if (sulco < 1.4) t -= (0.16 + 0.12 * rumo) * (1 - sulco / 1.4)
      else if (longe < raio * 0.62) t += 0.1 * rumo
      tingir(s, ferro, t)
      sujar(s, FERRUGEM, 0.45 * escorrido(X * 1.6, Y * 1.6, 0.42, p))
    },
    { bisel: 1.6, contorno: 0.2, semente: semente + 1 },
  )
  por(b, elipse(x, y - sobe - d.olhar, raio * 0.26, raio * 0.26), (X, Y, s, p) => tingir(s, ferro, 0.46 + ruido(X + p.su, Y) * 0.1), { bisel: raio * 0.2, contorno: 0.26, semente: semente + 2, projeta: { dist: 1.1, forca: 0.36, suave: 0.7 } })
}

/** A escotilha: a gola, a tampa grossa com o vinco e a alça, e a dobradiça de duas tiras no lado de lá. */
export function porAEscotilha(b: Bancada, d: Domo, ao: number, a: number, raio: number, chapa: EscalaDeTons, ferro: EscalaDeTons, semente: number): void {
  const onde = assentoNoCasco(d, ao, a)
  const [lu, lv] = onde.rumoDaLuz
  const grossa = 3.2
  // A gola: o rebaixo escuro em volta da tampa.
  por(b, onde.disco(raio + 1.8, -0.4), (X, Y, s, p) => tingir(s, ferro, 0.1 + 0.16 * Math.max(0, onde.luz) + batida(X, Y, p) * 0.5), { bisel: 1.2, contorno: 0.26, semente })
  const pe = onde.disco(raio, 0)
  const alto = onde.disco(raio, grossa)
  por(b, uniao(pe, alto), (X, Y, s, p) => tingir(s, chapa, 0.07 + batida(X, Y, p) * 0.4), { contorno: 0.3, semente: semente + 1, projeta: { dist: 2.8, forca: 0.36, suave: 1.1 } })
  const vinco = raio * 0.66
  por(
    b,
    onde.disco(raio - 0.5, grossa),
    (X, Y, s, p) => {
      onde.naChapa(X, Y, grossa)
      const [u, v] = NA_CHAPA
      const longe = modulo(u, v)
      const rumo = (u * lu + v * lv) / Math.max(longe, 0.5)
      // Abaulada: o lado da luz mais claro.
      let t = 0.1 + 0.36 * Math.max(0, onde.luz) + (0.13 * rumo * longe) / raio + batida(u * 1.2, v * 1.2, p)
      const doVinco = longe - vinco
      if (doVinco > -1.5 && doVinco < 1.5) t -= 0.17 * (1 - Math.abs(doVinco) / 1.5)
      else if (doVinco >= 1.5 && doVinco < 3.6) t -= 0.1 * rumo * (1 - (doVinco - 1.5) / 2.1)
      else if (doVinco <= -1.5 && doVinco > -3.6) t += 0.13 * rumo * (1 + (doVinco + 1.5) / 2.1)
      tingir(s, chapa, t)
      sujar(s, FERRUGEM, 0.42 * escorrido(v * 1.2, u, 0.3 + 0.4 * passoSuave(-raio, raio, u), p))
    },
    { bisel: 1.5, contorno: 0.16, semente: semente + 2 },
  )
  const peca = (u0: number, v0: number, u1: number, v1: number, w: number, r: number, tom: number, dist: number, n: number): void => {
    const [ax, ay] = onde.naTela(u0, v0, w)
    const [bx, by] = onde.naTela(u1, v1, w)
    por(b, capsula(ax, ay, bx, by, r), (X, Y, s, p) => tingir(s, ferro, tom + pincelada(X * 2, Y * 2, p) * 0.5), { bisel: r * 0.95, contorno: 0.3, semente: semente + 3 + n, projeta: { dist, forca: 0.36, suave: 0.8 } })
  }
  // A dobradiça: duas tiras que abraçam a tampa e o pino que as atravessa.
  for (const lado of [-1, 1]) peca(lado * raio * 0.36, -raio - 2.6, lado * raio * 0.36, -raio * 0.3, grossa + 0.8, 1.9, 0.34, 1.2, lado + 1)
  peca(-raio * 0.62, -raio - 1.6, raio * 0.62, -raio - 1.6, grossa + 0.6, 2.3, 0.42, 1.6, 3)
  // A alça, do outro lado.
  peca(-raio * 0.3, raio * 0.36, raio * 0.3, raio * 0.36, grossa + 2.6, 1.5, 0.5, 2, 4)
}

// ---------- os canos ----------

/** Um pedaço de cano com a sua grossura: de onde a onde (px a contar da raiz) e o raio. */
export interface Luva {
  readonly de: number
  readonly ate: number
  readonly raio: number
}

export interface CanoDoDomo {
  /** Onde fica a raiz, no rumo dos canos, quanto o eixo está de través, a altura dele e as luvas, da raiz para a boca. */
  readonly de: number
  readonly a: number
  readonly z: number
  readonly luvas: readonly Luva[]
  /** O raio da alma, o furo do cano. */
  readonly alma: number
  /**
   * Meia largura (px) da elipse da boca com o cano de perfil. De perfil a boca seria um risco e o cano acabava num
   * retângulo tapado: ele fica um fio virado para quem olha, e as pontas das luvas abaulam com ela.
   */
  readonly boca: number
}

/** O trecho (na tela) da luva `l` do cano. */
export function trechoDaLuva(d: Rumo, c: CanoDoDomo, l: Luva): Trecho {
  const [ax, ay] = doDomoNaTela({ ...d, olhar: 0 }, c.de + l.de, c.a, 0)
  return { ax, ay, ux: d.ux, uy: d.uy, comprimento: l.ate - l.de, raio: l.raio, altura: c.z, desde: l.de }
}

/** A luz de um cano redondo: a beira no escuro, a faixa clara comprida e o fio de luz que o chão devolve. */
function pinturaDaLuva(d: Rumo, t: Trecho, c: CanoDoDomo, ferro: EscalaDeTons, fim: number, acesa?: LuzNoPonto): Pintura {
  const visto = novoPontoVisto()
  const ver = olharOTubo([t], d.olhar, visto)
  const luz = luzDoTrecho(t, d.olhar)
  const inverso = 1 / t.raio
  // O anel da boca quase não escurece: ele é o que se vê primeiro.
  const queimada = t.desde + t.comprimento < fim ? 0.2 : 0.04
  return (X, Y, s, p) => {
    ver(X, Y)
    const { ao, a, w } = visto
    const direta = (a * luz.a + w * luz.w) * inverso
    const faixa = (a * luz.fa + w * luz.fw) * inverso * luz.ganho
    const rebatida = (a * luz.ra + w * luz.rw) * inverso
    let tom = 0.07 + 0.32 * passoSuave(-0.1, 1, direta) + 0.7 * passoSuave(0.78, 0.97, faixa + ruido(ao * 0.05 + p.su, 3.1) * 0.04)
    if (rebatida > 0.2) tom += 0.16 * (rebatida - 0.2)
    tom += pincelada(ao * 1.4, a * 2 + p.sv, p) * (0.35 + tom * 0.6)
    // A raiz na sombra do vão; a boca queimada.
    if (acesa !== undefined && ao < 30) tom *= 0.5 + 0.5 * acesa(c.de + ao, c.a + a, c.z + w)
    tom -= queimada * tom * passoSuave(fim - 24, fim - 8, ao + ruido(ao * 0.12, a * 0.3 + p.su) * 14)
    tingir(s, ferro, tom)
    sujar(s, FERRUGEM, 0.34 * escorrido(ao * 1.1, w * -1.5, 0.16 + 0.34 * passoSuave(0.4, -0.7, w * inverso), p))
  }
}

/** Onde o cano está: a que altura do que fica debaixo dele (ausente = a sombra já foi posta) e quanta luz chega à raiz. */
export interface LugarDoCano {
  readonly altura?: number
  readonly acesa?: LuzNoPonto
}

/** A ponta redonda de uma luva de perfil, na tela: uma elipse em pé no fim (ou no começo) dela. */
interface PontaDePerfil {
  readonly x: number
  readonly y: number
  /** As meias medidas: ao longo do cano e de través. */
  readonly abre: number
  readonly meia: number
}

function pontaDePerfil(d: Rumo, t: Trecho, noFim: boolean, abre: number): PontaDePerfil {
  const [x, y] = noTrecho(t, noFim ? t.comprimento : 0, 0, 0, d.olhar)
  return { x, y, abre, meia: t.raio * Math.sqrt(1 + d.olhar * t.ux * t.ux) }
}

/** A elipse da ponta, `menos` px para dentro da beira e andada `ao` px no rumo do cano. */
function ovalDaPonta(d: Rumo, { x, y, abre, meia }: PontaDePerfil, escala = 1, menos = 0, ao = 0): Forma {
  const [rAo, rA] = [abre * escala - menos, meia * escala - menos]
  return d.ux * d.ux > 0.5 ? elipse(x + d.ux * ao, y, rAo, rA) : elipse(x, y + d.uy * ao, rA, rAo)
}

/** A luva de perfil: reta dos lados e abaulada nas duas pontas. */
function luvaDePerfil(d: Rumo, t: Trecho, abre: number): Forma {
  const de = pontaDePerfil(d, t, false, abre)
  const ate = pontaDePerfil(d, t, true, abre)
  const reta =
    d.ux * d.ux > 0.5
      ? caixa(Math.min(de.x, ate.x), de.y - de.meia, Math.max(de.x, ate.x), de.y + de.meia)
      : caixa(de.x - de.meia, Math.min(de.y, ate.y), de.x + de.meia, Math.max(de.y, ate.y))
  return uniaoDe([reta, ovalDaPonta(d, de), ovalDaPonta(d, ate)])
}

/** Quanto a testa da luva fica para dentro da silhueta: ali aparece o contorno. */
const BEIRA_DA_TESTA = 0.45
/** Quanto o furo chega para trás na testa da boca (px): sobra lugar do lado de lá para o fio de luz. */
const RECUO_DO_FURO = 0.3

/**
 * A testa de uma luva de perfil, que olha para a frente: escura quando o cano aponta para longe da luz. Com `alma`, é a da
 * boca: o miolo no escuro mais fundo da peça e, do lado de lá dele, o chanfro gasto, que olha para dentro e pega a luz.
 */
function porATesta(b: Bancada, d: Rumo, ponta: PontaDePerfil, alma: number, ferro: EscalaDeTons, semente: number): void {
  const { x, y, abre, meia } = ponta
  const naLuz = Math.max(0, d.ux * LUZ[0] + d.uy * LUZ[1])
  const [la, lw] = [d.ux * LUZ[1] - d.uy * LUZ[0], LUZ[2]]
  por(
    b,
    ovalDaPonta(d, ponta, 1, BEIRA_DA_TESTA),
    (X, Y, s, p) => {
      const ao = ((X - x) * d.ux + (Y - y) * d.uy) / abre
      const a = ((Y - y) * d.ux - (X - x) * d.uy) / meia
      let t = 0.13 + 0.5 * naLuz + batida(X * 2, Y * 2, p) * 0.5
      // O lado de lá do chanfro: em cima ele ainda olha um pouco para longe da luz, embaixo a recebe em cheio.
      if (alma > 0 && ao > 0) t += passoSuave(0, 0.5, ao) * (0.3 + 0.3 * Math.max(0, lw * Math.sqrt(Math.max(0, 1 - a * a)) - la * a))
      tingir(s, ferro, t)
    },
    { contorno: 0.1, semente },
  )
  if (alma > 0) por(b, ovalDaPonta(d, ponta, alma, 0, -RECUO_DO_FURO), (_X, _Y, s) => tingir(s, ferro, 0), { contorno: 0.3, semente: semente + 1 })
}

/** Na 3/4, apontado para quem olha ou de costas, a seção do cano já aparece redonda; no resto ele está de perfil. */
function estaDePerfil(d: Rumo): boolean {
  return d.olhar === 0 || Math.abs(d.uy) < 0.5
}

/** Quanto a ponta redonda de uma luva abre: tanto mais quanto mais grossa ela é. */
function aberturaDaLuva(c: CanoDoDomo, l: Luva): number {
  return (c.boca * l.raio) / c.luvas[c.luvas.length - 1].raio
}

function formaDaLuva(d: Rumo, c: CanoDoDomo, l: Luva): Forma {
  const t = trechoDaLuva(d, c, l)
  return estaDePerfil(d) ? luvaDePerfil(d, t, aberturaDaLuva(c, l)) : contornoDaCorrente([t], d.olhar)
}

/** A silhueta do cano inteiro na tela. */
export function silhuetaDoCano(d: Rumo, c: CanoDoDomo): Forma {
  return uniaoDe(c.luvas.map((l) => formaDaLuva(d, c, l)))
}

/**
 * Só a sombra que a forma faz no que já foi posto. A de um corpo montado de várias peças entra antes dele, de uma vez:
 * peça por peça, elas caem no próprio corpo e se somam numa mancha recortada.
 */
export function porASombra(b: Bancada, forma: Forma, projeta: { readonly dist: number; readonly forca: number; readonly suave: number }, semente: number): void {
  por(b, forma, (_X, _Y, s) => { s[5] = 0 }, { contorno: 0, semente, projeta })
}

/** Um cano inteiro: as luvas da raiz para a boca, com a testa das que são mais grossas que a seguinte, e a boca aberta. */
export function porOCano(b: Bancada, d: Rumo, c: CanoDoDomo, ferro: EscalaDeTons, semente: number, { altura, acesa }: LugarDoCano): void {
  const ultima = c.luvas.length - 1
  const fim = c.luvas[ultima].ate
  const dePerfil = estaDePerfil(d)
  // De costas para quem olha, a luva da raiz tapa a seguinte: a fila vai da boca para a raiz.
  const luvas = d.olhar === 1 && d.uy < -0.5 ? [...c.luvas].reverse() : c.luvas
  if (altura !== undefined) porASombra(b, silhuetaDoCano(d, c), { dist: altura, forca: 0.3, suave: 0.4 + altura * 0.31 }, semente)
  luvas.forEach((l, i) => {
    const t = trechoDaLuva(d, c, l)
    por(b, formaDaLuva(d, c, l), pinturaDaLuva(d, t, c, ferro, fim, acesa), { bisel: 0.9, contorno: 0.34, semente: semente + i, projeta: l.ate === fim ? { dist: 1.8, forca: 0.3, suave: 1 } : undefined })
    if (!dePerfil) return
    const ponta = pontaDePerfil(d, t, true, aberturaDaLuva(c, l))
    if (i === ultima) porATesta(b, d, ponta, c.alma / l.raio, ferro, semente + 8)
    else if (c.luvas[i + 1].raio < l.raio) porATesta(b, d, ponta, 0, ferro, semente + 12 + i)
  })
  if (dePerfil) return
  const boca = trechoDaLuva(d, c, c.luvas[ultima])
  const face = d.uy > 0.5 ? secaoNaTela(boca, true, boca.raio - 0.3, d.olhar) : null
  if (face === null) return
  const [x, y] = noTrecho(boca, boca.comprimento, 0, 0, d.olhar)
  por(b, face, (X, Y, s, p) => tingir(s, ferro, 0.3 + 0.16 * passoSuave(6, -8, X - x + (Y - y) * 0.8) + batida(X * 2, Y * 2, p) * 0.7), { bisel: 1.4, contorno: 0.26, semente: semente + 8 })
  por(b, elipse(x, y, c.alma, c.alma), (X, Y, s) => tingir(s, ferro, 0.02 + 0.14 * passoSuave(0.2, 1, ((X - x) * 0.79 + (Y - y) * 0.61) / c.alma)), { contorno: 0.3, recesso: { k: c.alma * 0.5, forca: 0.5 }, semente: semente + 9 })
}
