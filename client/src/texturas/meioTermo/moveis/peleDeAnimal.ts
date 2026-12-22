/**
 * PELE DE ANIMAL (22/12/2026): a pele aberta no chão, na frente do fogo, na cabana do caçador, na taverna ou ao pé do
 * trono do rei bárbaro.
 *
 * DE CIMA é o couro estendido: o contorno mole, as quatro patas para fora, a espinha deitada de lado a lado e a beira
 * toda em pelinhos. A de sempre é a do URSO, com a cabeça achatada, as orelhas redondas e as garras claras nas patas;
 * o dorso é mais claro e as patas mais escuras. A 25% de zoom sobra a mancha marrom de quatro pontas com a cabeça.
 *
 * O pelo é penteado mecha por mecha (`apoioDasPeles.ts`): é o que o separa de um tapete marrom recortado. A cor é a do
 * bicho, então a peça não tem lugar de material. As outras versões (lobo, malhada, felpuda, couro) moram em
 * `versoes/peleDeAnimalVersoes.ts`, cada uma com o contorno e o pelo dela.
 */
import type { Rgb } from '../../ruido'
import { capsula, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { formaGuardada, segurarLuz, TETO_SEM_CHANFRO } from './apoioDosTapetes'
import { curvaFechada, pentear, plantarMechas, type Pelagem, type Pelo, type Pente, type TomDoLugar } from './apoioDasPeles'

/** O que a pele deixa livre na pegada para o pelo da beira (px). */
export const FOLGA_DO_PELO = 4.6
/** A altura da pele no chão (px) e a força da sombra dela: o pelo assenta mole, sem degrau. */
const SOMBRA_DA_PELE = { z: 2, forca: 0.24, suave: 1.8 } as const

/** Os pontos do contorno, em frações da pegada (-1 a 1), viram a forma da pele em px. */
export function couroDe(c: ContextoDoMovel, pontos: readonly Ponto[], folga = FOLGA_DO_PELO): Forma {
  const a = c.hw - folga
  const b = c.hh - folga
  return formaGuardada(poligono(curvaFechada(pontos.map(([x, y]): Ponto => [x * a, y * b]), 5)), 1)
}

/** A pele no chão: a sombra curta e o pelo. Sem chanfro: com ele cada pelinho da beira ganhava um risco escuro e lia como espinho. */
export function porPele(c: ContextoDoMovel, cena: Cena, pelagem: Pelagem, escada: readonly Rgb[]): void {
  cena.sombras.push({ forma: pelagem.forma, ...SOMBRA_DA_PELE }, contato(pelagem.forma, 0.2))
  cena.partes.push(c.peca(pelagem.forma, { classe: 'liso', rgb: escada[0] }, { bisel: 0, contorno: 0.08, textura: comRelevo(pelagem.textura(escada)) }))
}

/** O couro não assenta plano: a espinha sobe um nada, e o lado de cima dela pega mais luz que o de baixo. */
function comRelevo(pelo: Textura): Textura {
  return (u, v, x, y, p, s, S) => {
    pelo(u, v, x, y, p, s, S)
    s[3] += ruido(x * 0.05 + 4, y * 0.05) * 0.12 - Math.max(-1, Math.min(1, y / 14)) * 0.035
    segurarLuz(s, TETO_SEM_CHANFRO)
  }
}

// ---------- a cabeça ----------

/** A pegada em que as medidas da cabeça e das garras foram tiradas (px). */
const LARGURA_DE_SEMPRE = 1.9 * G
const ALTURA_DE_SEMPRE = 1.5 * G

/** Quanto a pele é maior que a de sempre, pelo lado que cresceu menos: a cabeça cresce junto e a cara não deforma. */
export function escalaDaPele(c: ContextoDoMovel): number {
  return Math.min(c.w / LARGURA_DE_SEMPRE, c.h / ALTURA_DE_SEMPRE)
}

export interface LugarDaCabeca {
  /** Põe na pele uma forma medida a partir do meio da cabeça, na pele de sempre. */
  readonly por: (f: Forma) => Forma
  /** O ponto da pele nas medidas da cabeça. */
  readonly la: (x: number, y: number) => Ponto
}

/** A cabeça fica a `recuo` px da ponta da pegada, sem nunca descolar do pescoço (em fração do meio comprimento). */
export function lugarDaCabeca(c: ContextoDoMovel, recuo: number, pescoco: number): LugarDaCabeca {
  const k = escalaDaPele(c)
  const x0 = Math.max(-c.hw + recuo * k, -pescoco * (c.hw - FOLGA_DO_PELO) - 4 * k)
  return {
    por: (f) => ({
      b: [f.b[0] * k + x0, f.b[1] * k, f.b[2] * k + x0, f.b[3] * k],
      d: (x, y) => f.d((x - x0) / k, y / k) * k,
    }),
    la: (x, y) => [(x - x0) / k, y / k],
  }
}

// ---------- o urso ----------

const CONTORNO_DO_URSO: readonly Ponto[] = [
  [-0.74, -0.1], [-0.7, -0.24], [-0.56, -0.32], [-0.53, -0.52], [-0.64, -0.8], [-0.54, -0.98], [-0.36, -0.94], [-0.27, -0.7],
  [-0.12, -0.6], [0.16, -0.58], [0.4, -0.64], [0.5, -0.86], [0.64, -0.99], [0.82, -0.9], [0.84, -0.64], [0.84, -0.38],
  [0.93, -0.14], [0.98, 0.02], [0.92, 0.18], [0.84, 0.42], [0.88, 0.7], [0.8, 0.95], [0.62, 0.97], [0.48, 0.82],
  [0.36, 0.63], [0.12, 0.6], [-0.14, 0.62], [-0.29, 0.74], [-0.4, 0.96], [-0.58, 0.97], [-0.67, 0.77], [-0.55, 0.52],
  [-0.57, 0.32], [-0.7, 0.24], [-0.74, 0.1],
]
/** Das patas e da beira (0) ao dorso (2). */
const PELO_DO_URSO: readonly Rgb[] = [[88, 68, 54], [110, 87, 69], [142, 116, 90]]
const PENTE_DO_URSO: Pente = { raiz: -0.16, ponta: 0.09, lombo: 0.05, fino: 0.6 }
const MECHAS_DO_URSO: Pelo = { passo: 3, curto: 7, comprido: 11, largura: 2.7, paraFora: [1.6, 4.6], despenteado: 0.65, variacao: 0.13, punhado: 0.12, curva: 0.5, semente: 40 }

/** O escuro da sombra no pelo marrom: com o da nogueira, a sombra da cabeça no pescoço saía ferrugem. */
const ESCURO_DO_URSO: Rgb = [80, 66, 56]
const NARIZ: MaterialDaPeca = { classe: 'liso', rgb: [64, 49, 43] }
const ORELHA: MaterialDaPeca = { classe: 'liso', rgb: [100, 78, 62] }
const DENTRO_DA_ORELHA: MaterialDaPeca = { classe: 'liso', rgb: [152, 120, 98] }
const GARRA: MaterialDaPeca = { classe: 'liso', rgb: [205, 190, 160] }

/** O tom por lugar: o dorso claro, o meio, e as patas e a beira escuras. */
function tomDoUrso(a: number, b: number): TomDoLugar {
  return (x, y, sorte) => {
    const dorso = 1 - Math.hypot((x - a * 0.12) / (a * 0.62), y / (b * 0.36))
    const flanco = 1 - Math.hypot((x - a * 0.1) / (a * 0.86), y / (b * 0.66))
    return Math.min(2, Math.max(0, dorso > 0 ? 1.2 + dorso * 2 : flanco > 0 ? 0.7 + flanco * 1.6 : 0.2) + (sorte - 0.5) * 0.5)
  }
}

/** As garras de uma pata: quatro riscos claros em leque, saindo de baixo do pelo da ponta. */
function porGarras(c: ContextoDoMovel, cena: Cena, x: number, y: number, rumo: number): void {
  const k = escalaDaPele(c)
  for (let i = -1.5; i <= 1.5; i += 1) {
    const px = x - Math.sin(rumo) * i * 2.6 * k
    const py = y + Math.cos(rumo) * i * 2.6 * k
    const r = rumo + i * 0.14
    cena.partes.push(c.peca(capsula(px, py, px + Math.cos(r) * 4 * k, py + Math.sin(r) * 4 * k, 0.7 * k), GARRA, { bisel: 0.6, contorno: 0.14 }))
  }
}

/** O pelo curto da cara: o focinho claro (3) e a testa do tom do dorso. */
const PELO_DA_CARA: readonly Rgb[] = [[88, 68, 54], [112, 88, 69], [136, 110, 85], [168, 140, 110]]
const MECHAS_DA_CARA: Pelo = { passo: 2.5, curto: 3.6, comprido: 6, largura: 2.3, paraFora: [0.4, 1.7], despenteado: 0.55, variacao: 0.1, punhado: 0, curva: 0.4, semente: 47 }

/**
 * A cabeça achatada, virada para a esquerda, por cima do pescoço: as orelhas redondas saindo de baixo do pelo, o
 * focinho claro, o nariz e os olhos fechados. As medidas são em px a partir do meio da cabeça.
 */
function porCabecaDoUrso(c: ContextoDoMovel, cena: Cena): void {
  const { por, la } = lugarDaCabeca(c, 17, 0.74)
  for (const lado of [-1, 1]) {
    cena.partes.push(c.peca(por(elipse(4.4, lado * 14.4, 5.8, 5.4)), ORELHA, { bisel: 1.8, contorno: 0.14, projeta: { dist: 1.4, forca: 0.28, suave: 1.4 } }))
    cena.partes.push(c.peca(por(elipse(4, lado * 15.2, 3.4, 3)), DENTRO_DA_ORELHA, { bisel: 0, contorno: 0, suave: 1.2 }))
  }
  const cranio = por(uniao(elipse(0, 0, 12.6, 13.6), elipse(-8.6, 0, 7.2, 7.4)))
  const tom: TomDoLugar = (x, y, sorte) => {
    const [u, v] = la(x, y)
    const focinho = 1 - Math.hypot((u + 10.6) / 7.6, v / 7)
    if (focinho > 0) return Math.min(3, 2.1 + focinho * 2)
    return 0.7 + Math.max(0, 1 - Math.hypot((u - 1) / 11, v / 7.5)) * 1.4 + (sorte - 0.5) * 0.4
  }
  const pelagem = pentear(cranio, plantarMechas(cranio, MECHAS_DA_CARA, tom), { raiz: -0.12, ponta: 0.07, lombo: 0.05, fino: 0.6 }, tom)
  cena.partes.push(c.peca(pelagem.forma, { classe: 'liso', rgb: PELO_DA_CARA[1] }, { bisel: 1.6, contorno: 0.1, textura: pelagem.textura(PELO_DA_CARA), projeta: { dist: 1.8, forca: 0.32, suave: 2 } }))
  cena.partes.push(c.peca(por(elipse(-14, 0, 2.5, 3.6)), NARIZ, { bisel: 1, contorno: 0.1 }))
  for (const lado of [-1, 1]) cena.partes.push(c.peca(por(elipseGirada(-4, lado * 6.4, 2, 1.1, lado * 0.5)), NARIZ, { bisel: 0, contorno: 0 }))
}

export const montarPeleDeAnimal: MontarMovel = (c, cena) => {
  const a = c.hw - FOLGA_DO_PELO
  const b = c.hh - FOLGA_DO_PELO
  const couro = couroDe(c, CONTORNO_DO_URSO)
  const tom = tomDoUrso(a, b)
  cena.corDoPiso = ESCURO_DO_URSO
  porGarras(c, cena, -a * 0.47, -b * 0.96, -1.9)
  porGarras(c, cena, -a * 0.49, b * 0.96, 1.9)
  porGarras(c, cena, a * 0.66, -b * 0.96, -1.25)
  porGarras(c, cena, a * 0.68, b * 0.96, 1.25)
  porPele(c, cena, pentear(couro, plantarMechas(couro, MECHAS_DO_URSO, tom), PENTE_DO_URSO, tom), PELO_DO_URSO)
  porCabecaDoUrso(c, cena)
}
