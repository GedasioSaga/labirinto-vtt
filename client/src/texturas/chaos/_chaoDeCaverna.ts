/**
 * A ROCHA DO CHÃO DE CAVERNA (22/12/2026): a caverna lisa, a de lascas e a pedra vulcânica são a mesma rocha, pintada em
 * aguada e partida ao meio de novo e de novo. Aqui moram as duas coisas que elas dividem: a aguada do fundo e a rocha
 * partida, que dá as LASCAS (o pedaço) e as TRINCAS (a racha entre dois pedaços). O ladrilho em blocos, o fio e a placa são
 * os dos Pisos gastos.
 *
 * A trinca sai da rocha partida, e não de um risco solto, porque é assim que ela acontece: a racha nova sempre morre
 * encostada numa mais velha. É daí que vêm o V, o Y e o L que quase fecham um caco sem ninguém desenhar letra.
 *
 * Tudo é medido em casas, num ladrilho de 8 que é um TORO: o que passa da borda entra do outro lado.
 */
import { fbm, type Rgb } from '../ruido'
import { espalhar, naVolta, sorteador } from '../espalhar'
import { BLOCO, CASAS, daTabela, fio, LADO, limitar, porPlaca, POR_CASA, primeiroTexel, puxar, tabelaDeRuido, TEXEL, ultimoTexel, type ChaoVelho, type Lado, type Peca, type Perfil } from './_pisosGastos'

export type Sorte = () => number
export type Ponto = readonly [number, number]

export const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()
export const vezes = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f]
export const meioTom = (a: Rgb, b: Rgb): Rgb => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
/** Um ruído de 0 a 1 no ladrilho, com a rampa entre `de` e `ate`. Recebe casas. */
export const mancha = (porLado: number, oitavas: number, semente: number, de: number, ate: number) => (x: number, y: number): number => {
  const t = limitar((fbm(x / CASAS, y / CASAS, porLado, oitavas, semente) - de) / (ate - de), 0, 1)
  return t * t * (3 - 2 * t)
}

// ---------- a aguada ----------

/** Uma cor lavada por cima da de baixo, em nuvens de beira macia. */
export interface Lavagem {
  readonly cor: Rgb
  /** Quantas nuvens cabem no lado do ladrilho e quantas oitavas tem a beira delas. */
  readonly nuvens: number
  readonly oitavas: number
  /** De onde a onde o ruído (-0,5 a 0,5) vira cor: rampa curta = beira de pincel, comprida = nuvem. */
  readonly de: number
  readonly ate: number
  readonly forca: number
  /** Para onde a nuvem estica: 1 e -1 dão a pincelada larga que sobe ou desce em diagonal, 0 dá a mancha redonda. */
  readonly rumo: -1 | 0 | 1
}

export interface Aguada {
  readonly semente: number
  readonly base: Rgb
  readonly lavagens: readonly Lavagem[]
  /** Quanto a pincelada comprida e o áspero da pedra clareiam e escurecem. */
  readonly pincel: number
  readonly aspero: number
}

/**
 * De quantos em quantos texels a nuvem é medida. O que se estica entre dois cantos é a cor pronta, e não o ruído: toda
 * lavagem aqui tem beira macia, e a conta por texel custava metade do tempo do ladrilho.
 */
const PASSO = 8
const CANTOS = BLOCO / PASSO + 1
/** O que cada canto guarda: a cor e o quanto a pincelada vira. */
const POR_CANTO = 4
/** A pincelada e o áspero, lidos girados. O passo em quartos fecha a volta: 1024 texels do ladrilho em 256 da tabela. */
let tabelas: { readonly pincel: Float32Array; readonly aspero: Float32Array } | null = null
const doPincel = (): NonNullable<typeof tabelas> => (tabelas ??= { pincel: tabelaDeRuido(4, 26, 5201), aspero: tabelaDeRuido(38, 38, 5202) })

/** O áspero da pedra num ponto do ladrilho, em casas, perto de -0,5 a 0,5: positivo olha para a luz. */
export const rugaEm = (x: number, y: number): number => {
  const { aspero } = doPincel()
  return daTabela(aspero, x * POR_CASA + 1, y * POR_CASA + 1) - daTabela(aspero, x * POR_CASA - 1, y * POR_CASA - 1)
}

/** O fundo pintado: as lavagens uma por cima da outra, e a pincelada que muda de rumo de um lugar para outro. */
export function aguada(a: Aguada): ChaoVelho['fundo'] {
  const cantos = new Float32Array(CANTOS * CANTOS * POR_CANTO)
  const medir = (u: number, v: number, o: number): void => {
    let [r, g, b] = a.base
    a.lavagens.forEach((l, k) => {
      // O ruído dá a volta em 1 nas duas contas, então u + v e u - v também dão: a nuvem estica sem abrir emenda.
      const t = limitar((fbm(u + l.rumo * v, v, l.nuvens, l.oitavas, a.semente + k * 7) - l.de) / (l.ate - l.de), 0, 1)
      const f = t * t * (3 - 2 * t) * l.forca
      r += (l.cor[0] - r) * f
      g += (l.cor[1] - g) * f
      b += (l.cor[2] - b) * f
    })
    cantos[o] = r
    cantos[o + 1] = g
    cantos[o + 2] = b
    cantos[o + 3] = limitar(fbm(u, v, 5, 1, a.semente + 91) * 3 + 0.5, 0, 1)
  }
  const linha = new Float32Array(CANTOS * POR_CANTO)
  return ({ tela }, x0, y0) => {
    const { pincel, aspero } = doPincel()
    for (let j = 0; j < CANTOS; j += 1) for (let i = 0; i < CANTOS; i += 1) medir((x0 + i * PASSO) / LADO, (y0 + j * PASSO) / LADO, (j * CANTOS + i) * POR_CANTO)
    let o = 0
    for (let y = 0; y < BLOCO; y += 1) {
      const j = Math.floor(y / PASSO) * CANTOS * POR_CANTO
      const fy = (y % PASSO) / PASSO
      for (let c = 0; c < linha.length; c += 1) linha[c] = cantos[j + c] + (cantos[j + CANTOS * POR_CANTO + c] - cantos[j + c]) * fy
      const Y = y0 + y
      for (let x = 0; x < BLOCO; x += 1) {
        const i = Math.floor(x / PASSO) * POR_CANTO
        const fx = (x % PASSO) / PASSO
        const X = x0 + x
        const deitada = daTabela(pincel, X * 0.75 + Y * 0.25, Y * 0.75 - X * 0.25)
        const caida = daTabela(pincel, X * 0.5 + Y * 0.5 + 90, Y * 0.5 - X * 0.5 + 40)
        const vira = linha[i + 3] + (linha[i + 7] - linha[i + 3]) * fx
        const luz = 1 + (deitada + (caida - deitada) * vira) * a.pincel + (daTabela(aspero, X + 1, Y + 1) - daTabela(aspero, X - 1, Y - 1)) * a.aspero
        tela[o] = (linha[i] + (linha[i + 4] - linha[i]) * fx) * luz
        tela[o + 1] = (linha[i + 1] + (linha[i + 5] - linha[i + 1]) * fx) * luz
        tela[o + 2] = (linha[i + 2] + (linha[i + 6] - linha[i + 2]) * fx) * luz
        o += 3
      }
    }
  }
}

// ---------- as trincas ----------

/** Um pedaço de trinca: a linha quebrada por onde ela passa, da raiz à ponta. */
export interface Trinca {
  readonly pontos: readonly Ponto[]
  /** Meia largura na raiz e na ponta, em casas. */
  readonly raiz: number
  readonly ponta: number
}

/** Como a rocha partida mostra as suas quebras. */
interface Trincado {
  readonly semente: number
  /** A menor distância entre duas juntas, em casas: juntas coladas somam os braços e viram uma aranha. */
  readonly folga: number
  /** Quanto a rocha está trincada no ponto, de 0 a 1. */
  readonly quanto: (x: number, y: number) => number
  /** De cada 100 rachas, quantas vão de ponta a ponta; as outras param no meio e deixam o caco aberto. */
  readonly inteiras: number
  /** Meia largura da raiz mais grossa, e do menor ao maior braço, em casas. */
  readonly grossura: number
  readonly braco: Ponto
  /** Com que chance sai cada um dos dois braços do lado: só um dá V e L, os dois dão Y. */
  readonly lados: Ponto
  /** Quanto os braços do lado fogem da racha de baixo, em radianos: 0 dá T e L, 0,5 dá Y. */
  readonly abre: number
  /** Quanto o braço comprido dobra no caminho, em radianos. */
  readonly quina: number
}

/**
 * As trincas que se veem: de cada junta saem até três braços, grossos na raiz e finos na ponta, que quase sempre param antes
 * da junta seguinte. É o que dá o V, o Y e o L que quase fecham um caco. A célula fechada lia como lama rachada, e a
 * linha torta, como graveto.
 */
export function trincar(juntas: readonly Junta[], t: Trincado): Trinca[] {
  const sorte = sorteador(t.semente)
  const usadas: Junta[] = []
  return juntas.flatMap((j) => {
    if (usadas.some((o) => Math.hypot(naVolta((o.x - j.x) / CASAS), naVolta((o.y - j.y) / CASAS)) * CASAS < t.folga)) return []
    usadas.push(j)
    const quanto = t.quanto(noLadrilho(j.x), noLadrilho(j.y))
    const grossura = t.grossura * (0.55 + 0.45 * quanto) * entre(sorte, 0.75, 1.1)
    const inteira = sorte() * 100 < t.inteiras
    const saem: Trinca[] = []
    /** Anda `comprimento` no rumo, em dois trechos com uma quina entre eles. */
    const andar = (rumo: number, comprimento: number): readonly Ponto[] => {
      const quina = entre(sorte, 0.35, 1) * t.quina * (sorte() < 0.5 ? -1 : 1)
      const meio = entre(sorte, 0.35, 0.65)
      // A quina abre para os dois lados: a ponta cai de volta na linha da racha.
      const [r0, r1] = [rumo - quina * (1 - meio), rumo + quina * meio]
      const dobra: Ponto = [j.x + Math.cos(r0) * comprimento * meio, j.y + Math.sin(r0) * comprimento * meio]
      return [[j.x, j.y], dobra, [dobra[0] + Math.cos(r1) * comprimento * (1 - meio), dobra[1] + Math.sin(r1) * comprimento * (1 - meio)]]
    }
    const braco = (v: Ponto, chance: number, fracao: number, desvio: number, raiz: number): void => {
      const comprimento = Math.min(Math.hypot(v[0], v[1]) * fracao, entre(sorte, t.braco[0], t.braco[1]) * (0.5 + 0.5 * quanto))
      const pontos = andar(Math.atan2(v[1], v[0]) + desvio, comprimento)
      if (sorte() < chance * (0.35 + 0.65 * quanto) && comprimento > t.braco[0] * 0.8) saem.push({ pontos, raiz, ponta: 0 })
    }
    if (quanto < 0.1) return []
    const haste = Math.hypot(j.haste[0], j.haste[1])
    if (inteira && j.primeira && haste < t.braco[1] * 1.4) saem.push({ pontos: andar(Math.atan2(j.haste[1], j.haste[0]), haste), raiz: grossura, ponta: grossura * 0.5 })
    else braco(j.haste, 0.95, entre(sorte, 0.4, 0.62), 0, grossura)
    // Para que lado a haste sai de cada braço: o desvio foge dela.
    const lado = (v: Ponto): number => (v[0] * j.haste[1] - v[1] * j.haste[0] > 0 ? -1 : 1)
    braco(j.a, t.lados[0], entre(sorte, 0.3, 0.75), lado(j.a) * t.abre * entre(sorte, 0.3, 1), grossura * 0.9)
    braco(j.b, t.lados[1], entre(sorte, 0.3, 0.75), lado(j.b) * t.abre * entre(sorte, 0.3, 1), grossura * 0.8)
    return saem
  })
}

/** O fio que afina da raiz à ponta, em dez passos: um perfil para cada quanto sobra no fim. */
const AFINA: readonly Perfil[] = Array.from({ length: 11 }, (_, q) => Float32Array.from({ length: 34 }, (_v, i) => 1 - (1 - q / 10) * Math.min(1, i / 32)))

/** As cores de uma trinca e o beiço dela: a beira de baixo, que olha para a luz, acende um fio. */
export interface TintaDaTrinca {
  readonly raiz: Rgb
  readonly ponta: Rgb
  readonly beico: Rgb
  readonly alfa: number
  /** Quanto o beiço acende e a que distância do fio, em casas. */
  readonly acende: number
  readonly longe: number
}

export function pintarTrinca(t: Trinca, tinta: TintaDaTrinca): Peca[] {
  const trechos = t.pontos.slice(1).map((p, i) => Math.hypot(p[0] - t.pontos[i][0], p[1] - t.pontos[i][1]))
  const total = trechos.reduce((s, c) => s + c, 0)
  let andou = 0
  return trechos.flatMap((comprimento, i) => {
    const de = andou / total
    andou += comprimento
    const ate = andou / total
    if (comprimento < 0.004) return []
    const [a, b] = [t.pontos[i], t.pontos[i + 1]]
    const w0 = t.raiz + (t.ponta - t.raiz) * de
    const w1 = t.raiz + (t.ponta - t.raiz) * ate
    const cor = (k: number): Rgb => [tinta.raiz[0] + (tinta.ponta[0] - tinta.raiz[0]) * k, tinta.raiz[1] + (tinta.ponta[1] - tinta.raiz[1]) * k, tinta.raiz[2] + (tinta.ponta[2] - tinta.raiz[2]) * k]
    return [
      fio({
        x: a[0],
        y: a[1],
        rumo: Math.atan2(b[1] - a[1], b[0] - a[0]),
        comprimento: comprimento + w1 * 0.8,
        meiaLargura: w0,
        curva: 0,
        perfil: AFINA[Math.round(limitar(w1 / w0, 0, 1) * 10)],
        pe: cor(de),
        ponta: cor(ate),
        alfa: tinta.alfa,
        dobra: 0,
        altura: tinta.longe,
        forca: tinta.acende,
        sombra: tinta.beico,
      }),
    ]
  })
}

const REDONDO: Perfil = Float32Array.from({ length: 34 }, (_, i) => Math.sqrt(Math.max(0, 1 - (i / 16 - 1) ** 2)))

/** Um furinho na pedra: escuro, comprido um nada, com a beira de baixo acesa. */
export const furinho = (x: number, y: number, raio: number, rumo: number, cor: Rgb, beico: Rgb): Peca =>
  fio({ x: x - Math.cos(rumo) * raio, y: y - Math.sin(rumo) * raio, rumo, comprimento: raio * 2, meiaLargura: raio * 0.72, curva: 0, perfil: REDONDO, pe: cor, ponta: cor, alfa: 0.85, dobra: 0, altura: 0.012, forca: 0.5, sombra: beico })

// ---------- as lascas ----------

/** Um pedaço da rocha partida: o meio dele e o contorno em volta do meio, em casas, no sentido dos lados da placa. */
export interface Caco {
  readonly x: number
  readonly y: number
  readonly contorno: readonly Ponto[]
  readonly raio: number
  readonly area: number
}

/** Onde uma racha encosta na de antes: o lugar, a haste até a outra ponta dela e os dois lados por onde a de antes segue. */
export interface Junta {
  readonly x: number
  readonly y: number
  readonly haste: Ponto
  readonly a: Ponto
  readonly b: Ponto
  /** Cada racha tem duas juntas: a primeira risca a que vai de ponta a ponta. */
  readonly primeira: boolean
}

export const noLadrilho = (t: number): number => t - Math.floor(t / CASAS) * CASAS

/** Corta o contorno pela reta: fica o lado de cá. */
function cortar(contorno: readonly Ponto[], nx: number, ny: number, longe: number): Ponto[] {
  const fica: Ponto[] = []
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const sa = nx * a[0] + ny * a[1] - longe
    const sb = nx * b[0] + ny * b[1] - longe
    if (sa <= 0) fica.push(a)
    if (sa < 0 === sb < 0) return
    const t = sa / (sa - sb)
    fica.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  })
  return fica
}

/** Do contorno aos lados que a placa lê, cada um recuado de `vao`. */
export function ladosDe(contorno: readonly Ponto[], vao: number): Lado[] {
  return contorno.flatMap((a, i): Lado[] => {
    const b = contorno[(i + 1) % contorno.length]
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (comprimento < 1e-6) return []
    const nx = (b[1] - a[1]) / comprimento
    const ny = -(b[0] - a[0]) / comprimento
    return [[nx, ny, nx * a[0] + ny * a[1] - vao]]
  })
}

/** O caco que ficou um tom acima ou abaixo do vizinho: a aguada parou na racha. Só muda a luz, então a nuvem segue por baixo. */
export function tingir(c: Caco, luz: number): Peca {
  return porPlaca({ x: c.x, y: c.y, raio: c.raio, lados: ladosDe(c.contorno, 0) }, 0.02, 0, (tela, q, _dx, _dy, s1) => {
    const k = 1 + (luz - 1) * limitar(0.5 - s1 / 0.02, 0, 1)
    const i = q * 3
    tela[i] *= k
    tela[i + 1] *= k
    tela[i + 2] *= k
  })
}

/**
 * Uma nódoa redonda e torta, de beira macia: puxa o chão para a cor dela, e a pincelada de baixo continua à vista. São três
 * pingos que se juntam: um só, redondo, lia como bolinha estampada.
 */
export function nodoa(x: number, y: number, raio: number, cor: Rgb, forca: number, sorte: Sorte): Peca {
  const vira = entre(sorte, 0, Math.PI)
  const [co, si] = [Math.cos(vira), Math.sin(vira)]
  const pingos = [1, entre(sorte, 0.5, 0.75), entre(sorte, 0.3, 0.6)].map((parte, k) => {
    const rumo = k * entre(sorte, 1.6, 2.6)
    const longe = k === 0 ? 0 : raio * entre(sorte, 0.6, 0.95)
    return { a: Math.cos(rumo) * longe, b: Math.sin(rumo) * longe, porA: 1 / (raio * parte), porB: 1 / (raio * parte * entre(sorte, 0.7, 1)) }
  })
  const caixa = Math.max(...pingos.map((p) => Math.hypot(p.a, p.b) + 1 / p.porA))
  const pintar: Peca['pintar'] = ({ tela }, ox, oy) => {
    const [x0, x1, y1] = [primeiroTexel(-caixa, ox), ultimoTexel(caixa, ox), ultimoTexel(caixa, oy)]
    for (let py = primeiroTexel(-caixa, oy); py <= y1; py += 1) {
      const dy = oy + py * TEXEL
      for (let px = x0; px <= x1; px += 1) {
        const dx = ox + px * TEXEL
        const a = dx * co + dy * si
        const b = dy * co - dx * si
        let perto = 1
        for (const p of pingos) perto = Math.min(perto, ((a - p.a) * p.porA) ** 2 + ((b - p.b) * p.porB) ** 2)
        // De 1 na beira a 0 no meio: a tinta enche logo e morre macia.
        const t = 1 - perto
        if (t > 0) puxar(tela, (py * BLOCO + px) * 3, cor[0], cor[1], cor[2], t * t * (3 - 2 * t) * forca)
      }
    }
  }
  return { x, y, w: caixa, h: caixa, pintar }
}

function areaEMeio(p: readonly Ponto[]): readonly [area: number, x: number, y: number] {
  let area = 0
  let x = 0
  let y = 0
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]
    const k = a[0] * b[1] - b[0] * a[1]
    area += k / 2
    x += ((a[0] + b[0]) * k) / 6
    y += ((a[1] + b[1]) * k) / 6
  })
  return [area, x / area, y / area]
}

/** Até onde o bloco pode chegar antes de um vizinho cortar, em casas, e as nove cópias do ladrilho em que o vizinho está. */
const ALCANCE = 3
const VIZINHOS: readonly Ponto[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y): Ponto => [x, y]))

/** O quanto a lasca é cheia: perto de 0 é um espeto, e quanto mais perto do círculo, mais alto. */
function cheia(p: readonly Ponto[]): number {
  const volta = p.reduce((soma, a, i) => soma + Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]), 0)
  return volta > 0 ? areaEMeio(p)[0] / (volta * volta) : 0
}

/**
 * A rocha partida: blocos de forma livre, e cada bloco racha ao meio, e a metade racha de novo, até chegar ao `tamanho`
 * (em casas) que o lugar pede. As lascas saem encaixadas, com três a seis lados e nenhuma igual à outra. De cada racha se
 * sorteiam uns `sorteios` cortes e fica o que dá as metades mais cheias: um só dá pontas finas, boas para trinca; dois dão
 * lasca de pedra em vez de espeto de vidro.
 */
export function partir(semente: number, blocos: number, sorteios: number, tamanho: (x: number, y: number) => number): { readonly cacos: readonly Caco[]; readonly juntas: readonly Junta[] } {
  const { pontos } = espalhar({ semente, dardos: Math.round((CASAS * CASAS * 12) / (blocos * blocos)), grade: 8, raio: () => blocos / CASAS / 2, fica: () => true, distanciaMinima: () => blocos / CASAS })
  const sorte = sorteador(semente + 1)
  const cacos: Caco[] = []
  const juntas: Junta[] = []
  const rachar = (contorno: readonly Ponto[], ox: number, oy: number): void => {
    const [area, mx, my] = areaEMeio(contorno)
    const alvo = tamanho(noLadrilho(ox + mx), noLadrilho(oy + my))
    if (area < 1e-4) return
    if (area < alvo * alvo * entre(sorte, 0.55, 1.5)) {
      const dentro = contorno.map((p): Ponto => [p[0] - mx, p[1] - my])
      cacos.push({ x: ox + mx, y: oy + my, contorno: dentro, raio: Math.max(...dentro.map((p) => Math.hypot(p[0], p[1]))), area })
      return
    }
    // Racha de través do lado comprido, com um desvio: sem ele sai mosaico.
    let xx = 0
    let xy = 0
    let yy = 0
    for (const [px, py] of contorno) {
      xx += (px - mx) ** 2
      xy += (px - mx) * (py - my)
      yy += (py - my) ** 2
    }
    const comprido = Math.atan2(2 * xy, xx - yy) / 2
    const cortes = Array.from({ length: sorteios }, () => {
      const rumo = comprido + entre(sorte, -0.85, 0.85)
      const [nx, ny] = [Math.cos(rumo), Math.sin(rumo)]
      const longe = nx * mx + ny * my + entre(sorte, -0.2, 0.2) * Math.sqrt(area)
      const metades = [cortar(contorno, nx, ny, longe), cortar(contorno, -nx, -ny, -longe)]
      return { nx, ny, longe, metades, nota: Math.min(...metades.map(cheia)) }
    })
    const { nx, ny, longe, metades } = cortes.reduce((melhor, c) => (c.nota > melhor.nota ? c : melhor))
    const pontas = contorno.flatMap((a, i): { p: Ponto; a: Ponto; b: Ponto }[] => {
      const b = contorno[(i + 1) % contorno.length]
      const sa = nx * a[0] + ny * a[1] - longe
      const sb = nx * b[0] + ny * b[1] - longe
      if (sa < 0 === sb < 0) return []
      const t = sa / (sa - sb)
      return [{ p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], a, b }]
    })
    if (pontas.length === 2) {
      pontas.forEach(({ p, a, b }, i) => {
        const outra = pontas[1 - i].p
        juntas.push({ x: ox + p[0], y: oy + p[1], haste: [outra[0] - p[0], outra[1] - p[1]], a: [a[0] - p[0], a[1] - p[1]], b: [b[0] - p[0], b[1] - p[1]], primeira: i === 0 })
      })
    }
    for (const metade of metades) rachar(metade, ox, oy)
  }
  for (const s of pontos) {
    let celula: Ponto[] = [[-ALCANCE, -ALCANCE], [ALCANCE, -ALCANCE], [ALCANCE, ALCANCE], [-ALCANCE, ALCANCE]]
    for (const o of pontos) {
      for (const [vx, vy] of VIZINHOS) {
        const dx = (o.x - s.x + vx) * CASAS
        const dy = (o.y - s.y + vy) * CASAS
        const longe = Math.hypot(dx, dy)
        if (longe > 0 && longe < ALCANCE * 2) celula = cortar(celula, dx / longe, dy / longe, longe / 2)
      }
    }
    rachar(celula, s.x * CASAS, s.y * CASAS)
  }
  return { cacos, juntas }
}
