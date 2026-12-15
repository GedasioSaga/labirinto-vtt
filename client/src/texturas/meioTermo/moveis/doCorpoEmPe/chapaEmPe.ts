/**
 * A CHAPA EM PÉ (14/12/2026): a pele de ferro velho dos corpos redondos que ficam de pé (`corpo.ts`). É a chapa do
 * tubulão (`doTubulao/chapa.ts`), com as mesmas cores e a mesma rampa de luz, virada para a gravidade de um corpo em pé.
 *
 * O que ela tem, e o porquê: o corpo é feito de ANÉIS de chapa, o de cima pousado por fora do de baixo; na EMENDA corre
 * uma fiada de rebites, e cada anel fecha numa COSTURA de pé, desencontrada da vizinha. A água entra na emenda, e dali a
 * FERRUGEM desce em escorridos que param em alturas diferentes. Um anel tem um REMENDO. A FAIXA CLARA comprida, de alto
 * a baixo, é o que dá o tamanho do corpo a 35% do zoom.
 */
import { hash, type Rgb } from '../../../ruido'
import { ruido, type Textura } from '../motor'
import type { Olhar } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { iluminar, LADO_DA_FAIXA, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, type LuzNoCorpo, type Perfil, type VistoNoCorpo } from './corpo'

/** Os dois lados para onde a tinta velha desbota, em manchas largas e fracas (os do tubulão). */
const DESBOTADO_VINHO: Rgb = [0x6a, 0x42, 0x4e]
const DESBOTADO_ARDOSIA: Rgb = [0x42, 0x4a, 0x62]
/** A fuligem: o escuro de ameixa, e nunca preto. */
export const FULIGEM: Rgb = [0x3c, 0x35, 0x40]

export function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** Uma quina viva a `d` px dela: 1 na quina, 0 a `largura` px. */
export function quina(d: number, largura: number): number {
  const t = 1 - Math.abs(d) / largura
  return t > 0 ? t : 0
}

/** O rebite: a inclinação da cabeça redonda em (dx, dy) px do meio dela, e o fio de escuro no pé, em `BOSSA`. */
export const BOSSA = { x: 0, y: 0, pe: 0 }
export function cabecaDeRebite(dx: number, dy: number, raio: number): void {
  const r = Math.sqrt(dx * dx + dy * dy) / raio
  BOSSA.pe = r > 0.85 && r < 1.6 ? 1 - Math.abs(r - 1.1) / 0.5 : 0
  const encosta = r < 1.15 ? (1 - degrau(0.85, 1.15, r)) / raio : 0
  BOSSA.x = dx * encosta
  BOSSA.y = dy * encosta
}

/** O lado de costas para a luz: escurece de vez, e só na beira volta um fio da luz fria do chão. `ux` = quão à direita está. */
export function ladoDaSombra(s: Float32Array, direta: number, ux: number): void {
  if (direta > 0.06) return
  clarear(s, 1 - 0.34 * degrau(0.06, -0.5, direta))
  const fria = degrau(-0.1, -0.55, direta) * degrau(0.86, 1, ux)
  s[0] += 7 * fria
  s[1] += 10 * fria
  s[2] += 17 * fria
}

/** Uma chapa rebitada por cima do furo velho: o meio dela (em que lado da volta, e quanto subiu pelo perfil) e as meias medidas (px). */
export interface RemendoEmPe {
  readonly ang: number
  readonly s: number
  readonly meiaVolta: number
  readonly meiaAltura: number
}

export interface PedidoDaChapaEmPe {
  readonly perfil: Perfil
  readonly cx: number
  readonly cy: number
  readonly olhar: Olhar
  readonly tons: TonsDoMetal
  /** Onde duas chapas se encontram, em px andados pelo perfil, do pé para o alto. */
  readonly emendas: readonly number[]
  /** Onde a pele acaba (px andados): dali também desce ferrugem. */
  readonly topo: number
  /** Quantos px vale um radiano de volta na pele desenrolada. */
  readonly raio: number
  /** Quantas chapas fecham cada anel (cada encontro é uma costura de pé). */
  readonly chapas?: number
  readonly k: number
  readonly semente: number
  /** Quanto a ferrugem tomou conta (1 = a de uma peça em uso). */
  readonly ferrugem?: number
  readonly remendo?: RemendoEmPe
  /** A sombra de alguém por cima da pele (a coroa, a cinta): de 0 (nenhuma) a 1. */
  readonly sombra?: (v: VistoNoCorpo) => number
  /** O que só esta peça tem: mexe na cor depois de tudo. */
  readonly porCima?: (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void
}

/** Um escorrido: o meio dele (px em volta, dentro da casa dele), até onde desce, a largura e a força. */
interface Escorrido {
  readonly meio: number
  readonly desce: number
  readonly largura: number
  readonly forca: number
}

/** Medidas dos detalhes (px do protótipo, numa peça de 3 casas). */
const PASSO_DOS_ESCORRIDOS = 12
const RAIO_DO_REBITE = 1.6
const PASSO_DOS_REBITES = 19
const REBITE_ACIMA_DA_EMENDA = 4.4
const SOMBRA_DA_EMENDA = 4.2

/** Sorteia os escorridos de cada anel, uma casa por passo em volta do corpo. Tudo sai da semente. */
function sortearEscorridos(p: PedidoDaChapaEmPe, casas: number): Escorrido[][] {
  const bordas = [0, ...p.emendas, p.topo]
  const kd = Math.sqrt(p.k)
  const ferrugem = p.ferrugem ?? 1
  return bordas.slice(1).map((ate, anel) => {
    const altura = ate - bordas[anel]
    return Array.from({ length: casas }, (_, i) => {
      const g = (q: number): number => hash(anel * 97 + i, q, p.semente + 7)
      // Quase todos são curtos; um ou outro atravessa o anel.
      return {
        meio: (g(1) - 0.5) * 0.7,
        desce: altura * (0.12 + 0.75 * g(2) ** 2.2) * Math.min(1.25, 0.7 + 0.3 * ferrugem),
        largura: (1 + 2.3 * g(3) * g(3)) * kd,
        forca: (0.42 + 0.45 * g(4)) * Math.min(1.35, ferrugem),
      }
    })
  })
}

/** A pele de ferro de um corpo em pé, vista de um dos dois olhares. */
export function texturaDaChapaEmPe(p: PedidoDaChapaEmPe): Textura {
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(p.perfil, p.cx, p.cy, p.olhar, visto)
  const luz = novaLuzNoCorpo()
  const { tons, emendas, k, raio, remendo: re, sombra, porCima } = p
  const kd = Math.sqrt(k)
  const ferrugemDaPeca = p.ferrugem ?? 1
  const voltaInteira = Math.PI * 2 * raio
  const casas = Math.max(6, Math.round(voltaInteira / (PASSO_DOS_ESCORRIDOS * kd)))
  const larguraDaCasa = voltaInteira / casas
  const escorridos = sortearEscorridos(p, casas)
  const passoDosRebites = voltaInteira / Math.round(voltaInteira / (PASSO_DOS_REBITES * kd))
  const raioDoRebite = RAIO_DO_REBITE * kd
  const aneis = escorridos.map((_, i) => {
    const h = (j: number): number => hash(i, j, p.semente)
    return { semente: i * 53, tom: (h(1) - 0.5) * 0.14, faixa: (h(2) - 0.5) * 0.16, forcaDaFaixa: 0.84 + 0.26 * h(3), costura: (i % 2 === 0 ? 0.34 + 0.2 * h(4) : -0.96 - 0.24 * h(4)) * raio }
  })
  const ladoDaFaixa = LADO_DA_FAIXA[p.olhar]
  const chapas = p.chapas ?? 1
  const larguraDaChapa = voltaInteira / chapas

  return (_u, _v, X, Y, peca, s, escala) => {
    olharAqui(X, Y)
    iluminar(visto, p.olhar, luz)
    const volta = visto.ang * raio
    const sobe = visto.s
    let qual = 0
    while (qual < emendas.length && sobe > emendas[qual]) qual += 1
    const anel = aneis[qual]
    // No ombro a volta encolhe: um px da pele desenrolada vale menos na tela.
    const naVolta = visto.r / raio
    const ateADeCima = (qual < emendas.length ? emendas[qual] : p.topo) - sobe
    const daDeBaixo = qual > 0 ? sobe - emendas[qual - 1] : 1e3
    const temEmendaEmCima = qual < emendas.length

    // O relevo: quanto a chapa está tombada aqui, para cima (gs) e em volta (gv).
    let gs = 0
    let gv = 0
    let escuro = 0
    let gasto = 0
    // A beira de baixo da chapa de cima: uma quina gasta, e logo embaixo dela o fio de sombra na chapa vizinha.
    if (daDeBaixo < 1.7 * kd) {
      gasto = quina(daDeBaixo - 0.5 * kd, 1.2 * kd)
      gs -= gasto * 0.7
    }
    if (temEmendaEmCima && ateADeCima < SOMBRA_DA_EMENDA * kd) escuro += 0.46 * quina(ateADeCima - 0.2 * kd, 1.3 * kd) + 0.2 * (1 - ateADeCima / (SOMBRA_DA_EMENDA * kd))
    if (Math.abs(daDeBaixo - REBITE_ACIMA_DA_EMENDA * kd) < 3 * kd) {
      const emVolta = volta - (Math.round(volta / passoDosRebites - qual * 0.5) + qual * 0.5) * passoDosRebites
      cabecaDeRebite(emVolta * naVolta, daDeBaixo - REBITE_ACIMA_DA_EMENDA * kd, raioDoRebite)
      gv += BOSSA.x * 1.2
      gs += BOSSA.y * 1.2
      escuro += 0.3 * BOSSA.pe
    }
    // A costura de pé: a beira de uma chapa pousa na outra e faz nela um fio de sombra.
    const naChapa = (volta - anel.costura) / larguraDaChapa
    const chapa = Math.round(naChapa)
    const daCostura = (naChapa - chapa) * larguraDaChapa * naVolta
    // De cima, na parede quase em pé os rebites da costura se espremem em risquinhos: ali eles ficam de fora.
    if (chapas > 1 && daCostura > 2 * kd && daCostura < 6.4 * kd && (p.olhar === 1 || visto.nz > 0.3)) {
      const ao = sobe / (PASSO_DOS_REBITES * 0.8 * kd)
      cabecaDeRebite(daCostura - 4.2 * kd, (ao - Math.round(ao)) * PASSO_DOS_REBITES * 0.8 * kd, raioDoRebite)
      gv += BOSSA.x * 1.2
      gs += BOSSA.y * 1.2
      escuro += 0.3 * BOSSA.pe
    }
    if (daCostura > -1.6 * kd && daCostura < 4 * kd) {
      gv -= quina(daCostura + 0.4 * kd, 1.1 * kd) * 0.6
      escuro += 0.4 * quina(daCostura - 0.9 * kd, 1.1 * kd) + (daCostura > 0.9 * kd ? 0.14 * (1 - (daCostura / kd - 0.9) / 3.1) : 0)
    }

    let noRemendo = false
    if (re !== undefined) {
      const dx = volta - re.ang * raio
      const dy = sobe - re.s
      const fx = Math.abs(dx) - re.meiaVolta
      const fy = Math.abs(dy) - re.meiaAltura
      const fora = Math.max(fx, fy, (fx + fy) * 0.75 + 2.4 * kd)
      if (fora < 0) {
        noRemendo = true
        const beira = quina(fora, 1.4 * kd)
        gs = fy >= fx ? Math.sign(dy) * beira : 0
        gv = fx > fy ? Math.sign(dx) * beira : 0
        gasto = beira
        cabecaDeRebite(fx + 3.7 * kd, fy + 3.7 * kd, raioDoRebite * 0.95)
        gv += BOSSA.x * Math.sign(dx) * 1.2
        gs += BOSSA.y * Math.sign(dy) * 1.2
        escuro = 0.3 * BOSSA.pe
      } else if (fora < 3 * kd) escuro += 0.36 * (1 - fora / (3 * kd)) * (dx > 0 || dy < 0 ? 1 : 0.4)
    }

    const relevo = gs * luz.sobe + gv * luz.volta
    const naSombra = sombra === undefined ? 0 : sombra(visto)
    const direta = luz.direta * (1 - 0.75 * naSombra) - 0.12 * naSombra
    pintarTom(tons, direta + relevo * 0.6, s)

    // A tinta velha desbota em manchas largas; e tem pincelada de alto a baixo.
    const mancha = ruido(volta * 0.034 + peca.su, sobe * 0.03)
    const pincel = ruido(volta * 0.34 + peca.sv, sobe * 0.05)
    if (mancha > 0) puxar(s, DESBOTADO_VINHO, mancha * 0.5)
    else puxar(s, DESBOTADO_ARDOSIA, mancha * -0.46)

    // A faixa clara, de alto a baixo: cada anel a tem num lugar, e ela morre um pouco na emenda.
    const longe = 1 - Math.cos(visto.ang - ladoDaFaixa - anel.faixa - gv * 0.05)
    const largura = 0.95 + 0.8 * ruido(sobe * 0.026 + peca.su + 31, 3.7)
    const faixa = faixaClara(longe, largura) * anel.forcaDaFaixa * (1 + pincel * 0.5 + mancha * 0.35) * (1 - 0.7 * naSombra)
    puxar(s, tons.faixa, limitar(faixa, 0, 0.94))

    // A ferrugem nasce na emenda: um bolor de largura desigual embaixo dela, e os escorridos que descem dali.
    let ferrugem = 0
    if (!noRemendo) {
      if (ateADeCima < 12 * kd) {
        const alcance = (1.6 + 20 * degrau(-0.1, 0.5, ruido(volta * 0.08 + qual * 5.3, 1.7 + qual))) * kd * ferrugemDaPeca
        ferrugem = 0.62 * (1 - degrau(0.1, 1, ateADeCima / alcance))
      }
      if (daDeBaixo < 8 * kd) {
        const alcance = (1 + 9 * degrau(-0.05, 0.5, ruido(volta * 0.1 + 41, 7.7 + qual))) * kd * ferrugemDaPeca
        ferrugem = Math.max(ferrugem, 0.46 * (1 - degrau(0.1, 1, daDeBaixo / alcance)))
      }
      if (daCostura > 0 && daCostura < 12 * kd) {
        const alcance = (1 + 15 * degrau(-0.05, 0.5, ruido(sobe * 0.09 + 17, qual * 2.9))) * kd * ferrugemDaPeca
        ferrugem = Math.max(ferrugem, 0.54 * (1 - degrau(0.1, 1, daCostura / alcance)))
      }
      const naCasa = volta / larguraDaCasa
      const casa = Math.round(naCasa)
      for (let j = casa - 1; j <= casa + 1; j += 1) {
        const e = escorridos[qual][((j % casas) + casas) % casas]
        const t = ateADeCima / e.desce
        if (t >= 1) continue
        const meia = e.largura * (1 - 0.7 * t) + 0.45
        const doMeio = (naCasa - j - e.meio) * larguraDaCasa * naVolta
        // O ruído entorta o fio até 3 px: mais longe que isso nem adianta perguntar.
        if (Math.abs(doMeio) > meia + 3.6 * kd * t) continue
        const x = (doMeio - ruido(sobe * 0.05 + j, j * 0.31 + qual) * 6 * kd * t) / meia
        if (x > 1 || x < -1) continue
        const cobre = e.forca * (1 - x * x) * (1 - t * t) * degrau(0, 0.05, t)
        if (cobre > ferrugem) ferrugem = cobre
      }
      if (ferrugemDaPeca > 1) ferrugem = Math.max(ferrugem, (ferrugemDaPeca - 1) * 0.9 * degrau(0, 0.34, ruido(volta * 0.055 + 8, sobe * 0.04 + peca.sv)))
      if (ferrugem > 0.02) {
        const salpico = ruido(volta * 0.5 + 3, sobe * 0.42 + peca.sv)
        enferrujar(s, limitar(ferrugem * (1 + salpico * 0.9), 0, 0.86), limitar(0.42 + mancha * 1.2 + salpico * 0.7, 0, 1), direta)
      }
    }

    // O que sobressai perde a tinta: a quina da emenda e a do remendo brilham em pontos.
    if (gasto > 0 && direta > 0) {
      const raspado = degrau(-0.2, 0.3, ruido(volta * 0.13 + 5, sobe * 0.21 + peca.su))
      puxar(s, tons.faixa, gasto * raspado * 0.36 * limitar(direta * 1.6, 0, 1))
    }

    ladoDaSombra(s, direta, visto.ux)
    const tomDaChapa = chapas > 1 ? (hash(anel.semente, ((Math.floor(naChapa) % chapas) + chapas) % chapas, p.semente + 9) - 0.5) * 0.13 : 0
    clarear(s, (1 + anel.tom + tomDaChapa + mancha * 0.16 + pincel * 0.085 + (noRemendo ? 0.08 : 0)) * (1 - limitar(escuro, 0, 0.62)) * (1 - 0.3 * naSombra))
    s[3] += ruido(X * 0.9 + 3, Y * 0.9) * (escala < 1.5 ? 0.02 : 0.035)
    if (porCima !== undefined) porCima(visto, luz, s)
    assentar(s)
  }
}

/** O que muda num anel maciço (a cinta de cobre, o bocel da boca). */
export interface PedidoDoAnel {
  readonly perfil: Perfil
  readonly cx: number
  readonly cy: number
  readonly olhar: Olhar
  readonly tons: TonsDoMetal
  readonly k: number
  readonly semente: number
  /** Em quantos gomos ele é feito (0 = peça inteira): cada junta é um risco de través. */
  readonly gomos: number
  /** As porcas em volta da face de cima: a que distância do eixo, quantas e o raio de cada uma (px). */
  readonly porcas?: { readonly r: number; readonly quantas: number; readonly raio: number }
  readonly ferrugem?: number
  readonly sombra?: (v: VistoNoCorpo) => number
  readonly porCima?: (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void
}

/** Para onde está virada a pele que brilha: o meio-caminho entre a luz e o olho, em cada vista. */
const BRILHO: readonly (readonly [number, number, number])[] = [
  [-0.45, -0.38, 0.81],
  [-0.43, 0.1, 0.9],
]

/** De que lado a face torneada brilha (radianos): o metal riscado em volta faz dois leques de luz, um de cada lado do eixo. */
const LEQUE_DA_LUZ = -2.48

const COS_DO_LEQUE = Math.cos(LEQUE_DA_LUZ)
const SENO_DO_LEQUE = Math.sin(LEQUE_DA_LUZ)

/** Os dois leques de luz de uma face deitada torneada, no lado (ux, uy) da volta. */
export function leques(ux: number, uy: number): number {
  const c = uy * COS_DO_LEQUE + ux * SENO_DO_LEQUE
  return c > 0 ? Math.exp((c - 1) / 0.1) * 0.5 : Math.exp((-c - 1) / 0.07) * 0.2
}

/** A pele de um anel maciço: metal torneado, com o brilho no lombo da quina e em leque na face deitada. */
export function texturaDoAnel(p: PedidoDoAnel): Textura {
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(p.perfil, p.cx, p.cy, p.olhar, visto)
  const luz = novaLuzNoCorpo()
  const { tons, sombra, porCima, porcas } = p
  const kd = Math.sqrt(p.k)
  const raio = Math.max(...p.perfil.map((q) => q[0]))
  const brilho = BRILHO[p.olhar]
  const gomo = p.gomos > 0 ? (Math.PI * 2) / p.gomos : 0
  const desvio = hash(p.gomos, 3, p.semente) * gomo
  const ferrugemDaPeca = p.ferrugem ?? 1
  const entrePorcas = porcas === undefined ? 0 : (Math.PI * 2) / porcas.quantas
  return (_u, _v, X, Y, peca, s, escala) => {
    olharAqui(X, Y)
    iluminar(visto, p.olhar, luz)
    const naSombra = sombra === undefined ? 0 : sombra(visto)
    let escuro = 0
    let gv = 0
    let gr = 0
    let tom = 0
    let daPorca = 1e3
    if (porcas !== undefined && visto.nz > 0.7) {
      const a = visto.ang / entrePorcas - 0.5
      const dr = visto.r - porcas.r
      const dv = (a - Math.round(a)) * entrePorcas * visto.r
      cabecaDeRebite(dv, dr, porcas.raio)
      gv += BOSSA.x * 1.5
      gr += BOSSA.y * 1.5
      escuro += 0.36 * BOSSA.pe
      daPorca = Math.sqrt(dr * dr + dv * dv) - porcas.raio
    }
    let daJunta = 1e3
    if (gomo > 0) {
      const g = (visto.ang + Math.PI - desvio) / gomo
      const junta = Math.round(g)
      daJunta = (g - junta) * gomo * visto.r
      escuro = Math.max(escuro, 0.5 * quina(daJunta - 0.5 * kd, 1.1 * kd))
      gv -= 0.5 * quina(daJunta + 0.8 * kd, 1.2 * kd)
      tom = (hash(((Math.floor(g) % p.gomos) + p.gomos) % p.gomos, 9, p.semente) - 0.5) * 0.14
    }
    // A face deitada, de frente para o céu, fica um tom abaixo da quina que pega a luz de chapa.
    const deitada = degrau(0.8, 0.97, visto.nz)
    const direta = (luz.direta - 0.06 * deitada) * (1 - 0.75 * naSombra) - 0.12 * naSombra
    // Na face deitada, para fora do eixo é descer pelo perfil.
    pintarTom(tons, direta + (gv * luz.volta - gr * luz.sobe) * 0.6, s)
    const mancha = ruido(X * 0.06 + peca.su, Y * 0.06)
    // O lado da volta entra pelos dois cossenos, e não pelo ângulo: assim o ruído fecha a volta sem degrau atrás.
    let brilha = 0
    if (deitada < 1) {
      const longe = 1 - (visto.nr * (visto.ux * brilho[0] + visto.uy * brilho[1]) + visto.nz * brilho[2])
      brilha = faixaClara(Math.max(0, longe), 2.2) * (1 - deitada)
    }
    if (deitada > 0) {
      const torno = ruido(visto.r * 1.1 + visto.ux * 1.4 + peca.sv, visto.uy * 1.4)
      brilha = Math.max(brilha, leques(visto.ux, visto.uy) * deitada * (1 + torno * 1.1))
    }
    puxar(s, tons.faixa, limitar(brilha * (1 + mancha * 0.7) * (1 - naSombra), 0, 0.92))
    const salpico = ruido(X * 0.45 + 3, Y * 0.45 + peca.sv)
    const bolor = degrau(0.02, 0.42, ruido(visto.ux * raio * 0.07 + visto.s * 0.1 + 9, visto.uy * raio * 0.07 + peca.su)) * 0.5
    const naJunta = 0.6 * (1 - degrau(0, 1, Math.abs(daJunta) / (7 * kd)))
    const naPorca = daPorca > 0 ? 0.5 * (1 - degrau(0.1, 1, daPorca / ((1.5 + 5 * degrau(-0.2, 0.4, mancha)) * kd))) : 0
    const ferrugem = Math.max(bolor, naJunta, naPorca) * ferrugemDaPeca
    if (ferrugem > 0.02) enferrujar(s, limitar(ferrugem * (1 + salpico * 0.9), 0, 0.84), limitar(0.45 + salpico, 0, 1), direta)
    ladoDaSombra(s, direta, visto.ux)
    clarear(s, (1 + tom + mancha * 0.2) * (1 - escuro) * (1 - 0.3 * naSombra))
    s[3] += ruido(X * 0.9, Y * 0.9) * (escala < 1.5 ? 0.02 : 0.032)
    if (porCima !== undefined) porCima(visto, luz, s)
    assentar(s)
  }
}
