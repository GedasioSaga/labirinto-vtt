/**
 * O TIJOLO DA CHAMINÉ (14/12/2026): a pele da chaminé de alvenaria (`chamineIndustrial.ts`). Fiadas desencontradas, cada
 * tijolo com o tom dele; uns caíram e deixaram o buraco, outros esfarelaram na beira. A junta é só um pouco mais escura
 * que o tijolo: com a junta marcada, a 35% do zoom a parede viraria grade. No alto, a coroa é um anel de tijolos postos
 * em leque, e os que faltam mostram a fiada de baixo.
 */
import { hash, type Rgb } from '../../../ruido'
import { ruido, type Textura } from '../motor'
import type { Olhar } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, puxar } from '../doTubulao/chapa'
import { ladoDaSombra, limitar } from '../doCorpoEmPe/chapaEmPe'
import { iluminar, LADO_DA_FAIXA, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, type LuzNoCorpo, type Perfil, type VistoNoCorpo } from '../doCorpoEmPe/corpo'

/** O tijolo queimado do forno, do mais escuro ao mais claro. */
const TIJOLOS: readonly Rgb[] = [
  [0x4a, 0x32, 0x30],
  [0x56, 0x38, 0x38],
  [0x62, 0x3f, 0x3e],
  [0x6c, 0x48, 0x45],
  [0x5a, 0x45, 0x4a],
]
const JUNTA: Rgb = [0x4c, 0x42, 0x49]
/** A argamassa velha no fundo do buraco de um tijolo caído. */
const BURACO: Rgb = [0x4b, 0x3a, 0x3d]
const SALITRE: Rgb = [0x9a, 0x86, 0x80]
const CLARO_DO_BARRO: Rgb = [0xa0, 0x84, 0x82]

/** Uma fiada e a grossura da junta (px do protótipo, numa peça de 3 casas). */
export const FIADA = 7.4
const TIJOLO = 16
const MEIA_JUNTA = 0.7
/** Quantos tijolos tem a coroa. */
export const TIJOLOS_DA_COROA = 20

export interface PedidoDoTijolo {
  readonly perfil: Perfil
  readonly cx: number
  readonly cy: number
  readonly olhar: Olhar
  readonly raio: number
  readonly k: number
  readonly semente: number
  /** Quantos tijolos caíram da parede (fração) e quais da coroa (o número de cada um, contado da frente). */
  readonly caidos: number
  readonly faltam: readonly number[]
  /** A altura do alto da coroa: é dali para baixo uma fiada que o tijolo caído mostra. */
  readonly topo: number
  readonly sombra?: (v: VistoNoCorpo) => number
  readonly porCima?: (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void
}

/** A cor de um tijolo (`tom` vezes a da tabela) e quanto ele pega de luz. */
function pintarBarro(cor: Rgb, tom: number, direta: number, s: Float32Array): void {
  const k = tom * (0.84 + 0.46 * degrau(-0.3, 0.8, direta))
  const claro = 0.14 * degrau(0.3, 0.8, direta)
  for (let i = 0; i < 3; i += 1) {
    const c = cor[i] * k
    s[i] = c + (CLARO_DO_BARRO[i] - c) * claro
  }
}

/** A pele de tijolo, vista de um dos dois olhares. */
export function texturaDoTijolo(p: PedidoDoTijolo): Textura {
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(p.perfil, p.cx, p.cy, p.olhar, visto)
  const luz = novaLuzNoCorpo()
  const { k, sombra, porCima } = p
  const kd = Math.sqrt(k)
  const fiada = FIADA * kd
  const meiaJunta = MEIA_JUNTA * kd
  const porVolta = Math.round((Math.PI * 2 * p.raio) / (TIJOLO * kd))
  const passo = (Math.PI * 2) / porVolta
  const leque = (Math.PI * 2) / TIJOLOS_DA_COROA
  const daFaixa = LADO_DA_FAIXA[p.olhar]
  const corDo = (i: number, j: number): Rgb => TIJOLOS[Math.min(TIJOLOS.length - 1, Math.floor(hash(i, j, p.semente + 3) * TIJOLOS.length))]
  const tomDo = (i: number, j: number): number => 0.96 + 0.16 * hash(i, j, p.semente + 5)
  const rDeDentro = p.perfil[p.perfil.length - 1][0]
  const largoDaCoroa = Math.max(...p.perfil.slice(-2).map((q) => q[0])) - rDeDentro
  /** Quanto falta para a beira do tijolo (px) e quanto a pele dele está tombada ali. */
  const doTijolo = { dentro: 0, gs: 0, gv: 0 }
  const medir = (x: number, largo: number, y: number, alto: number): void => {
    const ate = largo - x
    const desde = x
    const cima = alto - y
    const baixo = y
    const menor = Math.min(ate, desde, cima, baixo)
    doTijolo.dentro = menor
    const beira = limitar(1 - (menor - meiaJunta) / (1.5 * kd), 0, 1)
    doTijolo.gv = menor === desde ? -beira : menor === ate ? beira : 0
    doTijolo.gs = menor === baixo ? -beira : menor === cima ? beira : 0
  }

  return (_u, _v, X, Y, peca, s, escala) => {
    olharAqui(X, Y)
    iluminar(visto, p.olhar, luz)
    const naSombra = sombra === undefined ? 0 : sombra(visto)
    // De cima, a parede quase em pé espreme as fiadas umas nas outras: ali a junta não se vê.
    const contraste = (escala < 1.4 ? 0.55 : 1) * (p.olhar === 0 && visto.nz < 0.8 ? 0.12 : 1)
    const grao = ruido(X * 0.8 + peca.su, Y * 0.8)
    const mancha = ruido(visto.ang * p.raio * 0.035 + peca.su, visto.z * 0.035)
    let direta = luz.direta * (1 - 0.75 * naSombra) - 0.12 * naSombra
    let escuro = 0
    // A coroa: o anel deitado, e a parede da última fiada, onde o tijolo caído também faz falta.
    const deitado = visto.nz > 0.8
    const leve = visto.ang / leque + 0.5
    const daCoroa = ((Math.floor(leve) % TIJOLOS_DA_COROA) + TIJOLOS_DA_COROA) % TIJOLOS_DA_COROA
    const noLeque = (leve - Math.floor(leve)) * leque * visto.r
    const largoNoLeque = leque * visto.r
    const ultima = deitado || visto.z > p.topo - fiada
    if (ultima && p.faltam.includes(daCoroa)) {
      // O buraco do tijolo que caiu: a argamassa velha da fiada de baixo, na sombra do vizinho do lado da luz.
      pintarBarro(BURACO, 1, 0.02 + grao * 0.12, s)
      // O lado do buraco que está para a luz é o que fica na sombra do vizinho.
      const doVizinho = visto.uy * -0.79 + visto.ux * 0.61 < 0 ? noLeque : largoNoLeque - noLeque
      escuro = 0.4 * (1 - degrau(0, 7 * kd, doVizinho))
      const cal = ruido(X * 0.17 + 3, Y * 0.17 + peca.sv)
      puxar(s, SALITRE, 0.26 * degrau(0.08, 0.3, cal))
    } else {
      let cor: Rgb
      let tom = 1
      let caido = false
      if (ultima) {
        medir(noLeque, largoNoLeque, deitado ? visto.r - rDeDentro : visto.z - (p.topo - fiada), deitado ? largoDaCoroa : fiada)
        cor = corDo(daCoroa, 900)
        tom = tomDo(daCoroa, 900)
      } else {
        const naFiada = visto.z / fiada
        const j = Math.floor(naFiada)
        const q = visto.ang / passo + (j % 2 === 0 ? 0 : 0.5) + (hash(j, 1, p.semente) - 0.5) * 0.2
        const i = ((Math.floor(q) % porVolta) + porVolta) % porVolta
        medir((q - Math.floor(q)) * passo * visto.r, passo * visto.r, (naFiada - j) * fiada, fiada)
        cor = contraste > 0.2 ? corDo(i, j) : TIJOLOS[1]
        tom = contraste > 0.2 ? tomDo(i, j) : 1
        caido = contraste > 0.2 && hash(i, j, p.semente + 11) < p.caidos
      }
      const naJunta = 1 - degrau(meiaJunta * 0.6, meiaJunta + 0.8 / escala, doTijolo.dentro - ruido(X * 0.5 + 9, Y * 0.5) * 1.1 * kd)
      if (caido) {
        pintarBarro(BURACO, 1, -0.2 + grao * 0.3, s)
        escuro = 0.3 * (1 - degrau(0, 3 * kd, doTijolo.dentro))
      } else {
        direta += (doTijolo.gs * luz.sobe + doTijolo.gv * luz.volta) * 0.42 * contraste
        pintarBarro(cor, tom, direta + grao * 0.22, s)
        const daJunta = 0.82 + 0.5 * degrau(-0.2, 0.7, direta)
        for (let c = 0; c < 3; c += 1) s[c] += (JUNTA[c] * daJunta - s[c]) * naJunta * 0.8 * contraste
      }
      puxar(s, SALITRE, 0.24 * degrau(0.14, 0.46, ruido(visto.ang * p.raio * 0.05 + 21, visto.z * 0.07 + peca.sv)) * (1 - naSombra))
    }
    // O barro não brilha: a faixa clara é larga e fosca.
    const longe = 1 - Math.cos(visto.ang - daFaixa)
    if (!deitado) puxar(s, CLARO_DO_BARRO, limitar(Math.exp(-longe / 0.07) * 0.26 * (1 + mancha) * (1 - naSombra), 0, 0.4))
    ladoDaSombra(s, direta, visto.ux)
    clarear(s, (1 + mancha * 0.26) * (1 - escuro) * (1 - 0.3 * naSombra))
    s[3] += grao * (escala < 1.5 ? 0.04 : 0.07)
    if (porCima !== undefined) porCima(visto, luz, s)
    assentar(s)
  }
}

/** A ferrugem que uma cinta de ferro deixa escorrer no tijolo, `desde` px abaixo dela. */
export function escorrerNoTijolo(s: Float32Array, v: VistoNoCorpo, desde: number, raio: number, k: number, luz: number): void {
  if (desde < 0) return
  const alcance = (3 + 26 * degrau(-0.02, 0.42, ruido(v.ang * raio * 0.16 + desde * 0.02, v.z * 0.004 + 5))) * k
  const quanto = 0.6 * (1 - degrau(0.1, 1, desde / alcance))
  if (quanto > 0.02) enferrujar(s, quanto, 0.5, luz)
}
