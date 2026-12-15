/**
 * TORNEADO EM DUAS VISTAS (14/12/2026): a conta comum do canhão de muralha (`canhaoDeMuralha.ts`) e do canhão de casamata
 * (`canhaoDeCasamata.ts`). Não é um objeto: não tem registro nem ficha.
 *
 * O TORNEADO. Tudo o que sai de um torno (o cano que afina, o anel, a roda, o pino, o assento) é uma fila de TRONCOS DE
 * CONE em volta de um EIXO no espaço. `tubosEmDuasVistas.ts` trata do cano deitado de grossura igual; aqui o eixo aponta
 * para qualquer lado, também para cima, e o raio muda ao comprido. Cada vista é um OLHAR: o ponto a `z` px do chão
 * aparece no lugar dele de cima (olhar 0) e `z` px mais para cima na 3/4 (olhar 1).
 *  - `tronco` é a silhueta na tela: as seções das duas pontas e as duas retas que as abraçam;
 *  - `olharOTronco` acha, para cada ponto da tela, o ponto da superfície que aparece ali (o lado ou a face da ponta);
 *  - `tomDoTorno` pinta a faixa clara comprida, a barriga no escuro e o fio de luz devolvida, nos quatro giros;
 *  - a sombra de um anel na parte mais fina é achada seguindo a luz de volta até o disco dele.
 *
 * AS CAIXAS (a prancha, a chapa, o bloco) têm duas faces que se veem: o tampo e, na 3/4, a que olha para quem vê. AS
 * CHAPAS inclinadas (o escudo) são faces planas soltas no espaço, dadas pelos cantos: `porAFace`.
 *
 * Tudo é feito na tela, com a planta já girada: quem entrega as duas vistas ao programa é `montarNasDuasVistas`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, CALOR_DE_ARDOSIA, CALOR_DE_PALHA, escorrido, FERRUGEM, luzDeTraves, modulo, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { por, type Bancada } from './domoBlindado'
import { caixa, capsula, elipse, elipseGirada, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Peca, type Projecao } from './motor'
import { LOMBO_CLARO, LUZ, uniaoDe, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- o espaço ----------

/** Um ponto ou um rumo no espaço: x e y na planta (como na tela) e z para cima, a contar do chão. */
export type Vetor = readonly [number, number, number]

export function escalar(a: Vetor, b: Vetor): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/** Onde um ponto do espaço aparece na tela. */
export function aparece(olhar: Olhar, p: Vetor): Ponto {
  return [p[0], p[1] - olhar * p[2]]
}

/** O referencial da peça na planta: o rumo da boca na tela e quanto o conjunto andou nesse rumo. */
export interface Planta {
  readonly ux: number
  readonly uy: number
  readonly anda: number
}

/** A bancada de uma vista com o referencial da peça: `ao` = para a boca e `a` = de través, a contar do meio da pegada. */
export interface Praca extends Bancada, Planta {
  readonly olhar: Olhar
}

/** O ponto da peça (`ao`, `a`, `z`) no espaço. */
export function lugar(q: Planta, ao: number, a: number, z: number): Vetor {
  const s = ao + q.anda
  return [q.ux * s - q.uy * a, q.uy * s + q.ux * a, z]
}

/** Se o cano está de través na tela, e para que lado do `a` fica então o sul dela. */
export function ladosDaTela(q: Planta): { readonly deTraves: boolean; readonly sul: 1 | -1 } {
  return { deTraves: Math.abs(q.ux) > 0.5, sul: q.ux < 0 ? -1 : 1 }
}

/** O rumo da peça (`ao`, `a`, `z`) no espaço. */
export function rumo(q: Planta, ao: number, a: number, z: number): Vetor {
  return [q.ux * ao - q.uy * a, q.uy * ao + q.ux * a, z]
}

// ---------- o eixo ----------

/** Um eixo no espaço e o referencial dele: `F` para a frente, `L` de través (sempre deitado) e `U` para cima. */
export interface Eixo {
  readonly olhar: Olhar
  /** O ponto de onde se conta o comprimento. */
  readonly de: Vetor
  readonly F: Vetor
  readonly L: Vetor
  readonly U: Vetor
  /** Quanto o olhar anda em cada um dos três a cada px de altura. `D[0] > 0`: a ponta da frente está virada para quem vê. */
  readonly D: Vetor
  /** A luz do motor nos três. */
  readonly luz: Vetor
}

export function novoEixo(olhar: Olhar, de: Vetor, para: Vetor): Eixo {
  const n = Math.hypot(...para)
  const F: Vetor = [para[0] / n, para[1] / n, para[2] / n]
  const h = modulo(F[0], F[1])
  const L: Vetor = h > 1e-6 ? [-F[1] / h, F[0] / h, 0] : [1, 0, 0]
  const U: Vetor = [F[1] * L[2] - F[2] * L[1], F[2] * L[0] - F[0] * L[2], F[0] * L[1] - F[1] * L[0]]
  const paraQuemVe: Vetor = [0, olhar, 1]
  return { olhar, de, F, L, U, D: [escalar(paraQuemVe, F), escalar(paraQuemVe, L), escalar(paraQuemVe, U)], luz: [escalar(LUZ, F), escalar(LUZ, L), escalar(LUZ, U)] }
}

/** O ponto a `s` px ao comprido do eixo, `l` de través e `u` para cima dele. */
export function noEspaco({ de, F, L, U }: Eixo, s: number, l: number, u: number): Vetor {
  return [de[0] + F[0] * s + L[0] * l + U[0] * u, de[1] + F[1] * s + L[1] * l + U[1] * u, de[2] + F[2] * s + L[2] * l + U[2] * u]
}

export function doEixoNaTela(e: Eixo, s: number, l = 0, u = 0): Ponto {
  return aparece(e.olhar, noEspaco(e, s, l, u))
}

/** Meia largura (por px de raio) abaixo da qual uma seção está de perfil: ela vira um risco. */
const DE_PERFIL = 0.03

/** Os semieixos, por px de raio, e o giro da elipse em que uma seção do eixo aparece. */
function elipseDaSecao(e: Eixo): { maior: number; menor: number; giro: number } {
  const [lx, ly] = aparece(e.olhar, e.L)
  const [ux, uy] = aparece(e.olhar, e.U)
  const [a, b, c] = [lx * lx + ux * ux, lx * ly + ux * uy, ly * ly + uy * uy]
  const media = (a + c) / 2
  const dif = modulo((a - c) / 2, b)
  return { maior: Math.sqrt(media + dif), menor: Math.sqrt(Math.max(0, media - dif)), giro: 0.5 * Math.atan2(2 * b, a - c) }
}

/**
 * A distância `d` acertada do lado de fora: nenhuma forma passa da própria caixa. Quase de perfil a conta da elipse dá a
 * ponta muito mais perto do que ela está, e a sombra da peça saía em listras.
 */
function aoMenosDaCaixa(d: number, [x0, y0, x1, y1]: Caixa, x: number, y: number): number {
  if (d <= 0) return d
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0
  const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0
  return Math.max(d, dx === 0 ? dy : dy === 0 ? dx : modulo(dx, dy))
}

/** O disco de raio `raio` em volta do eixo, a `s` px, na tela; `null` quando está de perfil. */
export function secao(e: Eixo, s: number, raio: number): Forma | null {
  const { maior, menor, giro } = elipseDaSecao(e)
  if (menor < DE_PERFIL) return null
  const [cx, cy] = doEixoNaTela(e, s)
  const { b, d } = elipseGirada(cx, cy, maior * raio, menor * raio, giro)
  return { b, d: (x, y) => aoMenosDaCaixa(d(x, y), b, x, y) }
}

/** A silhueta, na tela, do tronco de cone entre `s0` (raio `r0`) e `s1` (raio `r1`). */
export function tronco(e: Eixo, s0: number, s1: number, r0: number, r1: number): Forma {
  const [lx, ly] = aparece(e.olhar, e.L)
  const [ux, uy] = aparece(e.olhar, e.U)
  const [cx, cy] = doEixoNaTela(e, s0)
  const [fim, fimY] = doEixoNaTela(e, s1)
  const [fx, fy] = [fim - cx, fimY - cy]
  const det = lx * uy - ly * ux
  if (Math.abs(det) < DE_PERFIL) {
    const { maior, giro } = elipseDaSecao(e)
    const [ex, ey] = [Math.cos(giro) * maior, Math.sin(giro) * maior]
    return poligono([[cx + ex * r0, cy + ey * r0], [fim + ex * r1, fimY + ey * r1], [fim - ex * r1, fimY - ey * r1], [cx - ex * r0, cy - ey * r0]])
  }
  // No plano da seção as duas pontas são círculos, e a silhueta é a dos dois com as retas que os abraçam. A distância é
  // achada lá e corrigida por quanto um px daquele rumo vale na tela.
  const [ia, ib, ic, id] = [uy / det, -ux / det, -ly / det, lx / det]
  const [dx, dy] = [ia * fx + ib * fy, ic * fx + id * fy]
  const h = modulo(dx, dy)
  if (h <= Math.abs(r0 - r1) + 1e-6) return secao(e, r0 > r1 ? s0 : s1, Math.max(r0, r1)) ?? elipse(cx, cy, r0, r0)
  const [ex, ey] = [dx / h, dy / h]
  const sb = (r0 - r1) / h
  const cb = Math.sqrt(1 - sb * sb)
  const naTela = (nx: number, ny: number): number => modulo(ia * nx + ic * ny, ib * nx + id * ny)
  const [gMais, gMenos] = [naTela(ex * sb - ey * cb, ey * sb + ex * cb), naTela(ex * sb + ey * cb, ey * sb - ex * cb)]
  const doDisco = (qx: number, qy: number, r: number): number => {
    const m = modulo(qx, qy)
    return m < 1e-6 ? -r : ((m - r) * m) / naTela(qx, qy)
  }
  const [mx, my] = [modulo(lx, ux), modulo(ly, uy)]
  const b: Caixa = [Math.min(cx - mx * r0, fim - mx * r1), Math.min(cy - my * r0, fimY - my * r1), Math.max(cx + mx * r0, fim + mx * r1), Math.max(cy + my * r0, fimY + my * r1)]
  return {
    b,
    d(x, y) {
      const px = x - cx
      const py = y - cy
      const qx = ia * px + ib * py
      const qy = ic * px + id * py
      const ao = qx * ex + qy * ey
      const deLado = qy * ex - qx * ey
      const aoLado = deLado < 0 ? -deLado : deLado
      const onde = ao * cb - aoLado * sb
      if (onde < 0) return aoMenosDaCaixa(doDisco(qx, qy, r0), b, x, y)
      if (onde > h * cb) return aoMenosDaCaixa(doDisco(qx - dx, qy - dy, r1), b, x, y)
      return (aoLado * cb + ao * sb - r0) / (deLado < 0 ? gMenos : gMais)
    },
  }
}

// ---------- o ponto que aparece ----------

/**
 * O ponto achado por `olharOTronco` (um só, reescrito a cada ponto): ao comprido, de través, para cima, e se é da face da
 * ponta (1) ou do lado (0). `volta` = o ângulo em volta do eixo, a contar do alto, que `tomDoTorno` escreve.
 */
export const NO_TORNO = { s: 0, l: 0, u: 0, face: 0, volta: 0 }

/** Quanto a ponta tem de estar virada para quem vê para a face dela aparecer. */
const VIRADA = 0.02

/** Prepara o olhar sobre um tronco: a função devolvida escreve em `NO_TORNO` o ponto que aparece em (X, Y). */
export function olharOTronco({ de, F, L, U, D }: Eixo, s0: number, s1: number, r0: number, r1: number): (X: number, Y: number) => void {
  const abre = (r1 - r0) / (s1 - s0)
  const [ds, dl, du] = D
  const A = dl * dl + du * du - abre * abre * ds * ds
  const ponta = ds > 0 ? s1 : s0
  const temFace = Math.abs(ds) > VIRADA
  return (X, Y) => {
    const x = X - de[0]
    const y = Y - de[1]
    const a0 = x * F[0] + y * F[1] - de[2] * F[2]
    const l0 = x * L[0] + y * L[1]
    const u0 = x * U[0] + y * U[1] - de[2] * U[2]
    let t = 0
    let s = ponta
    if (A > 1e-6) {
      const raio = r0 + abre * (a0 - s0)
      const B = l0 * dl + u0 * du - abre * ds * raio
      const disc = B * B - A * (l0 * l0 + u0 * u0 - raio * raio)
      t = ((disc > 0 ? Math.sqrt(disc) : 0) - B) / A
      s = a0 + t * ds
    }
    const naFace = temFace && (A <= 1e-6 || (ds > 0 ? s > s1 : s < s0))
    if (naFace) t = (ponta - a0) / ds
    NO_TORNO.face = naFace ? 1 : 0
    NO_TORNO.s = naFace ? ponta : s < s0 ? s0 : s > s1 ? s1 : s
    NO_TORNO.l = l0 + t * dl
    NO_TORNO.u = u0 + t * du
  }
}

// ---------- a luz ----------

/** Até onde a tabela da luz vai para cada lado da faixa clara (graus). */
const GRAUS = 135
const EM_GRAUS = 180 / Math.PI / GRAUS
/**
 * A luz em volta do torneado, por graus a contar da faixa clara (positivo = para o lado da sombra): a beira da luz no
 * escuro, a faixa comprida, a meia-luz, a barriga e, quase na outra beira, o fio de luz que o chão devolve.
 */
const LUZ_EM_VOLTA = luzDeTraves(
  ([
    [-135, 0], [-80, 0.02], [-66, 0.07], [-50, 0.15], [-30, 0.25], [-17, 0.4], [-9, 0.82], [-2, 1], [5, 0.92], [14, 0.46], [28, 0.27],
    [46, 0.14], [64, 0.05], [84, 0], [95, 0.04], [103, 0.18], [108, 0.23], [113, 0.1], [121, 0.01], [135, 0],
  ] as const).map(([graus, tom]): Ponto => [graus / GRAUS, tom]),
)

/**
 * A luz do torneado em volta deste eixo. A função devolvida lê `NO_TORNO` (e escreve a `volta`); `onda` entorta um nada a
 * faixa clara, em graus: reta de ponta a ponta ela parece plástico.
 */
export function tomDoTorno(e: Eixo): (onda: number) => number {
  const lombo = LOMBO_CLARO[e.olhar]
  const daFaixa = Math.atan2(escalar(lombo, e.L), escalar(lombo, e.U))
  const [, ll, lu] = e.luz
  // Para que lado da volta a luz se afasta.
  const lado = Math.cos(daFaixa) * ll - Math.sin(daFaixa) * lu < 0 ? EM_GRAUS : -EM_GRAUS
  return (onda) => {
    const volta = Math.atan2(NO_TORNO.l, NO_TORNO.u)
    NO_TORNO.volta = volta
    let d = volta - daFaixa
    if (d > Math.PI) d -= Math.PI * 2
    else if (d < -Math.PI) d += Math.PI * 2
    return LUZ_EM_VOLTA(d * lado + onda / GRAUS)
  }
}

/** O tom da face chata da ponta que olha para quem vê, pelo quanto ela olha para a luz. */
function tomDaFace(e: Eixo): number {
  const deFrente = e.D[0] > 0 ? e.luz[0] : -e.luz[0]
  return deFrente > 0 ? 0.24 + 0.4 * deFrente : 0.2 + 0.12 * (1 + deFrente)
}

// ---------- a sombra de uma parte na outra ----------

/** Menos suave que isto (por px de distância), a sombra deixava uma linha clara no corte da 3/4. */
const SUAVE_POR_PX = 0.31

/**
 * A sombra que uma peça faz nas de baixo, a `dist` px. A 3/4 guardada na cena de cima é cortada no alto da pegada, e a
 * sombra da metade de baixo só começa a ser pintada a duas suavidades da beira dela: quanto mais longe cai, mais suave
 * tem de ser.
 */
export function projetada(dist: number, forca: number, suave = 0): Projecao {
  return { dist, forca, suave: Math.max(suave, dist * SUAVE_POR_PX) }
}

// ---------- o torneado ----------

/** Um pedaço do torneado: de onde a onde (px ao comprido) e o raio em cada ponta. */
export interface Gomo {
  readonly de: number
  readonly ate: number
  readonly r0: number
  readonly r1: number
  /** Anel ou cinta: a quina do lado da luz acesa e a outra no escuro. */
  readonly anel?: boolean
  /** Luz somada: a peça mais polida ou mais suja que as outras. */
  readonly tom?: number
  /** A emenda da chapa enrolada, ao comprido: em que ângulo, a contar do alto. */
  readonly costura?: number
}

/** O metal de que o torneado é feito e o uso dele. */
export interface Metal {
  readonly tons: EscalaDeTons
  /** Quanto a faixa clara brilha (1 = aço lavrado). */
  readonly brilho: number
  /** Quanta ferrugem escorre dos anéis (0 a 1). */
  readonly ferrugem: number
  /** A boca queimada: onde ela fica, até onde a fuligem volta pelo lado de fora (px) e a força dela. */
  readonly fogo?: { readonly em: number; readonly alcance: number; readonly forca: number }
  /** Amassados de estilhaço: onde ao comprido, em que ângulo a contar do alto e o raio. */
  readonly mossas?: readonly Mossa[]
}

export type Mossa = readonly [em: number, volta: number, raio: number]

/** Quanto a cor viva de um metal (cobre, latão) perde para o cinza da própria luz: metal velho de muralha, não joia. */
const CINZA_DO_METAL = 0.48

/** Os tons de um metal velho: o ferro entra como é; o cobre e o latão, apagados. */
export function tonsDoMetal(cor: Rgb): EscalaDeTons {
  const maior = Math.max(cor[0], cor[1], cor[2])
  const viva = passoSuave(0.15, 0.55, (maior - Math.min(cor[0], cor[1], cor[2])) / maior)
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velho = (i: 0 | 1 | 2): number => cor[i] + (cinza - cor[i]) * CINZA_DO_METAL * viva
  return tonsDe([velho(0), velho(1), velho(2)])
}

interface Disco {
  readonly em: number
  readonly raio: number
}

const SOMBRA_DO_ANEL = 0.74
/** Borda da sombra do anel (px). */
const PENUMBRA = 0.9

/** A pintura de um pedaço: a luz em volta, a sombra dos anéis vizinhos, a pincelada, a fuligem e a ferrugem. */
function pinturaDoGomo(e: Eixo, g: Gomo, m: Metal, discos: readonly Disco[]): Pintura {
  const ver = olharOTronco(e, g.de, g.ate, g.r0, g.r1)
  const tomDe = tomDoTorno(e)
  const [ls, ll, lu] = e.luz
  const abre = (g.r1 - g.r0) / (g.ate - g.de)
  const daLadeira = ((-abre * ls) / Math.sqrt(1 + abre * abre)) * 0.62 + (g.tom ?? 0)
  const meia = (g.ate - g.de) / 2
  const menor = Math.min(g.r0, g.r1)
  // Só faz sombra aqui o disco mais largo que está do lado de onde a luz vem.
  const fazemSombra = discos.filter((d) => d.raio > menor + 0.3 && (ls < 0 ? d.em <= g.de + 0.01 : d.em >= g.ate - 0.01))
  const daFace = tomDaFace(e)
  const { fogo, brilho } = m
  return (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u } = NO_TORNO
    const r = modulo(l, u)
    if (NO_TORNO.face === 1) {
      const maior = e.D[0] > 0 ? g.r1 : g.r0
      const paraALuz = (l * ll + u * lu) / Math.max(r, 0.5)
      tingir(s, m.tons, daFace + 0.16 * paraALuz * passoSuave(maior - 2.2, maior - 0.5, r) + batida(l * 1.4, u * 1.4, p) * 0.6)
      return
    }
    const onda = ruido(ao * 0.045 + p.su, 2.7) * 9
    let t = 0.03 + brilho * tomDe(onda)
    for (const d of fazemSombra) {
      const anda = (d.em - ao) / ls
      const longe = modulo(l + anda * ll, u + anda * lu) - d.raio
      if (longe < PENUMBRA) t *= 1 - SOMBRA_DO_ANEL * passoSuave(PENUMBRA, -PENUMBRA, longe)
    }
    const emVolta = NO_TORNO.volta * r
    t += daLadeira + pincelada(ao * 1.3, emVolta * 1.2, p) * (0.36 + t * 0.62)
    if (g.anel === true) {
      const v = (ao - g.de) / meia - 1
      const paraALuz = ls < 0 ? -v : v
      t += 0.05 + 0.2 * passoSuave(0.62, 0.92, paraALuz) * (0.4 + t) - 0.16 * passoSuave(0.66, 0.96, -paraALuz)
    }
    if (g.costura !== undefined) {
      const daCostura = emVolta - g.costura * r
      t += 0.06 * passoSuave(1.1, 0.5, Math.abs(daCostura - 1.5)) - 0.16 * passoSuave(1, 0.35, Math.abs(daCostura))
    }
    if (m.mossas !== undefined) {
      for (const [em, volta, raio] of m.mossas) {
        const dx = (ao - em) / raio
        const dv = (emVolta - volta * r) / raio
        if (dx < -1.7 || dx > 1.7 || dv < -1.7 || dv > 1.7) continue
        const longe = modulo(dx, dv * 1.2) + ruido(ao * 0.24 + p.su, emVolta * 0.24 + p.sv) * 0.6
        if (longe > 1.3) continue
        // O fundo virado para a luz clareia; a beira do lado dela escurece.
        const tomba = -(dx * ls + (dv * (u * ll - l * lu)) / Math.max(r, 0.5))
        t += tomba * 0.36 * passoSuave(1.3, 0.7, longe) - 0.07 * passoSuave(0.8, 0.1, longe)
      }
    }
    let queima = 0
    if (fogo !== undefined) {
      queima = passoSuave(fogo.em - fogo.alcance, fogo.em - 2, ao + ruido(ao * 0.09, emVolta * 0.16 + p.su) * fogo.alcance * 0.5) * fogo.forca
      t -= queima * (0.1 + t * 0.62)
    }
    tingir(s, m.tons, t)
    if (queima > 0.02) {
      // O metal que esquentou: a ardósia mais atrás e a palha velha na beira da boca.
      const daBoca = (fogo === undefined ? 0 : fogo.em) - ao
      sujar(s, CALOR_DE_ARDOSIA, 0.34 * queima * passoSuave(4, 12, daBoca))
      sujar(s, CALOR_DE_PALHA, 0.42 * passoSuave(7, 1.5, daBoca + ruido(emVolta * 0.2, 3.3 + p.sv) * 4))
    }
    if (m.ferrugem > 0) {
      const desce = emVolta < 0 ? -emVolta : emVolta
      const daBeira = Math.min(ao - g.de, g.ate - ao)
      const fonte = (g.anel === true ? 0.5 : 0.78 * passoSuave(13, 0, daBeira)) * passoSuave(-2, r * 1.2, desce)
      sujar(s, FERRUGEM, m.ferrugem * escorrido(ao * 1.5, desce * 1.3 + (emVolta < 0 ? 40 : 0), fonte, p))
    }
  }
}

/** Onde o torneado está acima do que fica debaixo dele (a distância da sombra) e a força dela. */
export interface NoAr {
  readonly altura: number
  readonly forca: number
}

/**
 * Põe um torneado inteiro. A silhueta vai por baixo, num tom só, e é ela que faz a sombra: com cada pedaço fazendo a sua,
 * um sujava o outro. Os pedaços vão de trás para a frente.
 */
export function porOTorneado(q: Praca, e: Eixo, gomos: readonly Gomo[], m: Metal, semente: number, { altura, forca }: NoAr): void {
  const formas = gomos.map((g) => tronco(e, g.de, g.ate, g.r0, g.r1))
  const discos = gomos.flatMap((g): Disco[] => [{ em: g.de, raio: g.r0 }, { em: g.ate, raio: g.r1 }])
  por(q, uniaoDe(formas), (_X, _Y, s) => tingir(s, m.tons, 0.03), { contorno: 0.3, semente, projeta: projetada(altura, forca, 1.2 + altura * 0.09) })
  // Da ponta de longe para a de perto: a face de um anel fica por trás da parte que sai dela.
  const paraCa = e.D[0] < 0 ? -1 : 1
  const fila = gomos.map((_, i) => i).sort((i, j) => (gomos[i].de + gomos[i].ate - gomos[j].de - gomos[j].ate) * paraCa)
  for (const i of fila) por(q, formas[i], pinturaDoGomo(e, gomos[i], m, discos), { bisel: gomos[i].anel === true ? 1 : 0.7, contorno: 0.32, semente: semente + 1 + i })
}

/** Largura do chanfro na beira da alma (px). */
const CHANFRO_DA_ALMA = 1.4

/**
 * O furo da boca: escuro, com a parede de dentro acesa só até onde a luz entra, e o chanfro gasto na beira, que olha para
 * dentro e por isso pega a luz do lado de lá. `raias` = quantos sulcos a alma tem. Só aparece virado para quem vê.
 */
export function porOFuro(q: Praca, e: Eixo, em: number, raio: number, tons: EscalaDeTons, semente: number, raias = 0): void {
  const deFora = raio + CHANFRO_DA_ALMA
  const forma = e.D[0] > VIRADA ? secao(e, em, deFora) : null
  if (forma === null) return
  const ver = olharOTronco(e, em - 1, em, deFora, deFora)
  const [ds, dl, du] = e.D
  const [ls, ll, lu] = e.luz
  const A = dl * dl + du * du
  por(
    q,
    forma,
    (X, Y, s) => {
      ver(X, Y)
      const { l, u } = NO_TORNO
      const r = modulo(l, u)
      if (r > raio) {
        const sulco = raias > 0 ? 0.14 * passoSuave(0.1, 0.8, Math.cos(raias * Math.atan2(l, u))) : 0
        tingir(s, tons, 0.1 - sulco + 0.62 * Math.max(0, 0.2 + 0.7 * (ls - (l * ll + u * lu) / r)))
        return
      }
      // O olhar desce pelo furo até a parede de lá.
      const B = l * dl + u * du
      const desce = (B + Math.sqrt(Math.max(0, B * B + A * (raio * raio - l * l - u * u)))) / A
      const fundo = (desce * ds) / raio
      const paraALuz = -((l - desce * dl) * ll + (u - desce * du) * lu) / raio
      const direta = ls > 0 ? Math.max(0, paraALuz) * passoSuave(1.5 * ls, 0.5 * ls, fundo) : 0
      tingir(s, tons, (0.03 + 0.05 * Math.max(0, paraALuz)) * Math.exp(-fundo * 1.3) + 0.4 * direta)
    },
    { contorno: 0.34, semente },
  )
}

/** Rebites em volta do torneado: os ângulos são a contar do alto, para a direita de quem olha para a frente do eixo. */
export function porOsRebites(q: Praca, e: Eixo, em: number, raio: number, angulos: readonly number[], tamanho: number, tons: EscalaDeTons, semente: number): void {
  const tomDe = tomDoTorno(e)
  angulos.forEach((volta, i) => {
    const [l, u] = [Math.sin(volta), Math.cos(volta)]
    const paraFora: Vetor = [e.L[0] * l + e.U[0] * u, e.L[1] * l + e.U[1] * u, e.L[2] * l + e.U[2] * u]
    if (q.olhar * paraFora[1] + paraFora[2] < 0.2) return
    const cabeca = secao(novoEixo(q.olhar, noEspaco(e, em, l * raio, u * raio), paraFora), 0, tamanho)
    if (cabeca === null) return
    NO_TORNO.l = l
    NO_TORNO.u = u
    const tom = 0.15 + tomDe(0) * 0.62
    por(q, cabeca, (_X, _Y, s) => tingir(s, tons, tom), { bisel: tamanho * 0.9, contorno: 0.24, semente: semente + i, projeta: projetada(1.1, 0.36, 0.7) })
  })
}

/** Uma bola (o botão da culatra, o punho): na 3/4 ela aparece mais alta que larga, como tudo o que é redondo em pé. */
export function bola(olhar: Olhar, onde: Vetor, raio: number): Forma {
  const [x, y] = aparece(olhar, onde)
  return elipse(x, y, raio, raio * Math.sqrt(1 + olhar))
}

/** A argola: um aro de raio `raio` e grossura `fio`, de frente para o rumo `para`. */
export function argola(olhar: Olhar, onde: Vetor, para: Vetor, raio: number, fio: number): Forma {
  const e = novoEixo(olhar, onde, para)
  const { maior, menor, giro } = elipseDaSecao(e)
  const [x, y] = aparece(olhar, onde)
  const fora = elipseGirada(x, y, maior * raio + fio, menor * raio + fio, giro)
  const [dentroMaior, dentroMenor] = [maior * raio - fio, menor * raio - fio]
  // Quase de perfil o furo some: o que se vê é o fio do aro, de pé.
  if (dentroMenor < 0.9) {
    const [dx, dy] = [Math.cos(giro) * maior * raio, Math.sin(giro) * maior * raio]
    return capsula(x - dx, y - dy, x + dx, y + dy, fio)
  }
  const dentro = elipseGirada(x, y, dentroMaior, dentroMenor, giro)
  return { b: fora.b, d: (X, Y) => Math.max(fora.d(X, Y), -dentro.d(X, Y)) }
}

// ---------- as sombras no chão ----------

/** Onde cai no chão a sombra de um ponto do espaço. */
function cai([x, y, z]: Vetor): Ponto {
  return [x + SOMBRA_X * z, y + SOMBRA_Y * z]
}

/** A sombra no chão de um torneado que está no ar, pelo perfil dele (ao comprido, meia largura). */
export function sombraDoEixo(e: Eixo, perfil: readonly Ponto[]): Forma {
  const beira = (lado: 1 | -1): Ponto[] => perfil.map(([s, r]) => cai(noEspaco(e, s, r * lado, 0)))
  return poligono([...beira(1), ...beira(-1).reverse()])
}

/** O contorno que abraça os pontos. */
function envoltoria(pontos: readonly Ponto[]): Ponto[] {
  const meiaVolta = (fila: readonly Ponto[]): Ponto[] => {
    const contorno: Ponto[] = []
    for (const p of fila) {
      while (contorno.length > 1) {
        const [a, b] = [contorno[contorno.length - 2], contorno[contorno.length - 1]]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        contorno.pop()
      }
      contorno.push(p)
    }
    contorno.pop()
    return contorno
  }
  const fila = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  return [...meiaVolta(fila), ...meiaVolta([...fila].reverse())]
}

/** A sombra no chão de um corpo sem reentrância, pelos cantos dele (`ao`, `a`, `z`). */
export function sombraDoCorpo(p: Planta, cantos: readonly Vetor[]): Forma {
  return poligono(envoltoria(cantos.map(([ao, a, z]) => cai(lugar(p, ao, a, z)))))
}

/** A silhueta na tela de um corpo sem reentrância, pelos cantos dele: é ela que faz a sombra, e não cada face. */
export function silhuetaDoCorpo(q: Praca, cantos: readonly Vetor[]): Forma {
  return poligono(envoltoria(cantos.map(([ao, a, z]) => aparece(q.olhar, lugar(q, ao, a, z)))))
}

// ---------- as caixas ----------

/** Pinta o ponto (`ao`, `a`, `z`) da peça, numa face de uma caixa. */
export type PinturaDaFace = (ao: number, a: number, z: number, s: Float32Array, p: Peca) => void

export type DeAte = readonly [de: number, ate: number]

/** O retângulo da planta entre (`ao`) e (`a`), na tela. */
export function naPlanta(q: Planta, ao: DeAte, a: DeAte): Caixa {
  const [x0, y0] = lugar(q, ao[0], a[0], 0)
  const [x1, y1] = lugar(q, ao[1], a[1], 0)
  return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]
}

/** A pintura de uma face deitada à altura `z`, no referencial da peça. */
export function deitada(q: Praca, z: number, pintura: PinturaDaFace): Pintura {
  const sobe = q.olhar * z
  return (X, Y, s, p) => {
    const y = Y + sobe
    pintura(X * q.ux + y * q.uy - q.anda, y * q.ux - X * q.uy, z, s, p)
  }
}

/** A pintura de uma face de pé que olha para quem vê, na linha `sul` da planta. */
export function dePe(q: Praca, sul: number, pintura: PinturaDaFace): Pintura {
  return (X, Y, s, p) => pintura(X * q.ux + sul * q.uy - q.anda, sul * q.ux - X * q.uy, sul - Y, s, p)
}

/** O tampo de uma caixa, à altura `z`. */
export function porOTampo(q: Praca, ao: DeAte, a: DeAte, z: number, pintura: PinturaDaFace, o: PecaNaVista['o'] = {}, canto = 0): void {
  const [x0, y0, x1, y1] = naPlanta(q, ao, a)
  const sobe = q.olhar * z
  por(q, caixa(x0, y0 - sobe, x1, y1 - sobe, canto), deitada(q, z, pintura), o)
}

/** A face de uma caixa que olha para quem vê (só na 3/4). */
export function porAFrente(q: Praca, ao: DeAte, a: DeAte, z: DeAte, pintura: PinturaDaFace, o: PecaNaVista['o'] = {}): void {
  if (q.olhar === 0) return
  const [x0, , x1, y1] = naPlanta(q, ao, a)
  por(q, caixa(x0, y1 - z[1], x1, y1 - z[0]), dePe(q, y1, pintura), o)
}

// ---------- as chapas ----------

/** Pinta o ponto (`ao`, `a`, `z`) de uma chapa; `luz` = o tom que o lado para onde ela olha lhe dá. */
export type PinturaDaChapa = (ao: number, a: number, z: number, luz: number, s: Float32Array, p: Peca) => void

/** Quanto uma chapa tem de estar virada para quem vê para ser desenhada. */
const DE_FRENTE = 0.05

function menosVetor(a: Vetor, b: Vetor): Vetor {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

/** O tom de uma face plana, pelo quanto ela olha para a luz. O teto guarda a cor da pintura na face de frente para ela. */
function tomDaChapa(paraALuz: number): number {
  return paraALuz > 0 ? Math.min(0.43, 0.2 + 0.36 * paraALuz) : 0.2 + 0.11 * paraALuz
}

/**
 * Uma face plana de um corpo de chapa, pelos cantos dela (`ao`, `a`, `z`), seja qual for a inclinação. `dentro` é um ponto
 * de dentro do corpo e diz qual é o lado de fora: virada para o lado de lá, a face não é desenhada.
 */
export function porAFace(q: Praca, cantos: readonly Vetor[], dentro: Vetor, pintura: PinturaDaChapa, o: PecaNaVista['o'] = {}): void {
  const noChao = cantos.map(([ao, a, z]) => lugar(q, ao, a, z))
  const [m, n] = [menosVetor(noChao[1], noChao[0]), menosVetor(noChao[2], noChao[0])]
  const cruz: Vetor = [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]]
  const paraFora = (escalar(cruz, menosVetor(noChao[0], lugar(q, ...dentro))) < 0 ? -1 : 1) / Math.hypot(...cruz)
  if ((q.olhar * cruz[1] + cruz[2]) * paraFora < DE_FRENTE) return
  const luz = tomDaChapa(escalar(cruz, LUZ) * paraFora)
  const naVista = noChao.map((p) => aparece(q.olhar, p))
  const [[x0, y0], [x1, y1], [x2, y2]] = naVista
  const [px, py, qx, qy] = [x1 - x0, y1 - y0, x2 - x0, y2 - y0]
  const det = px * qy - py * qx
  const [A, B, C] = cantos
  const [ab, ac] = [menosVetor(B, A), menosVetor(C, A)]
  por(
    q,
    poligono(naVista),
    (X, Y, s, p) => {
      const i = ((X - x0) * qy - (Y - y0) * qx) / det
      const j = ((Y - y0) * px - (X - x0) * py) / det
      pintura(A[0] + i * ab[0] + j * ac[0], A[1] + i * ab[1] + j * ac[1], A[2] + i * ab[2] + j * ac[2], luz, s, p)
    },
    o,
  )
}

/** A cabeça de um parafuso em cima de uma chapa: onde e para onde ela olha (`ao`, `a`, `z`). */
export function porOParafuso(q: Praca, onde: Vetor, para: Vetor, raio: number, tons: EscalaDeTons, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, ...onde), rumo(q, ...para))
  const cabeca = e.D[0] < 0.12 ? null : secao(e, 0.7, raio)
  if (cabeca === null) return
  const tom = Math.min(0.4, tomDaChapa(e.luz[0]) + 0.1)
  por(q, cabeca, (_X, _Y, s) => tingir(s, tons, tom), { bisel: raio * 0.9, contorno: 0.3, semente, projeta: projetada(1.4, 0.42, 0.8) })
}
