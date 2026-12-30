/**
 * AS CÚPULAS E OS PRÉDIOS (30/12/2026, bases no céu): a cúpula de cobre em três tamanhos, o prédio redondo com as mansardas acesas e a torre
 * do sino. As três barram a passagem. A cúpula que abre para a sala de dentro é outra coisa: o modelo de teto (`texturas/telhadoCupula.ts`).
 */
import { misturar } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, uniao, type Ponto } from '../formas'
import {
  FULIGEM, juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, usoDe, type Estado, type VersaoDaMaquina, type VersoesDaMaquina,
} from '../vapor/apoio'
import { aceso, comVerdete, corDoVidro, emGomos, emTelhas, noCone, porBalaustrada, porMansarda, porPonteira, VOLTA } from './apoio'

const px = (casas: number): number => casas * 28

/** As janelas do tambor: deitadas entre o chão e a cúpula, em volta toda. */
function porJanelasDoTambor(o: Obra, r: number, quantas: number, meia: number, z: number, metal: Cor, ligado: boolean, n: number, falta: (i: number) => boolean): void {
  for (let i = 0; i < quantas; i += 1) {
    const a = ((i + 0.5) / quantas) * VOLTA
    const q = o.em(Math.cos(a) * r, Math.sin(a) * r, a)
    const acesa = ligado && !falta(i)
    if (acesa) q.chapa(elipse(11, 0, 11, meia + 4), 0.6, corDoVidro(true), n + i, { camada: 1, alfa: 0.36, contorno: 0, bisel: 0, suave: 6, pincel: (_x, _y, s) => { s[4] = 0.8 } })
    q.bloco(uniao(caixa(-7, -meia - 1.8, 3, meia + 1.8), elipse(3, 0, 5.4, meia + 1.8)), z, z + 2.4, metal, n + 40 + i, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.34 })
    q.chapa(uniao(caixa(-6, -meia, 3, meia), elipse(3, 0, 3.8, meia)), z + 2.8, corDoVidro(acesa), n + 80 + i, { camada: 2, contorno: 0.4, ...(acesa ? { pincel: aceso(0, 0, meia + 4) } : {}) })
    q.chapa(barra(-6, 0, 6, 0, 1), z + 3, FULIGEM, n + 120 + i, { camada: 2, contorno: 0.2, alfa: 0.75 })
  }
}

function cupula(casas: number, estado: Estado): VersaoDaMaquina {
  const R = px(casas) - 6
  const k = Math.min(1.5, R / 134)
  const [gomos, janelas] = casas < 4 ? [8, 8] : casas > 6 ? [20, 20] : [12, 12]
  return naMedida(casas, casas).versao((o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true && estado !== 'quebrada'
    const daCupula = R * 0.79
    o.sombra(elipse(0, 0, R, R), 46 * k)
    // O tambor de pedra em que ela assenta, com as juntas.
    o.bloco(elipse(0, 0, R, R), 0, 9, m.pedra, 2, { camada: 1, bisel: 2.2, contorno: 0.5, pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const [d, u] = [Math.hypot(x, y), (Math.atan2(y, x) / VOLTA + 0.5) * gomos * 2]
      s[3] -= 0.16 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * ((d * VOLTA) / (gomos * 2)) - 0.6, 1) + 0.3 * dentro(d - R * 0.86, 6)
    } })
    porJanelasDoTambor(o, R * 0.885, janelas, casas < 4 ? 8 : casas > 6 ? 13 : 11, 9, m.latao, ligado, 100, (i) => estado === 'gasta' && i % 3 === 1)
    porSombraEmCima(o.em(4 * k, 5 * k), elipse(0, 0, daCupula, daCupula), 9, 90, 2, 0.3)
    // A casca de cobre em gomos, com o friso dourado, o aro da beira e o lanternim.
    o.bloco(elipse(0, 0, daCupula, daCupula), 9, 22, m.cobre, 6, {
      camada: 3, bisel: 3, contorno: 0.5,
      pincel: juntos(comVerdete(0, 0, estado === 'gasta' ? 0.75 : 0.42, 5411), emGomos(0, 0, daCupula, gomos, [0.42, 0.68, 0.88], rgbDe(m.latao), 1.3 * Math.min(1.3, k)), naCupula(0, 0, daCupula, daCupula, undefined, 0.6, 34), usoDe(estado, 7)),
    })
    o.bloco(anel(0, 0, daCupula + 3 * k, daCupula + 3 * k, daCupula - 5 * k, daCupula - 5 * k), 20, 25, m.latao, 12, { camada: 3, bisel: 1.8, contorno: 0.5, metal: 0.36 })
    porRebites(o, rebitesEmRoda(0, 0, daCupula - k, gomos * 3, 1.4), 25, m.latao, 14, 3)
    if (estado === 'quebrada' || estado === 'gasta') porRachadura(o, [[-R * 0.5, -R * 0.2], [-R * 0.36, -R * 0.28], [-R * 0.3, -R * 0.14], [-R * 0.18, -R * 0.2]], 22, 16, { camada: 3, r: 1.4 })
    const r = 24 * k
    porSombraEmCima(o.em(5 * k, 6 * k), elipse(0, 0, r + 3, r + 3), 24, 20, 4)
    o.bloco(elipse(0, 0, r, r), 22, 30, m.latao, 22, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.34 })
    for (let i = 0; i < 8; i += 1) {
      const q = o.em(0, 0, ((i + 0.5) / 8) * VOLTA)
      q.chapa(caixa(r * 0.62, -r * 0.24, r * 0.92, r * 0.24, 1.4), 30.4, corDoVidro(ligado), 24 + i, { camada: 4, contorno: 0.44, ...(ligado ? { pincel: aceso(r * 0.76, 0, r * 0.34, 0.85) } : {}) })
    }
    o.bloco(elipse(0, 0, r * 0.6, r * 0.6), 30, 38, m.cobre, 34, { camada: 4, bisel: 2, contorno: 0.5, pincel: juntos(emGomos(0, 0, r * 0.6, 8, [], rgbDe(m.latao), 0.8), naCupula(0, 0, r * 0.6, r * 0.6, undefined, 0.7, 40)) })
    porPonteira(o, 0, 0, 4 * k, 38, m.latao, 38, 5)
  })
}
export const cupulaDeCobre: VersoesDaMaquina = { media: cupula(5, 'nova'), pequena: cupula(3, 'nova'), grande: cupula(9, 'nova'), gasta: cupula(5, 'gasta') }

type NoAlto = 'domo' | 'torre'

function predio(alto: NoAlto, estado: Estado): VersaoDaMaquina {
  const R = px(7) - 5
  return naMedida(7, 7).versao((o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true && estado !== 'quebrada'
    const cobre: Cor = m.cobre
    o.sombra(elipse(0, 0, R, R), 26)
    o.sombra(elipse(0, 0, R * 0.8, R * 0.8), 84, 0.26)
    // O terraço de pedra em volta, com a balaustrada, e a entrada para baixo.
    o.bloco(elipse(0, 0, R, R), 0, 8, m.pedra, 2, { camada: 1, bisel: 2.4, contorno: 0.5, pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const d = Math.hypot(x, y)
      const anelDaLaje = Math.floor((R - d) / 17)
      const quantas = 34 - anelDaLaje * 3
      const u = (Math.atan2(y, x) / VOLTA + 0.5) * quantas + (anelDaLaje % 2) * 0.5
      s[3] -= 0.17 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * ((d * VOLTA) / quantas) - 0.6, 1) + 0.17 * dentro(Math.abs(naRepeticao(R - d, 17) - 8.5) - 8, 1)
      s[3] += (((Math.imul(Math.floor(u) + anelDaLaje * 71, 0x9e3779b1) >>> 12) & 255) / 255 - 0.5) * 0.09
    } })
    porBalaustrada(o, R - 6, 8, m.latao, 6, 2, 40, caixa(-26, R - 30, 26, R + 8))
    const daParede = R * 0.76
    porSombraEmCima(o.em(9, 11), elipse(0, 0, daParede, daParede), 8, 10, 1, 0.34)
    // O alpendre da porta, com o tapete de luz.
    if (ligado) o.chapa(elipse(0, R * 0.9, 30, 22), 8.4, corDoVidro(true), 12, { camada: 1, alfa: 0.46, contorno: 0, bisel: 0, suave: 9, pincel: (_x, _y, s) => { s[4] = 0.8 } })
    o.bloco(uniao(caixa(-26, daParede - 14, 26, daParede + 18), elipse(0, daParede + 18, 26, 15)), 30, 36, cobre, 14, { camada: 3, bisel: 2.4, contorno: 0.5, pincel: (x, _y, s, _z, topo) => { if (topo) s[3] += 0.12 - 0.22 * Math.abs(x / 24) - 0.18 * dentro(Math.abs(naRepeticao(x, 12) - 6) - 5.4, 1) } })
    o.bloco(anel(0, daParede + 18, 26, 15, 22.6, 11.6), 34, 38, m.latao, 16, { camada: 3, contorno: 0.46, metal: 0.34 })
    // O telhado em cone baixo, de telhas de cobre, com o beiral dourado.
    o.bloco(elipse(0, 0, daParede, daParede), 40, 50, cobre, 20, {
      camada: 4, bisel: 2, contorno: 0.52, pincel: juntos(emTelhas(0, 0, 14, 15, 31), comVerdete(0, 0, estado === 'nova' ? 0.34 : 0.7, 5431), noCone(0, 0, 0.34), usoDe(estado, 23)),
    })
    o.bloco(anel(0, 0, daParede + 3, daParede + 3, daParede - 4, daParede - 4), 48, 53, m.latao, 24, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.34 })
    for (let i = 0; i < 10; i += 1) porMansarda(o, daParede * 0.76, ((i + 0.5) / 10) * VOLTA, 50, { telha: misturar(rgbDe(cobre), FULIGEM, 0.24), metal: m.latao, ligado: ligado && !(estado === 'gasta' && i % 4 === 1), k: 1.35 }, 200 + i * 6, 5)
    if (estado !== 'nova') porRachadura(o, [[60, -84], [74, -70], [66, -56], [82, -44]], 50, 30, { camada: 4, r: 1.8 })
    const r = alto === 'domo' ? 46 : 36
    porSombraEmCima(o.em(alto === 'domo' ? 6 : 16, alto === 'domo' ? 7 : 19), elipse(0, 0, r + 3, r + 3), 53, 40, 5)
    o.bloco(elipse(0, 0, r + 5, r + 5), 50, 57, m.pedra, 42, { camada: 5, bisel: 1.8, contorno: 0.5 })
    if (alto === 'domo') {
      // O domo de vidro do salão, aceso por dentro.
      o.bloco(elipse(0, 0, r, r), 57, 66, corDoVidro(ligado), 44, {
        camada: 6, bisel: 2, contorno: 0.5, pincel: juntos(ligado ? aceso(-6, -8, r * 1.15, 0.62) : undefined, emGomos(0, 0, r, 10, [0.55], rgbDe(m.latao), 1.4), naCupula(0, 0, r, r, undefined, 0.4, 44)),
      })
      o.bloco(anel(0, 0, r + 2, r + 2, r - 3, r - 3), 64, 68, m.latao, 46, { camada: 6, bisel: 1.2, contorno: 0.48, metal: 0.36 })
      porPonteira(o, 0, 0, 5, 68, m.latao, 48, 7)
      return
    }
    // A torre: oito janelas em volta, a agulha de cobre de oito águas e a ponteira.
    for (let i = 0; i < 8; i += 1) {
      const q = o.em(0, 0, ((i + 0.5) / 8) * VOLTA)
      q.bloco(caixa(r - 6, -8, r + 5, 8, 3), 57, 60, m.latao, 50 + i, { camada: 6, contorno: 0.46, metal: 0.34 })
      q.chapa(caixa(r - 4, -5.6, r + 3.4, 5.6, 3), 60.4, corDoVidro(ligado), 60 + i, { camada: 6, contorno: 0.42, ...(ligado ? { pincel: aceso(r, 0, 9, 0.85) } : {}) })
    }
    o.bloco(elipse(0, 0, r - 5, r - 5), 60, 96, cobre, 70, { camada: 6, bisel: 2, contorno: 0.52, pincel: juntos(comVerdete(0, 0, 0.4, 5441), emGomos(0, 0, r, 8, [0.5], rgbDe(m.latao), 1.2), noCone(0, 0, 0.52, 8)) })
    porPonteira(o, 0, 0, 4.6, 96, m.latao, 74, 7)
  })
}
export const predioRedondo: VersoesDaMaquina = { baixo: predio('domo', 'nova'), comTorre: predio('torre', 'nova'), gasto: predio('domo', 'gasta') }

const TORRE = naMedida(3, 3)
const BALANCO_DO_SINO = 9
const QUINAS: readonly Ponto[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

/** O sino visto de cima: a boca larga de bronze, a coroa e o reflexo. */
function porSino(o: Obra, z: number, cor: Cor, n: number, estado: Estado): void {
  o.bloco(elipse(0, 0, 33, 33), z, z + 4, cor, n, { camada: 5, bisel: 2, contorno: 0.52, metal: 0.3, pincel: usoDe(estado, 51) })
  o.bloco(elipse(0, 0, 27, 27), z + 4, z + 14, cor, n + 1, { camada: 5, bisel: 3, contorno: 0.46, pincel: juntos(naCupula(0, 0, 27, 27, undefined, 0.6, 56), usoDe(estado, 53)) })
  o.chapa(anel(0, 0, 19, 19, 17.2, 17.2), z + 14.2, FULIGEM, n + 2, { camada: 5, contorno: 0, alfa: 0.4 })
  o.bloco(elipse(0, 0, 8, 8), z + 14, z + 19, cor, n + 3, { camada: 5, bisel: 2, contorno: 0.48, metal: 0.36 })
}

function torreDoSino(coberta: boolean, estado: Estado): VersaoDaMaquina {
  return TORRE.versao((o, a, b, { m, apagada }) => {
    const [x, y] = [a - 5, b - 5]
    const ligado = apagada !== true && estado !== 'quebrada'
    o.sombra(caixa(-x, -y, x, y, 3), 96, 0.3)
    o.bloco(caixa(-x, -y, x, y, 4), 0, 10, m.pedra, 2, { camada: 1, bisel: 2.4, contorno: 0.52, pincel: (u, v, s, _z, topo) => {
      if (topo) s[3] -= 0.17 * dentro(Math.abs(naRepeticao(Math.max(Math.abs(u), Math.abs(v)), 15) - 7.5) - 7, 1) + 0.12 * dentro(Math.abs(naRepeticao(u + (Math.abs(v) > Math.abs(u) ? 0 : 8), 24) - 12) - 11.4, 1)
    } })
    // O poço da torre, fundo e escuro, com a luz da lanterna de dentro.
    const [px0, py0] = [x - 23, y - 23]
    o.chapa(caixa(-px0, -py0, px0, py0, 3), 10.4, FULIGEM, 6, { camada: 2, contorno: 0.6, pincel: ligado ? (u, v, s) => { puxar(s, corDoVidro(true), 0.8 * Math.max(0, 1 - Math.hypot(u, v) / (px0 * 1.5))); s[4] = 0.6 * Math.max(0, 1 - Math.hypot(u, v) / (px0 * 1.5)) } : undefined })
    for (const [i, [qx, qy]] of QUINAS.entries()) {
      o.bloco(caixa(qx * (x - 11) - 11, qy * (y - 11) - 11, qx * (x - 11) + 11, qy * (y - 11) + 11, 3), 10, 58, m.pedra, 10 + i, { camada: 3, bisel: 2, contorno: 0.52 })
      porPonteira(o, qx * (x - 11), qy * (y - 11), 5, 58, m.latao, 16 + i * 3, 4)
    }
    for (const [i, forma] of [caixa(-x + 21, -y + 13, x - 21, -y + 22, 2), caixa(-x + 21, y - 22, x - 21, y - 13, 2), caixa(-x + 13, -y + 21, -x + 22, y - 21, 2), caixa(x - 22, -y + 21, x - 13, y - 21, 2)].entries()) {
      o.bloco(forma, 42, 52, m.cobre, 30 + i, { camada: 3, bisel: 1.8, contorno: 0.5, pincel: comVerdete(0, 0, estado === 'nova' ? 0.4 : 0.8, 5451 + i) })
    }
    if (!coberta) {
      // A trave do sino: os dois braços de ferro que se apoiam nas arcadas.
      o.bloco(caixa(-x + 7, -4.6, x - 7, 4.6, 1.4), 52, 58, mais(m.latao, FULIGEM, 0.62), 40, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.22 })
      porRebites(o, rebitesEmRoda(0, 0, x - 14, 2, 2), 58, m.latao, 41, 4)
      if (estado !== 'nova') porSino(o, 34, m.sino, 60, estado)
      return
    }
    porSombraEmCima(o.em(6, 7), caixa(-px0 - 12, -py0 - 12, px0 + 12, py0 + 12, 3), 58, 44, 4)
    o.bloco(caixa(-px0 - 13, -py0 - 13, px0 + 13, py0 + 13, 3), 58, 90, m.cobre, 46, { camada: 5, bisel: 2.4, contorno: 0.52, pincel: juntos((u, v, s, _z, topo) => {
      if (!topo) return
      // As quatro águas da pirâmide, com o friso nas quinas.
      const deLado = Math.abs(u) > Math.abs(v)
      s[3] += deLado ? (u > 0 ? -0.3 : 0.2) : v > 0 ? -0.2 : 0.26
      s[3] -= 0.16 * dentro(Math.abs(naRepeticao(Math.max(Math.abs(u), Math.abs(v)), 9) - 4.5) - 4, 1)
      puxar(s, rgbDe(m.latao), dentro(Math.abs(Math.abs(u) - Math.abs(v)) - 1.6, 0.9))
    }, comVerdete(0, 0, estado === 'nova' ? 0.34 : 0.75, 5461), usoDe(estado, 57)) })
    porPonteira(o, 0, 0, 6, 90, m.latao, 50, 6)
  }, coberta || estado !== 'nova' ? {} : {
    // O sino balança de um lado ao outro da trave; o da gasta emperrou no lugar.
    pecas: [{ desenhar: (o, _a, _b, { m }) => porSino(o.em(0, -BALANCO_DO_SINO / 2), 34, m.sino, 60, estado), animacao: TORRE.anda(0, BALANCO_DO_SINO, 1.8) }],
  })
}
export const campanario: VersoesDaMaquina = { comSino: torreDoSino(false, 'nova'), coberta: torreDoSino(true, 'nova'), gasto: torreDoSino(false, 'gasta') }
