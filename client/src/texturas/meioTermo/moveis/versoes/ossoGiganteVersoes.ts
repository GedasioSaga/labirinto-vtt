/**
 * As VERSÕES do osso gigante avulso (22/12/2026, item 16, família Crânios e ossos gigantes): a 1ª, o osso comprido, é o
 * desenho de `../ossoGigante.ts`.
 *
 * - `vertebra`: uma só, de 2 casas, no meio da pegada: o corpo redondo, o furo da medula e os dois espinhos para os lados.
 * - `coluna`: uma fila de vértebras que EMENDA: a pegada acaba no meio de um disco dos dois lados, então duas colunas
 *   encostadas pela ponta seguem no mesmo passo. Esticada, ela ganha vértebras.
 * - `costela`: um arco de 4 casas, no ar, com a ponta fincada no chão. É a sombra, longe no alto do arco e junto nas duas
 *   pontas, que diz que ele está de pé.
 * - `caixaDeCostelas`: o túnel. O espinhaço passa por cima e as costelas descem dos dois lados; entre elas se vê o chão, com a
 *   sombra delas. Foi feita para ficar por cima das fichas.
 */
import { hash } from '../../../ruido'
import { cadeia, caixa, capsula, elipse, type Ponto } from '../formas'
import { contato, type Cena } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { luzNaCoisa, risco } from '../apoioDosLivrosEPapeis'
import { alisar, boca, calombo, calomboGirado, cano, cavar, crista, emendar, esculpir, porEscultura, porTerra, pousar, rachaFunda, type No, type Relevo, type Vao } from '../apoioDosOssosGigantes'
import { noComprimento, pedrasEmVolta, pinturaDoOsso, poros, TUTANO } from '../ossoGigante'
import type { VersoesDesenhadas } from '.'

// ---------- a vértebra ----------

/** O arco por trás do furo, do corpo até a raiz do espinho. */
const ARCO_DA_VERTEBRA = crista(alisar([[20, 6, 7.4, 21], [20.5, -8, 7.4, 21.5], [12, -23, 7.4, 22.5], [0, -29, 8, 23.5]], 2))
/** A asa: estreita na raiz e aberta em pá na ponta. */
const ASA = crista(alisar([[19, -8, 8.4, 20], [32, -13, 7.6, 18.5], [43, -19, 8.6, 18]], 2), 0.56)
const PA_DA_ASA = calomboGirado(48, -21, 7.6, 12, 18.5, -0.32, 0.85)
/** O espinho de trás, que se abre em dois na ponta. */
const ESPINHO = crista([[0, -27, 7.4, 24], [0, -40, 6, 22]], 0.56)
const PONTA_DO_ESPINHO = crista([[0, -39, 5, 21.5], [6, -47, 4.4, 18]], 0.56)
/** O corpo: o meio e os raios (px). */
const [CORPO_Y, CORPO_RX, CORPO_RY] = [20, 35, 25]

function relevoDaVertebra(x: number, y: number): number {
  const ax = x < 0 ? -x : x
  let z = calombo(ax, y - CORPO_Y, CORPO_RX, CORPO_RY, 24, 0.94)
  // O prato do corpo: a beira alta em roda e o meio fundo, que é o que faz ler "vértebra" e não "pedra".
  const prato = (ax / (CORPO_RX - 8)) ** 2 + ((y - CORPO_Y) / (CORPO_RY - 7.4)) ** 2
  if (prato < 1) z -= 8 * (1 - prato) ** 0.55
  z = emendar(z, ARCO_DA_VERTEBRA(ax, y), 3)
  z = emendar(z, ASA(ax, y), 4)
  z = emendar(z, PA_DA_ASA(ax, y), 3)
  // As duas facetas em que a vértebra de cima encaixava.
  z = emendar(z, calombo(ax - 17, y + 17, 7.4, 6.4, 26, 0.5), 2)
  z = emendar(z, ESPINHO(ax, y), 3)
  return emendar(z, PONTA_DO_ESPINHO(ax, y), 2)
}

const FURO: Vao = { forma: boca(0, -10.5, 13.6, 10.6, 0, 0.3), parede: 4, fundo: 19, cor: TUTANO }

const vertebra = noComprimento((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  const pintura = pinturaDoOsso(c, 13, 0.32)
  // Caída de lado: de pé e simétrica, com o furo no meio, ela lia como a cara de um bicho.
  const posto = pousar({ x: 0, y: 0, ang: 0.52, kx: 0.96, ky: 0.96 })
  pedrasEmVolta(c, cena, [[-46, 26, 9, 5], [38, 38, 9, 4]], 27)
  const e = esculpir(posto.relevo((x, y) => cavar(relevoDaVertebra(x, y), x, y, [FURO])), [-59, -50, 61, 50], luz)
  /** Os anéis de crescimento do prato. */
  const anel = (k: number): Ponto[] => Array.from({ length: 21 }, (_, i): Ponto => {
    const a = (i / 20) * Math.PI * 2
    const r = k * (1 + 0.07 * (hash(i % 20, Math.round(k * 10), 6331) - 0.5))
    return [Math.cos(a) * (CORPO_RX - 8) * r, CORPO_Y + Math.sin(a) * (CORPO_RY - 7.4) * r]
  })
  const rachas: readonly (readonly [number, readonly Ponto[]])[] = [
    [1, [[-35, 24], [-26, 21], [-20, 27], [-10, 22], [-6, 29]]],
    [0.7, [[-20, 27], [-18, 36], [-22, 43]]],
    [0.8, [[31, 6], [23, 11], [24, 17], [15, 20]]],
    [0.75, [[37, -26], [34, -17], [38, -10]]],
  ]
  porEscultura(
    c,
    cena,
    e,
    luz,
    {
      ...pintura,
      vaos: [{ ...FURO, forma: posto.forma(FURO.forma) }],
      riscos: [
        ...[0.86, 0.6].map((k) => risco(posto.pontos(anel(k)), 0.5, pintura.escada[1], 0.5)),
        poros([[...posto.ponto([0, CORPO_Y]), 22], [...posto.ponto([-46, -20]), 9], [...posto.ponto([46, -20]), 9]], pintura.escada, 37),
        ...rachas.map(([m, p]) => rachaFunda(posto.pontos(p), luz, pintura.escada, m)),
      ],
    },
    24,
  )
})

// ---------- a coluna ----------

/** O passo de uma vértebra (px); o da pegada arredonda para caber um número inteiro delas. */
const PASSO_DA_VERTEBRA = 42

/** O disco entre duas vértebras: baixo e estreito, é ele que a emenda corta ao meio. */
const ALTO_DO_DISCO = 8

/** Uma vértebra vista de cima, em volta do meio dela: o corpo, a crista alta e as asas viradas para trás. `asa` = o comprimento delas. */
function relevoDaColuna(u: number, y: number, asaDeCima: number, asaDeBaixo: number): number {
  const v = y < 0 ? -y : y
  const asa = y < 0 ? asaDeCima : asaDeBaixo
  let z = ALTO_DO_DISCO * (1 - (v / 14) ** 2 * 0.9)
  z = emendar(z, calombo(u, v, 18, 22, 17.5, 0.85), 1.5)
  z = emendar(z, calombo(u - 12, v - 13, 7.4, 7, 19, 0.4), 2)
  z = emendar(z, calombo(u + 12, v - 12, 7.4, 7, 18.5, 0.4), 2)
  // A asa sai do corpo e corre para trás, com o nó na ponta.
  const t = (v - 10) / (asa - 10)
  if (t > -0.6 && t < 1.7) {
    const eixo = 2 - 11 * t * t
    const meia = 8.6 - 1.8 * t
    const q = ((u - eixo) / meia) ** 2
    const fora = Math.max(0, t - 1) * (asa - 10)
    z = emendar(z, 16.5 - 3 * t - 4.4 * q * (1 + 0.6 * q) - 0.5 * fora * fora, 3)
    z = emendar(z, calombo(u + 9.4, v - asa, 9, 8, 14.5, 0.4), 2.5)
  }
  // A crista do alto, em telha: começa baixa e acaba por cima da vértebra seguinte.
  const c = (u + 15) / 33
  if (c > -0.3 && c < 1.2) {
    const cc = c < 0 ? 0 : c > 1 ? 1 : c
    const fora = Math.max(0, c - 1, -c) * 33
    const q = (v / (4.4 + 2 * cc)) ** 2
    z = emendar(z, 20 + 8 * cc - 2.8 * q * (1 + 0.6 * q) - 0.5 * fora * fora, 2)
  }
  return z
}

const coluna = noComprimento((c, cena, meio) => {
  const luz = luzNaCoisa(c.giro, 0)
  const n = Math.max(1, Math.round((2 * meio) / PASSO_DA_VERTEBRA))
  const passo = (2 * meio) / n
  // Nenhuma asa do mesmo tamanho; uma quebrou no toco.
  const asas = Array.from({ length: n }, (_, i): Ponto => [36 + 5.5 * hash(i, 3, 6311), i === Math.floor(n * 0.62) ? 21 : 36 + 5.5 * hash(i, 4, 6311)])
  const relevo: Relevo = (x, y) => {
    const f = (x + meio) / passo
    const i = Math.max(0, Math.min(n - 1, Math.floor(f)))
    const [cima, baixo] = asas[i]
    return relevoDaColuna(((f - i - 0.5) * passo * PASSO_DA_VERTEBRA) / passo, y, cima, baixo)
  }
  pedrasEmVolta(c, cena, [[-meio * 0.55, 40, 14, 4], [meio * 0.25, 38, 16, 6]], 33)
  const e = esculpir(relevo, [-meio - 1, -51, meio + 1, 51], luz, { corte: caixa(-meio, -60, meio, 60) })
  const pintura = pinturaDoOsso(c, 15, 0.34)
  const rachas = asas.flatMap(([cima], i): (readonly [number, readonly Ponto[]])[] => {
    const x = -meio + (i + 0.5) * passo
    const s = hash(i, 5, 6312)
    if (s < 0.45) return []
    return s < 0.75 ? [[0.75, [[x - 9, -17], [x - 5, -11], [x - 10, -6], [x - 7, -1]]]] : [[0.7, [[x - 2, -cima + 4], [x + 2, -cima + 11], [x - 3, -cima + 17]]]]
  })
  porEscultura(c, cena, e, luz, { ...pintura, riscos: rachas.map(([m, p]) => rachaFunda(p, luz, pintura.escada, m)) }, 20)
})

// ---------- o arco no ar ----------

/** A sombra de uma coisa em arco: cada trecho na altura dele, solto do chão, e o contato só onde ela encosta. */
function sombraDoArco(cena: Cena, nos: readonly No[], altura: (t: number) => number): void {
  for (let i = 0; i < nos.length - 1; i += 1) {
    const [a, b] = [nos[i], nos[i + 1]]
    const z = altura((i + 0.5) / (nos.length - 1))
    cena.sombras.push({ forma: capsula(a[0], a[1], b[0], b[1], (a[2] + b[2]) * 0.44), z, solta: true, forca: 0.4 - z * 0.0018, suave: 1.2 + z * 0.03 })
  }
}

const costela = noComprimento((c, cena, meio) => {
  const luz = luzNaCoisa(c.giro, 0)
  const k = Math.min(1.25, (meio - 40) / 128)
  const nos = alisar(
    ([[-124, 34, 9.5, 0], [-116, 18, 9, 2], [-92, -8, 11, 8], [-46, -30, 13.4, 13], [8, -35, 13.8, 14], [62, -23, 12.4, 11], [102, 4, 10, 6], [120, 36, 7, 0]] as const).map(([x, y, r, z]): No => [x * k, y, r, z]),
    3,
  )
  sombraDoArco(cena, nos, (t) => 54 * Math.sin(Math.PI * t) ** 0.8)
  const corpo = cano(nos, 0.7)
  // A cabeça da costela: o nó duplo que encaixava na espinha.
  const relevo: Relevo = (x, y) => emendar(emendar(corpo(x, y), calombo(x + 126 * k, y - 36, 12.5, 11, 13, 0.5), 3), calombo(x + 109 * k, y - 25, 9, 8.4, 11, 0.5), 3)
  const [cabeca, ponta]: readonly Ponto[] = [[-126 * k, 36], [120 * k, 38]]
  cena.sombras.push(contato(elipse(cabeca[0], cabeca[1], 12, 10), 0.34), contato(elipse(ponta[0], ponta[1], 9, 7), 0.34))
  porTerra(c, cena, luz, { relevo: (x, y) => calombo(x - ponta[0] - 1, y - 40, 23, 9, 6, 0.6), caixa: [ponta[0] - 25, 29, ponta[0] + 27, 50], sem: 51, torroes: [[ponta[0] - 22, 45, 2.4]] })
  const e = esculpir(relevo, [-141 * k, -51, 133 * k, 49], luz, { pe: 3 })
  const pintura = pinturaDoOsso(c, 17, 0.3)
  // O sulco que corre pelo lado de dentro do arco.
  const sulco = nos.slice(4, -4).map(([x, y, r], i): Ponto => [x - r * 0.1, y + r * 0.42 + 0.6 * Math.sin(i * 1.7)])
  const racha = (pontos: readonly Ponto[], m: number) => rachaFunda(pontos.map(([x, y]): Ponto => [x * k, y]), luz, pintura.escada, m)
  porEscultura(
    c,
    cena,
    e,
    luz,
    {
      ...pintura,
      riscos: [
        risco(sulco, 0.9, pintura.escada[1], 0.62),
        poros([[-126 * k, 36, 13]], pintura.escada, 39),
        racha([[-30, -46], [-27, -38], [-32, -31], [-28, -22]], 1),
        racha([[50, -37], [47, -29], [52, -22], [48, -14]], 0.9),
        racha([[-28, -34], [-14, -38], [-4, -34], [8, -39]], 0.8),
        racha([[-92, -18], [-88, -10], [-94, -3]], 0.8),
      ],
    },
    0,
    { projeta: { dist: 2, forca: 0.3, suave: 1.2 } },
  )
  // A terra que ela levantou ao fincar: por cima da ponta.
  porTerra(c, cena, luz, { relevo: (x, y) => calombo(x - ponta[0] + 2, y - 44, 19, 6.5, 6, 0.6), caixa: [ponta[0] - 23, 36, ponta[0] + 19, 50.4], sem: 53, torroes: [[ponta[0] + 17, 43, 2.8], [ponta[0] - 8, 47, 1.8]] })
  pedrasEmVolta(c, cena, [[ponta[0] + 16, 45, 8, 3]], 57)
})

// ---------- a caixa de costelas ----------

const PASSO_DA_COSTELA = 29
/** A altura do espinhaço no alto do túnel (px). */
const ALTO_DO_TUNEL = 50
/** O espaço do espinhaço que sobra depois da última costela: ela corre para trás (px). */
const SOBRA_DE_TRAS = 26

/** Uma costela do túnel, do espinhaço ao chão, para baixo na tela: sai reta e deita para trás. `alcance` = até onde ela chega. */
function costelaDoTunel(x: number, alcance: number): No[] {
  const k = alcance / 47
  return alisar([[x, 5, 6.2, 23], [x + 1.5, 16 * k, 6.2, 21], [x + 6, 27 * k, 5.9, 15], [x + 14, 37 * k, 5.4, 9], [x + 24, 43.6 * k, 4.8, 4], [x + 34, alcance, 3.8, 0]], 3)
}

/** O espinhaço por cima: um corpo por costela, com a crista dele, o escuro do disco e o nó em que a costela prende. */
function espinhaco(u: number, v: number, passo: number): number {
  const disco = 21 - 0.24 * v * v
  let z = emendar(disco, calombo(u, v, passo * 0.45, 10.6, 31, 0.85), 1.5)
  z = emendar(z, calombo(u, v - 9.6, 6.6, 5.6, 29.5, 0.4), 2)
  return emendar(z, calombo(u - 1.5, v, passo * 0.37, 4, 38, 0.6), 2)
}

const caixaDeCostelas = noComprimento((c: ContextoDoMovel, cena, meio) => {
  const luz = luzNaCoisa(c.giro, 0)
  const M = meio - 6
  const comprida = 2 * M - 12 - SOBRA_DE_TRAS
  const n = Math.max(2, Math.round(comprida / PASSO_DA_COSTELA))
  const passo = comprida / n
  const quebrada = Math.floor(n * 0.6)
  const costelas = Array.from({ length: n }, (_, i) => {
    const x = -M + 6 + (i + 0.5) * passo
    // As do meio são as mais compridas: a caixa fecha nas duas pontas.
    const t = (2 * (i + 0.5)) / n - 1
    const alcance = (lado: number): number => 46.4 - 8.4 * t * t - 2 * hash(i, lado, 6321)
    const inteira = costelaDoTunel(x, alcance(2))
    // Uma delas quebrou no meio: o toco acaba no ar.
    return [costelaDoTunel(x, alcance(1)), i === quebrada ? inteira.slice(0, 7) : inteira] as const
  })
  const altura = (t: number): number => ALTO_DO_TUNEL * Math.cos((Math.PI / 2) * t) ** 0.7
  for (const [cima, baixo] of costelas) {
    sombraDoArco(cena, cima.map(([x, y, r, z]): No => [x, -y, r, z]), altura)
    sombraDoArco(cena, baixo, altura)
  }
  cena.sombras.push({ forma: cadeia([[-M + 8, 0], [M - SOBRA_DE_TRAS - 8, 0]], 9), z: ALTO_DO_TUNEL, solta: true, forca: 0.3, suave: 2.6 })
  const canos = costelas.map(([cima, baixo]) => [cano(cima, 0.8), cano(baixo, 0.8)] as const)
  const relevo: Relevo = (x, y) => {
    const v = y < 0 ? -y : y
    const f = (x + M - 6) / passo
    const i = Math.floor(f)
    let z = -30
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 1); j += 1) z = Math.max(z, canos[j][y < 0 ? 0 : 1](x, v))
    if (v < 18 && f > -0.3 && f < n + 0.3) {
      // Passada a última vértebra, o espinhaço cai redondo.
      const fora = Math.max(0, 0.12 - f, f - n + 0.12) * passo
      z = emendar(z, espinhaco((f - Math.max(0, Math.min(n - 1, i)) - 0.5) * passo, v, passo) - 0.7 * fora * fora, 2)
    }
    return z
  }
  const e = esculpir(relevo, [-M - 2, -51, M + 3, 51], luz, { pe: 2.5, sombra: 0.34 })
  const pintura = pinturaDoOsso(c, 19, 0.28)
  const rachas = costelas.flatMap(([cima, baixo], i): (readonly [number, readonly Ponto[]])[] => {
    if (i === quebrada) return []
    const [a, b] = [cima[6], baixo[8]]
    const s = hash(i, 6, 6322)
    if (s < 0.35) return []
    return s < 0.7 ? [[0.7, [[a[0] - 7, -a[1] + 1], [a[0], -a[1] - 2], [a[0] + 7, -a[1] + 1]]]] : [[0.7, [[b[0] - 6, b[1] - 1], [b[0], b[1] + 2], [b[0] + 6, b[1] - 1]]]]
  })
  porEscultura(c, cena, e, luz, { ...pintura, riscos: rachas.map(([m, p]) => rachaFunda(p, luz, pintura.escada, m)) }, 0)
})

export const versoesDoOssoGigante: VersoesDesenhadas = { vertebra, coluna, costela, caixaDeCostelas }
