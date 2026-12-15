/**
 * O RESPIRO DE PERSIANA (14/12/2026): uma caixa baixa de ferro rebitada, com lâminas inclinadas de cobre por onde o ar
 * sai e um capelo em cima delas, para a chuva não entrar. Uma das lâminas entortou.
 *
 * O TAMANHO: a caixa tem 0,95 x 0,6 casa numa pegada de uma casa; numa pegada larga ela enche a altura. Maior, ganha
 * lâminas e montantes, e não lâminas gordas.
 */
import { hash, type Rgb } from '../../../ruido'
import { AZINHAVRE, cruzar, somar, unitario } from '../daTrelica/ferro'
import { quina } from '../doCorpoEmPe/chapaEmPe'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import { faceNaTela, NA_FACE, naFace, retangulo } from '../doCorpoEmPe/faces'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { poligono, type Ponto } from '../formas'
import { ruido, type Sombra } from '../motor'
import type { PecaNaVista } from '../tubosEmDuasVistas'
import { barraDa, chapaDa, ESCURO, sombraRasa, type Obra } from './obra'

const ALTURA = 9
const MOLDURA = 4.7
const PASSO_DAS_LAMINAS = 4.15
const VAO_DOS_MONTANTES = 52
const ESCURO_COM_GAS: Rgb = [0x56, 0x42, 0x64]
/** Para onde a lâmina olha: para cima e um pouco para o capelo. Mais tombada que isto, na 3/4 ela viraria só um fio. */
const LAMINA: Ponto3 = [0, -0.26, 0.966]

/** A caixa: meia largura e meia altura (px), e a grossura dos detalhes. */
export interface Caixa {
  readonly a: number
  readonly b: number
  readonly d: number
}

export function caixaDaPersiana(hw: number, hh: number): Caixa {
  const a = hw * 0.95
  const b = Math.min(hh * 0.95, a * 0.64)
  return { a, b, d: Math.min(2.2, Math.max(0.7, Math.sqrt(b / 17))) }
}

/** A altura da caixa (px): de onde a borra escorre e o gás sai. */
export function alturaDaPersiana(d: number): number {
  return ALTURA * d
}

/** O chão da caixa, atrás das lâminas. */
function fundoNaVista(o: Obra, c: Caixa, comGas: boolean): PecaNaVista {
  const m = 2 * o.d
  const cantos = [[-c.a + m, -c.b + m], [c.a - m, -c.b + m], [c.a - m, c.b - m], [-c.a + m, c.b - m]].map(([x, y]): Ponto => {
    const [X, Y, z] = o.girado([x, y, ALTURA * o.d])
    return [X, Y - o.olhar * z]
  })
  return {
    forma: poligono(cantos),
    mat: o.moldura.mat,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente: o.semente + 1,
      textura: (_u, _v, X, Y, peca, s) => {
        for (let i = 0; i < 3; i += 1) s[i] = ESCURO[i]
        if (comGas) puxar(s, ESCURO_COM_GAS, 0.6 + ruido((X * 0.08) / o.d + peca.su, (Y * 0.08) / o.d))
        assentar(s)
      },
    },
  }
}

/**
 * Uma lâmina inclinada, de `a` até `b`: a beira de fora pega a luz, e dali para dentro ela some na sombra da lâmina de
 * cima. É esse escuro em cima de cada uma que diz que o ar passa ali.
 */
function laminaNaVista(o: Obra, a: Ponto3, b: Ponto3, alta: number, vira: Ponto3, semente: number): PecaNaVista[] {
  const { d, grade } = o
  const u = unitario(somar(b, a, -1))
  const v = unitario(cruzar(u, unitario(vira)))
  const meia = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2
  const tela = faceNaTela({ o: o.girado([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]), u: o.girado(u), v: o.girado(v) }, o.olhar)
  if (!tela.visivel) return []
  return [
    {
      forma: naFace(tela, retangulo(-meia, -alta / 2, meia, alta / 2)),
      mat: grade.mat,
      o: {
        bisel: 0,
        contorno: 0.36,
        metal: 0,
        semente,
        projeta: { dist: 1.5 * d, forca: 0.5, suave: 0.9 * d },
        textura: (_u, _v, X, Y, peca, s) => {
          tela.ler(X, Y)
          const ao = NA_FACE.u / d
          // 0 na beira de fora, 1 lá dentro.
          const t = NA_FACE.v / alta + 0.5
          const grao = ruido(ao * 0.06 + peca.su, t * 1.4 + peca.sv)
          const direta = tela.direta * 0.86 + grao * 0.3
          pintarTom(grade.tons, direta, s)
          // A beira dobrada: um fio de metal vivo, que falha onde a tinta ainda segura.
          const beira = quina(t * alta - 0.7 * d, 0.95 * d) * (0.45 + 0.55 * degrau(-0.2, 0.2, ruido(ao * 0.11 + peca.sv, 5.2)))
          puxar(s, grade.tons.faixa, 0.8 * beira * degrau(0, 0.5, tela.direta))
          const escorre = degrau(0.04, 0.34, ruido(ao * 0.2 + peca.sv, 1.7 + t * 0.4))
          if (escorre > 0.02) enferrujar(s, 0.5 * escorre * (1 - beira), 0.5 + grao, Math.max(0.1, direta))
          // O azinhavre é o que separa o cobre velho da madeira.
          puxar(s, AZINHAVRE, 0.62 * degrau(-0.06, 0.26, ruido(ao * 0.075 + peca.su * 3, 8.8 + t * 0.5)) * (1 - 0.8 * beira))
          const naSombra = degrau(0.34, 0.86, t)
          clarear(s, 1 - 0.42 * naSombra)
          puxar(s, ESCURO, 0.86 * naSombra * naSombra)
          assentar(s)
        },
      },
    },
  ]
}

/** As lâminas de cobre, em colunas entre os montantes: de baixo para cima, cada uma faz sombra na de baixo. */
function laminasNaVista(o: Obra, c: Caixa): PecaNaVista[] {
  const { d } = o
  const [ai, bi] = [c.a - (MOLDURA - 0.8) * d, c.b - MOLDURA * d]
  const n = Math.max(3, Math.round((2 * bi) / (PASSO_DAS_LAMINAS * d)))
  const colunas = Math.max(1, Math.round((2 * ai) / (VAO_DOS_MONTANTES * d)))
  const passo = (2 * bi) / n
  const z = (ALTURA - 2.6) * d
  const pecas: PecaNaVista[] = []
  for (let col = 0; col < colunas; col += 1) {
    const [x0, x1] = [-ai + (2 * ai * col) / colunas, -ai + (2 * ai * (col + 1)) / colunas]
    // Numa caixa comprida só algumas colunas levaram pancada: uma em cada coluna viraria enfeite.
    const torta = col > 0 && hash(col, o.semente, 684) > 0.4 ? -1 : 1 + Math.floor(hash(col, o.semente, 681) * (n - 2))
    for (let i = n - 1; i >= 0; i -= 1) {
      const y = -bi + (i + 0.5) * passo
      const folga = (hash(i, col + o.semente, 682) - 0.5) * 0.5 * d
      const lamina = (a: Ponto3, b: Ponto3, j: number, vira: Ponto3): PecaNaVista[] => laminaNaVista(o, a, b, passo * 1.16, vira, o.semente + 200 + col * 40 + i * 2 + j)
      if (i !== torta) {
        pecas.push(...lamina([x0, y + folga, z], [x1, y - folga, z], 0, LAMINA))
        continue
      }
      // A lâmina que levou a pancada dobra numa quina só e abre o vão de cima.
      const meio = x0 + (x1 - x0) * (0.34 + 0.3 * hash(col, o.semente, 683))
      const cedeu: Ponto3 = [meio, y + 0.36 * passo, z - 1.4 * d]
      pecas.push(...lamina([x0, y, z], cedeu, 0, [0.06, -0.42, 0.9]), ...lamina(cedeu, [x1, y, z], 1, [-0.06, -0.08, 1]))
    }
  }
  // Os montantes que seguram as lâminas, numa caixa comprida.
  for (let col = 1; col < colunas; col += 1) {
    const x = -ai + (2 * ai * col) / colunas
    pecas.push(barraDa(o, o.moldura, { a: [x, -bi - d, (ALTURA - 0.6) * d], b: [x, bi + d, (ALTURA - 0.6) * d], vira: [0, 0, 1], larg: 4.4 * d, alto: 2.4 * d }, { semente: o.semente + 180 + col, ferrugem: 0.8, dasPontas: 8, afastada: 2 * d }))
  }
  return pecas
}

/** Os quatro lados da caixa (na 3/4 aparece o da frente). */
function ladosNaVista(o: Obra, { a, b }: Caixa): PecaNaVista[] {
  const z = ALTURA * o.d
  const lados = [
    { de: [-a, b], ate: [a, b], vira: [0, 1] },
    { de: [a, -b], ate: [-a, -b], vira: [0, -1] },
    { de: [a, b], ate: [a, -b], vira: [1, 0] },
    { de: [-a, -b], ate: [-a, b], vira: [-1, 0] },
  ]
  return lados.flatMap(({ de, ate, vira }, i) =>
    chapaDa(o, o.moldura, { contorno: [[de[0], de[1], 0], [ate[0], ate[1], 0], [ate[0], ate[1], z], [de[0], de[1], z]], vira: [vira[0], vira[1], 0], rebites: [], grossa: 0, raioDoRebite: 1 }, { semente: o.semente + 140 + i, ferrugem: 0.9 }),
  )
}

/** A moldura: quatro chapas rebitadas por cima das pontas das lâminas. */
function molduraNaVista(o: Obra, { a, b }: Caixa): PecaNaVista[] {
  const { d } = o
  const [z, f, canto] = [ALTURA * d, MOLDURA * d, 1.8 * d]
  const naMoldura = { vira: [0, 0, 1] as Ponto3, grossa: 1.6 * d, raioDoRebite: 1.2 * d }
  const velha = { ferrugem: 0.9, afastada: 1.8 * d }
  const n = Math.max(3, Math.round((2 * a) / (11 * d)))
  const deitada = (s: 1 | -1, semente: number): PecaNaVista[] =>
    chapaDa(
      o,
      o.moldura,
      {
        ...naMoldura,
        contorno: [[-a + canto, s * b, z], [a - canto, s * b, z], [a, s * (b - canto), z], [a, s * (b - f), z], [-a, s * (b - f), z], [-a, s * (b - canto), z]],
        rebites: Array.from({ length: n }, (_, i): Ponto3 => [-a + ((i + 0.5) * 2 * a) / n, s * (b - f / 2), z]),
      },
      { semente, ...velha },
    )
  const meio = Math.max(1, Math.round((2 * (b - f)) / (15 * d)))
  const dePe = (s: 1 | -1, semente: number): PecaNaVista[] =>
    chapaDa(
      o,
      o.moldura,
      {
        ...naMoldura,
        contorno: [[s * a, -b + f, z], [s * a, b - f, z], [s * (a - f), b - f, z], [s * (a - f), -b + f, z]],
        rebites: Array.from({ length: meio }, (_, i): Ponto3 => [s * (a - f / 2), -b + f + ((i + 0.5) * 2 * (b - f)) / meio, z]),
      },
      { semente, ...velha },
    )
  return [...dePe(-1, o.semente + 151), ...dePe(1, o.semente + 152), ...deitada(-1, o.semente + 153), ...deitada(1, o.semente + 154)]
}

/** O capelo: uma aba em rampa, presa atrás e mais baixa na frente. */
function capeloNaVista(o: Obra, { a, b }: Caixa): PecaNaVista[] {
  const { d } = o
  const z = ALTURA * d
  const [aba, canto] = [1.6 * d, 1.8 * d]
  return chapaDa(
    o,
    o.moldura,
    {
      contorno: [[-a - aba + canto, -b - 2 * d, z + 5 * d], [a + aba - canto, -b - 2 * d, z + 5 * d], [a + aba, -b + 6.4 * d, z + 2.6 * d], [-a - aba, -b + 6.4 * d, z + 2.6 * d]],
      vira: [0, 0.27, 0.96],
      rebites: [[-a + 3 * d, -b + 1.4 * d, z + 4 * d], [a - 3 * d, -b + 1.4 * d, z + 4 * d]],
      grossa: 1.4 * d,
      raioDoRebite: 1.2 * d,
      chanfro: 1.2,
    },
    { semente: o.semente + 160, ferrugem: 0.8, afastada: 3.4 * d },
  )
}

/** A persiana, de baixo para cima. `entre` entra depois da moldura e antes do capelo (a borra que escorre por ela). */
export function persianaNaVista(o: Obra, c: Caixa, comGas: boolean, entre: readonly PecaNaVista[] = []): PecaNaVista[] {
  return [...ladosNaVista(o, c), fundoNaVista(o, c, comGas), ...laminasNaVista(o, c), ...molduraNaVista(o, c), ...entre, ...capeloNaVista(o, c)]
}

export function sombraDaPersiana(o: Obra, { a, b }: Caixa): Sombra[] {
  const [X, Y] = o.girado([a, b, 0]).map(Math.abs)
  return [sombraRasa(([x, y]) => poligono([[-X, Y], [-X, -Y], [X, -Y], [X + x, -Y + y], [X + x, Y + y], [-X + x, Y + y]]), (ALTURA + 1.5) * o.d, o.d)]
}
