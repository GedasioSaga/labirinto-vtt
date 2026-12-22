/**
 * APOIO DO ESTANDARTE DE CIMA (22/12/2026, família "Muro de castelo" do item 16 do goal): o que os quatro desenhos dividem: o
 * pano pendurado com as dobras, o varão com as ponteiras, as alças e os sinais inventados.
 *
 * O PANO VISTO DO ALTO. Quem olha de cima vê o varão inteiro e o pano fugindo para baixo dele: a tira afina um pouco até o pé,
 * escurece conforme desce e tem duas ou três dobras que abrem para baixo. Sem o afinar e o escurecer ele lia como tapete
 * estendido no chão; sem a sombra solta, como pintura na parede.
 *
 * AS MEDIDAS são as da pegada de partida (1 x 1,5 casa, 56 x 84 px) e se esticam com ela: `x` com a largura, `y` com o fundo.
 * Só as grossuras (o varão, o galão) crescem por igual.
 */
import { misturar, type Rgb } from '../../ruido'
import { caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, tingir, traco } from './apoioDosLivrosEPapeis'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { escalar, escuroDoPano, luzDaCor } from './apoioDosTapetes'
import { limitar } from './apoioDosArcosDePedra'

/** A pegada de partida (px). */
const LARGURA = 56
const FUNDO = 84

/** O ouro do bordado, e a linha escura que o troca no pano claro, onde ele sumia. */
const OURO: Rgb = [0xca, 0xa2, 0x52]
const PANO_CLARO = 0.24
const AVESSO: Rgb = [0xd8, 0xd0, 0xbc]

/** Quanto a pegada esticou de lado, de fundo e nas grossuras. */
export interface Esticada {
  readonly x: number
  readonly y: number
  readonly k: number
}

export function esticada(c: ContextoDoMovel): Esticada {
  const [x, y] = [c.w / LARGURA, c.h / FUNDO]
  return { x, y, k: Math.min(x, y) }
}

// ---------- os sinais ----------

/** Um sinal bordado: a distância até ele (negativa dentro), em px da pegada de partida, com o meio dele em (0, 0). */
export type Marca = (x: number, y: number) => number

const quadro = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): number => Math.max(x0 - x, x - x1, y0 - y, y - y1)
const bola = (x: number, y: number, cx: number, cy: number, r: number): number => Math.hypot(x - cx, y - cy) - r

/** A torre: o corpo, a coroa de três ameias e a porta em arco vazada. */
export const TORRE: Marca = (x, y) => {
  const coroa = Math.max(quadro(x, y, -7.6, -11, 7.6, -4), -quadro(x, y, -4.6, -12, -2, -8), -quadro(x, y, 2, -12, 4.6, -8))
  const porta = Math.min(quadro(x, y, -1.9, 5.4, 1.9, 12), bola(x, y, 0, 5.4, 1.9))
  return Math.max(Math.min(coroa, quadro(x, y, -5.2, -5, 5.2, 10.4)), -porta)
}

/** A lua: o crescente deitado para a direita e uma estrela pequena entre as pontas. */
export const LUA: Marca = (x, y) => {
  const crescente = Math.max(bola(x, y, 0, 0, 9), -bola(x, y, 4.2, -1.6, 7.4))
  const [ex, ey] = [Math.abs(x - 5), Math.abs(y + 1.4)]
  // A estrela de quatro pontas: a soma das raízes afina as pontas.
  const estrela = (Math.sqrt(ex) + Math.sqrt(ey)) ** 2 - 4.6
  return Math.min(crescente, estrela * 0.5)
}

/** Uma folha que sai de (0, 0) para o rumo `ang`, com o veio aberto no meio. */
function folha(x: number, y: number, ang: number, l: number, meia: number): number {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const [ao, de] = [x * co + y * si, Math.abs(y * co - x * si)]
  const t = limitar(ao / l, 0, 1)
  const cheia = de - meia * 4 * t * (1 - t) * (1.25 - 0.5 * t)
  return Math.max(cheia, -ao, ao - l, ao < l * 0.8 ? 0.42 - de : -Infinity)
}

/** O ramo: a haste com três pares de folhas e uma na ponta. */
export const RAMO: Marca = (x, y) => {
  let d = Math.max(Math.abs(x) - 0.62, -y - 9, y - 17)
  d = Math.min(d, folha(x, y + 8, -Math.PI / 2, 11, 2.7))
  for (const [em, l] of [[-3.4, 8.2], [3.6, 9], [10.6, 9]] as const) for (const lado of [-1, 1]) d = Math.min(d, folha(x, y - em, -Math.PI / 2 + lado * 0.92, l, 2.4))
  return d
}

/** Três traços inclinados, o do meio mais comprido. */
export const TRACOS: Marca = (x, y) => {
  let d = Infinity
  for (const [cx, meio] of [[-6.6, 6.4], [0, 9.4], [6.6, 6.4]] as const) {
    const [px, py] = [x - cx, y]
    const h = limitar((px * 0.32 - py * 0.947) / meio, -1, 1) * meio
    d = Math.min(d, Math.hypot(px - 0.32 * h, py + 0.947 * h) - 1.75)
  }
  return d
}

// ---------- o pano ----------

/** Uma dobra que desce: onde passa em cima e embaixo, a meia largura e o quanto levanta. */
export interface Dobra {
  readonly emCima: number
  readonly embaixo: number
  readonly meia: number
  readonly forca: number
}

export interface PanoPendurado {
  readonly contorno: readonly Ponto[]
  /** De onde a onde ele cai: é por aí que ele escurece. */
  readonly alto: number
  readonly pe: number
  readonly dobras: readonly Dobra[]
  readonly sem: number
  /** O sinal bordado, o meio dele e o tamanho (1 = uns 20 px de altura). */
  readonly sinal?: { readonly marca: Marca; readonly x: number; readonly y: number; readonly k: number; readonly forca?: number }
  readonly galao?: boolean
  /** Quanto a cor desbotou (0 a 1). */
  readonly desbota?: number
  /** Onde o pano se foi. */
  readonly furos?: readonly Forma[]
  /** Quanto o pano fica longe da parede (px): a distância da sombra dele. */
  readonly longe?: number
  readonly avesso?: boolean
}

/** A que distância da beira corre o galão, a meia largura dele e a bainha escura (px). */
const GALAO = 2.9
const MEIO_GALAO = 0.72
const BAINHA = 1
/** A luz do pano perto do varão e no pé, e o peso das dobras. */
const LUZ_EM_CIMA = 0.1
const LUZ_NO_PE = -0.24
const PESO_DA_DOBRA = 1.7

/** O contorno esticado para a pegada. */
function esticar(pontos: readonly Ponto[], e: Esticada): Ponto[] {
  return pontos.map(([x, y]): Ponto => [x * e.x, y * e.y])
}

/** Entre que luzes o fio bordado fica: acima delas o ouro virava amarelo puro, e abaixo o galão sumia no fundo da dobra. */
const TETO_DO_BORDADO = 0.02
const PISO_DO_BORDADO = -0.24

/** O pano que cai: as dobras, a bainha, o galão, o sinal e a sombra solta. */
export function porPano(c: ContextoDoMovel, cena: Cena, q: PanoPendurado): void {
  const e = esticada(c)
  const base = c.m.pano
  const cor = q.avesso === true ? misturar(base.rgb, AVESSO, 0.4) : misturar(base.rgb, AVESSO, (q.desbota ?? 0) * 0.45)
  const forma = poligono(esticar(q.contorno, e))
  const luz = luzNaCoisa(c.giro, 0)
  const doTecido = texturaDaClasse('tecido')
  const doSinal = luzDaCor(cor) > PANO_CLARO ? escalar(cor, 0.46) : misturar(OURO, cor, (q.desbota ?? 0) * 0.4)
  const furos = q.furos ?? []
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    if (doTecido !== null) doTecido(u, v, x, y, p, s, escala)
    const [px, py] = [x / e.x, y / e.y]
    const t = limitar((py - q.alto) / (q.pe - q.alto), 0, 1)
    let gx = 0
    for (const d of q.dobras) {
      const w = d.meia * (0.7 + 0.55 * t)
      const k = (px - d.emCima - (d.embaixo - d.emCima) * t - 0.7 * Math.sin(py * 0.11 + d.emCima)) / w
      if (k < 2.8 && k > -2.8) gx -= d.forca * (0.5 + 0.5 * t) * k * Math.exp(-0.5 * k * k)
    }
    gx += 0.5 * ruido(px * 0.13 + q.sem, py * 0.05)
    const daBeira = -forma.d(x, y)
    let fio = q.galao === true ? 0.86 * traco(daBeira - GALAO * e.k, MEIO_GALAO * e.k, escala) : 0
    if (q.sinal !== undefined) {
      const { marca, x: mx, y: my, k, forca = 1 } = q.sinal
      // O bordado anda com a dobra (reto por cima dela, ele parecia carimbado) e não estica com o pano.
      const m = marca((x - mx * e.x) / (e.k * k) + (gx * 0.9) / k, (y - my * e.y) / (e.k * k)) * k
      fio = Math.max(fio, forca * limitar(0.5 - m * escala * e.k, 0, 1))
    }
    tingir(s, doSinal, fio)
    s[3] += LUZ_EM_CIMA + (LUZ_NO_PE - LUZ_EM_CIMA) * t + PESO_DA_DOBRA * claridade(luz, gx, -0.1)
    s[3] += (limitar(s[3], PISO_DO_BORDADO, TETO_DO_BORDADO) - s[3]) * fio
    if (daBeira < BAINHA) s[3] -= 0.16 * (1 - Math.max(0, daBeira) / BAINHA)
    for (const f of furos) {
      const d = f.d(px, py) + 1.4 * ruido(px * 0.5 + q.sem, py * 0.5)
      if (d < 1.4) s[3] -= 0.2 * (1 - Math.max(0, d) / 1.4)
      s[5] = Math.min(s[5], limitar(0.5 + d * escala, 0, 1))
    }
    semEstourar(s)
  }
  const longe = q.longe ?? 24
  cena.sombras.push({ forma, z: longe * e.k, solta: true, forca: 0.32, suave: 2.4 * e.k })
  cena.corDoPiso ??= escuroDoPano(cor)
  cena.partes.push(c.peca(forma, { ...base, rgb: cor }, { tabua: 0, bisel: 0, contorno: 0.14, semente: q.sem, textura }))
}

// ---------- o varão ----------

/** O raio do varão e o da ponteira (px). */
const RAIO = 2.4
const PONTEIRA = 3.3
/** O latão polido estourava em amarelo puro: com pouco brilho e um dedo de zinabre ele fica velho e segura o tom. */
const LATAO = { metal: 0.14, contorno: 0.24 } as const
const ZINABRE: Rgb = [0x8e, 0x86, 0x70]

/** O metal da peça, já envelhecido. */
export function latao(c: ContextoDoMovel): MaterialDaPeca {
  return { ...c.m.metal, rgb: misturar(c.m.metal.rgb, ZINABRE, 0.3) }
}

/** A sombra do varão e da alça no pano. */
const NO_PANO = { dist: 2.6, forca: 0.42, suave: 1.1 } as const

/** O varão de madeira com uma ponteira de latão em cada ponta e os dois ganchos que o seguram na parede. */
export function porVarao(c: ContextoDoMovel, cena: Cena, y: number): void {
  const e = esticada(c)
  const [r, b] = [RAIO * e.k, PONTEIRA * e.k]
  const yv = y * e.y
  const ponta = c.hw - b - 0.4
  const vara = capsula(-ponta + b * 0.6, yv, ponta - b * 0.6, yv, r)
  cena.sombras.push({ forma: vara, z: 26 * e.k, solta: true, forca: 0.3, suave: 1.6 })
  for (const lado of [-1, 1]) {
    const x = lado * c.hw * 0.42
    cena.partes.push(c.peca(caixa(x - 1.5 * e.k, -c.hh + 0.2, x + 1.5 * e.k, yv + r, 0.8), latao(c), { ...LATAO, bisel: 0.9, tom: 0.66, semente: 410 + lado }))
  }
  cena.partes.push(c.peca(vara, c.m.madeira, { tabua: 0, bisel: r * 0.95, contorno: 0.2, semente: 412, projeta: NO_PANO }))
  for (const lado of [-1, 1]) {
    cena.partes.push(
      c.peca(caixa(lado * (ponta - b * 1.5) - 1.1 * e.k, yv - r - 0.7 * e.k, lado * (ponta - b * 1.5) + 1.1 * e.k, yv + r + 0.7 * e.k, 0.6), latao(c), { ...LATAO, bisel: 0.9, tom: 0.84, semente: 414 + lado, projeta: { dist: 0.8, forca: 0.3, suave: 0.5 } }),
      c.peca(elipse(lado * ponta, yv, b, b), latao(c), { ...LATAO, bisel: b * 0.85, tom: 0.86, semente: 416 + lado, projeta: { dist: 1.6, forca: 0.34, suave: 0.8 } }),
    )
  }
}

/** As alças: o pano que abraça o varão em cada `xs`, na luz do cilindro. */
export function porAlcas(c: ContextoDoMovel, cena: Cena, y: number, xs: readonly number[], desbota = 0): void {
  const e = esticada(c)
  const luz = luzNaCoisa(c.giro, 0)
  const r = (RAIO + 0.9) * e.k
  const yv = y * e.y
  const cor = misturar(c.m.pano.rgb, AVESSO, 0.1 + desbota * 0.45)
  for (const [i, x] of xs.entries()) {
    const xc = x * e.x
    cena.partes.push(
      c.peca(caixa(xc - 2.9 * e.k, yv - r, xc + 2.9 * e.k, yv + r + 1.4 * e.k, 0.8), liso(cor), {
        bisel: 0,
        contorno: 0.18,
        semente: 420 + i,
        projeta: { dist: 1.3, forca: 0.34, suave: 0.7 },
        textura: (_u, _v, px, py, _p, s) => {
          s[3] += claridade(luz, 0, inclinacaoDoRolo(limitar((py - yv) / r, -0.9, 0.9)) * 0.62) + ruido(px * 0.5, py * 0.5) * 0.08
          semEstourar(s)
        },
      }),
    )
  }
}

/** A cor do bordado deste pano, para a franja: ouro no escuro, a cor funda no claro. */
export function corDoBordado(pano: Rgb): Rgb {
  return luzDaCor(pano) > PANO_CLARO ? escalar(pano, 0.6) : OURO
}
