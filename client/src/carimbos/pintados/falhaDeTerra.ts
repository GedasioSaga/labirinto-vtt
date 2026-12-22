/**
 * FALHA DE TERRA NA GRAMA (22/12/2026): o lugar em que a grama morreu de tanto ser pisada e a terra ficou à mostra. Vai
 * em frente de porta, portão e fonte, nas beiras do caminho e debaixo da árvore; a comprida, uma atrás da outra, vira
 * trilha.
 *
 * Como lê a 25% de zoom: um pedaço marrom-rosado de beira toda picotada, com uma ou duas ilhas verdes dentro.
 *
 * A grama da beira é a DO MAPA: a terra é recortada no formato de lâminas que caem para dentro dela, e pelo recorte
 * aparece o chão que o mestre pôs embaixo, seja verde, amarelo ou escuro. Por cima, parte das lâminas ganha só luz e
 * sombra, sem cor própria. Tentado e largado: beira lisa com um anel de capim em volta (lia como tapete redondo),
 * lâminas pintadas de verde (acendiam na grama amarela e na escura), lasquinhas de terra lisas em volta (liam como
 * batatas) e ilha aberta por igual (lia como estrela).
 *
 * Os oito desenhos: duas redondas (0 e 6), duas compridas (1 e 5), duas em cacos (2 e 4) e dois respingos (3 e 7).
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { capsula, type Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import type { TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { formaDaLamina, type Lamina } from './_capimETufos'
import { caixaDe, emGrade, graoEm, juntos, lugaresDaBeira, noGiro, salto, vai, type Disco, type Redondo } from './_chaoSujo'
import { porCaco } from './_entulho'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 2
const MEIO = (CASAS * 56) / 2

interface Falha {
  readonly terra: readonly Disco[]
  /** As ilhas de grama. */
  readonly ilhas: readonly Disco[]
}

const FALHAS: readonly Falha[] = [
  { terra: [[-0.3, 0, 0.42], [0.16, -0.12, 0.44], [0.4, 0.14, 0.32], [-0.02, 0.32, 0.32], [0.84, -0.36, 0.05], [-0.7, 0.5, 0.045]], ilhas: [[-0.1, 0.1, 0.09], [0, 0.16, 0.08], [0.38, -0.02, 0.09]] },
  { terra: [[-0.76, 0.14, 0.14], [-0.54, 0.06, 0.22], [-0.26, -0.04, 0.24], [0.02, 0.02, 0.2], [0.28, 0.1, 0.24], [0.54, 0.04, 0.22], [0.78, -0.1, 0.13], [-0.1, -0.42, 0.05], [0.4, 0.5, 0.05]], ilhas: [[-0.32, -0.02, 0.08], [0.3, 0.1, 0.08], [0.38, 0.14, 0.07]] },
  { terra: [[-0.42, -0.3, 0.26], [-0.3, -0.1, 0.16], [0.26, -0.34, 0.22], [0.46, -0.22, 0.12], [0.12, 0.2, 0.3], [0.36, 0.3, 0.16], [-0.46, 0.36, 0.16], [-0.1, -0.64, 0.07], [0.74, 0.12, 0.07], [-0.78, 0.02, 0.06], [0.06, 0.7, 0.06]], ilhas: [[0.12, 0.18, 0.09]] },
  { terra: [[-0.04, 0, 0.26], [0.16, 0.08, 0.18], [-0.2, 0.14, 0.12], [0.46, -0.14, 0.07], [-0.44, -0.1, 0.06], [0.2, -0.34, 0.05], [0.02, 0.44, 0.055], [0.52, 0.24, 0.04]], ilhas: [[0.04, 0.02, 0.06]] },
  { terra: [[-0.3, 0.1, 0.32], [-0.52, -0.04, 0.16], [0.34, 0.26, 0.24], [0.2, -0.3, 0.2], [0.4, -0.44, 0.12], [-0.16, 0.58, 0.1], [0.72, -0.06, 0.08], [-0.34, -0.54, 0.1], [0.68, 0.52, 0.05]], ilhas: [[-0.36, 0.12, 0.09], [-0.26, 0.06, 0.07]] },
  { terra: [[-0.72, -0.24, 0.13], [-0.5, -0.16, 0.2], [-0.24, -0.02, 0.24], [0.04, 0.12, 0.24], [0.3, 0.16, 0.2], [0.54, 0.08, 0.2], [0.76, -0.06, 0.12], [-0.3, 0.38, 0.05], [0.2, -0.24, 0.05]], ilhas: [[-0.06, 0.1, 0.09], [0.5, 0.06, 0.07]] },
  { terra: [[0, -0.04, 0.5], [-0.3, 0.2, 0.3], [0.32, 0.2, 0.32], [0.1, -0.36, 0.26], [-0.78, -0.3, 0.05], [0.78, -0.24, 0.06]], ilhas: [[0.1, 0.06, 0.12], [-0.24, 0.08, 0.08], [-0.3, 0.14, 0.07]] },
  { terra: [[0, 0.02, 0.22], [-0.2, -0.08, 0.16], [0.18, -0.06, 0.12], [0.4, 0.2, 0.08], [-0.42, 0.24, 0.07], [0.1, -0.36, 0.06], [-0.52, -0.2, 0.045], [0.1, 0.42, 0.05]], ilhas: [[-0.04, 0.02, 0.055]] },
]

interface TonsDaTerra {
  readonly escura: Rgb
  readonly meia: Rgb
  readonly clara: Rgb
  /** Quantas folhas podres por cima. */
  readonly folhas: number
}

/** A sombra e a luz de uma lâmina: a cor dela é a da grama que o mapa tem ali. */
const LAMINA_NA_SOMBRA = rgb('#1b2a12')
const LAMINA_NA_LUZ = rgb('#f8ffd6')
const PEDRA: TonsDaPedra = [rgb('#857c6e'), rgb('#aba392'), rgb('#cbc4b3')]
const PALHA = rgb('#a5925c')
const PODRES: readonly Rgb[] = ['#7a5a3a', '#8f5b43', '#96694a', '#6e5237', '#a07a4a'].map(rgb)

type Sorte = (i: number, k: number) => number

/** Quanto a ilha puxa as lâminas dela para um lado só, contra o quanto elas abrem em volta. */
const PUXA_DA_ILHA = 0.75

/** As lâminas da beira: cada uma nasce na grama e cai para dentro da terra, com as vizinhas meio para o mesmo lado. */
function laminasDaBeira(inteira: Forma, ilhas: readonly Redondo[], semente: number, onde: number, sorte: Sorte): Lamina[] {
  return lugaresDaBeira(inteira, 0, 2.2, 5610 + semente).map((l, i): Lamina => {
    const daIlha = ilhas.findIndex((k) => Math.hypot(k.x - l.x, k.y - l.y) < k.raio + 4)
    const paraDentro = l.fora + Math.PI + vai(l.x, l.y, 17, onde) * 0.55 + (sorte(i, 1) - 0.5) * 0.8
    const lado = sorte(daIlha + 1, 8) * VOLTA
    const puxa = daIlha < 0 ? 0 : PUXA_DA_ILHA
    const rumo = Math.atan2(Math.sin(paraDentro) + Math.sin(lado) * puxa, Math.cos(paraDentro) + Math.cos(lado) * puxa)
    const folego = daIlha < 0 ? 1 : 0.75 + 0.45 * Math.cos(rumo - lado)
    const recuo = 2.8 + sorte(i, 2) * 1.6
    return {
      x: l.x - Math.cos(rumo) * recuo,
      y: l.y - Math.sin(rumo) * recuo,
      rumo,
      comprimento: (5.4 + 6.6 * sorte(i, 3) ** 1.7) * folego,
      largura: 1.7 + 0.8 * sorte(i, 4),
      arco: (sorte(i, 5) - 0.5) * 0.3,
      bojo: 0.3,
    }
  })
}

/** A luz e a sombra de uma lâmina por cima do recorte dela: `tom` de -1 (escura) a 1 (clara). */
function porTomDaLamina(c: ContextoDoCarimbo, cena: Cena, l: Lamina, tom: number, semente: number): void {
  const co = Math.cos(l.rumo)
  const si = Math.sin(l.rumo)
  // O lado da lâmina que olha para a luz: a dobra do meio dela separa os dois.
  const lado = Math.sign(co * LUZ_Y - si * LUZ_X)
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const t = ((x - l.x) * co + (y - l.y) * si) / l.comprimento
    const fora = (y - l.y) * co - (x - l.x) * si - 4 * l.arco * l.comprimento * t * (1 - t)
    const k = tom * 0.36 + (fora * lado > 0 ? 0.13 : -0.17)
    const cor = k > 0 ? LAMINA_NA_LUZ : LAMINA_NA_SOMBRA
    for (let i = 0; i < 3; i += 1) q[i] = cor[i]
    q[5] = Math.abs(k) * passoSuave(0, 0.4, t)
  }
  cena.partes.push(c.peca(formaDaLamina(l), { classe: 'liso', rgb: LAMINA_NA_SOMBRA }, { bisel: 0, contorno: 0, semente, textura, projeta: { dist: 1.1, forca: 0.28, suave: 0.8 } }))
}

/** O que está largado na terra: torrões, pedrinhas, palha seca e, na terra de folha podre, as folhas. */
function porMiudezas(c: ContextoDoCarimbo, cena: Cena, roida: Forma, terra: readonly Redondo[], tons: TonsDaTerra, sorte: Sorte): void {
  const naTerra = (i: number, k: number): readonly [number, number] => {
    const l = terra[Math.floor(sorte(i, k) * terra.length)]
    const a = sorte(i, k + 1) * VOLTA
    const longe = l.raio * Math.sqrt(sorte(i, k + 2)) * 0.9
    return [l.x + Math.cos(a) * longe, l.y + Math.sin(a) * longe]
  }
  const torrao: TonsDaPedra = [tons.escura, tons.meia, misturar(tons.clara, [0xe8, 0xd8, 0xb8], 0.25)]
  for (let i = 0; i < 30; i += 1) {
    const [x, y] = naTerra(i, 11)
    // Menor que isto a pedra perde as faces e, cinza no meio da terra, lia como mosca.
    const pedra = i < 4
    const raio = pedra ? 2.5 + sorte(i, 14) * 1.3 : 0.7 + 1.2 * sorte(i, 14) ** 2
    if (roida.d(x, y) > -raio - 1) continue
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 15) * VOLTA, comprido: pedra ? 0.06 : 0.2, numero: 100 + i }, pedra ? PEDRA : torrao, sorte, pedra ? { z: 1 } : {})
  }
  for (let i = 0; i < 9; i += 1) {
    const [x, y] = naTerra(i, 21)
    if (roida.d(x, y) > -3) continue
    const rumo = sorte(i, 24) * VOLTA
    const [mx, my] = [Math.cos(rumo) * (1.6 + 2.4 * sorte(i, 25)), Math.sin(rumo) * (1.6 + 2.4 * sorte(i, 25))]
    cena.partes.push(c.peca(capsula(x - mx, y - my, x + mx, y + my, 0.34), { classe: 'liso', rgb: PALHA }, { bisel: 0, contorno: 0, alfa: 0.7, semente: 150 + i }))
  }
  for (let i = 0; i < tons.folhas; i += 1) {
    const [x, y] = naTerra(i, 31)
    if (roida.d(x, y) > -1.5) continue
    const rumo = sorte(i, 34) * VOLTA
    const comprimento = 4.5 + 4.5 * sorte(i, 35)
    const f = { x: x - (Math.cos(rumo) * comprimento) / 2, y: y - (Math.sin(rumo) * comprimento) / 2, rumo, comprimento, largura: comprimento * (0.42 + 0.2 * sorte(i, 36)), curva: (sorte(i, 37) - 0.5) * 0.7, bojo: 0.2, cheia: 0 }
    porFolha(c, cena, f, PODRES[Math.floor(sorte(i, 38) * PODRES.length)], { bisel: 0.6, contorno: 0.14, nervura: 0.16, semente: 170 + i, projeta: { dist: 0.9, forca: 0.3, suave: 0.7 } })
  }
}

function falhada(id: string, nome: string, tons: TonsDaTerra): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const f = FALHAS[c.semente % FALHAS.length]
    const sorte = sorteioDaPeca(c.semente, 5600)
    const s = salto(c.semente, 3)
    const terra = noGiro(f.terra, c.giro, MEIO)
    const ilhas = noGiro(f.ilhas, c.giro, MEIO)
    const deTerra = juntos(terra, 7)
    const deIlhas = juntos(ilhas, 3)
    const caixa = caixaDe(terra, 9)
    const inteira = emGrade(caixa, 1, (x, y) => {
      const wx = x + vai(x, y, 15, s) * 3.5
      const wy = y + vai(x, y, 15, s + 20) * 3.5
      return Math.max(deTerra(wx, wy) + vai(x, y, 5, s + 40) * 1.6, -(deIlhas(wx, wy) + vai(x, y, 4, s + 50) * 1.2))
    })
    const laminas = laminasDaBeira(inteira, ilhas, c.semente, s + 60, sorte)
    const roida = emGrade(caixa, 0.7, (x, y) => inteira.d(x, y))
    for (const l of laminas) roida.tirar(formaDaLamina(l))
    const textura: Textura = (_u, _v, x, y, _p, q) => {
      const nuvem = vai(x, y, 13, s + 70) * 0.5 + vai(x, y, 5, s + 72) * 0.32
      // Por dentro da beira, a terra que a grama ainda sombreia e molha.
      const faixa = passoSuave(6.5, 1, -inteira.d(x, y) + nuvem * 3)
      const k = Math.max(-1, Math.min(1, nuvem + 0.12 - faixa * 0.8 - graoEm(x, y, 2.6, 680 + c.semente, 0.2) * 0.5 + graoEm(x + 40, y, 3, 690 + c.semente, 0.16) * 0.6))
      const para = k >= 0 ? tons.clara : tons.escura
      for (let i = 0; i < 3; i += 1) q[i] = tons.meia[i] + (para[i] - tons.meia[i]) * Math.abs(k)
    }
    cena.corDoPiso = [0x5a, 0x44, 0x34]
    // O recesso é a sombra da grama na terra: ela é mais alta que o chão falhado.
    cena.partes.push(c.peca(roida, { classe: 'liso', rgb: tons.meia }, { bisel: 0, contorno: 0.08, alfa: 0.94, recesso: { k: 1.6, forca: 0.24 }, semente: 1, textura }))
    porMiudezas(c, cena, roida, terra, tons, sorte)
    laminas.forEach((l, i) => {
      if (sorte(i, 6) < 0.62) porTomDaLamina(c, cena, l, sorte(i, 7) * 1.5 - 1, 300 + i)
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

const CLARA: TonsDaTerra = { escura: rgb('#86624a'), meia: rgb('#ad8160'), clara: rgb('#c79b70'), folhas: 0 }
const DE_FOLHA_PODRE: TonsDaTerra = { escura: rgb('#45372b'), meia: rgb('#614b3a'), clara: rgb('#7d634b'), folhas: 26 }

export const carimbo = falhada('falha-de-terra', 'Falha de terra na grama', CLARA)
/** A terra escura de folha podre, para o pé da copa. */
export const escura = falhada('falha-de-terra-escura', 'Terra de folha podre', DE_FOLHA_PODRE)

export const paleta: readonly Rgb[] = [CLARA, DE_FOLHA_PODRE].flatMap((t) => [t.escura, t.meia, t.clara]).concat([LAMINA_NA_SOMBRA, LAMINA_NA_LUZ, PALHA], PEDRA, PODRES)
