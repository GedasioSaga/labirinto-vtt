/**
 * A LÂMINA DE CAPIM vista de cima (não é carimbo): a peça das estrelas, dos leques e dos tufos. A folha de `_folha.ts`
 * é deitada e chapada; a lâmina sobe do pé, faz um arco no ar e encosta a ponta no chão de novo. De cima, quem conta
 * isso são três coisas: o pé fundo e fechado, o dorso claro no meio do caminho e a sombra, que se solta da lâmina no
 * meio e volta a encostar nela na ponta. Sem a sombra solta, a mesma lâmina lia como recorte de papel colado no chão.
 *
 * E A MOITA, a peça dos tufos: dezenas de lâminas finas, cada uma saindo do pé DELA, espalhado no miolo. Todas de um
 * ponto só faziam uma estrela de agave. Vão em três camadas, a de fora escura e comprida, a do meio, e a de cima clara e
 * curta; com várias moitas juntas, as camadas são de todas elas, e a fila lê como uma planta só.
 */
import { type Rgb } from '../../texturas/ruido'
import { elipse, type Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, tomDaEscada, VOLTA, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export interface Lamina {
  /** O pé, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Do pé para a ponta, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  readonly largura: number
  /** Quanto o meio dela sai de lado, em fração do comprimento: 0 = reta. */
  readonly arco: number
  /** De 0 (mais larga no meio) a 1 (mais larga perto do pé). */
  readonly bojo: number
}

const PASSOS_DA_CAIXA = 8

/** Quanto da largura cheia a lâmina tem a `t` do comprimento (0 = pé, 1 = ponta). */
function cheio(f: Lamina, t: number): number {
  const s = t + f.bojo * t * (1 - t)
  return 4 * s * (1 - s)
}

export function formaDaLamina(f: Lamina): Forma {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i <= PASSOS_DA_CAIXA; i += 1) {
    const t = i / PASSOS_DA_CAIXA
    const meio = 4 * f.arco * L * t * (1 - t)
    // Um pouco mais que a meia largura: entre dois passos a borda passa dela.
    const w = M * cheio(f, t) * 1.06 + 0.2
    for (const v of [meio - w, meio + w]) {
      const x = f.x + t * L * co - v * si
      const y = f.y + t * L * si + v * co
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      const dx = x - f.x
      const dy = y - f.y
      const u = dx * co + dy * si
      const v = -dx * si + dy * co
      if (u <= 0) return Math.hypot(u, v)
      if (u >= L) return Math.hypot(u - L, v)
      const t = u / L
      const e = v - 4 * f.arco * L * t * (1 - t)
      const s = t + f.bojo * t * (1 - t)
      const dw = (M * 4 * (1 - 2 * s) * (1 + f.bojo * (1 - 2 * t))) / L
      const m = 4 * f.arco * (1 - 2 * t) + (e >= 0 ? dw : -dw)
      return (Math.abs(e) - M * 4 * s * (1 - s)) / Math.sqrt(1 + m * m)
    },
  }
}

/** A sombra da lâmina no chão: mesmo pé, mesma ponta e, no meio, `alto` px para o lado contrário da luz. */
export function sombraDaLamina(f: Lamina, alto: number): Forma {
  const deLado = Math.sin(f.rumo) * LUZ_X - Math.cos(f.rumo) * LUZ_Y
  return formaDaLamina({ ...f, arco: f.arco + (alto * deLado) / f.comprimento })
}

export interface TintaDaLamina {
  readonly cor: Rgb
  /** O risco claro no meio dela, e quanto ele cobre (0 a 1). */
  readonly fio: Rgb
  readonly forcaDoFio: number
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  /**
   * A cor do pé, no fundo da planta, e quanto ela cobre (0 a 1). É cor, e não luz a menos: escurecendo pela luz, o verde
   * do miolo passava do teto de saturação.
   */
  readonly fundo: Rgb
  readonly pe: number
  /** Até onde a lâmina ainda está nascendo do chão, em fração do comprimento: ali ela aparece aos poucos. 0 = inteira. */
  readonly nasce?: number
  /** A cor da ponta (seca ou com neve), de onde ela começa (fração do comprimento) e quanto cobre. */
  readonly ponta?: { readonly cor: Rgb; readonly desde: number; readonly forca: number }
}

/** Meia largura, em px, da passagem entre a metade clara e a escura. */
const MEIA_DA_DOBRA = 0.5
/** De onde a onde o escuro do pé vai sumindo, em fração do comprimento. */
const PE_CHEIO = 0.1
const FIM_DO_PE = 0.36
/** Quanto a ponta do lado da luz clareia, e a do outro lado escurece. */
const VIRADA_DA_PONTA = 0.13
/** Quanto a luz lava a cor onde bate: só clareando, o verde da ponta ia a neon. */
const LAVA = 1.1

function pintar(s: Float32Array, cor: Rgb, k: number): void {
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

function texturaDaLamina(f: Lamina, tinta: TintaDaLamina): Textura {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  // Quanto a metade de v > 0 olha para a luz, e quanto a ponta dela olha.
  const metade = -si * LUZ_X + co * LUZ_Y
  const virada = co * LUZ_X + si * LUZ_Y
  const { ponta, nasce = 0 } = tinta
  return (_u, _v, x, y, p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const t = (dx * co + dy * si) / f.comprimento
    const e = -dx * si + dy * co - 4 * f.arco * f.comprimento * t * (1 - t)
    const lado = e > MEIA_DA_DOBRA ? 1 : e < -MEIA_DA_DOBRA ? -1 : e / MEIA_DA_DOBRA
    if (ponta !== undefined && t > ponta.desde) pintar(s, ponta.cor, Math.min(1, (t - ponta.desde) / (1 - ponta.desde) * 1.8) * ponta.forca)
    const w = (f.largura / 2) * cheio(f, Math.min(1, Math.max(0, t)))
    // O risco é um terço da lâmina, nunca mais fino que o que ainda aparece, e some perto do pé e da ponta.
    const meia = Math.max(0.26, w * 0.3)
    const risco = Math.min(1, Math.max(0, (meia - Math.abs(e)) / 0.3 + 0.5)) * Math.min(1, Math.max(0, (t - 0.14) * 4)) * Math.min(1, Math.max(0, (0.97 - t) * 5))
    if (risco > 0) pintar(s, tinta.fio, risco * tinta.forcaDoFio)
    if (nasce > 0 && t < nasce) s[5] = t <= 0 ? 0 : (t / nasce) * (t / nasce) * (3 - (2 * t) / nasce)
    const q = Math.min(1, Math.max(0, (FIM_DO_PE - t) / (FIM_DO_PE - PE_CHEIO)))
    if (q > 0) pintar(s, tinta.fundo, q * q * (3 - 2 * q) * tinta.pe)
    const luz = tinta.dobra * metade * lado + VIRADA_DA_PONTA * virada * t
    if (luz > 0) {
      const cinza = (s[0] + s[1] + s[2]) / 3
      for (let i = 0; i < 3; i += 1) s[i] += (cinza - s[i]) * luz * LAVA
    }
    s[3] += luz + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.06
  }
}

export interface PoseDaLamina {
  readonly semente: number
  /** Quantos px o meio dela sobe do chão: é o que solta a sombra. */
  readonly alto: number
  /** A força da sombra no chão; 0 = nenhuma. */
  readonly sombra: number
  readonly bisel?: number
  readonly contorno?: number
  /** A sombra dela nas lâminas de baixo. */
  readonly projeta?: number
  readonly alfa?: number
}

/** Põe a lâmina na cena, por cima do que já está lá, com a sombra dela no chão. */
export function porLamina(c: ContextoDoCarimbo, cena: Cena, f: Lamina, tinta: TintaDaLamina, o: PoseDaLamina): void {
  if (o.sombra > 0) cena.sombras.push({ forma: sombraDaLamina(f, o.alto), z: 1.6, suave: 1.1, forca: o.sombra })
  cena.partes.push(
    c.peca(formaDaLamina(f), { classe: 'folha', rgb: tinta.cor }, {
      textura: texturaDaLamina(f, tinta),
      bisel: o.bisel ?? 0.7,
      contorno: o.contorno ?? 0.14,
      alfa: o.alfa ?? 1,
      semente: o.semente,
      projeta: { dist: 1.3, forca: o.projeta ?? 0.3, suave: 1 },
    }),
  )
}

/** Até onde dá para ir de (x, y) no rumo `r` sem passar do círculo de raio `raio`. */
export function ateABeira(x: number, y: number, r: number, raio: number): number {
  const b = x * Math.cos(r) + y * Math.sin(r)
  return -b + Math.sqrt(Math.max(0, b * b - (x * x + y * y - raio * raio)))
}

/** O mesmo, até o lado do quadrado de meio lado `meio`. */
export function ateOQuadro(x: number, y: number, r: number, meio: number): number {
  const co = Math.cos(r)
  const si = Math.sin(r)
  const naHorizontal = co === 0 ? Infinity : (Math.sign(co) * meio - x) / co
  const naVertical = si === 0 ? Infinity : (Math.sign(si) * meio - y) / si
  return Math.max(0, Math.min(naHorizontal, naVertical))
}

export interface Moita {
  /** O miolo, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** O comprimento das lâminas de fora, em px. */
  readonly raio: number
  readonly laminas: number
  /** O lado cheio dela, em radianos. */
  readonly rumo: number
  /** Quanto ela se abre para cada lado do rumo, no total: `VOLTA` = em toda a volta. */
  readonly abre: number
}

/** As camadas da moita, de baixo para cima: a parte das lâminas, o comprimento (fração do raio), a largura (px) e o tom. */
const CAMADAS = [
  { parte: 0.4, comprimento: 0.96, largura: 2.1, tom: 0.9 },
  { parte: 0.34, comprimento: 0.8, largura: 2, tom: 2.5 },
  { parte: 0.26, comprimento: 0.57, largura: 1.8, tom: 4.1 },
] as const
/** Quanto a lâmina começa do outro lado do miolo (fração do raio): saindo já de fora, a moita ficava com um buraco no meio. */
const RECUO = 0.15
/** O raio (px) da moita de lâmina cheia: na menor, a lâmina afina junto. */
const RAIO_CHEIO = 14
/** Até quantas lâminas a moita é rala: o chão aparece entre elas. */
const MOITA_RALA = 10

function laminaDaMoita(m: Moita, k: number, i: number, n: number, sorte: (i: number, k: number) => number): Folha {
  const inteira = m.abre >= VOLTA
  // A que se abre para um lado tem menos desvio: ela costuma estar encostada num muro, e a lâmina solta entrava nele.
  const solta = inteira ? 1 : 0.5
  const t = (i + (inteira ? 0 : 0.5)) / n
  const a = (t - (inteira ? 0 : 0.5)) * m.abre + (sorte(i, 1) - 0.5) * 0.5 * solta
  const rumo = m.rumo + a + (sorte(i, 1) - 0.5) * 0.7 * solta
  const longe = 0.24 * m.raio * Math.sqrt(sorte(i, 2)) * (1 - k * 0.25)
  // Na encostada, as claras de cima nascem mais para fora: no pé do muro elas faziam uma corrente de folhinhas.
  const adiante = inteira ? 0 : 0.13 * k * m.raio
  // O lado cheio cresce mais; a que se abre só para um lado mingua nas pontas.
  const folego = inteira ? 0.86 + 0.2 * Math.cos(a) : 1 - 0.42 * ((2 * a) / m.abre) ** 2
  return {
    x: m.x + Math.cos(m.rumo) * adiante + Math.cos(m.rumo + a) * longe - Math.cos(rumo) * RECUO * m.raio,
    y: m.y + Math.sin(m.rumo) * adiante + Math.sin(m.rumo + a) * longe - Math.sin(rumo) * RECUO * m.raio,
    rumo,
    comprimento: CAMADAS[k].comprimento * m.raio * folego * (0.74 + 0.42 * sorte(i, 3)),
    largura: CAMADAS[k].largura * (0.8 + 0.35 * sorte(i, 4)) * Math.min(1, 0.6 + (0.4 * m.raio) / RAIO_CHEIO),
    curva: (sorte(i, 5) - 0.5) * 1.15 * solta,
    bojo: 0.5,
    cheia: 0,
  }
}

/** Põe as moitas na cena, com a sombra de cada lâmina no chão. `cabe` diz quanto dá para andar de (x, y) no rumo `r`. */
export function porMoitas(c: ContextoDoCarimbo, cena: Cena, verdes: readonly Rgb[], moitas: readonly Moita[], cabe: (x: number, y: number, r: number) => number): void {
  // O miolo cheio, por baixo de tudo: nenhuma moita fechada deixa ver o chão no meio. A rala não tem.
  for (const m of moitas) {
    if (m.laminas <= MOITA_RALA) continue
    // A que se abre para um lado só tem o miolo menor e já debaixo das lâminas: no pé, ele aparecia como um disco.
    const inteira = m.abre >= VOLTA
    const r = m.raio * (inteira ? 0.28 : 0.17)
    const vai = inteira ? 0 : m.raio * 0.2
    cena.partes.push(c.peca(elipse(m.x + Math.cos(m.rumo) * vai, m.y + Math.sin(m.rumo) * vai, r, r), { classe: 'folha', rgb: verdes[0] }, { bisel: 0, contorno: 0, suave: 1.5 }))
  }
  CAMADAS.forEach((camada, k) => {
    moitas.forEach((m, numero) => {
      const sorte = sorteioDaPeca(c.semente, 6100 + k * 17 + numero * 131)
      const n = Math.max(2, Math.round(m.laminas * camada.parte))
      for (let i = 0; i < n; i += 1) {
        const solta = laminaDaMoita(m, k, i, n, sorte)
        // A ponta de verdade sai de lado, pela curva: é ela que tem de caber.
        const teto = cabe(solta.x, solta.y, solta.rumo + Math.atan(solta.curva)) / Math.hypot(1, solta.curva)
        const f = { ...solta, comprimento: Math.min(solta.comprimento, teto) }
        // A de cima cai sobre as outras, e não no chão.
        if (k < 2) cena.sombras.push({ forma: formaDaFolha(f), z: 3.4 - k, suave: 1.3, forca: 0.22 })
        porFolha(c, cena, f, tomDaEscada(verdes, camada.tom + (sorte(i, 6) - 0.5) * 1.2), {
          bisel: 0.5,
          contorno: 0.1,
          nervura: 0,
          semente: 100 + numero * 40 + k * 14 + i,
          projeta: { dist: 1.1, forca: 0.24, suave: 0.8 },
        })
      }
    })
  })
}
