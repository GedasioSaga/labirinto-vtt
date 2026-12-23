/**
 * MÃO COLOSSAL DE PEDRA (22/12/2026, família "Pedaços de colosso e carranca" do item 16 do goal): a mão do mesmo colosso caído
 * (`colossoCaido.ts`), vista de cima, em quatro jeitos de encontrá-la: a palma para o céu, larga o bastante para uma luta ou um
 * altar; a garra que rompe o chão; o punho; e a palma quebrada, com dois dedos no chão ao lado.
 *
 * É esculpida no mesmo barro (`barroDoColosso.ts`): cada dedo é um membro roliço com as dobras e a almofada, os vãos entre eles
 * caem até o chão e ficam escuros sozinhos, e as linhas da palma são sulco no relevo com um fio fino em cima.
 */
import { G, type ContextoDoMovel } from './contexto'
import { poligono, type Caixa, type Ponto } from './formas'
import type { Cena } from './motor'
import { hash } from '../../ruido'
import { liso, noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { escadaDoColosso, esculpir, porEscultura, porSombraDoColosso, quebradico, risco, TERRA, trinca, type Fenda } from './apoioDoColosso'
import { aParte, cordao, curvo, duna, espelhar, faixaEntalhada, levar, massa, membro, pedaco, puxar, quebrar, type Gesto, type Lugar, type Monte, type No } from './barroDoColosso'

const TAMANHO: Ponto = [3.5 * G, 5 * G]
const MEIA: Ponto = [TAMANHO[0] / 2, TAMANHO[1] / 2]
const PASSO = 1

// ---------- a palma para cima ----------

/** Um dedo esticado: da raiz à ponta, e o raio nas duas. */
interface Dedo {
  readonly raiz: Ponto
  readonly ponta: Ponto
  readonly raio: number
}
const DEDOS: readonly Dedo[] = [
  { raiz: [33, -4], ponta: [39, -104], raio: 14 },
  { raiz: [4, -10], ponta: [5, -124], raio: 14.6 },
  { raiz: [-25, -8], ponta: [-28, -110], raio: 14 },
  { raiz: [-52, 2], ponta: [-60, -74], raio: 12.4 },
]

/** Um ponto no caminho do dedo: 0 = a raiz, 1 = a ponta. */
const noDedo = ({ raiz, ponta }: Dedo, t: number): Ponto => [raiz[0] + (ponta[0] - raiz[0]) * t, raiz[1] + (ponta[1] - raiz[1]) * t]
/** Onde o dedo dobra. */
const DOBRAS = [0.4, 0.7] as const

/** O dedo com as almofadas, as duas dobras e a ponta de plano claro, um pouco erguida. */
function dedoEsticado(d: Dedo): Gesto[] {
  const { raio } = d
  const giro = Math.atan2(d.ponta[0] - d.raiz[0], -(d.ponta[1] - d.raiz[1]))
  const nos = ([[0, 1.04, 13], [DOBRAS[0], 0.98, 12], [DOBRAS[1], 0.92, 11], [0.97, 0.74, 15]] as const).map(([t, r, z]): No => [...noDedo(d, t), raio * r, z])
  const travessa = (t: number): No[] => {
    const [x, y] = noDedo(d, t)
    return [[x - raio * 0.8, y - 1.5, 4.2, -3.5], [x, y, 4.6, -4.8], [x + raio * 0.8, y - 1.5, 4.2, -3.5]]
  }
  const almofada = (t: number, comprida: number, alto: number): Gesto => puxar(...noDedo(d, t), raio * 0.8, comprida, alto, giro, 1.5)
  return [
    membro(nos, 0.78),
    almofada(0.2, 17, 3.5),
    almofada(0.55, 14, 3.5),
    almofada(0.87, 13, 4.5),
    puxar(...noDedo(d, 0.93), raio * 0.62, raio * 0.6, 3.4, giro, 2, 0.1),
    ...DOBRAS.map((t) => cordao(travessa(t))),
  ]
}

const dobrasDoDedo = (d: Dedo): Fenda[] =>
  DOBRAS.map((t) => {
    const [x, y] = noDedo(d, t)
    return risco([[x - d.raio * 0.82, y - 1.8], [x, y + 0.4], [x + d.raio * 0.82, y - 1.8]], 0.95, 0.6)
  })

/** As linhas da palma: a do coração, a da cabeça e a da vida; e as dobras do pulso. */
const LINHAS: readonly (readonly Ponto[])[] = [
  [[-66, 18], [-46, 12], [-22, 12], [4, 7], [20, -4]],
  [[48, 16], [26, 21], [2, 32], [-24, 47], [-48, 57]],
  [[48, 18], [26, 30], [12, 50], [7, 74], [12, 98]],
]
const PULSO: readonly Ponto[] = [[-46, 101], [-20, 106], [8, 106], [34, 101]]

const POLEGAR: readonly No[] = curvo([[30, 78, 20, 10], [56, 52, 18.5, 12], [76, 20, 15.5, 12], [84, -10, 11.5, 15]])

/** A palma inteira, a mão direita, com os dedos para o alto da folha. `faltam` = os dedos que não estão mais lá. */
function palma(faltam: readonly number[] = []): Gesto[] {
  return [
    ...DEDOS.flatMap((d, i) => (faltam.includes(i) ? [] : dedoEsticado(d))),
    membro(POLEGAR, 0.8),
    puxar(66, 38, 13, 18, 4, 0.6, 1.5),
    puxar(82, -2, 9.5, 12, 4.5, 0.25, 1.8, 0.06),
    cordao([[60, 20, 4.2, -3.5], [72, 27, 4.6, -4.5], [86, 28, 4.2, -3.5]]),
    massa([[-20, 52, 22], [2, 57, 27], [40, 58, 29], [78, 51, 28], [102, 42, 26], [132, 41, 24]], 4, -8),
    // As almofadas: a raiz de cada dedo, a do polegar e a do outro lado; e a cova do meio.
    ...DEDOS.map(({ raiz: [x, y] }) => puxar(x, y + 10, 15, 11, 5, 0, 1.4)),
    puxar(27, 64, 27, 44, 13, 0.42, 1.5),
    puxar(-46, 66, 21, 44, 9, 0.06, 1.5),
    puxar(-8, 38, 38, 30, -8),
    ...LINHAS.map((l) => cordao(l.map(([x, y]): No => [x, y, 5, -3.2]))),
    cordao(PULSO.map(([x, y]): No => [x, y, 5, -3.6])),
  ]
}
const fendasDaPalma = (faltam: readonly number[] = []): Fenda[] => [
  ...DEDOS.flatMap((d, i) => (faltam.includes(i) ? [] : dobrasDoDedo(d))),
  ...LINHAS.map((l) => risco(l, 1.05, 0.66)),
  risco(PULSO, 0.9, 0.6),
  risco([[61, 21], [72, 27.5], [84, 29]], 0.9, 0.6),
]

const CONTORNO_DA_PALMA: readonly (readonly Ponto[])[] = [
  [[-70, -78], [-38, -116], [5, -134], [50, -108], [50, 20], [40, 128], [-50, 128], [-68, 60]],
  [[30, 96], [70, 58], [96, 0], [94, -18], [74, -14], [40, 40]],
]

/** A PALMA PARA CIMA: os dedos juntos, o polegar aberto e o pulso partido, com os blocos dele em volta. */
export function montarMaoColossal(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: -10, y: 2, ang: 0.05 }
    const pedra = c.m.pedra
    const caixa: Caixa = [-96, -142, 114, 146]
    const montes: Monte[] = [[-58, 116, 44, 34, 17], [-4, 132, 62, 24, 16], [50, 118, 46, 32, 18], [-78, 78, 26, 40, 9]]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: CONTORNO_DA_PALMA,
      soltos: [[92, 126], [-88, 122]],
      passo: PASSO,
      sem: 71,
      alto: 44,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 31),
      planos: 1.3,
      face: 24,
      limo: -0.06,
      gestos: [
        ...palma(),
        quebrar({ x: -8, y: 112, rumo: 1.5, queda: 0.95, alto: 29, face: 15, aspera: 10, sem: 79 }, [-60, 92, 60, 142]),
        pedaco([[52, 100], [68, 92], [80, 104], [74, 122], [56, 120]], 19, [0.2, -0.16], 0.04),
        pedaco([[78, 122], [90, 118], [94, 130], [82, 134]], 9, [-0.2, 0.2], 0.03),
        pedaco([[-80, 104], [-68, 100], [-62, 112], [-72, 122], [-84, 116]], 13, [0.2, 0.1], 0.04),
        pedaco([[48, 82], [56, 78], [60, 86], [52, 91]], 7, [0.1, 0.2], 0.03),
      ],
      fendas: [
        ...fendasDaPalma(),
        trinca([[2, 126], [-6, 100], [10, 78], [-4, 56], [-16, 40]], 51, 0.95, 3),
        trinca([[-40, -52], [-26, -58], [-14, -50]], 53, 0.8, 2),
        trinca([[56, 60], [66, 44], [62, 30]], 57, 0.7, 2),
      ],
    })
    porSombraDoColosso(c, q, e, 24)
    porEscultura(c, q, e, pedra, 71)
  })
}

// ---------- a mão quebrada ----------

/** A QUEBRADA: a outra mão, sem o indicador e o médio, que caíram ao lado, e com a palma rachada de fora a fora. */
export function montarMaoQuebrada(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: 4, y: 10, ang: 0.24 }
    const pedra = c.m.pedra
    const caixa: Caixa = [-122, -152, 108, 138]
    const montes: Monte[] = [[-44, 118, 50, 34, 20], [18, 128, 62, 26, 20], [54, 98, 34, 44, 16], [-82, 74, 30, 44, 12]]
    /** O toco de um dedo: a raiz dele, partida em faces. */
    const toco = ([x, y]: Ponto, raio: number, sem: number): Gesto =>
      aParte([x - 22, y - 44, x + 22, y + 22], [
        membro([[x, y + 8, raio, 13], [x, y - 34, raio, 13]], 0.78),
        quebrar({ x, y: y - 14, rumo: -1.7, queda: 1.1, alto: 24, face: 10, aspera: 8, sem }, [x - 22, y - 50, x + 22, y + 22]),
      ])
    /** Um pedaço de dedo no chão, com a quebra numa ponta. */
    const caido = (x: number, y: number, rumo: number, comprido: number, raio: number, sem: number): Gesto => {
      const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
      const em = (t: number, r: number, z: number): No => [x + co * comprido * t, y + si * comprido * t, raio * r, z]
      return aParte([x - comprido, y - comprido, x + comprido, y + comprido], [
        membro([em(-0.5, 1, 7), em(0.05, 0.95, 7), em(0.46, 0.78, 7)], 0.78),
        cordao([[x + co * 2 - si * raio, y + si * 2 + co * raio, 4, -3], [x + co * 2 + si * raio, y + si * 2 - co * raio, 4, -3]]),
        quebrar({ x: x - co * comprido * 0.4, y: y - si * comprido * 0.4, rumo: rumo + Math.PI, queda: 1.1, alto: 17, face: 9, aspera: 7, sem }, [x - comprido, y - comprido, x + comprido, y + comprido]),
      ])
    }
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: CONTORNO_DA_PALMA.map((parte) => parte.map(([x, y]): Ponto => [-x, y])),
      soltos: [[-92, -112], [96, -80]],
      passo: PASSO,
      sem: 83,
      alto: 44,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 37),
      planos: 1.4,
      face: 24,
      limo: 0.1,
      gestos: [
        ...espelhar(palma([0, 1])),
        toco([-33, -4], 14, 89),
        toco([-4, -10], 14.6, 97),
        caido(-58, -72, -2.1, 54, 12.6, 101),
        caido(-10, -96, -0.9, 50, 12.4, 103),
        // A racha que atravessa a palma, funda, e o pulso partido.
        cordao([[-62, 22, 5, -9], [-34, 34, 5.5, -12], [-10, 30, 5, -12], [16, 46, 5.5, -11], [44, 40, 5, -9], [66, 52, 4, -7]]),
        quebrar({ x: 8, y: 108, rumo: 1.62, queda: 1, alto: 29, face: 14, aspera: 10, sem: 107 }, [-60, 88, 62, 136]),
        pedaco([[-70, 8], [-60, 2], [-54, 12], [-64, 18]], 9, [0.2, 0.1], 0.04),
        pedaco([[-40, -44], [-32, -50], [-26, -42], [-35, -36]], 7, [0.1, 0.2], 0.04),
      ],
      fendas: [
        ...LINHAS.map((linha) => risco(linha.map(([x, y]): Ponto => [-x, y]), 0.95, 0.5)),
        ...[2, 3].flatMap((i) => dobrasDoDedo({ ...DEDOS[i], raiz: [-DEDOS[i].raiz[0], DEDOS[i].raiz[1]], ponta: [-DEDOS[i].ponta[0], DEDOS[i].ponta[1]] })),
        trinca([[-62, 22], [-34, 34], [-10, 30], [16, 46], [44, 40], [66, 52]], 61, 1.7, 2),
        trinca([[-10, 30], [-16, 56], [-6, 78], [-18, 100]], 67, 1, 3),
        trinca([[16, 46], [30, 66], [26, 88]], 69, 0.8, 3),
      ],
    })
    porSombraDoColosso(c, q, e, 24)
    porEscultura(c, q, e, pedra, 83)
  })
}

// ---------- a garra ----------

/** Os dedos da garra, vistos por cima: o nó da mão, o joelho do dedo (o ponto mais alto), a última dobra e a ponta fincada. */
const GARRAS: readonly (readonly No[])[] = [
  [[-42, 34, 15, 24], [-74, -4, 14.5, 38], [-84, -38, 12, 22], [-72, -66, 7, 3]],
  [[-20, 14, 16.5, 26], [-42, -42, 16.5, 44], [-50, -84, 13.4, 25], [-38, -114, 7.4, 3]],
  [[8, 6, 17.5, 27], [8, -56, 17.4, 46], [10, -101, 14, 26], [14, -131, 7.6, 3]],
  [[35, 14, 16.5, 26], [58, -42, 16.5, 44], [68, -82, 13.4, 25], [60, -112, 7.4, 3]],
  [[36, 72, 19.5, 22], [72, 46, 18, 36], [90, 10, 14.4, 22], [81, -20, 8, 3]],
]

/** Um torrão de terra: um caco de beira viva, no tamanho `r`. */
function porTorrao(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  const pontos = Array.from({ length: 6 }, (_, i): Ponto => {
    const a = Math.PI * 2 * ((i + 0.5 * hash(i, sem, 5231)) / 6)
    const longe = r * (0.72 + 0.4 * hash(i, sem, 5232))
    return [x + Math.cos(a) * longe, y + Math.sin(a) * longe * 0.9]
  })
  const forma = poligono(pontos)
  cena.sombras.push({ forma, z: r * 0.5, forca: 0.26, suave: 1.2 })
  cena.partes.push(c.peca(forma, liso(TERRA[hash(sem, 3, 5233) > 0.5 ? 3 : 4]), { bisel: r * 0.55, contorno: 0.16, tabua: 0, semente: sem }))
}

/** Uma racha no chão: o fio escuro e torto que abre no buraco e fecha na ponta. */
function porRacha(c: ContextoDoMovel, cena: Cena, caminho: readonly Ponto[], meia: number, sem: number): void {
  const pontos = quebradico(caminho, sem, 2.4, 7)
  const n = pontos.length - 1
  const lado = (s: 1 | -1): Ponto[] =>
    pontos.map(([x, y], i) => {
      const [a, b] = [pontos[Math.max(0, i - 1)], pontos[Math.min(n, i + 1)]]
      const longe = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const r = (meia * (1 - i / n) + 0.3) * s
      return [x - ((b[1] - a[1]) / longe) * r, y + ((b[0] - a[0]) / longe) * r]
    })
  cena.partes.push(c.peca(poligono([...lado(1), ...lado(-1).reverse()]), liso(TERRA[0]), { bisel: 0, contorno: 0, tabua: 0, alfa: 0.59, semente: sem }))
}

/** A GARRA: a mão rompe o chão de costas para o céu, com os joelhos dos dedos no alto e as unhas fincadas na terra. */
export function montarMaoEmGarra(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: -3, y: -15, ang: -0.04, k: 0.9 }
    const caixa: Caixa = [-108, -148, 114, 170]
    const pedra = c.m.pedra
    const montes: Monte[] = [
      // O colarinho de terra: alto dos dois lados e na frente, e o pulso sai do meio dele.
      [-52, 70, 38, 50, 27],
      [56, 74, 38, 50, 27],
      [2, 106, 82, 40, 31],
      ...GARRAS.map((nos): Monte => {
        const [x, y] = levar(l, [nos[3][0], nos[3][1] - 3])
        return [x, y, 19, 16, 13]
      }),
    ]
    porRacha(c, q, [[-66, 98], [-82, 106], [-96, 102]], 2, 5)
    porRacha(c, q, [[-64, 62], [-80, 50], [-95, 54]], 1.8, 7)
    porRacha(c, q, [[70, 60], [84, 48], [96, 50]], 1.8, 9)
    porRacha(c, q, [[66, 102], [82, 112], [96, 108]], 2, 11)
    porRacha(c, q, [[-24, 122], [-32, 131], [-28, 139]], 1.7, 13)
    porRacha(c, q, [[30, 122], [36, 131], [46, 139]], 1.7, 15)
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [
        [[-58, 30], [-34, 0], [40, 0], [58, 50], [48, 110], [-46, 110], [-58, 70]],
        [[-98, -36], [-86, -52], [-70, -20], [-28, 30], [-52, 48], [-90, 4]],
        [[-64, -86], [-48, -100], [-34, -84], [-4, 10], [-34, 24], [-60, -36]],
        [[-6, -100], [8, -118], [24, -100], [26, 6], [-10, 6]],
        [[80, -84], [66, -98], [54, -82], [20, 10], [50, 24], [76, -36]],
        [[104, 10], [92, -6], [76, 6], [20, 70], [44, 92], [90, 52]],
      ],
      passo: PASSO,
      sem: 91,
      alto: 60,
      escada: escadaDoColosso(pedra),
      escadaDaAreia: TERRA,
      areia: duna(l, MEIA, caixa, montes, 43, 0.12),
      planos: 1.4,
      face: 24,
      limo: -0.12,
      gestos: [
        massa([[-2, 44, 24], [22, 54, 33], [56, 52, 36], [92, 44, 30], [122, 40, 20]], 3, -2),
        // Os tendões, dos nós ao pulso, com a pele cavada entre eles.
        ...([[-40, 40, -18], [-19, 22, -8], [8, 14, 2], [33, 22, 12]] as const).map(([x, y, fim]) => cordao([[x, y + 4, 7, 6], [(x + fim) / 2, 64, 7, 5.5], [fim, 104, 6, 3]], 1.3)),
        ...([[-29, 34], [-5, 24], [21, 26]] as const).map(([x, y]) => puxar(x, y + 14, 8, 28, -7)),
        ...GARRAS.flatMap((nos): Gesto[] => {
          const [no, joelho, dobra, ponta] = nos
          const rugas = ([x, y]: No, r: number, de: No, longe: number): Gesto => {
            const [dx, dy] = [x - de[0], y - de[1]]
            const l1 = Math.hypot(dx, dy) || 1
            const [ex, ey] = [dx / l1, dy / l1]
            const [cx, cy] = [x + ex * longe, y + ey * longe]
            return cordao([[cx - ey * r, cy + ex * r, 3, -3.6], [cx + ey * r, cy - ex * r, 3, -3.6]])
          }
          return [
            // Os ossos em reta, e não em curva: é a quina do joelho que faz a garra.
            membro(nos.slice(0, 3), 0.8, 6),
            membro([dobra, [(dobra[0] + ponta[0]) / 2, (dobra[1] + ponta[1]) / 2, dobra[2] * 0.86, 12], [ponta[0], ponta[1], 6.4, 2]], 0.8, 3),
            puxar(no[0], no[1], 14, 13, 7, 0, 1.7),
            puxar(joelho[0], joelho[1], joelho[2] * 0.86, joelho[2] * 0.86, 8, 0, 1.8),
            rugas(joelho, 12, no, -15),
            rugas(joelho, 12, no, 13),
            puxar(dobra[0], dobra[1], 10, 10, 5, 0, 1.7),
            rugas(dobra, 9.5, joelho, 9),
            // A unha, comprida e pontuda.
            aParte([ponta[0] - 24, ponta[1] - 16, ponta[0] + 24, ponta[1] + 34], [membro([[dobra[0] * 0.42 + ponta[0] * 0.58, dobra[1] * 0.42 + ponta[1] * 0.58, 7.2, 14], [ponta[0], ponta[1] - 2, 2.6, 7]], 0.42, 0, 0.2)]),
          ]
        }),
        // O osso do pulso.
        puxar(-28, 92, 12, 12, 7, 0, 1.7),
      ],
      fendas: [
        trinca([[44, 40], [20, 52], [24, 74], [2, 88]], 71, 1, 3),
        trinca([[0, -20], [14, -34], [6, -46]], 73, 0.85, 2.4),
        trinca([[-50, 20], [-42, 38], [-50, 58]], 77, 0.8, 2.4),
      ],
    })
    porSombraDoColosso(c, q, e, 34)
    porEscultura(c, q, e, pedra, 91)
    // Os torrões que ela levantou em volta do buraco.
    for (const [x, y, r, sem] of [
      [-66, 92, 13, 3], [-70, 50, 9, 5], [-40, 117, 12, 7], [0, 125, 11, 9], [38, 119, 12.5, 11], [72, 94, 13, 13], [74, 54, 9.5, 15],
      [-84, 76, 5, 17], [-58, 128, 5, 19], [62, 128, 5.5, 21], [88, 78, 5, 23], [-20, 132, 4, 25], [86, 118, 4, 27], [-86, 120, 4.5, 29],
    ] as const) porTorrao(c, q, x, y, r, sem)
  })
}

// ---------- o punho ----------

/** Os dedos dobrados do punho, do indicador ao mindinho: o eixo, a altura do joelho, a da ponta (px) e o raio. */
const DOBRADOS = [
  [50, -108, -40, 18],
  [16, -117, -34, 18.8],
  [-18, -112, -34, 18],
  [-49, -99, -40, 15.8],
] as const

/** O PUNHO: cortado no meio do antebraço, com o bracelete do colosso, os quatro dedos dobrados na palma e o polegar por cima. */
export function montarPunhoColossal(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: -2, y: 1, ang: -0.14 }
    const caixa: Caixa = [-104, -148, 106, 146]
    const pedra = c.m.pedra
    const montes: Monte[] = [[-60, 104, 44, 46, 20], [-12, 130, 60, 26, 20], [48, 118, 48, 36, 22], [82, 62, 30, 50, 14], [-84, 40, 26, 50, 11]]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [
        [[-64, -106], [-20, -130], [18, -136], [66, -118], [84, -30], [84, 30], [56, 70], [-50, 70], [-72, 20], [-66, -40]],
        [[-52, 60], [58, 60], [50, 130], [-46, 130]],
      ],
      soltos: [[88, 118], [-80, 112]],
      passo: PASSO,
      sem: 103,
      alto: 60,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 47),
      planos: 1.4,
      face: 25,
      limo: -0.1,
      gestos: [
        massa([[-52, 60, 18], [-24, 71, 26], [12, 70, 30], [42, 59, 30], [66, 50, 28], [92, 47, 27], [140, 47, 27]], 4, 0),
        // As duas almofadas da palma, cheias, e a dobra do pulso.
        puxar(-38, 14, 32, 40, 13, 0.1, 1.7),
        puxar(34, 26, 30, 38, 11, 0.4, 1.6),
        cordao([[-4, -26, 7, -7], [-2, 10, 8, -8], [2, 44, 7, -3]]),
        cordao([[-52, 58, 5, -4], [0, 64, 5, -5], [54, 58, 5, -4]]),
        ...DOBRADOS.flatMap(([x, alto, fim, r]): Gesto[] => {
          const dobra = alto + (fim - alto) * 0.56
          return [
            membro([[x, alto, r, 18], [x, alto + 26, r, 28], [x * 0.98, dobra, r * 0.98, 30], [x * 0.95, fim, r * 0.84, 22]], 0.8, 0),
            puxar(x, alto + 6, r * 0.8, 13, 5, 0, 1.7),
            puxar(x, alto + 30, r * 0.74, 13, 3, 0, 1.6),
            cordao([[x - r * 0.82, dobra - 1, 4, -4.4], [x, dobra + 1, 4.6, -5.6], [x + r * 0.82, dobra - 1, 4, -4.4]]),
            // A unha: uma chapa lisa e clara na ponta.
            puxar(x * 0.95, fim - 6, r * 0.6, 11, 4, 0, 5, 0.2),
          ]
        }),
        // O sulco em que as pontas entram na palma.
        cordao([[-62, -24, 6, -6], [-18, -15, 7, -8], [24, -16, 7, -8]]),
        // O polegar, que nasce do pulso e cruza por cima do indicador e do médio.
        membro([[54, 48, 25, 20], [74, 10, 24.5, 28], [70, -26, 21, 34], [38, -50, 19, 38], [2, -52, 15.4, 36]], 0.76, 4),
        puxar(72, -8, 19, 21, 6, 0.1, 1.7),
        puxar(42, -48, 15, 14, 5, 0, 1.7),
        cordao([[50, -66, 3.6, -4], [48, -46, 4.4, -5], [54, -28, 3.6, -4]]),
        puxar(5, -53, 12.5, 9.4, 4.6, 0.05, 5, 0.2),
        // O bracelete, e o antebraço cortado em reto com o furo da cavilha.
        faixaEntalhada([-60, 72, 60, 114], (x) => x + 200, (_x, y) => y - 92, 15, 5.5, 19),
        quebrar({ x: 2, y: 116, rumo: Math.PI / 2 + 0.05, queda: 1.6, alto: 34, face: 70, aspera: 2, sem: 109, tom: 0.03 }, [-66, 90, 68, 146]),
        puxar(2, 127, 11, 6, -16, 0, 4, -0.55),
        pedaco([[68, 96], [82, 92], [88, 106], [77, 118], [66, 110]], 22, [0.2, -0.16], 0.04),
        pedaco([[-84, 98], [-72, 94], [-68, 106], [-78, 112]], 14, [-0.2, 0.2], 0.03),
      ],
      fendas: [
        ...DOBRADOS.map(([x, alto, fim, r]) => {
          const dobra = alto + (fim - alto) * 0.56
          return risco([[x - r * 0.84, dobra - 1], [x, dobra + 1.6], [x + r * 0.84, dobra - 1]], 1, 0.6)
        }),
        // O contorno das unhas que o polegar deixa ver.
        ...DOBRADOS.slice(2).map(([x, , fim, r]) => risco([[x * 0.95 - r * 0.56, fim - 2], [x * 0.95 - r * 0.5, fim - 13], [x * 0.95, fim - 17], [x * 0.95 + r * 0.5, fim - 13], [x * 0.95 + r * 0.56, fim - 2]], 0.8, 0.5)),
        risco([[16, -45], [17, -54], [12, -61], [0, -62]], 0.8, 0.5),
        risco([[50, -66], [46, -47], [54, -28]], 1, 0.6),
        trinca([[-68, 30], [-46, 24], [-40, 4], [-20, -2]], 81, 1, 3),
        trinca([[12, -132], [4, -112], [16, -96], [8, -84]], 83, 1, 3),
        trinca([[86, 14], [70, 20], [62, 38]], 87, 0.85, 3),
      ],
    })
    porSombraDoColosso(c, q, e, 34)
    porEscultura(c, q, e, pedra, 103)
  })
}
