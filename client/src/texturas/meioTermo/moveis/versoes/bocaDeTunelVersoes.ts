/**
 * As VERSÕES da BOCA DE TÚNEL (22/12/2026, item 16 do goal): de esgoto, com um fio de água saindo; com grade de ferro; e
 * desabada, com o entulho na boca. A de partida, seca e de estrada, é o `montarBocaDeTunel` de `../bocaDeTunel.ts`.
 */
import { misturar, type Rgb } from '../../../ruido'
import { caixa, capsula, elipse, uniao, type Forma } from '../formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { liso, luzNaCoisa, tingir, traco } from '../apoioDosLivrosEPapeis'
import { porPedrisco } from '../apoioDaRuinaDePedra'
import { limitar, limoNaBeira, musgo, porCalcada, type Aro, type Fileira } from '../apoioDosArcosDePedra'
import { aroDaBoca, comecarBoca, lajesNaBoca, LINHA_DA_PAREDE, porArcoDaBoca, porEntulho, porEscuroDoTunel, type Escala, type PedraDoEntulho } from '../bocaDeTunel'
import type { VersoesDesenhadas } from '.'

// ---------- a de esgoto ----------

/** A água, mais clara do que se vê: o escuro que sai da boca passa por cima dela, e o que chega ao olho é o #6a7448. */
const AGUA: Rgb = [0x7e, 0x8b, 0x54]
const AGUA_FUNDA: Rgb = [0x67, 0x73, 0x4a]
const AGUA_CLARA: Rgb = [0xd4, 0xda, 0xbb]
const MOLHADO: Rgb = [0x50, 0x4e, 0x40]

/** Os riscos claros da correnteza: onde cada um corre (fração da meia largura do fio) e o número dele no sorteio. */
const CORRENTEZA: readonly (readonly [number, number])[] = [[-0.42, 3], [0.34, 23]]
/** As ondas da chegada na poça: a que fração do raio dela fica cada uma, e a força. */
const ONDAS: readonly (readonly [number, number])[] = [[0.42, 0.75], [0.74, 0.5]]

/** O fio de água: sai do escuro, corre entre as beiras de pedra e abre numa poça no fim. */
function porFioDeAgua(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  const meia = 9.6 * e.k
  const fim = c.hh - 1.2
  const [pocaY, pocaX, pocaRX, pocaRY] = [c.hh - 12.6 * e.y, 1.5 * e.x, 33 * e.x, 8.8 * e.y]
  const poca = elipse(pocaX, pocaY, pocaRX, pocaRY)
  // O fio acaba no alto da poça: levado até o meio dela, a emenda fazia um bico na beira de baixo.
  const fio = capsula(0, -14 * e.y, 0, pocaY - 8 * e.y, meia)
  // A poça e o fio se emendam em curva: na união seca, a água tinha dois cantos vivos.
  const emenda = 11 * e.k
  const serpeia = (y: number): number => 1.6 * Math.sin(y * 0.12)
  const forma: Forma = {
    b: [poca.b[0] - 3, fio.b[1], poca.b[2] + 3, fim],
    d(x, y) {
      const a = poca.d(x, y)
      const b = fio.d(x - serpeia(y), y)
      const h = Math.max(0, emenda - Math.abs(a - b)) / emenda
      return Math.max(Math.min(a, b) - h * h * emenda * 0.25 + ruido(x * 0.1, y * 0.1 + 5) * 3.4 + ruido(x * 0.3, y * 0.3) * 1.1, y - fim)
    },
  }
  // O chão molhado em volta, que a água já largou.
  const umido: Textura = (_u, _v, x, y, _p, s) => {
    s[5] = 0.46 * limitar(1 - (forma.d(x, y) + 3 * ruido(x * 0.2, y * 0.2)) / (5 * e.k), 0, 1) * limitar((fim - y) / 3, 0, 1)
  }
  cena.partes.push(c.peca(caixa(poca.b[0] - 7 * e.k, fio.b[1], poca.b[2] + 7 * e.k, fim), liso(MOLHADO), { bisel: 0, contorno: 0, semente: 351, textura: umido }))
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const dentro = -forma.d(x, y)
    const cor = misturar(AGUA, AGUA_FUNDA, limitar(limitar((dentro - 1) / (6 * e.k), 0, 1) * 0.7 + 0.8 * ruido(x * 0.07, y * 0.05), 0, 1))
    for (let q = 0; q < 3; q += 1) s[q] = cor[q]
    // A água está mais baixa que a margem: a beira da luz fica na sombra dela, e a de lá pega um fio claro.
    const deLa = forma.d(x - lx * 1.4, y - ly * 1.4) - forma.d(x + lx * 1.4, y + ly * 1.4)
    if (dentro < 2.4 * e.k) s[3] += (deLa > 0 ? 0.18 : -0.24) * (1 - dentro / (2.4 * e.k))
    // No fio, dois riscos que correm com ele; na poça, as ondas redondas da chegada. Em leque, os riscos liam como patas.
    let brilho = 0
    const noFio = limitar((pocaY - 4 * e.y - y) / (4 * e.y), 0, 1)
    if (noFio > 0) {
      for (const [lado, sem] of CORRENTEZA) {
        const longe = Math.abs(x - serpeia(y) - lado * meia - 1.2 * ruido(y * 0.07, sem))
        brilho = Math.max(brilho, traco(longe, 0.8 * e.k, escala) * limitar(ruido(y * 0.09 + sem, sem * 1.7) * 6 + 0.6, 0, 1) * noFio)
      }
    }
    const [ox, oy] = [(x - pocaX) / pocaRX, (y - pocaY + 1.6 * e.y) / pocaRY]
    const q = Math.sqrt(ox * ox + oy * oy)
    if (q > 0.2) {
      const porPx = q / Math.sqrt((ox / pocaRX) ** 2 + (oy / pocaRY) ** 2)
      for (const [r, forca] of ONDAS) brilho = Math.max(brilho, forca * traco(Math.abs(q - r) * porPx, 0.75 * e.k, escala) * limitar(ruido(ox * 1.7 + 9 * r, oy * 1.7 + 4) * 6 + 0.45 + 0.5 * oy, 0, 1) * (1 - noFio))
    }
    tingir(s, AGUA_CLARA, brilho * 0.72)
  }
  cena.partes.push(c.peca(forma, liso(AGUA), { bisel: 0, contorno: 0.12, semente: 352, textura }))
}

/** As duas beiras de pedra do fio de água: uma calçada só, que a água corta ao meio. */
const BEIRAS_DO_FIO: readonly Fileira[] = [
  { y0: 1, y1: 16.5, xs: [-50, -31, -10, 11, 29, 51] },
  { y0: 16.5, y1: 31, xs: [-46, -24, 0, 23, 47] },
]

function montarDeEsgoto(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarBoca(c, cena)
  // O limo sobe pelas pedras de dentro do aro, mais nos pés, por onde a água escorre.
  const aro: Aro = { ...aroDaBoca(e, 4200), riscos: (p, i) => (i <= 2 || i >= 8 ? [limoNaBeira(p.b, 13 * e.k, i * 3, 0.86)] : i === 4 || i === 6 ? [limoNaBeira(p.b, 8 * e.k, i * 3, 0.7)] : []) }
  const limo = ([[-17, 27, 11], [18, 15, 9], [30, 30, 9], [-40, 12, 8]] as const).map(([x, y, raio], i) => musgo(x * e.x, y * e.y, raio * e.k, 71 + i))
  porCalcada(c, cena, lajesNaBoca(e, BEIRAS_DO_FIO), tons, 4250, limo)
  porFioDeAgua(c, cena, e)
  porEscuroDoTunel(c, cena, e, aro, 58)
  porArcoDaBoca(c, cena, e, aro, tons, [limoNaBeira(7.6 * e.k, 8 * e.k, 5, 0.8)])
}

// ---------- a com grade ----------

const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x7e, 0x7e, 0x7f] }
const FERRUGEM: Rgb = [0x86, 0x5a, 0x3e]
/** Quantas barras em pé, a distância do meio à última (px) e onde ficam as duas travessas (px da linha da parede para cima). */
const BARRAS = 7
const ULTIMA = 53
const TRAVESSAS: readonly number[] = [27, 7]

/** A grade: as barras saem de baixo do aro e fincam na soleira, com duas travessas e o ferrolho. */
function porGrade(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  const base = LINHA_DA_PAREDE * e.y
  const ferro: Textura = (_u, _v, x, y, _p, s) => {
    tingir(s, FERRUGEM, limitar(0.16 + ruido(x * 0.34, y * 0.22) * 2 + ruido(x * 0.9, y * 0.9) * 0.6, 0, 0.8))
    s[3] += ruido(x * 0.8, y * 0.8) * 0.16
  }
  const por = (forma: Forma, sem: number, tom: number): void => {
    cena.partes.push(c.peca(forma, FERRO, { bisel: 1.6 * e.k, contorno: 0.26, metal: 0.24, tom, semente: sem, textura: ferro, projeta: { dist: 2.4 * e.k, forca: 0.5, suave: 1.1 } }))
  }
  TRAVESSAS.forEach((sobe, i) => {
    const meia = 63 * e.x * Math.sqrt(1 - (sobe / 47) ** 2)
    por(capsula(-meia, base - sobe * e.y, meia, base - sobe * e.y, 1.7 * e.k), 361 + i, 0.94)
  })
  for (let i = 0; i < BARRAS; i += 1) {
    const x = (-ULTIMA + (2 * ULTIMA * i) / (BARRAS - 1)) * e.x
    const alto = 46 * e.y * Math.sqrt(1 - (x / (64 * e.x)) ** 2)
    // Uma delas entortou.
    const torta = i === 4 ? 3.4 * e.k : 0
    if (torta > 0) por(uniao(capsula(x, base - alto, x + torta, base - 16 * e.y, 2.1 * e.k), capsula(x + torta, base - 16 * e.y, x, base + 5 * e.y, 2.1 * e.k)), 370 + i, 1.04)
    else por(capsula(x, base - alto, x, base + 5 * e.y, 2.1 * e.k), 370 + i, 1.04)
    for (const sobe of TRAVESSAS) if (alto > sobe * e.y + 3) por(elipse(x + (sobe < 16 ? torta * 0.5 : torta * 0.6), base - sobe * e.y, 3 * e.k, 3 * e.k), 380 + i, 1.1)
  }
  por(caixa(-6 * e.k, base - 21 * e.y, 6 * e.k, base - 11 * e.y, 1.4 * e.k), 395, 0.96)
  cena.partes.push(c.peca(uniao(elipse(0, base - 17 * e.y, 1.5 * e.k, 1.5 * e.k), caixa(-0.7 * e.k, base - 17 * e.y, 0.7 * e.k, base - 13.4 * e.y)), liso([0x3c, 0x36, 0x32]), { bisel: 0, contorno: 0, semente: 396 }))
}

const CHAO_DA_GRADE: readonly Fileira[] = [
  { y0: 0, y1: 18.5, xs: [-60, -31, -4, 26, 60] },
  { y0: 18.5, y1: 35, xs: [-57, -40, -17, 11, 34, 58] },
]

function montarComGrade(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarBoca(c, cena)
  const aro = aroDaBoca(e, 4300)
  porCalcada(c, cena, lajesNaBoca(e, CHAO_DA_GRADE), tons, 4350)
  porEscuroDoTunel(c, cena, e, aro, 58)
  porGrade(c, cena, e)
  porArcoDaBoca(c, cena, e, aro, tons)
}

// ---------- a desabada ----------

/** O entulho: o monte que tapou o lado direito, das pedras de trás às da frente, e as que rolaram. */
const ENTULHO: readonly PedraDoEntulho[] = [
  [38, -26, 0.5, 9, 7, 8],
  [57, -18, -0.4, 11, 8.4, 10],
  [22, -10, 1.1, 8.6, 6.6, 9],
  [41, -6, -0.2, 12, 9.4, 13],
  [62, 4, 0.8, 9.6, 7.4, 9],
  [6, 6, 0.3, 7.6, 5.8, 7],
  [26, 11, -0.6, 11, 8.6, 12],
  [48, 16, 0.25, 10.4, 8, 11],
  [10, 24, 0.9, 6.6, 5.2, 6],
  [34, 30, 0.1, 8.4, 6.4, 8],
  [-14, 18, -0.3, 5.2, 4.2, 5],
  [57, 33, -0.7, 5.6, 4.4, 5],
  [-30, 30, 0.6, 4.4, 3.4, 4],
]
const TERRA_CAIDA: Rgb = [0x86, 0x78, 0x60]

function montarDesabada(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarBoca(c, cena)
  const aro: Aro = { ...aroDaBoca(e, 4400), faltam: [6, 10], gasto: 1.7 }
  porCalcada(c, cena, lajesNaBoca(e, [{ y0: 11, y1: 27, xs: [-60, -36, -13, 8] }]), tons, 4450)
  porEscuroDoTunel(c, cena, e, aro)
  // A terra que desceu com as pedras: sem ela, o monte lia como blocos arrumados.
  const terra: Textura = (_u, _v, x, y, _p, s) => {
    const longe = Math.hypot((x - 34 * e.x) / (49 * e.x), (y - 1 * e.y) / (38 * e.y)) + ruido(x * 0.09, y * 0.09) * 0.5 + ruido(x * 0.3, y * 0.3) * 0.22
    s[3] += ruido(x * 0.13, y * 0.13) * 0.24 + ruido(x * 0.7, y * 0.7) * 0.2
    // A terra acaba antes da pegada: cortada nela, a beira saía reta.
    s[5] = limitar((1 - longe) * 5, 0, 0.94) * limitar((c.hh - 1 - y) / 5, 0, 1) * limitar((c.hw - 1.5 - x + 5 * ruido(y * 0.12, 3)) / 5, 0, 1)
  }
  cena.partes.push(c.peca(caixa(-16 * e.x, -36 * e.y, c.hw, c.hh), liso(TERRA_CAIDA), { bisel: 0, contorno: 0, semente: 353, textura: terra }))
  porPedrisco(c, cena, ([[20, -14, 15, 9], [58, -4, 14, 9], [16, 16, 14, 10], [46, 27, 16, 11], [-16, 24, 12, 7]] as const).map(([x, y, espalha, n]) => [x * e.x, y * e.y, espalha * e.k, n] as const), tons, 4470)
  porArcoDaBoca(c, cena, e, aro, tons)
  porEntulho(c, cena, e, tons, ENTULHO, 4500)
}

export const versoesDaBocaDeTunel: VersoesDesenhadas = {
  esgoto: montarDeEsgoto,
  grade: montarComGrade,
  desabada: montarDesabada,
}
