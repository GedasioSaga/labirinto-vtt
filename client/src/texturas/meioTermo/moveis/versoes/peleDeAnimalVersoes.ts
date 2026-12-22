/**
 * AS VERSÕES DA PELE DE ANIMAL (22/12/2026). Cada uma tem o contorno e o pelo do bicho dela, para se separarem pela
 * silhueta e pela cor, e não só pela cor:
 *
 * - URSO (a de sempre, `peleDeAnimal.ts`): marrom, larga, com a cabeça redonda e as garras.
 * - LOBO: cinza, estreita, de patas compridas, orelhas em ponta, dorso escuro e o rabo peludo.
 * - MALHADA: a de vaca, creme com manchas castanhas, pelo rente, sem cabeça, o rabo fino com a vassourinha.
 * - FELPUDA, BRANCA: o pelego, um tufo por cima do outro, com as patas quase sumidas no pelo.
 * - COURO: a pele curtida, sem pelo nenhum, escura no dorso, com uma tira em cada pata, as que a esticaram no bastidor.
 */
import type { Rgb } from '../../../ruido'
import { cadeia, elipse, elipseGirada, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cobre, tingir } from '../tapete'
import { beiraMole, formaGuardada, luzDosVincos, type Vinco } from '../apoioDosTapetes'
import { curvaFechada, pentear, plantarMechas, type Mecha, type Pelo, type Pente, type TomDoLugar } from '../apoioDasPeles'
import { couroDe, FOLGA_DO_PELO, lugarDaCabeca, porPele } from '../peleDeAnimal'
import type { VersoesDesenhadas } from '.'

// ---------- lobo ----------

const CONTORNO_DO_LOBO: readonly Ponto[] = [
  [-0.72, -0.1], [-0.64, -0.24], [-0.5, -0.36], [-0.54, -0.64], [-0.68, -0.88], [-0.6, -1], [-0.44, -0.95], [-0.3, -0.66],
  [-0.16, -0.52], [0.1, -0.48], [0.3, -0.54], [0.4, -0.78], [0.5, -0.98], [0.66, -0.99], [0.7, -0.82], [0.6, -0.54],
  [0.58, -0.28], [0.66, -0.12], [0.8, -0.2], [0.94, -0.16], [1, 0.03], [0.9, 0.17], [0.76, 0.15], [0.62, 0.22],
  [0.6, 0.5], [0.72, 0.78], [0.7, 0.97], [0.54, 0.99], [0.42, 0.8], [0.3, 0.56], [0.08, 0.5], [-0.18, 0.53],
  [-0.32, 0.67], [-0.46, 0.95], [-0.62, 1], [-0.69, 0.87], [-0.53, 0.62], [-0.5, 0.36], [-0.64, 0.24], [-0.72, 0.1],
]
/** Das patas claras (0) ao fio escuro da espinha (3). */
const PELO_DO_LOBO: readonly Rgb[] = [[163, 156, 144], [143, 138, 130], [111, 107, 103], [86, 82, 80]]
/** O escuro da sombra no pelo cinza: com o da nogueira, a sombra da cabeça no pescoço saía ferrugem. */
const ESCURO_DO_LOBO: Rgb = [78, 73, 70]
const PENTE_DO_LOBO: Pente = { raiz: -0.15, ponta: 0.08, lombo: 0.05, fino: 0.6 }
const MECHAS_DO_LOBO: Pelo = { passo: 2.9, curto: 6.5, comprido: 10.5, largura: 2.5, paraFora: [1.5, 4.4], despenteado: 0.55, variacao: 0.12, punhado: 0.1, curva: 0.45, semente: 60 }
const NARIZ_DO_LOBO: MaterialDaPeca = { classe: 'liso', rgb: [62, 54, 54] }
const ORELHA_DO_LOBO: MaterialDaPeca = { classe: 'liso', rgb: [126, 120, 114] }
const DENTRO_DA_ORELHA: MaterialDaPeca = { classe: 'liso', rgb: [92, 82, 77] }

const montarLobo: MontarMovel = (c, cena) => {
  const a = c.hw - FOLGA_DO_PELO
  const b = c.hh - FOLGA_DO_PELO
  const couro = couroDe(c, CONTORNO_DO_LOBO)
  const tom: TomDoLugar = (x, y, sorte) => {
    const sela = 1 - Math.hypot((x + a * 0.02) / (a * 0.66), y / (b * 0.34))
    const espinha = Math.abs(y) < 3.4 && x > -a * 0.6 && x < a * 0.72 ? 1 : 0
    const rabo = x > a * 0.62 ? 0.9 + Math.max(0, x / a - 0.7) * 6.5 : 0
    return Math.max(rabo, sela > 0 ? 1.3 + sela * 1.7 + espinha * 0.6 : Math.abs(y) > b * 0.66 ? 0 : 0.7) + (sorte - 0.5) * 0.5
  }
  cena.corDoPiso = ESCURO_DO_LOBO
  porPele(c, cena, pentear(couro, plantarMechas(couro, MECHAS_DO_LOBO, tom), PENTE_DO_LOBO, tom), PELO_DO_LOBO)
  porCabecaDoLobo(c, cena)
}

/** A cara do lobo: a bochecha clara, a testa e o dorso do focinho escuros. */
const PELO_DA_CARA: readonly Rgb[] = [[171, 164, 152], [150, 145, 137], [116, 112, 108], [88, 84, 82]]
const MECHAS_DA_CARA: Pelo = { passo: 2.4, curto: 4, comprido: 7, largura: 2.1, paraFora: [0.3, 1.8], despenteado: 0.45, variacao: 0.1, punhado: 0, curva: 0.4, semente: 67 }
/** O contorno da cara (px a partir do meio dela): a testa larga, a bochecha cheia e o focinho grosso. Fina, era gambá. */
const CONTORNO_DA_CARA: readonly Ponto[] = [
  [-14.6, -4], [-9, -5], [-4.6, -8.8], [0.4, -13], [7, -12.4], [10.5, 0], [7, 12.4], [0.4, 13], [-4.6, 8.8], [-9, 5], [-14.6, 4],
]

/** Uma orelha em ponta, aberta para trás, e o miolo escuro dela (px a partir do meio da cabeça, a do lado de baixo). */
const CONTORNO_DA_ORELHA: readonly Ponto[] = [[1.8, 9.6], [6.4, 4], [11.4, 7.6], [15.4, 15.4], [7.6, 13.4]]
const CONTORNO_DO_MIOLO: readonly Ponto[] = [[4.4, 9.6], [7, 6.8], [10.4, 9.2], [12.8, 13.4], [7.8, 12]]

/** A cabeça achatada por cima do pescoço. */
function porCabecaDoLobo(c: ContextoDoMovel, cena: Cena): void {
  const { por, la } = lugarDaCabeca(c, 18.5, 0.72)
  const cranio = por(poligono(curvaFechada(CONTORNO_DA_CARA, 4)))
  // A máscara: a testa e o dorso do focinho escuros, a bochecha clara.
  const tom: TomDoLugar = (x, y, sorte) => {
    const [u, v] = la(x, y)
    const meia = 3 + Math.max(0, u + 7) * 0.46
    return Math.max(0, (1.25 - Math.abs(v) / meia) * 2.6) + (sorte - 0.5) * 0.5
  }
  const pelagem = pentear(cranio, plantarMechas(cranio, MECHAS_DA_CARA, tom), { raiz: -0.12, ponta: 0.07, lombo: 0.05, fino: 0.6 }, tom)
  cena.partes.push(c.peca(pelagem.forma, { classe: 'liso', rgb: PELO_DA_CARA[1] }, { bisel: 1, contorno: 0.1, textura: pelagem.textura(PELO_DA_CARA), projeta: { dist: 1.8, forca: 0.32, suave: 2 } }))
  for (const lado of [-1, 1]) {
    const doLado = (pontos: readonly Ponto[]): Forma => por(poligono(curvaFechada(pontos.map(([x, y]): Ponto => [x, lado * y]), 4)))
    cena.partes.push(c.peca(doLado(CONTORNO_DA_ORELHA), ORELHA_DO_LOBO, { bisel: 1.6, contorno: 0.14, projeta: { dist: 1.6, forca: 0.3, suave: 1.4 } }))
    cena.partes.push(c.peca(doLado(CONTORNO_DO_MIOLO), DENTRO_DA_ORELHA, { bisel: 0, contorno: 0, suave: 1 }))
  }
  cena.partes.push(c.peca(por(elipse(-14.8, 0, 2.2, 3.1)), NARIZ_DO_LOBO, { bisel: 1, contorno: 0.1 }))
  for (const lado of [-1, 1]) cena.partes.push(c.peca(por(elipseGirada(-4, lado * 6, 1.9, 0.95, lado * 0.6)), NARIZ_DO_LOBO, { bisel: 0, contorno: 0 }))
}

// ---------- malhada ----------

const CONTORNO_DA_VACA: readonly Ponto[] = [
  [-0.96, -0.12], [-0.9, -0.3], [-0.7, -0.38], [-0.64, -0.6], [-0.76, -0.84], [-0.64, -0.99], [-0.44, -0.92], [-0.3, -0.74],
  [0.02, -0.68], [0.34, -0.74], [0.48, -0.94], [0.64, -1], [0.8, -0.9], [0.76, -0.66], [0.8, -0.36], [0.86, -0.1],
  [0.85, 0.12], [0.79, 0.4], [0.78, 0.68], [0.82, 0.9], [0.66, 1], [0.5, 0.92], [0.34, 0.75], [0, 0.7],
  [-0.32, 0.74], [-0.46, 0.94], [-0.66, 0.98], [-0.77, 0.82], [-0.65, 0.58], [-0.72, 0.36], [-0.92, 0.28],
]
const PELO_DA_VACA: readonly Rgb[] = [[230, 220, 198], [138, 95, 66], [118, 79, 55]]
const PENTE_DA_VACA: Pente = { raiz: -0.08, ponta: 0.03, lombo: 0.03, fino: 0.6 }
const MECHAS_DA_VACA: Pelo = { passo: 2.7, curto: 4.5, comprido: 7, largura: 2, paraFora: [0.6, 2.4], despenteado: 0.45, variacao: 0.07, punhado: 0.05, curva: 0.3, semente: 80 }
/** As manchas, em frações da pegada: [x, y, meio eixo, meio eixo, giro]. */
const MANCHAS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.6, -0.08, 0.27, 0.31, 0.3],
  [-0.05, 0.38, 0.34, 0.34, -0.2],
  [0.2, -0.46, 0.27, 0.34, 0.4],
  [0.66, 0.16, 0.2, 0.4, 0.1],
  [-0.56, 0.82, 0.12, 0.2, 0.5],
  [0.68, -0.84, 0.13, 0.2, -0.4],
]

const montarMalhada: MontarMovel = (c, cena) => {
  const a = c.hw - 3
  const b = c.hh - 3
  const couro = couroDe(c, CONTORNO_DA_VACA, 3)
  const tom: TomDoLugar = (x, y, sorte) => {
    const torto = ruido(x * 0.09 + 3, y * 0.09) * 0.8 + ruido(x * 0.24, y * 0.24 + 5) * 0.3
    for (const [mx, my, rx, ry, giro] of MANCHAS) {
      const dx = x / a - mx
      const dy = y / b - my
      const u = dx * Math.cos(giro) + dy * Math.sin(giro)
      const v = -dx * Math.sin(giro) + dy * Math.cos(giro)
      if (Math.hypot(u / rx, v / ry) + torto < 1) return 1 + sorte * 0.8
    }
    return sorte * 0.06
  }
  // O rabo fino, com a vassourinha escura na ponta: sai por baixo da pele.
  const rabo = cadeia([[a * 0.8, 0], [a * 0.9, 1.5], [a * 0.97, 5.5], [a * 0.985, 10]], 1.25)
  cena.sombras.push(contato(rabo, 0.22))
  const fios = [-0.5, 0.45, -0.2, 0.15, 0].map((giro, i): Mecha => ({ x: a * 0.985 - 0.4, y: 9 + (i % 2), rumo: Math.PI / 2 + 0.1 + giro, comprimento: 7 + (i % 3), largura: 2.4, curva: giro * 0.5, tom: 2, luz: 0 }))
  const vassourinha = pentear(rabo, fios, { raiz: -0.1, ponta: 0.08, lombo: 0.06, fino: 0.6 }, () => 0)
  cena.partes.push(c.peca(vassourinha.forma, { classe: 'liso', rgb: PELO_DA_VACA[2] }, { bisel: 0.8, contorno: 0.12, textura: vassourinha.textura(PELO_DA_VACA) }))
  porPele(c, cena, pentear(couro, plantarMechas(couro, MECHAS_DA_VACA, tom), PENTE_DA_VACA, tom), PELO_DA_VACA)
}

// ---------- felpuda, branca ----------

const CONTORNO_DO_PELEGO: readonly Ponto[] = [
  [-0.98, -0.12], [-0.9, -0.3], [-0.72, -0.42], [-0.76, -0.7], [-0.78, -0.92], [-0.6, -0.98], [-0.42, -0.84], [-0.16, -0.7],
  [0.16, -0.68], [0.4, -0.8], [0.56, -0.97], [0.76, -0.95], [0.8, -0.72], [0.8, -0.4], [0.94, -0.16], [0.97, 0.1],
  [0.86, 0.32], [0.8, 0.6], [0.84, 0.88], [0.68, 0.99], [0.48, 0.88], [0.24, 0.72], [-0.1, 0.71], [-0.38, 0.82],
  [-0.58, 0.98], [-0.76, 0.94], [-0.78, 0.68], [-0.74, 0.44], [-0.92, 0.3],
]
const LA_DO_PELEGO: readonly Rgb[] = [[212, 201, 180], [235, 226, 207]]
const PENTE_DO_PELEGO: Pente = { raiz: -0.17, ponta: 0.03, lombo: 0.07, fino: 0.42 }
const MECHAS_DO_PELEGO: Pelo = { passo: 3.3, curto: 6, comprido: 10, largura: 2.9, paraFora: [1.4, 4], despenteado: 1.5, variacao: 0.08, punhado: 0.2, curva: 1.7, semente: 101 }

const montarFelpuda: MontarMovel = (c, cena) => {
  const couro = couroDe(c, CONTORNO_DO_PELEGO, 6)
  const tom: TomDoLugar = (_x, _y, sorte) => 0.35 + sorte * 0.65
  const pelagem = pentear(couro, plantarMechas(couro, MECHAS_DO_PELEGO, tom), PENTE_DO_PELEGO, tom)
  cena.corDoPiso = [120, 108, 94]
  porPele(c, cena, pelagem, LA_DO_PELEGO)
}

// ---------- couro sem pelo ----------

const CONTORNO_DO_COURO: readonly Ponto[] = [
  [-0.93, -0.06], [-0.98, -0.2], [-0.84, -0.3], [-0.68, -0.3], [-0.6, -0.46], [-0.7, -0.7], [-0.78, -0.86], [-0.66, -0.93],
  [-0.52, -0.84], [-0.4, -0.64], [-0.2, -0.55], [0.04, -0.58], [0.26, -0.55], [0.42, -0.66], [0.55, -0.86], [0.67, -0.94],
  [0.78, -0.84], [0.72, -0.62], [0.74, -0.4], [0.84, -0.24], [0.95, -0.12], [0.92, 0.06], [0.97, 0.18], [0.82, 0.28],
  [0.73, 0.46], [0.74, 0.7], [0.8, 0.86], [0.68, 0.94], [0.54, 0.84], [0.4, 0.64], [0.2, 0.57], [-0.06, 0.62],
  [-0.24, 0.57], [-0.4, 0.68], [-0.54, 0.88], [-0.7, 0.93], [-0.78, 0.8], [-0.66, 0.6], [-0.61, 0.42], [-0.72, 0.29],
  [-0.9, 0.27], [-0.98, 0.12],
]
const CARNAL: Rgb = [205, 169, 119]
const DORSO_DO_COURO: Rgb = [140, 98, 62]
const BEIRA_DO_COURO: Rgb = [128, 90, 58]
const FURO_DO_COURO: MaterialDaPeca = { classe: 'liso', rgb: [84, 60, 44] }
const TIRA_DO_COURO: MaterialDaPeca = { classe: 'liso', rgb: [122, 88, 60] }
/**
 * As quatro tiras que esticaram a pele no bastidor, uma por pata, em frações da pegada: o furo e as duas curvas da
 * ponta solta. Furo em toda a volta lia como biscoito.
 */
const TIRAS: readonly (readonly [Ponto, Ponto, Ponto])[] = [
  [[-0.69, -0.82], [-0.8, -0.95], [-0.93, -0.93]],
  [[0.68, -0.83], [0.79, -0.97], [0.9, -0.91]],
  [[0.7, 0.82], [0.82, 0.93], [0.95, 0.96]],
  [[-0.7, 0.81], [-0.84, 0.88], [-0.9, 0.99]],
]

const montarCouro: MontarMovel = (c, cena) => {
  const a = c.hw - 1.5
  const b = c.hh - 1.5
  const pontos = CONTORNO_DO_COURO.map(([x, y]): Ponto => [x * a, y * b])
  const couro: Forma = formaGuardada(beiraMole(poligono(curvaFechada(pontos, 3)), 1.6, 12), 0.8)
  const vincos: readonly Vinco[] = [
    { x: a * 0.04, y: 0.5, rumo: 0.02, comprimento: a * 1.5, largura: 3, forca: 0.2 },
    { x: -a * 0.48, y: -b * 0.46, rumo: 1, comprimento: b * 0.95, largura: 2.8, forca: 0.2 },
    { x: a * 0.52, y: b * 0.5, rumo: 1.05, comprimento: b * 0.95, largura: 2.8, forca: 0.2 },
    { x: a * 0.5, y: -b * 0.5, rumo: -1, comprimento: b * 0.9, largura: 2.4, forca: 0.17 },
    // Os riscos de quem raspou a pele com a faca.
    { x: a * 0.2, y: -b * 0.3, rumo: 0.5, comprimento: 13, largura: 0.7, forca: 0.24 },
    { x: a * 0.29, y: -b * 0.27, rumo: 0.62, comprimento: 9, largura: 0.7, forca: 0.2 },
    { x: -a * 0.2, y: b * 0.34, rumo: -0.36, comprimento: 11, largura: 0.7, forca: 0.22 },
    // As pregas do pescoço, três rugas curtas de través.
    { x: -a * 0.86, y: 0, rumo: 1.5, comprimento: b * 0.5, largura: 1.3, forca: 0.2 },
    { x: -a * 0.77, y: -1, rumo: 1.62, comprimento: b * 0.62, largura: 1.4, forca: 0.2 },
    { x: -a * 0.67, y: 1, rumo: 1.54, comprimento: b * 0.6, largura: 1.4, forca: 0.15 },
    { x: -a * 0.5, y: b * 0.48, rumo: -0.95, comprimento: b * 0.9, largura: 2.4, forca: 0.17 },
  ]
  const textura: Textura = (_u, _v, x, y, _p, s, S) => {
    const dentro = -couro.d(x, y)
    const largo = ruido(x * 0.06 + 2, y * 0.06)
    const miudo = ruido(x * 0.3, y * 0.3 + 9)
    // Escuro no dorso, onde o couro é grosso, em mancha torta, e tostado na beira, onde o sol secou primeiro.
    const dorso = 1.25 - Math.abs(y + largo * 11) / (b * 0.34) + miudo * 0.5
    tingir(s, DORSO_DO_COURO, Math.min(1, Math.max(0, dorso)) * 0.62)
    tingir(s, DORSO_DO_COURO, Math.min(1, Math.max(0, (largo - miudo * 0.3 - 0.12) * 3)) * 0.4)
    tingir(s, BEIRA_DO_COURO, Math.min(1, Math.max(0, 1 - (dentro + miudo * 5) / 8)) * 0.75)
    tingir(s, BEIRA_DO_COURO, cobre(dentro - 1, S) * 0.4)
    s[3] += largo * 0.1 + miudo * 0.045 + luzDosVincos(vincos, x, y) + (S > 1.4 ? ruido(x * 1.4, y * 1.4) * 0.03 : 0)
  }
  cena.sombras.push({ forma: couro, z: 1.6, forca: 0.24, suave: 1.4 })
  cena.partes.push(c.peca(couro, { classe: 'liso', rgb: CARNAL }, { bisel: 1.4, contorno: 0.18, textura }))
  for (const tira of TIRAS) {
    const [furo, meio, ponta] = tira.map(([x, y]): Ponto => [x * a, y * b])
    const fio = cadeia(curvaFechada([furo, meio, ponta, meio], 4).slice(0, 9), 0.75)
    cena.sombras.push(contato(fio, 0.2))
    cena.partes.push(c.peca(elipse(furo[0], furo[1], 1.7, 1.6), FURO_DO_COURO, { bisel: 0, contorno: 0 }))
    cena.partes.push(c.peca(fio, TIRA_DO_COURO, { bisel: 0.6, contorno: 0.14, projeta: { dist: 0.8, forca: 0.24, suave: 0.8 } }))
  }
}

export const versoesDaPeleDeAnimal: VersoesDesenhadas = {
  lobo: montarLobo,
  malhada: montarMalhada,
  felpuda: montarFelpuda,
  couro: montarCouro,
}
