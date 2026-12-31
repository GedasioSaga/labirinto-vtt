/**
 * O QUE ANDA PELA RUA E PELO PÁTIO (31/12/2026), de frente para a direita: o caminhão de bico, a meia-lagarta, o tanque de guerra e a moto com
 * carro lateral. Os três primeiros viram veículo pela regra de sempre (`regras/veiculo/corpo.ts`). Nenhum leva emblema: a chapa é lisa.
 */
import { ACO, naRepeticao, sorteado, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import type { MateriaisDoMovel } from '../contexto'
import { anel, barra, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, noTubo, porCinta, porCorpoDeitado, porRebites, rebitesNaReta, usoDe, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, BORRACHA, CARGA_DE_MADEIRA, porCacos, porFarol, porFrestas, porLagarta, porPneu, porPocaDeOleo, porRombo, porVidro, sujo } from './apoio'

const usado = (estado: Estado, n: number) => juntos(sujo(estado, n), usoDe(estado, n))

/** O para-lama redondo por cima da roda: a gota comprida das carrocerias da época. */
const porParalama = (o: Obra, x: number, y: number, [mx, my]: Ponto, z: number, m: MateriaisDoMovel, n: number, camada: number, estado: Estado): void => {
  o.bloco(uniao(elipse(x, y, mx, my), caixa(x - mx * 0.9, y - my, x, y + my, my * 0.8)), z, z + 10, m.pintura, n, { camada, bisel: 3, contorno: 0.48, pincel: juntos(naCupula(x, y, mx, my, undefined, 0.2), usado(estado, n)) })
}

/** A frente dos dois caminhões: o capô de bico com as frestas, a grade, os faróis e o para-choque. `x0` = onde ele encontra a cabine. */
function porBico(o: Obra, [x0, x1]: Ponto, meia: number, z: number, m: MateriaisDoMovel, n: number, estado: Estado, aceso: boolean): void {
  const capo = poligono([[x0, -meia], [x1 - 8, -meia * 0.72], [x1, -meia * 0.5], [x1, meia * 0.5], [x1 - 8, meia * 0.72], [x0, meia]])
  o.bloco(caixa(x1 + 2, -meia - 18, x1 + 9, meia + 18, 3), 6, 14, ACO, n, { camada: 3, bisel: 1.6, contorno: 0.48, metal: 0.4 })
  for (const y of [-meia - 5, meia + 5]) porFarol(o, x1 - 4, y, 6.4, 18, n + 2, 5, aceso)
  o.bloco(capo, z, z + 16, m.pintura, n + 6, { camada: 4, bisel: 3, contorno: 0.5, pincel: juntos(usado(estado, n), (_x, y, s, _z, topo) => { if (topo) s[3] += 0.12 * dentro(Math.abs(y) - 2, 2) - 0.2 * Math.max(0, y / meia) }) })
  o.bloco(caixa(x1 - 3, -meia * 0.52, x1 + 3, meia * 0.52, 1.6), z - 4, z + 13, m.friso, n + 8, { camada: 4, bisel: 1.2, contorno: 0.48, metal: 0.4, pincel: (_x, y, s) => { s[3] -= 0.26 * dentro(naRepeticao(y, 4) - 1.4, 0.6) } })
  for (const lado of [-1, 1]) porFrestas(o, [x0 + 8, lado * meia * 0.62 - 3, x1 - 14, lado * meia * 0.62 + 3], 6, z + 16.3, n + 10 + lado, 5)
  o.bloco(barra(x0 + 2, 0, x1 - 5, 0, 1.8), z + 16, z + 17.4, m.friso, n + 14, { camada: 5, bisel: 0.7, contorno: 0.44, metal: 0.4 })
}

/** A cabine quadrada, com o para-brisa partido no meio e o vidro de trás. */
function porCabine(o: Obra, [x0, x1]: Ponto, meia: number, z: number, m: MateriaisDoMovel, n: number, estado: Estado): void {
  o.sombra(caixa(x0, -meia, x1, meia, 6), z + 22, 0.24, true)
  o.bloco(caixa(x0, -meia, x1 + 6, meia, 7), z, z + 14, m.pintura, n, { camada: 5, bisel: 2.6, contorno: 0.5, pincel: usado(estado, n) })
  for (const [i, y] of [-meia * 0.46, meia * 0.46].entries()) porVidro(o, [x1 - 5, y - meia * 0.38, x1 + 3, y + meia * 0.38], z + 14.3, n + 2 + i, 5, false)
  o.bloco(caixa(x0 + 1, -meia + 1, x1 - 6, meia - 1, 7), z + 14, z + 26, m.pintura, n + 6, { camada: 6, bisel: 3.4, contorno: 0.5, pincel: juntos(usado(estado, n + 1), (x, y, s, _z, topo) => { if (topo) s[3] += 0.1 - 0.16 * dentro(Math.abs(Math.hypot((x - (x0 + x1) / 2) / (x1 - x0), y / (2 * meia)) - 0.34) - 0.01, 0.02) }) })
}

// ---------- o caminhão ----------

const CAMINHAO = naMedida(5, 2.2)
type NaCacamba = 'lona' | 'carga' | 'tanque' | 'nada'

const caminhao = (leva: NaCacamba, estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const queimado = estado === 'quebrada'
  o.sombra(caixa(-a + 6, -b + 8, a - 8, b - 6, 10), 14)
  for (const [i, x] of [-104, -66, 88].entries()) for (const lado of [-1, 1]) if (!(queimado && x === 88 && lado === 1)) porPneu(o, x, lado * 45, [17, 9], 0, 2 + i * 2, 1, queimado)
  o.bloco(caixa(-130, -20, 122, 20, 2), 6, 14, ACO_ESCURO, 10, { camada: 2, bisel: 1.2, contorno: 0.46, metal: 0.2 })
  for (const lado of [-1, 1]) porParalama(o, 88, lado * 43, [27, 13], 10, m, 12 + lado, 3, estado)
  o.bloco(caixa(8, -52, 58, 52, 3), 8, 13, m.pintura, 16, { camada: 3, bisel: 1.4, contorno: 0.46, pincel: usado(estado, 7) })
  porBico(o, [52, 124], 24, 14, m, 20, estado, !queimado && apagada !== true)
  porCabine(o, [16, 56], 40, 14, m, 40, estado)
  // A caçamba: o assoalho de tábua com as guardas.
  o.sombra(caixa(-132, -48, 10, 48, 3), 24, 0.22, true)
  o.bloco(caixa(-132, -48, 10, 48, 3), 14, 20, m.madeira, 50, { camada: 4, bisel: 1.6, contorno: 0.48, tabua: 11, pincel: usado(estado, 9) })
  if (leva !== 'tanque') {
    for (const lado of [-1, 1]) o.bloco(caixa(-132, lado * 45 - 3, 10, lado * 45 + 3, 1.4), 20, 31, m.madeira, 52 + lado, { camada: 5, bisel: 1.2, contorno: 0.5, tabua: 24 })
    for (const x of [-129, 7]) o.bloco(caixa(x - 3, -48, x + 3, 48, 1.4), 20, 31, m.madeira, 56, { camada: 5, bisel: 1.2, contorno: 0.5 })
    for (const x of [-96, -61, -26]) for (const y of [-47, 47]) o.bloco(caixa(x - 2.4, y - 2, x + 2.4, y + 2, 0.6), 20, 34, ACO_ESCURO, 58, { camada: 5, bisel: 0.8, contorno: 0.48, metal: 0.3 })
  }
  if (leva === 'lona') {
    o.bloco(caixa(-134, -49, 11, 49, 12), 30, 52, m.lona, 62, {
      camada: 6, bisel: 5, contorno: 0.5,
      pincel: juntos(usado(estado, 11), (x, y, s, _z, topo) => {
        if (!topo) return
        s[3] += 0.16 - 0.46 * ((y + 14) / 60) ** 2
        s[3] -= 0.16 * dentro(Math.abs(naRepeticao(x + 134, 29) - 14.5) - 11.6, 2.4)
      }),
    })
    for (let x = -120; x < 8; x += 29) o.bloco(caixa(x - 1.4, -50, x + 1.4, 50, 0.8), 52, 53.4, [0x5e, 0x58, 0x4c], 66, { camada: 6, bisel: 0.6, contorno: 0.4 })
  }
  if (leva === 'carga') {
    const caixas = [[-104, -20, 21, 0.06], [-60, -23, 18, -0.1], [-98, 25, 17, 0.12], [-20, -16, 20, 0.04]] as const
    for (const [i, [x, y, r, ang]] of caixas.entries()) { const q = o.em(x, y, ang); q.sombra(caixa(-r, -r, r, r, 2), 12, 0.24, true); q.bloco(caixa(-r, -r, r, r, 2), 20, 38 + i * 2, CARGA_DE_MADEIRA, 70 + i * 3, { camada: 6, bisel: 1.8, contorno: 0.5, tabua: 8 }); for (const e of [-r * 0.6, r * 0.6]) q.bloco(caixa(-r, e - 2, r, e + 2, 0.6), 38 + i * 2, 40 + i * 2, [0x84, 0x66, 0x46], 71 + i * 3, { camada: 6, bisel: 0.7, contorno: 0.44 }) }
    for (const [i, [x, y]] of ([[-56, 24], [-26, 26]] as const).entries()) { o.bloco(elipse(x, y, 14, 14), 20, 40, m.pintura, 90 + i * 2, { camada: 6, bisel: 1.8, contorno: 0.5, metal: 0.2, pincel: naCupula(x, y, 14, 14, undefined, 0.12) }); o.bloco(anel(x, y, 14, 14, 11.6, 11.6), 40, 41.6, ACO_ESCURO, 91 + i * 2, { camada: 6, bisel: 0.7, contorno: 0.44, metal: 0.3 }); o.chapa(elipse(x + 6, y - 4, 2.4, 2.4), 41.8, FULIGEM, 95 + i, { camada: 6, contorno: 0.4 }) }
  }
  if (leva === 'tanque') {
    porCorpoDeitado(o, [-122, 0], [0, 0], 41, [18, 58], m.lona, 96, { camada: 6, bojo: 0.24, mais: usado(estado, 13) })
    for (const [i, u] of [0.1, 0.5, 0.9].entries()) porCinta(o, [-122, 0], [0, 0], u, 42, 58, m.friso, 100 + i * 3, 4, 6)
    for (const [i, x] of [-92, -30].entries()) { o.bloco(elipse(x, 0, 11, 11), 58, 63, m.friso, 110 + i * 2, { camada: 7, bisel: 1.6, contorno: 0.5, metal: 0.3 }); o.bloco(barra(x - 7, 0, x + 7, 0, 2.6), 63, 66, ACO, 111 + i * 2, { camada: 7, bisel: 0.9, contorno: 0.46, metal: 0.4 }) }
  }
  if (queimado) {
    porRombo(o, 84, -4, 14, 31, 120, 7, m.pintura)
    for (const [i, [x, y, r]] of ([[80, 0, 46], [36, 6, 40], [-60, -6, 52], [-104, 20, 34]] as const).entries()) o.chapa(elipse(x, y, r, r * 0.8), 60, FULIGEM, 124 + i, { camada: 8, alfa: 0.4, contorno: 0, bisel: 0, suave: 14 })
    o.em(112, 52, 0.4).bloco(anel(0, 0, 15, 15, 8, 8), 0, 9, BORRACHA, 130, { camada: 2, bisel: 2.4, contorno: 0.4 })
    porCacos(o, [[62, -56], [-20, 54], [130, 30], [-120, -56]], m.pintura, 132, 2, 6)
  }
}

export const caminhaoAntigo: VersoesDaMaquina = {
  deLona: CAMINHAO.versao(caminhao('lona', 'nova')),
  deCarga: CAMINHAO.versao(caminhao('carga', 'gasta')),
  deTanque: CAMINHAO.versao(caminhao('tanque', 'nova')),
  queimado: CAMINHAO.versao(caminhao('nada', 'quebrada')),
}

// ---------- a meia-lagarta ----------

const MEIA = naMedida(5, 2.2)
const meia = (comLona: boolean, estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const queimada = estado === 'quebrada'
  const uso = usado(estado, 21)
  o.sombra(caixa(-a + 6, -b + 6, a - 8, b - 4, 10), 14)
  for (const lado of [-1, 1]) {
    porLagarta(o, [-124, 14], lado * 46, 11, 0, 2 + lado, 1, queimada ? 'gasta' : estado)
    porPneu(o, 90, lado * 46, [18, 9], 0, 6 + lado, 1, queimada)
    porParalama(o, 90, lado * 44, [27, 13], 10, m, 10 + lado, 3, estado)
    o.bloco(caixa(-128, lado * 44 - 13, 22, lado * 44 + 13, 5), 12, 17, m.pintura, 14 + lado, { camada: 2, bisel: 1.8, contorno: 0.48, pincel: uso })
  }
  porBico(o, [48, 124], 27, 14, m, 20, estado, !queimada && apagada !== true)
  // O capô blindado: a chapa por cima do bico, rebitada, com as duas viseiras.
  o.bloco(poligono([[26, -38], [58, -34], [66, -26], [66, 26], [58, 34], [26, 38]]), 22, 38, m.pintura, 40, { camada: 5, bisel: 2.4, contorno: 0.5, pincel: uso })
  for (const y of [-15, 15]) o.chapa(caixa(57, y - 9, 61, y + 9, 1), 38.3, FULIGEM, 42, { camada: 5, contorno: 0.44 })
  porRebites(o, rebitesNaReta([32, -31], [32, 31], 7, 1.6), 38, m.friso, 44, 5)
  // A caixa aberta de trás, com os bancos dos dois lados.
  o.sombra(caixa(-130, -40, 28, 40, 4), 20, 0.22, true)
  o.bloco(menos(caixa(-130, -40, 30, 40, 4), caixa(-124, -34, 24, 34, 3)), 16, 40, m.pintura, 48, { camada: 6, bisel: 1.6, contorno: 0.52, pincel: uso })
  o.chapa(caixa(-124, -34, 24, 34, 3), 17, ACO_ESCURO, 50, { camada: 4, contorno: 0.4, pincel: (x, _y, s) => { s[3] -= 0.1 * dentro(naRepeticao(x, 9) - 1.2, 0.8) } })
  if (!comLona) {
    for (const lado of [-1, 1]) o.bloco(caixa(-118, lado * 25 - 8, 0, lado * 25 + 8, 2), 17, 26, m.madeira, 52 + lado, { camada: 5, bisel: 1.6, contorno: 0.5, tabua: 7, pincel: (x, _y, s) => { s[3] -= 0.2 * dentro(naRepeticao(x, 24) - 1.2, 0.8) } })
    if (!queimada) { o.em(-88, 3, 0.2).bloco(caixa(-13, -8, 13, 8, 2), 17, 28, m.lona, 58, { camada: 5, bisel: 1.8, contorno: 0.5 }); o.em(-34, -2, -0.5).bloco(capsula(-10, 0, 10, 0, 5), 17, 25, [0x8a, 0x80, 0x68], 60, { camada: 5, bisel: 1.8, contorno: 0.5 }) }
    o.bloco(anel(10, -14, 8, 8, 5.6, 5.6), 34, 37, FULIGEM, 62, { camada: 6, bisel: 0.9, contorno: 0.44 })
  } else {
    o.bloco(caixa(-132, -42, 4, 42, 11), 40, 58, m.lona, 64, { camada: 7, bisel: 5, contorno: 0.5, pincel: juntos(uso, (x, y, s, _z, topo) => { if (topo) { s[3] += 0.16 - 0.48 * ((y + 12) / 52) ** 2; s[3] -= 0.16 * dentro(Math.abs(naRepeticao(x + 132, 27) - 13.5) - 10.6, 2.4) } }) })
    for (let x = -118; x < 0; x += 27) o.bloco(caixa(x - 1.3, -43, x + 1.3, 43, 0.8), 58, 59.4, [0x5e, 0x58, 0x4c], 68, { camada: 7, bisel: 0.6, contorno: 0.4 })
  }
  if (!queimada) return
  porRombo(o, 88, 6, 14, 31, 80, 7, m.pintura)
  for (const [i, [x, y, r]] of ([[82, 0, 44], [-20, 4, 44], [-90, -8, 44]] as const).entries()) o.chapa(elipse(x, y, r, r * 0.8), 46, FULIGEM, 84 + i, { camada: 8, alfa: 0.42, contorno: 0, bisel: 0, suave: 14 })
  porCacos(o, [[34, 56], [-60, -57], [130, -24]], m.pintura, 90, 2, 6)
}
export const meiaLagarta: VersoesDaMaquina = { aberta: MEIA.versao(meia(false, 'nova')), deLona: MEIA.versao(meia(true, 'gasta')), queimada: MEIA.versao(meia(false, 'quebrada')) }

// ---------- o tanque ----------

const M_TANQUE: Ponto = [5, 3]
const TANQUE = naMedida(...M_TANQUE)
/** O eixo da torre: um pouco à frente do meio. */
const DA_TORRE: Ponto = [2, 0]

const cascoDoTanque = (estado: Estado): Desenho => (o, a, b, { m, apagada }) => {
  const uso = usado(estado, 31)
  o.sombra(caixa(-a + 6, -b + 6, a - 14, b - 4, 12), 16)
  for (const lado of [-1, 1]) {
    porLagarta(o, [-132, 122], lado * 62, 17, 0, 2 + lado, 1, estado)
    // O para-lama corrido por cima da lagarta, que deixa ver a frente e a traseira dela.
    o.bloco(caixa(-112, lado * 59 - 14, 100, lado * 59 + 14, 3), 14, 19, m.pintura, 6 + lado, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: juntos(uso, (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(naRepeticao(x + 112, 42) - 1.2, 0.8) }) })
    o.em(-60, lado * 60, 0.02).bloco(caixa(-22, -7, 22, 7, 2), 19, 27, m.pintura, 10 + lado, { camada: 3, bisel: 1.6, contorno: 0.5, pincel: uso })
    o.bloco(capsula(-6, lado * 64, 62, lado * 64, 2.4), 19, 23, lado < 0 ? ACO : CARGA_DE_MADEIRA, 14 + lado, { camada: 3, bisel: 0.9, contorno: 0.46, metal: lado < 0 ? 0.36 : 0 })
  }
  // O casco: o bico inclinado na frente, o meio e a tampa do motor com as grades.
  o.bloco(poligono([[-126, -44], [84, -44], [126, -36], [126, 36], [84, 44], [-126, 44]]), 8, 24, m.pintura, 20, { camada: 4, bisel: 2.6, contorno: 0.5, pincel: juntos(uso, (x, _y, s, _z, topo) => { if (topo) s[3] += x > 84 ? 0.12 : 0 }) })
  o.bloco(caixa(-122, -40, 78, 40, 4), 24, 32, m.pintura, 24, { camada: 4, bisel: 2, contorno: 0.5, pincel: uso })
  for (const lado of [-1, 1]) porFrestas(o, [-114, lado * 19 - 13, -70, lado * 19 + 13], 6, 32.3, 28 + lado, 4)
  porRebites(o, rebitesNaReta([-60, -36], [70, -36], 11, 1.5), 32, m.friso, 32, 4)
  porRebites(o, rebitesNaReta([-60, 36], [70, 36], 11, 1.5), 32, m.friso, 34, 4)
  o.bloco(caixa(82, 6, 104, 30, 3), 24, 30, m.pintura, 36, { camada: 5, bisel: 1.6, contorno: 0.5, pincel: uso })
  o.bloco(elipse(94, -20, 8, 8), 23, 31, m.pintura, 38, { camada: 5, bisel: 2.2, contorno: 0.5, pincel: naCupula(94, -20, 8, 8) })
  o.bloco(barra(98, -20, 118, -20, 3), 26, 29, ACO_ESCURO, 40, { camada: 5, bisel: 0.9, contorno: 0.48, metal: 0.3 })
  for (const y of [-34, 34]) porFarol(o, 114, y, 5, 22, 42, 5, estado === 'nova' && apagada !== true)
  o.sombra(elipse(...DA_TORRE, 44, 42), 14, 0.3, true)
}
const torreDoTanque = (canos: readonly number[], estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const q = o.em(...DA_TORRE)
  const uso = usado(estado, 35)
  for (const [i, y] of canos.entries()) {
    q.bloco(barra(30, y, 118, y, 8.4), 40, 48, m.pintura, 50 + i * 4, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.16, pincel: juntos(noTubo([[30, y], [118, y]], 4.2), uso) })
    q.bloco(barra(110, y, 126, y, 12), 39, 50, ACO_ESCURO, 52 + i * 4, { camada: 6, bisel: 1.8, contorno: 0.5, metal: 0.26, pincel: noTubo([[110, y], [126, y]], 6) })
  }
  const largo = canos.length > 1 ? 1.12 : 1
  q.bloco(uniao(elipse(0, 0, 42, 38 * largo), caixa(-52, -24, 0, 24, 8)), 32, 52, m.pintura, 60, { camada: 7, bisel: 4, contorno: 0.52, pincel: juntos(naCupula(-4, 0, 50, 40 * largo, undefined, 0.16), uso) })
  q.bloco(caixa(24, -21 * largo, 46, 21 * largo, 6), 36, 50, m.pintura, 62, { camada: 7, bisel: 2.6, contorno: 0.5, pincel: uso })
  // As duas escotilhas, a antena e os ganchos.
  q.bloco(elipse(-8, 14, 13, 13), 52, 59, m.pintura, 64, { camada: 8, bisel: 2, contorno: 0.52, pincel: uso })
  q.bloco(anel(-8, 14, 13, 13, 10.4, 10.4), 59, 60, m.friso, 66, { camada: 8, bisel: 0.6, contorno: 0.44, metal: 0.3 })
  q.bloco(barra(-14, 14, -2, 14, 2.6), 60, 63, ACO, 68, { camada: 8, bisel: 0.8, contorno: 0.46, metal: 0.4 })
  q.bloco(elipse(-10, -17, 9, 9), 52, 56, m.pintura, 70, { camada: 8, bisel: 1.6, contorno: 0.5, pincel: uso })
  q.bloco(elipse(-40, 17, 3, 3), 50, 58, ACO_ESCURO, 72, { camada: 8, bisel: 0.9, contorno: 0.48, metal: 0.3 })
  q.bloco(capsula(-40, 17, -62, 34, 0.9), 58, 59.4, ACO, 74, { camada: 8, bisel: 0.4, contorno: 0.4, metal: 0.4 })
}
/** A torre procura o alvo devagar, para um lado e para o outro. */
const tanqueQue = (canos: readonly number[], estado: Estado) => TANQUE.versao(cascoDoTanque(estado), { pecas: [{ desenhar: torreDoTanque(canos, estado), animacao: TANQUE.tremula(...DA_TORRE, 14, 16) }] })
export const tanqueDeGuerra: VersoesDaMaquina = {
  medio: tanqueQue([0], 'nova'),
  deDoisCanhoes: tanqueQue([-11, 11], 'gasta'),
  queimado: TANQUE.versao((o, a, b, c) => {
    cascoDoTanque('quebrada')(o, a, b, c)
    torreDoTanque([0], 'quebrada')(o.em(-10, 14, 0.46), a, b, c)
    porRombo(o, -92, -12, 17, 33, 80, 8, c.m.pintura)
    for (const [i, [x, y, r]] of ([[-84, -8, 48], [10, 10, 48], [70, -20, 34]] as const).entries()) o.chapa(elipse(x, y, r, r * 0.8), 60, FULIGEM, 84 + i, { camada: 9, alfa: 0.42, contorno: 0, bisel: 0, suave: 14 })
    for (let i = 0; i < 5; i += 1) o.em(104 + i * 7, 76 - sorteado(i) * 9, 0.3 + sorteado(i + 4)).bloco(caixa(-4, -11, 4, 11, 1.4), 0, 4, [0x5a, 0x57, 0x53], 90 + i, { camada: 2, bisel: 1.2, contorno: 0.48, metal: 0.2 })
    porPocaDeOleo(o, -40, 78, 12, 96)
  }),
}

// ---------- a moto com o carro lateral ----------

const MOTO = naMedida(1.9, 1.3)
/** A versão que a moto de antes ganhou. */
export const motoComCarro: VersoesDaMaquina = {
  comCarroLateral: MOTO.versao((o, a, b, { m }) => {
    o.sombra(caixa(-a + 4, -30, a - 8, b - 3, 12), 9)
    for (const [i, [x, y]] of ([[-37, -14], [37, -14], [-14, 31]] as const).entries()) o.bloco(caixa(x - 14, y - 3.6, x + 14, y + 3.6, 3), 0, 13, BORRACHA, 2 + i, { camada: 1, bisel: 1.8, contorno: 0.4, pincel: (px, _y, s) => { s[3] -= 0.18 * dentro(naRepeticao(px, 4) - 1.2, 0.6) } })
    // O carro lateral: a gota de chapa com o assento fundo, presa por dois braços.
    for (const x of [-16, 14]) o.bloco(barra(x, -14, x, 14, 3), 7, 10, ACO, 6, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.4 })
    const gota = uniao(elipseGirada(8, 13, 37, 13, 0), caixa(-34, 1, 8, 25, 9))
    o.bloco(gota, 6, 20, m.pintura, 10, { camada: 3, bisel: 3.4, contorno: 0.52, pincel: naCupula(4, 13, 40, 14, undefined, 0.2) })
    o.bloco(menos(elipse(-9, 13, 16, 9.6), elipse(-9, 13, 13, 7)), 20, 22, [0x6a, 0x4c, 0x38], 12, { camada: 3, bisel: 1, contorno: 0.5 })
    o.chapa(elipse(-9, 13, 13, 7), 20.3, [0x4a, 0x3a, 0x32], 14, { camada: 3, contorno: 0.5, pincel: (x, _y, s) => { s[3] += x < -12 ? 0.2 : -0.14 } })
    o.chapa(capsula(12, 7, 34, 11, 1.4), 20.6, [0xff, 0xff, 0xff], 16, { camada: 4, alfa: 0.22, contorno: 0, bisel: 0, suave: 1 })
    // A moto: o tanque em gota, o selim, o motor em V e o guidão largo.
    for (const lado of [-1, 1]) o.bloco(elipseGirada(2, -14 + lado * 5, 7, 4.6, lado * 0.5), 5, 15, ACO, 20 + lado, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.34, pincel: (x, _y, s) => { s[3] -= 0.24 * dentro(naRepeticao(x, 2.6) - 0.9, 0.5) } })
    o.bloco(uniao(elipse(-37, -14, 15, 5.4), caixa(-37, -18, -20, -10, 3)), 12, 18, m.pintura, 24, { camada: 5, bisel: 2.2, contorno: 0.5 })
    o.bloco(elipse(37, -14, 15, 5.2), 12, 18, m.pintura, 26, { camada: 5, bisel: 2.2, contorno: 0.5 })
    o.bloco(uniao(elipse(13, -14, 13, 7.6), capsula(4, -14, -4, -14, 4.6)), 16, 26, m.pintura, 28, { camada: 6, bisel: 3, contorno: 0.52, pincel: naCupula(11, -14, 14, 8, undefined, 0.24) })
    o.bloco(uniao(elipse(-15, -14, 11, 8), capsula(-15, -14, -5, -14, 4)), 17, 24, [0x5c, 0x42, 0x34], 30, { camada: 6, bisel: 2.4, contorno: 0.5 })
    o.bloco(uniao(capsula(27, -14, 23, -31, 2), capsula(27, -14, 23, 1, 2)), 24, 27, ACO, 32, { camada: 7, bisel: 0.9, contorno: 0.48, metal: 0.42 })
    for (const y of [-31, 1]) o.bloco(capsula(23, y, 16, y * 1.02, 2.4), 24, 28, BORRACHA, 34, { camada: 7, bisel: 0.9, contorno: 0.44 })
    porFarol(o, 33, -14, 5, 20, 36, 7, true)
  }),
}
