/**
 * APOIO DOS ESCUDOS (22/12/2026, família "Armas largadas" do item 16 do goal): a madeira pintada e gasta, a luz do bojo, o
 * aro com rebites e a bossa que o escudo largado e o escudo da bancada de armas dividem.
 *
 * O perigo do escudo redondo visto de cima é virar tampa de barril, moeda ou guarda-sol. O que o tira daí, nesta ordem:
 * a BOSSA de metal no meio, com a sombra dela; a CURVA, um clarão em meia-lua do lado da luz e o outro lado fundo (a
 * tampa é chata); e a TINTA gasta por cima das tábuas, que atravessa as frestas (o guarda-sol não tem tábua).
 *
 * Tudo é desenhado em volta da origem e levado para o posto: a luz vem sempre de cima à esquerda da imagem.
 */
import { hash, type Rgb } from '../../ruido'
import { anel, elipse, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { claridade, tingir, traco } from './apoioDosLivrosEPapeis'
import { cravo, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'
import { contida, limitar, postaEm, type Onde } from './apoioDasArmas'

/** A madeira do escudo: tábua rachada de tília, clara e crua. */
export const TABUA_DO_ESCUDO: MaterialDaPeca = { classe: 'madeira', rgb: [0xb2, 0x88, 0x5e] }
/** A tinta clara dos gomos e dos filetes: cal amarelada, nunca branco. */
export const CAL: Rgb = [0xca, 0xbb, 0x98]
/** Quanto o escudo sobe do chão (px). */
export const ALTURA_DO_ESCUDO = 5

// ---------- a luz ----------

/** Quanto a face cai do meio para a beira (px por px, na beira). */
const CAI = 0.32

/**
 * A luz de uma face abaulada no ponto (px, py) de um escudo de raio R: o lado que olha para a luz, o que não olha e o
 * clarão em meia-lua. Com `cai` negativo é a face de dentro, funda: o clarão passa para o outro lado.
 */
export function luzDoBojo(luz: Ponto, px: number, py: number, R: number, cai = CAI): number {
  const longe = Math.hypot(px, py) || 1e-6
  const r = longe / R
  const paraALuz = ((px * luz[0] + py * luz[1]) / (longe * Math.hypot(luz[0], luz[1]))) * Math.sign(cai)
  const naMeiaLua = (r - 0.74) / 0.15
  const clarao = paraALuz > 0 ? 0.12 * paraALuz ** 3 * Math.exp(-naMeiaLua * naMeiaLua) : 0
  return claridade(luz, (-cai * px) / R, (-cai * py) / R) + clarao
}

/** O metal escolhido polido até uma luz: o ferro clareia, o latão já nasce claro. */
export function polido(metal: MaterialDaPeca, alvo: number): MaterialDaPeca {
  const [r, g, b] = metal.rgb
  const k = limitar(alvo / (0.3 * r + 0.59 * g + 0.11 * b), 1, 1.7)
  return { ...metal, rgb: [r * k, g * k, b * k] }
}

// ---------- a madeira pintada ----------

/** O que se pinta por cima das tábuas: recebe o ponto e o `resta` (0 a 1) da tinta que o uso deixou ali. */
export type Pintura = (px: number, py: number, s: Float32Array, escala: number, resta: number) => void

/** Quanto da madeira a tinta deixa passar: a cor cheia do tecido, por cima da tábua, lia como plástico. */
const MADEIRA_NA_TINTA = 0.16

/** A cor escolhida, já misturada à madeira que a recebeu. */
export function tinta(cor: Rgb): Rgb {
  const [r, g, b] = TABUA_DO_ESCUDO.rgb
  const k = MADEIRA_NA_TINTA
  return [cor[0] + (r - cor[0]) * k, cor[1] + (g - cor[1]) * k, cor[2] + (b - cor[2]) * k]
}

/** Uma faixa larga de través nas tábuas, com um filete de cal de cada lado. */
export function faixa(escolhida: Rgb, meia: number): Pintura {
  const cor = tinta(escolhida)
  return (_px, py, s, escala, resta) => {
    tingir(s, cor, resta * traco(py, meia, escala))
    tingir(s, CAL, resta * 0.9 * traco(Math.abs(py) - meia - 1.3, 0.6, escala))
  }
}

/** Gomos de duas cores, do meio para a beira. */
export function gomos(escolhida: Rgb, quantos: number, giro: number): Pintura {
  const cor = tinta(escolhida)
  const passo = (Math.PI * 2) / quantos
  return (px, py, s, escala, resta) => {
    const a = (Math.atan2(py, px) - giro) / passo
    const i = Math.floor(a)
    const ate = Math.min(a - i, i + 1 - a) * passo * Math.hypot(px, py)
    const daCor = ((i % 2) + 2) % 2 === 0
    tingir(s, daCor ? CAL : cor, resta)
    tingir(s, daCor ? cor : CAL, resta * Math.min(1, ate * escala + 0.5))
  }
}

export interface Tabuas {
  readonly R: number
  readonly quantas: number
  readonly pintura: Pintura
  readonly sem: number
}

/** Onde cada tábua do escudo começa e acaba, de -R a R: nenhuma tem a largura da outra. */
export function cortesDoEscudo({ R, quantas, sem }: Pick<Tabuas, 'R' | 'quantas' | 'sem'>): number[] {
  const larga = (2 * R) / quantas
  return Array.from({ length: quantas + 1 }, (_, i) => -R + i * larga + (i === 0 || i === quantas ? 0 : (hash(i, sem, 961) - 0.5) * larga * 0.22))
}

/**
 * O que o uso deixou da tinta no ponto: ela solta em lascas compridas, ao longo do veio, e some primeiro na beira, onde o
 * escudo bate.
 */
export function tintaQueResta(px: number, py: number, R: number, sem: number, gasta = 0.24): number {
  const lasca = ruido(px * 0.62 + sem, py * 0.15) + ruido(px * 1.8, py * 0.5 + sem) * 0.55
  const naBeira = Math.max(0, Math.hypot(px, py) / R - 0.74) * 1.2
  return limitar(0.93 - Math.max(0, lasca + naBeira - gasta) * 3.4, 0.08, 0.93)
}

/** O veio de uma tábua de escudo, em pé (y ao comprido). */
export function veioDaTabua(px: number, py: number, qual: number, sem: number): number {
  return (hash(qual, sem, 962) - 0.5) * 0.17 + ruido(py * 0.06 + qual * 31, px * 1.2 + sem) * 0.17 + ruido(py * 0.32 + qual * 17, px * 2.8 + sem) * 0.07
}

/** As tábuas do escudo inteiro, numa peça só: o veio, a tinta gasta, as frestas e o bojo por cima de tudo. */
function tabuasPintadas(coisa: Coisa, t: Tabuas): void {
  const { R, quantas, pintura, sem } = t
  const cortes = cortesDoEscudo(t)
  coisa.por(elipse(0, 0, R - 0.9, R - 0.9), TABUA_DO_ESCUDO, {
    tabua: 0,
    bisel: 0,
    contorno: 0,
    semente: sem,
    textura: coisa.pintada((px, py, s, escala) => {
      let i = 0
      while (i < quantas - 1 && px > cortes[i + 1]) i += 1
      const ate = Math.min(i === 0 ? 9 : px - cortes[i], i === quantas - 1 ? 9 : cortes[i + 1] - px)
      pintura(px, py, s, escala, tintaQueResta(px, py, R, sem))
      s[3] += contida(veioDaTabua(px, py, i, sem) + luzDoBojo(coisa.luz, px, py, R)) - 0.44 * traco(ate, 0.34, escala)
    }),
  })
}

// ---------- os ferros ----------

/** A largura do aro (px). */
export const LARGURA_DO_ARO = 2.3

/** O aro de ferro em volta, com os rebites. */
function aro(coisa: Coisa, R: number, metal: MaterialDaPeca, rebites: number, sem: number): void {
  const { por } = coisa
  const dentro = R - LARGURA_DO_ARO
  por(anel(0, 0, R, R, dentro, dentro), metal, { tabua: 0, bisel: 1.1, contorno: 0.26, metal: 0.06, tom: 0.96, semente: sem, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
  const claro = polido(metal, 138)
  for (let i = 0; i < rebites; i += 1) {
    const a = ((i + 0.5) / rebites) * Math.PI * 2
    const r = R - LARGURA_DO_ARO / 2
    cravo(por, Math.cos(a) * r, Math.sin(a) * r, 0.72, claro, sem + 1, 0.92)
  }
}

/** A bossa: a aba chata pregada na madeira e o domo de metal, que cobre a mão de quem segura. */
export function bossa(coisa: Coisa, r: number, metal: MaterialDaPeca, sem: number): void {
  const { por, luz, pintada } = coisa
  const aba = r * 1.46
  por(elipse(0, 0, aba, aba), metal, { tabua: 0, bisel: 0.7, contorno: 0.26, metal: 0.08, tom: 1, semente: sem, projeta: { dist: 1.3, forca: 0.44, suave: 0.8 } })
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    cravo(por, Math.cos(a) * r * 1.22, Math.sin(a) * r * 1.22, 0.55, polido(metal, 138), sem + 1, 0.92)
  }
  por(elipse(0, 0, r, r), polido(metal, 142), {
    tabua: 0,
    bisel: 0,
    contorno: 0.22,
    metal: 0,
    semente: sem + 2,
    projeta: { dist: 1.5, forca: 0.4, suave: 0.8 },
    textura: pintada((px, py, s) => {
      const t = Math.hypot(px, py) / r
      const cai = 0.95 * t
      const longe = Math.hypot(px, py) || 1e-6
      s[3] += contida(claridade(luz, (-cai * px) / longe, (-cai * py) / longe) + ruido(px * 0.6 + sem, py * 0.6) * 0.12)
    }),
  })
}

// ---------- o escudo inteiro ----------

export interface EscudoRedondo extends Tabuas {
  /** O metal do aro e da bossa. */
  readonly metal: MaterialDaPeca
  /** Quantos rebites o aro leva: no escudo pequeno, doze viravam cordão. */
  readonly rebites?: number
}

/** O escudo redondo de madeira, de face para cima. */
export function escudoRedondo(q: Onde, posto: Posto, e: EscudoRedondo): void {
  const coisa = postaEm(q, posto)
  coisa.sombra(elipse(0, 0, e.R, e.R), ALTURA_DO_ESCUDO)
  tabuasPintadas(coisa, e)
  aro(coisa, e.R, e.metal, e.rebites ?? 12, e.sem + 10)
  bossa(coisa, e.R * 0.21, e.metal, e.sem + 20)
}
