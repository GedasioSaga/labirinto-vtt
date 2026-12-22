/**
 * O CHÃO COM COISA CAÍDA, para a família Terra, areia e mata (22/12/2026): a terra batida, a areia com ondas e o folhiço da
 * mata são um fundo calmo com muita coisa miúda em cima. Cada textura diz o fundo e o que caiu nele; aqui moram a
 * silhueta das coisas (folha, palha, lasca, pedrisco) e a pintura.
 *
 * O ladrilho é pintado em BLOCOS, quando alguém pede o primeiro ponto de cada um, e cada coisa só pinta os texels da caixa
 * dela. Perguntar a cada texel quem passa por cima dele, como no capim, custava cinco vezes mais com o folhiço cheio.
 *
 * O ladrilho tem 8 casas e é um TORO: a coisa que passa da borda entra do outro lado.
 */
import { hash, passoSuave, type Rgb } from '../ruido'
import { espalhar, sorteador } from '../espalhar'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import type { DefinicaoDeTextura } from '../embutidas'

/** Lado do ladrilho em casas e em texels. */
export const CASAS = 8
export const LADO = 1024
const POR_CASA = LADO / CASAS
/** Um texel, em casas. */
const TEXEL = CASAS / LADO
/** Lado do bloco em texels (potência de 2) e quantos cabem no lado do ladrilho. */
const BLOCO = 64
const BLOCOS = LADO / BLOCO
/** Quantos blocos ficam guardados: duas fileiras do ladrilho e folga. A pintura anda de linha em linha e não volta. */
const GUARDADOS = 40
/** De quantos em quantos texels o fundo é amostrado, e a ondinha da areia, que é mais fina. */
const PASSO_DO_FUNDO = 4
const PASSO_DA_ONDA = 2

/** A luz, de cima à esquerda: para onde ela está, no chão. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61

/** A meia largura da silhueta ao longo do comprimento, de 0 a 1 em cada um dos passos. */
type Perfil = Float32Array
const PASSOS = 64
const perfil = (largura: (t: number) => number): Perfil => Float32Array.from({ length: PASSOS + 2 }, (_, i) => largura(Math.min(1, i / PASSOS)))
const oval = (t: number): number => (t ** 0.6 * (1 - t)) / 0.347
/** O cabinho: a primeira parte da folha, fina, e a lâmina no resto. */
const CABO = 0.14
const comCabo = (lamina: (t: number) => number) => (t: number): number => (t < CABO ? 0.13 : Math.max(0.13 * (1 - t), lamina((t - CABO) / (1 - CABO))))

/** As silhuetas, com o pé à esquerda e a ponta à direita. */
export const PERFIS = {
  /** Folha de bojo perto do pé e ponta fina. */
  folha: perfil(comCabo((t) => (t ** 0.55 * (1 - t) ** 1.25) / 0.327)),
  /** Folha comprida e estreita, de salgueiro. */
  lanca: perfil(comCabo((t) => (t ** 0.8 * (1 - t) ** 0.95) / 0.297)),
  /** Folha de carvalho: três bicos redondos de cada lado. */
  recortada: perfil(comCabo((t) => Math.sqrt(Math.max(0, 1 - (1.9 * t - 1.02) ** 2)) * (0.76 + 0.24 * Math.cos(t * Math.PI * 6.2 - 0.9)))),
  /** Folha partida: o corte pega o bojo. */
  partida: perfil((t) => Math.min(oval(t * 0.66), (1 - t) * 9)),
  /** Folhinha redonda. */
  redonda: perfil((t) => Math.sqrt(4 * t * (1 - t))),
  /** Palha e graveto: quase a mesma grossura, com as pontas cortadas. */
  palha: perfil((t) => Math.min(1, t * 14, (1 - t) * 8) * (1 - 0.3 * t)),
  /** Lasca: grossa num lado, morre em ponta no outro. */
  lasca: perfil((t) => Math.min(1, t * 9) * (1 - t) ** 0.75),
  /** Concha em leque: sai de um ponto e abre até a beira redonda. */
  leque: perfil((t) => (t < 0.62 ? 0.18 + (0.82 * t) / 0.62 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)))),
} as const
/** A maior meia largura de uma silhueta: fecha a faixa em que a folha pinta. */
const MAIOR_PERFIL = Math.max(...Object.values(PERFIS).flatMap((p) => [...p]))

/** O que toda coisa caída tem: o lugar, a cor e a sombra curta que ela faz no que está embaixo. */
interface Caida {
  /** O meio dela, em casas. */
  readonly x: number
  readonly y: number
  readonly cor: Rgb
  /** Quanto ela cobre o que está embaixo (1 = tudo). A meio enterrada cobre menos. */
  readonly alfa: number
  /** Quanto a sombra anda para baixo e para a direita, em casas, e quanto ela pesa. */
  readonly altura: number
  readonly forca: number
}

/** Folha, palha, lasca: uma silhueta comprida, que pode ser torta. */
export interface Tira extends Caida {
  readonly perfil: Perfil
  readonly rumo: number
  readonly comprimento: number
  readonly meiaLargura: number
  /** Quanto as pontas fogem para um lado, em comprimentos: em arco, e em quina (a palha quebrada no meio). */
  readonly curva: number
  readonly quina: number
  /** Quanto a ponta é cortada na diagonal, em larguras. */
  readonly vies: number
  /** Quanto as duas metades se separam em luz: a folha dobrada na nervura. */
  readonly dobra: number
  /** Quanto a nervura escurece. */
  readonly nervura: number
}

/** Pedrisco, pedra e torrão: um caco de lados retos com a quina gasta. */
export interface Caco extends Caida {
  /** Cada lado: para onde ele olha (cosseno e seno) e a que distância do meio está, em casas. */
  readonly lados: readonly (readonly [number, number, number])[]
  readonly raio: number
  /** Largura da quina gasta, em casas, e quanto ela clareia e escurece. */
  readonly quinaGasta: number
  readonly relevo: number
}

export type Coisa = Tira | Caco

/** Um sorteio novo, de 0 a 1, a cada chamada (`sorteador`, sempre na mesma ordem). */
export type Sorte = () => number

/** `quantas` coisas caídas ao acaso no ladrilho; `null` = nesse lugar não cai nada. */
export function soltas(semente: number, quantas: number, faz: (sorte: Sorte, x: number, y: number) => Coisa | null): Coisa[] {
  const sorte = sorteador(semente)
  return Array.from({ length: quantas }, () => faz(sorte, sorte() * CASAS, sorte() * CASAS)).filter((c) => c !== null)
}

interface Ninhos {
  readonly semente: number
  /** Distância mínima entre dois ninhos, em casas. */
  readonly espaco: number
  /** Quantas coisas tem o ninho: o menor, e quantas a mais no sorteio. */
  readonly quantas: readonly [number, number]
  /** Até onde o ninho se espalha, em casas. */
  readonly raio: number
  readonly fica: (u: number, v: number, sorteio: number) => boolean
}

/**
 * Coisa miúda em NINHOS, com vão livre entre eles: a distâncias iguais ela lia como confete. `perto` vai de 1, no meio do
 * ninho, a 0, na beira. `fica` escolhe DEPOIS de todos no lugar: recusado antes, o ninho deixava a vaga para outro, e o
 * chão ralo saía tão cheio quanto o cheio.
 */
export function emNinhos(n: Ninhos, faz: (sorte: Sorte, x: number, y: number, perto: number) => Coisa): Coisa[] {
  const espaco = n.espaco / CASAS
  const { pontos } = espalhar({ semente: n.semente, dardos: Math.round(6 / (espaco * espaco)), grade: 24, raio: () => espaco / 2, fica: () => true, distanciaMinima: () => espaco })
  const sorte = sorteador(n.semente + 1)
  return pontos.flatMap((p) =>
    !n.fica(p.x, p.y, p.c) ? [] :
    Array.from({ length: n.quantas[0] + Math.floor(p.a * (n.quantas[1] + 1)) }, (_, k) => {
      const longe = k === 0 ? 0 : (0.25 + 0.75 * sorte()) * n.raio * (0.6 + 0.4 * p.b)
      const lado = sorte() * Math.PI * 2
      return faz(sorte, p.x * CASAS + Math.cos(lado) * longe, p.y * CASAS + Math.sin(lado) * longe, 1 - longe / n.raio)
    }),
  )
}

export const escolher = <T>(sorte: Sorte, lista: readonly T[]): T => lista[Math.floor(sorte() * lista.length)]
export const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()

/** A forma de uma folha seca: a silhueta e o quanto ela é gorda, torta e dobrada. */
export type FormaDaFolha = Pick<Tira, 'perfil' | 'comprimento' | 'meiaLargura' | 'curva' | 'quina' | 'vies'> & { readonly aberta: number }

/** Folha seca qualquer: inteira, de salgueiro, de carvalho, partida, enrolada ou miúda. Só ovais, o chão lia como feijão. */
export function folhaSeca(sorte: Sorte, comprimento: number): FormaDaFolha {
  const qual = sorte()
  const gorda = comprimento * entre(sorte, 0.85, 1.15)
  const curva = entre(sorte, -0.25, 0.25)
  if (qual < 0.32) return { perfil: PERFIS.folha, comprimento, meiaLargura: gorda * 0.25, curva, quina: 0, vies: 0, aberta: 1 }
  if (qual < 0.5) return { perfil: PERFIS.lanca, comprimento: comprimento * 1.15, meiaLargura: gorda * 0.15, curva: curva * 1.3, quina: 0, vies: 0, aberta: 1 }
  if (qual < 0.66) return { perfil: PERFIS.recortada, comprimento: comprimento * 1.1, meiaLargura: gorda * 0.27, curva: curva * 0.6, quina: 0, vies: 0, aberta: 0.8 }
  if (qual < 0.82) return { perfil: PERFIS.partida, comprimento: comprimento * 0.8, meiaLargura: gorda * 0.24, curva: curva * 0.6, quina: 0, vies: entre(sorte, -0.8, 0.8), aberta: 1 }
  // A folha que secou enrolada: estreita, em meia-lua, com um lado aceso e o outro na sombra.
  if (qual < 0.94) return { perfil: PERFIS.lanca, comprimento, meiaLargura: gorda * 0.12, curva: 0.38 * Math.sign(curva || 1), quina: 0, vies: 0, aberta: 1.7 }
  return { perfil: PERFIS.redonda, comprimento: comprimento * 0.55, meiaLargura: gorda * 0.19, curva: 0, quina: 0, vies: 0, aberta: 0.8 }
}

/** Os lados de um caco, sorteados em volta: `chato` estica o caco num rumo. */
export function ladosDoCaco(sorte: Sorte, quantos: number, raio: number, chato: number): Caco['lados'] {
  const giro = sorte() * Math.PI * 2
  const rumo = sorte() * Math.PI
  return Array.from({ length: quantos }, (_, i) => {
    const a = giro + ((i + (sorte() - 0.5) * 0.55) / quantos) * Math.PI * 2
    const longe = raio * (0.8 + 0.2 * sorte()) * (1 - chato * Math.abs(Math.sin(a - rumo)))
    return [Math.cos(a), Math.sin(a), longe] as const
  })
}

export interface ChaoComCoisas {
  /** A cor do fundo no ponto do ladrilho, de 0 a 1. Só manchas: é amostrada de 4 em 4 texels, e o meio sai dos cantos. */
  readonly fundo: (u: number, v: number) => Rgb
  /** A ondinha da areia no texel, fina demais para os cantos do fundo: 1 = a crista acesa, -1 = a cova. */
  readonly onda?: { readonly em: (x: number, y: number) => number; readonly crista: Rgb; readonly cova: Rgb }
  /** O que caiu nele, do de baixo para o de cima. Só roda quando alguém pede a primeira cor. */
  readonly caidas: () => readonly Coisa[]
  /** O tom fundo da mesma família para onde a sombra puxa: escurecer a cor puxava para o cinza. */
  readonly sombra: Rgb
  /** Quanto o grão miúdo clareia e escurece. */
  readonly grao: number
  readonly semente: number
}

/** Metade da caixa de uma coisa, em casas, já com a sombra. */
function alcance(c: Coisa): readonly [number, number] {
  const folga = TEXEL * 2 + c.altura * 1.6
  if ('lados' in c) return [c.raio + folga, c.raio + folga]
  const longo = c.comprimento / 2
  const largo = c.meiaLargura + (Math.abs(c.curva) + Math.abs(c.quina)) * c.comprimento * 0.5
  const co = Math.abs(Math.cos(c.rumo))
  const si = Math.abs(Math.sin(c.rumo))
  return [co * longo + si * largo + folga, si * longo + co * largo + folga]
}

/** Para cada bloco, as coisas que chegam nele, na ordem em que caíram. */
function repartir(coisas: readonly Coisa[]): readonly (readonly Coisa[])[] {
  const blocos: Coisa[][] = Array.from({ length: BLOCOS * BLOCOS }, () => [])
  const porCasa = BLOCOS / CASAS
  for (const c of coisas) {
    const [w, h] = alcance(c)
    const x1 = Math.floor((c.x + w) * porCasa)
    const y1 = Math.floor((c.y + h) * porCasa)
    for (let y = Math.floor((c.y - h) * porCasa); y <= y1; y += 1) {
      for (let x = Math.floor((c.x - w) * porCasa); x <= x1; x += 1) blocos[(y & (BLOCOS - 1)) * BLOCOS + (x & (BLOCOS - 1))].push(c)
    }
  }
  return blocos
}

/** Pinta um texel: a sombra no que está embaixo e a coisa por cima dela. */
function por(tela: Float32Array, i: number, sombra: Rgb, cai: number, cor: Rgb, luz: number, cobre: number): void {
  for (let q = 0; q < 3; q += 1) {
    const chao = tela[i + q] + (sombra[q] - tela[i + q]) * cai
    tela[i + q] = chao + (cor[q] * luz - chao) * cobre
  }
}

/** A distância com sinal até a borda da tira e onde o ponto cai nela (0 a 1 no comprimento, -1 a 1 na largura). */
const NA_TIRA = new Float64Array(3)
function medirTira(t: Tira, a: number, e: number): void {
  const s = (a + t.vies * e) / t.comprimento + 0.5
  const meio = s - 0.5
  const lado = e - t.comprimento * (t.curva * 2 * meio * meio + t.quina * Math.abs(meio))
  if (s <= 0 || s >= 1) {
    const fora = (s <= 0 ? -s : s - 1) * t.comprimento
    NA_TIRA[0] = Math.sqrt(fora * fora + lado * lado)
    NA_TIRA[1] = s <= 0 ? 0 : 1
    NA_TIRA[2] = 0
    return
  }
  const k = s * PASSOS
  const i = Math.floor(k)
  const w = t.meiaLargura * (t.perfil[i] + (t.perfil[i + 1] - t.perfil[i]) * (k - i))
  NA_TIRA[0] = Math.abs(lado) - w
  NA_TIRA[1] = s
  NA_TIRA[2] = w > 1e-6 ? Math.max(-1, Math.min(1, lado / w)) : 0
}

/** A borda das coisas, em casas: macia o bastante para não serrilhar, firme de perto. */
const MACIO = TEXEL * 1.7

/** Onde, ao longo da linha de texels, `k * x + resto` fica entre `de` e `ate`. */
function trecho(k: number, resto: number, de: number, ate: number): readonly [number, number] {
  if (Math.abs(k) < 1e-9) return resto >= de && resto <= ate ? [-Infinity, Infinity] : [Infinity, -Infinity]
  const p = (de - resto) / k
  const q = (ate - resto) / k
  return p < q ? [p, q] : [q, p]
}

/** Pinta a coisa nos texels do bloco. (ox, oy) é o primeiro texel do bloco em relação ao meio dela, em casas. */
function pintarTira(tela: Float32Array, t: Tira, ox: number, oy: number, sombra: Rgb): void {
  const [, h] = alcance(t)
  const y0 = Math.max(0, Math.ceil((-h - oy) * POR_CASA))
  const y1 = Math.min(BLOCO - 1, Math.floor((h - oy) * POR_CASA))
  const co = Math.cos(t.rumo)
  const si = Math.sin(t.rumo)
  // Quanto cada metade olha para a luz, e a ponta.
  const luzDoLado = -si * LUZ_X + co * LUZ_Y
  const luzDaPonta = co * LUZ_X + si * LUZ_Y
  const longeA = -(LUZ_X * co + LUZ_Y * si) * t.altura
  const longeE = -(-LUZ_X * si + LUZ_Y * co) * t.altura
  const macioDaSombra = (MACIO + t.altura * 0.9) * 0.6
  // A faixa da folha e da sombra dela, de lado (e) e ao longo (a). A caixa reta em volta de uma folha de viés tem mais canto
  // vazio do que folha: andar só na faixa tirou uns 10% do tempo do folhiço cheio, com o mesmo desenho.
  const sobra = t.forca > 0 ? Math.max(MACIO / 2, macioDaSombra) : MACIO / 2
  const ponta = 0.5 + sobra / t.comprimento
  const arco = t.comprimento * t.curva * 2 * ponta * ponta
  const quebra = t.comprimento * t.quina * ponta
  const largo = t.meiaLargura * MAIOR_PERFIL + sobra
  const e0 = Math.min(0, arco) + Math.min(0, quebra) + Math.min(0, longeE) - largo
  const e1 = Math.max(0, arco) + Math.max(0, quebra) + Math.max(0, longeE) + largo
  const longo = t.comprimento / 2 + sobra + Math.abs(t.vies) * Math.max(-e0, e1)
  for (let y = y0; y <= y1; y += 1) {
    const dy = oy + y * TEXEL
    const [aDe, aAte] = trecho(co, dy * si, Math.min(0, longeA) - longo, Math.max(0, longeA) + longo)
    const [eDe, eAte] = trecho(-si, dy * co, e0, e1)
    const x1 = Math.min(BLOCO - 1, Math.floor((Math.min(aAte, eAte) - ox) * POR_CASA))
    for (let x = Math.max(0, Math.ceil((Math.max(aDe, eDe) - ox) * POR_CASA)); x <= x1; x += 1) {
      const dx = ox + x * TEXEL
      const a = dx * co + dy * si
      const e = -dx * si + dy * co
      let cai = 0
      if (t.forca > 0) {
        medirTira(t, a - longeA, e - longeE)
        cai = NA_TIRA[0] >= macioDaSombra ? 0 : t.forca * passoSuave(macioDaSombra, -macioDaSombra, NA_TIRA[0])
      }
      medirTira(t, a, e)
      const cobre = Math.max(0, Math.min(1, 0.5 - NA_TIRA[0] / MACIO)) * t.alfa
      if (cobre <= 0 && cai <= 0) continue
      const q = NA_TIRA[2]
      const beira = q * q
      const nervura = t.nervura * Math.max(0, 1 - Math.abs(q) * 3.2)
      const luz = 1 + t.dobra * luzDoLado * (Math.max(-1, Math.min(1, q * 2.4)) + q * beira) + 0.07 * luzDaPonta * (NA_TIRA[1] - 0.5) - nervura
      por(tela, (y * BLOCO + x) * 3, sombra, cai, t.cor, luz, cobre)
    }
  }
}

/** A distância com sinal até a borda do caco e quanto o lado mais perto olha para a luz. */
const NO_CACO = new Float64Array(2)
function medirCaco(c: Caco, x: number, y: number): void {
  let d = -Infinity
  let olha = 0
  for (const [co, si, longe] of c.lados) {
    const k = co * x + si * y - longe
    if (k <= d) continue
    d = k
    olha = co * LUZ_X + si * LUZ_Y
  }
  NO_CACO[0] = d
  NO_CACO[1] = olha
}

function pintarCaco(tela: Float32Array, c: Caco, ox: number, oy: number, sombra: Rgb): void {
  const [w] = alcance(c)
  const x0 = Math.max(0, Math.ceil((-w - ox) * POR_CASA))
  const x1 = Math.min(BLOCO - 1, Math.floor((w - ox) * POR_CASA))
  const y0 = Math.max(0, Math.ceil((-w - oy) * POR_CASA))
  const y1 = Math.min(BLOCO - 1, Math.floor((w - oy) * POR_CASA))
  const macioDaSombra = MACIO + c.altura * 0.9
  for (let y = y0; y <= y1; y += 1) {
    const dy = oy + y * TEXEL
    for (let x = x0; x <= x1; x += 1) {
      const dx = ox + x * TEXEL
      medirCaco(c, dx + LUZ_X * c.altura, dy + LUZ_Y * c.altura)
      const cai = c.forca * passoSuave(macioDaSombra * 0.6, -macioDaSombra * 0.6, NO_CACO[0])
      medirCaco(c, dx, dy)
      const cobre = Math.max(0, Math.min(1, 0.5 - NO_CACO[0] / MACIO)) * c.alfa
      if (cobre <= 0 && cai <= 0) continue
      const luz = 1 + c.relevo * NO_CACO[1] * passoSuave(-c.quinaGasta, 0, NO_CACO[0])
      por(tela, (y * BLOCO + x) * 3, sombra, cai, c.cor, luz, cobre)
    }
  }
}

/** A cor de um ponto do ladrilho, de 0 a 1. */
export type CorDoChao = DefinicaoDeTextura['cor']

const volta = (d: number): number => d - Math.round(d / CASAS) * CASAS

/** Um campo do bloco sabido só de `passo` em `passo` texels, com a primeira fileira do bloco seguinte: o meio sai dos cantos. */
function encher(para: Float32Array | Float64Array, cantos: Float32Array, passo: number, canais: number): void {
  const porLinha = (BLOCO / passo + 1) * canais
  for (let y = 0; y < BLOCO; y += 1) {
    for (let x = 0; x < BLOCO; x += 1) {
      const fx = (x % passo) / passo
      const canto = Math.floor(y / passo) * porLinha + Math.floor(x / passo) * canais
      for (let q = 0; q < canais; q += 1) {
        const k = canto + q
        const cima = cantos[k] + (cantos[k + canais] - cantos[k]) * fx
        const baixo = cantos[k + porLinha] + (cantos[k + porLinha + canais] - cantos[k + porLinha]) * fx
        para[(y * BLOCO + x) * canais + q] = cima + ((baixo - cima) * (y % passo)) / passo
      }
    }
  }
}

/** O fundo do bloco: as manchas e, na areia, a ondinha por cima delas. */
function pintarFundo(tela: Float32Array, c: ChaoComCoisas, bx: number, by: number): void {
  const deCores = BLOCO / PASSO_DO_FUNDO + 1
  const cores = new Float32Array(deCores * deCores * 3)
  for (let i = 0; i < deCores * deCores; i += 1) {
    const cor = c.fundo((bx * BLOCO + (i % deCores) * PASSO_DO_FUNDO + 0.5) / LADO, (by * BLOCO + Math.floor(i / deCores) * PASSO_DO_FUNDO + 0.5) / LADO)
    for (let q = 0; q < 3; q += 1) cores[i * 3 + q] = cor[q]
  }
  encher(tela, cores, PASSO_DO_FUNDO, 3)
  if (c.onda === undefined) return
  const { em, crista, cova } = c.onda
  const deOndas = BLOCO / PASSO_DA_ONDA + 1
  const cantos = new Float32Array(deOndas * deOndas)
  for (let i = 0; i < cantos.length; i += 1) cantos[i] = em(bx * BLOCO + (i % deOndas) * PASSO_DA_ONDA, by * BLOCO + Math.floor(i / deOndas) * PASSO_DA_ONDA)
  const ondas = new Float64Array(BLOCO * BLOCO)
  encher(ondas, cantos, PASSO_DA_ONDA, 1)
  for (let i = 0; i < ondas.length; i += 1) {
    const para = ondas[i] > 0 ? crista : cova
    for (let q = 0; q < 3; q += 1) tela[i * 3 + q] += (para[q] - tela[i * 3 + q]) * Math.abs(ondas[i])
  }
}

/** Um canal da cor pronto para a tela: inteiro, de 0 a 255. */
const canal = (c: number): number => Math.round(Math.min(255, Math.max(0, c)))

function pintarBloco(c: ChaoComCoisas, coisas: readonly Coisa[], bx: number, by: number): Int32Array {
  const tela = new Float32Array(BLOCO * BLOCO * 3)
  pintarFundo(tela, c, bx, by)
  const meio = (BLOCO / 2) * TEXEL
  for (const k of coisas) {
    // Do meio do bloco pela volta mais curta: a coisa do outro lado da emenda entra no lugar certo.
    const ox = volta(bx * BLOCO * TEXEL + meio - k.x) - meio + TEXEL / 2
    const oy = volta(by * BLOCO * TEXEL + meio - k.y) - meio + TEXEL / 2
    if ('lados' in k) pintarCaco(tela, k, ox, oy, c.sombra)
    else pintarTira(tela, k, ox, oy, c.sombra)
  }
  const pronto = new Int32Array(BLOCO * BLOCO)
  for (let i = 0; i < pronto.length; i += 1) {
    const grao = 1 + (hash(bx * BLOCO + (i % BLOCO), by * BLOCO + Math.floor(i / BLOCO), c.semente + 5) - 0.5) * c.grao
    pronto[i] = (canal(tela[i * 3] * grao) << 16) | (canal(tela[i * 3 + 1] * grao) << 8) | canal(tela[i * 3 + 2] * grao)
  }
  return pronto
}

/** A cor do chão com o que caiu nele. */
export function chaoComCoisas(c: ChaoComCoisas): CorDoChao {
  let repartidas: readonly (readonly Coisa[])[] | null = null
  const blocos = new Map<number, Int32Array>()
  let chaveDoUltimo = -1
  let ultimo = new Int32Array(0)
  const bloco = (chave: number): Int32Array => {
    const pronto = blocos.get(chave)
    if (pronto !== undefined) return pronto
    repartidas ??= repartir(c.caidas())
    const novo = pintarBloco(c, repartidas[chave], chave % BLOCOS, Math.floor(chave / BLOCOS))
    if (blocos.size >= GUARDADOS) {
      for (const velho of blocos.keys()) {
        blocos.delete(velho)
        break
      }
    }
    blocos.set(chave, novo)
    return novo
  }
  const texel = (x: number, y: number): number => {
    const chave = ((y & (LADO - 1)) >> 6) * BLOCOS + ((x & (LADO - 1)) >> 6)
    if (chave !== chaveDoUltimo) {
      ultimo = bloco(chave)
      chaveDoUltimo = chave
    }
    return ultimo[(y & (BLOCO - 1)) * BLOCO + (x & (BLOCO - 1))]
  }
  return (u, v) => {
    const x = (u - Math.floor(u)) * LADO - 0.5
    const y = (v - Math.floor(v)) * LADO - 0.5
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const a = texel(ix, iy)
    // No ladrilho inteiro cada pedido cai num texel; na metade e na miniatura, entre quatro.
    if (fx < 1e-6 && fy < 1e-6) return a
    const b = texel(ix + 1, iy)
    const d = texel(ix, iy + 1)
    const e = texel(ix + 1, iy + 1)
    let cor = 0
    for (const s of [16, 8, 0]) {
      const cima = ((a >> s) & 255) * (1 - fx) + ((b >> s) & 255) * fx
      const baixo = ((d >> s) & 255) * (1 - fx) + ((e >> s) & 255) * fx
      cor |= Math.round(cima * (1 - fy) + baixo * fy) << s
    }
    return cor
  }
}

/** Como estas texturas entram no catálogo (`embutidas.ts`): 8 casas por ladrilho, um cartão por peça, uma forma por versão. */
export function formaDaPeca(grupo: string, nome: string, id: string, forma: string, cor: CorDoChao, vida: VidaDoChao): DefinicaoDeTextura {
  return { id, nome, escala: 64, casas: CASAS, lado: LADO, forma: { grupo, nome: forma }, cor, vida }
}
