/**
 * GUARDA-CORPO DE MADEIRA (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"): a grade da varanda, do
 * mezanino, da torre e do convés, vista de cima. Duas ripas paralelas, um quinto de casa no total, com os balaústres
 * aparecendo de topo entre elas e um postinho de tampa em pirâmide nas pontas e de tantos em tantos.
 *
 * A 25% de zoom sobra o fio claro de duas linhas, com os quadradinhos: é ele que separa o piso do vazio. Quem dá a altura
 * é a sombra: as ripas estão no ar, então a sombra delas cai solta do pé, com os riscos dos balaústres no meio.
 *
 * Esticado, o comprimento cresce em número de balaústres e de postinhos. Para emendar, um postinho da ponta fica em cima do
 * outro.
 *
 * Material: `madeira`. As versões estão em `versoes/guardaCorpoDeMadeiraVersoes.ts`.
 */
import { hash, passoSuave } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { aoComprido, ESCURO_DA_CERCA, luzDoObjeto, porDegrau, porViga, tonsDaCerca, type TonsDaCerca } from './apoioDasCercas'
import { levada } from './apoioDosCaixotes'
import { barra, caixa, elipse, type Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'

/** As medidas, em casas: a largura da ripa, do meio da grade ao meio dela, o balaústre, o vão entre eles, o postinho e o vão entre postinhos. */
export const RIPA = 0.066
export const FORA = 0.067
const BALAUSTRE = 0.036
const ENTRE_BALAUSTRES = 0.15
export const POSTINHO = 0.225
const ENTRE_POSTINHOS = 1.4
/** A altura do corrimão e a do postinho, um nada maior. */
export const ALTURA_DO_CORRIMAO = 0.7
const ALTURA_DO_POSTINHO = 0.8

/** Um lance reto da grade: de um postinho ao outro. */
export interface Lance {
  readonly de: Ponto
  readonly ate: Ponto
}

const rumoDo = ({ de, ate }: Lance): number => Math.atan2(ate[1] - de[1], ate[0] - de[0])

/** Os lances de um trecho reto, com um postinho a cada `ENTRE_POSTINHOS` casas, mais ou menos. */
export function lancesDe(c: ContextoDoMovel, de: Ponto, ate: Ponto): Lance[] {
  const n = Math.max(1, Math.round(Math.hypot(ate[0] - de[0], ate[1] - de[1]) / (ENTRE_POSTINHOS * c.g)))
  const em = (t: number): Ponto => [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t]
  return Array.from({ length: n }, (_, i) => ({ de: em(i / n), ate: em((i + 1) / n) }))
}

/** A sombra do corrimão: firme, para se ler solta do pé, em duas linhas e com os balaústres no meio. */
const SOMBRA_DO_CORRIMAO = { suave: 1.9, forca: 0.3 } as const

/** Um balaústre: o topo entre as duas ripas, quadrado ou torneado, e a sombra dele, presa ao pé (é por ela que a 3/4 o põe em pé). */
function porBalaustre(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, x: number, y: number, rumo: number, sem: number, torneado: boolean): void {
  const r = BALAUSTRE * c.g
  const forma = torneado ? elipse(x, y, r * 1.08, r * 1.08) : levada(caixa(-r, -r * 1.05, r, r * 1.05, 0.5), { x, y, ang: rumo })
  cena.sombras.push({ forma, z: ALTURA_DO_CORRIMAO * c.g, suave: 0.9, forca: 0.24 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.escada[2] }, { bisel: torneado ? r * 0.9 : 0.9, contorno: 0.28, tom: 0.9 + 0.12 * hash(sem, 1, 701), semente: sem % 97 }))
}

/** O que muda de um lance para o outro: os balaústres que faltam (pela ordem) e se são torneados. */
export interface JeitoDoLance {
  readonly faltam?: readonly number[]
  readonly torneados?: boolean
}

/** Os balaústres de um lance, por igual entre os dois postinhos. */
export function porBalaustres(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, lance: Lance, semente: number, jeito: JeitoDoLance = {}): void {
  const [dx, dy] = [lance.ate[0] - lance.de[0], lance.ate[1] - lance.de[1]]
  const comprimento = Math.hypot(dx, dy)
  const livre = comprimento - POSTINHO * c.g
  const n = Math.max(1, Math.round(livre / (ENTRE_BALAUSTRES * c.g)) - 1)
  for (let i = 0; i < n; i += 1) {
    if (jeito.faltam?.includes(i) === true) continue
    const t = ((POSTINHO * c.g) / 2 + (livre * (i + 1)) / (n + 1)) / comprimento
    porBalaustre(c, cena, tons, lance.de[0] + dx * t, lance.de[1] + dy * t, Math.atan2(dy, dx), semente + i, jeito.torneados === true)
  }
}

/** As ripas são o mais claro da grade: é por elas que se vê onde o piso acaba. */
export const CLARO_DA_RIPA = 0.72

/** Uma ripa do corrimão, no ar: `lado` = -1 ou 1, de que lado da grade ela corre. */
export function porRipa(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, lance: Lance, lado: number, sem: number): void {
  const rumo = rumoDo(lance)
  const [fx, fy] = [-Math.sin(rumo) * FORA * c.g * lado, Math.cos(rumo) * FORA * c.g * lado]
  porViga(c, cena, tons, { de: [lance.de[0] + fx, lance.de[1] + fy], ate: [lance.ate[0] + fx, lance.ate[1] + fy], larg: RIPA * c.g, z: ALTURA_DO_CORRIMAO * c.g, noAr: true, sombra: SOMBRA_DO_CORRIMAO, sem, claro: CLARO_DA_RIPA })
}

/** O fundo do vão: a sombra de baixo da grade, para o piso claro não se misturar com as ripas. */
export function sombraDoVao(cena: Cena, c: ContextoDoMovel, lance: Lance): void {
  cena.sombras.push({ forma: barra(lance.de[0], lance.de[1], lance.ate[0], lance.ate[1], 2 * FORA * c.g), z: 0, suave: 1.6, forca: 0.3 })
}

/** O postinho: a tampa em pirâmide, com a aba e as quatro águas no tom que a luz dá. */
export function porPostinho(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, [x0, y0]: Ponto, ang: number, sem: number): void {
  const a = (POSTINHO * c.g) / 2
  const forma = levada(caixa(-a, -a, a, a, 1.1), { x: x0, y: y0, ang })
  const luz = luzDoObjeto(c)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const tomDaFace = (nx: number, ny: number): number => 1.95 + 1.75 * ((nx * co - ny * si) * luz[0] + (nx * si + ny * co) * luz[1])
  const faces = [tomDaFace(1, 0), tomDaFace(-1, 0), tomDaFace(0, 1), tomDaFace(0, -1)]
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = (x - x0) * co + (y - y0) * si
    const v = -(x - x0) * si + (y - y0) * co
    const [au, av] = [Math.abs(u), Math.abs(v)]
    const daBeira = a - Math.max(au, av)
    const face = (v > 0 ? faces[2] : faces[3]) + ((u > 0 ? faces[0] : faces[1]) - (v > 0 ? faces[2] : faces[3])) * passoSuave(-0.4, 0.4, au - av)
    // A aba da tampa, plana, a linha onde a pirâmide começa e o bico gasto.
    const naAba = passoSuave(1.7, 1.2, daBeira)
    const noBico = passoSuave(a - 1.9, a - 1, daBeira)
    let tom = face + 0.7 * ruido((au > av ? v : u) * 0.5 + sem, daBeira * 0.3)
    tom += (2.5 - tom) * naAba
    tom -= 0.9 * Math.max(0, 1 - Math.abs(daBeira - 1.75) / 0.55)
    tom += (3.7 - tom) * noBico
    porDegrau(s, tons.escada, tom)
  }
  cena.sombras.push(contato(forma, 0.34), { forma, z: ALTURA_DO_POSTINHO * c.g })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.escada[2] }, { textura, bisel: 0.8, contorno: 0.24, semente: sem % 97, projeta: { dist: 1.6, forca: 0.42, suave: 0.9 } }))
}

/** A grade inteira por um caminho de cantos retos: um postinho em cada canto e em cada divisa. */
export function porGrade(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, caminho: readonly Ponto[]): void {
  const lances = caminho.slice(1).flatMap((ate, i) => lancesDe(c, caminho[i], ate))
  lances.forEach((lance, i) => {
    sombraDoVao(cena, c, lance)
    porBalaustres(c, cena, tons, lance, 31 + i * 40)
    porRipa(c, cena, tons, lance, -1, 3 + i * 5)
    porRipa(c, cena, tons, lance, 1, 4 + i * 5)
  })
  const postinhos = [lances[0].de, ...lances.map((l) => l.ate)]
  postinhos.forEach((p, i) => porPostinho(c, cena, tons, p, rumoDo(lances[Math.max(0, i - 1)]) + (hash(i, 3, 702) - 0.5) * 0.05, 61 + i * 7))
}

/** Onde ficam os postinhos das pontas, na pegada deitada. */
export const pontasDaGrade = (c: ContextoDoMovel): readonly [Ponto, Ponto] => {
  const beira = c.hw - (POSTINHO * c.g) / 2 - 0.6
  return [[-beira, 0], [beira, 0]]
}

/** A grade reta. */
export const montarGuardaCorpoDeMadeira: MontarMovel = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  porGrade(c, cena, tonsDaCerca(c.m.madeira), pontasDaGrade(c))
})
