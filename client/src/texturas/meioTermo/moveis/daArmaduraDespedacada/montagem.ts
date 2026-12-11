/**
 * A MONTAGEM da armadura despedaçada (`../armaduraDespedacada.ts`): os materiais fixos, a luz do aço, o lugar de
 * cada peça na pegada, a textura do aço de batalha com os relevos, e as ferramentas que põem cada peça, a sombra e
 * os rebites. Saíram de `armaduraDespedacada.ts` na Fase 3 da arrumação (11/12/2026), sem mudar nada.
 */
import { rgb, type Rgb } from '../../../ruido'
import { elipse, type Forma, type Ponto } from '../formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from '../motor'
import { materialDaPeca, type ContextoDoMovel } from '../contexto'

// ---------- os materiais fixos ----------

/** O aço de batalha: o do manequim um tom abaixo (não é o polido de vitrine), e o vão escuro de dentro das peças. */
export const ACO: MaterialDaPeca = { classe: 'metal', rgb: [0x9e, 0xa4, 0xa9] }
export const VAO: MaterialDaPeca = { classe: 'liso', rgb: [0x34, 0x31, 0x30] }
/** O couro das tiras e o latão dos rebites e das fivelas (os do manequim). */
export const COURO: MaterialDaPeca = { classe: 'liso', rgb: [0x6e, 0x4a, 0x33] }
export const LATAO = materialDaPeca('latao')
/**
 * O escudo: as tábuas de pinho, a pintura gasta e a asna clara do escudo do manequim. A pintura é azul, e não
 * o vinho do manequim: no chão, ao lado de uma armadura caída, uma mancha vermelha podia passar por sangue.
 */
export const TABUAS_DO_ESCUDO = materialDaPeca('pinho')
export const TINTA: MaterialDaPeca = { classe: 'liso', rgb: [0x41, 0x55, 0x72] }
export const TINTA_CLARA: MaterialDaPeca = { classe: 'liso', rgb: [0xd0, 0xc3, 0x9c] }
/**
 * O pó dos ossos: o de baixo (a mancha em que a armadura está) mais escuro que a lajota clara e mais cinza que
 * a terra, para o aço claro ler nos dois chãos; o de cima (os montinhos que cobrem as peças) mais claro.
 */
export const PO_DE_BAIXO: MaterialDaPeca = { classe: 'liso', rgb: [0x90, 0x81, 0x6b] }
export const PO: MaterialDaPeca = { classe: 'liso', rgb: [0xa8, 0x9a, 0x82] }
/** O escuro em que o pixel escuro demais é levantado: o do ferro (o do canhão e do manequim, em que a nogueira do padrão deixava a fresta do elmo vermelha). */
export const ESCURO_DO_FERRO: Rgb = rgb('#4a4541')

// ---------- a luz do aço ----------

/** De onde vem a luz (a do motor) e o meio-caminho entre ela e o olho, onde o metal brilha. */
export const LUZ_X = -0.62
export const LUZ_Y = -0.48
export const LUZ_Z = 0.62
export const MEIO_X = -0.344
export const MEIO_Y = -0.267
export const MEIO_Z = 0.9
/** Quanto o relevo de cada peça muda a luz, e o quanto o ponto de brilho é pequeno. */
export const FORCA_DO_RELEVO = 0.8
export const EXPOENTE_DO_REFLEXO = 26
/** O brilho que o motor soma no chanfro: contido (o do manequim polido é 0,6). */
export const BRILHO_DO_CHANFRO = 0.32
/** O ponto de brilho de cada peça vale um quarto menos: o aço de batalha é riscado e opaco, não espelho. */
export const OPACO_DO_ACO = 0.75
/** O sulco de um risco de golpe: a meia largura (px do desenho), o escuro da parede que dá as costas para a luz, o fio claro da outra e o quanto as pontas afinam. */
export const MEIO_RISCO = 0.34
export const FUNDO_DO_RISCO = 0.22
export const FIO_DO_RISCO = 0.2
export const PONTA_DO_RISCO = 1.2

export function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/**
 * O deslocamento no desenho que cai em (dx, dy) NA TELA depois do quarto de volta que a 3/4 pinta (`giro`, em
 * graus; de cima é sempre 0, quem gira é a imagem pronta), como nos ossos.
 */
export function desgirado(dx: number, dy: number, giro: number): [number, number] {
  const quartos = ((Math.round(giro / 90) % 4) + 4) % 4
  return quartos === 1 ? [dy, -dx] : quartos === 2 ? [-dx, -dy] : quartos === 3 ? [-dy, dx] : [dx, dy]
}

/** O rumo da luz e o do brilho no referencial do desenho (desgirados). */
export interface Luz {
  readonly x: number
  readonly y: number
  readonly mx: number
  readonly my: number
}

export function luzDoDesenho(giro: number): Luz {
  const [x, y] = desgirado(LUZ_X, LUZ_Y, giro)
  const [mx, my] = desgirado(MEIO_X, MEIO_Y, giro)
  return { x, y, mx, my }
}

// ---------- o lugar de cada peça ----------

/** Onde a peça foi posta na pegada: o meio, o giro (cosseno e seno) e o tamanho (px da pegada por px do desenho). */
export interface Lugar {
  readonly cx: number
  readonly cy: number
  readonly co: number
  readonly si: number
  readonly k: number
}

/** A forma desenhada em volta de (0, 0) levada para o lugar: girada e aumentada `k` (o `levada` dos ossos). */
export function noLugar(l: Lugar, f: Forma): Forma {
  const [x0, y0, x1, y1] = f.b
  const cantos: readonly Ponto[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  const xs = cantos.map(([x, y]) => l.cx + (x * l.co - y * l.si) * l.k)
  const ys = cantos.map(([x, y]) => l.cy + (x * l.si + y * l.co) * l.k)
  return {
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    d(x, y) {
      const dx = (x - l.cx) / l.k
      const dy = (y - l.cy) / l.k
      return f.d(dx * l.co + dy * l.si, -dx * l.si + dy * l.co) * l.k
    },
  }
}

/** O ponto do desenho da peça na pegada. */
export function pontoNoLugar(l: Lugar, [x, y]: Ponto): Ponto {
  return [l.cx + (x * l.co - y * l.si) * l.k, l.cy + (x * l.si + y * l.co) * l.k]
}

/** O lugar de uma parte que saiu do lugar dentro da peça: levada para `desvio` e girada `ang` no desenho dela. */
export function lugarDentro(l: Lugar, ang: number, desvio: Ponto): Lugar {
  const [cx, cy] = pontoNoLugar(l, desvio)
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  return { cx, cy, co: l.co * co - l.si * si, si: l.si * co + l.co * si, k: l.k }
}

/** O lugar de uma parte girada `ang` em volta do `pivo` (no desenho da peça) e afastada `extra` (a metade do peito, a viseira). */
export function giradoEm(l: Lugar, ang: number, [px, py]: Ponto, [ex, ey]: Ponto): Lugar {
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  return lugarDentro(l, ang, [px - (px * co - py * si) + ex, py - (px * si + py * co) + ey])
}

// ---------- a textura do aço de batalha ----------

/**
 * O relevo da peça no ponto (lx, ly) do desenho dela: a inclinação da superfície em `saida[0]` e `saida[1]` (de
 * -1 a 1, no rumo em que ela olha) e uma luz a somar em `saida[2]` (o fio da quina).
 */
export type Relevo = (lx: number, ly: number, saida: Float64Array) => void
export const RELEVO = new Float64Array(3)

/** As marcas de batalha de uma peça, no desenho dela: os amassados [x, y, raio, fundo] e os riscos [de x, de y, até x, até y]. */
export interface Marcas {
  readonly amassados: readonly (readonly [number, number, number, number])[]
  readonly riscos: readonly (readonly [number, number, number, number])[]
}
export const SEM_MARCAS: Marcas = { amassados: [], riscos: [] }

/**
 * O AÇO DE BATALHA: a luz do relevo da peça (desgirada para o desenho), as covas dos amassados (a parede do lado
 * da luz fica na sombra e a de lá pega luz, o contrário de um calombo), os sulcos dos riscos (a parede que dá as
 * costas para a luz escura, a outra com um fio claro) e o ponto de brilho.
 */
export function texDoAco(l: Lugar, relevo: Relevo, luz: Luz, reflexo: number, marcas: Marcas): Textura {
  // O rumo da luz no desenho da peça: de que lado de cada risco fica a parede escura.
  const luzX = luz.x * l.co + luz.y * l.si
  const luzY = -luz.x * l.si + luz.y * l.co
  const riscos = marcas.riscos.map(([ax, ay, bx, by]) => {
    const comp = Math.hypot(bx - ax, by - ay) || 1
    const ex = (bx - ax) / comp
    const ey = (by - ay) / comp
    return { ax, ay, ex, ey, comp, ladoDaLuz: -ey * luzX + ex * luzY }
  })
  return (_u, _v, x, y, p, s) => {
    const dx = (x - l.cx) / l.k
    const dy = (y - l.cy) / l.k
    const lx = dx * l.co + dy * l.si
    const ly = -dx * l.si + dy * l.co
    RELEVO[0] = 0
    RELEVO[1] = 0
    RELEVO[2] = 0
    relevo(lx, ly, RELEVO)
    let ax = RELEVO[0]
    let ay = RELEVO[1]
    for (const [mx, my, raio, fundo] of marcas.amassados) {
      const qx = (lx - mx) / raio
      const qy = (ly - my) / raio
      const r2 = qx * qx + qy * qy
      if (r2 >= 1) continue
      const parede = 4 * fundo * (1 - r2)
      ax -= parede * qx
      ay -= parede * qy
    }
    const nx = ax * l.co - ay * l.si
    const ny = ax * l.si + ay * l.co
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))
    let luzAqui = FORCA_DO_RELEVO * (nx * luz.x + ny * luz.y + nz * LUZ_Z - LUZ_Z) + RELEVO[2]
    for (const r of riscos) {
      const wx = lx - r.ax
      const wy = ly - r.ay
      const ao = wx * r.ex + wy * r.ey
      if (ao <= 0 || ao >= r.comp) continue
      const lado = -wx * r.ey + wy * r.ex
      const d = Math.abs(lado)
      if (d >= MEIO_RISCO) continue
      const t = (1 - d / MEIO_RISCO) * Math.min(1, ao / PONTA_DO_RISCO, (r.comp - ao) / PONTA_DO_RISCO)
      luzAqui += lado * r.ladoDaLuz > 0 ? -FUNDO_DO_RISCO * t : FIO_DO_RISCO * t
    }
    s[3] += luzAqui + ruido(x * 0.16 + p.su, y * 0.16) * 0.07 + ruido(x * 0.8, y * 0.8 + p.sv) * 0.03
    const brilho = OPACO_DO_ACO * reflexo * Math.pow(Math.max(0, nx * luz.mx + ny * luz.my + nz * MEIO_Z), EXPOENTE_DO_REFLEXO)
    s[0] += brilho
    s[1] += brilho
    s[2] += brilho
  }
}

/** A cúpula de meio (cx, cy) e raios (rx, ry) no desenho da peça; `achata` encolhe a curva para o lado de y positivo. */
export function cupula(cx: number, cy: number, rx: number, ry: number, forca: number, achata = 1): Relevo {
  return (lx, ly, saida) => {
    let nx = (lx - cx) / rx
    let ny = (ly - cy) / ry
    if (ny > 0) ny *= achata
    const r = Math.hypot(nx, ny)
    if (r > 1) {
      nx /= r
      ny /= r
    }
    saida[0] = nx * forca
    saida[1] = ny * forca
  }
}

/** O cilindro deitado ao longo de x no desenho da peça (a lâmina, o dedo), de meia largura `meia` em volta de y = `cy`. */
export function cilindro(cy: number, meia: number, forca: number): Relevo {
  return (_lx, ly, saida) => {
    saida[1] = limitar((ly - cy) / meia, -1, 1) * forca
  }
}

/** A chapa plana (a beira de aço do escudo deitado): só o brilho do chanfro e o grão. */
export const PLANO: Relevo = () => undefined

/** O anel (as lâminas do gorjal): a normal sai da linha do meio da lâmina para fora e para dentro. */
export function anelDeLamina(cy: number, rx: number, ry: number, meia: number, forca: number): Relevo {
  return (lx, ly, saida) => {
    const px = lx / rx
    const py = (ly - cy) / ry
    const rho = Math.hypot(px, py) || 1
    const q = limitar(((rho - 1) * Math.min(rx, ry)) / meia, -1, 1) * forca
    saida[0] = (px / rho) * q
    saida[1] = (py / rho) * q
  }
}

// ---------- a montagem ----------

/** As medidas do desenho na pegada. */
export interface Regua {
  /** O ponto do desenho (px de 84 x 56) na pegada. */
  readonly em: (x: number, y: number) => Ponto
  /** O tamanho sai do menor lado: a peça continua inteira no objeto esticado. */
  readonly k: number
}

/** O que a montagem passa a cada peça. */
export interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly regua: Regua
  readonly luz: Luz
}

/** A forma afastada (dx, dy): onde cai a sombra dela. */
export function afastada(f: Forma, dx: number, dy: number): Forma {
  return { b: [f.b[0] + dx, f.b[1] + dy, f.b[2] + dx, f.b[3] + dy], d: (x, y) => f.d(x - dx, y - dy) }
}

/**
 * A sombra de uma peça de altura `z` (px do desenho) no chão: o contato no pé e a forma afastada como o motor
 * afasta a sombra dessa altura, mas com altura ZERO (sombra com altura vira coluna na 3/4 e a peça subiria
 * sozinha, com uma frente lisa embaixo). O afastamento é desgirado pelo `giro`: cai para baixo à direita na tela.
 */
export function assentar(o: Obra, forma: Forma, z: number, forca = 0.26): void {
  const h = z * o.regua.k
  const [dx, dy] = desgirado(SOMBRA_X * h, SOMBRA_Y * h, o.c.giro)
  o.cena.sombras.push({ forma: afastada(forma, dx, dy), z: 0, suave: 0.9 + 0.12 * h, forca }, contato(forma, 0.3))
}

/** O lugar de uma peça no ponto (x, y) do desenho, girada `ang`. */
export function lugarDe(r: Regua, x: number, y: number, ang: number): Lugar {
  const [cx, cy] = r.em(x, y)
  return { cx, cy, co: Math.cos(ang), si: Math.sin(ang), k: r.k }
}

/** Põe uma peça desenhada no referencial do lugar. */
export function por(o: Obra, l: Lugar, f: Forma, mat: MaterialDaPeca, op: OpcoesDaPeca): void {
  o.cena.partes.push(o.c.peca(noLugar(l, f), mat, op))
}

/** Como pintar uma peça de aço: o relevo, o ponto de brilho, o chanfro, o tom, as marcas e a sombra nas de baixo (px do desenho). */
export interface Aco {
  readonly relevo: Relevo
  readonly reflexo: number
  readonly bisel: number
  readonly tom?: number
  readonly marcas?: Marcas
  readonly projeta?: number
}

export function porAco(o: Obra, l: Lugar, f: Forma, a: Aco, semente: number): void {
  const k = o.regua.k
  por(o, l, f, ACO, {
    tabua: 0,
    bisel: a.bisel * k,
    tom: a.tom ?? 1,
    contorno: 0.3,
    metal: BRILHO_DO_CHANFRO,
    textura: texDoAco(l, a.relevo, o.luz, a.reflexo, a.marcas ?? SEM_MARCAS),
    semente,
    projeta: a.projeta === undefined ? undefined : { dist: a.projeta * k, forca: 0.3 },
  })
}

/** Um rebite (no desenho da peça): a cabecinha redonda, com a sombra miúda nas de baixo. */
export function porRebite(o: Obra, l: Lugar, [x, y]: Ponto, r: number, mat: MaterialDaPeca, semente: number): void {
  const k = o.regua.k
  por(o, l, elipse(x, y, r, r), mat, { bisel: r * k, tom: 1.12, contorno: 0.2, metal: 0.5, semente, projeta: { dist: 0.4 * k, forca: 0.3, suave: 0.4 * k } })
}
