/**
 * RAIZ COMPRIDA (22/12/2026): a raiz que corre pelo chão, vista de cima. Sai de debaixo da árvore, atravessa a trilha, desce
 * o barranco e entra na água. Como lê a 25% de zoom: um traço marrom torto, grosso de um lado e fino do outro, que se
 * divide duas ou três vezes.
 *
 * Sem giro, a ponta grossa fica à esquerda. A raiz não acaba cortada: nas duas pontas ela mergulha, e o que se vê de um
 * cilindro que entra no chão é o lombo cada vez mais estreito. Todas as filhas são uma forma só com a mãe: com uma peça
 * para cada, a forquilha lia como gravetos empilhados.
 *
 * O que não serviu: filha que sai em ângulo aberto e reta, e raiz de ponta rombuda. As duas coisas liam como galho seco
 * caído. A filha sai colada na mãe, abre em curva e afina até sumir.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { galhada, longeDoTrecho, type Galhada, type Trecho } from './_copasAbertasGalhos'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { mancha, porRente, type Lobulo, type TonsDaLamina } from './_matoRasteiro'
import { porMusgo, VERDE_DO_MUSGO } from './_musgo'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3
/** Do meio do quadro a cada ponta (px). */
const MEIA = 78

/** Uma filha: em que altura da mãe ela nasce, para onde vai em relação ao eixo da raiz (radianos), e o tamanho dela. */
interface Filha {
  readonly em: number
  readonly alvo: number
  readonly comprimento: number
  /** A grossura em fração da mãe naquele ponto. */
  readonly grossa: number
}

interface Feitio {
  /** O serpenteio da mãe: força (radianos), quantas voltas no comprimento e onde a primeira começa. */
  readonly forca: number
  readonly voltas: number
  readonly fase: number
  /** A altura (px) da ponta grossa e da fina. */
  readonly pontas: readonly [number, number]
  readonly filhas: readonly Filha[]
}

const filha = (em: number, alvo: number, comprimento: number, grossa = 0.6): Filha => ({ em, alvo, comprimento, grossa })

/** Os oito desenhos: quatro em curva, dois quase retos e duas forquilhas. */
const FEITIOS: readonly Feitio[] = [
  { forca: 0.5, voltas: 1.35, fase: 0.05, pontas: [-8, 4], filhas: [filha(0.16, 0.42, 84), filha(0.46, -0.5, 62), filha(0.66, 0.62, 34)] },
  { forca: 0.26, voltas: 1.7, fase: 0.3, pontas: [4, -2], filhas: [filha(0.2, -0.36, 88), filha(0.44, 0.46, 66)] },
  { forca: 0.42, voltas: 1.5, fase: 0.62, pontas: [2, -18], filhas: [filha(0.2, 0.3, 118, 0.78), filha(0.42, -0.42, 60), filha(0.7, 0.5, 34)] },
  { forca: 0.54, voltas: 1.3, fase: 0.55, pontas: [8, -8], filhas: [filha(0.13, -0.46, 76), filha(0.36, 0.44, 78), filha(0.68, -0.6, 32)] },
  { forca: 0.28, voltas: 1.9, fase: 0.02, pontas: [-4, 2], filhas: [filha(0.18, 0.38, 78), filha(0.4, -0.42, 70), filha(0.7, 0.5, 30)] },
  { forca: 0.46, voltas: 1.4, fase: 0.12, pontas: [-2, 20], filhas: [filha(0.24, -0.32, 112, 0.8), filha(0.5, 0.6, 46), filha(0.72, -0.4, 30)] },
  { forca: 0.58, voltas: 1.5, fase: 0.35, pontas: [0, 2], filhas: [filha(0.22, -0.48, 74), filha(0.5, 0.5, 60)] },
  { forca: 0.46, voltas: 1.2, fase: 0.8, pontas: [-10, 0], filhas: [filha(0.17, 0.4, 90), filha(0.42, -0.44, 58), filha(0.7, 0.66, 28)] },
]

interface Cores {
  /** Da sombra ao fio de luz: cinco tons. */
  readonly escada: readonly Rgb[]
}

const MADEIRA: Cores = { escada: ['#42322c', '#5c4234', '#7c5a42', '#a07a5a', '#c09c76'].map(rgb) }
/** A da mata sombria: casca quase preta de tão funda, puxada para o vinho, e espinho cor de osso. */
const SOMBRIA: Cores = { escada: ['#2d2529', '#46393f', '#5c4c51', '#786668', '#9b8884'].map(rgb) }
/** O espinho sai da cor da casca e só a ponta é osso: claro inteiro, ele lia como fungo pousado na raiz. */
const ESPINHO: TonsDaLamina = { pe: rgb('#4e4045'), corpo: rgb('#8c7a74'), ponta: rgb('#e8dcc6') }

interface Jeito {
  readonly cores: Cores
  /** Raio na ponta grossa e na fina (px). */
  readonly raios: readonly [number, number]
  /** Quanto das filhas aparece: 1 = todas inteiras. */
  readonly filhas: number
  /** O que cresce nela: musgo no dorso da parte grossa, ou espinhos dos dois lados. */
  readonly veste?: 'musgo' | 'espinho'
}

// ---------- o caminho ----------

/** Um braço da raiz. `de` = quantos px de raiz já passaram quando ele começa: o veio da mãe segue pela filha. */
interface Braco {
  readonly pontos: Ponto[]
  readonly raios: number[]
  readonly rumos: number[]
  readonly de: number
}

/** Px entre dois pontos do caminho. */
const PASSO = 4
const FIAPOS = 6
/** Quantos px a ponta grossa leva para sair inteira do chão. */
const MERGULHO = 40

interface Corrida {
  readonly de: Ponto
  readonly jaCorreu: number
  readonly comprimento: number
  rumo(t: number): number
  raio(t: number, longe: number): number
}

function correr(o: Corrida): Braco {
  const passos = Math.max(3, Math.round(o.comprimento / PASSO))
  const pontos: Ponto[] = [o.de]
  const raios = [o.raio(0, 0)]
  const rumos = [o.rumo(0)]
  let [x, y] = o.de
  for (let i = 1; i <= passos; i += 1) {
    const t = i / passos
    const rumo = o.rumo(t)
    x += (Math.cos(rumo) * o.comprimento) / passos
    y += (Math.sin(rumo) * o.comprimento) / passos
    pontos.push([x, y])
    raios.push(o.raio(t, t * o.comprimento))
    rumos.push(rumo)
  }
  return { pontos, raios, rumos, de: o.jaCorreu }
}

/** Leva o braço para as duas pontas pedidas, girando e esticando por igual. */
function encaixar(b: Braco, de: Ponto, ate: Ponto): Braco {
  const [ax, ay] = b.pontos[0]
  const [bx, by] = b.pontos[b.pontos.length - 1]
  const gira = Math.atan2(ate[1] - de[1], ate[0] - de[0]) - Math.atan2(by - ay, bx - ax)
  const escala = Math.hypot(ate[0] - de[0], ate[1] - de[1]) / Math.hypot(bx - ax, by - ay)
  const co = Math.cos(gira) * escala
  const si = Math.sin(gira) * escala
  return { ...b, rumos: b.rumos.map((r) => r + gira), pontos: b.pontos.map(([x, y]): Ponto => [de[0] + (x - ax) * co - (y - ay) * si, de[1] + (x - ax) * si + (y - ay) * co]) }
}

/** O lombo que sai do chão, a `longe` px da ponta grossa: a largura à vista de uma raiz que sobe aos poucos. */
const lombo = (longe: number): number => Math.pow(passoSuave(0, MERGULHO, longe + 1), 0.62)

/** Os braços da raiz, a mãe primeiro, já virados pelo giro. */
function bracos(c: ContextoDoCarimbo, j: Jeito): Braco[] {
  const f = FEITIOS[c.semente % FEITIOS.length]
  const sorte = sorteioDaPeca(c.semente, 13100)
  const [grosso, fino] = j.raios
  const incha = (longe: number, n: number): number => 1 + 0.3 * ruido(longe * 0.075 + n * 5.7, c.semente * 3.1 + n)
  const mae = encaixar(
    correr({
      de: [0, 0],
      jaCorreu: 0,
      comprimento: MEIA * 2.12,
      // As voltas apertam para a ponta, como a raiz que procura caminho.
      rumo: (t) => {
        const volta = VOLTA * (f.voltas * Math.pow(t, 1.25) + f.fase)
        return f.forca * (0.7 + 0.5 * t) * Math.cos(volta) + 0.24 * Math.sin(volta * 2.3)
      },
      raio: (t, longe) => (fino + (grosso - fino) * Math.pow(1 - t, 1.12)) * incha(longe, 0) * lombo(longe),
    }),
    [-MEIA, f.pontas[0]],
    [MEIA, f.pontas[1]],
  )
  const lista = [mae]
  const brotar = (de: Braco, q: Filha, n: number, raio: number, ponta: number): void => {
    const i = Math.round(q.em * (de.pontos.length - 1))
    const forca = 0.44 + 0.26 * sorte(n, 1)
    const voltas = (1.1 + 0.5 * sorte(n, 2)) * Math.max(0.8, q.comprimento / 60)
    const fase = sorte(n, 6)
    const nasce = de.rumos[i]
    lista.push(
      correr({
        de: de.pontos[i],
        jaCorreu: de.de + i * PASSO,
        comprimento: q.comprimento * j.filhas,
        rumo: (t) => nasce + (q.alvo - nasce) * passoSuave(0, 0.4, t) + forca * passoSuave(0.08, 0.4, t) * Math.sin(VOLTA * (voltas * t + fase)),
        raio: (t, longe) => (ponta + (raio - ponta) * Math.pow(1 - t, 1.1)) * incha(longe, n),
      }),
    )
  }
  const raioEm = (b: Braco, em: number): number => b.raios[Math.round(em * (b.raios.length - 1))]
  f.filhas.forEach((q, n) => brotar(mae, q, n + 1, raioEm(mae, q.em) * q.grossa, 0.4))
  // Os fiapos largam do meio de cada braço, no rumo dele. Perto da ponta e abertos, a raiz lia como garra.
  const grandes = lista.length
  for (let k = 0; k < FIAPOS; k += 1) {
    const de = lista[k % grandes]
    const em = 0.22 + 0.4 * sorte(k, 3)
    const rumo = de.rumos[Math.round(em * (de.rumos.length - 1))]
    brotar(de, filha(em, rumo + (sorte(k, 5) < 0.5 ? 0.5 : -0.5), 22 + 18 * sorte(k, 4)), 20 + k, Math.min(1.5, raioEm(de, em) * 0.6), 0.3)
  }
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  return lista.map((b) => ({ ...b, rumos: b.rumos.map((r) => r + c.giro), pontos: b.pontos.map(([x, y]): Ponto => [x * co - y * si, x * si + y * co]) }))
}

function trechosDoBraco(b: Braco, galho: number): Trecho[] {
  let de = b.de
  return b.pontos.slice(1).map(([bx, by], i): Trecho => {
    const [ax, ay] = b.pontos[i]
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy
    const trecho: Trecho = { ax, ay, dx, dy, l2, ra: b.raios[i], afina: b.raios[i + 1] - b.raios[i], galho, de }
    de += Math.sqrt(l2)
    return trecho
  })
}

// ---------- a casca ----------

/** Os riscos no comprido: onde correm na largura (de -1 a 1) e a partir de que raio (px) cabem. */
const RISCOS: readonly (readonly [number, number])[] = [[0.06, 2.4], [-0.5, 4.4], [0.55, 4.4], [-0.24, 7.4], [0.32, 7.8]]
/** Quantos px de diferença entre dois braços vizinhos até a casca de um deixar de se misturar com a do outro. */
const DIVISA = 2.6

/** Até quantos px da ponta grossa a casca ainda está saindo do chão, e por isso escura. */
const SOME = 16
/** Quantos px da ponta grossa se desfazem na terra. */
const DESFAZ = 13

/** O ponto visto do trecho: onde ele cai na largura e no comprimento, e quanto a casca ali recebe de luz (de -0,6 a 1). */
interface NoTrecho {
  readonly raio: number
  readonly lado: number
  readonly aoLongo: number
  /** Px desde a ponta grossa da raiz, contando o arredondado dela. */
  readonly longeDoPe: number
  readonly naLuz: number
  readonly q: number
}

function noTrecho(t: Trecho, x: number, y: number, su: number, sv: number): NoTrecho {
  const comprimento = Math.sqrt(t.l2)
  const ex = t.dx / comprimento
  const ey = t.dy / comprimento
  const px = x - t.ax
  const py = y - t.ay
  const corre = px * ex + py * ey
  const u = Math.min(comprimento, Math.max(0, corre))
  const raio = t.ra + (t.afina * u) / comprimento
  const lado = Math.min(0.98, Math.max(-0.98, (-px * ey + py * ex) / raio))
  const naLuz = -ey * LUZ_X + ex * LUZ_Y
  const aoLongo = t.de + u + su
  return { raio, lado, aoLongo, longeDoPe: t.de + corre, naLuz, q: lado * naLuz * 1.05 + 0.72 * Math.sqrt(1 - lado * lado) + 0.42 * ruido(aoLongo * 0.07, lado * 2.6 + sv) }
}

function texturaDaRaiz(perto: Galhada['perto'], { escada }: Cores): Textura {
  return (_u, _v, x, y, p, s) => {
    let meu: Trecho | undefined
    let vizinho: Trecho | undefined
    let menor = Infinity
    let doVizinho = Infinity
    for (const t of perto(x, y)) {
      const longe = longeDoTrecho(t, x, y)
      if (longe < menor) {
        if (meu !== undefined && meu.galho !== t.galho) {
          vizinho = meu
          doVizinho = menor
        }
        menor = longe
        meu = t
      } else if (longe < doVizinho && meu !== undefined && meu.galho !== t.galho) {
        doVizinho = longe
        vizinho = t
      }
    }
    if (meu === undefined) return
    const a = noTrecho(meu, x, y, p.su, p.sv)
    let q = a.q
    let sozinho = 1
    if (vizinho !== undefined && doVizinho - menor < DIVISA) {
      sozinho = passoSuave(0, DIVISA, doVizinho - menor)
      const b = noTrecho(vizinho, x, y, p.su, p.sv)
      q = (a.q * (1 + sozinho) + b.q * (1 - sozinho)) / 2
    }
    let cor = misturar(escada[0], escada[1], passoSuave(-0.02, 0.14, q))
    cor = misturar(cor, escada[2], passoSuave(0.36, 0.5, q))
    cor = misturar(cor, escada[3], passoSuave(0.86, 0.98, q))
    let fundo = 0
    let beira = 0
    for (let i = 0; i < RISCOS.length; i += 1) {
      const [onde, desde] = RISCOS[i]
      if (a.raio < desde) continue
      const forca = sozinho * passoSuave(-0.12, 0.1, ruido(a.aoLongo * 0.055 + i * 13, i * 7.3)) * Math.min(1, a.raio - desde)
      const dist = (a.lado - onde - 0.3 * ruido(a.aoLongo * 0.045 + i * 29, i * 3.1)) * a.raio
      fundo = Math.max(fundo, forca * (1 - Math.abs(dist) / 0.8))
      beira = Math.max(beira, forca * (1 - Math.abs(dist + Math.sign(a.naLuz) * 1.3) / 0.8))
    }
    cor = misturar(cor, escada[4], Math.max(0, beira) * 0.4)
    cor = misturar(cor, escada[0], Math.max(0, fundo) * 0.72 + 0.5 * (1 - passoSuave(0, SOME, a.longeDoPe)))
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    // A ponta grossa se desfaz na terra: inteira e fina, ela lia como presa de bicho.
    if (a.longeDoPe < DESFAZ) s[5] = passoSuave(0, 1, a.longeDoPe / DESFAZ + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.9)
  }
}

/** Os espinhos de um braço, um para cada lado, menores para a ponta. Os do dorso nascem no lombo e passam por cima dele. */
function porEspinhos(c: ContextoDoCarimbo, cena: Cena, b: Braco, numero: number, doDorso: boolean): void {
  const sorte = sorteioDaPeca(c.semente, 13500 + numero * 100)
  let lado = numero % 2 === 0 ? 1 : -1
  for (let i = 2; i < b.pontos.length - 1; i += 2) {
    const raio = b.raios[i]
    if (raio < 1.1 || sorte(i, 1) < 0.25 || sorte(i, 2) < 0.3 !== doDorso) continue
    lado = -lado
    const rumo = b.rumos[i] + lado * (1.2 - 0.4 * sorte(i, 3))
    const comprimento = (6.5 + Math.min(10, raio * 1.15)) * (0.85 + 0.35 * sorte(i, 4))
    const longe = raio * (doDorso ? 0.15 : 0.86)
    const [x, y] = b.pontos[i]
    const f = { x: x + Math.cos(rumo) * longe, y: y + Math.sin(rumo) * longe, rumo, comprimento, largura: 3 + 0.34 * raio, curva: -0.16 * lado, bojo: 1, cheia: 0.3 }
    if (!doDorso) cena.sombras.push({ forma: formaDaFolha(f), z: 2.4, suave: 1.2, forca: 0.24 })
    porRente(c, cena, f, ESPINHO, { dobra: 0.16, nasce: 0, contorno: 0.12, semente: 60 + numero * 40 + i, projeta: { dist: 1.6, forca: 0.36, suave: 1 } })
  }
}

/** O musgo do dorso: duas ou três manchas que descem do lombo para o lado de cima da parte grossa. */
function porMusgoNoDorso(c: ContextoDoCarimbo, cena: Cena, mae: Braco): void {
  const sorte = sorteioDaPeca(c.semente, 13900)
  const fim = mae.pontos.length - 1
  const lobulos: Lobulo[] = []
  for (let i = 3; i < fim * 0.66; i += 1) {
    const raio = mae.raios[i]
    if (ruido(i * 0.24 + c.semente * 4.3, 6.6) < 0) continue
    const [x, y] = mae.pontos[i]
    const longe = raio * (0.15 + 0.4 * sorte(i, 1))
    lobulos.push({ x: x + LUZ_X * longe, y: y + LUZ_Y * longe, raio: raio * (0.42 + 0.3 * sorte(i, 2)) })
  }
  const m = mancha(lobulos, [], { semente: 13950 + c.semente, liga: 5, torta: 6, onda: 7 })
  cena.sombras.push({ forma: m, z: 2, suave: 1.6, forca: 0.24 })
  porMusgo(c, cena, m, 5, { cores: VERDE_DO_MUSGO, folha: [4.4, 3], vao: 2.7, miudas: 5.4, soltas: 2, casas: CASAS })
}

function montar(c: ContextoDoCarimbo, cena: Cena, j: Jeito): void {
  cena.corDoPiso = j.cores.escada[1]
  const lista = bracos(c, j)
  const { forma, perto } = galhada(lista.flatMap(trechosDoBraco), 6)
  const espinhos = (doDorso: boolean): void => {
    if (j.veste === 'espinho') lista.forEach((b, n) => porEspinhos(c, cena, b, n, doDorso))
  }
  cena.sombras.push({ forma, z: 1.6, suave: 1.6, forca: 0.3 }, { forma, z: 3.6, suave: 2.8, forca: 0.24 })
  espinhos(false)
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: j.cores.escada[2] }, { textura: texturaDaRaiz(perto, j.cores), bisel: 1.6, contorno: 0.16, semente: 3 + c.semente }))
  espinhos(true)
  if (j.veste === 'musgo') porMusgoNoDorso(c, cena, lista[0])
}

function raiz(id: string, nome: string, j: Jeito): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, j) })
}

export const carimbo = raiz('raiz-comprida', 'Raiz comprida', { cores: MADEIRA, raios: [12, 0.5], filhas: 1 })
export const fina = raiz('raiz-comprida-fina', 'Raiz comprida fina', { cores: MADEIRA, raios: [4.8, 0.5], filhas: 0.85 })

export const comMusgo = raiz('raiz-comprida-musgo', 'Raiz comprida com musgo', { cores: MADEIRA, raios: [12, 0.5], filhas: 1, veste: 'musgo' })
export const espinhenta = raiz('raiz-comprida-espinhenta', 'Raiz comprida espinhenta', { cores: SOMBRIA, raios: [10, 0.5], filhas: 1, veste: 'espinho' })

export const paleta: readonly Rgb[] = [...MADEIRA.escada, ...SOMBRIA.escada, ESPINHO.pe, ESPINHO.corpo, ESPINHO.ponta, ...VERDE_DO_MUSGO.escada]
