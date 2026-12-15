/**
 * A CHAPA DO TUBULÃO (14/12/2026): a pele de ferro velho dos canos grossos (`tubulao.ts`), desenhada DESENROLADA. Cada
 * ponto dela tem duas medidas: quanto anda ao longo do cano (`ao`) e quanto anda em volta dele (`volta`, 0 no alto,
 * positivo para a direita de quem anda), as duas em px. `tubosEmDuasVistas.ts` diz que ponto aparece em cada pixel.
 *
 * O que ela tem, e o porquê de cada coisa: o cano é feito de ANÉIS de chapa; onde dois se encontram passa uma CINTA
 * rebitada; cada anel fecha numa COSTURA ao comprido, desencontrada da vizinha. A água entra nessas juntas, e a
 * FERRUGEM nasce nelas: um bolor que acompanha a junta, mais largo aqui e mais fino ali, e os ESCORRIDOS, que descem do
 * alto para os lados e param em alturas diferentes. Nunca mancha solta no meio da chapa, que vira camuflagem. Um anel
 * tem um REMENDO, outro um AMASSADO. A FAIXA CLARA comprida é o que dá o tamanho do cilindro a 35% do zoom: ela quebra
 * um pouco a cada cinta, porque nenhuma chapa está curvada igual à outra.
 *
 * AS CORES saem do material do mestre, envelhecidas: puxadas para o violeta escuro, com a sombra fria e a luz rosada.
 * O ferro fica no ferro arroxeado, o cobre no cobre velho.
 */
import { hash, type Rgb } from '../../../ruido'
import { ruido, type MaterialDaPeca, type Textura } from '../motor'
import { luzDoTrecho, novoPontoVisto, olharOTubo, type LuzDoTrecho, type Olhar, type PontoVisto, type Trecho } from '../tubosEmDuasVistas'

// ---------- as cores ----------

/** O metal velho em quatro tons: a sombra, o meio, a luz e a faixa clara. */
export interface TonsDoMetal {
  readonly sombra: Rgb
  readonly meio: Rgb
  readonly luz: Rgb
  readonly faixa: Rgb
}

/** Para onde os anos puxam o metal: o frio (ferro, inox) para o violeta, o quente (cobre, latão) para o castanho. */
const VELHICE_FRIA: Rgb = [0x44, 0x30, 0x42]
const VELHICE_QUENTE: Rgb = [0x44, 0x38, 0x48]
/** O quanto o vermelho passa do azul num metal já todo quente. */
const CALOR_CHEIO = 60
const VIOLETA_DA_SOMBRA: Rgb = [0x45, 0x3a, 0x50]
const ROSA_DA_LUZ: Rgb = [0xd8, 0xc2, 0xbc]
const CREME_DA_LUZ: Rgb = [0xd2, 0xbc, 0xa4]
/** A ferrugem desta casa: vinho no que está molhado, alaranjada suja no que secou. */
const FERRUGEM_MOLHADA: Rgb = [0x56, 0x32, 0x36]
const FERRUGEM_SECA: Rgb = [0x82, 0x56, 0x46]
/** Os dois lados para onde a tinta velha desbota, em manchas largas e fracas. */
const DESBOTADO_VINHO: Rgb = [0x6a, 0x42, 0x4e]
const DESBOTADO_ARDOSIA: Rgb = [0x42, 0x4a, 0x62]
/** O escuro em que o pixel escuro demais é levantado: quase preto, puxado para a ameixa (o marrom da casa sujaria o ferro). */
export const PISO_DE_AMEIXA: Rgb = [0x40, 0x3a, 0x45]

export function mistura(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export function vezes(a: Rgb, k: number): Rgb {
  return [a[0] * k, a[1] * k, a[2] * k]
}

/** Os quatro tons do metal que o mestre escolheu, envelhecido. `claro` = quanto esta peça é mais clara que a chapa. */
export function tonsDoMetalVelho(mat: MaterialDaPeca, claro = 1): TonsDoMetal {
  const calor = limitar((mat.rgb[0] - mat.rgb[2]) / CALOR_CHEIO, 0, 1)
  const brilho = mistura(ROSA_DA_LUZ, CREME_DA_LUZ, calor)
  const meio = vezes(mistura(mat.rgb, mistura(VELHICE_FRIA, VELHICE_QUENTE, calor), 0.5 + 0.06 * calor), (1.01 - 0.05 * calor) * claro)
  return {
    sombra: mistura(vezes(meio, 0.86), VIOLETA_DA_SOMBRA, 0.42),
    meio,
    luz: mistura(vezes(meio, 1.42), brilho, 0.08),
    faixa: mistura(vezes(meio, 1.92), brilho, 0.46),
  }
}

function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

export function degrau(a: number, b: number, t: number): number {
  const x = limitar((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

/** Puxa a cor em `s` para `cor`. */
export function puxar(s: Float32Array, cor: Rgb, t: number): void {
  s[0] += (cor[0] - s[0]) * t
  s[1] += (cor[1] - s[1]) * t
  s[2] += (cor[2] - s[2]) * t
}

export function clarear(s: Float32Array, k: number): void {
  s[0] *= k
  s[1] *= k
  s[2] *= k
}

/** Daqui para cima (luma, 0 a 255) a cor fica como está; daqui para baixo ela recebe da cor do leito. */
const LUMA_FIRME = 92
const LEITO_DO_ESCURO: Rgb = [0x4a, 0x40, 0x4f]

/**
 * O motor troca por uma cor só tudo o que é escuro demais (`PISO_DE_LUZ`): a sombra com desenho vira uma mancha lisa.
 * Aqui o escuro ASSENTA antes disso, num violeta, e as diferenças dentro da sombra continuam a aparecer.
 */
export function assentar(s: Float32Array): void {
  const luma = 0.3 * s[0] + 0.59 * s[1] + 0.11 * s[2]
  if (luma >= LUMA_FIRME) return
  const falta = 1 - luma / LUMA_FIRME
  const sobe = falta * falta
  for (let i = 0; i < 3; i += 1) s[i] += LEITO_DO_ESCURO[i] * sobe
}

/** Quanto a luz direta vale no meio-tom e no ponto mais claro do cilindro (a conta da luz do motor, 0 = sem sol). */
const LUZ_DO_MEIO = 0.46
const LUZ_CHEIA = 0.84

/** O tom do metal em `s`, pela luz que chega (a mesma rampa em todas as peças do cano). */
export function pintarTom(tons: TonsDoMetal, direta: number, s: Float32Array): void {
  const { sombra, meio, luz } = tons
  const subida = degrau(-0.1, LUZ_DO_MEIO, direta)
  const cheia = degrau(LUZ_DO_MEIO * 0.8, LUZ_CHEIA, direta)
  for (let i = 0; i < 3; i += 1) {
    const base = sombra[i] + (meio[i] - sombra[i]) * subida
    s[i] = base + (luz[i] - base) * cheia
  }
}

/**
 * A faixa clara comprida: um miolo estreito e um halo largo em volta do lombo claro do cilindro. `longe` = 1 menos o
 * cosseno do ângulo até ele; `largura` = 1 é a do tubulão.
 */
export function faixaClara(longe: number, largura: number): number {
  return Math.exp(-longe / (0.01 * largura)) * 0.52 + Math.exp(-longe / (0.055 * largura)) * 0.36
}

/** A ferrugem em `s`, com a luz do lugar: `seca` de 0 (vinho, molhada) a 1 (alaranjada). */
export function enferrujar(s: Float32Array, quanto: number, seca: number, direta: number): void {
  const luz = 0.66 + 0.5 * limitar(direta * 1.15, 0, 1)
  for (let i = 0; i < 3; i += 1) s[i] += ((FERRUGEM_MOLHADA[i] + (FERRUGEM_SECA[i] - FERRUGEM_MOLHADA[i]) * seca) * luz - s[i]) * quanto
}

// ---------- o que a chapa tem ----------

/** Um escorrido de ferrugem: de onde sai, até onde chega em volta do cano, a largura e a força. */
interface Escorrido {
  readonly ao: number
  readonly de: number
  readonly ate: number
  readonly largura: number
  readonly forca: number
}

/** Uma chapa rebitada por cima do furo velho. */
interface Remendo {
  readonly ao: number
  readonly volta: number
  readonly meiaAo: number
  readonly meiaVolta: number
}

interface Amassado {
  readonly ao: number
  readonly volta: number
  readonly raioAo: number
  readonly raioVolta: number
}

/** Um anel de chapa, entre duas cintas. */
interface Anel {
  readonly tom: number
  /** Quanto a faixa clara deste anel anda de lado (radianos). */
  readonly faixa: number
  readonly forcaDaFaixa: number
  /** Onde a chapa fecha (px em volta). */
  readonly costura: number
  readonly escorridos: readonly Escorrido[]
  readonly remendo?: Remendo
  readonly amassado?: Amassado
}

/** Uma cinta: o plano de pé (em planta) que ela acompanha, reto ou em esquadria. */
export interface Cinta {
  readonly x: number
  readonly y: number
  readonly mx: number
  readonly my: number
}

/** O que cada versão diz à chapa. */
export interface PedidoDaChapa {
  readonly trechos: readonly Trecho[]
  readonly olhar: Olhar
  readonly tons: TonsDoMetal
  readonly cintas: readonly Cinta[]
  /** Onde cada anel começa e acaba na chapa desenrolada (um a mais que as cintas; no tê, um por trecho). */
  readonly aneis: readonly (readonly [number, number])[]
  /** No tê, o anel é o do trecho, e não a conta das cintas que ficaram para trás. */
  readonly anelPorTrecho?: boolean
  /** O lado da volta que aparece nas duas vistas (a frente na tela): é dele que vêm os escorridos mais longos. */
  readonly frente: (trecho: number) => 1 | -1
  /** Em que anel vão o remendo e o amassado. */
  readonly remendoEm?: number
  readonly amassadoEm?: number
  /** Escala dos detalhes (1 num tubulão de 3 casas). */
  readonly k: number
  readonly semente: number
  /** O que só uma versão tem (a solda do tê, o rasgo, a sombra da roda, a borra): mexe na cor depois de tudo. */
  readonly porCima?: (visto: PontoVisto, volta: number, luz: LuzDoTrecho, s: Float32Array) => void
}

/** Passo entre dois escorridos ao longo da chapa (px do protótipo). */
const PASSO_DOS_ESCORRIDOS = 13

/** Sorteia o que cada anel tem. Tudo sai da semente: o mesmo cano, o mesmo desenho. */
function sortearAneis(p: PedidoDaChapa): Anel[] {
  const meiaVolta = (Math.PI / 2) * p.trechos[0].raio
  return p.aneis.map(([de, ate], i) => {
    const h = (j: number): number => hash(i, j, p.semente)
    const frente = p.frente(Math.min(i, p.trechos.length - 1))
    const comprimento = ate - de
    const costura = frente * meiaVolta * (i % 2 === 0 ? 0.14 + 0.1 * h(1) : 0.4 + 0.12 * h(1))
    const quantos = Math.max(2, Math.floor(comprimento / (PASSO_DOS_ESCORRIDOS * Math.sqrt(p.k))))
    const escorridos: Escorrido[] = []
    for (let j = 0; j < quantos; j += 1) {
      const g = (q: number): number => hash(i * 31 + j, q, p.semente + 7)
      // Quase todos são curtos; um ou outro vai até a barriga.
      const corre = meiaVolta * (0.14 + 0.66 * g(3) ** 2.4 + 0.1 * g(4))
      escorridos.push({
        ao: de + comprimento * ((j + 0.15 + 0.7 * g(5)) / quantos),
        de: costura,
        ate: costura + frente * corre,
        largura: (1.1 + 2.1 * g(6) * g(6)) * Math.sqrt(p.k),
        forca: 0.5 + 0.42 * g(7),
      })
    }
    return {
      tom: (h(2) - 0.5) * 0.12,
      faixa: (h(3) - 0.5) * 0.12,
      forcaDaFaixa: 0.86 + 0.24 * h(4),
      costura,
      escorridos,
      remendo:
        p.remendoEm === i
          ? { ao: de + comprimento * (0.5 + 0.12 * (h(5) - 0.5)), volta: frente * meiaVolta * 0.5, meiaAo: 11.5 * p.k, meiaVolta: 14 * p.k }
          : undefined,
      amassado:
        p.amassadoEm === i
          ? { ao: de + comprimento * (0.4 + 0.2 * h(6)), volta: -frente * meiaVolta * (0.04 + 0.1 * h(7)), raioAo: 19 * p.k, raioVolta: 13 * p.k }
          : undefined,
    }
  })
}

// ---------- o relevo ----------

/** Uma quina viva a `d` px dela: 1 na quina, 0 a `largura` px. */
function quina(d: number, largura: number): number {
  const t = 1 - Math.abs(d) / largura
  return t > 0 ? t : 0
}

/** O rebite: a inclinação da cabeça redonda em (`dx`, `dy`) px do meio dela, de -1 a 1 em cada direção (em `BOSSA`). */
const BOSSA = { s: 0, v: 0, pe: 0 }
function cabecaDeRebite(dx: number, dy: number, raio: number): void {
  const r = Math.sqrt(dx * dx + dy * dy) / raio
  // O pé do rebite: um fio de escuro em volta da cabeça.
  BOSSA.pe = r > 0.85 && r < 1.6 ? 1 - Math.abs(r - 1.1) / 0.5 : 0
  // A encosta da cabeça some aos poucos na beira: um corte seco ali sairia em dentes.
  const encosta = r < 1.15 ? (1 - degrau(0.85, 1.15, r)) / raio : 0
  BOSSA.s = dx * encosta
  BOSSA.v = dy * encosta
}

/** As medidas da cinta e dos rebites dela (px do protótipo, num tubulão de 3 casas). */
export const MEIA_CINTA = 4.4
const RAIO_DO_REBITE = 1.75
const PASSO_DOS_REBITES = 23
/** Quanto a sombra de um degrau alcança na chapa. */
const SOMBRA_DO_DEGRAU = 4.5

/** A pele de ferro do cano, vista de um dos dois olhares. */
export function texturaDaChapa(p: PedidoDaChapa): Textura {
  const visto = novoPontoVisto()
  const olharAqui = olharOTubo(p.trechos, p.olhar, visto)
  const luzes = p.trechos.map((t) => luzDoTrecho(t, p.olhar))
  const aneis = sortearAneis(p)
  const { tons, cintas, k, porCima } = p
  const raio = p.trechos[0].raio
  const kd = Math.sqrt(k)
  const meiaCinta = MEIA_CINTA * kd
  const raioDoRebite = RAIO_DO_REBITE * kd
  const passoDosRebites = (Math.PI * raio) / Math.round((Math.PI * raio) / (PASSO_DOS_REBITES * kd))
  const nCintas = cintas.length
  const comeco = p.aneis[0][0]
  const fim = p.aneis[p.aneis.length - 1][1]

  return (_u, _v, X, Y, peca, s, escala) => {
    olharAqui(X, Y)
    const luz = luzes[visto.trecho]
    const sen = visto.a / raio
    const cos = visto.w / raio
    const volta = Math.atan2(sen, cos) * raio
    const ao = visto.ao

    // Em que anel está, e a que distância da cinta mais perto.
    let passadas = 0
    let daCinta = 1e3
    for (let i = 0; i < nCintas; i += 1) {
      const c = cintas[i]
      const d = (visto.x - c.x) * c.mx + (visto.y - c.y) * c.my
      if (d > 0) passadas += 1
      if (Math.abs(d) < Math.abs(daCinta)) daCinta = d
    }
    const qual = p.anelPorTrecho === true ? visto.trecho : passadas
    const anel = aneis[qual]
    // A cinta cobre a chapa com a beira suavizada em um pixel: o corte seco sairia em dentes na esquadria.
    const daBeira = Math.abs(daCinta) - meiaCinta
    const cinta = 1 - degrau(-0.6 / escala, 0.6 / escala, daBeira)
    const naCinta = cinta > 0.5

    // O relevo: quanto a chapa está tombada aqui, ao longo (gs) e em volta (gv).
    let gs = 0
    let gv = 0
    let escuro = 0
    let gasto = 0
    if (daBeira < SOMBRA_DO_DEGRAU * kd) {
      const lado = daCinta < 0 ? -1 : 1
      gs += lado * quina(daBeira + 0.9 * kd, 1.3 * kd)
      gasto = quina(daBeira + 0.9 * kd, 1.5 * kd)
      if (cinta > 0) {
        const emVolta = volta - Math.round(volta / passoDosRebites) * passoDosRebites
        cabecaDeRebite(daCinta, emVolta, raioDoRebite)
        gs += BOSSA.s * 1.2
        gv += BOSSA.v * 1.2
        escuro += 0.3 * BOSSA.pe
      }
      // Um fio de escuro no pé dos dois lados, e a sombra dela na chapa do lado de lá da luz.
      const naSombra = limitar(-lado * luz.s * 1.6, 0, 1)
      escuro += 0.4 * quina(daBeira - 0.6 * kd, 1.2 * kd) + (1 - cinta) * 0.34 * naSombra * (1 - daBeira / (SOMBRA_DO_DEGRAU * kd))
    }

    // A costura: a beira de cima da chapa pousa na de baixo, e faz nela um fio de sombra.
    const sinal = anel.costura < 0 ? -1 : 1
    const daCostura = (volta - anel.costura) * sinal
    if (!naCinta && daCostura > -1.6 && daCostura < 4) {
      gv += sinal * quina(daCostura + 0.4, 1.1) * -0.7
      escuro += 0.42 * quina(daCostura - 0.9, 1.1) + (daCostura > 0.9 ? 0.16 * (1 - (daCostura - 0.9) / 3.1) : 0)
    }

    const re = anel.remendo
    let noRemendo = false
    if (re !== undefined && !naCinta) {
      const [dx, dy] = [ao - re.ao, volta - re.volta]
      const [fx, fy] = [Math.abs(dx) - re.meiaAo, Math.abs(dy) - re.meiaVolta]
      const fora = Math.max(fx, fy, (fx + fy) * 0.75 + 2.2 * k)
      if (fora < 0) {
        noRemendo = true
        if (fx > fy) gs += (dx < 0 ? -1 : 1) * quina(fx, 1.3)
        else gv += (dy < 0 ? -1 : 1) * quina(fy, 1.3)
        gasto = Math.max(gasto, quina(fora, 1.5))
        cabecaDeRebite(Math.abs(dx) - re.meiaAo + 3.6 * k, Math.abs(dy) - re.meiaVolta + 3.6 * k, raioDoRebite * 0.95)
        gs += BOSSA.s * (dx < 0 ? -1 : 1) * 1.2
        gv += BOSSA.v * (dy < 0 ? -1 : 1) * 1.2
        escuro = 0.3 * BOSSA.pe
      } else if (fora < 3) {
        escuro += 0.34 * (1 - fora / 3)
      }
    }

    const am = anel.amassado
    if (am !== undefined) {
      const [dx, dy] = [(ao - am.ao) / am.raioAo, (volta - am.volta) / am.raioVolta]
      const r2 = dx * dx + dy * dy
      if (r2 < 1) {
        const funda = (1 - r2) * (1 - r2) * 1.7
        gs -= dx * funda
        gv -= dy * funda
      }
    }

    const direta = sen * luz.a + cos * luz.w
    const relevo = gs * luz.s + gv * (cos * luz.a - sen * luz.w)
    pintarTom(tons, direta + relevo * 0.6, s)

    // A tinta velha desbota em manchas largas, ora para o vinho, ora para a ardósia; e tem pincelada em volta do cano.
    const mancha = ruido(ao * 0.031 + peca.su, volta * 0.036)
    const pincel = ruido(ao * 0.34 + peca.sv, volta * 0.05)
    if (mancha > 0) puxar(s, DESBOTADO_VINHO, mancha * 0.5)
    else puxar(s, DESBOTADO_ARDOSIA, mancha * -0.46)

    // A faixa clara comprida: no pé da cinta ela morre um pouco, e cada anel a tem num lugar.
    const aFaixa = sen * (luz.fa + anel.faixa * luz.fw) + cos * (luz.fw - anel.faixa * luz.fa) - gv * 0.05
    const largura = 0.95 + 0.9 * ruido(ao * 0.026 + peca.su + 31, 3.7)
    const faixa = faixaClara(1 - aFaixa, largura) * luz.ganho * anel.forcaDaFaixa * (1 + pincel * 0.5 + mancha * 0.35)
    puxar(s, tons.faixa, limitar(faixa, 0, 0.94))

    // A ferrugem nasce nas juntas: um bolor de largura desigual no pé da cinta, do flange e da costura.
    const daJunta = Math.min(daBeira, ao - comeco, fim - ao)
    let ferrugem = 0
    if (!noRemendo) {
      if (daJunta < 12 * kd) {
        const alcance = (2 + 22 * degrau(-0.1, 0.5, ruido(volta * 0.075 + qual * 5.3, 1.7 + qual))) * kd
        ferrugem = 0.62 * (1 - degrau(0.15, 1, Math.max(0, daJunta) / alcance)) * (1 - 0.5 * cinta)
      }
      if (daCostura > 0 && daCostura < 12 * kd) {
        const alcance = (1 + 20 * degrau(-0.05, 0.5, ruido(ao * 0.09 + 17, qual * 2.9))) * kd
        ferrugem = Math.max(ferrugem, 0.58 * (1 - degrau(0.1, 1, daCostura / alcance)))
      }
      for (const e of anel.escorridos) {
        const perto = ao - e.ao
        if (perto > 9 * kd || perto < -9 * kd) continue
        const t = (volta - e.de) / (e.ate - e.de)
        if (t <= 0 || t >= 1) continue
        const meia = e.largura * (1 - 0.72 * t) + 0.45
        const x = (perto - ruido(volta * 0.05 + e.ao, e.ao * 0.31) * 5 * kd * t) / meia
        if (x > 1 || x < -1) continue
        const cobre = e.forca * (1 - x * x) * (1 - t * t) * degrau(0, 0.07, t)
        if (cobre > ferrugem) ferrugem = cobre
      }
      if (ferrugem > 0.02) {
        const salpico = ruido(ao * 0.55 + 3, volta * 0.42 + peca.sv)
        enferrujar(s, limitar(ferrugem * (1 + salpico * 0.9), 0, 0.86), limitar(0.42 + mancha * 1.2 + salpico * 0.7, 0, 1), direta)
      }
    }

    // O que sobressai perde a tinta: a quina da cinta e a do remendo brilham em pontos.
    if (gasto > 0 && direta > 0) {
      const raspado = degrau(-0.12, 0.16, ruido(ao * 0.8 + 5, volta * 0.21 + peca.su))
      puxar(s, tons.faixa, gasto * raspado * 0.55 * limitar(direta * 1.6, 0, 1))
    }

    // A luz fria que volta do chão, na barriga.
    const rebatida = sen * luz.ra + cos * luz.rw
    if (rebatida > 0.3 && direta < 0.12) {
      const fria = degrau(0.42, 0.86, rebatida)
      s[0] += 5 * fria
      s[1] += 8 * fria
      s[2] += 14 * fria
    }
    clarear(s, (1 + anel.tom + mancha * 0.16 + pincel * 0.085 + (noRemendo ? 0.08 : 0) + 0.08 * cinta) * (1 - limitar(escuro, 0, 0.62)))
    s[3] += ruido(X * 0.9 + 3, Y * 0.9) * (escala < 1.5 ? 0.02 : 0.035)
    if (porCima !== undefined) porCima(visto, volta, luz, s)
    assentar(s)
  }
}
