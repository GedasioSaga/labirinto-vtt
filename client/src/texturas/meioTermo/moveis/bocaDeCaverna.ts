/**
 * BOCA DE CAVERNA E DE MINA (22/12/2026, item 16; `docs/design/fontes-2026-12-22/`): a entrada de uma gruta na encosta,
 * vista de cima. Como lê a 25% de zoom: um triângulo quase preto entre duas rochas claras, com o chão escurecendo à frente.
 *
 * DUAS ROCHAS grandes se encostam atrás e se abrem para a frente; entre elas fica o VÃO, e o corte delas passa um pouco
 * por cima dele, como beiral. A frente é embaixo: ali o chão escurece por uma casa e a TRILHA entra e se apaga. Dos lados,
 * pedras soltas e uma moita. A rocha é a mesma do rochedo (`carimbos/pintados/_rochaGrande.ts`), escrita em planos.
 *
 * Cinco versões no mesmo tipo (`versoes/bocaDeCavernaVersoes.ts`):
 * - LISA (a 1ª, `montarBocaDeCaverna`);
 * - ARCO: a mesma, com um arco de pedras talhadas em volta do vão;
 * - MINA: o pórtico, duas estacas um pouco abertas e uma viga torta de ponta a ponta, e o trilho entrando por baixo dela;
 * - TAPADA: a mina abandonada, com tábuas pregadas de través;
 * - TOCA: a de bicho, o buraco baixo no pé da rocha e a terra cavada em leque.
 *
 * O TRILHO é o de mina que já existe (`trilhoDeMina.ts`), no meio da pegada e no passo dele: acaba na beira de baixo, e o
 * pedaço de trilho posto ali emenda. Os lugares foram escritos para a pegada de 3,5 x 2,6 casas e acompanham a que vier.
 *
 * Materiais: `pedra` (as rochas, o arco e as pedras soltas) e `madeira` (o pórtico, as tábuas e os dormentes). O ferro, a
 * terra e a moita são fixos. Sem luz.
 *
 * O que não serviu: as rochas separadas, com a face deitada para o vão (liam como duas pirâmides com um tapete preto no
 * meio), e o arco dobrado para a frente, que fechava a entrada: visto de cima ele abraça o vão por trás.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../ruido'
import { LUZ_X, LUZ_Y, tomDaEscada } from '../../../carimbos/pintados/_folha'
import { folhasDaRoda, perfil, porPerfil, quarto, type Escada, type Roda } from '../../../carimbos/pintados/_moitas'
import { GRANITO, type EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import { contornoReto, fazerBloco, formaDoBloco, pedraSolta, texturaDoBloco, type BlocoEscrito, type LadoEscrito } from '../../../carimbos/pintados/_rochaGrande'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barra, caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { montarTrilhoDeMina } from './trilhoDeMina'

/** A altura das rochas, em casas. */
export const ALTURA_DA_BOCA_DE_CAVERNA = 1.6
/** A pegada para a qual os lugares foram escritos, em px: 3,5 x 2,6 casas. */
const LARGA = 196
const FUNDA = 145.6
const GRAU = Math.PI / 180

/**
 * O quase preto do vão, quente, para não ler como buraco recortado no mapa. É também o piso de luz da cena: mais escuro que
 * isto o motor levanta, e o degradê do chão saía com um degrau claro no meio.
 */
const ESCURO: MaterialDaPeca = { classe: 'liso', rgb: [0x42, 0x3c, 0x36] }
const TERRA: MaterialDaPeca = { classe: 'liso', rgb: [0x8d, 0x74, 0x55] }
const TERRA_BATIDA: MaterialDaPeca = { classe: 'liso', rgb: [0xb0, 0x92, 0x69] }
const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x54, 0x55, 0x58] }
const OSSO: MaterialDaPeca = { classe: 'liso', rgb: [0xd9, 0xd0, 0xb8] }
/** Os verdes da moita, do fundo à ponta: um pouco apagados, para a moita não chamar mais que o vão. */
const VERDES: Escada = ['#34643a', '#427442', '#50844a', '#629150', '#749e5d', '#87ad6b', '#a0c07e'].map(rgb)

/** Quanto cada medida escrita estica na pegada que veio: na largura, na fundura e, para grossura e altura, a menor. */
interface Escala {
  readonly x: number
  readonly y: number
  readonly k: number
}

function escalaDe(c: ContextoDoMovel): Escala {
  const x = c.w / LARGA
  const y = c.h / FUNDA
  return { x, y, k: Math.min(x, y) }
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

// ---------- a rocha ----------

/** O bloco escrito na pegada que veio: o lado acompanha a largura ou a fundura conforme para onde olha. */
function naPegada(b: BlocoEscrito, e: Escala): BlocoEscrito {
  const lados = b.lados.map(([rumo, beira, queda]): LadoEscrito => {
    const co = Math.cos(rumo * GRAU)
    return [rumo, beira * (e.x * co * co + e.y * (1 - co * co)), queda]
  })
  return { ...b, x: b.x * e.x, y: b.y * e.y, alto: b.alto * e.k, lados }
}

/** O pé da rocha grande, em fração da altura, e a largura do alto dela, em fração da do pé: é a silhueta da sombra. */
const PE_DA_ROCHA = 0.4
const ALTO_DA_ROCHA = 0.62

/** Uma rocha na cena, com `alta` px de altura; 0 = assentada em outra, sem sombra própria no chão. */
function porRocha(c: ContextoDoMovel, cena: Cena, b: BlocoEscrito, escada: EscadaDaPedra, numero: number, alta: number, escurece = 0): void {
  const pronto = fazerBloco(b, 0, numero)
  const miuda = b.alto < 20
  const forma = formaDoBloco(pronto, miuda ? 1.6 : 3, miuda ? 0.6 : 1.2)
  // A sombra é borrada: basta o contorno reto, que custa bem menos que a beira roída.
  const reto = contornoReto(pronto)
  if (alta > 0) cena.sombras.push(contato(reto, 0.3), { forma: reto, z: miuda ? alta : alta * PE_DA_ROCHA, forca: 0.3, suave: miuda ? 1.2 : 3 })
  if (alta > 0 && !miuda) cena.sombras.push({ forma: contornoReto(pronto, ALTO_DA_ROCHA), z: alta, solta: true, forca: 0.3, suave: 4 })
  cena.partes.push(c.peca(forma, { classe: 'pedra', rgb: c.m.pedra.rgb }, { bisel: miuda ? 1.1 : 1.6, contorno: 0.18, semente: 1 + numero * 7, textura: texturaDoBloco(pronto, escada, escurece), projeta: { dist: miuda ? 3 : 6, forca: 0.42, suave: miuda ? 2 : 4 } }))
}

/**
 * As duas rochas da boca, da de trás à da frente: a da esquerda monta na da direita e fecha o vão atrás. Os lados de 146 e
 * 152 graus numa e os de 33 e 47 na outra são a beira do vão, quase a prumo: com a face deitada, liam como duas pirâmides vizinhas.
 */
const DA_DIREITA: BlocoEscrito = { x: 52, y: -16, alto: 50, lascas: 2, lados: [[2, 43, 1.5], [42, 50, 1.2], [84, 38, 1.25], [146, 23, 6], [152, 23.4, 6], [180, 50, 3], [282, 45, 2.4], [320, 51, 1.9]], tampos: [[212, 0, 0.14], [34, 8, 0.27]] }
const DA_ESQUERDA: BlocoEscrito = { x: -46, y: -20, alto: 58, lascas: 3, lados: [[-8, 60, 2.6], [33, 37, 6], [47, 37, 6], [97, 48, 1.35], [140, 54, 1.5], [184, 49, 2.2], [226, 58, 2.7], [263, 46, 2.5], [312, 66, 2.1]], tampos: [[208, 0, 0.14], [66, 10, 0.27]] }
/** As lajes baixas no pé de cada uma, por baixo: sem elas as rochas liam como duas pedras postas no gramado. */
const PE_DA_DIREITA: BlocoEscrito = { x: 75, y: 16, alto: 20, lascas: 1, lados: [[6, 22, 1.3], [54, 26, 1.1], [98, 22, 1.2], [152, 26, 1.8], [214, 30, 2], [300, 26, 2]], tampos: [[70, 0, 0.12]] }
const PE_DA_ESQUERDA: BlocoEscrito = { x: -70, y: 16, alto: 20, lascas: 1, lados: [[20, 24, 1.4], [78, 24, 1.1], [122, 26, 1.3], [176, 26, 2], [250, 28, 2], [330, 26, 2]], tampos: [[90, 0, 0.12]] }

/** As pedras soltas dos lados: x, y e raio, em px da pegada escrita. */
const SOLTAS: readonly (readonly [number, number, number])[] = [
  [-51, 40, 10],
  [-60, 55, 11],
  [-44, 62, 6],
  [68, 48, 15],
  [54, 34, 8],
  [52, 60, 7],
  [84, 58, 6],
]

function porSoltas(c: ContextoDoMovel, cena: Cena, e: Escala, escada: EscadaDaPedra, soltas: typeof SOLTAS): void {
  soltas.forEach(([x, y, raio], i) => {
    porRocha(c, cena, pedraSolta(x * e.x, y * e.y, raio * e.k, 40 + i), escada, 40 + i, raio * e.k * 0.7, 0.06)
  })
}

/** A folha da moita: fina no pé, larga perto da ponta. As rodas são as da moita em leque, com menos folha. */
const DEDO = perfil((t) => (t < 0.62 ? 0.3 + 0.7 * quarto(t / 0.62) : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))))
const RODAS: readonly Roda[] = [
  { folhas: 9, comprimento: [0.46, 0.72], largura: 0.5, pe: 0.28, torta: 1.1, vira: 0.7, curva: 0.22, tom: 0.9 },
  { folhas: 7, comprimento: [0.42, 0.6], largura: 0.5, pe: 0.14, torta: 1.1, vira: 0.8, curva: 0.22, tom: 2.5 },
  { folhas: 4, comprimento: [0.34, 0.48], largura: 0.54, pe: 0.02, torta: 0.9, vira: 0.5, curva: 0.2, tom: 4.4, leque: 3.7 },
]
/** Os três leques da moita: lugar em volta do meio e raio, em frações do raio dela. */
const LEQUES = [[0.5, 0.34, 0.62], [-0.52, 0.22, 0.66], [0.02, -0.26, 0.7]] as const

/** A moita encostada na rocha. Lugar e raio em px da pegada escrita. */
function porMoita(c: ContextoDoMovel, cena: Cena, e: Escala, x: number, y: number, raio: number): void {
  const comoCarimbo = { giro: 0, semente: 3, peca: c.peca, g: c.g }
  LEQUES.forEach(([dx, dy, r], i) => {
    const centro = { x: (x + dx * raio) * e.x, y: (y + dy * raio) * e.y, raio: raio * r * 1.3 * e.k }
    const fundo = elipse(centro.x, centro.y, centro.raio * 0.5, centro.raio * 0.5)
    cena.sombras.push({ forma: elipse(centro.x, centro.y, centro.raio * 0.8, centro.raio * 0.8), z: 5 * e.k, suave: 2, forca: 0.26 })
    cena.partes.push(c.peca(fundo, { classe: 'folha', rgb: VERDES[0] }, { bisel: 0, contorno: 0, suave: 2, semente: 330 + i }))
    RODAS.forEach((roda, k) => {
      const andar = { x: centro.x + LUZ_X * k * 0.06 * centro.raio, y: centro.y + LUZ_Y * k * 0.06 * centro.raio, raio: centro.raio }
      for (const { folha, tom, virada, semente } of folhasDaRoda(3 + i, 7900 + i * 100 + k * 20, andar, roda, DEDO, i * 1.7 + k)) {
        const degrau = tom + virada * 0.8
        porPerfil(comoCarimbo, cena, folha, tomDaEscada(VERDES, degrau), { dobra: 0.07, arco: 0.14, pe: 0.36, atePe: 0.6, nervura: tomDaEscada(VERDES, degrau + 1), grossa: 0.4 }, { bisel: 1.1, contorno: 0.1, semente, projeta: { dist: 2.2, forca: 0.32, suave: 1.6 } })
      }
    })
  })
}

// ---------- o vão, o escuro e a trilha ----------

/** O contorno do vão, em px da pegada escrita: maior que a fresta, porque as rochas passam por cima dele. */
const VAO: readonly Ponto[] = [[12, -54], [46, -12], [52, 24], [-46, 30], [-32, -12]]
/** Na mina o escuro vai até o pé das estacas; no arco, a boca é mais larga. */
const VAO_DA_MINA: readonly Ponto[] = [[12, -54], [48, -12], [50, 37], [-48, 37], [-34, -12]]
const VAO_DO_ARCO: readonly Ponto[] = [[-34, -10], [42, -10], [46, 29], [-40, 29]]
/** Até onde o chão escurece à frente do vão, em px, e quanto ele escurece rente à boca. */
const APAGA = 50
const ESCURO_NA_BOCA = 0.95

const naEscala = (pontos: readonly Ponto[], e: Escala): Ponto[] => pontos.map(([x, y]): Ponto => [x * e.x, y * e.y])

/** A trilha de terra batida que vem da beira de baixo e entra: a beira roída, e some antes de acabar a pegada. */
function porTrilha(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  const meio = (y: number): number => (3.4 * Math.sin(y * 0.07) + 2) * e.x
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const deLado = Math.abs(x - meio(y)) / ((17 + y * 0.09) * e.k) + ruido(x * 0.13, y * 0.13) * 0.42 + ruido(x * 0.4, y * 0.4) * 0.16
    const naPonta = passoSuave(c.hh - 1, c.hh - 8 * e.k, y + ruido(x * 0.12, 7) * 9)
    s[3] += ruido(x * 0.1, y * 0.05) * 0.16 + ruido(x * 0.42, y * 0.42) * 0.13
    s[5] = 0.9 * passoSuave(1.05, 0.9, deLado) * naPonta
  }
  cena.partes.push(c.peca(caixa(-30 * e.k, 8 * e.y, 34 * e.k, c.hh), TERRA_BATIDA, { bisel: 0, contorno: 0, semente: 300, textura }))
}

/** O vão quase preto e, à frente dele, o chão que clareia com a distância da boca. */
function porEscuro(c: ContextoDoMovel, cena: Cena, e: Escala, vao: Forma): void {
  const apaga = APAGA * e.k
  const [x0, y0, x1, y1] = vao.b
  const forma = caixa(Math.max(-c.hw, x0 - apaga), y0, Math.min(c.hw, x1 + apaga), Math.min(c.hh, y1 + apaga))
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const d = vao.d(x, y)
    // Some antes de a pegada acabar: sem isso ficava um corte reto no chão.
    s[5] = d <= 0 ? 1 : passoSuave(c.hh, c.hh - 18 * e.k, y) * ESCURO_NA_BOCA * Math.max(0, 1 - (d + ruido(x * 0.05, y * 0.05) * 7) / apaga) ** 1.3
  }
  cena.partes.push(c.peca(forma, ESCURO, { bisel: 0, contorno: 0, semente: 310, textura }))
}

/** O chão da entrada: a trilha, o trilho que corre por ela e o escuro por cima. */
function porEntrada(c: ContextoDoMovel, cena: Cena, e: Escala, comTrilho: boolean, vao: readonly Ponto[]): void {
  porTrilha(c, cena, e)
  if (comTrilho) porTrilho(c, cena, e)
  porEscuro(c, cena, e, poligono(naEscala(vao, e)))
}

/** As rochas, na ordem em que montam. */
function porRochas(c: ContextoDoMovel, cena: Cena, e: Escala, escada: EscadaDaPedra): void {
  const alta = ALTURA_DA_BOCA_DE_CAVERNA * c.g * e.k
  porRocha(c, cena, naPegada(PE_DA_DIREITA, e), escada, 21, 20 * e.k)
  porRocha(c, cena, naPegada(PE_DA_ESQUERDA, e), escada, 22, 20 * e.k)
  porRocha(c, cena, naPegada(DA_DIREITA, e), escada, 23, alta)
  porRocha(c, cena, naPegada(DA_ESQUERDA, e), escada, 24, alta)
}

// ---------- o trilho e o pórtico da mina ----------

/** Quantos passos de dormente do trilho entram na boca, e o passo (frações da casa: os do `trilhoDeMina.ts`). */
const DORMENTES_QUE_ENTRAM = 4
const PASSO_DO_DORMENTE = 0.33

function mover(forma: Forma, dy: number): Forma {
  const [x0, y0, x1, y1] = forma.b
  return { b: [x0, y0 + dy, x1, y1 + dy], d: (x, y) => forma.d(x, y - dy) }
}

/** O trilho de mina, do vão até a beira de baixo da pegada: ele acaba ali a meio passo, e o próximo pedaço emenda. */
function porTrilho(c: ContextoDoMovel, cena: Cena, e: Escala): void {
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

/** O pórtico: as duas estacas abertas e a viga torta, de ponta a ponta da pegada, na frente do vão. */
function porPortico(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  const mad = c.m.madeira
  const raio = 8.6 * e.k
  for (const lado of [-1, 1]) {
    const pe: Ponto = [lado * 55 * e.x, 42 * e.y]
    const topo: Ponto = [lado * 46 * e.x, 12 * e.y]
    const estaca = capsula(topo[0], topo[1], pe[0], pe[1], raio)
    cena.sombras.push(contato(elipse(pe[0], pe[1], raio * 1.1, raio * 1.1), 0.36), { forma: estaca, z: 0.5 * c.g * e.k, forca: 0.28, suave: 2 })
    cena.partes.push(c.peca(estaca, mad, { eixo: Math.atan2(pe[1] - topo[1], pe[0] - topo[0]), tabua: 0, bisel: raio * 0.8, tom: 0.8, contorno: 0.28, semente: 400 + lado, projeta: { dist: 4, forca: 0.4, suave: 3 } }))
  }
  // A viga: uma tora lavrada, torta e desigual, com o topo de cada estaca aparecendo na beira dela.
  const viga = poligono(naEscala([[-97.4, -2], [-52, -6], [4, -2], [58, -4], [97.4, 2], [97, 23], [52, 18], [-6, 20], [-58, 16], [-97, 20]], e))
  // A sombra acaba antes da ponta direita: inteira, ela passava da sombra da rocha e deixava um retângulo escuro solto no chão.
  const vigaNaSombra = poligono(naEscala([[-97.4, -2], [-52, -6], [4, -2], [58, -4], [78, 0], [78, 20], [52, 18], [-6, 20], [-58, 16], [-97, 20]], e))
  cena.sombras.push({ forma: vigaNaSombra, z: ALTURA_DA_VIGA * c.g * e.k, solta: true, forca: 0.32, suave: 3 })
  cena.partes.push(c.peca(viga, mad, { eixo: 2 * GRAU, tabua: 0, bisel: 3.4 * e.k, tom: 0.98, contorno: 0.26, semente: 410, projeta: { dist: 8 * e.k, forca: 0.46, suave: 4 } }))
  // As rachas do secar, ao comprido.
  for (const [x0, y0, x1, y1] of [[-90, 6, -34, 3], [14, 10, 62, 7], [40, 15, 92, 16]] as const) {
    cena.partes.push(c.peca(barra(x0 * e.x, y0 * e.y, x1 * e.x, y1 * e.y, 1.1), { classe: 'liso', rgb: [0x3d, 0x2e, 0x21] }, { bisel: 0, contorno: 0, alfa: 0.62, suave: 0.9, semente: 420 + x0 }))
  }
  for (const lado of [-1, 1]) {
    const [x, y] = [lado * 46 * e.x, 7 * e.y]
    cena.partes.push(c.peca(elipse(x, y, raio * 0.82, raio * 0.78), mad, { textura: texturaDoTopo(x, y), bisel: 1, tom: 1.12, contorno: 0.3, semente: 430 + lado }))
    // Os parafusos que prendem a viga na estaca.
    for (const k of [-1, 1]) {
      cena.partes.push(c.peca(elipse(x + lado * 13 * e.k, y + k * 5.6 * e.k, 1.9 * e.k, 1.9 * e.k), FERRO, { bisel: 1, tom: 0.9, contorno: 0.3, metal: 0.4, semente: 440 + k + lado * 3, projeta: { dist: 1.2, forca: 0.4 } }))
    }
  }
}

/** As tábuas pregadas de través: x e y do meio, comprimento e largura (px da pegada escrita), giro (graus) e tom. */
const TABUAS: readonly (readonly [number, number, number, number, number, number])[] = [
  [-2, 41, 110, 10, 3, 0.86],
  [1, 37, 118, 11, -22, 1.04],
  [-1, 38, 112, 11, 19, 0.96],
]

function porTabuas(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  TABUAS.forEach(([x, y, comprimento, largura, giro, tom], i) => {
    const [co, si] = [Math.cos(giro * GRAU), Math.sin(giro * GRAU)]
    const [mx, my] = [x * e.x, y * e.y]
    const meio = (comprimento / 2) * e.x
    const tabua = barra(mx - co * meio, my - si * meio, mx + co * meio, my + si * meio, largura * e.k)
    cena.sombras.push({ forma: tabua, z: 0.4 * c.g * e.k, solta: true, forca: 0.22, suave: 2 })
    cena.partes.push(c.peca(tabua, c.m.madeira, { eixo: giro * GRAU, tabua: 0, bisel: 1.2, tom, contorno: 0.3, semente: 500 + i, projeta: { dist: 3.4, forca: 0.46, suave: 2 } }))
    // Dois pregos em cada ponta.
    for (const ponta of [-1, 1]) {
      for (const lado of [-1, 1]) {
        const aoLongo = ponta * (meio - 6 * e.k)
        const deLado = lado * largura * 0.22 * e.k
        cena.partes.push(c.peca(elipse(mx + co * aoLongo - si * deLado, my + si * aoLongo + co * deLado, 0.95 * e.k, 0.95 * e.k), FERRO, { bisel: 0.5, tom: 0.8, contorno: 0.2, semente: 520 + i }))
      }
    }
  })
}

// ---------- o arco de pedras ----------

/** Quantas pedras o arco tem, o meio e o raio dele (na linha do meio das pedras) e a largura delas, em px da pegada escrita. */
const ARCO = { pedras: 11, x: 3, y: 22, raioX: 49, raioY: 60, grossa: 18, de: 170, ate: 370 } as const

/** O arco de pedras talhadas em volta do vão: cada uma em cunha, a do alto maior, e por dentro dele o escuro. */
function porArco(c: ContextoDoMovel, cena: Cena, e: Escala, escada: EscadaDaPedra): void {
  const { pedras, x, y, raioX, raioY, grossa, de, ate } = ARCO
  const miolo = elipse(x * e.x, y * e.y, raioX * e.x, raioY * e.y)
  const baixo = (y + 6) * e.y
  cena.partes.push(c.peca({ b: [miolo.b[0], miolo.b[1], miolo.b[2], baixo], d: (px, py) => Math.max(miolo.d(px, py), py - baixo) }, ESCURO, { bisel: 0, contorno: 0, suave: 2, semente: 320 }))
  for (let ordem = 0; ordem < pedras; ordem += 1) {
    // Das pontas para o alto: a chave do arco fica por cima das vizinhas.
    const i = ordem % 2 === 0 ? ordem / 2 : pedras - 1 - (ordem - 1) / 2
    const chave = i === (pedras - 1) / 2
    const passo = (ate - de) / pedras
    const a0 = (de + i * passo + 0.6) * GRAU
    const a1 = (de + (i + 1) * passo - 0.6) * GRAU
    const sai = chave ? 5 : (hash(i, 3, 9301) - 0.5) * 5
    const dentro = 1 - (grossa / 2 + (hash(i, 4, 9301) - 0.5) * 3) / raioX
    const fora = 1 + (grossa / 2 + sai) / raioX
    const em = (a: number, r: number): Ponto => [(x + Math.cos(a) * raioX * r) * e.x, (y + Math.sin(a) * raioY * r) * e.y]
    const cantos = [em(a0, dentro), em(a0, fora), em((a0 + a1) / 2, fora * 1.02), em(a1, fora), em(a1, dentro)]
    const cx = cantos.reduce((s, q) => s + q[0], 0) / cantos.length
    const cy = cantos.reduce((s, q) => s + q[1], 0) / cantos.length
    const lados = cantos.map(([ax, ay], k): LadoEscrito => {
      const [bx, by] = cantos[(k + 1) % cantos.length]
      const l = Math.hypot(bx - ax, by - ay) || 1
      const [nx, ny] = [(by - ay) / l, -(bx - ax) / l]
      const beira = (ax - cx) * nx + (ay - cy) * ny
      return beira < 0 ? [Math.atan2(-ny, -nx) / GRAU, -beira, 2] : [Math.atan2(ny, nx) / GRAU, beira, 2]
    })
    const bloco: BlocoEscrito = { x: cx, y: cy, alto: (chave ? 12 : 9) * e.k, lados, tampos: [[215 + 40 * (hash(i, 5, 9301) - 0.5), 0, 0.12]], lascas: 1 }
    porRocha(c, cena, bloco, escada, 70 + i, 0, chave ? -0.02 : 0.04 + 0.08 * hash(i, 6, 9301))
  }
}

// ---------- a toca ----------

/** A rocha da toca, baixa e larga, com a testa por cima do buraco. */
const DA_TOCA: readonly BlocoEscrito[] = [
  { x: 48, y: -18, alto: 34, lascas: 2, lados: [[2, 46, 1.3], [46, 44, 1.1], [92, 34, 1.2], [160, 44, 2.2], [214, 50, 2.6], [272, 44, 2.4], [318, 48, 1.8]], tampos: [[216, 0, 0.14], [30, 6, 0.28]] },
  { x: -34, y: -28, alto: 46, lascas: 3, lados: [[4, 62, 1.6], [44, 50, 1.6], [84, 36, 2.6], [128, 48, 1.7], [180, 60, 2], [226, 52, 2.8], [270, 43, 2.6], [316, 56, 2]], tampos: [[212, 0, 0.16], [60, 8, 0.27]] },
]

/** O buraco baixo da toca e a terra cavada em leque na frente dele. */
function porBuracoDaToca(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  const [bx, by] = [-22 * e.x, 12 * e.y]
  const leque: Textura = (_u, _v, x, y, _p, s) => {
    const dx = (x - bx) / (58 * e.x)
    const dy = (y - by) / (54 * e.y)
    const longe = Math.hypot(dx, dy)
    const rumo = Math.atan2(dy, dx)
    // As unhas deixam riscos que saem do buraco.
    s[3] += Math.sin(rumo * 34 + ruido(longe * 7, rumo * 3) * 5) * 0.07 * passoSuave(1, 0.3, longe) + ruido(x * 0.22, y * 0.22) * 0.3 + 0.05
    s[5] = passoSuave(1, 0.62, longe + ruido(x * 0.08, y * 0.08) * 0.4)
  }
  cena.partes.push(c.peca(elipse(bx, by + 10 * e.y, 60 * e.x, 50 * e.y), { ...TERRA, rgb: [0x9a, 0x7f, 0x5c] }, { bisel: 0, contorno: 0, semente: 600, textura: leque }))
  const buraco = elipse(bx, by, 30 * e.k, 24 * e.k)
  const fundo: Textura = (_u, _v, x, y, _p, s) => {
    const d = buraco.d(x, y) + ruido(x * 0.13, y * 0.13) * 5
    s[5] = passoSuave(1, -9 * e.k, d)
  }
  cena.partes.push(c.peca(buraco, ESCURO, { bisel: 0, contorno: 0, semente: 610, textura: fundo }))
}

/** Torrões na borda do leque e um osso roído. */
function porRestosDaToca(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  for (let i = 0; i < 9; i += 1) {
    const a = (20 + 150 * hash(i, 1, 9311)) * GRAU
    const r = 34 + 22 * hash(i, 2, 9311)
    const [x, y] = [(-22 + Math.cos(a) * r) * e.x, (12 + Math.sin(a) * r * 0.86) * e.y]
    const ri = (1.8 + 2.6 * hash(i, 3, 9311)) * e.k
    const torrao = elipse(x, y, ri, ri * 0.8)
    cena.sombras.push(contato(torrao, 0.24))
    cena.partes.push(c.peca(torrao, TERRA, { bisel: ri * 0.7, contorno: 0.2, tom: 0.84 + 0.22 * hash(i, 4, 9311), semente: 620 + i, projeta: { dist: 1.4, forca: 0.3 } }))
  }
  const [ox, oy] = [30 * e.x, 50 * e.y]
  const osso: readonly Forma[] = [capsula(ox - 7 * e.k, oy + 3 * e.k, ox + 7 * e.k, oy - 3 * e.k, 1.7 * e.k), ...([[-8.4, 1.6], [-7.4, 5], [8.4, -1.6], [7.4, -5]] as const).map(([x, y]) => elipse(ox + x * e.k, oy + y * e.k, 2.3 * e.k, 2.3 * e.k))]
  osso.forEach((forma, i) => {
    cena.sombras.push(contato(forma, 0.3))
    cena.partes.push(c.peca(forma, OSSO, { bisel: 1.2 * e.k, contorno: 0.16, tom: 0.98, semente: 640 + i }))
  })
}

// ---------- as cinco versões ----------

type Jeito = 'lisa' | 'arco' | 'mina' | 'tapada'

const VAO_DE: Readonly<Record<Jeito, readonly Ponto[]>> = { lisa: VAO, arco: VAO_DO_ARCO, mina: VAO_DA_MINA, tapada: VAO_DA_MINA }

function abrir(c: ContextoDoMovel, cena: Cena, jeito: Jeito): void {
  cena.corDoPiso = ESCURO.rgb
  const e = escalaDe(c)
  const escada = escadaDaRocha(c.m.pedra)
  const deMina = jeito === 'mina' || jeito === 'tapada'
  porEntrada(c, cena, e, deMina, VAO_DE[jeito])
  porRochas(c, cena, e, escada)
  if (jeito === 'arco') porArco(c, cena, e, escada)
  porSoltas(c, cena, e, escada, SOLTAS)
  porMoita(c, cena, e, -80, 44, 13)
  if (deMina) porPortico(c, cena, e)
  if (jeito === 'tapada') porTabuas(c, cena, e)
}

export const montarBocaDeCaverna: MontarMovel = (c, cena) => abrir(c, cena, 'lisa')
export const montarBocaDeCavernaComArco: MontarMovel = (c, cena) => abrir(c, cena, 'arco')
export const montarBocaDeMina: MontarMovel = (c, cena) => abrir(c, cena, 'mina')
export const montarBocaDeMinaTapada: MontarMovel = (c, cena) => abrir(c, cena, 'tapada')

export const montarTocaDeBicho: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO.rgb
  const e = escalaDe(c)
  const escada = escadaDaRocha(c.m.pedra)
  porBuracoDaToca(c, cena, e)
  DA_TOCA.forEach((b, i) => porRocha(c, cena, naPegada(b, e), escada, 30 + i, 0.6 * c.g * e.k))
  porSoltas(c, cena, e, escada, [[-82, 24, 11], [-70, 38, 6], [62, 38, 12], [80, 32, 7]])
  porMoita(c, cena, e, 78, 50, 12)
  porRestosDaToca(c, cena, e)
}
