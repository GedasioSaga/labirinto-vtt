/**
 * OS CHÃOS DO VULCÃO (30/12/2026, `docs/planos/vulcoes/LISTA.md`): três cartões de duas formas. Como leem a 25% de zoom:
 *  - Crosta rachada com brasa: lajes grandes e escuras, com a pele enrugada em dobras, e a lava acesa entre elas. A Viva tem mais fundido;
 *  - Cinza funda: um lençol claro e fofo, em ondas largas de vento; a outra forma tem pedra-pomes e brasinhas meio enterradas;
 *  - Obsidiana: o vidro negro-violeta, lascado em conchas com o reflexo frio na quina; a outra forma tem a brasa correndo nas juntas.
 *
 * O Basalto com brasa (`basaltoComBrasa.ts`) e as Cinzas de antes seguem iguais: aquele é placa miúda com fio de fogo, estas são cinza rala.
 */
import { empacotar, fbm, hash, luz, misturar, passoSuave, rgb, sombreado, valor, vizinhos, type Rgb } from '../ruido'
import { formaDaPeca, type CorDoChao } from './_pisosGastos'
import { placa } from './basaltoComBrasa'

// ---------- a crosta ----------

const CROSTA: Rgb = rgb('#4a4341')
const CROSTA_CLARA: Rgb = rgb('#625957')
const BEIRA_QUENTE: Rgb = rgb('#6b3a2a')
// O laranja fica dentro da cor que os chãos podem ter (`embutidas.test.ts`): mais que isto, o chão grita mais que as fichas.
const LAVA_FUNDA: Rgb = rgb('#84402c')
const LAVA: Rgb = rgb('#b5623c')
const LAVA_CLARA: Rgb = rgb('#c68a56')

/** O fogo entre duas lajes: vermelho na beira, laranja e, no meio das largas, o claro. `t` = 0 na beira, 1 no meio. */
function fogo(t: number, calor: number, veio: number): Rgb {
  const k = Math.max(0, t) ** 1.5 * (0.6 + 0.6 * calor) + veio * 0.42
  return k < 0.5 ? misturar(LAVA_FUNDA, LAVA, k * 2) : misturar(LAVA, LAVA_CLARA, (k - 0.5) * 1.5)
}

/** `viva`: 0 = quase fechada, 1 = as lajes boiando no fundido. */
function crosta(viva: number, semente: number): CorDoChao {
  // As dobras da pele, em arcos apertados que a laje guardou de quando ainda corria.
  const dobras = (u: number, v: number): number => {
    const onda = fbm(u, v, 5, 3, semente + 40) * 9
    return Math.sin(onda * Math.PI * 2) * 0.0009
  }
  return (u, v) => {
    // A laje torta: o ponto é empurrado antes de achar a célula, para nenhuma beira sair reta.
    const uu = u + fbm(u, v, 9, 3, semente + 1) * 0.035
    const vv = v + fbm(u, v, 9, 3, semente + 2) * 0.035
    const p = placa(uu, vv, 6, semente, 0.4)
    const calor = passoSuave(0.44 - 0.12 * viva, 0.78 - 0.1 * viva, valor(u * 5, v * 5, 5, semente + 10))
    const veio = fbm(u, v, 34, 2, semente + 20)
    const meia = 0.016 + (0.022 + 0.056 * viva) * calor + 0.022 * veio * calor
    const lascada = p.beira + fbm(u, v, 48, 2, semente + 30) * 0.02
    let c = misturar(CROSTA, CROSTA_CLARA, 0.12 + p.tom * 0.5)
    c = luz(c, sombreado(dobras, u, v, 1) * 0.5 - (p.dx + p.dy) * 0.12 + fbm(u, v, 90, 2, semente + 50) * 0.16)
    // As rachas miúdas, que não chegam a abrir; só onde está quente uma ou outra guarda um fio vermelho.
    const r = placa(uu, vv, 21, semente + 60, 0.45)
    const racha = passoSuave(0.035, 0.006, r.beira) * passoSuave(0.35, 0.7, r.tom)
    c = misturar(c, misturar(rgb('#2a2423'), LAVA_FUNDA, calor * passoSuave(0.55, 0.9, calor) * 0.8), racha * 0.75)
    // O calor na beira da laje, e a lava.
    c = misturar(c, BEIRA_QUENTE, passoSuave(meia + 0.12, meia, lascada) * calor * 0.7)
    const abre = passoSuave(meia + 0.008, meia - 0.008, lascada)
    if (abre <= 0) return empacotar(c)
    const acesa = fogo(1 - lascada / meia, calor, veio)
    return empacotar(misturar(c, misturar(rgb('#332b29'), acesa, passoSuave(0.02, 0.3, calor)), abre))
  }
}

// ---------- a cinza ----------

const CINZA: Rgb = rgb('#7d7775')
const CINZA_CLARA: Rgb = rgb('#979089')
const CINZA_FUNDA: Rgb = rgb('#5f5a5a')
const POMES: Rgb = rgb('#a89f95')

function cinza(comPedras: boolean, semente: number): CorDoChao {
  // As ondas do vento: largas, tortas e sem rumo certo, para não virar listra.
  const monte = (u: number, v: number): number => fbm(u, v, 5, 3, semente) * 0.02 + fbm(u, v, 17, 2, semente + 1) * 0.0036
  return (u, v) => {
    const relevo = sombreado(monte, u, v, 1.5)
    const alto = passoSuave(-0.32, 0.34, fbm(u, v, 5, 3, semente))
    let c = misturar(CINZA_FUNDA, CINZA_CLARA, 0.18 + alto * 0.62)
    c = misturar(c, CINZA, 0.35)
    c = luz(c, relevo * 0.62 + (valor(u * 512, v * 512, 512, semente + 5) - 0.5) * 0.09 + fbm(u, v, 120, 2, semente + 6) * 0.07)
    if (!comPedras) return empacotar(c)
    vizinhos(u, v, 26, semente + 9, 0.45, ({ dx, dy, ix, iy }) => {
      const sorte = hash(ix, iy, semente + 11)
      if (sorte > 0.36) return
      const raio = 0.1 + hash(ix, iy, semente + 12) * 0.2
      const torto = raio * (1 + 0.3 * fbm(u, v, 60, 2, semente + 13))
      const longe = Math.hypot(dx, dy * (1 + hash(ix, iy, semente + 14) * 0.5))
      // A cova em volta e a sombra para baixo à direita; por cima, a pedra com furinhos, clara do lado da luz.
      c = luz(c, -0.24 * passoSuave(torto * 1.7, torto * 0.8, Math.hypot(dx + raio * 0.35, dy + raio * 0.35)))
      const cobre = passoSuave(torto, torto - 0.06, longe)
      if (cobre <= 0) return
      const brasa = sorte < 0.05
      const pedra = brasa ? misturar(rgb('#3a2c28'), LAVA, passoSuave(0.55, 0.1, longe / torto) * 0.85) : misturar(POMES, CINZA_FUNDA, hash(ix, iy, semente + 15) * 0.6)
      const furo = brasa ? 0 : passoSuave(0.66, 0.8, valor(u * 330, v * 330, 330, semente + 16)) * 0.3
      c = misturar(c, luz(pedra, ((dx + dy) / torto) * 0.2 - furo), cobre)
    })
    return empacotar(c)
  }
}

// ---------- a obsidiana ----------

const VIDRO: Rgb = rgb('#35313c')
const VIDRO_CLARO: Rgb = rgb('#4c4757')
const REFLEXO: Rgb = rgb('#9c9ab0')
const JUNTA: Rgb = rgb('#262229')

function obsidiana(comBrasa: boolean, semente: number): CorDoChao {
  return (u, v) => {
    const uu = u + fbm(u, v, 7, 2, semente + 1) * 0.03
    const vv = v + fbm(u, v, 7, 2, semente + 2) * 0.03
    const p = placa(uu, vv, 9, semente, 0.44)
    // Cada lasca olha para um lado, e a fratura faz conchas: arcos em volta do ponto da pancada, que fica na beira dela.
    const rumo = p.tom * Math.PI * 2
    const [bx, by] = [Math.cos(rumo) * 0.9, Math.sin(rumo) * 0.9]
    const daPancada = Math.hypot(p.dx + bx, p.dy + by) + fbm(u, v, 24, 2, semente + 8) * 0.06
    const concha = Math.sin(daPancada ** 1.4 * 24 + p.tom * 9) * passoSuave(1.25, 0.4, daPancada)
    const inclinada = -(Math.cos(rumo) + Math.sin(rumo)) * 0.16
    let c = misturar(VIDRO, VIDRO_CLARO, 0.2 + p.tom * 0.55)
    c = luz(c, inclinada + concha * 0.1 - (p.dx + p.dy) * 0.16 + fbm(u, v, 70, 2, semente + 3) * 0.08)
    // O reflexo: uma mancha comprida no lado da luz de umas poucas lascas, e o fio claro na quina de cima.
    const lado = (p.dx + p.dy) * Math.SQRT1_2
    const brilho = passoSuave(0.62, 0.9, p.tom) * passoSuave(0.2, 0.02, Math.abs(lado - 0.16 + fbm(u, v, 22, 2, semente + 4) * 0.12)) * passoSuave(0.42, 0.1, Math.abs(p.dx - p.dy) * Math.SQRT1_2)
    c = misturar(c, REFLEXO, brilho * 0.34 + passoSuave(0.05, 0.02, p.beira) * passoSuave(0.1, 0.34, lado) * 0.3)
    const junta = passoSuave(0.024, 0.008, p.beira)
    if (!comBrasa) return empacotar(misturar(c, JUNTA, junta * 0.85))
    const calor = passoSuave(0.4, 0.7, valor(u * 6, v * 6, 6, semente + 7))
    const meia = 0.012 + 0.026 * calor
    c = misturar(c, BEIRA_QUENTE, passoSuave(meia + 0.1, meia, p.beira) * calor * 0.6)
    return empacotar(misturar(c, misturar(JUNTA, fogo(1 - p.beira / meia, calor * 0.7, 0), calor), passoSuave(meia + 0.006, meia - 0.006, p.beira)))
  }
}

const VIDA = { tom: [2, 0, -2], luz: 0.02, moita: [-9, -9, -9], broto: [8, 8, 8], ralo: 0.3 } as const

export const crostaComBrasa = formaDaPeca('crosta-com-brasa', 'Crosta rachada com brasa', 'crosta-com-brasa', 'Quase fechada', crosta(0.25, 7810), { ...VIDA, meio: CROSTA })
export const crostaViva = formaDaPeca('crosta-com-brasa', 'Crosta rachada com brasa', 'crosta-com-brasa-viva', 'Viva', crosta(1, 7815), { ...VIDA, meio: CROSTA })
export const cinzaFunda = formaDaPeca('cinza-funda', 'Cinza funda', 'cinza-funda', 'Lisa', cinza(false, 7830), { ...VIDA, meio: CINZA })
export const cinzaFundaComPedras = formaDaPeca('cinza-funda', 'Cinza funda', 'cinza-funda-com-pedras', 'Com pedra-pomes', cinza(true, 7830), { ...VIDA, meio: CINZA })
export const obsidianaPolida = formaDaPeca('obsidiana', 'Obsidiana', 'obsidiana', 'Lascada', obsidiana(false, 7850), { ...VIDA, tom: [-2, -1, 3], meio: VIDRO })
export const obsidianaComBrasa = formaDaPeca('obsidiana', 'Obsidiana', 'obsidiana-com-brasa', 'Com brasa', obsidiana(true, 7850), { ...VIDA, tom: [-2, -1, 3], meio: VIDRO })
