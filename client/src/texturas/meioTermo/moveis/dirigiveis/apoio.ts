/**
 * O QUE OS DIRIGÍVEIS TÊM EM COMUM (30/12/2026): o corpo comprido de raio que muda (o balão, o casco, a gôndola), o aro, a hélice, o motor de
 * lado, a vela, o emblema e o arabesco, na obra em fatias de `../apoioDaLoja.ts`. Px do protótipo (56 por casa), a origem no meio da peça; a
 * FRENTE é a direita, como o navio e o carrinho.
 *
 * A hélice é desenhada deitada, o disco inteiro para quem olha de cima: em pé ela seria um risco, e girar não apareceria.
 *
 * Os três emblemas são nossos. Medidas e fontes: `docs/planos/dirigiveis/LISTA.md`.
 */
import type { EmblemaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import type { DiscoDaImagem } from '../../../../lib/mobilia/pintura'
import { misturar, type Rgb } from '../../../ruido'
import { naRepeticao, type DaFatia, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { cadeia, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { FULIGEM, juntos, naCupula, porRebites, porSombraEmCima, rebitesEmRoda, type Estado, type naMedida, type PecaDaVersao } from '../vapor/apoio'

export type Cor = Rgb | MaterialDaPeca
export const rgbDe = (cor: Cor): Rgb => ('classe' in cor ? cor.rgb : cor)
export const mais = (cor: Cor, com: Rgb, quanto: number): Rgb => misturar(rgbDe(cor), com, quanto)
export const CLARO: Rgb = [0xf2, 0xea, 0xd6]
export const ESCURO: Rgb = [0x2a, 0x26, 0x28]
export const PEDRA_CLARA: Rgb = [0xb4, 0xaa, 0x9c]
export const VIDRO_DA_CABINE: Rgb = [0x9c, 0xb8, 0xc0]
/** A tinta em cima da chapa: a cor do material sem o fio do tecido. */
export const pintura = (cor: Cor, claro = 0.1): Rgb => mais(cor, [0xa8, 0xb8, 0xd0], claro)

// ---------- o corpo comprido ----------

/** O raio do corpo em cada ponto do eixo, por uma fila de `[x, raio]` da popa para a proa. */
export interface Lombo {
  readonly de: number
  readonly ate: number
  raio(x: number): number
}

export function lombo(pontos: readonly Ponto[]): Lombo {
  const ultimo = pontos.length - 1
  // O raio se pergunta várias vezes por pixel, e num dirigível grande isso era quase metade da pintura: a inclinação sai pronta daqui, e a conta
  // de baixo não cria lista nenhuma.
  const xs = pontos.map(([x]) => x)
  const raios = pontos.map(([, r]) => r)
  const inclinacoes = pontos.map((_, i) => {
    const [antes, depois] = [Math.max(0, i - 1), Math.min(ultimo, i + 1)]
    return (raios[depois] - raios[antes]) / (xs[depois] - xs[antes])
  })
  return {
    de: xs[0],
    ate: xs[ultimo],
    raio(x) {
      if (x <= xs[0]) return raios[0]
      if (x >= xs[ultimo]) return raios[ultimo]
      let i = 1
      while (xs[i] < x) i += 1
      const l = xs[i] - xs[i - 1]
      const t = (x - xs[i - 1]) / l
      const t2 = t * t
      const t3 = t2 * t
      return Math.max(0, (2 * t3 - 3 * t2 + 1) * raios[i - 1] + (t3 - 2 * t2 + t) * l * inclinacoes[i - 1] + (3 * t2 - 2 * t3) * raios[i] + (t3 - t2) * l * inclinacoes[i])
    },
  }
}

const subidaDe = (l: Lombo, x: number): number => (l.raio(x + 2) - l.raio(x - 2)) / 4

/** A silhueta do corpo, `folga` px para fora (negativa = para dentro), de `de` a `ate`. */
export function doLombo(l: Lombo, folga = 0, de = l.de, ate = l.ate): Forma {
  let maior = 0
  for (let x = de; x <= ate; x += 4) maior = Math.max(maior, l.raio(x))
  const r = maior + Math.max(0, folga)
  return {
    b: [de, -r, ate, r],
    d: (x, y) => {
      const s = subidaDe(l, x)
      return Math.max((Math.abs(y) - l.raio(x) - folga) / Math.hypot(1, s), de - x, x - ate)
    },
  }
}

const LUZ_DE_LADO = -0.48
const LUZ_DO_ALTO = 0.62

/** A luz do corpo redondo, com o brilho de través. */
export function noLombo(l: Lombo, pincel?: Pincel, forca = 0.66, reflexo = 30): Pincel {
  const brilho = (0.62 * LUZ_DE_LADO) / Math.hypot(LUZ_DE_LADO, LUZ_DO_ALTO)
  return (x, y, s, z, topo) => {
    if (topo) {
      const q = Math.max(-1, Math.min(1, y / Math.max(4, l.raio(x))))
      s[3] += forca * (LUZ_DE_LADO * q + LUZ_DO_ALTO * (Math.sqrt(1 - q * q) - 1) + 0.34 * Math.max(-1, Math.min(1, subidaDe(l, x))))
      const polido = (q - brilho) / 0.2
      const quanto = reflexo * Math.exp(-polido * polido)
      s[0] += quanto
      s[1] += quanto
      s[2] += quanto * 0.88
    }
    pincel?.(x, y, s, z, topo)
  }
}

/** O corpo: poucas fatias, cada uma um pouco mais larga até o meio, para a 3/4 ver a barriga. */
export function porCorpo(o: Obra, l: Lombo, [z0, z1]: Ponto, cor: Cor, n: number, { camada = 3, pincel, forca, reflexo, ...resto }: DaFatia & { readonly forca?: number; readonly reflexo?: number } = {}): void {
  const passos = Math.max(1, Math.min(3, Math.round((z1 - z0) / 7)))
  for (let i = 0; i < passos; i += 1) {
    const t = i / passos
    o.chapa(doLombo(l, -(1 - t) * (1 - t) * 9), z0 + (z1 - z0) * t, mais(cor, ESCURO, 0.34 - 0.16 * t), n + 1, { camada, contorno: 0.3, bisel: 0 })
  }
  o.chapa(doLombo(l), z1, cor, n, { camada, bisel: 0.8, contorno: 0.46, ...resto, pincel: noLombo(l, pincel, forca, reflexo) })
}

/** Só a beira de uma forma: o corrimão, o friso. */
export const beira = (forma: Forma, meia: number, dentroDela = 0): Forma => ({ b: forma.b, d: (x, y) => Math.abs(forma.d(x, y) + dentroDela) - meia })

/** O aro que abraça o corpo em `x`. */
export function porAro(o: Obra, l: Lombo, x: number, largura: number, z: number, cor: Cor, n: number, camada = 4): void {
  const forma = doLombo(l, 1.6, x - largura / 2, x + largura / 2)
  o.bloco(forma, z, z + 1.4, cor, n, { camada, bisel: 1, contorno: 0.46, metal: 0.3, pincel: noLombo(l, undefined, 0.6, 46) })
}

/** As tábuas ao comprido, com a emenda desencontrada. */
export const tabuado = (passo: number, semente = 0): Pincel => (x, y, s) => {
  const linha = Math.floor(y / passo)
  const naLinha = naRepeticao(y, passo)
  s[3] += 0.05 * ruido(linha * 3.7 + semente, 0.3)
  s[3] -= 0.2 * dentro(Math.min(naLinha, passo - naLinha) - 0.5, 0.8)
  s[3] -= 0.16 * dentro(Math.abs(naRepeticao(x + linha * 37, 74) - 37) - 0.5, 0.8)
}

/** O pano que o vento e a chuva gastaram: manchas largas e o risco da água. */
export const panoUsado = (estado: Estado, semente: number): Pincel | undefined => {
  if (estado === 'nova') return undefined
  const forca = estado === 'gasta' ? 0.46 : 0.3
  return (x, y, s) => {
    const mancha = ruido(x * 0.03 + semente, y * 0.04) + 0.6 * ruido(x * 0.11, y * 0.09 + semente)
    puxar(s, [0x86, 0x76, 0x5e], Math.min(1, Math.max(0, mancha + 0.16)) * forca)
  }
}

/** A tinta lascada, com o ferro por baixo. */
export const tintaUsada = (estado: Estado, semente: number): Pincel | undefined => estado === 'nova' ? undefined : (x, y, s) => {
  const lasca = ruido(x * 0.13 + semente, y * 0.13) + 0.7 * ruido(x * 0.4, y * 0.4 + semente)
  puxar(s, [0x74, 0x66, 0x5a], Math.min(1, Math.max(0, (lasca - (estado === 'gasta' ? 0.34 : 0.48)) * 3)) * 0.7)
}

/** O gomo cheio entre dois aros: a beira funda e as pregas do pano esticado. */
export const entreAros = (de: number, passo: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const t = naRepeticao(x - de, passo) / passo
  const longe = Math.abs(2 * t - 1)
  s[3] -= 0.2 * longe * longe * longe
  s[3] += 0.045 * longe * Math.sin(y * 0.5 + 1.7 * Math.sin(y * 0.21))
}

// ---------- o enfeite ----------

/** A voluta: o risco que se enrola. `rumo` é para onde ela sai, e `lado` o sentido do rolo. */
export function voluta(x: number, y: number, r: number, rumo: number, lado: 1 | -1): Ponto[] {
  const pontos: Ponto[] = []
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16
    const [raio, a] = [r * (1 - 0.84 * t), rumo + lado * t * 4.6]
    pontos.push([x + Math.cos(a) * raio - Math.cos(rumo) * r, y + Math.sin(a) * raio - Math.sin(rumo) * r])
  }
  return pontos
}

/** O arabesco: em cada bordo, uma haste em S de `x` para a proa, com um rolo em cada ponta e um broto no meio. */
export function porArabesco(o: Obra, x: number, y: number, comprimento: number, alto: number, z: number, cor: Cor, n: number, camada = 4): void {
  for (const b of [1, -1] as const) {
    const haste = Array.from({ length: 13 }, (_, i): Ponto => [x + (comprimento * i) / 12, b * (y + alto * 0.42 * Math.sin((i / 12) * 2 * Math.PI))])
    const rolo = (pe: Ponto, rumo: number, lado: 1 | -1): Forma => cadeia(voluta(pe[0], pe[1], alto * 0.5, rumo, lado), 1.1)
    const pontas = uniao(rolo(haste[12], b * -1.5, b), rolo(haste[0], Math.PI - b * 1.5, b))
    const broto = cadeia(voluta(haste[6][0], haste[6][1], alto * 0.36, b * 1.9, b === 1 ? -1 : 1), 0.9)
    o.chapa(uniao(uniao(cadeia(haste, 1.2), pontas), broto), z, cor, n + b, { camada, bisel: 0.8, contorno: 0.36, metal: 0.3 })
  }
}

const raioPolar = (r: (ang: number) => number, maior: number): Forma => ({ b: [-maior, -maior, maior, maior], d: (x, y) => (Math.hypot(x, y) - r(Math.atan2(y, x))) * 0.8 })
/** A estrela de oito pontas da rosa dos ventos: quatro compridas e quatro curtas. */
const ROSA = (r: number): Forma => poligono(Array.from({ length: 16 }, (_, i): Ponto => {
  const raio = r * (i % 2 === 1 ? 0.2 : i % 4 === 0 ? 1 : 0.54)
  const a = (i * Math.PI) / 8
  return [Math.cos(a) * raio, Math.sin(a) * raio]
}))
const ENGRENAGEM = (r: number): Forma => menos(raioPolar((a) => r * (0.8 + 0.2 * dentro(-Math.cos(10 * a) * 2 + 0.2, 1)), r), elipse(0, 0, r * 0.34, r * 0.34))
/** Duas asas abertas em V com quatro penas cada uma, e o disco no meio. */
function ASAS(r: number): Forma {
  const asa = (l: 1 | -1): Forma => poligono(([[0.2, -0.02], [0.46, -0.42], [1, -0.72], [0.96, -0.4], [0.84, -0.4], [0.86, -0.12], [0.72, -0.14], [0.7, 0.12], [0.54, 0.08], [0.48, 0.34], [0.2, 0.3]] as const).map(([x, y]): Ponto => [l * x * r, y * r]))
  return uniao(uniao(asa(1), asa(-1)), menos(elipse(0, 0.1 * r, r * 0.26, r * 0.26), elipse(0, 0.1 * r, r * 0.1, r * 0.1)))
}

/** O emblema chapado, com o alto dele virado para a esquerda da peça (de quem olha a peça de lado, em pé). `sem` e `imagem` não pintam nada. */
export function porEmblema(o: Obra, emblema: EmblemaDoDirigivel, x: number, y: number, r: number, ang: number, z: number, cor: Cor, n: number, camada: number, alfa = 1): void {
  const forma = emblema === 'rosa' ? ROSA(r) : emblema === 'engrenagem' ? ENGRENAGEM(r) : emblema === 'asas' ? ASAS(r) : null
  if (forma === null) return
  o.em(x, y, ang).chapa(forma, z, cor, n, { camada, alfa, bisel: 0.5, contorno: 0.34 })
}

/** O medalhão no dorso: o disco pintado com o aro de latão. Com a imagem do mestre ele fica liso, e a tela a põe por cima. */
export function porMedalhao(o: Obra, emblema: EmblemaDoDirigivel, x: number, y: number, r: number, z: number, disco: Cor, aro: Cor, n: number, camada = 6): void {
  if (emblema === 'sem') return
  const q = o.em(x, y)
  q.bloco(elipse(0, 0, r + 4, r + 4), z, z + 1.6, aro, n, { camada, bisel: 1.2, contorno: 0.48, metal: 0.34 })
  q.chapa(elipse(0, 0, r, r), z + 1.8, disco, n + 1, { camada, contorno: 0.42, pincel: naCupula(0, 0, r, r, undefined, 0.26, 16) })
  porRebites(q, rebitesEmRoda(0, 0, r + 2, 12, 0.9), z + 1.6, aro, n + 2, camada)
  porEmblema(q, emblema, 0, 0, r * 0.8, Math.PI / 2, z + 2.2, aro, n + 3, camada)
}

/** O fio em volta da imagem do mestre na vela e na asa: ali não há medalhão. */
export function porFioDaImagem(o: Obra, { x, y, raio }: DiscoDaImagem, z: number, cor: Cor, n: number, camada: number): void {
  o.chapa(beira(elipse(x, y, raio, raio), 1.2), z, cor, n, { camada, bisel: 0.5, contorno: 0.34 })
}

/** O pano da bandeira embaixo da imagem do mestre: é ele que se vê pelo furo enquanto ela não chega. */
export function porFundoDaBandeira(o: Obra, emblema: EmblemaDoDirigivel, { x, y, raio }: DiscoDaImagem, z: number, casco: Cor): void {
  if (emblema === 'imagem') o.chapa(elipse(x, y, raio, raio), z, pintura(casco, 0.04), 398, { camada: 6, bisel: 0, contorno: 0.1 })
}

// ---------- a hélice e o motor ----------

const PA: readonly Ponto[] = [[0.1, -0.07], [0.42, -0.2], [0.8, -0.19], [0.96, -0.06], [0.98, 0.05], [0.82, 0.12], [0.44, 0.08], [0.12, 0.08]]

interface DaHelice {
  readonly pas?: number
  readonly cubo?: Cor
  readonly camada?: number
  /** As pás que faltam, pela ordem. */
  readonly faltam?: readonly number[]
  /** Sem o véu do giro: a hélice que não anda. */
  readonly parada?: boolean
}

/** A hélice deitada, de raio `r`, com o véu claro do giro por baixo das pás. */
export function porHelice(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, n: number, { pas = 5, cubo = cor, camada = 7, faltam = [], parada = false }: DaHelice = {}): void {
  const q = o.em(x, y)
  if (!parada) q.chapa(elipse(0, 0, r, r), z, CLARO, n, { camada, alfa: 0.13, contorno: 0, bisel: 0, suave: 1.6 })
  for (let i = 0; i < pas; i += 1) {
    if (faltam.includes(i)) continue
    q.em(0, 0, (i * 2 * Math.PI) / pas + 0.3).bloco(poligono(PA.map(([px, py]): Ponto => [px * r, py * r])), z + 1, z + 2.6, cor, n + 1 + i, {
      camada, bisel: 1.2, contorno: 0.48, metal: 0.26,
      pincel: (px, py, s, _z, topo) => { if (topo) s[3] += 0.16 * dentro(py + 0.1 * r, 3) - 0.1 * dentro(0.02 * r - py, 3) + 0.1 * dentro(Math.abs(px - r * 0.86) - 2, 1) },
    })
  }
  const miolo = Math.max(3, r * 0.2)
  q.bloco(elipse(0, 0, miolo, miolo), z + 2.6, z + 5, cubo, n + 12, { camada, bisel: 1.4, contorno: 0.5, metal: 0.36, pincel: naCupula(0, 0, miolo, miolo, undefined, 0.5, 44) })
}

interface CoresDoMotor {
  readonly casco: Cor
  readonly nariz: Cor
  readonly latao: Cor
}

/** O motor de lado: o nariz claro sob a hélice (que fica em `x`), o corpo pintado, os aros e a saída do vapor atrás. */
export function porMotor(o: Obra, x: number, y: number, comprimento: number, meia: number, [z0, z1]: Ponto, { casco, nariz, latao }: CoresDoMotor, n: number, estado: Estado, camada = 4): void {
  const q = o.em(x, y)
  const noNariz = -comprimento * 0.36
  const corpo = lombo([[-comprimento, meia * 0.52], [-comprimento * 0.94, meia * 0.78], [-comprimento * 0.72, meia * 0.98], [noNariz, meia]])
  const frente = lombo([[noNariz, meia * 0.96], [noNariz * 0.5, meia * 0.72], [0, meia * 0.3], [meia * 0.24, meia * 0.12]])
  porCorpo(q, frente, [z0, z1 - 1], nariz, n, { camada, pincel: (px, _py, s) => { s[3] -= 0.12 * dentro(naRepeticao(px, 9) - 3.4, 1.4) }, reflexo: 40 })
  porCorpo(q, corpo, [z0, z1], casco, n + 3, { camada, reflexo: 34, pincel: tintaUsada(estado, n) })
  porAro(q, corpo, noNariz + 1, Math.max(4, meia * 0.2), z1, latao, n + 5, camada + 1)
  porAro(q, corpo, -comprimento * 0.94, Math.max(3, meia * 0.14), z1, latao, n + 6, camada + 1)
  if (meia > 24) porArabesco(q, -comprimento * 0.84, meia * 0.38, comprimento * 0.4, meia * 0.42, z1 + 1, latao, n + 7, camada + 1)
  q.chapa(elipse(-comprimento + 1, 0, 3, meia * 0.4), z1, FULIGEM, n + 9, { camada: camada + 1, contorno: 0.4 })
}

/** A viga que prende o motor ao casco. */
export function porBraco(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, z: number, cor: Cor, n: number, r = 3, camada = 3): void {
  o.bloco(cadeia([[ax, ay], [bx, by]], r), z, z + 3, cor, n, { camada, bisel: 1, contorno: 0.46, metal: 0.24 })
}

/** O cabo esticado: um fio escuro de um ponto a outro. */
export function porCabo(o: Obra, a: Ponto, b: Ponto, z: number, n: number, camada = 5, r = 0.7): void {
  o.chapa(cadeia([a, b], r), z, [0x4a, 0x42, 0x3a], n, { camada, contorno: 0.2, bisel: 0 })
}

// ---------- a bandeira ----------

/**
 * A flâmula de duas pontas no alto do mastro, com o vento vindo da frente: ela corre para trás, e o emblema vai no pano. A imagem do mestre
 * fica embaixo dela e aparece por um furo: a tela a põe na parte parada, e o pano tremula por cima.
 */
function porFlamula(o: Obra, x: number, y: number, comprimento: number, z: number, pano: Cor, metal: Cor, emblema: EmblemaDoDirigivel, n: number): void {
  const [l, h] = [comprimento, comprimento * 0.24]
  const q = o.em(x, y)
  const inteira = poligono(comCava([[-2, -h, 0], [-2, h, l * 0.05], [-l, h * 0.86, 0], [-l * 0.74, 0, 0], [-l, -h * 0.86, l * -0.05]]))
  const forma = emblema === 'imagem' ? menos(inteira, elipse(-l * 0.36, 0, h * 0.5, h * 0.5)) : inteira
  porSombraEmCima(q.em(5, 5), forma, z - 8, n, 7, 0.26)
  // As dobras do pano ao vento, mais fundas para a ponta.
  q.chapa(forma, z, pano, n + 1, { camada: 7, bisel: 0.9, contorno: 0.46, pincel: (px, _py, s) => { s[3] += 0.12 * Math.sin(px * 0.3) * Math.min(1, -px / l + 0.2) } })
  porEmblema(q, emblema, -l * 0.36, 0, h * 0.7, Math.PI / 2, z + 0.4, metal, n + 2, 7)
  q.bloco(elipse(0, 0, 3.4, 3.4), z - 6, z + 3, metal, n + 3, { camada: 7, bisel: 1.2, contorno: 0.5, metal: 0.4 })
}

/** A bandeira como peça que tremula em volta do mastro; a chave dela na ficha é a "Bandeira tremula". */
export const flamula = (medida: ReturnType<typeof naMedida>, x: number, y: number, comprimento: number, z: number, emblema: EmblemaDoDirigivel): PecaDaVersao => ({
  desenhar: (o, _a, _b, { m }) => porFlamula(o, x, y, comprimento, z, pintura(m.casco, 0.04), m.detalhes, emblema, 400),
  animacao: medida.tremula(x, y, 1.7, 8),
  efeito: 'bandeira',
})

// ---------- a vela ----------

/** A beira cavada entre dois cantos: o pano puxado pelo vento. */
export function comCava(cantos: readonly (readonly [x: number, y: number, cava: number])[]): Ponto[] {
  const pontos: Ponto[] = []
  cantos.forEach(([ax, ay, cava], i) => {
    const [bx, by] = cantos[(i + 1) % cantos.length]
    const [dx, dy] = [bx - ax, by - ay]
    const l = Math.hypot(dx, dy) || 1
    for (let k = 0; k < 8; k += 1) {
      const t = k / 8
      const fundo = 4 * t * (1 - t) * cava
      pontos.push([ax + dx * t - (dy / l) * fundo, ay + dy * t + (dx / l) * fundo])
    }
  })
  return pontos
}

interface DaVela {
  readonly pano: Cor
  readonly verga: Cor
  readonly tinta: Cor
  readonly emblema: EmblemaDoDirigivel
  /** Onde o emblema fica, o raio e o giro dele. */
  readonly brasao: readonly [x: number, y: number, r: number, ang: number]
  readonly estado: Estado
  readonly rasgo?: readonly Ponto[]
}

/** A vela em cima do casco: a sombra dela, o pano com as costuras e a verga na 1ª beira. */
export function porVela(o: Obra, cantos: readonly (readonly [number, number, number])[], z: number, { pano, verga, tinta, emblema, brasao, estado, rasgo }: DaVela, n: number, camada = 6): void {
  const inteira = poligono(comCava(cantos))
  const forma = rasgo === undefined ? inteira : menos(inteira, poligono(rasgo))
  porSombraEmCima(o.em(13, 11), forma, z - 12, n, camada, 0.3)
  const [[ax, ay], [bx, by]] = cantos
  const l = Math.hypot(bx - ax, by - ay) || 1
  const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
  o.chapa(forma, z, pano, n + 1, {
    camada, bisel: 1, contorno: 0.46,
    pincel: juntos((x, y, s) => {
      const [ao, fora] = [(x - ax) * ux + (y - ay) * uy, Math.abs((y - ay) * ux - (x - ax) * uy)]
      s[3] += 0.13 * Math.sin(fora * 0.05 + 0.4) - 0.05 + 0.03 * Math.sin(ao * 0.09)
      s[3] -= 0.12 * dentro(Math.abs(naRepeticao(ao, 34) - 17) - 0.5, 0.9)
    }, panoUsado(estado, n)),
  })
  // Uma camada acima da vela: na 3/4 quem está na mesma sai pela altura na tela, e o pano cobria o emblema.
  porEmblema(o, emblema, brasao[0], brasao[1], brasao[2], brasao[3], z + 0.6, tinta, n + 2, camada + 1, 0.86)
  o.bloco(cadeia([[ax, ay], [bx, by]], 2.6), z + 0.6, z + 3, verga, n + 3, { camada, bisel: 1, contorno: 0.48 })
}

/** O rombo no pano: o escuro de dentro, com a beira queimada e uma costela à mostra. */
export function porRombo(o: Obra, pontos: readonly Ponto[], z: number, n: number, costela: Cor, camada = 6): void {
  const forma = poligono(pontos)
  o.chapa({ b: [forma.b[0] - 5, forma.b[1] - 5, forma.b[2] + 5, forma.b[3] + 5], d: (x, y) => forma.d(x, y) - 4 }, z + 0.3, [0x6a, 0x58, 0x48], n, { camada, alfa: 0.6, contorno: 0.1, bisel: 0, suave: 2.4 })
  o.chapa(forma, z + 0.5, FULIGEM, n + 1, { camada, contorno: 0.6, bisel: 0 })
  const [x0, y0, x1, y1] = forma.b
  o.chapa(cadeia([[x0 + 3, (y0 + y1) / 2 - 3], [x1 - 3, (y0 + y1) / 2 + 2]], 1.3), z + 0.8, costela, n + 2, { camada, contorno: 0.4 })
}

const [ALGODAO_CRU, COURO_VELHO]: readonly Rgb[] = [[0xe0, 0xcf, 0xa6], [0x9c, 0x7a, 0x58]]

/** Os remendos costurados do pano gasto, cada um `[x, y, meia largura, meia altura, giro]`. De longe, são eles que dizem que ele não é novo. */
export function porRemendos(o: Obra, lugares: readonly (readonly [number, number, number, number, number])[], z: number, n: number, camada = 6): void {
  for (const [i, [x, y, a, b, giro]] of lugares.entries()) {
    o.em(x, y, giro).chapa(caixa(-a, -b, a, b, 3), z + 0.3, i % 2 === 0 ? COURO_VELHO : ALGODAO_CRU, n + i, {
      camada, bisel: 0.6, contorno: 0.46,
      // O ponto da linha, a um dedo da beira.
      pincel: (px, py, s) => { s[3] -= 0.34 * dentro(Math.abs(Math.max(Math.abs(px) - a, Math.abs(py) - b) + 3.2) - 0.5, 0.8) * (naRepeticao(px + py, 5) < 2.9 ? 1 : 0) },
    })
  }
}

/** A fuligem em volta do motor que queimou. */
export function porChamuscado(o: Obra, x: number, y: number, rx: number, ry: number, z: number, n: number, camada = 6): void {
  o.chapa(elipse(x, y, rx, ry), z + 0.2, ESCURO, n, { camada, alfa: 0.44, contorno: 0, bisel: 0, suave: 5 })
}

/** Uma escada de corda enrolada na borda. */
export function porEscadaEnrolada(o: Obra, x: number, y: number, ang: number, z: number, n: number, camada = 5): void {
  const q = o.em(x, y, ang)
  for (let i = -2; i <= 2; i += 1) q.bloco(cadeia([[i * 3.6, -8], [i * 3.6, 8]], 1.7), z, z + 2.4, i % 2 === 0 ? [0x9c, 0x7c, 0x54] : [0xb8, 0xa2, 0x76], n + i + 2, { camada, bisel: 0.8, contorno: 0.42 })
}
