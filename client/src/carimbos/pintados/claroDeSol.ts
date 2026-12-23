/**
 * CLARO DE SOL (22/12/2026): a clareira de luz que cai por um buraco lá em cima: o vão entre as copas, o teto furado da
 * gruta, a nuvem que abriu. Passa por cima de pedra, parede e móvel, sem apagar o desenho deles; a ficha fica por cima dela.
 * O Facho de luz é a luz de lado, uma tira que nasce numa fresta; este é a luz de cima, uma poça sem beira.
 *
 * Como lê a 25% de zoom: um pedaço do chão mais claro e mais quente do que o resto, que ninguém acha onde começa. São três
 * tamanhos (3, 5 e 8 casas, já com a beira dentro) e três horas: o sol, o dia de céu branco e o luar.
 *
 * É feito dos véus do facho, um por cima do outro: o clarão largo, o corpo e o miolo. O contorno tem pontas e enseadas, e em
 * volta caem uns claros soltos, do vão ao lado. Dentro, a luz cai em raios moles e desiguais, no rumo da luz da casa, que não
 * gira com o carimbo: são eles que dizem "luz". Na neve e na areia, já claras, quem a acende é a sombra larga em volta.
 *
 * Tentado e largado: a textura de pincel, que ficava por baixo das coisas e lia como tinta no chão; um disco borrado só, que
 * lia como holofote; os véus sem os raios, que na gruta liam como névoa; os raios iguais e fortes, que de longe liam como
 * três pinceladas; a sombra em volta também no chão escuro, onde ela só marcava a beira; o amarelo mais puro, que na pedra
 * virava cáqui; a cor da grama no sol, que na gruta virava limo.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Caixa, type Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import type { Campo } from './_chaoSujo'
import { sorteioDaPeca, VOLTA } from './_folha'
import { penumbra, porVeu, PX, type Penumbra } from './_luzESombra'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** A luz de uma hora: a cor no miolo, no corpo e onde se desfaz, e a cor e a força da sombra em volta. */
interface Luz {
  readonly forte: Rgb
  readonly corpo: Rgb
  readonly fraca: Rgb
  readonly volta: Rgb
  readonly escurece: number
}

const DE_SOL: Luz = { forte: rgb('#f4ebbb'), corpo: rgb('#f0e1a2'), fraca: rgb('#e9cd86'), volta: rgb('#1f2a3c'), escurece: 0.04 }
/** A hora da neve, da laje e da areia. */
const DO_DIA: Luz = { forte: rgb('#f5f2e6'), corpo: rgb('#f4edda'), fraca: rgb('#ecdfbe'), volta: rgb('#26354f'), escurece: 0.1 }
const DE_LUAR: Luz = { forte: rgb('#dcebf0'), corpo: rgb('#bcd8e6'), fraca: rgb('#8fb6d6'), volta: rgb('#17223a'), escurece: 0.05 }

interface Tamanho {
  readonly casas: number
  /** Em quantas casas a luz vai de quase cheia a quase nada. */
  readonly beira: number
  /** Quanto o contorno foge do redondo: o borrão come mais das pontas da clareira pequena. */
  readonly torto: number
  /** Em quantos raios ela cai, a meia largura do mais fino (casas), e quantos claros soltos caem em volta. */
  readonly raios: number
  readonly fino: number
  readonly soltos: number
}

const PEQUENO: Tamanho = { casas: 3, beira: 1.15, torto: 1.35, raios: 2, fino: 0.12, soltos: 2 }
const MEDIO: Tamanho = { casas: 5, beira: 1.4, torto: 1, raios: 3, fino: 0.16, soltos: 4 }
const GRANDE: Tamanho = { casas: 8, beira: 1.45, torto: 1, raios: 4, fino: 0.26, soltos: 6 }

/** A força de cada véu. Somados, não passam de 0,3: mais do que isso é tinta. */
const VEUS = { clarao: 0.13, corpo: 0.12, miolo: 0.06, solto: 0.09 } as const
/** Quanto a luz cai entre um raio e outro, onde um galho ou a pedra a corta. */
const ENTRE_RAIOS = 0.38
/** A força em que a cor já é a mais clara. */
const FORTE = 0.28
/** Os degraus de cor: da beira ao miolo, e da sombra pura à luz pura. */
const DE_CLARO = 32
const DE_LUZ = 24
/** O passo da grade em que a luz é feita (px): tudo nela é macio, e ponto a ponto a grande custava um quarto de segundo. */
const PASSO = 4
/** Abaixo disto (a soma dos quatro cantos de uma casa da grade) o véu não muda a cor de nada. */
const NADA = 0.02
/** Bem para dentro ou bem para fora, em px: a beira quem faz é a força. */
const FUNDO = 99

/** O borrão, em nós da grade, que leva a força de 95% a 5% em tantas casas: a beira dele tem 1,37 vez a janela da média. */
const nosDaBeira = (casas: number): number => Math.max(1, Math.round((casas * PX) / PASSO / 2.74 - 0.5))

type Sorte = ReturnType<typeof sorteioDaPeca>

/** As pontas e as enseadas do contorno: quantas por volta, e quanto cada uma sai, em raios. */
const ONDAS = [[2, 0.09], [3, 0.16], [4, 0.09], [5, 0.07]] as const

/**
 * O contorno da clareira: em volta de (`x`, `y`) e com `raio`, em px, um círculo com pontas e enseadas, sempre da mesma
 * área. `vira` = quanto elas andam em volta dele.
 */
function contorno(x: number, y: number, raio: number, torto: number, vira: number, sorte: Sorte): Forma {
  const ondas = ONDAS.map(([vezes, sai]) => ({ vezes, sai: sai * torto * raio, onde: sorte(vezes, 1) * VOLTA + vira }))
  const longe = ondas.reduce((soma, { sai }) => soma + sai, raio)
  return {
    b: [x - longe, y - longe, x + longe, y + longe],
    d: (px, py) => {
      const rumo = Math.atan2(py - y, px - x)
      let ate = raio
      for (const { vezes, sai, onde } of ondas) ate += sai * Math.cos(vezes * rumo + onde)
      return Math.sqrt((px - x) ** 2 + (py - y) ** 2) - ate
    },
  }
}

/** A luz da casa vem de cima à esquerda, e os raios caem para o outro lado. */
const RUMO = Math.atan2(0.61, 0.79)
const CO = Math.cos(RUMO) * PX
const SI = Math.sin(RUMO) * PX

/** Uma tira no rumo da luz, em casas: onde cai, ao longo e de lado, o meio comprimento e a meia largura. */
function tira(ao: number, lado: number, comprido: number, largo: number): Forma {
  return elipseGirada(ao * CO - lado * SI, ao * SI + lado * CO, comprido * PX, largo * PX, RUMO)
}

/** A luz e a sombra em volta de um ponto. */
interface NoPonto {
  luz: number
  sombra: number
}

/** A clareira pronta: `em` escreve no `NoPonto` dela o que há no ponto, e a forma diz ao pintor onde não há nada. */
interface Clareira {
  readonly ali: NoPonto
  readonly em: (x: number, y: number) => void
  readonly forma: Forma
}

/** Guarda a luz e a sombra em nós, num quadrado de meio lado `meio`: seis véus por ponto viram uma leitura só. */
function guardar(meio: number, luz: Campo, sombra: Campo): Clareira {
  const n = Math.ceil((2 * meio) / PASSO) + 2
  const L = new Float32Array(n * n)
  const S = new Float32Array(n * n)
  for (let j = 0, k = 0; j < n; j += 1) for (let i = 0; i < n; i += 1, k += 1) {
    L[k] = luz(i * PASSO - meio, j * PASSO - meio)
    S[k] = sombra(i * PASSO - meio, j * PASSO - meio)
  }
  const cantos = (nos: Float32Array, k: number): number => nos[k] + nos[k + 1] + nos[k + n] + nos[k + n + 1]
  const ali: NoPonto = { luz: 0, sombra: 0 }
  /** A casa da grade em que o ponto cai; -1 = fora dela. */
  const lugar = (x: number, y: number): number => {
    const i = Math.floor((x + meio) / PASSO)
    const j = Math.floor((y + meio) / PASSO)
    return i < 0 || j < 0 || i >= n - 1 || j >= n - 1 ? -1 : j * n + i
  }
  return {
    ali,
    em: (x, y) => {
      const k = lugar(x, y)
      if (k < 0) {
        ali.luz = 0
        ali.sombra = 0
        return
      }
      const u = (x + meio) / PASSO - (k % n)
      const v = (y + meio) / PASSO - Math.floor(k / n)
      const [a, b, c, d] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
      ali.luz = L[k] * a + L[k + 1] * b + L[k + n] * c + L[k + n + 1] * d
      ali.sombra = S[k] * a + S[k + 1] * b + S[k + n] * c + S[k + n + 1] * d
    },
    forma: { b: [-meio, -meio, meio, meio], d: (x, y) => { const k = lugar(x, y); return k >= 0 && cantos(L, k) + cantos(S, k) > NADA ? -FUNDO : FUNDO } },
  }
}

/** As cores prontas: para cada claridade, da sombra pura à luz pura. */
function tonsDa({ forte, corpo, fraca, volta }: Luz): Rgb[] {
  return Array.from({ length: DE_CLARO + 1 }, (_, i) => {
    const k = i / DE_CLARO
    const tom = k < 0.5 ? misturar(fraca, corpo, k * 2) : misturar(corpo, forte, k * 2 - 1)
    return Array.from({ length: DE_LUZ + 1 }, (_, j) => misturar(volta, tom, j / DE_LUZ))
  }).flat()
}

function clareiraDe({ casas, beira, torto, raios, fino, soltos }: Tamanho, escurece: number, sorte: Sorte): Clareira {
  const meio = casas * 0.62 * PX
  const caixa: Caixa = [-meio, -meio, meio, meio]
  const veu = (cheias: readonly Forma[], macia: number): Penumbra => {
    const nos = nosDaBeira(macia)
    return penumbra({ caixa, cheias }, { passo: PASSO, firme: nos, solta: nos }, () => 0)
  }
  const raio = casas * 0.44 - 0.35
  // Cada véu é o de baixo encolhido, virado e fora do lugar: com os três no mesmo centro, a luz era um alvo.
  const inteira = (quanto: number, vira: number, k: number): Forma => {
    const anda = (qual: number): number => (sorte(k, qual) - 0.5) * 0.2 * raio * PX
    return contorno(anda(2), anda(3), raio * quanto * PX, torto, vira, sorte)
  }
  const clarao = veu([inteira(1, 0, 0)], beira)
  const corpo = veu([inteira(0.9, 0.35, 1)], beira * 0.9)
  const miolo = veu([inteira(0.6, -0.4, 2)], beira * 0.8)
  const feixe = veu(
    Array.from({ length: raios }, (_, i) => {
      const lado = raio * 1.75 * ((i + 0.2 + 0.6 * sorte(i, 5)) / raios - 0.5)
      const cabe = Math.sqrt(raio * raio - lado * lado)
      return tira((sorte(i, 6) - 0.5) * 0.7 * cabe, lado, cabe * (0.8 + 0.6 * sorte(i, 7)), fino * (1 + 2.1 * sorte(i, 8)))
    }),
    0.5,
  )
  const claros = veu(
    Array.from({ length: soltos }, (_, i) => {
      const rumo = ((i + 0.7 * sorte(i, 9)) / soltos) * VOLTA
      const longe = raio + beira * (0.15 + 0.15 * sorte(i, 10))
      return tira(Math.cos(rumo) * longe, Math.sin(rumo) * longe, 0.3 + 0.24 * sorte(i, 11), 0.18 + 0.1 * sorte(i, 12))
    }),
    0.85,
  )
  const emVolta = veu([inteira(1 + (0.35 * beira) / raio, 0, 0)], beira * 1.2)
  // Nada chega à beira do quadro: a ponta mais comprida se desfaz antes.
  const dentro = (x: number, y: number): number => passoSuave(meio, meio * 0.84, Math.sqrt(x * x + y * y))
  return guardar(
    meio,
    (x, y) => {
      const cheia = 1 - (1 - VEUS.clarao * clarao.forca(x, y)) * (1 - VEUS.corpo * corpo.forca(x, y)) * (1 - VEUS.miolo * miolo.forca(x, y))
      const emRaios = cheia * (1 - ENTRE_RAIOS * (1 - feixe.forca(x, y)))
      return dentro(x, y) * (1 - (1 - emRaios) * (1 - VEUS.solto * claros.forca(x, y)))
    },
    // A sombra não entra na clareira.
    (x, y) => dentro(x, y) * escurece * emVolta.forca(x, y) * passoSuave(0.6, 0, clarao.forca(x, y)),
  )
}

function clarear(c: ContextoDoCarimbo, cena: Cena, tamanho: Tamanho, luz: Luz): void {
  const { ali, em, forma } = clareiraDe(tamanho, luz.escurece, sorteioDaPeca(c.semente, 8100 + tamanho.casas))
  const tons = tonsDa(luz)
  // O que há no ponto fica guardado entre a força e a cor: o pintor pede uma logo depois da outra.
  const forca: Campo = (x, y) => {
    em(x, y)
    return ali.luz + ali.sombra * (1 - ali.luz)
  }
  const cor = (f: number): Rgb => {
    const claridade = Math.min(DE_CLARO, Math.round((ali.luz / FORTE) * DE_CLARO))
    return tons[claridade * (DE_LUZ + 1) + Math.round((ali.luz / f) * DE_LUZ)]
  }
  porVeu(c, cena, forma, luz.corpo, forca, cor)
}

function claro(id: string, nome: string, tamanho: Tamanho, luz: Luz): CarimboPintado {
  return carimboPintado({ id, nome, casas: tamanho.casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => clarear(c, cena, tamanho, luz) })
}

export const carimbo = claro('claro-de-sol', 'Claro de sol', MEDIO, DE_SOL)
export const pequeno = claro('claro-de-sol-pequeno', 'Claro de sol pequeno', PEQUENO, DE_SOL)
export const grande = claro('claro-de-sol-grande', 'Claro de sol grande', GRANDE, DE_SOL)
export const doDia = claro('claro-de-sol-dia', 'Claro do dia', MEDIO, DO_DIA)
export const doDiaPequeno = claro('claro-de-sol-dia-pequeno', 'Claro do dia pequeno', PEQUENO, DO_DIA)
export const doDiaGrande = claro('claro-de-sol-dia-grande', 'Claro do dia grande', GRANDE, DO_DIA)
export const deLuar = claro('claro-de-sol-luar', 'Claro de luar', MEDIO, DE_LUAR)
export const deLuarPequeno = claro('claro-de-sol-luar-pequeno', 'Claro de luar pequeno', PEQUENO, DE_LUAR)
export const deLuarGrande = claro('claro-de-sol-luar-grande', 'Claro de luar grande', GRANDE, DE_LUAR)

export const paleta: readonly Rgb[] = [DE_SOL, DO_DIA, DE_LUAR].flatMap((l) => [l.forte, l.corpo, l.fraca, l.volta])
