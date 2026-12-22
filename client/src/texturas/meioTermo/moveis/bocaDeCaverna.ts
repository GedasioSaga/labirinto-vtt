/**
 * BOCA DE CAVERNA E DE MINA (22/12/2026, item 16; refeita no mesmo dia, depois do conselho): a ponta de uma massa de rocha
 * que sai da parede, vista do alto. Como lê a 25% de zoom: um maciço claro, de planos, com uma mordida quase preta na beira.
 *
 * O que se vê é o TETO: cinco rochas que montam uma na outra e cobrem mais de dois terços da peça. A entrada não aparece.
 * Dela só sai a SOMBRA, por baixo da beira do teto e entre os dois ombros, e ela se apaga em uma casa de chão. As costas são
 * quase retas e a prumo, para encostar na parede do mapa. A rocha é a do rochedo (`carimbos/pintados/_rochaGrande.ts`).
 *
 * Cinco versões no mesmo tipo (`versoes/bocaDeCavernaVersoes.ts`), todas com a mesma rocha; muda o que está na entrada:
 * - TOCA (a 1ª, `montarBocaDeCaverna`): a de bicho, a terra cavada em leque, os torrões e um osso roído;
 * - LISA: a trilha de terra batida entra e some no escuro;
 * - ARCO: a mesma, com pedras em meia-lua no chão, em volta da boca (o id ficou do desenho de antes);
 * - MINA: uma viga fina na borda do teto, o topo das duas estacas, e os trilhos saindo da sombra;
 * - TAPADA: a mina abandonada, com as tábuas deitadas por cima da sombra.
 *
 * O GIRO: a rocha, as pedras soltas e a moita trazem a luz pintada, então são montadas NA TELA (`naTela`), já no quarto de
 * volta que a 3/4 vai pintar. A terra, a sombra, o trilho e as tábuas ficam no referencial do objeto: o chanfro deles é
 * calculado depois do giro.
 *
 * O TRILHO é o de mina que já existe (`trilhoDeMina.ts`), no meio da pegada e no passo dele: acaba na beira de baixo, e o
 * pedaço de trilho posto ali emenda. Os lugares foram escritos para a pegada de 3,5 x 2,6 casas e acompanham a que vier.
 *
 * Materiais: `pedra` (as rochas e as pedras soltas) e `madeira` (a viga, as estacas, as tábuas e os dormentes). O ferro, a
 * terra e a moita são fixos. Sem luz.
 *
 * O que não serviu: o vão desenhado, com duas lajes abertas para os lados, lia como uma barraca vista de frente; o arco de
 * pedras e o pórtico em pé, como a fachada de uma casa; três rochas só, como uma laje; e a trinca curta que nascia na beira
 * de uma rocha, como uma vara caída nela.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../ruido'
import { LUZ_X, LUZ_Y, tomDaEscada } from '../../../carimbos/pintados/_folha'
import { folhasDaRoda, perfil, porPerfil, quarto, type Escada, type Roda } from '../../../carimbos/pintados/_moitas'
import { GRANITO, type EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import { contornoReto, fazerBloco, formaDoBloco, girar, pedraSolta, porTrincaDaRocha, texturaDoBloco, type BlocoEscrito, type LadoEscrito } from '../../../carimbos/pintados/_rochaGrande'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { barra, caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'
import { montarTrilhoDeMina } from './trilhoDeMina'

/** A altura das rochas, em casas. */
export const ALTURA_DA_BOCA_DE_CAVERNA = 1.6
/** A pegada para a qual os lugares foram escritos, em px: 3,5 x 2,6 casas. */
const LARGA = 196
const FUNDA = 145.6
const GRAU = Math.PI / 180

/**
 * O quase preto da boca, quente, para não ler como buraco recortado no mapa. É também o piso de luz da cena: mais escuro que
 * isto o motor levanta, e o degradê do chão saía com um degrau claro no meio.
 */
const ESCURO: MaterialDaPeca = { classe: 'liso', rgb: [0x42, 0x3c, 0x36] }
const TERRA: MaterialDaPeca = { classe: 'liso', rgb: [0x8d, 0x74, 0x55] }
const TERRA_CAVADA: MaterialDaPeca = { classe: 'liso', rgb: [0x9a, 0x7f, 0x5c] }
const TERRA_BATIDA: MaterialDaPeca = { classe: 'liso', rgb: [0xb0, 0x92, 0x69] }
const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x54, 0x55, 0x58] }
const OSSO: MaterialDaPeca = { classe: 'liso', rgb: [0xe2, 0xd9, 0xc2] }
/** Os verdes da moita, do fundo à ponta: um pouco apagados, para a moita não chamar mais que a boca. */
const VERDES: Escada = ['#34643a', '#427442', '#50844a', '#629150', '#749e5d', '#87ad6b', '#a0c07e'].map(rgb)

/** Quanto cada medida escrita estica na pegada que veio: na largura, na fundura e, para grossura e altura, a menor. */
interface Escala {
  readonly x: number
  readonly y: number
  readonly k: number
}

/** O que toda parte da peça recebe. */
interface Boca {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly e: Escala
  readonly escada: EscadaDaPedra
  /** Os quartos de volta que a 3/4 pinta. */
  readonly quartos: number
}

/** A luz média do granito dos móveis: nele, a rocha da boca sai igual à dos rochedos. */
const LUZ_DO_GRANITO = 122
/** Quanto a cor da pedra desbota em cada degrau claro: o arenito, só clareado, saía cor de laranja. */
const DESBOTA = 0.11

/** Os cinco tons da rocha, na cor do material escolhido. */
function escadaDaRocha({ rgb: cor }: MaterialDaPeca): EscadaDaPedra {
  const media = (cor[0] + cor[1] + cor[2]) / 3
  const funda = Math.min(1, media / LUZ_DO_GRANITO) ** 0.6
  const tom = (i: number): Rgb => {
    const alvo = ((GRANITO[i][0] + GRANITO[i][1] + GRANITO[i][2]) / 3) * funda
    const canal = (v: number): number => {
      const cheio = (v / media) * alvo
      return cheio + (alvo - cheio) * DESBOTA * i
    }
    return [canal(cor[0]), canal(cor[1]), canal(cor[2])]
  }
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}

/** Monta na tela o que traz a própria luz e o devolve à cena no referencial do objeto, que a 3/4 gira de volta. */
function naTela({ cena, quartos }: Boca, montar: (tela: Cena) => void): void {
  if (quartos === 0) return montar(cena)
  const tela: Cena = { partes: [], sombras: [] }
  montar(tela)
  desgirarCena(tela, quartos, cena)
}

/** Um lugar da pegada escrita, já na tela. */
const lugarNaTela = ({ e, quartos }: Boca, x: number, y: number): Ponto => girar(quartos * QUARTO, [x * e.x, y * e.y])

/**
 * Peça mais rala que isto não conta como pé (`pixi/sombra/silhuetaDoMovel.ts`). O que é CHÃO (a trilha, a terra cavada, o
 * osso) vai em duas demãos ralas: inteiro, ganhava em volta a sombra do pé de uma rocha de casa e meia de altura.
 */
const RALO = 0.59
const DEMAOS = 2

/** Uma coisa rente ao chão, em duas demãos. Só a primeira faz sombra no que está embaixo. */
function porRente({ c, cena }: Boca, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca): void {
  for (let i = 0; i < DEMAOS; i += 1) cena.partes.push(c.peca(forma, mat, { ...o, alfa: RALO, projeta: i === 0 ? o.projeta : undefined }))
}

// ---------- a rocha ----------

/** O bloco escrito na pegada que veio: o lado acompanha a largura ou a fundura conforme para onde olha. */
function naPegada(b: BlocoEscrito, e: Escala): BlocoEscrito {
  const lados = b.lados.map(([rumo, beira, queda]): LadoEscrito => {
    const co = Math.cos(rumo * GRAU)
    return [rumo, beira * (e.x * co * co + e.y * (1 - co * co)), queda]
  })
  const naEscala = ([x, y]: Ponto): Ponto => [x * e.x, y * e.y]
  return { ...b, x: b.x * e.x, y: b.y * e.y, alto: b.alto * e.k, lados, trincas: b.trincas?.map(([de, ate]) => [naEscala(de), naEscala(ate)] as const) }
}

/** O pé da rocha grande, em fração da altura, e a largura do alto dela, em fração da do pé: é a silhueta da sombra. */
const PE_DA_ROCHA = 0.4
const ALTO_DA_ROCHA = 0.62

/** Uma rocha na tela, com `alta` px de altura; 0 = assentada em outra, sem sombra própria no chão. */
function porRocha({ c, escada, quartos }: Boca, tela: Cena, b: BlocoEscrito, numero: number, alta: number, escurece = 0): void {
  const pronto = fazerBloco(b, quartos * QUARTO, numero)
  const miuda = b.alto < 20
  const forma = formaDoBloco(pronto, miuda ? 1.6 : 3, miuda ? 0.6 : 1.2)
  // A sombra é borrada: basta o contorno reto, que custa bem menos que a beira roída.
  const reto = contornoReto(pronto)
  if (alta > 0) tela.sombras.push(contato(reto, 0.3), { forma: reto, z: miuda ? alta : alta * PE_DA_ROCHA, forca: 0.3, suave: miuda ? 1.2 : 3 })
  if (alta > 0 && !miuda) tela.sombras.push({ forma: contornoReto(pronto, ALTO_DA_ROCHA), z: alta, solta: true, forca: 0.3, suave: 4 })
  tela.partes.push(c.peca(forma, { classe: 'pedra', rgb: c.m.pedra.rgb }, { bisel: miuda ? 1.1 : 1.6, contorno: 0.18, semente: 1 + numero * 7, textura: texturaDoBloco(pronto, escada, escurece), projeta: { dist: miuda ? 3 : 6, forca: 0.42, suave: miuda ? 2 : 4 } }))
  b.trincas?.forEach(([de, ate], i) => porTrincaDaRocha(c.peca, tela, girar(quartos * QUARTO, de), girar(quartos * QUARTO, ate), forma, escada, 1.1, numero * 3 + i))
}

/** As rochas, da de baixo à de cima, na ordem em que montam. As de trás têm as costas a prumo, na linha da parede. */
const FRENTE_DIREITA: BlocoEscrito = { x: 72, y: 0, alto: 40, lascas: 2, lados: [[-6, 26, 2], [40, 37, 1.3], [78, 36, 1.25], [116, 39, 1.5], [164, 29, 4], [204, 36, 5], [262, 46, 3], [322, 46, 2.4]], tampos: [[216, 0, 0.13], [56, 6, 0.3]], trincas: [] }
const FRENTE_ESQUERDA: BlocoEscrito = { x: -70, y: 9, alto: 40, lascas: 2, lados: [[174, 28, 2.2], [126, 41, 1.5], [84, 39, 1.35], [38, 35, 1.6], [352, 25, 5], [300, 46, 3], [238, 46, 2.6]], tampos: [[208, 0, 0.15], [92, 8, 0.26]], trincas: [] }
const ATRAS_DIREITA: BlocoEscrito = { x: 52, y: -40, alto: 50, lascas: 2, lados: [[-6, 43.4, 2.2], [36, 50, 1.5], [84, 38, 1.5], [128, 50, 2], [182, 50, 3], [226, 58, 3], [272.6, 32.2, 6], [318, 53, 2.6]], tampos: [[216, 0, 0.15], [40, 8, 0.3]], trincas: [] }
const ATRAS_ESQUERDA: BlocoEscrito = { x: -46, y: -38, alto: 54, lascas: 3, lados: [[176, 50.5, 2.4], [140, 54, 1.7], [96, 38, 1.7], [48, 52, 1.7], [4, 50, 2.6], [316, 57, 2.2], [267.6, 34, 6], [226, 57, 3]], tampos: [[210, 0, 0.15], [62, 8, 0.28]], trincas: [] }
/** O teto, por cima de todas: a beira de baixo dele é a boca, e cai a prumo. */
const TETO: BlocoEscrito = { x: 2, y: -18, alto: 62, lascas: 3, lados: [[44, 54, 2.2], [78, 39, 9], [100, 40, 9], [148, 54, 2.2], [196, 58, 2.6], [242, 48, 2.8], [288, 42, 2.6], [332, 56, 2.2], [8, 58, 2]], tampos: [[214, 2, 0.18], [44, 6, 0.3], [118, 14, 0.26]], trincas: [[[-18, 20], [2, -20]]] }
const ROCHAS: readonly (readonly [bloco: BlocoEscrito, alto: number])[] = [[FRENTE_DIREITA, 0.55], [FRENTE_ESQUERDA, 0.6], [ATRAS_DIREITA, 0.8], [ATRAS_ESQUERDA, 0.9], [TETO, 1]]

/** A massa por baixo delas: na fresta entre duas rochas aparece a fenda, e não o chão. */
const MASSA: readonly Ponto[] = [[-70, -66], [70, -66], [82, 0], [70, 26], [40, 14], [-40, 14], [-60, 34], [-84, 30], [-86, -20]]

function porRochas(b: Boca): void {
  const { c, cena, e, escada } = b
  cena.partes.push(c.peca(poligono(MASSA.map(([x, y]): Ponto => [x * e.x, y * e.y])), { classe: 'liso', rgb: escada[0] }, { bisel: 0, contorno: 0, tom: 0.66, semente: 90 }))
  naTela(b, (tela) => {
    ROCHAS.forEach(([bloco, alto], i) => porRocha(b, tela, naPegada(bloco, e), 31 + i, ALTURA_DA_BOCA_DE_CAVERNA * c.g * e.k * alto))
  })
}

/** As pedras soltas no pé dos ombros: x, y e raio, em px da pegada escrita. */
type Solta = readonly [x: number, y: number, raio: number]
const SOLTAS: readonly Solta[] = [
  [-57, 52, 8.6],
  [-45, 58, 5],
  [74, 46, 13],
  [56, 52, 6.4],
  [60, 63, 4.4],
  [90, 56, 5.6],
]

function porSoltas(b: Boca, soltas: readonly Solta[], numero: number, escurece = 0.06): void {
  const { e } = b
  naTela(b, (tela) => {
    soltas.forEach(([x, y, raio], i) => porRocha(b, tela, pedraSolta(x * e.x, y * e.y, raio * e.k, numero + i), numero + i, raio * e.k * 0.7, escurece))
  })
}

// ---------- a moita ----------

/** A folha da moita: fina no pé, larga perto da ponta. As rodas são as da moita em leque, com menos folha. */
const DEDO = perfil((t) => (t < 0.62 ? 0.3 + 0.7 * quarto(t / 0.62) : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))))
const RODAS: readonly Roda[] = [
  { folhas: 9, comprimento: [0.46, 0.72], largura: 0.5, pe: 0.28, torta: 1.1, vira: 0.7, curva: 0.22, tom: 0.9 },
  { folhas: 7, comprimento: [0.42, 0.6], largura: 0.5, pe: 0.14, torta: 1.1, vira: 0.8, curva: 0.22, tom: 2.5 },
  { folhas: 4, comprimento: [0.34, 0.48], largura: 0.54, pe: 0.02, torta: 0.9, vira: 0.5, curva: 0.2, tom: 4.4, leque: 3.7 },
]
/** Os três leques da moita: lugar em volta do meio e raio, em frações do raio dela. */
const LEQUES = [[0.5, 0.34, 0.62], [-0.52, 0.22, 0.66], [0.02, -0.26, 0.7]] as const

/** A moita encostada na rocha, com `leques` leques. Lugar e raio em px da pegada escrita. */
function porMoita(b: Boca, x: number, y: number, raio: number, leques: number = LEQUES.length): void {
  const { c, e } = b
  const comoCarimbo = { giro: 0, semente: 3, peca: c.peca, g: c.g }
  const [mx, my] = lugarNaTela(b, x, y)
  naTela(b, (tela) => {
    LEQUES.slice(0, leques).forEach(([dx, dy, r], i) => {
      const centro = { x: mx + dx * raio * e.k, y: my + dy * raio * e.k, raio: raio * r * 1.3 * e.k }
      const fundo = elipse(centro.x, centro.y, centro.raio * 0.5, centro.raio * 0.5)
      tela.sombras.push({ forma: elipse(centro.x, centro.y, centro.raio * 0.8, centro.raio * 0.8), z: 5 * e.k, suave: 2, forca: 0.26 })
      tela.partes.push(c.peca(fundo, { classe: 'folha', rgb: VERDES[0] }, { bisel: 0, contorno: 0, suave: 2, semente: 330 + i }))
      RODAS.forEach((roda, k) => {
        const andar = { x: centro.x + LUZ_X * k * 0.06 * centro.raio, y: centro.y + LUZ_Y * k * 0.06 * centro.raio, raio: centro.raio }
        for (const { folha, tom, virada, semente } of folhasDaRoda(3 + i, 7900 + i * 100 + k * 20, andar, roda, DEDO, i * 1.7 + k)) {
          const degrau = tom + virada * 0.8
          porPerfil(comoCarimbo, tela, folha, tomDaEscada(VERDES, degrau), { dobra: 0.07, arco: 0.14, pe: 0.36, atePe: 0.6, nervura: tomDaEscada(VERDES, degrau + 1), grossa: 0.4 }, { bisel: 1.1, contorno: 0.1, semente, projeta: { dist: 2.2, forca: 0.32, suave: 1.6 } })
        }
      })
    })
  })
}

// ---------- a sombra que sai de baixo do teto ----------

/** Onde a beira do teto passa e o meio da boca, em px da pegada escrita. */
const BOCA = { x: 3, y: 20 } as const

/** A sombra de cada boca: os raios da parte cheia, em px da pegada escrita, e quanto ela ainda anda até sumir. */
interface SombraDaBoca {
  readonly raioX: number
  readonly raioY: number
  readonly some: number
}
const DA_GRUTA: SombraDaBoca = { raioX: 45, raioY: 25, some: 32 }
const DA_TOCA: SombraDaBoca = { raioX: 31, raioY: 21, some: 16 }
const DEBAIXO_DAS_TABUAS: SombraDaBoca = { raioX: 52, raioY: 42, some: 14 }

/** Até onde a sombra anda para os lados, a partir do meio da boca (px da pegada escrita): dali em diante o ombro cobre. */
const LADO_DA_SOMBRA = 64

/** A sombra que sai de baixo do teto: meia elipse quase preta, de beirada torta, e o chão que clareia dali para a frente. */
function porSombraDaBoca({ c, cena, e }: Boca, { raioX, raioY, some }: SombraDaBoca): void {
  const [bx, by, rx, ry, ate] = [BOCA.x * e.x, BOCA.y * e.y, raioX * e.x, raioY * e.y, some * e.k]
  const lado = Math.min(LADO_DA_SOMBRA * e.x, rx * (1 + ate / ry))
  /** Quantos px o ponto está para fora da parte cheia. */
  const longe = (x: number, y: number): number => (Math.hypot((x - bx) / rx, (y - by) / ry) - 1) * ry + ruido(x * 0.06, y * 0.06) * 8 + ruido(x * 0.17, y * 0.17) * 3
  const rala: Textura = (_u, _v, x, y, _p, s) => {
    // Some antes de a pegada acabar: sem isso ficava um corte reto no chão.
    const naBeira = passoSuave(c.hh, c.hh - 10 * e.k, y) * passoSuave(lado, lado - 14 * e.k, Math.abs(x - bx))
    s[5] = naBeira * Math.max(0, Math.min(1, 1 - longe(x, y) / ate)) ** 1.3
  }
  const chao = caixa(bx - lado, by - 10 * e.y, bx + lado, Math.min(c.hh, by + ry + ate))
  for (let i = 0; i < DEMAOS; i += 1) cena.partes.push(c.peca(chao, ESCURO, { bisel: 0, contorno: 0, alfa: RALO, semente: 310, textura: rala }))
  const cheia: Textura = (_u, _v, x, y, _p, s) => {
    s[5] = passoSuave(1, -9 * e.k, longe(x, y))
  }
  cena.partes.push(c.peca(elipse(bx, by, rx, ry), ESCURO, { bisel: 0, contorno: 0, semente: 311, textura: cheia }))
}

/** A trilha de terra batida que vem da beira de baixo e entra: a beira roída, e some antes de acabar a pegada. */
function porTrilha(b: Boca): void {
  const { c, e } = b
  const meio = (y: number): number => (3.4 * Math.sin(y * 0.07) + 2) * e.x
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const deLado = Math.abs(x - meio(y)) / ((19 + y * 0.09) * e.k) + ruido(x * 0.13, y * 0.13) * 0.42 + ruido(x * 0.4, y * 0.4) * 0.16
    const naPonta = passoSuave(c.hh - 1, c.hh - 15 * e.k, y + ruido(x * 0.12, 7) * 12)
    s[3] += ruido(x * 0.1, y * 0.05) * 0.16 + ruido(x * 0.42, y * 0.42) * 0.13
    s[5] = passoSuave(1.2, 0.72, deLado) * naPonta
  }
  porRente(b, caixa(-32 * e.k, BOCA.y * e.y, 36 * e.k, c.hh), TERRA_BATIDA, { bisel: 0, contorno: 0, semente: 300, textura })
}

// ---------- a mina ----------

/** Quantos passos de dormente do trilho entram na boca, e o passo (frações da casa: os do `trilhoDeMina.ts`). */
const DORMENTES_QUE_ENTRAM = 4
const PASSO_DO_DORMENTE = 0.33

function mover(forma: Forma, dy: number): Forma {
  const [x0, y0, x1, y1] = forma.b
  return { b: [x0, y0 + dy, x1, y1 + dy], d: (x, y) => forma.d(x, y - dy) }
}

/** O trilho de mina, da boca até a beira de baixo da pegada: ele acaba ali a meio passo, e o próximo pedaço emenda. */
function porTrilho({ c, cena, e }: Boca): void {
  const w = Math.min(c.g, c.w)
  const h = Math.max(w * 1.01, Math.min(c.h, DORMENTES_QUE_ENTRAM * PASSO_DO_DORMENTE * w * Math.max(1, e.y)))
  const pedaco: Cena = { sombras: [], partes: [] }
  montarTrilhoDeMina({ ...c, w, h, hw: w / 2, hh: h / 2, m: { madeira: c.m.madeira, trilhos: FERRO } }, pedaco)
  const dy = c.hh - h / 2
  cena.sombras.push(...pedaco.sombras.map((s) => ({ ...s, forma: mover(s.forma, dy) })))
  cena.partes.push(...pedaco.partes.map((p) => ({ ...p, dy: p.dy + dy })))
}

/** Os anéis do topo cortado de uma estaca. */
function texturaDoTopo(cx: number, cy: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const raio = Math.hypot(x - cx, y - cy) + ruido(x * 0.2, y * 0.2) * 1.4
    s[3] += Math.sin(raio * 3.6) * 0.045 + ruido(x * 0.6, y * 0.6) * 0.06 + 0.06
  }
}

/** A altura da viga, em casas: é o que solta a sombra dela. */
const ALTURA_DA_VIGA = 1.1
/** A viga vista do alto: uma tábua fina, um nada torta, deitada na borda do teto de um ombro ao outro (px da pegada escrita). */
const VIGA: readonly Ponto[] = [[-60, 15], [-20, 12.5], [22, 14], [62, 12], [63, 21.5], [24, 24], [-18, 22], [-59.5, 24.5]]
/** As estacas em que ela pousa: de cima só se vê o topo de cada uma. */
const ESTACAS: readonly Ponto[] = [[-37, 29], [43, 27.5]]
const RAIO_DA_ESTACA = 6.6

function porViga({ c, cena, e }: Boca): void {
  const mad = c.m.madeira
  const raio = RAIO_DA_ESTACA * e.k
  ESTACAS.forEach(([x, y], i) => {
    const topo = elipse(x * e.x, y * e.y, raio, raio * 0.96)
    cena.sombras.push(contato(topo, 0.36), { forma: topo, z: ALTURA_DA_VIGA * c.g * e.k * 0.5, forca: 0.24, suave: 2 })
    cena.partes.push(c.peca(topo, mad, { textura: texturaDoTopo(x * e.x, y * e.y), bisel: 1.2, tom: 1.08, contorno: 0.3, semente: 430 + i, projeta: { dist: 4, forca: 0.44, suave: 2 } }))
  })
  const viga = poligono(VIGA.map(([x, y]): Ponto => [x * e.x, y * e.y]))
  cena.sombras.push({ forma: viga, z: ALTURA_DA_VIGA * c.g * e.k, solta: true, forca: 0.24, suave: 3 })
  cena.partes.push(c.peca(viga, mad, { eixo: -1 * GRAU, tabua: 0, bisel: 1.8 * e.k, tom: 0.9, contorno: 0.28, semente: 410, projeta: { dist: 5 * e.k, forca: 0.46, suave: 3 } }))
  // As rachas do secar, ao comprido, e um cravo em cima de cada estaca.
  for (const [x0, y0, x1, y1] of [[-54, 18.5, -14, 16.5], [10, 19.5, 46, 18]] as const) {
    cena.partes.push(c.peca(barra(x0 * e.x, y0 * e.y, x1 * e.x, y1 * e.y, 1.1), { classe: 'liso', rgb: [0x3d, 0x2e, 0x21] }, { bisel: 0, contorno: 0, alfa: 0.62, suave: 0.9, semente: 420 + x0 }))
  }
  for (const [x, y] of [[-50, 19.5], [53, 17.5]] as const) {
    cena.partes.push(c.peca(elipse(x * e.x, y * e.y, 1.9 * e.k, 1.9 * e.k), FERRO, { bisel: 1, tom: 0.9, contorno: 0.3, metal: 0.4, semente: 440 + x, projeta: { dist: 1.2, forca: 0.4 } }))
  }
}

/** As tábuas deitadas sobre a sombra: x e y do meio, comprimento e largura (px da pegada escrita), giro (graus) e tom. */
type Tabua = readonly [x: number, y: number, comprimento: number, largura: number, giro: number, tom: number]
const TABUAS: readonly Tabua[] = [
  [-12, 56, 76, 8.4, -3, 0.9],
  [4, 32.5, 98, 8.6, 2, 1],
  [3, 44.5, 104, 9, -5, 1.12],
]

function porTabuas({ c, cena, e }: Boca): void {
  TABUAS.forEach(([x, y, comprimento, largura, giro, tom], i) => {
    const [co, si] = [Math.cos(giro * GRAU), Math.sin(giro * GRAU)]
    const [mx, my] = [x * e.x, y * e.y]
    const meio = (comprimento / 2) * e.x
    const tabua = barra(mx - co * meio, my - si * meio, mx + co * meio, my + si * meio, largura * e.k)
    cena.sombras.push(contato(tabua, 0.3), { forma: tabua, z: 0.14 * c.g * e.k, solta: true, forca: 0.22, suave: 2 })
    cena.partes.push(c.peca(tabua, c.m.madeira, { eixo: giro * GRAU, tabua: 0, bisel: 1.2, tom, contorno: 0.3, semente: 500 + i, projeta: { dist: 3, forca: 0.46, suave: 2 } }))
    // Dois pregos em cada ponta.
    for (const ponta of [-1, 1]) {
      for (const lado of [-1, 1]) {
        const aoLongo = ponta * (meio - 5 * e.k)
        const deLado = lado * largura * 0.22 * e.k
        cena.partes.push(c.peca(elipse(mx + co * aoLongo - si * deLado, my + si * aoLongo + co * deLado, 0.95 * e.k, 0.95 * e.k), FERRO, { bisel: 0.5, tom: 0.8, contorno: 0.2, semente: 520 + i }))
      }
    }
  })
}

// ---------- a meia-lua de pedras ----------

/** O meio e os raios da meia-lua, em px da pegada escrita, e de que ângulo a que ângulo (graus) vai cada braço dela. */
const MEIA_LUA = { x: 3, y: 20, raioX: 51, raioY: 43, pedras: 4, de: 20, ate: 72 } as const

/** As pedras no chão em volta da boca, um braço de cada lado; no meio delas passa a trilha. */
function porMeiaLua(b: Boca): void {
  const { x, y, raioX, raioY, pedras, de, ate } = MEIA_LUA
  const daLua = [-1, 1].flatMap((lado, j) =>
    Array.from({ length: pedras }, (_, i): Solta => {
      const sorte = (salto: number): number => hash(i + j * 10, salto, 9301) - 0.5
      const a = (de + ((ate - de) * i) / (pedras - 1) + sorte(1) * 5) * GRAU
      return [x + lado * Math.cos(a) * raioX, y + Math.sin(a) * raioY, 9.4 + sorte(2) * 2.6]
    }),
  )
  porSoltas(b, daLua, 70, 0.02)
}

// ---------- a toca ----------

/** O buraco da toca, meio debaixo da beira do teto, e a terra cavada em leque na frente dele. */
function porBuracoDaToca(b: Boca): void {
  const { e } = b
  const [bx, by] = [BOCA.x * e.x, BOCA.y * e.y]
  const leque: Textura = (_u, _v, x, y, _p, s) => {
    const dx = (x - bx) / (58 * e.x)
    const dy = (y - by) / (53 * e.y)
    const longe = Math.hypot(dx, dy)
    const rumo = Math.atan2(dy, dx)
    // As unhas deixam riscos que saem do buraco.
    s[3] += Math.sin(rumo * 34 + ruido(longe * 7, rumo * 3) * 5) * 0.07 * passoSuave(1, 0.3, longe) + ruido(x * 0.22, y * 0.22) * 0.3 + 0.05
    s[5] = passoSuave(1, 0.62, longe + ruido(x * 0.08, y * 0.08) * 0.4)
  }
  porRente(b, elipse(bx, by, 58 * e.x, 53 * e.y), TERRA_CAVADA, { bisel: 0, contorno: 0, semente: 600, textura: leque })
  porSombraDaBoca(b, DA_TOCA)
}

/** Onde o osso roído está, em px da pegada escrita. */
const LUGAR_DO_OSSO: Ponto = [35, 60]

/** Torrões na borda do leque e um osso roído. */
function porRestosDaToca(b: Boca): void {
  const { cena, e } = b
  for (let i = 0; i < 9; i += 1) {
    const a = (18 + 150 * hash(i, 1, 9311)) * GRAU
    const r = 34 + 16 * hash(i, 2, 9311)
    const [x, y] = [(BOCA.x + Math.cos(a) * r) * e.x, (BOCA.y + Math.sin(a) * r * 0.92) * e.y]
    const ri = (1.8 + 2.6 * hash(i, 3, 9311)) * e.k
    const torrao = elipse(x, y, ri, ri * 0.8)
    cena.sombras.push(contato(torrao, 0.24))
    porRente(b, torrao, TERRA, { bisel: ri * 0.7, contorno: 0.2, tom: 0.84 + 0.22 * hash(i, 4, 9311), semente: 620 + i, projeta: { dist: 1.4, forca: 0.3 } })
  }
  const [ox, oy] = [LUGAR_DO_OSSO[0] * e.x, LUGAR_DO_OSSO[1] * e.y]
  const osso: readonly Forma[] = [capsula(ox - 7 * e.k, oy + 3 * e.k, ox + 7 * e.k, oy - 3 * e.k, 1.7 * e.k), ...([[-8.4, 1.6], [-7.4, 5], [8.4, -1.6], [7.4, -5]] as const).map(([x, y]) => elipse(ox + x * e.k, oy + y * e.k, 2.3 * e.k, 2.3 * e.k))]
  osso.forEach((forma, i) => {
    cena.sombras.push(contato(forma, 0.3))
    porRente(b, forma, OSSO, { bisel: 1.2 * e.k, contorno: 0.16, tom: 0.98, semente: 640 + i, projeta: { dist: 1.6, forca: 0.4, suave: 1.2 } })
  })
}

// ---------- as cinco versões ----------

function abrir(c: ContextoDoMovel, cena: Cena, montar: (b: Boca) => void): void {
  cena.corDoPiso = ESCURO.rgb
  const [x, y] = [c.w / LARGA, c.h / FUNDA]
  montar({ c, cena, e: { x, y, k: Math.min(x, y) }, escada: escadaDaRocha(c.m.pedra), quartos: quartosDoGiro(c.giro) })
}

/** A moita no pé do ombro e um tufo na fresta de trás: é a folha pousada na rocha que diz que se vê o alto dela. */
function porVerde(b: Boca): void {
  porMoita(b, -80, 58, 12)
  porMoita(b, 12, -60, 8.5, 2)
}

/** O pé dos ombros: as pedras que rolaram e o verde. */
function porPeDosOmbros(b: Boca): void {
  porSoltas(b, SOLTAS, 40)
  porVerde(b)
}

export const montarBocaDeCaverna: MontarMovel = (c, cena) =>
  abrir(c, cena, (b) => {
    porBuracoDaToca(b)
    porRochas(b)
    porPeDosOmbros(b)
    porRestosDaToca(b)
  })

export const montarBocaDeCavernaLisa: MontarMovel = (c, cena) =>
  abrir(c, cena, (b) => {
    porTrilha(b)
    porSombraDaBoca(b, DA_GRUTA)
    porRochas(b)
    porPeDosOmbros(b)
  })

export const montarBocaDeCavernaComPedras: MontarMovel = (c, cena) =>
  abrir(c, cena, (b) => {
    porTrilha(b)
    porSombraDaBoca(b, DA_GRUTA)
    porRochas(b)
    porMeiaLua(b)
    porVerde(b)
  })

export const montarBocaDeMina: MontarMovel = (c, cena) =>
  abrir(c, cena, (b) => {
    porTrilha(b)
    porTrilho(b)
    porSombraDaBoca(b, DA_GRUTA)
    porRochas(b)
    porPeDosOmbros(b)
    porViga(b)
  })

export const montarBocaDeMinaTapada: MontarMovel = (c, cena) =>
  abrir(c, cena, (b) => {
    porTrilha(b)
    porTrilho(b)
    porSombraDaBoca(b, DEBAIXO_DAS_TABUAS)
    porRochas(b)
    porPeDosOmbros(b)
    porViga(b)
    porTabuas(b)
  })
