/**
 * O FERRO DA TRELIÇA (14/12/2026): a barra de seção retangular, a chapa rebitada e a fita de ferro dobrada, ditas por
 * pontos no espaço. São as peças da viga treliçada (`vigaTrelicada.ts`) e do guindaste de torre (`guindasteDeTorre.ts`),
 * e delas saem também os montantes do guarda-corpo e a caixa do respiro. Não é um objeto: não tem registro nem ficha.
 *
 * A CONTA DA BARRA. Uma barra reta é uma caixa comprida; de qualquer lado que se olhe, vêem-se dela no máximo duas faces
 * compridas e uma testa. Na tela as duas faces são duas tiras lado a lado, com a quina viva entre elas, e cada uma tem
 * uma luz só: a da face inteira. A mesma barra serve às duas vistas (`tubosEmDuasVistas.ts`) e aos quatro giros, e é a
 * quina entre a face clara e a escura que dá a espessura do ferro na 3/4.
 *
 * A FERRUGEM nasce nas pontas das barras, debaixo das chapas de nó, que é onde a água para; no meio da barra a tinta
 * velha ainda segura, e só a quina de cima é gasta até o metal.
 */
import type { Rgb } from '../../../ruido'
import { barra, poligono, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import { LUZ, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { BOSSA, cabecaDeRebite, limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { LUZ_EM_PE, noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'

/** O azinhavre do cobre velho: cinza-azulado, e nunca verde vivo. */
export const AZINHAVRE: Rgb = [0x62, 0x6c, 0x74]

// ---------- a conta no espaço ----------

export function somar(a: Ponto3, b: Ponto3, k = 1): Ponto3 {
  return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
}

export function interno(a: Ponto3, b: Ponto3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function cruzar(a: Ponto3, b: Ponto3): Ponto3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

export function unitario(v: Ponto3): Ponto3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/** O vetor `v`, ou o contrário dele: o que estiver virado para quem olha. */
function paraQuemOlha(v: Ponto3, olhar: Olhar): Ponto3 {
  return v[1] * olhar + v[2] < 0 ? [-v[0], -v[1], -v[2]] : v
}

/** O contorno convexo de um punhado de pontos da tela. */
export function casco(pontos: readonly Ponto[]): Ponto[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const vira = (o: Ponto, a: Ponto, b: Ponto): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const h: Ponto[] = []
    for (const q of lista) {
      while (h.length >= 2 && vira(h[h.length - 2], h[h.length - 1], q) <= 1e-6) h.pop()
      h.push(q)
    }
    h.pop()
    return h
  }
  return [...metade(p), ...metade([...p].reverse())]
}

// ---------- a barra ----------

/** Uma barra de ferro de `a` até `b`. */
export interface BarraDeFerro {
  readonly a: Ponto3
  readonly b: Ponto3
  /** Para onde olha a face larga dela (comprimento 1): para cima numa diagonal deitada, para a frente numa de pé. */
  readonly vira: Ponto3
  /** A largura da face larga e a espessura da barra (px). */
  readonly larg: number
  readonly alto: number
}

export interface OpcoesDoFerro {
  readonly semente: number
  /** Escala dos detalhes (1 = uma viga de 1 casa). */
  readonly k: number
  /** Quanto da luz chega nela: 1 = ao ar livre; menos na que está debaixo de outra. */
  readonly claro?: number
  /** Quanto a ferrugem tomou conta (0 a 1) e até onde ela avança das pontas (px). */
  readonly ferrugem?: number
  readonly dasPontas?: number
  /** A sombra que ela faz na peça de baixo: quantos px está afastada dela. */
  readonly afastada?: number
  readonly contorno?: number
  /** O fio escuro ao comprido da cantoneira, em fração da meia largura da face de cima (ausente = barra chata). */
  readonly dobra?: number
}

/** Menos que isto (px) uma face está de perfil e não conta. */
const FACE_DE_PERFIL = 0.35

/** Quanto a tinta da quina se foi em cada ponto dela: trechos compridos e desiguais, e nunca um pontilhado. */
function gastoDaQuina(ao: number): number {
  return 0.3 + 0.7 * degrau(-0.22, 0.3, ruido(ao * 0.045, 3.1) + 0.35 * ruido(ao * 0.19, 8.4))
}

export function barraDeFerro(p: BarraDeFerro, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, o: OpcoesDoFerro): PecaNaVista {
  const { k } = o
  const L = LUZ_EM_PE[olhar]
  const rumo = unitario(somar(p.b, p.a, -1))
  const deLado = unitario(cruzar(p.vira, rumo))
  // Meia largura e meia espessura, cada uma virada para quem olha: são as duas faces que aparecem.
  const w = paraQuemOlha([(deLado[0] * p.larg) / 2, (deLado[1] * p.larg) / 2, (deLado[2] * p.larg) / 2], olhar)
  const deCima = cruzar(rumo, deLado)
  const h = paraQuemOlha([(deCima[0] * p.alto) / 2, (deCima[1] * p.alto) / 2, (deCima[2] * p.alto) / 2], olhar)
  const [x0, y0] = noOlhar(p.a, olhar)
  const [x1, y1] = noOlhar(p.b, olhar)
  const l = Math.hypot(x1 - x0, y1 - y0)
  const [ux, uy] = l < 0.01 ? [1, 0] : [(x1 - x0) / l, (y1 - y0) / l]
  const [nx, ny] = [-uy, ux]
  const [wx, wy] = noOlhar(w, olhar)
  const [hx, hy] = noOlhar(h, olhar)
  const cw = nx * wx + ny * wy
  const ch = nx * hx + ny * hy
  const meia = Math.abs(cw) + Math.abs(ch)
  const naQuina = cw + ch
  const luzLarga = interno(unitario(h), L)
  const luzFina = interno(unitario(w), L)
  /** A tira da face larga e a da espessura, de través. */
  const [l0, l1] = [Math.min(ch - cw, naQuina), Math.max(ch - cw, naQuina)]
  const [f0, f1] = [Math.min(cw - ch, naQuina), Math.max(cw - ch, naQuina)]
  const duasFaces = l1 - l0 > FACE_DE_PERFIL && f1 - f0 > FACE_DE_PERFIL

  // A testa: a ponta que está virada para quem olha.
  const virado = rumo[1] * olhar + rumo[2]
  const [tx, ty] = virado > 0 ? [x1, y1] : [x0, y0]
  const det = wx * hy - wy * hx
  const temTesta = Math.abs(virado) > 0.1 && Math.abs(det) > 0.4
  const luzDaTesta = (virado > 0 ? 1 : -1) * interno(rumo, L)

  const cantos = [p.a, p.b].flatMap((q) => [-1, 1].flatMap((i) => [-1, 1].map((j): Ponto => noOlhar(somar(somar(q, w, i), h, j), olhar))))
  const paraALuz = nx * LUZ[0] + ny * LUZ[1]
  const ladoDaLuz = paraALuz < 0 ? -1 : 1
  // A faixa clara corre na face mais clara das duas, puxada para o lado da luz.
  const [c0, c1] = luzLarga * Math.min(1, (l1 - l0) / (2 * k)) >= luzFina * Math.min(1, (f1 - f0) / (2 * k)) ? [l0, l1] : [f0, f1]
  const meioDaFaixa = (c0 + c1) / 2 + ladoDaLuz * 0.2 * (c1 - c0)
  const larguraDaFaixa = 0.15 * (c1 - c0) + 0.3 * k
  const claro = o.claro ?? 1
  const ferrugem = o.ferrugem ?? 0.6
  const dasPontas = (o.dasPontas ?? 15) * k
  const dobraEm = o.dobra === undefined ? null : (l0 + l1) / 2 - (ladoDaLuz * o.dobra * (l1 - l0)) / 2

  return {
    forma: poligono(casco(cantos)),
    mat,
    o: {
      bisel: 0,
      contorno: o.contorno ?? 0.34,
      metal: 0,
      semente: o.semente,
      projeta: o.afastada === undefined ? undefined : { dist: o.afastada, forca: 0.36, suave: 0.9 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - x0, Y - y0]
        const ao = dx * ux + dy * uy
        const c = dx * nx + dy * ny
        let naTesta = false
        if (temTesta) {
          const [qx, qy] = [X - tx, Y - ty]
          const [a, b] = [(qx * hy - qy * hx) / det, (wx * qy - wy * qx) / det]
          naTesta = a < 1 && a > -1 && b < 1 && b > -1
        }
        const grao = ruido((ao * 0.07) / k + peca.su, (c * 0.14) / k + peca.sv)
        let direta = naTesta ? luzDaTesta : c >= l0 && c <= l1 ? luzLarga : luzFina
        if (!naTesta) {
          // A beira da silhueta tomba para fora: clara do lado da luz, escura do outro.
          const beira = quina(meia - Math.abs(c) - 0.7 * k, 1.3 * k)
          direta += beira * (c > 0 ? 1 : -1) * paraALuz * 0.62
        }
        pintarTom(tons, (direta + grao * 0.2) * (0.4 + 0.6 * claro), s)
        if (!naTesta) {
          const longe = (c - meioDaFaixa) / larguraDaFaixa
          const gasta = 0.62 + 0.9 * ruido((ao * 0.05) / k + peca.sv, 7.3)
          puxar(s, tons.faixa, 0.58 * claro * Math.exp(-longe * longe) * limitar(gasta, 0, 1))
          if (duasFaces) puxar(s, tons.faixa, 0.46 * claro * quina(c - naQuina, 0.95 * k) * gastoDaQuina(ao / k + peca.su))
          if (dobraEm !== null) {
            clarear(s, 1 - 0.26 * quina(c - dobraEm, 0.85 * k))
            puxar(s, tons.faixa, 0.22 * claro * quina(c - dobraEm - ladoDaLuz * -1.1 * k, 0.8 * k))
          }
        }
        if (ferrugem > 0) {
          const daPonta = Math.min(ao, l - ao)
          const alcance = dasPontas * (0.35 + 1.5 * degrau(-0.3, 0.45, ruido((c * 0.22) / k + peca.su, 5.7 + (ao < l / 2 ? 0 : 9))))
          let velha = 0.72 * (1 - degrau(0.15, 1, Math.max(0, daPonta) / alcance))
          velha = Math.max(velha, 0.6 * degrau(0.14, 0.4, ruido((ao * 0.04) / k + peca.sv, (c * 0.08) / k + 2.2)))
          const salpico = ruido((ao * 0.42) / k + 3, (c * 0.42) / k + peca.sv)
          velha = limitar(velha * ferrugem * (1 + salpico * 1.1), 0, 0.85)
          if (velha > 0.02) enferrujar(s, velha, limitar(0.45 + grao * 1.2 + salpico * 0.5, 0, 1), direta * claro)
        }
        clarear(s, (0.58 + 0.42 * claro) * (1 + ruido((ao * 0.5) / k + 11, (c * 0.5) / k + peca.su) * 0.07))
        assentar(s)
      },
    },
  }
}

/** A sombra no chão de uma barra: a tira dela, deitada, andando com a altura de cada ponta. */
export function sombraDoFerro(a: Ponto3, b: Ponto3, larg: number, forca: number, suave: number): Sombra {
  return { forma: barra(a[0] + SOMBRA_X * a[2], a[1] + SOMBRA_Y * a[2], b[0] + SOMBRA_X * b[2], b[1] + SOMBRA_Y * b[2], larg), z: 0, suave, forca }
}

// ---------- a chapa rebitada ----------

/** Uma chapa plana de contorno qualquer, com rebites: a chapa de nó, a tala de emenda. */
export interface ChapaRebitada {
  /** O contorno no espaço (todos os pontos no mesmo plano) e para onde ele olha (comprimento 1). */
  readonly contorno: readonly Ponto3[]
  readonly vira: Ponto3
  readonly rebites: readonly Ponto3[]
  /** O furo de um rebite que caiu. */
  readonly furos?: readonly Ponto3[]
  readonly grossa: number
  readonly raioDoRebite: number
  /** Quantas vezes o chanfro da beira e a mancha da tinta valem os de uma chapa de nó (ausente = 1). */
  readonly chanfro?: number
  readonly mancha?: number
  /** O que só esta chapa tem (a solda, a nervura, o azinhavre): mexe na cor em (X, Y), com a luz que chega ali. */
  readonly porCima?: (X: number, Y: number, s: Float32Array, direta: number) => void
}

/** A chapa numa das vistas, ou `null` se ela está de perfil ou de costas. */
export function chapaRebitada(p: ChapaRebitada, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, o: OpcoesDoFerro): PecaNaVista | null {
  if (p.vira[1] * olhar + p.vira[2] < 0.1) return null
  const { k } = o
  const L = LUZ_EM_PE[olhar]
  const cara = poligono(p.contorno.map((q) => noOlhar(q, olhar)))
  const [ex, ey] = noOlhar([-p.vira[0] * p.grossa, -p.vira[1] * p.grossa, -p.vira[2] * p.grossa], olhar)
  const temBeira = Math.hypot(ex, ey) > 0.3
  const b = cara.b
  const forma: Forma = temBeira
    ? { b: [Math.min(b[0], b[0] + ex), Math.min(b[1], b[1] + ey), Math.max(b[2], b[2] + ex), Math.max(b[3], b[3] + ey)], d: (x, y) => Math.min(cara.d(x, y), cara.d(x - ex, y - ey)) }
    : cara
  const luz = interno(p.vira, L)
  // A espessura que aparece: a da frente numa chapa deitada, a de cima numa chapa de pé.
  const luzDaBeira = ey > 0 ? L[1] - 0.12 : L[2]
  const rebites = p.rebites.map((q) => noOlhar(q, olhar))
  const furos = (p.furos ?? []).map((q) => noOlhar(q, olhar))
  const claro = o.claro ?? 1
  const ferrugem = o.ferrugem ?? 0.6
  const raio = p.raioDoRebite
  const passo = 1.2 * k
  const dePe = Math.abs(p.vira[2]) < 0.5
  const chanfro = k * (p.chanfro ?? 1)
  const mancha = p.mancha ?? 1
  return {
    forma,
    mat,
    o: {
      bisel: 0,
      contorno: o.contorno ?? 0.36,
      metal: 0,
      semente: o.semente,
      projeta: o.afastada === undefined ? undefined : { dist: o.afastada, forca: 0.36, suave: 0.9 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const fora = temBeira ? cara.d(X, Y) : -1
        if (fora > 0) {
          pintarTom(tons, luzDaBeira * claro, s)
          clarear(s, 0.6 + 0.4 * claro)
          assentar(s)
          return
        }
        const dentro = temBeira ? -fora : -cara.d(X, Y)
        const grao = ruido((X * 0.09) / k + peca.su, (Y * 0.09) / k + peca.sv) * mancha
        let direta = luz + grao * 0.22
        if (dentro < 2.6 * chanfro) {
          const encosta = (cara.d(X - passo * 0.79, Y - passo * 0.61) + dentro) / passo
          direta += 0.6 * encosta * quina(dentro - 0.8 * chanfro, 1.4 * chanfro)
        }
        let escuro = 0
        let brilho = 0
        // A ferrugem junta em volta dos rebites e, na chapa de pé, escorre deles.
        let velha = 0.5 * degrau(0.02, 0.4, ruido((X * 0.13) / k + peca.sv, (Y * 0.13) / k + 4)) + 0.4 * (1 - degrau(0, 3.2 * k, dentro)) * degrau(-0.1, 0.3, ruido((X * 0.2) / k + 9, (Y * 0.2) / k + peca.su))
        for (let i = 0; i < rebites.length; i += 1) {
          const [dx, dy] = [X - rebites[i][0], Y - rebites[i][1]]
          if (dePe && Math.abs(dx) < raio && dy > 0 && dy < 7 * k) velha = Math.max(velha, 0.7 * (1 - dy / (7 * k)) * (1 - Math.abs(dx) / raio))
          if (dx > raio * 2 || dx < -raio * 2 || dy > raio * 2 || dy < -raio * 2) continue
          cabecaDeRebite(dx, dy, raio)
          direta += (BOSSA.x * LUZ[0] + BOSSA.y * LUZ[1]) * 1.15
          escuro = Math.max(escuro, 0.36 * BOSSA.pe)
          velha = Math.max(velha * (1 - 0.7 * quina(Math.hypot(dx, dy), raio)), 0.5 * BOSSA.pe)
          brilho = Math.max(brilho, quina(Math.hypot(dx + 0.38 * raio, dy + 0.34 * raio), 0.75 * raio))
        }
        for (let i = 0; i < furos.length; i += 1) escuro = Math.max(escuro, 0.6 * (1 - degrau(raio * 0.5, raio * 1.05, Math.hypot(X - furos[i][0], Y - furos[i][1]))))
        pintarTom(tons, direta * (0.4 + 0.6 * claro), s)
        puxar(s, tons.faixa, (0.16 * degrau(0, 0.4, grao + 0.2) * degrau(0.3, 0.7, luz) + 0.75 * brilho) * claro)
        const salpico = ruido((X * 0.5) / k + 3, (Y * 0.5) / k + peca.sv)
        const q = limitar(velha * ferrugem * (1 + salpico), 0, 0.85)
        if (q > 0.02) enferrujar(s, q, limitar(0.5 + grao + salpico * 0.5, 0, 1), direta * claro)
        clarear(s, (0.58 + 0.42 * claro) * (1 - escuro))
        p.porCima?.(X, Y, s, direta)
        assentar(s)
      },
    },
  }
}

// ---------- a fita de ferro ----------

/** Uma barra chata que dobra pelo caminho (a longarina que cedeu): a largura dela fica sempre deitada, de través. */
export interface FitaDeFerro {
  readonly caminho: readonly Ponto3[]
  readonly larg: number
  readonly alto: number
  /** A ponta rasgada: quanto cada dente passa do fim, de um lado ao outro da fita (px). Vazio = corte reto. */
  readonly dentes?: readonly number[]
}

/** O mais claro que um pedaço da fita chega: virado para a luz ele passaria do tom das longarinas. */
const LUZ_DA_FITA = 0.68

export function fitaDeFerro(p: FitaDeFerro, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, o: OpcoesDoFerro): PecaNaVista {
  const { k } = o
  const L = LUZ_EM_PE[olhar]
  const n = p.caminho.length
  const rumos = p.caminho.map((_, i): Ponto => {
    const [a, b] = [p.caminho[Math.max(0, i - 1)], p.caminho[Math.min(n - 1, i + 1)]]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
  })
  const lado = (i: number, t: number): Ponto => {
    const q = p.caminho[i]
    return noOlhar([q[0] - rumos[i][1] * t, q[1] + rumos[i][0] * t, q[2]], olhar)
  }
  const meia = p.larg / 2
  const dentes = p.dentes ?? []
  const [fx, fy] = rumos[n - 1]
  const rasgada = dentes.map((passa, i): Ponto => {
    const [x, y] = lado(n - 1, meia - (p.larg * (i + 0.5)) / dentes.length)
    return [x + fx * passa, y + fy * passa]
  })
  const cara = poligono([...p.caminho.map((_, i) => lado(i, meia)), ...rasgada, ...p.caminho.map((_, i) => lado(i, -meia)).reverse()])
  const desce = olhar * p.alto
  const b = cara.b
  const forma: Forma = desce > 0 ? { b: [b[0], b[1], b[2], b[3] + desce], d: (x, y) => Math.min(cara.d(x, y), cara.d(x, y - desce)) } : cara
  const eixo = p.caminho.map((q) => noOlhar(q, olhar))
  // A luz de cada pedaço sai da inclinação dele: o ferro dobra em quinas, e só junto delas um tom passa ao outro.
  const pedacos = p.caminho.slice(1).map((q, i) => {
    const a = p.caminho[i]
    const [tx, ty] = [(rumos[i][0] + rumos[i + 1][0]) / 2, (rumos[i][1] + rumos[i + 1][1]) / 2]
    const [ex, ey] = [eixo[i + 1][0] - eixo[i][0], eixo[i + 1][1] - eixo[i][1]]
    const l = Math.hypot(ex, ey) || 1e-6
    const paraALuz = (-ey * LUZ[0] + ex * LUZ[1]) / l
    return { ex, ey, l, paraALuz, lado: paraALuz < 0 ? -1 : 1, luz: Math.min(LUZ_DA_FITA, interno(cruzar(unitario(somar(q, a, -1)), unitario([-ty, tx, 0])), L)) }
  })
  const claro = o.claro ?? 1
  const ferrugem = o.ferrugem ?? 0.6
  return {
    forma,
    mat,
    o: {
      bisel: 0,
      contorno: o.contorno ?? 0.34,
      metal: 0,
      semente: o.semente,
      projeta: o.afastada === undefined ? undefined : { dist: o.afastada, forca: 0.36, suave: 0.9 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const naFrente = desce > 0 && cara.d(X, Y) > 0
        const yy = naFrente ? Y - desce : Y
        let perto = Infinity
        let qual = 0
        let em = 0
        let c = 0
        for (let i = 0; i < n - 1; i += 1) {
          const { ex, ey, l } = pedacos[i]
          const [dx, dy] = [X - eixo[i][0], yy - eixo[i][1]]
          const t = limitar((dx * ex + dy * ey) / (l * l), 0, 1)
          const d = Math.hypot(dx - ex * t, dy - ey * t)
          if (d < perto) {
            perto = d
            qual = i
            em = t * l
            c = (dy * ex - dx * ey) / l
          }
        }
        const q = pedacos[qual]
        const ate = qual === n - 2 ? q.l - em : 99
        // Junto da dobra a luz vai a meio caminho da do pedaço vizinho.
        const vizinho = pedacos[em < q.l / 2 ? Math.max(0, qual - 1) : Math.min(n - 2, qual + 1)]
        const naDobra = quina(Math.min(em, q.l - em), 2.6 * k)
        const luz = q.luz + (vizinho.luz - q.luz) * 0.5 * naDobra
        const andou = qual * 13 + em
        const grao = ruido((andou * 0.07) / k + peca.su, (c * 0.14) / k + peca.sv)
        let direta = naFrente ? L[1] - 0.1 : luz + grao * 0.2
        if (!naFrente) direta += quina(meia - Math.abs(c) - 0.7 * k, 1.3 * k) * (c > 0 ? 1 : -1) * q.paraALuz * 0.62
        pintarTom(tons, direta * (0.4 + 0.6 * claro), s)
        if (!naFrente) {
          const longe = (c - q.lado * 0.2 * p.larg) / (0.16 * p.larg)
          puxar(s, tons.faixa, 0.5 * claro * Math.exp(-longe * longe) * degrau(0.15, 0.6, luz))
          // A cantoneira continua até o rasgo: o mesmo fio escuro ao comprido da longarina inteira.
          if (o.dobra !== undefined) clarear(s, 1 - 0.26 * quina(c + (q.lado * o.dobra * p.larg) / 2, 0.85 * k))
          // Na quina da dobra a tinta estalou.
          if (n > 2) puxar(s, tons.faixa, 0.5 * quina(Math.min(qual === 0 ? 99 : em, qual === n - 2 ? 99 : q.l - em), 1.1 * k) * degrau(-0.1, 0.3, ruido((c * 0.3) / k, qual + peca.su)))
        }
        // A ponta que rasgou está em metal vivo, e logo atrás dela a ferrugem já voltou.
        const rota = dentes.length === 0 ? 0 : 1 - degrau(0, 3.4 * k, ate)
        let velha = 0.75 * degrau(0.05, 0.4, ruido((andou * 0.06) / k + peca.sv, (c * 0.1) / k + 1.4))
        if (dentes.length > 0) velha = Math.max(velha, 0.8 * (1 - degrau(2 * k, 17 * k, ate)))
        const cobre = limitar(velha * ferrugem * (1 - 0.8 * rota), 0, 0.85)
        if (cobre > 0.02) enferrujar(s, cobre, limitar(0.5 + grao, 0, 1), direta)
        if (!naFrente) puxar(s, tons.faixa, 0.6 * rota * degrau(-0.2, 0.2, ruido((X * 0.4) / k, (Y * 0.4) / k + peca.su)))
        clarear(s, 0.58 + 0.42 * claro)
        assentar(s)
      },
    },
  }
}
