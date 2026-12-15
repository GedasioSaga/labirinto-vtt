/**
 * TUBOS EM DUAS VISTAS (14/12/2026): a conta comum do tubulão (`tubulao.ts`) e do feixe de canos (`feixeDeCanos.ts`).
 * Não é um objeto: não tem registro nem ficha.
 *
 * O PROBLEMA. Um cano deitado é um cilindro. A 3/4 da casa (`tresQuartos.ts`) só sabe SUBIR peças chatas: subir a vista
 * de cima de um cano com mais de duas casas de grossura dá uma tábua no ar com uma parede embaixo, e com um quarto de
 * volta a boca redonda da ponta nem aparece.
 *
 * A SAÍDA. O cano é descrito UMA vez, em planta (`Trecho`: onde começa, para onde vai, o raio e a altura do eixo), e
 * cada vista é um OLHAR sobre ele. Um ponto a `z` px do chão aparece no lugar dele de cima (olhar 0) e `z` px mais para
 * cima na 3/4 (olhar 1, a mesma projeção dos móveis derivados). `olharOTubo` acha, para cada ponto da tela, que ponto
 * da chapa aparece ali: quanto andou ao longo do cano e em que lado da volta está. A chapa é desenhada desenrolada, uma
 * vez só, e a mesma emenda, o mesmo rebite e o mesmo escorrido saem no lugar certo nas duas vistas e nos quatro giros.
 * A silhueta (`contornoDaCorrente`) sai da mesma conta.
 *
 * COMO AS DUAS VISTAS CABEM NUMA CENA SÓ. A 3/4 é feita da cena de cima, com as peças erguidas. Quem usa isto entrega
 * os dois desenhos, cada peça já no lugar em que aparece na tela, e `montarNasDuasVistas` os guarda juntos: cada peça
 * só pinta na vista dela, e sabe qual é porque a 3/4 a ergueu (`dy` deixou de ser zero). O desenho da 3/4 fica
 * pendurado em pinos (os da `pipaDeitada.ts`), descido para dentro da pegada, e a 3/4 o devolve ao lugar. Quando o
 * programa já diz que quer a 3/4 (`c.vista`), só ela é montada, no lugar. Perfil de quem usa isto: `{ modo: 'derivado',
 * espessura: 0, alturaSolta }`, com qualquer `alturaSolta` maior que zero.
 *
 * GIRO. O desenho é montado na tela, com a planta já girada, e devolvido ao referencial do objeto (`desgirarCena`): a
 * luz e a sombra caem sempre para o mesmo lado.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { elipseGirada, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { desvioDaProjecao, SOMBRA_X, SOMBRA_Y, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca, type Sombra, type Textura } from './motor'
import { deslocada, desgirarCena, pregar, quartosDoGiro } from './pipaDeitada'

/** De onde se olha: 0 = de cima; 1 = na 3/4 (o que está a `z` px do chão aparece `z` px mais para cima). */
export type Olhar = 0 | 1

/** Um corte em esquadria: o plano de pé que passa por (x, y), de frente para (mx, my), o rumo em que o cano cresce. */
export interface Corte {
  readonly x: number
  readonly y: number
  readonly mx: number
  readonly my: number
}

/** Um pedaço reto de cano, em planta (px do protótipo, na tela). */
export interface Trecho {
  /** Onde o eixo começa e o rumo dele (comprimento 1). */
  readonly ax: number
  readonly ay: number
  readonly ux: number
  readonly uy: number
  readonly comprimento: number
  readonly raio: number
  /** A altura do eixo acima do chão. */
  readonly altura: number
  /** Em que px da chapa desenrolada este pedaço começa. */
  readonly desde: number
  /** Os cortes em esquadria das emendas; ausente = a ponta é reta. */
  readonly corteDe?: Corte
  readonly corteAte?: Corte
  /** Ponta cortada de viés, em bisel: quantos px ela recua a cada px de altura acima do eixo (a boca virada para o céu). */
  readonly viesDe?: number
  readonly viesAte?: number
  /** O mesmo recuo de través: quantos px a ponta recua a cada px para a direita de quem anda (a boca virada de lado). */
  readonly tortoDe?: number
  readonly tortoAte?: number
}

/** Onde aparece na tela o ponto do cano que está `ao` px adiante no trecho, `a` px de través e `w` px acima do eixo. */
export function noTrecho(t: Trecho, ao: number, a: number, w: number, olhar: Olhar): Ponto {
  return [t.ax + t.ux * ao - t.uy * a, t.ay + t.uy * ao + t.ux * a - olhar * (t.altura + w)]
}

/** O ponto da planta do objeto na tela, com o objeto girado `quartos` quartos de volta. */
export function naTela(quartos: number, x: number, y: number): Ponto {
  return quartos === 1 ? [-y, x] : quartos === 2 ? [-x, -y] : quartos === 3 ? [y, -x] : [x, y]
}

/**
 * Um cano dobrado, pelos pontos em que o eixo vira: um trecho por pedaço, com as emendas cortadas em esquadria (o plano
 * da emenda divide o ângulo ao meio, e os dois pedaços se encontram sem degrau).
 */
export function correnteDeTrechos(pontos: readonly Ponto[], raio: number, altura: number): Trecho[] {
  const rumos = pontos.slice(1).map((p, i): Ponto => {
    const [dx, dy] = [p[0] - pontos[i][0], p[1] - pontos[i][1]]
    const l = Math.hypot(dx, dy) || 1
    return [dx / l, dy / l]
  })
  const corteEm = (i: number): Corte | undefined => {
    if (i <= 0 || i >= rumos.length) return undefined
    const [mx, my] = [rumos[i - 1][0] + rumos[i][0], rumos[i - 1][1] + rumos[i][1]]
    const l = Math.hypot(mx, my)
    return { x: pontos[i][0], y: pontos[i][1], mx: mx / l, my: my / l }
  }
  let desde = 0
  return rumos.map(([ux, uy], i) => {
    const [ax, ay] = pontos[i]
    const comprimento = Math.hypot(pontos[i + 1][0] - ax, pontos[i + 1][1] - ay)
    const trecho: Trecho = { ax, ay, ux, uy, comprimento, raio, altura, desde, corteDe: corteEm(i), corteAte: corteEm(i + 1) }
    desde += comprimento
    return trecho
  })
}

// ---------- a silhueta ----------

/** Fundo o bastante: nenhum chanfro nem contorno passa disto, e a união pode parar de procurar. */
const FUNDO_DA_UNIAO = -6

/** A união de muitas formas, sem fazer a conta das que estão longe do ponto. */
export function uniaoDe(formas: readonly Forma[]): Forma {
  if (formas.length === 1) return formas[0]
  const b: Caixa = [Math.min(...formas.map((f) => f.b[0])), Math.min(...formas.map((f) => f.b[1])), Math.max(...formas.map((f) => f.b[2])), Math.max(...formas.map((f) => f.b[3]))]
  return {
    b,
    d(x, y) {
      let menor = Infinity
      for (const f of formas) {
        const c = f.b
        if (c[0] - x >= menor || x - c[2] >= menor || c[1] - y >= menor || y - c[3] >= menor) continue
        const d = f.d(x, y)
        if (d < menor) {
          menor = d
          if (menor <= FUNDO_DA_UNIAO) return menor
        }
      }
      return menor
    },
  }
}

/**
 * Onde a geratriz que passa a `a` px de través e `w` px acima do eixo sai do trecho, na tela: na ponta reta, em frente
 * ao fim do eixo; na esquadria e no viés, onde ela fura o plano do corte.
 */
function pontaDaGeratriz(t: Trecho, noFim: boolean, a: number, w: number, olhar: Olhar): Ponto {
  const corte = noFim ? t.corteAte : t.corteDe
  const vies = (noFim ? t.viesAte : t.viesDe) ?? 0
  const torto = (noFim ? t.tortoAte : t.tortoDe) ?? 0
  const avanco = corte === undefined ? -vies * w - torto * a : (a * (t.uy * corte.mx - t.ux * corte.my)) / (t.ux * corte.mx + t.uy * corte.my)
  return noTrecho(t, (noFim ? t.comprimento : 0) + avanco, a, w, olhar)
}

/** As duas geratrizes que fazem a silhueta: `lado` +1 = à direita de quem anda pelo cano, -1 = à esquerda. */
function beiraDaSilhueta(t: Trecho, lado: 1 | -1, olhar: Olhar): { a: number; w: number } {
  const m = olhar * t.ux
  const n = Math.sqrt(1 + m * m)
  return { a: (lado * t.raio) / n, w: (-lado * m * t.raio) / n }
}

/** Meia largura mínima, na tela, para a seção da ponta contar como elipse (menos que isto ela está de perfil). */
const SECAO_DE_PERFIL = 0.5

/**
 * A seção da ponta de um trecho na tela, com o raio pedido (o do cano, o da alma), ou `null` se ela está de perfil (a
 * ponta reta, vista de cima, está sempre).
 */
export function secaoNaTela(t: Trecho, noFim: boolean, raio: number, olhar: Olhar): Forma | null {
  const corte = noFim ? t.corteAte : t.corteDe
  const vies = (noFim ? t.viesAte : t.viesDe) ?? 0
  const torto = (noFim ? t.tortoAte : t.tortoDe) ?? 0
  const [mx, my] = corte === undefined ? [t.ux, t.uy] : [corte.mx, corte.my]
  const meia = raio / Math.abs(t.ux * mx + t.uy * my)
  // Os dois semieixos conjugados da seção, o de través e o de pé, levados aos eixos próprios da elipse.
  const [px, py] = [-my * meia - t.ux * torto * raio, mx * meia - t.uy * torto * raio]
  const [qx, qy] = [-t.ux * vies * raio, -(t.uy * vies + olhar) * raio]
  if (Math.abs(px * qy - py * qx) < SECAO_DE_PERFIL * raio) return null
  const [a, b, c] = [px * px + qx * qx, px * py + qx * qy, py * py + qy * qy]
  const media = (a + c) / 2
  const dif = Math.hypot((a - c) / 2, b)
  const [x, y] = noTrecho(t, noFim ? t.comprimento : 0, 0, 0, olhar)
  return elipseGirada(x, y, Math.sqrt(media + dif), Math.sqrt(Math.max(0.01, media - dif)), 0.5 * Math.atan2(2 * b, a - c))
}

/** O ponto em que a beira de um trecho encontra a do seguinte (o lado de dentro da dobra). */
function encontroDasBeiras(p: Ponto, t: Trecho, q: Ponto, u: Trecho): Ponto {
  const cruz = t.ux * u.uy - t.uy * u.ux
  if (Math.abs(cruz) < 1e-6) return p
  const s = ((q[0] - p[0]) * u.uy - (q[1] - p[1]) * u.ux) / cruz
  return [p[0] + t.ux * s, p[1] + t.uy * s]
}

/** Os pontos de um lado da silhueta da corrente, do começo ao fim. */
function ladoDaSilhueta(trechos: readonly Trecho[], lado: 1 | -1, olhar: Olhar): Ponto[] {
  const pontos: Ponto[] = []
  trechos.forEach((t, i) => {
    const { a, w } = beiraDaSilhueta(t, lado, olhar)
    const seguinte = trechos.at(i + 1)
    if (i === 0) pontos.push(pontaDaGeratriz(t, false, a, w, olhar))
    const fim = pontaDaGeratriz(t, true, a, w, olhar)
    if (seguinte === undefined) {
      pontos.push(fim)
      return
    }
    const la = beiraDaSilhueta(seguinte, lado, olhar)
    const comeco = pontaDaGeratriz(seguinte, false, la.a, la.w, olhar)
    const porDentro = lado * (t.ux * seguinte.uy - t.uy * seguinte.ux) > 0
    if (porDentro) pontos.push(encontroDasBeiras(fim, t, comeco, seguinte))
    else pontos.push(fim, comeco)
  })
  return pontos
}

/** A silhueta de um cano dobrado (ou reto, com um trecho só) na tela. */
export function contornoDaCorrente(trechos: readonly Trecho[], olhar: Olhar): Forma {
  const corpo = poligono([...ladoDaSilhueta(trechos, 1, olhar), ...ladoDaSilhueta(trechos, -1, olhar).reverse()])
  const secoes = trechos.flatMap((t, i) => [i === 0 ? secaoNaTela(t, false, t.raio, olhar) : null, secaoNaTela(t, true, t.raio, olhar)]).filter((f): f is Forma => f !== null)
  return uniaoDe([corpo, ...secoes])
}

// ---------- o ponto da chapa que aparece num ponto da tela ----------

/** O que `olharOTubo` achou (um só, reescrito a cada ponto: criar um objeto por pixel custaria mais que a conta). */
export interface PontoVisto {
  /** Em que trecho, e quanto andou ao longo da chapa desenrolada (px). */
  trecho: number
  ao: number
  /** O ponto na seção do cano: de través (positivo à direita de quem anda) e acima do eixo. */
  a: number
  w: number
  /** O lugar dele na planta e a altura do chão. */
  x: number
  y: number
  z: number
}

const DEMERITO_DE_FORA = 1e4

/**
 * Prepara o olhar sobre os trechos: a função devolvida escreve em `visto` o ponto da superfície que aparece em (X, Y).
 * O raio do olhar passa por (X, Y + olhar z, z): em cada trecho isso é uma equação do segundo grau em `z`, e vale o
 * ponto mais alto. Fora da silhueta (a beira suavizada pinta até 1 pixel dela) vale o ponto da beira mais perto.
 */
export function olharOTubo(trechos: readonly Trecho[], olhar: Olhar, visto: PontoVisto): (X: number, Y: number) => void {
  const n = trechos.length
  return (X, Y) => {
    let melhor = -Infinity
    for (let i = 0; i < n; i += 1) {
      const t = trechos[i]
      const m = olhar * t.ux
      const n2 = 1 + m * m
      let c = (Y + olhar * t.altura - t.ay) * t.ux - (X - t.ax) * t.uy
      let fora = 0
      let disc = n2 * t.raio * t.raio - c * c
      if (disc < 0) {
        const beira = Math.sqrt(n2) * t.raio
        fora = Math.abs(c) - beira
        c = c < 0 ? -beira : beira
        disc = 0
      }
      const w = (Math.sqrt(disc) - c * m) / n2
      const z = t.altura + w
      const y = Y + olhar * z
      const ao = (X - t.ax) * t.ux + (y - t.ay) * t.uy
      const de = t.corteDe
      const ate = t.corteAte
      const antes = de === undefined ? -ao - (t.viesDe ?? 0) * w - (t.tortoDe ?? 0) * (c + m * w) : (de.x - X) * de.mx + (de.y - y) * de.my
      const depois = ate === undefined ? ao + (t.viesAte ?? 0) * w + (t.tortoAte ?? 0) * (c + m * w) - t.comprimento : (X - ate.x) * ate.mx + (y - ate.y) * ate.my
      if (antes > 0) fora += antes
      if (depois > 0) fora += depois
      const nota = fora > 0 ? -DEMERITO_DE_FORA * fora : w
      if (nota <= melhor) continue
      melhor = nota
      visto.trecho = i
      visto.ao = ao + t.desde
      visto.a = c + m * w
      visto.w = w
      visto.x = X
      visto.y = y
      visto.z = z
    }
  }
}

/** Como `olharOTubo`, para quem olha pela boca: o ponto da parede de DENTRO (de raio `raio`) que aparece em (X, Y). */
export function olharADentro(t: Trecho, raio: number, olhar: Olhar, visto: PontoVisto): (X: number, Y: number) => void {
  const m = olhar * t.ux
  const n2 = 1 + m * m
  const beira = Math.sqrt(n2) * raio
  return (X, Y) => {
    const de = (Y + olhar * t.altura - t.ay) * t.ux - (X - t.ax) * t.uy
    const c = de < -beira ? -beira : de > beira ? beira : de
    const w = (-Math.sqrt(Math.max(0, n2 * raio * raio - c * c)) - c * m) / n2
    visto.z = t.altura + w
    visto.x = X
    visto.y = Y + olhar * visto.z
    visto.ao = (X - t.ax) * t.ux + (visto.y - t.ay) * t.uy
    visto.a = c + m * w
    visto.w = w
  }
}

export function novoPontoVisto(): PontoVisto {
  return { trecho: 0, ao: 0, a: 0, w: 0, x: 0, y: 0, z: 0 }
}

// ---------- a luz ----------

/** De onde vem a luz do motor (`motor.ts`). */
export const LUZ: readonly [number, number, number] = [-0.62, -0.48, 0.62]
/**
 * Para onde está virado o lombo que pega a FAIXA CLARA comprida: o meio-caminho entre a luz e o olho, puxado para o
 * lado da luz até a faixa cair a 30% da grossura de um cano deitado na tela (de cima) e a 25% (na 3/4, em que o alto do
 * cano é mais estreito que a frente).
 */
export const LOMBO_CLARO: readonly (readonly [number, number, number])[] = [
  [-0.5, -0.42, 0.9],
  [-0.42, 0.24, 0.9],
]
/** De onde volta a luz fria do chão, na beira do lado da sombra. */
export const REBATIDA: readonly [number, number, number] = [0.6, 0.62, -0.28]

/** A luz de um trecho, já virada para a seção dele: cada conta por pixel fica em duas multiplicações. */
export interface LuzDoTrecho {
  /** A luz direta: de través, para cima e ao longo do cano. */
  readonly a: number
  readonly w: number
  readonly s: number
  /** A faixa clara: o rumo dela na seção (comprimento 1) e quanto ela vale neste rumo do cano. */
  readonly fa: number
  readonly fw: number
  readonly ganho: number
  /** A luz rebatida. */
  readonly ra: number
  readonly rw: number
}

export function luzDoTrecho(t: Trecho, olhar: Olhar): LuzDoTrecho {
  const deTraves = (v: readonly [number, number, number]): number => -t.uy * v[0] + t.ux * v[1]
  const lombo = LOMBO_CLARO[olhar]
  const fa = deTraves(lombo)
  const f = Math.hypot(fa, lombo[2])
  return {
    a: deTraves(LUZ),
    w: LUZ[2],
    s: t.ux * LUZ[0] + t.uy * LUZ[1],
    fa: fa / f,
    fw: lombo[2] / f,
    ganho: f / Math.hypot(...lombo),
    ra: deTraves(REBATIDA),
    rw: REBATIDA[2],
  }
}

// ---------- a sombra no chão ----------

/**
 * A sombra no chão de um cano que está no ar. As pontas não andam com ela: a sombra começa e acaba em frente às pontas
 * do cano, para a de um emendar na do seguinte sem vão nem mancha dobrada.
 */
export function sombraDaCorrente(trechos: readonly Trecho[], altura: number, suave: number, forca: number): Sombra {
  const [dx, dy] = [SOMBRA_X * altura, SOMBRA_Y * altura]
  const ultimo = trechos.length - 1
  const presos = trechos.map((t, i): Trecho => {
    const anda = dx * t.ux + dy * t.uy
    const de = i === 0 ? -anda : 0
    const ate = i === ultimo ? -anda : 0
    return { ...t, ax: t.ax + t.ux * de, ay: t.ay + t.uy * de, comprimento: t.comprimento - de + ate }
  })
  return { forma: deslocada(contornoDaCorrente(presos, 0), dx, dy), z: 0, suave, forca }
}

// ---------- as duas vistas numa cena ----------

/** Uma peça desenhada no lugar em que aparece NA TELA, numa das duas vistas. */
export interface PecaNaVista {
  readonly forma: Forma
  readonly mat: MaterialDaPeca
  readonly o: Omit<OpcoesDaPeca, 'dx' | 'dy' | 'polar' | 'arco' | 'curvaY' | 'ruga'>
}

/** O cano pronto para as duas vistas. */
export interface CanoNaTela {
  /** As peças de uma vista, de baixo para cima. */
  pecas(olhar: Olhar): readonly PecaNaVista[]
  /** As sombras no chão: as mesmas nas duas vistas. */
  readonly sombras: readonly Sombra[]
  /** O escuro em que o pixel escuro demais é levantado (`Cena.corDoPiso`). */
  readonly corDoPiso: Rgb
}

/** A altura do pino de uma peça que já está no lugar: a 3/4 precisa de alguma altura, e este nada não se vê. */
const PINO_NO_LUGAR = 0.02
/** Dois pinos a menos disto um do outro se confundem (o pino tem 0,3 px): o segundo anda até achar lugar. */
const PINOS_SEPARADOS = 0.4
/** Quanto uma metade da peça cortada passa por cima da outra: só o arredondamento da conta. */
const EMENDA_DO_CORTE = 0.001
/** Até onde a forma continua valendo depois do corte, para o chanfro e o contorno não verem uma beira ali. */
const FOLGA_DO_CORTE = 1
const FORA_DO_CORTE = 1e3
/** A metade de cima das peças cortadas entra antes na fila: assim ela não faz sombra na metade de baixo. */
const VEZ_DA_METADE_DE_CIMA = 0.01

/** A textura da peça só na vista dela: na outra ela fica transparente. A peça da 3/4 é a que foi erguida. */
function soNaVista(peca: PecaNaVista, erguida: boolean): Textura {
  const doMaterial = peca.o.textura ?? texturaDaClasse(peca.mat.classe)
  return (u, v, x, y, p, s, escala) => {
    if ((p.dy !== 0) !== erguida) {
      s[5] = 0
      return
    }
    if (doMaterial !== null) doMaterial(u, v, x, y, p, s, escala)
  }
}

/** A parte da peça entre `de` e `ate` (y da tela), descida `z` px; a textura continua lendo o lugar da tela. */
function descida(peca: PecaNaVista, textura: Textura | null, z: number, de: number, ate: number): PecaNaVista {
  const f = peca.forma
  const eixo = peca.o.eixo ?? 0
  const [du, dv] = [-z * Math.sin(eixo), -z * Math.cos(eixo)]
  const [y0, y1] = [Math.max(de - EMENDA_DO_CORTE, f.b[1]), Math.min(ate + EMENDA_DO_CORTE, f.b[3])]
  const inteira = y0 <= f.b[1] && y1 >= f.b[3]
  // A sombra que a metade de baixo faz começa rente ao corte: nem deixa um vão, nem passa para a de cima.
  const folga = Math.max(FOLGA_DO_CORTE, peca.o.projeta === undefined ? 0 : desvioDaProjecao(peca.o.projeta.dist).y)
  return {
    forma: {
      b: [f.b[0], y0 + z, f.b[2], y1 + z],
      d: inteira ? (x, y) => f.d(x, y - z) : (x, y) => (y - z < y0 - folga || y - z > y1 + folga ? FORA_DO_CORTE : f.d(x, y - z)),
    },
    mat: peca.mat,
    o: {
      ...peca.o,
      textura: (u, v, x, y, p, s, escala) => {
        const naTelaY = y - z
        if (!inteira && (naTelaY < y0 || naTelaY > y1)) {
          s[5] = 0
          return
        }
        if (textura !== null) textura(u + du, v + dv, x, naTelaY, p, s, escala)
      },
    },
  }
}

/** O meio da caixa: é por ele que a 3/4 decide em que pino a peça está. */
function meioDaCaixa(f: Forma): Ponto {
  return [(f.b[0] + f.b[2]) / 2, (f.b[1] + f.b[3]) / 2]
}

/**
 * Pendura as peças da 3/4 em pinos, um por peça e todos na mesma vez da fila: a 3/4 as pinta na ordem em que entraram.
 * `z` = quanto cada uma foi descida. `ocupados` = onde já há um pino ou o meio de uma peça da outra vista (que iria
 * junto, e faria sombra onde não aparece): o pino novo não cai ali, e entra na lista.
 */
function novoPendurador(c: ContextoDoMovel, cena: Cena, ordem: number, ocupados: Ponto[]): (peca: PecaNaVista, z: number) => void {
  return (peca, z) => {
    const b = peca.forma.b
    const [meio, y] = meioDaCaixa(peca.forma)
    let x = meio
    let empurrao = 0
    while (ocupados.some((o) => Math.abs(o[0] - x) < PINOS_SEPARADOS && Math.abs(o[1] - y) < PINOS_SEPARADOS)) {
      x += PINOS_SEPARADOS
      empurrao += PINOS_SEPARADOS
    }
    ocupados.push([x, y])
    pregar(cena, { x, y, z, ordem })
    // A caixa cresce para um lado só: o meio dela anda até o pino.
    cena.partes.push(c.peca({ b: [b[0], b[1], b[2] + 2 * empurrao, b[3]], d: peca.forma.d }, peca.mat, peca.o))
  }
}

/** A 3/4 guardada na cena de cima: o que cabe na pegada fica onde está; o que passa do alto dela desce para dentro. */
function guardarAFrente(c: ContextoDoMovel, cena: Cena, pecas: readonly PecaNaVista[], deCima: readonly PecaNaVista[], hh: number): void {
  const ocupados = deCima.map((p) => meioDaCaixa(p.forma))
  const pendurarDeCima = novoPendurador(c, cena, hh - 1 - VEZ_DA_METADE_DE_CIMA, ocupados)
  const pendurar = novoPendurador(c, cena, hh - 1, ocupados)
  const topo = Math.min(...pecas.map((p) => p.forma.b[1]))
  const desce = (-hh - topo) / 2 + hh
  for (const peca of pecas) {
    const textura = soNaVista(peca, true)
    if (peca.forma.b[1] < -hh) pendurarDeCima(descida(peca, textura, desce, -Infinity, -hh), desce)
    if (peca.forma.b[3] > -hh) pendurar(descida(peca, textura, PINO_NO_LUGAR, -hh, Infinity), PINO_NO_LUGAR)
  }
}

/** Monta na `cena` o cano que `desenhar` entrega na tela (com a pegada já deitada, se o giro a deita). */
export function montarNasDuasVistas(c: ContextoDoMovel, cena: Cena, desenhar: (quartos: number, hw: number, hh: number) => CanoNaTela): void {
  const quartos = quartosDoGiro(c.giro)
  const [hw, hh] = quartos % 2 === 1 ? [c.hh, c.hw] : [c.hw, c.hh]
  const cano = desenhar(quartos, hw, hh)
  const tela: Cena = { partes: [], sombras: [...cano.sombras], corDoPiso: cano.corDoPiso }
  if (c.vista === 'tres-quartos') {
    const pendurar = novoPendurador(c, tela, hh - 1, [])
    for (const peca of cano.pecas(1)) pendurar(peca, PINO_NO_LUGAR)
  } else if (quartos === 0) {
    const deCima = cano.pecas(0)
    guardarAFrente(c, tela, cano.pecas(1), deCima, hh)
    for (const peca of deCima) tela.partes.push(c.peca(peca.forma, peca.mat, { ...peca.o, textura: soNaVista(peca, false) }))
  } else {
    for (const peca of cano.pecas(0)) tela.partes.push(c.peca(peca.forma, peca.mat, peca.o))
  }
  if (quartos !== 0) {
    desgirarCena(tela, quartos, cena)
    return
  }
  cena.partes.push(...tela.partes)
  cena.sombras.push(...tela.sombras)
  cena.corDoPiso = tela.corDoPiso
}

/** A semente de partida do objeto (a da chave da imagem): dois canos vizinhos não repetem os mesmos escorridos. */
export function sementeDoObjeto(c: ContextoDoMovel): number {
  const amostra: Peca = c.peca(poligono([[0, 0], [1, 0], [0, 1]]), Object.values(c.m)[0], { semente: 0 })
  return amostra.semente
}
