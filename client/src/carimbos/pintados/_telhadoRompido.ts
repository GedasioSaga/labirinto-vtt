/**
 * O TELHADO QUE ABRIU, visto de cima (não é carimbo): a grade de telhas de duas águas com o rombo recortado telha a telha, o
 * colmo desfiado, a ripa, o caibro partido e a telha solta. Quem usa: `telhadoRompido.ts`.
 *
 * Tudo mora no referencial da CASA: `hx` corre com a cumeeira e `hy` desce a água, e o giro do carimbo leva os dois para a
 * tela. A luz faz o caminho contrário uma vez só, no começo, então a água de cima à esquerda é a clara em qualquer giro.
 *
 * O rombo é vazio de verdade: o que se vê por ele é o cômodo e quem está nele. Quem decide que ali já não tem telha é uma
 * telha inteira de cada vez; um corte liso no meio delas lia como buraco de tesoura.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { caixa } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { porTom } from '../../texturas/meioTermo/moveis/apoioDaRuinaDePedra'
import { levada } from '../../texturas/meioTermo/moveis/apoioDosCaixotes'
import { semEstourar } from '../../texturas/meioTermo/moveis/apoioDosFardosSacosEVasos'
import { luzDaQueda, porTabuaVelha } from '../../texturas/meioTermo/moveis/apoioDasTorresECabana'
import { tingir } from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import type { ContextoDoCarimbo } from './pintura'

/** Os três tons de uma coisa: na sombra, no meio e na luz. */
export type Tons = readonly [Rgb, Rgb, Rgb]

/** As meias medidas da casa (px): 6 x 5 casas. */
export const MEIA_CASA: Ponto = [167, 139]
const COLUNAS = 25
const FILEIRAS = 11
const LARGURA = (MEIA_CASA[0] * 2) / COLUNAS
const PASSO = MEIA_CASA[1] / FILEIRAS
/** A meia largura da telha de cumeeira e o comprimento dela à mostra. */
const MEIO_CUME = 6.6
const PASSO_DO_CUME = MEIA_CASA[0] * 2 / 21
/** De onde vem a luz, na tela: a dos móveis. */
const LUZ: Ponto = [-0.62, -0.48]

export const TELHA: Tons = [rgb('#6a3f33'), rgb('#925743'), rgb('#bd7d60')]
export const MADEIRA_VELHA: Tons = [rgb('#513f33'), rgb('#775e4a'), rgb('#a08870')]
export const PALHA: Tons = [rgb('#7a6034'), rgb('#aa8c4c'), rgb('#d8ba6c')]

/** O carimbo com a casa dele: o vaivém entre a casa e a tela e a luz já no referencial dela. */
export interface Casa {
  readonly c: ContextoDoCarimbo
  readonly cena: Cena
  readonly co: number
  readonly si: number
  readonly luz: Ponto
}

export function naCasa(c: ContextoDoCarimbo, cena: Cena): Casa {
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  return { c, cena, co, si, luz: [LUZ[0] * co + LUZ[1] * si, LUZ[1] * co - LUZ[0] * si] }
}

/** Da casa para a tela. */
export const naTela = ({ co, si }: Casa, hx: number, hy: number): Ponto => [hx * co - hy * si, hx * si + hy * co]

/**
 * Onde o telhado se foi: quanto (px) o ponto está para dentro do rombo; negativo = ainda coberto. Barata, porque é ela que
 * recorta a peça e a sombra que o telhado faz nos caibros.
 */
export type Rombo = (hx: number, hy: number) => number

/** Um rombo redondo de meias medidas (a, b). */
export const redondo = (x: number, y: number, a: number, b: number): Rombo => (hx, hy) => {
  const u = (hx - x) / a
  const v = (hy - y) / b
  return (1 - Math.sqrt(u * u + v * v)) * Math.min(a, b)
}

/** Um remendo: o pedaço redondo de telhado que sobrou, com o meio e as meias medidas (px da casa). */
export type Remendo = readonly [x: number, y: number, a: number, b: number]

/** O contrário do rombo: só sobrou telhado neste pedaço. */
const soNeste = (q: Remendo): Rombo => {
  const dele = redondo(...q)
  return (hx, hy) => -dele(hx, hy)
}

/** O mais perto de todos: há telha onde qualquer um dos pedaços tem. */
const soNestes = (pedacos: readonly Rombo[]): Rombo => (hx, hy) => {
  let fora = Infinity
  for (const f of pedacos) fora = Math.min(fora, f(hx, hy))
  return fora
}

/** A beira do rombo de telhas anda para dentro e para fora em ondas largas: é por esta que se sorteia e se recorta. */
const LONGE_DA_ONDA = 40
const ondulado = (rombo: Rombo, sem: number): Rombo => (hx, hy) => {
  const d = rombo(hx, hy)
  return d < -LONGE_DA_ONDA || d > LONGE_DA_ONDA ? d : d + 26 * ruido(hx * 0.028 + sem, hy * 0.028 + 3)
}

// ---------- a cobertura ----------

/** O que um telhado queimado muda: quanto de fuligem e onde a brasa ainda corre. */
export interface Queima {
  readonly fuligem: Rgb
  readonly brasa: Rgb
}

export interface Cobertura {
  /** O rombo, ou os remendos que sobraram quando quase tudo se foi. */
  readonly rombo: Rombo | readonly Remendo[]
  readonly tons: Tons
  readonly sem: number
  readonly queima?: Queima
}

/** A forma da cobertura: a casa sem o rombo, com `folga` px para a telha que ainda avança nele. Do remendo, só a caixa dele. */
function formaDaCobertura({ co, si }: Casa, rombo: Rombo, folga: number, so?: Remendo): Forma {
  const [a, b] = MEIA_CASA
  let [mx, my] = [0, 0]
  let [ex, ey] = [Math.abs(co) * a + Math.abs(si) * b, Math.abs(si) * a + Math.abs(co) * b]
  if (so !== undefined) {
    const cresce = 1 + (folga + 14) / Math.min(so[2], so[3])
    const [ra, rb] = [so[2] * cresce, so[3] * cresce]
    ;[mx, my] = [so[0] * co - so[1] * si, so[0] * si + so[1] * co]
    ;[ex, ey] = [Math.hypot(ra * co, rb * si), Math.hypot(ra * si, rb * co)]
  }
  return {
    b: [mx - ex, my - ey, mx + ex, my + ey],
    d(x, y) {
      const hx = x * co + y * si
      const hy = y * co - x * si
      const fx = Math.abs(hx) - a
      const fy = Math.abs(hy) - b
      const fora = fx > fy ? fx : fy
      if (fora > 0) return fora
      const noRombo = rombo(hx, hy) - folga
      return fora > noRombo ? fora : noRombo
    },
  }
}

/** Em quantas faixas a cobertura girada é cortada. */
const FAIXAS = 12

/**
 * A cobertura girada em faixas deitadas que não se cruzam, cada uma na largura que a casa tem ali: a 45 graus a caixa da casa
 * inteira é o dobro dela, e o motor varre a caixa três vezes (a peça, a grossura e a sombra).
 */
function emFaixas({ co, si }: Casa, forma: Forma): Forma[] {
  if (Math.abs(co * si) < 0.06) return [forma]
  const [a, b] = MEIA_CASA
  const cantos = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([hx, hy]): Ponto => [hx * co - hy * si, hx * si + hy * co])
  const [, y0, , y1] = forma.b
  return Array.from({ length: FAIXAS }, (_, i): Forma => {
    const [p0, p1] = [y0 + ((y1 - y0) * i) / FAIXAS, y0 + ((y1 - y0) * (i + 1)) / FAIXAS]
    const xs: number[] = []
    cantos.forEach(([ax, ay], k) => {
      const [bx, by] = cantos[(k + 1) % 4]
      if (ay >= p0 && ay <= p1) xs.push(ax)
      for (const p of [p0, p1]) if ((ay - p) * (by - p) < 0) xs.push(ax + ((bx - ax) * (p - ay)) / (by - ay))
    })
    const [antes, depois] = [i === 0 ? -Infinity : p0, i === FAIXAS - 1 ? Infinity : p1]
    return { b: [Math.min(...xs), p0, Math.max(...xs), p1], d: (x, y) => (y < antes || y >= depois ? 99 : forma.d(x, y)) }
  })
}

/** A grade: que telhas ainda estão, o tom de cada uma e que telhas de cumeeira sobraram. */
interface Grade {
  readonly tem: Uint8Array
  readonly tom: Float32Array
  readonly torta: Float32Array
  readonly cume: Uint8Array
}

function sortearGrade(rombo: Rombo, sem: number): Grade {
  const n = COLUNAS * FILEIRAS * 2
  const g: Grade = { tem: new Uint8Array(n), tom: new Float32Array(n), torta: new Float32Array(n), cume: new Uint8Array(21) }
  const foiEmbora = (hx: number, hy: number, i: number): boolean => rombo(hx, hy) + (hash(i, sem, 5101) - 0.5) * 15 > 0
  for (let lado = 0; lado < 2; lado += 1) {
    for (let j = 0; j < FILEIRAS; j += 1) {
      for (let i = 0; i < COLUNAS; i += 1) {
        const k = (lado * FILEIRAS + j) * COLUNAS + i
        const h = (q: number): number => hash(k, sem + q, 5102)
        // A beira de fora também perdeu telhas: mais no canto e na ponta do beiral.
        const daBeira = Math.min(i, COLUNAS - 1 - i, FILEIRAS - 1 - j)
        const caiu = daBeira === 0 && h(1) < 0.13
        g.tem[k] = caiu || foiEmbora((i + 0.5) * LARGURA - MEIA_CASA[0], (lado === 0 ? -1 : 1) * (j + 0.5) * PASSO, k) ? 0 : 1
        g.tom[k] = (h(2) - 0.5) * 0.62 + (h(3) < 0.08 ? 0.34 : 0)
        g.torta[k] = (h(4) - 0.5) * 0.22
      }
    }
  }
  for (let i = 0; i < 21; i += 1) g.cume[i] = foiEmbora((i + 0.5) * PASSO_DO_CUME - MEIA_CASA[0], 0, 700 + i) ? 0 : 1
  return g
}

/** Quanto da telha é capa (o resto é o canal entre duas), e quanto a ponta dela é redonda. */
const CAPA = 0.7
const BOJO = 0.36

/** O telhado de duas águas, telha a telha: capa e canal, a ponta clara, a sombra da fileira de cima e a cumeeira. */
export function porTelhas(casa: Casa, o: Cobertura, projeta: Projecao): void {
  const { co, si, luz } = casa
  const remendos = typeof o.rombo === 'function' ? undefined : o.rombo
  const rombos = typeof o.rombo === 'function' ? [o.rombo] : o.rombo.map(soNeste)
  const ondas = rombos.map((r) => ondulado(r, o.sem))
  const inteiro = soNestes(rombos)
  const { tem, tom, torta, cume } = sortearGrade(soNestes(ondas), o.sem)
  const cai = luzDaQueda(0.55, 2.4)
  const daAgua = [0.12 + cai(-luz[1]), 0.12 + cai(luz[1])]
  const indice = (i: number, j: number, lado: number): number => (lado * FILEIRAS + j) * COLUNAS + i
  const ha = (i: number, j: number, lado: number): boolean => i >= 0 && i < COLUNAS && j >= 0 && j < FILEIRAS && tem[indice(i, j, lado)] === 1
  const brasaFunda = o.queima === undefined ? o.tons[0] : misturar(o.queima.brasa, o.queima.fuligem, 0.6)
  /** Que telhas levam brasa na beira: ela corre em trechos, porque na volta toda lia como contorno. */
  const arde = tem.map((estaLa, k) => {
    const fileira = Math.floor(k / COLUNAS)
    const pega = 0.46 + 1.1 * ruido((k % COLUNAS) * 0.27 + o.sem, (fileira % FILEIRAS) * 0.36 + Math.floor(fileira / FILEIRAS) * 7)
    return o.queima !== undefined && estaLa === 1 && hash(k, o.sem, 5104) < pega ? 1 : 0
  })
  /** O tom da telha no ponto `q` (de -1 a 1, de través), a `daPonta` px da ponta dela e a `deCima` px da ponta da de cima. */
  const tomDaTelha = (k: number, lado: number, q: number, daPonta: number, deCima: number): number => {
    const aq = Math.abs(q)
    let t = daAgua[lado] + tom[k]
    if (aq < CAPA) {
      const v = q / CAPA
      t += 1.15 * v * luz[0] + 0.2 * (1 - v * v)
      if (daPonta < 2.4) t += 0.5 * (1 - daPonta / 2.4)
    } else t += -0.62 - 0.5 * ((aq - CAPA) / (1 - CAPA))
    if (deCima < 4.6) t -= 1.05 * (1 - Math.max(0, deCima) / 4.6)
    return t
  }
  const pinta: Textura = (_u, _v, x, y, _p, s, escala) => {
    const hx = x * co + y * si
    const hy = y * co - x * si
    const lado = hy < 0 ? 0 : 1
    const desce = Math.abs(hy)
    let t = 0
    let cobre = 0
    let daBrasa = Infinity
    const noCume = Math.min(20, Math.max(0, Math.floor((hx + MEIA_CASA[0]) / PASSO_DO_CUME)))
    if (desce < MEIO_CUME && cume[noCume] === 1) {
      const v = hy / MEIO_CUME
      const ao = (hx + MEIA_CASA[0]) / PASSO_DO_CUME - noCume
      t = 0.42 + 1.25 * v * luz[1] + (hash(noCume, o.sem, 5103) - 0.5) * 0.5 + (ao < 0.14 ? -0.8 * (1 - ao / 0.14) : ao > 0.86 ? 0.34 : 0) - (Math.abs(v) > 0.86 ? 0.5 : 0)
      cobre = 1
    } else {
      const w = (hx + MEIA_CASA[0]) / LARGURA
      const i = Math.min(COLUNAS - 1, Math.max(0, Math.floor(w)))
      const j = Math.min(FILEIRAS - 1, Math.floor(desce / PASSO))
      const q0 = (w - i) * 2 - 1
      const k = indice(i, j, lado)
      const q = Math.max(-1, Math.min(1, q0 + torta[k]))
      const arco = Math.abs(q0) < CAPA ? BOJO * PASSO * (q0 / CAPA) ** 2 : BOJO * PASSO
      const daPonta = (j + 1) * PASSO - arco - desce
      const deCima = desce - j * PASSO + arco
      if (tem[k] === 1) {
        cobre = limitar01(daPonta * escala + 0.5)
        // Sem vizinha, a beira da telha é recortada; com ela, a de lado continua.
        if (q0 < 0 && !ha(i - 1, j, lado)) cobre = Math.min(cobre, limitar01((q0 + CAPA + 0.12) * LARGURA * 0.5 * escala + 0.5))
        if (q0 > 0 && !ha(i + 1, j, lado)) cobre = Math.min(cobre, limitar01((CAPA + 0.12 - q0) * LARGURA * 0.5 * escala + 0.5))
        t = tomDaTelha(k, lado, q, daPonta, ha(i, j - 1, lado) ? deCima : 99) * cobre
      }
      if (cobre < 1 && ha(i, j + 1, lado) && ((j + 1) * PASSO - desce < 4.5 || tem[k] === 1)) {
        // O que a ponta redonda deixa ver, ou a cabeça da telha de baixo onde a de cima caiu.
        const resto = 1 - cobre
        t += (tomDaTelha(indice(i, j + 1, lado), lado, q, 99, tem[k] === 1 ? Math.max(0, -daPonta) : 1.6) - 0.1) * resto
        cobre = 1
      }
      if (arde[k] === 1) {
        // A brasa fica no lado da telha que perdeu a vizinha.
        if (j > 0 && !ha(i, j - 1, lado)) daBrasa = desce - j * PASSO
        if (j < FILEIRAS - 1 && !ha(i, j + 1, lado)) daBrasa = Math.min(daBrasa, daPonta)
        if (i > 0 && !ha(i - 1, j, lado)) daBrasa = Math.min(daBrasa, (q0 + CAPA + 0.12) * LARGURA * 0.5)
        if (i < COLUNAS - 1 && !ha(i + 1, j, lado)) daBrasa = Math.min(daBrasa, (CAPA + 0.12 - q0) * LARGURA * 0.5)
      }
      if (cobre > 0) t /= cobre
      if (desce < MEIO_CUME + 3.4 && cume[noCume] === 1) t -= 0.7 * (1 - (desce - MEIO_CUME) / 3.4)
    }
    s[5] = cobre
    if (cobre <= 0) return
    const mancha = ruido(hx * 0.045 + o.sem, hy * 0.045) + 0.5 * ruido(hx * 0.17, hy * 0.17 + 3)
    porTom(s, o.tons, t + 0.42 * mancha + 0.24 * ruido(x * 0.6, y * 0.6), 1)
    if (o.queima !== undefined) {
      const daqui = -inteiro(hx, hy)
      if (daqui < 90) tingir(s, o.queima.fuligem, limitar01(1.02 - (daqui - 26 * ruido(hx * 0.05, hy * 0.05 + 7)) / 74) * 0.86)
      const acesa = daBrasa < 6 ? limitar01(1.25 - daBrasa / (2.6 + 4 * ruido(hx * 0.35 + 5, hy * 0.35))) : 0
      if (acesa > 0) {
        // Vermelho fundo do lado da telha e laranja só na beira: de uma cor só, a brasa lia como fita colada.
        tingir(s, brasaFunda, acesa * 0.9)
        tingir(s, o.queima.brasa, acesa * acesa * 0.9)
        s[4] = acesa * acesa * 0.75
      }
    }
    semEstourar(s)
  }
  const formas = ondas.map((r, i) => formaDaCobertura(casa, r, 19, remendos?.[i]))
  porCobertura(casa, remendos === undefined ? emFaixas(casa, formas[0]) : formas, pinta, projeta)
}

/** A cobertura e, por baixo dela, a mesma um pouco para o lado da sombra, escura: é a grossura que a beira do rombo mostra. */
function porCobertura({ c, cena }: Casa, formas: readonly Forma[], pinta: Textura, projeta: Projecao): void {
  const grossura: Textura = (u, v, x, y, p, s, escala) => {
    pinta(u, v, x, y, p, s, escala)
    s[0] = 0x48
    s[1] = 0x36
    s[2] = 0x2c
    s[3] = 0.2 * ruido(x * 0.3, y * 0.3)
    s[4] = 0
  }
  for (const forma of formas) cena.partes.push(c.peca(forma, { classe: 'liso', rgb: [0x46, 0x33, 0x2a] }, { dx: 2.7, dy: 2.3, bisel: 0, contorno: 0, semente: 2, textura: grossura }))
  for (const forma of formas) cena.partes.push(c.peca(forma, { classe: 'liso', rgb: TELHA[1] }, { bisel: 0, contorno: 0, semente: 3, textura: pinta, projeta }))
}

/** Quantas camadas de colmo desce cada água, e quanto a ponta dos fios desencontra (px). */
const COLMOS = 5

/** O telhado de colmo de duas águas: camadas de fios que descem, a beira desfiada e o rolo amarrado na cumeeira. */
export function porColmo(casa: Casa, o: Cobertura & { readonly rombo: Rombo }, projeta: Projecao): void {
  const { co, si, luz } = casa
  const cai = luzDaQueda(0.6, 2.3)
  const daAgua = [0.12 + cai(-luz[1]), 0.12 + cai(luz[1])]
  const passo = (MEIA_CASA[1] - 4) / COLMOS
  const pinta: Textura = (_u, _v, x, y, _p, s, escala) => {
    const hx = x * co + y * si
    const hy = y * co - x * si
    const lado = hy < 0 ? 0 : 1
    const desce = Math.abs(hy)
    // O rombo e as pontas da casa acabam em fios: o risco corre com a água, então o ruído é esticado nela.
    let inteiro = -o.rombo(hx, hy)
    if (inteiro < 30) inteiro -= 15 * ruido(hx * 0.62 + lado * 9, hy * 0.045) + 20 * ruido(hx * 0.09, hy * 0.05 + o.sem)
    let daEmpena = MEIA_CASA[0] - Math.abs(hx) - 3
    if (daEmpena < 8) daEmpena -= 5 * ruido(hy * 0.4, lado * 5) + 5 * ruido(hy * 0.09, 3)
    let resta = limitar01(Math.min(inteiro, daEmpena) * escala * 0.7 + 0.5)
    const cheio = resta
    let t = 0
    let sombra = 0
    let falta = 1
    for (let j = Math.max(0, Math.floor((desce - 14) / passo)); j < COLMOS; j += 1) {
      const fio = ruido(hx * 0.56 + j * 13, j * 7.7 + lado * 5)
      const molho = ruido(hx * 0.12 + j * 5, j * 3.3 + lado)
      const ponta = (j + 1) * passo - 6 + 7 * fio + 9 * molho
      const cobre = limitar01((ponta - desce) * escala * 0.8 + 0.5)
      if (cobre > 0) {
        let aqui = daAgua[lado] + 1.1 * fio + 0.8 * ruido(hx * 1.05 + j * 3, desce * 0.05) + 0.8 * molho + 0.35 * ruido(desce * 0.1 + j, hx * 0.16) - sombra
        if (ponta - desce < 5) aqui += 0.4 * (1 - (ponta - desce) / 5)
        t += aqui * cobre * falta
        falta *= 1 - cobre
        if (cobre >= 1) break
      }
      sombra = desce - ponta < 8 ? 1.1 * (1 - Math.max(0, desce - ponta) / 8) : 0
    }
    resta *= 1 - falta
    s[5] = resta
    if (resta <= 0) return
    t /= 1 - falta
    if (desce < 8.5) {
      // O rolo da cumeeira, com uma amarra a cada palmo.
      const w = (hx + 500) / 21
      const naAmarra = Math.abs(w - Math.floor(w) - 0.5) * 21
      t = 0.3 + 1.2 * (hy / 8.5) * luz[1] + 0.9 * ruido(hx * 0.09, hy * 0.7) - (naAmarra < 1.7 ? 1.3 : 0) - (desce > 7 ? 0.5 : 0)
    } else if (desce < 13) t -= 0.7 * (1 - (desce - 8.5) / 4.5)
    // A palha de dentro, na beira do rombo, é mais escura: apanha chuva.
    if (cheio < 1 || inteiro < 9) t -= 0.35 * (1 - Math.min(1, inteiro / 9))
    porTom(s, o.tons, t + 0.4 * ruido(hx * 0.04 + o.sem, hy * 0.04), 1)
    semEstourar(s)
  }
  porCobertura(casa, emFaixas(casa, formaDaCobertura(casa, o.rombo, 26)), pinta, projeta)
}

// ---------- a madeira de baixo ----------

export interface Caibro {
  /** Onde ele está e de onde a onde vai, na casa (px). */
  readonly de: Ponto
  readonly ate: Ponto
  readonly larga: number
  readonly partidas: readonly [boolean, boolean]
}

/** Um pau da armação, por cima do vão: sem sombra no chão, que está um andar abaixo. O que caiu nele dá `alto` (px). */
export function porCaibro(casa: Casa, tons: Tons, q: Caibro, sem: number, quebra?: { readonly cor: Rgb; readonly brilho: number }, alto = 0): void {
  const [ax, ay] = naTela(casa, ...q.de)
  const [bx, by] = naTela(casa, ...q.ate)
  porTabuaVelha({ giro: 0, peca: casa.c.peca }, casa.cena, tons, {
    x: (ax + bx) / 2,
    y: (ay + by) / 2,
    ang: Math.atan2(by - ay, bx - ax),
    comprida: Math.hypot(bx - ax, by - ay),
    larga: q.larga,
    sem,
    partidas: q.partidas,
    alto,
    projeta: { dist: 2, forca: 0.3, suave: 1 },
    quebra,
  })
}

/** As ripas que ainda saem da beira do rombo, fileira a fileira: umas curtas, partidas; onde o rombo é estreito, inteiras. */
export function porRipas(casa: Casa, tons: Tons, rombo: Rombo, sem: number, sobra = 1, quebra?: { readonly cor: Rgb; readonly brilho: number }): void {
  const [a] = MEIA_CASA
  for (let lado = 0; lado < 2; lado += 1) {
    for (let j = 1; j < FILEIRAS; j += 1) {
      const hy = (lado === 0 ? -1 : 1) * (j * PASSO + 2.4)
      const h = (k: number): number => hash(j + lado * 20, sem + k, 5111)
      let dentro = Infinity
      for (let hx = -a; hx <= a + 8; hx += 8) {
        const aberto = hx <= a && rombo(hx, hy) > 0
        if (aberto && dentro === Infinity) dentro = hx
        if (aberto || dentro === Infinity) continue
        const [x0, x1] = [Math.max(-a, dentro - 22), Math.min(a, hx + 14)]
        const torto = (k: number): number => (h(k) - 0.5) * 3
        // Onde o rombo leva a empena embora não há onde pregar a ripa: sobra só a ponta do outro lado.
        const [semEsta, semAquela] = [dentro <= -a, hx > a]
        if (semEsta || semAquela) {
          const ponta = 24 + 44 * sobra * h(4)
          if (semEsta !== semAquela) porCaibro(casa, tons, semAquela ? { de: [x0, hy], ate: [x0 + ponta, hy + torto(5)], larga: 3.8, partidas: [false, true] } : { de: [x1, hy], ate: [x1 - ponta, hy + torto(5)], larga: 3.8, partidas: [false, true] }, sem + j * 7 + lado, quebra)
        } else if (x1 - x0 < 78 || h(1) < 0.12) porCaibro(casa, tons, { de: [x0, hy + torto(2)], ate: [x1, hy + torto(3)], larga: 3.8, partidas: [false, false] }, sem + j * 7 + lado, quebra)
        else {
          porCaibro(casa, tons, { de: [x0, hy], ate: [x0 + 28 + 30 * sobra * h(4), hy + torto(5)], larga: 3.8, partidas: [false, true] }, sem + j * 7 + lado, quebra)
          porCaibro(casa, tons, { de: [x1 - 28 - 30 * sobra * h(6), hy + torto(7)], ate: [x1, hy], larga: 3.8, partidas: [true, false] }, sem + j * 7 + lado + 3, quebra)
        }
        dentro = Infinity
      }
    }
  }
}

/** As ripas que sobraram num telhado sem telhas: pregadas em trechos, de um caibro a outro, com falhas entre eles. */
export function porRipasAosTrechos(casa: Casa, tons: Tons, caibros: readonly number[], sem: number): void {
  for (let lado = 0; lado < 2; lado += 1) {
    for (let j = 1; j < FILEIRAS; j += 1) {
      const hy = (lado === 0 ? -1 : 1) * (j * PASSO + 2.4)
      const h = (k: number): number => hash(j + lado * 20, sem + k, 5112)
      let i = Math.floor(h(0) * 3)
      let trecho = 0
      while (i < caibros.length - 1) {
        trecho += 1
        const ate = Math.min(caibros.length - 1, i + 1 + Math.floor(h(trecho * 3) * 2.4))
        const passa = (k: number): number => 5 + 20 * h(trecho * 3 + k)
        if (h(trecho * 3 + 40) < 0.62) porCaibro(casa, tons, { de: [Math.max(-MEIA_CASA[0], caibros[i] - passa(1)), hy + (h(trecho + 60) - 0.5) * 2.4], ate: [Math.min(MEIA_CASA[0], caibros[ate] + passa(2)), hy + (h(trecho + 70) - 0.5) * 2.4], larga: 3.8, partidas: [h(trecho + 80) < 0.5, h(trecho + 90) < 0.5] }, sem + j * 31 + lado * 7 + trecho)
        i = ate + 1 + Math.floor(h(trecho + 50) * 1.6)
      }
    }
  }
}

// ---------- a telha solta ----------

export interface TelhaSolta {
  /** Onde está, na casa (px), e o giro dela (rad) a partir da água. */
  readonly x: number
  readonly y: number
  readonly vira: number
  readonly sem: number
  /** Partida ao meio: só metade do comprimento. */
  readonly meia?: boolean
  /** No chão: ganha a sombra dela e o contato. */
  readonly noChao?: boolean
}

/** Uma telha fora do lugar: a capa inteira à mostra, com a ponta clara. */
export function porTelhaSolta(casa: Casa, tons: Tons, q: TelhaSolta): void {
  const { c, cena } = casa
  const h = (k: number): number => hash(q.sem, k, 5121)
  const [x, y] = naTela(casa, q.x, q.y)
  const ang = c.giro + q.vira + (q.y < 0 ? Math.PI : 0)
  const [m, L] = [LARGURA * 0.43, PASSO * (q.meia === true ? 0.42 : 0.68)]
  const forma = levada(caixa(-m, -L, m, L, 2.4), { x, y, ang })
  if (q.noChao === true) cena.sombras.push(contato(forma, 0.26), { forma, z: 4 })
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const [lx, ly] = [LUZ[0] * co + LUZ[1] * si, LUZ[1] * co - LUZ[0] * si]
  const claro = 0.16 + (h(1) - 0.5) * 0.6
  cena.partes.push(
    c.peca(forma, { classe: 'liso', rgb: tons[1] }, {
      bisel: 0,
      contorno: 0.24,
      semente: q.sem % 997,
      projeta: { dist: 2.6, forca: 0.42, suave: 1.2 },
      textura: (_u, _v, px, py, _p, s) => {
        const dx = px - x
        const dy = py - y
        const a = (dx * co + dy * si) / m
        const b = (dy * co - dx * si) / L
        let t = claro + 1.25 * a * lx + 0.3 * b * ly + 0.4 * ruido(px * 0.24 + q.sem, py * 0.24)
        if (b > 0.7) t += 0.5 * (b - 0.7) / 0.3
        if (b < -0.74) t -= 0.55
        porTom(s, tons, t, 1)
        semEstourar(s)
      },
    }),
  )
}

/** O tom de carvão de uma madeira que queimou. */
export const queimada = (tons: Tons, k: number): Tons => {
  const preto = rgb('#3a3431')
  return [misturar(tons[0], preto, k), misturar(tons[1], preto, k), misturar(tons[2], rgb('#6a605a'), k)]
}
