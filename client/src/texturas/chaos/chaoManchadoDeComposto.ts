import { empacotar, fbm, hash, limitar01, luz, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { criarMapa, lerMapa, type Mapa } from './tintaDeChapa'

/**
 * PISO MANCHADO DE COMPOSTO: concreto escuro onde um líquido roxo vazou, empoçou e secou muitas vezes. Serve para a
 * sala inteira e para o PINCEL, por cima de outro piso.
 *
 * Primeiro o CONCRETO, que é o mesmo em toda parte: grão fino, poros em bandos e duas rachaduras curtas e tortas, que
 * morrem dentro do ladrilho (uma junta reta de ponta a ponta virava grade no salão, crítica de 15/12). Depois a
 * SUJEIRA, que só tinge: o grão, os poros e a rachadura continuam aparecendo por baixo da mancha, e é isso que a deixa
 * no plano do piso. Nada nela tem relevo, nem luz de um lado e sombra do outro.
 *
 * As manchas (terceira crítica de 15/12: duas poças por ladrilho viravam, no 3 x 3, uma grade de bolinhas): SETE
 * MANCHAS de 0,35 a 2,5 casas, cada uma de um feitio (comprida, redonda, em rim, em gota), espalhadas sem fila, duas
 * delas cruzando a emenda do ladrilho, com respingos miúdos e uma faixa torta de concreto limpo entre elas; todas de
 * beira torta em lóbulos, e um lado da beira se desfaz no concreto. Cada vez que a poça baixou ficou uma LINHA DE
 * MARÉ: até 4 anéis nas poças maiores, a espaços desiguais, e entre eles a poça escurece em degraus, do #67527a na
 * beira de fora ao #33263d no miolo. Na linha de maré de fora de cada mancha cresceram cristais miúdos e facetados,
 * claros (#9a86ad a #b7a6c4), mais cerrados nas manchas finas.
 *
 * Roxo fechado, de veneno seco: nada brilha. Diferente de qualquer chão da casa: nenhum outro tem mancha com maré.
 */

const CASAS = 8
const SEMENTE = 17540

/** O concreto: o médio, o escuro e o gasto, perto um do outro. */
const CONCRETO: Rgb = rgb('#35313a')
const CONCRETO_FUNDO: Rgb = rgb('#2c292f')
const CONCRETO_GASTO: Rgb = rgb('#403c45')
/** O tom da poça tingindo o concreto na beira desfeita, e a película das linhas de maré. */
const TINGIDO: Rgb = rgb('#33263d')
const PELICULA: Rgb = rgb('#67527a')
/**
 * A poça escurece em degraus, uma faixa entre cada duas marés: da beira de fora (perto do #67527a) ao miolo (#33263d),
 * passando pelo #4a3659.
 */
const FAIXAS: readonly Rgb[] = ['#5e4a71', '#4a3659', '#41304f', '#3a2b46', '#33263d'].map(rgb)
/** O cristal: a faceta que pega a luz e a do outro lado, as duas claras (o sal roxo que secou na maré). */
const CRISTAL_CLARO: Rgb = rgb('#b7a6c4')
const CRISTAL_ESCURO: Rgb = rgb('#9a86ad')
/**
 * A rachadura: no tom do miolo da poça (#33263d), não quase preta (o #1a161d de 1 px lia como fio de cabelo solto
 * dentro da mancha).
 */
const RACHADURA: Rgb = TINGIDO

/** As manchas do ladrilho: o centro, o raio, o quanto é mais comprida do que larga (e para onde), em casas, e o lado em que a beira se desfaz. */
interface Poca {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly cosseno: number
  readonly seno: number
  readonly estica: number
  /** Para que lado a beira se desfaz (cosseno e seno) e o quanto, de 0 a 1. */
  readonly some: readonly [x: number, y: number, quanto: number]
}
/**
 * As sete manchas e os respingos. O comprimento de cada uma é 2 x raio x estica: de 0,36 a 2,5 casas. A M2 (x 7,15 a
 * 8,4) e a M3 (y 7,1 a 8,5) cruzam a emenda; o concreto limpo corre torto entre a M1 e a M4, desce entre a M6 e a M2 e
 * abre embaixo à esquerda, até a M1 do ladrilho de baixo.
 */
const POCAS: readonly Poca[] = [
  // M1, a maior (2,5 casas): comprida e deitada.
  { x: 2.35, y: 2.2, raio: 0.86, cosseno: 0.906, seno: 0.423, estica: 1.45, some: [-0.6, -0.8, 0.7] },
  // M2 (1,9): oval torta, cruza a emenda da direita.
  { x: 7.75, y: 5.55, raio: 0.72, cosseno: 0.643, seno: -0.766, estica: 1.3, some: [0.8, 0.6, 0.6] },
  // M3 (1,5): gota comprida, quase em pé, cruza a emenda de baixo.
  { x: 5.15, y: 7.8, raio: 0.45, cosseno: 0.259, seno: 0.966, estica: 1.65, some: [-0.9, 0.44, 0.55] },
  // M4 (1,5): um rim, a redonda com um lóbulo colado.
  { x: 5.6, y: 3.25, raio: 0.5, cosseno: -0.766, seno: 0.643, estica: 1.15, some: [0.6, -0.8, 0.6] },
  { x: 6.12, y: 3.72, raio: 0.27, cosseno: 0.766, seno: 0.643, estica: 1.1, some: [0.6, -0.8, 0.6] },
  // M5 (0,85), M6 (0,55) e M7 (0,36): as pequenas, cada uma num canto do ladrilho.
  { x: 1.25, y: 6.05, raio: 0.3, cosseno: 0.94, seno: -0.342, estica: 1.4, some: [-1, 0, 0.4] },
  { x: 3.55, y: 5.15, raio: 0.22, cosseno: 0.5, seno: 0.866, estica: 1.25, some: [0, 1, 0.35] },
  { x: 6.85, y: 1.15, raio: 0.15, cosseno: 0.985, seno: 0.174, estica: 1.2, some: [1, 0, 0.3] },
  // Os respingos, miúdos, na beira das maiores.
  { x: 0.85, y: 1.25, raio: 0.09, cosseno: 1, seno: 0, estica: 1.3, some: [0, -1, 0.3] },
  { x: 6.45, y: 6.6, raio: 0.08, cosseno: 0.707, seno: 0.707, estica: 1.3, some: [0, 1, 0.3] },
  { x: 4.6, y: 2.5, raio: 0.07, cosseno: 0.9, seno: 0.436, estica: 1.4, some: [-1, 0, 0.3] },
]
/** A partir deste raio (casas) a mancha é uma poça funda: só ela ganha os anéis de dentro. */
const RAIO_DA_GRANDE = 0.45
/** O raio de mancha a partir do qual os cristais já ficam ralos: nas finas (raio pequeno) eles se juntam mais. */
const RAIO_DA_FINA = 0.9
/** Duas manchas perto uma da outra se juntam com esta folga macia, em casas. */
const JUNTAM = 0.3
/** O quanto a beira entorta: em lóbulos largos e em mordidas, em casas. */
const TORCE = { largo: 0.55, miudo: 0.15 } as const
/** A largura da beira nítida e a da que se desfaz, em casas. */
const BEIRA = { nitida: 0.04, desfeita: 0.3 } as const

/**
 * As linhas de maré, em casas da beira para dentro: a distância entre elas é desigual de propósito, e cada uma some em
 * trechos sorteados (`falha` desloca a mancha que apaga). Só as poças grandes são fundas o bastante para as quatro;
 * entre uma e outra a poça desce um degrau de `FAIXAS`.
 */
const MARES: readonly { readonly altura: number; readonly forca: number; readonly falha: number }[] = [
  { altura: 0.05, forca: 1, falha: 0.1 },
  { altura: 0.21, forca: 0.9, falha: 0.37 },
  { altura: 0.44, forca: 0.8, falha: 0.62 },
  { altura: 0.74, forca: 0.7, falha: 0.83 },
]
/** O degrau entre duas faixas, em casas: macio, mas curto. */
const DEGRAU = 0.025
/** O quanto a maré anda mais perto ou mais longe da beira, em casas. */
const MARE_ANDA = 0.08
/** O fio da maré: a meia largura dele, em casas, e o quanto puxa para a cor da película. */
const FIO_DE_MARE = { meia: 0.014, clareia: 0.7 } as const
/** Onde o campo é quase plano a linha se espalharia: a inclinação nunca conta menos que isto (por casa). */
const INCLINACAO_MINIMA = 0.35

/**
 * Os cristais da maré de fora: quantos pontos tentar por lado do ladrilho; a faixa onde nascem, em casas da beira para
 * dentro (`meio` é a maré de fora, `meia` a meia largura da faixa); o tamanho de ponta a ponta, em casas (0,02 a 0,06:
 * de 1 a 3 px na mesa, a 50 px por casa); e a chance de um ponto da faixa virar cristal, na mancha mais grossa e na mais
 * fina. Antes eram lascas escuras só na beira das poças grandes: na mesa sobravam 2 ou 3 pixels.
 */
const CRISTAIS = { porLado: 256, meio: 0.045, meia: 0.065, menor: 0.026, maior: 0.06, chanceGrossa: 0.13, chanceFina: 0.36 } as const
/** A grade que guarda os cristais de cada pedaço do ladrilho. */
const GAVETAS = 64

/** O grão do concreto: a areia, que se vê de perto, e o pó, do tamanho de um ponto do ladrilho. */
const GRAO = { areia: 0.21, po: 0.1 } as const
/** Os poros: os miúdos e as bolhas de ar maiores. Cada um cabe na própria casinha da grade, e quase todas ficam vazias. */
const POROS = [
  { porLado: 176, cheias: 0.17, menor: 0.1, maior: 0.3, fundo: 0.3, semente: 50 },
  { porLado: 44, cheias: 0.05, menor: 0.07, maior: 0.19, fundo: 0.34, semente: 60 },
] as const

/** As rachaduras, em casas do ladrilho: por onde passam. */
const RACHADURAS: readonly (readonly (readonly [number, number])[])[] = [
  [[3.0, 2.5], [3.4, 2.8], [3.5, 3.3], [4.1, 3.6], [4.3, 4.2]],
  [[6.9, 5.9], [7.3, 6.2], [7.2, 6.7], [7.6, 7.0]],
]
/**
 * A meia largura da rachadura no começo e no fim dela, em casas; o quanto ela engrossa e afina pelo caminho (a onda,
 * em voltas por casa, e o quanto tira); e que fração do comprido, em cada ponta, ela leva para sumir.
 */
const RACHA = { abre: 0.024, fecha: 0.009, onda: 1.6, tira: 0.55, some: 0.3 } as const

/**
 * Um trecho de rachadura: de onde sai, para onde vai (passo de uma casa), o comprimento e a meia largura nas pontas, e
 * onde ele começa na rachadura inteira (casas), o comprimento dela e a fase da onda da largura.
 */
interface Trecho {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  readonly comprimento: number
  readonly abre: number
  readonly fecha: number
  readonly inicio: number
  readonly total: number
  readonly fase: number
}

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** A diferença pela volta mais curta do ladrilho, em casas. */
function curta(d: number): number {
  return d - Math.round(d / CASAS) * CASAS
}

interface Manchas {
  /** A profundidade na mancha mais perto, em casas: 0 na beira, cresce para dentro, negativa no concreto. */
  readonly altura: Mapa
  /** O quanto a beira se desfaz ali: 0 nítida, 1 desfeita. */
  readonly some: Mapa
  /** 1 se a mancha mais perto é uma poça grande, 0 se é um respingo. */
  readonly grande: Mapa
  /** O raio da mancha mais perto, em casas: os cristais se juntam mais nas finas. */
  readonly raio: Mapa
}

function lerManchas(lado: number): Manchas {
  const altura = new Float32Array(lado * lado)
  const some = new Float32Array(lado * lado)
  const grande = new Float32Array(lado * lado)
  const raio = new Float32Array(lado * lado)
  for (let j = 0; j < lado; j += 1) {
    for (let i = 0; i < lado; i += 1) {
      const u = i / lado
      const v = j / lado
      const x = u * CASAS + fbm(u, v, 6, 2, SEMENTE + 1) * TORCE.largo + fbm(u, v, 17, 2, SEMENTE + 4) * TORCE.miudo
      const y = v * CASAS + fbm(u, v, 6, 2, SEMENTE + 2) * TORCE.largo + fbm(u, v, 17, 2, SEMENTE + 5) * TORCE.miudo
      let fundo = -4
      let desfeita = 0
      let daGrande = 0
      let doRaio = 0
      for (const p of POCAS) {
        const dx = curta(x - p.x)
        const dy = curta(y - p.y)
        const ao = (dx * p.cosseno + dy * p.seno) / p.estica
        const fora = dy * p.cosseno - dx * p.seno
        const esta = p.raio - Math.sqrt(ao * ao + fora * fora)
        const mistura = limitar01(0.5 + (esta - fundo) / (2 * JUNTAM))
        const doLado = (dx * p.some[0] + dy * p.some[1]) / Math.sqrt(dx * dx + dy * dy + 0.02)
        desfeita += (passoSuave(-0.3, 0.35, doLado) * p.some[2] - desfeita) * mistura
        daGrande += ((p.raio >= RAIO_DA_GRANDE ? 1 : 0) - daGrande) * mistura
        doRaio += (p.raio - doRaio) * mistura
        fundo = fundo + (esta - fundo) * mistura + JUNTAM * mistura * (1 - mistura)
      }
      altura[j * lado + i] = fundo
      some[j * lado + i] = desfeita
      grande[j * lado + i] = daGrande
      raio[j * lado + i] = doRaio
    }
  }
  return { altura: { lado, valores: altura }, some: { lado, valores: some }, grande: { lado, valores: grande }, raio: { lado, valores: raio } }
}

interface Campos extends Manchas {
  /** A inclinação da profundidade, por casa: com ela a linha de maré tem a mesma largura em toda parte. */
  readonly inclina: Mapa
  readonly mancha: Mapa
  readonly nodoa: Mapa
  readonly grao: Mapa
  readonly cristais: readonly (readonly Cristal[])[]
}

/**
 * Um cristal: um losango facetado, com o meio, o rumo do eixo comprido, as meias diagonais (a no eixo, b de través) e
 * de que lado do eixo fica a faceta que pega a luz (+1 ou -1).
 */
interface Cristal {
  readonly x: number
  readonly y: number
  readonly cosseno: number
  readonly seno: number
  readonly a: number
  readonly b: number
  readonly lado: number
}

/** A luz do piso, de cima à esquerda (x, y no ladrilho). */
const LUZ_DO_CRISTAL = [-0.6, -0.8] as const

let campos: Campos | null = null
/** Tudo o que é largo no ladrilho, tabelado na primeira vez: as manchas, as nódoas, o grão e os cristais. */
function osCampos(): Campos {
  if (campos !== null) return campos
  const { altura, some, grande, raio } = lerManchas(256)
  const passo = 1 / 256
  const porCasa = 1 / (2 * passo * CASAS)
  const paraX = criarMapa(256, (u, v) => (lerMapa(altura, naVolta(u + passo), v) - lerMapa(altura, naVolta(u - passo), v)) * porCasa)
  const paraY = criarMapa(256, (u, v) => (lerMapa(altura, u, naVolta(v + passo)) - lerMapa(altura, u, naVolta(v - passo))) * porCasa)
  campos = {
    altura, some, grande, raio,
    inclina: { lado: 256, valores: paraX.valores.map((x, n) => Math.sqrt(x * x + paraY.valores[n] ** 2)) },
    mancha: criarMapa(64, (u, v) => fbm(u, v, 6, 2, SEMENTE + 20)),
    nodoa: criarMapa(256, (u, v) => fbm(u, v, 34, 2, SEMENTE + 21)),
    grao: criarMapa(512, (u, v) => fbm(u, v, 120, 2, SEMENTE + 22)),
    cristais: semearCristais(altura, some, raio, paraX, paraY),
  }
  return campos
}

/**
 * Semeia os cristais na linha de maré de fora de cada mancha (a faixa em volta de `CRISTAIS.meio` casas da beira para
 * dentro, mais cerrada no meio dela), fora da beira que se desfaz, mais cerrados nas manchas finas e em moitas ralas.
 */
function semearCristais(altura: Mapa, some: Mapa, raio: Mapa, paraX: Mapa, paraY: Mapa): readonly (readonly Cristal[])[] {
  const gavetas: Cristal[][] = Array.from({ length: GAVETAS * GAVETAS }, () => [])
  const { porLado, meio, meia, menor, maior, chanceGrossa, chanceFina } = CRISTAIS
  for (let j = 0; j < porLado; j += 1) {
    for (let i = 0; i < porLado; i += 1) {
      const u = (i + hash(i, j, SEMENTE + 30)) / porLado
      const v = (j + hash(i, j, SEMENTE + 31)) / porLado
      const ix = lerMapa(paraX, u, v)
      const iy = lerMapa(paraY, u, v)
      const inclina = Math.max(INCLINACAO_MINIMA, Math.sqrt(ix * ix + iy * iy))
      const daBeira = lerMapa(altura, u, v) / inclina
      const longe = Math.abs(daBeira - meio)
      if (longe > meia || lerMapa(some, u, v) > 0.5) continue
      // Mais cerrado na maré e nas manchas finas; a moita larga deixa trechos ralos, para não virar fila de pontos.
      const fina = 1 - limitar01(lerMapa(raio, u, v) / RAIO_DA_FINA)
      const moita = 0.45 + 0.9 * passoSuave(-0.2, 0.35, fbm(u, v, 9, 2, SEMENTE + 32))
      if (hash(i, j, SEMENTE + 33) > (chanceGrossa + (chanceFina - chanceGrossa) * fina) * (1 - longe / meia) * moita) continue
      const tamanho = menor + (maior - menor) * hash(i, j, SEMENTE + 34) ** 1.2
      const rumo = hash(i, j, SEMENTE + 35) * Math.PI
      const comprido = 1 + 0.6 * hash(i, j, SEMENTE + 36)
      const [cosseno, seno] = [Math.cos(rumo), Math.sin(rumo)]
      // A faceta acesa é a metade cuja beira olha para a luz.
      const lado = -seno * LUZ_DO_CRISTAL[0] + cosseno * LUZ_DO_CRISTAL[1] > 0 ? 1 : -1
      const meiaDiagonal = tamanho / 2
      const cristal: Cristal = { x: u * CASAS, y: v * CASAS, cosseno, seno, a: meiaDiagonal * Math.sqrt(comprido), b: meiaDiagonal / Math.sqrt(comprido), lado }
      const porGaveta = GAVETAS / CASAS
      const alcance = maior + 0.02
      for (let gy = Math.floor((cristal.y - alcance) * porGaveta); gy <= Math.floor((cristal.y + alcance) * porGaveta); gy += 1) {
        for (let gx = Math.floor((cristal.x - alcance) * porGaveta); gx <= Math.floor((cristal.x + alcance) * porGaveta); gx += 1) {
          gavetas[(gy & (GAVETAS - 1)) * GAVETAS + (gx & (GAVETAS - 1))].push(cristal)
        }
      }
    }
  }
  return gavetas
}

/** Os trechos de rachadura que passam em cada casa do ladrilho, nas coordenadas dela. */
const RACHADURA_NA_CASA: readonly (readonly Trecho[])[] = (() => {
  const casas: Trecho[][] = Array.from({ length: CASAS * CASAS }, () => [])
  RACHADURAS.forEach((pontos, n) => {
    const comprimentos = pontos.slice(1).map(([x, y], i) => Math.sqrt((x - pontos[i][0]) ** 2 + (y - pontos[i][1]) ** 2))
    const total = comprimentos.reduce((soma, d) => soma + d, 0)
    let inicio = 0
    for (let i = 0; i + 1 < pontos.length; i += 1) {
      const [[xa, ya], [xb, yb]] = [pontos[i], pontos[i + 1]]
      const comprimento = comprimentos[i]
      const largura = (k: number): number => RACHA.abre + (RACHA.fecha - RACHA.abre) * (k / (pontos.length - 1))
      for (let cy = Math.floor(Math.min(ya, yb) - 0.15); cy <= Math.floor(Math.max(ya, yb) + 0.15); cy += 1) {
        for (let cx = Math.floor(Math.min(xa, xb) - 0.15); cx <= Math.floor(Math.max(xa, xb) + 0.15); cx += 1) {
          casas[(cy & (CASAS - 1)) * CASAS + (cx & (CASAS - 1))].push({ x: xa - cx, y: ya - cy, dx: (xb - xa) / comprimento, dy: (yb - ya) / comprimento, comprimento, abre: largura(i), fecha: largura(i + 1), inicio, total, fase: n * 2.1 })
        }
      }
      inicio += comprimento
    }
  })
  return casas
})()

/**
 * Quanto o ponto está dentro do trecho: 1 no fundo da rachadura, 0 fora. A largura vai e volta pelo caminho (engrossa e
 * afina), e nas duas pontas da rachadura inteira ela some aos poucos, sem ponta cortada.
 */
function noTrecho(r: Trecho, px: number, py: number): number {
  const ex = px - r.x
  const ey = py - r.y
  const ao = Math.min(r.comprimento, Math.max(0, ex * r.dx + ey * r.dy))
  const fx = ex - ao * r.dx
  const fy = ey - ao * r.dy
  const onde = r.inicio + ao
  const onda = 1 - RACHA.tira * (0.5 + 0.5 * Math.sin(onde * RACHA.onda * Math.PI * 2 + r.fase))
  const largo = (r.abre + (r.fecha - r.abre) * (ao / r.comprimento)) * onda
  const ponta = r.total * RACHA.some
  const some = passoSuave(0, ponta, onde) * passoSuave(r.total, r.total - ponta, onde)
  return passoSuave(largo, largo * 0.3, Math.sqrt(fx * fx + fy * fy)) * some
}

/** O fundo dos poros no ponto, de 0 a 1: `bando` junta os poros em bandos (alto = mais poros). */
function nosPoros(u: number, v: number, bando: number): number {
  let fundo = 0
  for (const p of POROS) {
    const x = u * p.porLado
    const y = v * p.porLado
    const i = Math.floor(x)
    const j = Math.floor(y)
    // Quase toda casinha fica vazia, e por aqui passa cada ponto do ladrilho: sai logo.
    if (hash(i, j, SEMENTE + p.semente) > p.cheias * bando) continue
    const r = p.menor + (p.maior - p.menor) * hash(i, j, SEMENTE + p.semente + 1) ** 2
    const dx = x - i - 0.35 - 0.3 * hash(i, j, SEMENTE + p.semente + 2)
    const dy = y - j - 0.35 - 0.3 * hash(i, j, SEMENTE + p.semente + 3)
    const torto = 0.6 + 0.8 * hash(i, j, SEMENTE + p.semente + 4)
    fundo = Math.max(fundo, passoSuave(r, r * 0.4, Math.sqrt(dx * dx * torto + (dy * dy) / torto)) * p.fundo)
  }
  return fundo
}

/** A cor do piso manchado no ponto (u, v) do ladrilho. */
export function texturaChaoManchadoDeComposto(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const x = uu * CASAS
  const y = vv * CASAS
  const { altura, some, grande, inclina, mancha, nodoa, grao, cristais } = osCampos()
  const larga = lerMapa(mancha, uu, vv)
  const torta = lerMapa(nodoa, uu, vv)
  const miudo = lerMapa(grao, uu, vv)

  // O concreto: quase um tom só. O que se vê nele é o grão, o poro e a rachadura, e nada disso a mancha esconde.
  let c = larga > 0 ? misturar(CONCRETO, CONCRETO_GASTO, passoSuave(0, 0.5, larga + torta * 0.5) * 0.5) : misturar(CONCRETO, CONCRETO_FUNDO, passoSuave(0, -0.45, larga + torta * 0.4) * 0.7)
  let k = miudo * GRAO.areia + torta * 0.06 + (hash(Math.floor(uu * 1024), Math.floor(vv * 1024), SEMENTE + 40) - 0.5) * GRAO.po
  k -= nosPoros(uu, vv, passoSuave(-0.5, 0.45, torta * 0.8 - larga))

  // A sujeira. Um vazamento antigo, quase apagado, e por cima as manchas. Onde a beira se desfaz, o grão decide o que ficou tingido.
  const desfeita = lerMapa(some, uu, vv)
  const fundo = lerMapa(altura, uu, vv) + torta * 0.03 + (torta * 0.5 + miudo * 0.22) * desfeita
  const antigo = passoSuave(0.02, 0.42, lerMapa(mancha, naVolta(uu + 0.41), naVolta(vv + 0.23)) + torta * 0.3)
  if (antigo > 0) c = misturar(c, TINGIDO, antigo * 0.35)
  const mole = BEIRA.nitida + (BEIRA.desfeita - BEIRA.nitida) * desfeita
  if (fundo > -mole) {
    // Da beira para dentro a maré anda: a linha de dentro não copia a de fora.
    const h = fundo + larga * MARE_ANDA * passoSuave(0, 0.4, fundo)
    const tingido = passoSuave(-mole * 0.5, mole * 0.5, fundo)
    const ehGrande = lerMapa(grande, uu, vv)
    // A poça desce um degrau a cada maré: da beira clara ao miolo fechado. O respingo fica na faixa de fora.
    let faixa = FAIXAS[0]
    for (let k = 1; k < MARES.length; k += 1) faixa = misturar(faixa, FAIXAS[k], passoSuave(MARES[k].altura - DEGRAU, MARES[k].altura + DEGRAU, h + torta * 0.04) * ehGrande)
    faixa = misturar(faixa, FAIXAS[FAIXAS.length - 1], passoSuave(MARES[MARES.length - 1].altura + 0.12, MARES[MARES.length - 1].altura + 0.3, h) * ehGrande)
    // Na beira desfeita a poça só tinge o concreto, sem o claro da beira.
    c = misturar(c, misturar(faixa, TINGIDO, desfeita * 0.7), tingido * 0.88)

    // As linhas de maré: um fio fino, da película na beira de fora a um tom só um nada acima da faixa no miolo.
    const desnivel = lerMapa(inclina, uu, vv)
    const porCasa = 1 / Math.max(INCLINACAO_MINIMA, desnivel)
    // No fundo chato da poça a linha se fecharia num rabisco: ali ela some.
    const desce = passoSuave(0.12, 0.42, desnivel)
    for (let i = 0; i < MARES.length; i += 1) {
      const mare = MARES[i]
      const d = Math.abs(h - mare.altura) * porCasa
      if (d > FIO_DE_MARE.meia * 2.2 || (i > 0 && ehGrande < 0.5)) continue
      const viva = passoSuave(-0.75, -0.35, lerMapa(mancha, naVolta(uu + mare.falha), naVolta(vv + mare.falha * 1.7))) * mare.forca * desce * (1 - desfeita * 0.8)
      const cor = misturar(PELICULA, FAIXAS[i + 1], i * 0.22)
      c = misturar(c, cor, passoSuave(FIO_DE_MARE.meia * 2.2, FIO_DE_MARE.meia * 0.6, d) * viva * FIO_DE_MARE.clareia)
    }
  }

  // As rachaduras do concreto, por cima da mancha: ela é mais nova e escorreu para dentro.
  const cx = Math.floor(x)
  const cy = Math.floor(y)
  const rachaduras = RACHADURA_NA_CASA[(cy & (CASAS - 1)) * CASAS + (cx & (CASAS - 1))]
  let naRachadura = 0
  for (let i = 0; i < rachaduras.length; i += 1) naRachadura = Math.max(naRachadura, noTrecho(rachaduras[i], x - cx + torta * 0.08, y - cy + larga * 0.1))
  if (naRachadura > 0) c = misturar(c, RACHADURA, naRachadura * 0.7)

  // Os cristais da maré: um losango com duas facetas claras, a da luz e a do outro lado, e uma sombra curtinha no chão.
  const daqui = cristais[Math.floor(vv * GAVETAS) * GAVETAS + Math.floor(uu * GAVETAS)]
  for (let i = 0; i < daqui.length; i += 1) {
    const r = daqui[i]
    const dx = curta(x - r.x)
    const dy = curta(y - r.y)
    const folga = noLosango(r, dx, dy)
    if (folga > 0) {
      const acesa = (dy * r.cosseno - dx * r.seno) * r.lado >= 0
      c = misturar(c, acesa ? CRISTAL_CLARO : CRISTAL_ESCURO, passoSuave(0, BORDA_DO_CRISTAL, folga) * 0.92)
    } else k -= 0.12 * passoSuave(-BORDA_DO_CRISTAL, BORDA_DO_CRISTAL, noLosango(r, dx - 0.008, dy - 0.01))
  }
  return empacotar(luz(c, k))
}

/** A beira macia do cristal, em casas (menos de um ponto do ladrilho de 1024 px, que tem 128 por casa). */
const BORDA_DO_CRISTAL = 0.005

/** O quanto o ponto está dentro do losango (casas até a beira, perto disso; negativo fora). */
function noLosango(r: Cristal, dx: number, dy: number): number {
  const ao = Math.abs(dx * r.cosseno + dy * r.seno) / r.a
  const traves = Math.abs(dy * r.cosseno - dx * r.seno) / r.b
  return (1 - ao - traves) * r.b
}
