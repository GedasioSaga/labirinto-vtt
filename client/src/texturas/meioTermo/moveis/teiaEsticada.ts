/**
 * FIOS DE TEIA ESTICADOS (22/12/2026): um feixe de seda que atravessa o corredor de uma parede à outra, visto de cima.
 * Como lê a 25% de zoom: um pedaço de teia aberto numa parede, um tufo branco na outra e os fios claros entre os dois.
 *
 * Numa parede os fios abrem em LEQUE, com quatro voltas ligando um ao outro: é esse pedaço de roda que diz "aranha", e
 * não "corda de varal". Seguram o leque duas AMARRAS, do fio de fora até a parede. Dele o feixe afunila até o NÓ da
 * outra parede; dois fios se colam num X no caminho, uns se emendam no vizinho antes de chegar, e os dois de fora vão
 * direto à parede: com todos saindo do nó, a silhueta fechava em peixe. Cada nó se agarra na parede por RAÍZES curtas,
 * com véu de pó entre elas, a parte mais pesada da peça.
 *
 * Os fios são RETOS, com um cotovelo onde outro fio puxa. Curvos, num fuso liso, o feixe lia como rede de dormir.
 *
 * O feixe corre pelo lado maior da pegada. Esticado, ele não engrossa: o fio, as raízes e o leque guardam o tamanho, e só
 * o meio cresce; acima de 3,9 casas há leque nas duas paredes. Mais largo, ganha fios (de 5 a 12). É rente, sem altura,
 * e fica por cima dos móveis e dos casulos: não é objeto de chão. Sem material no painel.
 */
import { hash } from '../../ruido'
import { ESCURO_DA_SEDA, fioFrouxo, formaDaTrama, pingo, pontaSolta, SEDA, tecerTrama, texturaDaTrama, type FioDeTeia } from './apoioDasTeias'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { poligono, type Ponto } from './formas'
import { ruido, type Cena } from './motor'

/** O comprimento das raízes, do nó à parede, e até onde elas se espalham na parede (px, do nó para cada lado). */
const RAIZ = 11
const RAIZES: readonly number[] = [-17, -9.4, -4.6, 1.4, 6, 14.6]
/** Onde fica o nó de cada parede, em frações da largura da peça: fora do meio, para o feixe sair enviesado. */
const DESVIO_DOS_NOS: Ponto = [-0.1, 0.09]
/** O comprimento do leque de cada ponta (px), e o quanto do vão ele pode tomar numa peça curta. */
const LEQUE = 44
const LEQUE_NO_MAXIMO = 0.42
/** O que sobra entre o fio mais aberto e a beira da pegada (px). */
const FOLGA = 2.4
const FIOS_NO_MINIMO = 5
const FIOS_NO_MAXIMO = 12
const FIOS_POR_CASA = 4.4
/** A força do fio junto do nó e no meio do vão. */
const FORCA_NO_NO = 0.92
const FORCA_NO_MEIO = 0.6
/** A altura de cada volta, em frações do fio do nó ao cotovelo; a última passa pelos cotovelos. */
const VOLTAS: readonly number[] = [0.3, 0.5, 0.74, 1]
/** Daqui para cima há leque nas duas paredes. */
const COMPRIDA = 3.9 * G
const VEU_NO_NO = 0.42
const FORCA_DO_RETALHO = 0.18

/** O vão que o feixe atravessa: `L` pelo lado maior da pegada, `H` de través, e o ponto dele na peça. */
export interface Vao {
  readonly L: number
  readonly H: number
  readonly ponto: (u: number, v: number) => Ponto
  /** De volta: o (u, v) de um ponto da peça. */
  readonly noVao: (x: number, y: number) => Ponto
}

export function vaoDaPegada(c: Pick<ContextoDoMovel, 'w' | 'h'>): Vao {
  if (c.w >= c.h) return { L: c.w, H: c.h, ponto: (u, v) => [u, v], noVao: (x, y) => [x, y] }
  return { L: c.h, H: c.w, ponto: (u, v) => [-v, u], noVao: (x, y) => [y, -x] }
}

/** Um fio do feixe, em pontos (u, v) do vão, de um nó ao outro. */
export type FioDoFeixe = readonly Ponto[]

export interface Feixe {
  readonly vao: Vao
  readonly nos: readonly [Ponto, Ponto]
  readonly fios: readonly FioDoFeixe[]
  /** Os cotovelos de cada leque: o da parede do fim e, no corredor comprido, o do começo. */
  readonly leques: readonly (readonly Ponto[])[]
  /** Onde os dois fios em X se colaram. */
  readonly cruzamento: Ponto
}

export function nosDoVao({ L, H }: Vao): readonly [Ponto, Ponto] {
  return [[-L / 2 + RAIZ, DESVIO_DOS_NOS[0] * H], [L / 2 - RAIZ, DESVIO_DOS_NOS[1] * H]]
}

/** O leque de uma ponta: o cotovelo de cada fio, onde a volta de fora o puxa. Abrem por igual em ÂNGULO. */
function abrirLeque(vao: Vao, no: Ponto, raio: number, quantos: number, semente: number): Ponto[] {
  const lado = Math.sign(no[0])
  // O fio de fora chega à beira da pegada de cada lado; o nó fora do meio deixa um lado mais aberto.
  const ate = (beira: number): number => Math.asin(Math.min(0.94, Math.max(0.2, (vao.H / 2 - FOLGA - beira * no[1]) / raio)))
  const [cima, baixo] = [-ate(-1), ate(1)]
  return Array.from({ length: quantos }, (_, i): Ponto => {
    const naBeira = i === 0 || i === quantos - 1
    const angulo = cima + (baixo - cima) * ((i + (naBeira ? 0 : (hash(i, 1, semente) - 0.5) * 0.6)) / (quantos - 1))
    const longe = raio * (naBeira ? 1 : 0.9 + 0.2 * hash(i, 2, semente))
    return [no[0] - lado * Math.cos(angulo) * longe, no[1] + Math.sin(angulo) * longe]
  })
}

/** Uma linha de cotovelo em cotovelo, em pontos a cada 7 px, com um tremido de fio de verdade. */
function esticar(cantos: readonly Ponto[], semente: number): Ponto[] {
  const pontos: Ponto[] = [cantos[0]]
  for (let i = 1; i < cantos.length; i += 1) {
    const [a, b] = [cantos[i - 1], cantos[i]]
    const passos = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7))
    for (let k = 1; k <= passos; k += 1) {
      const t = k / passos
      const u = a[0] + (b[0] - a[0]) * t
      pontos.push([u, a[1] + (b[1] - a[1]) * t + (k === passos ? 0 : ruido(u * 0.07 + semente * 9.1, 4.7) * 1.2)])
    }
  }
  return pontos
}

/** Quem não chega ao outro nó: o fio, o vizinho em que ele se emenda e a que altura do vizinho. */
const EMENDAS: readonly (readonly [number, number, number])[] = [[2, 3, 0.42], [6, 5, 0.3], [8, 7, 0.52]]

/** Os fios de um nó ao outro: abrem no leque de uma parede (nas duas, no corredor comprido) e afunilam até o outro nó. */
export function abrirFeixe(vao: Vao): Feixe {
  const { L, H } = vao
  const nos = nosDoVao(vao)
  const [a, b] = nos
  const quantos = Math.min(FIOS_NO_MAXIMO, Math.max(FIOS_NO_MINIMO, Math.round(FIOS_NO_MINIMO + (H / G) * FIOS_POR_CASA)))
  const raio = Math.min(LEQUE, (b[0] - a[0]) * LEQUE_NO_MAXIMO)
  const fim = abrirLeque(vao, b, raio, quantos, 2210)
  const comeco = L > COMPRIDA ? abrirLeque(vao, a, raio * 0.84, quantos, 2211) : null
  // Dois fios se cruzam e ficaram COLADOS no cruzamento: é ele quem faz o cotovelo dos dois.
  const par = [1, Math.min(quantos - 2, 4)]
  const de = (i: number): Ponto => (comeco === null ? a : comeco[i === par[0] ? par[1] : i === par[1] ? par[0] : i])
  const x = de(par[0])[0] + (fim[par[0]][0] - de(par[0])[0]) * 0.46
  const cruzamento: Ponto = [x, (a[1] + (fim[par[0]][1] + fim[par[1]][1]) / 2) / 2]
  // Os dois de fora não passam pelo nó: vão direto à parede. Com todos saindo dele, o feixe fechava em silhueta de peixe.
  const soltos = new Map<number, Ponto>([[0, [-L / 2 + 0.4, a[1] - H * 0.29]], [quantos - 1, [-L / 2 + 0.4, a[1] + H * 0.4]]])
  const fios = fim.map((cotovelo, i) => {
    const naParede = comeco === null ? soltos.get(i) : undefined
    const caminho: Ponto[] = par.includes(i) ? [de(i), cruzamento, cotovelo] : [naParede ?? de(i), cotovelo]
    return esticar(comeco === null ? [...caminho, b] : [a, ...caminho, b], i)
  })
  for (const [i, vizinho, altura] of comeco === null ? EMENDAS : []) {
    if (i >= quantos || vizinho >= quantos) continue
    const u = a[0] + (fim[i][0] - a[0]) * altura
    fios[i] = esticar([[u, noFio(fios[vizinho], u)], fim[i], b], i)
  }
  return { vao, nos, fios, leques: comeco === null ? [fim] : [fim, comeco], cruzamento }
}

/** Onde o fio passa no `u` pedido. */
export function noFio(fio: FioDoFeixe, u: number): number {
  let i = 1
  while (i < fio.length - 1 && fio[i][0] < u) i += 1
  const [u0, v0] = fio[i - 1]
  const [u1, v1] = fio[i]
  return v0 + (v1 - v0) * Math.min(1, Math.max(0, (u - u0) / (u1 - u0 || 1)))
}

/** Onde cada raiz do nó pega na parede. */
function pontasDaRaiz(vao: Vao, [nu, nv]: Ponto): Ponto[] {
  const beira = Math.sign(nu) * (vao.L / 2 - 0.3)
  return RAIZES.map((r): Ponto => [beira, Math.min(vao.H / 2 - 0.8, Math.max(-vao.H / 2 + 0.8, nv + r))])
}

/** As raízes do nó na parede: um leque curto, com duas voltas frouxas. */
export function raizes(vao: Vao, [nu, nv]: Ponto): FioDeTeia[] {
  const lado = Math.sign(nu)
  const pontas = pontasDaRaiz(vao, [nu, nv])
  const fios = pontas.map(([u, v]): FioDeTeia => ({ pontos: [vao.ponto(nu, nv), vao.ponto(u, v)], meia: (t) => 0.8 - 0.36 * t, forca: FORCA_NO_NO }))
  for (const [altura, forca] of [[0.42, 0.8], [0.74, 0.66]] as const) {
    for (let i = 1; i < pontas.length; i += 1) {
      const em = (q: Ponto): Ponto => [nu + (q[0] - nu) * altura, nv + (q[1] - nv) * altura]
      fios.push({ pontos: fioFrouxo(em(pontas[i - 1]), em(pontas[i]), -lado * 1.2 * altura, 0, 4).map(([u, v]) => vao.ponto(u, v)), meia: 0.36, forca })
    }
  }
  return fios
}

/** O que o tempo, ou alguém passando, fez na roda. */
interface Estrago {
  /** A chance de cada volta ter partido: fica o começo dela, pendurado. */
  readonly rompidas: number
  /** A amarra de cima rompeu no meio: fica o toco enrolado, e as voltas presas nela se foram. */
  readonly semAmarra?: true
}

/**
 * O pedaço de roda de uma ponta: as voltas de um fio ao vizinho, com a barriga virada para o nó, e as duas AMARRAS, os
 * fios que vão do cotovelo de fora até a parede. São elas que seguram o leque aberto.
 */
export function roda(vao: Vao, no: Ponto, cotovelos: readonly Ponto[], semente: number, { rompidas, semAmarra }: Estrago): FioDeTeia[] {
  const lado = Math.sign(no[0])
  const beira = lado * (vao.L / 2 - 0.3)
  const fora = vao.H / 2 - 0.9
  const amarras = [[cotovelos[0], [beira, -fora]], [cotovelos[cotovelos.length - 1], [beira, fora]]] as const
  const fios = amarras.map(([de, ate], n): FioDeTeia => {
    const [a, b] = [vao.ponto(de[0], de[1]), vao.ponto(ate[0], ate[1])]
    if (n > 0 || semAmarra !== true) return { pontos: [a, b], meia: 0.5, forca: (t) => 0.66 + 0.24 * t }
    const meio: Ponto = [a[0] + (b[0] - a[0]) * 0.4, a[1] + (b[1] - a[1]) * 0.4]
    return { pontos: [a, ...pontaSolta(meio, Math.atan2(b[1] - a[1], b[0] - a[0]), 9, 3.4 * lado)], meia: 0.48, forca: (t) => 0.8 - 0.16 * t }
  })
  const emRaio = (q: Ponto, altura: number): Ponto => [no[0] + (q[0] - no[0]) * altura, no[1] + (q[1] - no[1]) * altura]
  // Junto da parede, voltas da amarra à raiz de fora: sem elas o nó e as raízes liam como rabo de peixe.
  const raiz = pontasDaRaiz(vao, no)
  for (const [n, [de, ate]] of amarras.entries()) {
    const deFora = raiz[n === 0 ? 0 : raiz.length - 1]
    if (Math.abs(ate[1] - deFora[1]) < 4 || (n === 0 && semAmarra === true)) continue
    for (const [naAmarra, naRaiz] of [[0.42, 0.3], [0.66, 0.6], [0.86, 0.88]]) {
      const p: Ponto = [de[0] + (ate[0] - de[0]) * naAmarra, de[1] + (ate[1] - de[1]) * naAmarra]
      const q = emRaio(deFora, naRaiz)
      fios.push({ pontos: fioFrouxo(p, q, lado * 1.4, (no[1] - p[1]) * 0.1, 5).map(([u, v]) => vao.ponto(u, v)), meia: 0.38, forca: 0.68 }, pingo(...vao.ponto(p[0], p[1]), 0.7, 0.76))
    }
  }
  VOLTAS.forEach((volta, k) => {
    const cruza = cotovelos.map((q, i) => emRaio(q, volta + (volta === 1 ? 0 : (hash(i, k, semente) - 0.5) * 0.07)))
    for (let i = 1; i < cruza.length; i += 1) {
      const [p, q] = [cruza[i - 1], cruza[i]]
      const largo = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (largo < 1.2) continue
      if (hash(i, k, semente + 1) < rompidas) {
        fios.push({ pontos: pontaSolta(vao.ponto(p[0], p[1]), hash(i, k, semente + 2) * Math.PI * 2, 2.4 + largo * 0.3, 2, 5), meia: 0.36, forca: 0.66 })
        continue
      }
      const meio: Ponto = [(p[0] + q[0]) / 2 - no[0], (p[1] + q[1]) / 2 - no[1]]
      const ate = Math.hypot(meio[0], meio[1]) || 1
      const barriga = -Math.min(3.4, 0.5 + largo * 0.24)
      fios.push({ pontos: fioFrouxo(p, q, (meio[0] / ate) * barriga, (meio[1] / ate) * barriga, 5).map(([u, v]) => vao.ponto(u, v)), meia: 0.4, forca: 0.76 }, pingo(...vao.ponto(q[0], q[1]), 0.76, 0.82))
    }
    // Entre a amarra e o fio de fora, só nas voltas de fora.
    if (volta < 0.6) return
    for (const [de, ate] of semAmarra === true ? amarras.slice(1) : amarras) {
      const p = emRaio(de, volta * 0.8)
      const t = 0.3 + (1 - volta) * 0.9
      const q: Ponto = [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t]
      fios.push({ pontos: fioFrouxo(p, q, -lado * 0.9, 0, 4).map(([u, v]) => vao.ponto(u, v)), meia: 0.36, forca: 0.62 })
    }
  })
  return fios
}

/** As pontes: fios curtos e enviesados de um fio do feixe ao vizinho, no meio do vão. */
function pontes(feixe: Feixe, quantas: number): FioDeTeia[] {
  const { vao, nos, fios } = feixe
  const [comeco, vaoLivre] = [nos[0][0] + 38, nos[1][0] - nos[0][0] - 84]
  if (vaoLivre < 20) return []
  return Array.from({ length: quantas }, (_, k): FioDeTeia => {
    const u = comeco + vaoLivre * ((k + 0.15 + 0.6 * hash(k, 1, 2240)) / quantas)
    const ate = u + (hash(k, 3, 2240) < 0.5 ? -1 : 1) * (9 + 9 * hash(k, 4, 2240))
    const ordem = fios.filter((fio) => fio[0][0] < Math.min(u, ate)).sort((a, b) => noFio(a, u) - noFio(b, u))
    const i = Math.floor(hash(k, 2, 2240) * (ordem.length - 1))
    return { pontos: [vao.ponto(u, noFio(ordem[i], u)), vao.ponto(ate, noFio(ordem[i + 1], ate))], meia: 0.36, forca: 0.56 }
  })
}

/** O véu de pó: cheio nas raízes e no começo do leque, some onde os fios se afastam. */
export function veuDoFeixe({ vao, nos, fios }: Feixe): (x: number, y: number) => number {
  // A beira de cima e a de baixo do feixe, de px em px: procurar em todos os fios a cada ponto dobrava o peso.
  const quantos = Math.ceil(vao.L) + 1
  const beiras = Array.from({ length: quantos }, (_, k): Ponto => {
    const u = k - vao.L / 2
    const onde = fios.filter((fio) => fio[0][0] <= u + 1 && (u > 0 || fio[0][0] >= nos[0][0])).map((fio) => noFio(fio, u))
    return [Math.min(...onde), Math.max(...onde)]
  })
  const alcance = LEQUE * 0.7
  return (x, y) => {
    const [u, v] = vao.noVao(x, y)
    const no = u < 0 ? nos[0] : nos[1]
    const longe = Math.abs(no[0]) - Math.abs(u)
    if (longe > alcance) return 0
    const mancha = Math.min(1, Math.max(0, 0.66 + ruido(x * 0.13 + 5, y * 0.13 + 2) * 1.6))
    if (longe < 0) {
      const meia = 1.4 + (-longe / RAIZ) * 12
      return VEU_NO_NO * mancha * Math.max(0, 1 - Math.max(0, Math.abs(v - no[1]) - meia) / 1.4)
    }
    const [menor, maior] = beiras[Math.min(quantos - 1, Math.max(0, Math.round(u + vao.L / 2)))]
    const dentro = Math.min(1, Math.max(0, Math.min(v - menor, maior - v) / 1.4 + 0.5))
    return VEU_NO_NO * mancha * dentro * (1 - longe / alcance) ** 1.6
  }
}

/** A força do fio: cheia nos dois nós, menor no meio do vão. */
export function forcaDoFeixe(t: number): number {
  return FORCA_NO_MEIO + (FORCA_NO_NO - FORCA_NO_MEIO) * Math.abs(2 * t - 1) ** 2.2
}

/** Um fio em cada quatro é mestre, mais grosso; junto do nó todos engrossam, e na emenda com o vizinho não. */
export function meiaDoFeixe(i: number, saiDoNo: boolean): (t: number) => number {
  const grosso = i % 4 === 1 ? 0.64 : i % 4 === 3 ? 0.36 : 0.46
  return (t) => grosso + (t > 0.5 || saiDoNo ? 0.3 * Math.abs(2 * t - 1) ** 6 : 0)
}

/** Os vãos da roda fechados por um retalho de pó: [o fio, a volta de dentro]. */
const RETALHOS: readonly (readonly [number, number])[] = [[2, 1], [4, 0], [5, 2], [7, 1]]

export function retalhos(vao: Vao, no: Ponto, cotovelos: readonly Ponto[]): Ponto[][] {
  const em = (i: number, altura: number): Ponto => vao.ponto(no[0] + (cotovelos[i][0] - no[0]) * altura, no[1] + (cotovelos[i][1] - no[1]) * altura)
  return RETALHOS.filter(([i]) => i + 1 < cotovelos.length).map(([i, k]) => [em(i, VOLTAS[k]), em(i, VOLTAS[k + 1]), em(i + 1, VOLTAS[k + 1]), em(i + 1, VOLTAS[k])])
}

/** Põe na cena os fios, com o véu do feixe por baixo. */
export function porTeia(c: ContextoDoMovel, cena: Cena, fios: readonly FioDeTeia[], veu: (x: number, y: number) => number, tomDoVeu?: (x: number, y: number) => number): void {
  const trama = tecerTrama(fios)
  cena.corDoPiso = ESCURO_DA_SEDA
  cena.partes.push(c.peca(formaDaTrama(trama, [-c.hw, -c.hh, c.hw, c.hh], veu), SEDA, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDaTrama({ trama, veu, tomDoVeu, giro: c.giro }), semente: 1 }))
}

/** O nó: a seda enrolada onde o feixe sai das raízes. */
export function no(vao: Vao, [u, v]: Ponto): FioDeTeia {
  const lado = Math.sign(u)
  return { pontos: [vao.ponto(u + lado * 1.4, v), vao.ponto(u - lado * 1.8, v)], meia: 1.9, forca: FORCA_NO_NO }
}

/** O fio do feixe pronto para a trama. */
export function fioInteiro({ vao, nos }: Feixe, fio: FioDoFeixe, i: number): FioDeTeia {
  return { pontos: fio.map(([u, v]) => vao.ponto(u, v)), meia: meiaDoFeixe(i, fio[0][0] <= nos[0][0]), forca: forcaDoFeixe }
}

/** Os retalhos de pó da roda, por baixo dos fios. */
export function porRetalhos(c: ContextoDoMovel, cena: Cena, { vao, nos, leques }: Feixe): void {
  for (const [k, cotovelos] of leques.entries()) {
    for (const [i, pontos] of retalhos(vao, nos[1 - k], cotovelos).entries()) cena.partes.push(c.peca(poligono(pontos), SEDA, { bisel: 0, contorno: 0, alfa: FORCA_DO_RETALHO, suave: 0.8, semente: 2 + i }))
  }
}

export const montarTeiaEsticada: MontarMovel = (c, cena) => {
  const vao = vaoDaPegada(c)
  const feixe = abrirFeixe(vao)
  const fios = [
    ...feixe.nos.flatMap((q) => [...raizes(vao, q), no(vao, q)]),
    ...feixe.fios.map((fio, i) => fioInteiro(feixe, fio, i)),
    ...feixe.leques.flatMap((cotovelos, k) => roda(vao, feixe.nos[1 - k], cotovelos, 2220 + k * 5, { rompidas: 0.07 })),
    pingo(...vao.ponto(feixe.cruzamento[0], feixe.cruzamento[1]), 1, 0.8),
    ...pontes(feixe, Math.round(vao.L / G)),
  ]
  porRetalhos(c, cena, feixe)
  porTeia(c, cena, fios, veuDoFeixe(feixe))
}
