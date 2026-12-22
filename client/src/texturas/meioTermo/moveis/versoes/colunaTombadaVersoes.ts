/**
 * As VERSÕES da COLUNA TOMBADA (22/12/2026, item 16 do goal): em três pedaços, meio enterrada na areia, o tambor solto e o
 * toco em pé, rachado. A versão de partida (a inteira) é o `montarColunaTombada` de `../colunaTombada.ts`.
 *
 * O tambor solto e o toco mostram a CARA da pedra: a roda de beira canelada, que nenhuma outra peça tem. No solto ela é o
 * leito, com o furo quadrado da cavilha; no toco é a quebra, de duas alturas, em cima do plinto.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { caixa, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca } from '../motor'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { inclinacaoDoRolo, luzNaCoisa, tingir, type Risco } from '../apoioDosLivrosEPapeis'
import { levada, type Lugar } from '../apoioDosCaixotes'
import { semEstourar } from '../apoioDosFardosSacosEVasos'
import type { TonsDaPedra } from '../pedraPartida'
import { bloco, paraBaixo, porPedraTalhada, porPedrisco, porTom, racha, TOM_DO_TAMPO, tomDoPlano, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { ALTURA_DA_COLUNA_TOMBADA, COMPRIDA_DA_BASE, FOLGA_DA_COLUNA, porBase, porCaco, porTambor, raioDaColuna, tamboresEmFila, type Tambor } from '../colunaTombada'
import type { VersoesDesenhadas } from '.'

/** Leva um ponto da pegada de fábrica (em fração dos meios lados) para a pegada de agora, a `folga` px da beira. */
function na(c: ContextoDoMovel, x: number, y: number, folga = 0): Ponto {
  const [mx, my] = [Math.max(0, c.hw - folga), Math.max(0, c.hh - folga)]
  return [Math.max(-mx, Math.min(mx, x * c.hw)), Math.max(-my, Math.min(my, y * c.hh))]
}
/** A folga de um caco: ele, girado, e a face dele. */
const DO_CACO = 9

// ---------- a roda de beira canelada ----------

const CANELURAS = 20
/** O fundo da canelura na beira da roda, em raios: funda como a do fuste, a roda lia como engrenagem. */
const FUNDO_DA_CANELURA = 0.042

/** O contorno de um fuste em pé: a volta de caneluras, com a quina viva para fora. */
function roda(x0: number, y0: number, raio: number, rola: number): Forma {
  return {
    b: [x0 - raio, y0 - raio, x0 + raio, y0 + raio],
    d(x, y) {
      const [dx, dy] = [x - x0, y - y0]
      const longe = Math.sqrt(dx * dx + dy * dy)
      if (longe < raio * 0.8) return longe - raio
      const q = ((Math.atan2(dy, dx) + rola) / (Math.PI * 2)) * CANELURAS
      const f = q - Math.round(q)
      return longe - raio * (1 - FUNDO_DA_CANELURA * (1 - 4 * f * f))
    },
  }
}

interface EmPe {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Quanto da parede dele aparece do lado de baixo da tela (px), e a altura para a sombra (casas). */
  readonly face: number
  readonly altura: number
  readonly rola: number
  readonly sem: number
  /** O pedaço que saltou da beira (px, a partir do meio): por ele se vê a pedra partida, mais funda. */
  readonly mordida?: readonly Ponto[]
}

/** O tambor com a cara para cima: a parede canelada embaixo, a beira cortada, o leito e o que `pintar` risca nele. */
function porRoda(c: ContextoDoMovel, cena: Cena, r: EmPe, tons: TonsDaPedra, pintar: Risco): void {
  const [bx, by] = paraBaixo(c.giro)
  const { x: x0, y: y0, raio, sem } = r
  const luz = luzNaCoisa(c.giro, 0)
  const inteira = roda(x0, y0, raio, r.rola)
  const pe = roda(x0 + bx * r.face, y0 + by * r.face, raio, r.rola)
  const parede = uniao(inteira, pe)
  const falta = r.mordida === undefined ? null : poligono(r.mordida.map(([x, y]): Ponto => [x0 + x, y0 + y]))
  const cara = falta === null ? inteira : menos(inteira, falta)
  cena.sombras.push(contato(parede), { forma: pe, z: r.altura * c.g })
  const escuro: Rgb = [tons[0][0], tons[0][1], tons[0][2]]
  cena.partes.push(
    c.peca(parede, { classe: 'liso', rgb: escuro }, {
      bisel: 0.6,
      contorno: 0.16,
      semente: sem,
      textura: (_u, _v, x, y, _p, s) => {
        const q = ((Math.atan2(y - y0 - by * r.face, x - x0 - bx * r.face) + r.rola) / (Math.PI * 2)) * CANELURAS
        const f = q - Math.round(q)
        const k = 0.72 + 0.3 * (4 * f * f) + 0.16 * ruido(x * 0.4, y * 0.4)
        for (let i = 0; i < 3; i += 1) s[i] = escuro[i] * k
      },
    }),
  )
  const grao = texturaDaClasse('pedra')
  cena.partes.push(
    c.peca(cara, c.m.pedra, {
      tabua: 0,
      bisel: 0.6,
      contorno: 0.16,
      semente: 1 + sem,
      textura: (u, v, x, y, p, s, escala) => {
        if (grao !== null) grao(u, v, x, y, p, s, escala)
        s[3] *= 0.5
        s[6] *= 0.28
        const [px, py] = [x - x0, y - y0]
        const longe = Math.sqrt(px * px + py * py) || 1
        const w = longe / raio
        let t = TOM_DO_TAMPO + 0.5 * ruido(px * 0.09 + sem, py * 0.09) + 0.24 * ruido(px * 0.3, py * 0.3 + sem) + (0.2 * (px * luz[0] + py * luz[1])) / raio
        // A beira cortada em volta, e o leito um nada mais fundo no meio, com a quina entre os dois.
        const naBeira = Math.max(0, Math.min(1, (longe - raio * 0.86) * escala * 0.7 + 0.5))
        t += (tomDoPlano(luz, (-0.7 * px) / longe, (-0.7 * py) / longe) - t) * naBeira
        const doLeito = Math.abs(w - 0.64) * raio
        if (doLeito < 1.1) t += tomDoPlano(luz, (0.6 * px) / longe, (0.6 * py) / longe) * 0.3 * (1 - doLeito / 1.1) - 0.04
        if (w < 0.64) t += 0.5 * ruido(px * 0.5, py * 0.5) - 0.12
        const daFalta = falta === null ? Infinity : falta.d(x, y)
        if (daFalta < 3) {
          const faceta = Math.round((ruido(px * 0.24 + 3, py * 0.24) + 0.4 * ruido(px * 0.6, py * 0.6)) * 6) / 6
          t += (1.7 * faceta - 0.35 - t) * Math.max(0, Math.min(1, (2.8 - daFalta) * escala * 0.7 + 0.5))
        }
        porTom(s, tons, t, 1)
        pintar(px, py, s, escala)
        semEstourar(s)
      },
    }),
  )
}

// ---------- a areia ----------

const AREIA: MaterialDaPeca = { classe: 'liso', rgb: [0xcd, 0xb7, 0x84] }
/** Uma mancha comprida pela beira de cima e a de baixo ao longo dela, em fração dos meios lados: [x, de cima, de baixo]. */
type Tira = readonly (readonly [number, number, number])[]
/** O monte em volta da coluna, e a duna que a cobre: sobe pelo lado de baixo e engole a ponta de lá. */
const MONTE: Tira = [
  [-0.99, 0.18, 0.24], [-0.93, -0.12, 0.44], [-0.8, -0.44, 0.7], [-0.66, -0.5, 0.82], [-0.5, -0.7, 0.74], [-0.32, -0.62, 0.93], [-0.12, -0.8, 0.84], [0.06, -0.7, 0.96],
  [0.24, -0.9, 0.85], [0.42, -0.8, 0.94], [0.6, -0.94, 0.8], [0.76, -0.7, 0.9], [0.88, -0.54, 0.62], [0.95, -0.16, 0.34], [0.99, 0.04, 0.1],
]
const DUNA: Tira = [
  [-0.86, 0.56, 0.6], [-0.74, 0.36, 0.74], [-0.58, 0.44, 0.78], [-0.4, 0.22, 0.74], [-0.22, 0.12, 0.88], [-0.05, 0.26, 0.8], [0.1, 0.22, 0.92], [0.21, 0, 0.84],
  [0.31, -0.34, 0.88], [0.41, -0.68, 0.8], [0.54, -0.88, 0.76], [0.68, -0.82, 0.8], [0.8, -0.56, 0.64], [0.9, -0.26, 0.4], [0.97, 0.02, 0.08],
]

/** A tira como forma, e a que distância (px) da beira de cima e da de baixo fica um ponto: barata, ao contrário da curva. */
function naTira(c: ContextoDoMovel, tira: Tira): { readonly forma: Forma; readonly beiras: (x: number, y: number) => readonly [number, number] } {
  const [x0, x1] = [tira[0][0] * c.hw, tira[tira.length - 1][0] * c.hw]
  const beiras = (x: number, y: number): readonly [number, number] => {
    const u = Math.max(tira[0][0], Math.min(tira[tira.length - 1][0], x / c.hw))
    let i = 0
    while (i < tira.length - 2 && u > tira[i + 1][0]) i += 1
    const [a, b] = [tira[i], tira[i + 1]]
    const t = (u - a[0]) / (b[0] - a[0])
    const k = t * t * (3 - 2 * t)
    // Na ladeira a beira corre inclinada: a distância na vertical vale menos.
    const de = (j: 1 | 2): number => (y - (a[j] + (b[j] - a[j]) * k) * c.hh) / Math.hypot(1, ((b[j] - a[j]) * c.hh) / ((b[0] - a[0]) * c.hw))
    return [de(1), -de(2)]
  }
  return {
    forma: { b: [x0, -c.hh, x1, c.hh], d: (x, y) => Math.max(-Math.min(...beiras(x, y)), x0 - x, x - x1) },
    beiras,
  }
}

/** Areia: o grão, as ondas que o vento faz e a beira que pega luz do lado dela. */
function porAreia(c: ContextoDoMovel, cena: Cena, tira: Tira, o: { readonly suave: number; readonly alfa: number; readonly sem: number; readonly ondas: number; readonly beira: number }): void {
  const { forma, beiras } = naTira(c, tira)
  const deCima = -luzNaCoisa(c.giro, 0)[1] / 0.784
  cena.partes.push(
    c.peca(forma, AREIA, {
      bisel: 0,
      contorno: 0,
      suave: o.suave,
      alfa: o.alfa,
      semente: o.sem,
      textura: (_u, _v, x, y, _p, s) => {
        const onda = Math.sin(x * 0.3 + y * 0.66 + 6 * ruido(x * 0.03 + o.sem, y * 0.05))
        s[3] += o.ondas * onda * (0.7 + ruido(x * 0.05, y * 0.05 + 4)) + 0.08 * ruido(x * 1.2, y * 1.2) + 0.15 * ruido(x * 0.06 + 9, y * 0.06)
        const [a, b] = beiras(x, y)
        s[3] += o.beira * deCima * (Math.exp(-(a * a) / 14) - Math.exp(-(b * b) / 30))
        semEstourar(s)
      },
    }),
  )
}

// ---------- as versões ----------

/** Os três pedaços da coluna quebrada: o meio, o giro, o meio comprimento e as pontas. */
const PEDACOS: readonly (readonly [number, number, number, number, Tambor['pontas']])[] = [
  [-0.55, 0.06, -0.05, 0.215, ['cortada', 'rota']],
  [0.03, -0.1, 0.11, 0.27, ['rota', 'rota']],
  [0.68, 0.08, -0.2, 0.235, ['rota', 'cortada']],
]

/** O menor comprimento de um pedaço (px), na pegada mais curta. */
const MENOR_TAMBOR = 5

/** O meio lado do furo da cavilha, em raios: maior que isto, o tambor lia como mó de moinho. */
const FURO = 0.135

export const versoesDaColunaTombada: VersoesDesenhadas = {
  emPedacos: (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    const tons = tonsDaRuina(c.m.pedra)
    const raio = raioDaColuna(c) * 0.88
    PEDACOS.forEach(([x, y, ang, meio, pontas], i) => {
      const [mx, py] = na(c, x, y)
      // A base não encolhe com a pegada: na peça curta é o tambor dela que cede, senão ela saía da pegada.
      const de = i === 0 ? Math.max(mx - meio * c.hw, FOLGA_DA_COLUNA + COMPRIDA_DA_BASE - c.hw) : mx - meio * c.hw
      const ate = Math.max(mx + meio * c.hw, de + MENOR_TAMBOR)
      const px = (de + ate) / 2
      const t: Tambor = { x: px, y: py, ang, meio: (ate - de) / 2, raio: raio * (1 - 0.02 * i), pontas, rola: i * 0.2, sem: 63 + i * 17, tom: 1 - 0.03 * i }
      porTambor(c, cena, t, tons, { dist: 2, forca: 0.4, suave: 1.2 })
      if (i === 0) porBase(c, cena, { x: px - Math.cos(ang) * (t.meio + COMPRIDA_DA_BASE - 1), y: py - Math.sin(ang) * (t.meio + COMPRIDA_DA_BASE - 1), ang }, raio, tons, 47)
    })
    const [a, b] = [na(c, -0.27, 0.62, DO_CACO), na(c, 0.36, 0.66, DO_CACO)]
    porCaco(c, cena, { x: a[0], y: a[1], ang: 0.4 }, 4.6, 3.2, tons, 81)
    porCaco(c, cena, { x: b[0], y: b[1], ang: -0.6 }, 5.6, 3.6, tons, 83)
    porPedrisco(c, cena, [[...na(c, -0.29, -0.4), 6, 6], [...na(c, 0.38, -0.5), 6, 6], [...na(c, 0.36, 0.2), 5, 5]], tons, 780)
  },
  naAreia: (c, cena) => {
    const tons = tonsDaRuina(c.m.pedra)
    const raio = raioDaColuna(c) * 0.94
    porAreia(c, cena, MONTE, { suave: 3.6, alfa: 0.94, sem: 3, ondas: 0.05, beira: 0.03 })
    // A pedra acaba um nada para dentro da duna: cortada rente, a beira dela desenhava um fio escuro na areia.
    const duna = naTira(c, DUNA).forma
    const enterrar = (f: Forma): Forma => ({ b: f.b, d: (x, y) => Math.max(f.d(x, y), -duna.d(x, y) - 3) })
    // A ponta de cá também está quebrada: enterrada, da coluna só se vê um lombo.
    tamboresEmFila(-c.hw * 0.9, c.hw * 0.7, raio, 91).forEach((t, i) =>
      porTambor(c, cena, { ...t, y: t.y - c.hh * 0.06, pontas: i === 0 ? ['rota', 'cortada'] : t.pontas, altura: ALTURA_DA_COLUNA_TOMBADA * 0.55 }, tons, { dist: 3, forca: 0.36, suave: 1.6 }, enterrar),
    )
    porAreia(c, cena, DUNA, { suave: 1.4, alfa: 1, sem: 8, ondas: 0.075, beira: 0.07 })
    const [x, y] = na(c, 0.52, 0.3)
    porCaco(c, cena, { x, y, ang: 0.3 }, 5, 3.4, tons, 97)
  },
  tamborSolto: (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    const tons = tonsDaRuina(c.m.pedra)
    const raio = Math.min(raioDaColuna(c), c.hw * 0.26)
    const luz = luzNaCoisa(c.giro, 0)
    const [dx, dy] = na(c, -0.62, 0)
    porTambor(c, cena, { x: dx, y: dy, ang: -0.16, meio: Math.min(raio * 1.18, c.hw * 0.33), raio: raio * 0.94, pontas: ['cortada', 'cortada'], rola: 0.1, sem: 103 }, tons, { dist: 2, forca: 0.4, suave: 1.2 })
    const [x, y] = na(c, 0.14, -0.05)
    const r = raio * 0.98
    const lado = r * FURO
    const furo: readonly Ponto[] = [[-lado, -lado * 0.8], [lado * 0.9, -lado], [lado, lado * 0.85], [-lado * 0.85, lado]]
    const claro = racha([...furo, furo[0]], luz, tons, 0.8, 0.22)
    const riscos = [racha([[r * 0.56, -r * 0.52], [r * 0.42, -r * 0.34], [r * 0.48, -r * 0.2], [r * 0.16, -r * 0.06]], luz, tons, 0.6), racha([[-r * 0.5, r * 0.8], [-r * 0.36, r * 0.52], [-r * 0.46, r * 0.36]], luz, tons, 0.5)]
    const fundo: Rgb = [tons[0][0] * 0.42, tons[0][1] * 0.42, tons[0][2] * 0.42]
    const mordida: readonly Ponto[] = [[0.18, -1.2], [0.3, -0.84], [0.52, -0.8], [0.56, -0.52], [0.8, -0.5], [1.2, -0.3], [1.2, -1.2]].map(([u, v]): Ponto => [u * r, v * r])
    porRoda(c, cena, { x, y, raio: r, face: 4.4, altura: 0.5, rola: 0.12, sem: 107, mordida }, tons, (px, py, s, escala) => {
      for (const q of riscos) q(px, py, s, escala)
      claro(px, py, s, escala)
      const dentro = Math.max(Math.abs(px), Math.abs(py)) - lado * 0.92
      tingir(s, fundo, 0.92 * Math.max(0, Math.min(1, 0.5 - dentro * escala)))
    })
    const cacos: readonly (readonly [number, number, number, number, number])[] = [[0.56, 0.36, 0.5, 8, 5], [0.7, -0.44, -0.4, 6, 4], [0.86, 0.12, 1.1, 4.6, 3.2]]
    cacos.forEach(([px, py, ang, a, b], i) => { const [cx, cy] = na(c, px, py, DO_CACO); porCaco(c, cena, { x: cx, y: cy, ang }, a, b, tons, 111 + i * 3) })
    porPedrisco(c, cena, [[...na(c, 0.6, -0.1), 8, 8], [...na(c, 0.88, 0.5), 5, 5], [...na(c, -0.26, 0.7), 4, 4]], tons, 800)
  },
  tocoEmPe: (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    const tons = tonsDaRuina(c.m.pedra)
    const luz = luzNaCoisa(c.giro, 0)
    const lado = Math.min(c.hh - FOLGA_DA_COLUNA - 1.8, c.hw * 0.3)
    const x0 = -c.hw + FOLGA_DA_COLUNA + lado + 0.6
    const y0 = -paraBaixo(c.giro)[1] * 1.4
    porPlintoComToro(c, cena, { x: x0, y: y0, ang: 0 }, lado, tons)
    const raio = lado * 0.76
    porRoda(c, cena, { x: x0, y: y0 - paraBaixo(c.giro)[1] * 2, raio, face: 3.4, altura: 0.95, rola: 0.05, sem: 131 }, tons, () => undefined)
    porQuebraDoToco(c, cena, { x: x0, y: y0 - paraBaixo(c.giro)[1] * 2, ang: 0 }, raio, luz, tons)
    const [px, py] = na(c, 0.02, 0.18)
    porTambor(c, cena, { x: px, y: py, ang: 0.42, meio: raio * 0.86, raio: raio * 0.66, pontas: ['rota', 'rota'], rola: 0.14, sem: 139, altura: 0.4 }, tons, { dist: 2, forca: 0.4, suave: 1.2 })
    const cacos: readonly (readonly [number, number, number, number, number])[] = [[0.3, -0.5, -0.3, 7.4, 4.8], [0.46, 0.44, 0.7, 6.2, 4.2], [0.66, -0.16, 0.2, 5, 3.6], [0.84, 0.34, -0.6, 3.8, 2.8]]
    cacos.forEach(([qx, qy, ang, a, b], i) => { const [cx, cy] = na(c, qx, qy, DO_CACO); porCaco(c, cena, { x: cx, y: cy, ang }, a, b, tons, 141 + i * 3) })
    porPedrisco(c, cena, [[...na(c, 0.2, 0.62), 7, 7], [...na(c, 0.56, 0.1), 8, 7], [...na(c, 0.86, -0.4), 6, 4]], tons, 820)
  },
}

/** A base em pé, vista de cima: o plinto quadrado e, nele, o toro redondo onde o fuste assentava. */
function porPlintoComToro(c: ContextoDoMovel, cena: Cena, lugar: Lugar, lado: number, tons: TonsDaPedra): void {
  const pontos = bloco(lado, lado, 121, 0.6)
  const forma = levada(caixa(-lado, -lado, lado, lado, 1), lugar)
  cena.sombras.push(contato(forma), { forma, z: 0.16 * c.g })
  porPedraTalhada(c, cena, {
    ...lugar,
    pontos,
    tons,
    mat: c.m.pedra,
    sem: 121,
    tom: 0.94,
    chanfro: 2.2,
    canto: 1.2,
    lascas: [{ x: lado * 0.93, y: -lado * 0.93, rumo: -Math.PI / 4, meia: 6, fundo: 4.6 }, { x: -lado, y: lado * 0.5, rumo: Math.PI, meia: 3.6, fundo: 2.8 }],
    riscos: [racha([[lado * 0.98, lado * 0.62], [lado * 0.8, lado * 0.74], [lado * 0.72, lado * 0.66]], luzNaCoisa(c.giro, 0), tons, 0.45)],
  })
  const [dentro, fora] = [lado * 0.7, lado * 0.95]
  const luz = luzNaCoisa(c.giro, 0)
  const { x: x0, y: y0 } = lugar
  cena.partes.push(
    c.peca({ b: [x0 - fora, y0 - fora, x0 + fora, y0 + fora], d: (x, y) => Math.hypot(x - x0, y - y0) - fora }, c.m.pedra, {
      tabua: 0,
      bisel: 0,
      contorno: 0.16,
      semente: 123,
      projeta: { dist: 2, forca: 0.44, suave: 1 },
      textura: (_u, _v, x, y, _p, s) => {
        const [px, py] = [x - x0, y - y0]
        const longe = Math.hypot(px, py) || 1
        const g = inclinacaoDoRolo(Math.min(1, ((longe - dentro) / (fora - dentro)) * 2 - 1) * 0.9)
        porTom(s, tons, tomDoPlano(luz, (g * px) / longe, (g * py) / longe) + 0.1 + 0.4 * ruido(px * 0.16 + 5, py * 0.16), 1)
        semEstourar(s)
      },
    }),
  )
}

/** A quebra do toco: o miolo áspero de duas alturas, e a racha que o abre de fora a fora. */
function porQuebraDoToco(c: ContextoDoMovel, cena: Cena, lugar: Lugar, raio: number, luz: Ponto, tons: TonsDaPedra): void {
  const volta = (de: number, ate: number, n: number, sem: number): Ponto[] =>
    Array.from({ length: n }, (_, i): Ponto => {
      const a = de + ((ate - de) * i) / (n - 1)
      const r = raio * (0.86 + 0.13 * hash(i, sem, 4731))
      return [Math.cos(a) * r, Math.sin(a) * r]
    })
  /** A linha da racha, de cima para baixo: os dois lados dela não têm a mesma altura. */
  const linha: readonly Ponto[] = [[raio * 0.36, -raio * 0.8], [raio * 0.12, -raio * 0.44], [raio * 0.3, -raio * 0.12], [raio * 0.02, raio * 0.24], [raio * 0.16, raio * 0.52], [-raio * 0.06, raio * 0.86]]
  const baixo: Ponto[] = [...volta(-1.05, 1.5, 7, 3), ...[...linha].reverse().map(([x, y]): Ponto => [x + 0.8, y])]
  const alto: Ponto[] = [...linha, ...volta(1.85, 5, 8, 7)]
  const comum = { ...lugar, tons, mat: c.m.pedra, canto: 0.5, roida: 0.4 }
  porPedraTalhada(c, cena, { ...comum, pontos: baixo, partidos: [0, 1, 2, 3, 4, 5], larguraDaQuebra: raio * 0.2, sem: 151, tom: 0.84, chanfro: 1.4 })
  porPedraTalhada(c, cena, {
    ...comum,
    pontos: alto,
    partidos: [0, 1, 2, 3, 4, 7, 9, 11],
    larguraDaQuebra: raio * 0.2,
    sem: 157,
    tom: 1.03,
    chanfro: 1.6,
    projeta: { dist: 3.4, forca: 0.5, suave: 1.2 },
    riscos: [racha([[-raio * 0.84, raio * 0.1], [-raio * 0.5, 0], [-raio * 0.34, raio * 0.16], [-raio * 0.06, raio * 0.04]], luz, tons, 0.5)],
  })
}
