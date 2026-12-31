/**
 * A VIDA NO FRIO (31/12/2026): a casa de lata com a janela acesa, o panelão do refeitório e o sino que chama o turno. A casa é um objeto fechado, vista
 * de cima: a que se mobilia por dentro é a Sala com telhado de neve.
 */
import { passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { ACO_ESCURO, noConeAlto, porCacos, sujo } from '../dieselpunk/apoio'
import { barra, caixa, elipse, menos, poligono, uniao, type Forma } from '../formas'
import { BRASA, FULIGEM, juntos, naMedida, porFornalha, porRebites, rebitesNaReta, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emTabuas, monte, porGelo, porNeve, porNeveNaBeira, porPingentes, porVidroEmbacado, roda, salpicado } from './apoio'

const SOPA: Rgb = [0xb8, 0x7c, 0x4a]
const LOUCA: Rgb = [0xb4, 0xb6, 0xb2]

// ---------- a casa de lata ----------

const CASA = naMedida(4, 4)
type DaCasa = Estado | 'soterrada'
const RASGO: Forma = poligono([[10, -66], [58, -58], [84, -20], [70, 22], [30, 14], [18, -14], [-4, -34]])

/** A folha ondulada: a onda corre para a beira do telhado, e cada chapa tem a emenda dela. */
const ondulada = (n: number) => (x: number, y: number, s: Float32Array, _z: number, topo: boolean): void => {
  if (!topo) return
  s[3] += 0.11 * Math.sin((naRepeticao(x, 7) / 7) * Math.PI * 2)
  s[3] -= 0.2 * dentro(Math.abs(naRepeticao(x + n * 11, 43) - 21) - 0.8, 0.6)
}

const casa = (estado: DaCasa): Desenho => (o, _a, _b, { m, apagada }) => {
  const [caiu, nevou] = [estado === 'quebrada', estado === 'soterrada']
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const acesa = !caiu && apagada !== true
  o.sombra(caixa(-88, -84, 88, 70, 3), 34)
  // A parede da frente, com a porta, a janela acesa e o degrau.
  o.bloco(caiu ? menos(caixa(-84, -80, 84, 66, 2), caixa(-74, -70, 78, 54, 2)) : caixa(-84, -80, 84, 66, 2), 0, 30, m.madeira, 1, { camada: 1, bisel: 1.6, contorno: 0.5, pincel: emTabuas(12, 7, false), frente: 0.86 })
  o.bloco(caixa(-46, 66, -10, 84, 2), 0, 5, m.madeira, 3, { camada: 1, bisel: 1.6, contorno: 0.5, pincel: emTabuas(7, 8) })
  if (acesa) o.chapa(poligono([[14, 70], [62, 70], [76, 98], [4, 98]]), 0.5, [0xf6, 0xb8, 0x6c], 4, { camada: 1, alfa: 0.4, suave: 7, contorno: 0, pincel: (_x, y, s) => { s[3] += 0.1 - 0.006 * (y - 70) } })
  // O alpendre com a janela inclinada, que se vê de cima.
  const alpendre = caixa(4, 56, 74, 82, 2)
  o.sombra(alpendre, 9, 0.24, true)
  o.bloco(alpendre, 14, 30, m.corpo, 6, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.14, pincel: sujo(uso, 6) })
  if (caiu) o.chapa(caixa(12, 60, 66, 78, 1.6), 30.4, FULIGEM, 7, { camada: 2, contorno: 0.5 })
  else for (const x of [12, 40]) porVidroEmbacado(o, [x, 60, x + 25, 78], 30.4, 8 + x, 2, acesa)
  // As duas águas de lata: a de cima mais clara, a de baixo na sombra.
  if (caiu) {
    o.chapa(caixa(-74, -70, 78, 54, 2), 12, [0x54, 0x46, 0x3c], 20, { camada: 1, contorno: 0.4, pincel: emTabuas(13, 9, false) })
    o.bloco(caixa(28, -44, 66, 2, 3), 13, 20, [0x86, 0x74, 0x62], 21, { camada: 1, bisel: 2, contorno: 0.5 })
    o.bloco(caixa(30, -42, 64, -30, 3), 20, 25, LOUCA, 22, { camada: 1, bisel: 2.4, contorno: 0.44 })
  }
  for (const [i, agua] of [caixa(-94, -90, 94, -8, 1.6), caixa(-94, -8, 94, 58, 1.6)].entries()) {
    const forma = caiu ? menos(agua, RASGO) : agua
    o.bloco(forma, 32, 44 + i, m.corpo, 24 + i * 3, { camada: 3 + i, bisel: 1.2, contorno: 0.5, metal: 0.14, luz: i === 0 ? 0.12 : -0.14, frente: 0.8, pincel: juntos(ondulada(i), (_x, y, s, _z, topo) => { if (topo) s[3] += i === 0 ? 0.0016 * (y + 8) : -0.0018 * (y + 8) }, sujo(uso, 24 + i), comGeada(nevou ? 0.3 : 0.06, 24 + i), salpicado(nevou ? 0.5 : caiu ? 0.2 : 0.16, 26 + i, 52)) })
  }
  // Os remendos de outra chapa, a cumeeira e a chaminé de cano.
  for (const [i, [x, y, w, h, ang]] of ([[-58, -52, 21, 15, 0.05], [-26, 26, 24, 13, -0.06], [58, 34, 15, 12, 0.1]] as const).entries()) {
    if (caiu && i === 2) continue
    const q = o.em(x, y, ang)
    q.bloco(caixa(-w, -h, w, h, 1), 45, 47.4, i === 1 ? [0x8c, 0x5e, 0x48] : m.friso, 30 + i, { camada: 5, bisel: 0.9, contorno: 0.5, metal: 0.12, pincel: sujo('gasta', 30 + i) })
    porRebites(q, uniao(rebitesNaReta([-w + 3, -h + 3], [w - 3, -h + 3], 4, 1.2), rebitesNaReta([-w + 3, h - 3], [w - 3, h - 3], 4, 1.2)), 47.4, ACO_ESCURO, 34 + i, 5)
  }
  const cumeeira = caixa(-95, -13, 95, -3, 2)
  o.bloco(caiu ? menos(cumeeira, RASGO) : cumeeira, 45, 49, m.friso, 40, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.2, pincel: comGeada(0.1, 40) })
  if (!caiu) {
    o.sombra(roda(12, 58, -46), 18, 0.3, true)
    o.bloco(caixa(43, -61, 73, -31, 2), 44, 48, ACO_ESCURO, 42, { camada: 5, bisel: 1.2, contorno: 0.5, metal: 0.24 })
    o.bloco(menos(roda(11, 58, -46), roda(6.4, 58, -46)), 48, 72, ACO_ESCURO, 43, { camada: 6, bisel: 2, contorno: 0.52, metal: 0.26, pincel: noConeAlto(11, 0.3) })
    o.chapa(roda(7, 58, -46), 54, FULIGEM, 44, { camada: 6, contorno: 0.5 })
  }
  porPingentes(o, [-90, 90], 57, 34, 60, { longo: nevou ? 21 : 12, passo: nevou ? 10 : 19, camada: 3 })
  porNeveNaBeira(o, [-86, -80], [38, -80], nevou ? 13 : 9, 44, 70, { camada: 6, falta: 0.16, alto: 6 })
  if (caiu) {
    porCacos(o, [[34, -18], [52, -30], [44, 10], [66, -6]], m.corpo, 80, 5, 9)
    porNeve(o, monte(22, -26, 22, 16, 84), 13, 85, { camada: 2, alto: 6 })
    return
  }
  porNeve(o, monte(-46, 34, 38, 14, 88), 45, 89, { camada: 6, alto: 6 })
  if (!nevou) return
  porNeve(o, monte(-34, -40, 52, 28, 92), 44, 93, { camada: 6, alto: 9 })
  porNeve(o, monte(44, 24, 40, 20, 96), 45, 97, { camada: 6, alto: 8 })
  porNeve(o, monte(-64, 86, 32, 13, 100), 0, 101, { camada: 2, alto: 12 })
  porNeve(o, monte(-92, 20, 13, 44, 104), 0, 105, { camada: 2, alto: 12 })
  porNeve(o, monte(92, -30, 12, 48, 108), 0, 109, { camada: 2, alto: 12 })
}
const FUMACA_DA_CASA = { vapor: { x: 58, y: -46, fumaca: true as const } }
export const casaDeLata: VersoesDaMaquina = {
  nova: CASA.versao(casa('nova'), FUMACA_DA_CASA), gasta: CASA.versao(casa('gasta'), FUMACA_DA_CASA), soterrada: CASA.versao(casa('soterrada'), FUMACA_DA_CASA), destruida: CASA.versao(casa('quebrada')),
}

// ---------- o panelão ----------

const PANELAO = naMedida(3, 1.8)
type NaPanela = 'cheio' | 'vazio' | 'congelado'

const panelao = (tem: NaPanela): Desenho => (o, a, b, { m, apagada }) => {
  const gelado = tem === 'congelado'
  const gela = gelado ? 0.42 : 0
  o.sombra(caixa(-a + 6, -b + 6, a - 6, b - 6, 5), 16)
  // O fogão de ferro, com a fornalha embaixo e a beirada de tábua para as tigelas.
  o.bloco(caixa(-a + 6, -b + 6, a - 34, b - 6, 5), 0, 26, ACO_ESCURO, 1, { camada: 1, bisel: 2.6, contorno: 0.5, metal: 0.22, pincel: juntos(sujo('gasta', 1), comGeada(gela, 1)) })
  porRebites(o, rebitesNaReta([-a + 13, -b + 11], [a - 40, -b + 11], 9, 1.5), 26, ACO_ESCURO, 2, 1)
  o.bloco(caixa(a - 34, -b + 8, a - 6, b - 8, 3), 0, 27, m.madeira, 4, { camada: 1, bisel: 2, contorno: 0.5, pincel: juntos(emTabuas(13, 6, false), comGeada(gela, 4)) })
  porFornalha(o, -a + 21, 0, [6, 13], 26, m.metal, 8, { acesa: tem === 'cheio' && apagada !== true, camada: 2 })
  // O panelão: a boca larga, as duas alças e a concha.
  const [cx, r] = [-8, 36]
  if (tem === 'cheio') o.chapa(roda(r + 5, cx, 0), 26.4, BRASA, 12, { camada: 2, alfa: 0.7, suave: 3, contorno: 0, pincel: (_x, _y, s) => { s[4] = 0.4 } })
  o.sombra(roda(r, cx, 0), 14, 0.3, true)
  for (const lado of [-1, 1]) o.bloco(menos(elipse(cx, lado * (r + 2), 12, 8), elipse(cx, lado * (r + 2), 7, 3.6)), 44, 48, m.metal, 14 + lado, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.36 })
  o.bloco(menos(roda(r, cx, 0), roda(r - 6, cx, 0)), 27, 52, m.metal, 18, { camada: 3, bisel: 2.6, contorno: 0.52, metal: 0.34, pincel: juntos((x, y, s) => { s[3] -= 0.006 * (x - cx + y) }, comGeada(gela, 18)) })
  o.chapa(roda(r - 5.6, cx, 0), 44, tem === 'cheio' ? SOPA : FULIGEM, 20, {
    camada: 3, contorno: 0.56,
    pincel: (x, y, s) => { const d = Math.hypot(x - cx, y) / (r - 6); s[3] -= 0.22 * passoSuave(0.7, 1, d - 0.004 * (x + y)); if (tem === 'cheio') s[3] += 0.1 * dentro(Math.abs(naRepeticao(d * 5 + 0.03 * x, 1) - 0.5) - 0.1, 0.1) },
  })
  if (tem === 'cheio') for (let i = 0; i < 9; i += 1) { const [an, d] = [i * 2.4, (r - 12) * Math.sqrt(sorte(i + 4))]; o.bloco(monte(cx + Math.cos(an) * d, Math.sin(an) * d, 4.4, 3.4, 30 + i), 44, 47, i % 3 === 0 ? [0xd8, 0x92, 0x48] : i % 3 === 1 ? [0x8c, 0x9a, 0x5a] : [0xdc, 0xc6, 0x90], 30 + i, { camada: 3, bisel: 1.6, contorno: 0.42 }) }
  if (!gelado) { o.bloco(barra(cx + 8, -6, cx + 48, -34, 4), 52, 55, m.madeira, 44, { camada: 4, bisel: 1.2, contorno: 0.5 }); o.bloco(roda(7, cx + 5, -4), 46, 50, m.metal, 45, { camada: 4, bisel: 2, contorno: 0.5, metal: 0.36 }) }
  // As tigelas na beirada, uma em cima da outra.
  for (const [i, [x, y, quantas]] of ([[a - 20, -20, 3], [a - 19, 4, 1], [a - 21, 25, 2]] as const).entries()) for (let j = 0; j < quantas; j += 1) {
    o.bloco(roda(10, x + j * 0.8, y), 27 + j * 4, 31 + j * 4, LOUCA, 50 + i * 4 + j, { camada: 3, bisel: 2, contorno: 0.48 })
    if (j === quantas - 1) o.chapa(roda(7, x + j * 0.8, y), 31.4 + j * 4, tem === 'cheio' && i === 1 ? SOPA : [0x8e, 0x92, 0x92], 51 + i * 4 + j, { camada: 3, contorno: 0.4 })
  }
  if (!gelado) return
  porGelo(o, monte(cx, 2, r - 9, r - 12, 70, 0.1), 45, 4, 71, 4)
  porNeve(o, monte(cx - 6, -12, 21, 12, 74), 49, 75, { camada: 5, alto: 5 })
  porNeve(o, monte(a - 22, -8, 13, 21, 78), 34, 79, { camada: 4, alto: 5 })
  porPingentes(o, [-a + 10, a - 36], b - 6, 24, 82, { longo: 13, passo: 9, camada: 2 })
}
export const panelaoDoRefeitorio: VersoesDaMaquina = { cheio: PANELAO.versao(panelao('cheio'), { vapor: { x: -8, y: 0 } }), vazio: PANELAO.versao(panelao('vazio')), congelado: PANELAO.versao(panelao('congelado')) }

// ---------- o sino ----------

const SINO = naMedida(2, 1.4)
type DoSino = Estado | 'congelado'

const cavalete = (estado: DoSino): Desenho => (o, _a, _b, { m }) => {
  const gela = estado === 'congelado' ? 0.4 : 0.05
  for (const x of [-44, 44]) {
    o.sombra(caixa(x - 7, -34, x + 7, 34, 2), 18)
    o.bloco(caixa(x - 9, -35, x + 9, 35, 2), 0, 7, m.madeira, 1 + x, { camada: 1, bisel: 1.8, contorno: 0.5, tabua: 40, pincel: comGeada(gela, 1) })
    for (const y of [-24, 24]) o.bloco(barra(x, y, x, y * 0.2, 9), 7, 40, m.madeira, 3 + x + y, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: comGeada(gela, 3) })
  }
}
/** O sino visto de cima: a coroa, o ombro e a boca larga, que aparece do lado para onde ele balança. */
const sino = (estado: DoSino): Desenho => (o, _a, _b, { m }) => {
  const gela = estado === 'congelado' ? 0.46 : 0
  o.sombra(roda(25), 16, 0.3, true)
  o.bloco(menos(roda(26), roda(20)), 12, 20, m.metal, 20, { camada: 3, bisel: 2.6, contorno: 0.52, metal: 0.4, pincel: juntos(noConeAlto(26, 0.4), comGeada(gela, 20)) })
  o.bloco(roda(22), 18, 34, m.metal, 22, { camada: 3, bisel: 3, contorno: 0.46, metal: 0.36, pincel: juntos(noConeAlto(22, 0.42), sujo(estado === 'gasta' ? 'gasta' : 'nova', 22), comGeada(gela, 22), (x, y, s) => { s[3] -= 0.16 * dentro(Math.abs(Math.hypot(x, y) - 16) - 0.8, 0.6) }) })
  o.bloco(roda(12), 34, 42, m.metal, 24, { camada: 4, bisel: 4, contorno: 0.46, metal: 0.42, pincel: noConeAlto(12, 0.4) })
}
const travessa = (estado: DoSino): Desenho => (o, _a, _b, { m }) => {
  const gela = estado === 'congelado' ? 0.4 : 0.04
  o.sombra(barra(-50, 0, 50, 0, 12), 10, 0.24, true)
  o.bloco(barra(-52, 0, 52, 0, 12), 44, 54, m.madeira, 30, { camada: 5, bisel: 2, contorno: 0.52, tabua: 60, pincel: comGeada(gela, 30) })
  for (const x of [-9, 9]) o.bloco(caixa(x - 3, -9, x + 3, 9, 1), 53, 57, ACO_ESCURO, 32 + x, { camada: 5, bisel: 1.2, contorno: 0.5, metal: 0.34 })
  // A corda que desce para quem toca.
  o.bloco(poligono([[24, 5], [28, 5], [31, 20], [29, 34], [25, 34], [27, 20]]), 8, 12, [0xb4, 0x96, 0x66], 36, { camada: 4, bisel: 1.2, contorno: 0.46 })
  porNeveNaBeira(o, [-50, -2], [estado === 'congelado' ? 50 : 6, -2], 5, 54, 40, { camada: 6, falta: 0.2 })
  if (estado !== 'congelado') return
  porPingentes(o, [-46, 46], 6, 44, 44, { longo: 16, passo: 8, camada: 5 })
  porNeve(o, monte(-44, 24, 14, 9, 48), 6, 49, { camada: 3 })
}
const semMexer = (estado: DoSino): Desenho => (o, a, b, c) => { cavalete(estado)(o, a, b, c); sino(estado)(o, a, b, c); travessa(estado)(o, a, b, c) }
const doSino = (estado: DoSino, s: number) => SINO.versao(cavalete(estado), { pecas: [{ desenhar: sino(estado), animacao: SINO.anda(0, 13, s, 0.25) }, { desenhar: travessa(estado), animacao: SINO.tremula(0, 0, s, 0.6) }] })
export const sinoDeTurno: VersoesDaMaquina = { tocando: doSino('nova', 1.4), gasto: doSino('gasta', 2.2), congelado: SINO.versao(semMexer('congelado')) }
