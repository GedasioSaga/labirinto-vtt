/**
 * A DEFESA DA BASE (31/12/2026): o pórtico da entrada, a plataforma da bateria em arco, o canhão naval de dois canos, a casamata e a torre de
 * comando. Px de 56 por casa, a origem no meio e o y para baixo; as duas tintas são do mestre. Medidas em `docs/planos/marinha-bases/LISTA.md`.
 */
import { ACO, naRepeticao, type Obra } from '../apoioDaLoja'
import { COBRE, dentro, LATAO, porLanterna, puxar } from '../apoioDaTransmissao'
import { corDoVidro, porBalaustrada, porPonteira, VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, capsula, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comFolga, comTempo, CONCRETO, emLajes, faixaEmRoda, faixaNoLado, faixaReta, FERRO, LANTERNA_APAGADA, porClarao, porEntulho, porMato, porMedalhao, porTirante } from '../basePorFora/apoio'

const BRANCO: readonly [number, number, number] = [0xff, 0xff, 0xf6]
const CANO: readonly [number, number, number] = [0x5a, 0x60, 0x68]

// ---------- o pórtico da entrada ----------

function portico(feitio: 'placa' | 'emblema' | 'gasto'): VersaoDaMaquina {
  const gasto = feitio === 'gasto' ? 1 : 0
  return naMedida(6, 1.6).versao((o, a, _b, { m, apagada }) => {
    const { corpo, faixa } = m
    const pe = a - 26
    o.sombra(caixa(-a + 6, -14, a - 6, 14, 2), 60, 0.26, true)
    for (const [i, lado] of [-1, 1].entries()) {
      const x = lado * pe
      o.sombra(caixa(x - 24, -34, x + 24, 34, 3), 62)
      o.bloco(caixa(x - 26, -38, x + 26, 38, 3), 0, 8, corpo, 1 + i, { camada: 1, bisel: 2.4, contorno: 0.54, pincel: comTempo(0.4 + gasto * 0.5, 1 + i) })
      o.bloco(caixa(x - 20, -31, x + 20, 31, 3), 8, 62, corpo, 3 + i, { camada: 2, bisel: 3, contorno: 0.56, frente: 0.96, pincel: juntos(faixaNoLado(34, 46, faixa), comTempo(gasto * 0.7, 3 + i)) })
    }
    // A viga, com a placa na frente dela: é onde o nome da base fica.
    o.bloco(caixa(-pe - 10, -17, pe + 10, 17, 3), 52, 66, corpo, 10, { camada: 3, bisel: 2.8, contorno: 0.56, pincel: juntos(faixaReta(6, faixa, gasto * 0.8), comTempo(gasto * 0.7, 10)) })
    for (const [i, lado] of [-1, 1].entries()) {
      const x = lado * pe
      o.bloco(caixa(x - 17, -21, x + 17, 21, 3), 66, 74, mais(corpo, BRANCO, 0.25), 14 + i, { camada: 4, bisel: 3, contorno: 0.56, pincel: comTempo(gasto * 0.6, 14 + i) })
      porLanterna(o, x, 0, 11, 74, 20 + i * 6, { camada: 5, ...(apagada === true ? { vidro: LANTERNA_APAGADA } : {}) })
    }
    if (feitio === 'emblema') { porMedalhao(o, 0, 0, 34, 68, corpo, faixa, 'emblema', 40, 4); return }
    const torta = gasto > 0 ? 0.07 : 0
    const q = o.em(0, 10, torta)
    porSombraEmCima(q.em(3, 5), caixa(-84, -18, 84, 18, 3), 50, 42, 3, 0.3)
    q.bloco(caixa(-86, -19, 86, 19, 4), 66, 71, faixa, 44, { camada: 4, bisel: 2.2, contorno: 0.56, pincel: comTempo(gasto * 0.8, 44) })
    q.bloco(menos(caixa(-80, -14, 80, 14, 3), caixa(-77, -11, 77, 11, 2)), 71, 72.4, LATAO, 46, { camada: 4, bisel: 0.8, contorno: 0.46, metal: 0.36 })
    // As letras de latão não dizem nada: o nome da base é a etiqueta que o mestre escreve.
    for (let i = 0; i < 9; i += 1) if (gasto === 0 || i % 3 !== 1) q.bloco(caixa(-64 + i * 15, -5.4, -56 + i * 15 + (i % 2) * 3, 5.4, 1.4), 71, 73.4, LATAO, 50 + i, { camada: 4, bisel: 1, contorno: 0.44, metal: 0.36 })
    if (gasto > 0) porMato(o, [[-pe - 26, 30], [pe + 24, -34], [pe - 28, 34]], 0.4, 70, 1)
  })
}
export const porticoDeEntrada: VersoesDaMaquina = { comPlaca: portico('placa'), comEmblema: portico('emblema'), gasto: portico('gasto') }

// ---------- a plataforma da bateria em arco ----------

/** O arco: o meio dele fica embaixo do meio da peça, e o parapeito, em volta do lado de cima. */
const ARCO = { y: 96, fora: 208, dentro: 172, piso: 168 }

function bateria(feitio: 'trilho' | 'lajes' | 'gasta'): VersaoDaMaquina {
  const gasto = feitio === 'gasta' ? 1 : 0
  return naMedida(7.6, 4.4).versao((o, _a, b, { m }) => {
    const { corpo, faixa } = m
    const cima = caixa(-240, -240, 240, b - 6)
    const cheio = dentroDe(elipse(0, ARCO.y, ARCO.fora, ARCO.fora), cima)
    const q = o.em(0, ARCO.y)
    const cimaDeQ = caixa(-240, -340, 240, b - 6 - ARCO.y)
    o.sombra(cheio, 26)
    q.bloco(dentroDe(elipse(0, 0, ARCO.fora - 4, ARCO.fora - 4), cimaDeQ), 0, 7, mais(corpo, CONCRETO, 0.66), 1, { camada: 1, bisel: 2, contorno: 0.5, pincel: juntos(emLajes(ARCO.piso, 27, 48, 11), comTempo(0.35 + gasto * 0.5, 2)) })
    if (feitio !== 'lajes') {
      // Os dois trilhos em arco por onde o reparo dos canhões gira.
      for (const [i, r] of [142, 84].entries()) q.bloco(dentroDe(anel(0, 0, r + 4, r + 4, r - 4, r - 4), cimaDeQ), 7, 9, gasto > 0 ? [0x7c, 0x62, 0x50] : FERRO, 4 + i, { camada: 1, bisel: 1.4, contorno: 0.52, metal: 0.3 })
    }
    q.chapa(dentroDe(anel(0, 0, ARCO.dentro, ARCO.dentro, ARCO.dentro - 14, ARCO.dentro - 14), cimaDeQ), 7.3, FULIGEM, 8, { camada: 1, alfa: 0.3, contorno: 0, bisel: 0, suave: 5 })
    // O parapeito com três aberturas, uma para cada canhão.
    const bocas = [-0.86, 0, 0.86].map((ang): Forma => {
      const a = -Math.PI / 2 + ang
      return barra(Math.cos(a) * 160, Math.sin(a) * 160, Math.cos(a) * 214, Math.sin(a) * 214, 38)
    })
    const parapeito = bocas.reduce((f, boca) => menos(f, boca), dentroDe(anel(0, 0, ARCO.fora, ARCO.fora, ARCO.dentro, ARCO.dentro), cimaDeQ))
    q.bloco(parapeito, 0, 28, corpo, 10, { camada: 2, bisel: 3, contorno: 0.58, frente: 0.96, pincel: juntos(emLajes(ARCO.fora, 36, 46, 3), faixaEmRoda(184, 196, faixa, gasto * 0.8), comTempo(gasto * 0.8, 11)) })
    for (const [i, lado] of [-1, 1].entries()) {
      const x = lado * (ARCO.fora - 22)
      o.bloco(caixa(x - 21, b - 42, x + 21, b - 4, 3), 0, 36, mais(corpo, BRANCO, 0.2), 14 + i, { camada: 3, bisel: 3, contorno: 0.58, pincel: juntos(faixaNoLado(18, 28, faixa), comTempo(gasto * 0.7, 14 + i)) })
      o.bloco(caixa(x - 13, b - 34, x + 13, b - 12, 2), 36, 40, faixa, 16 + i, { camada: 3, bisel: 2.2, contorno: 0.54 })
    }
    // As balas empilhadas entre os canhões.
    for (const [i, ang] of [-0.43, 0.43].entries()) {
      const a = -Math.PI / 2 + ang
      const pilha = q.em(Math.cos(a) * 146, Math.sin(a) * 146, a)
      if (gasto > 0 && i === 0) { porEntulho(pilha, [[-4, -8], [6, 6], [-10, 10]], corpo, 7, 30, 2); continue }
      for (const [j, [x, y]] of ([[-7, -7], [-7, 7], [7, -7], [7, 7], [0, 0]] as const).entries()) pilha.bloco(elipse(x, y, 7.4, 7.4), j === 4 ? 15 : 7, j === 4 ? 24 : 17, CANO, 32 + i * 6 + j, { camada: 2, bisel: 4, contorno: 0.54, metal: 0.3 })
    }
    if (gasto > 0) {
      porRachadura(q, [[-70, -60], [-48, -74], [-40, -52], [-14, -64]], 7, 50, { camada: 1 })
      porMato(q, [[60, -50], [-104, -20], [22, -110], [120, 8]], 7, 54, 1)
    }
  })
}
export const bateriaEmArco: VersoesDaMaquina = { comTrilho: bateria('trilho'), comLajes: bateria('lajes'), gasta: bateria('gasta') }

// ---------- o canhão naval de dois canos ----------

/** O casco da torreta: a frente reta com as duas culatras e as costas redondas. */
const CASCO: readonly Ponto[] = [[44, -40], [54, -24], [54, 24], [44, 40], [-20, 48], [-52, 36], [-66, 12], [-66, -12], [-52, -36], [-20, -48]]

function duplo(feitio: 'pronto' | 'coberto' | 'quebrado'): VersaoDaMaquina {
  const gasto = feitio === 'quebrado' ? 1 : 0
  return naMedida(4, 2).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const q = o.em(-32, 0)
    // A base giratória, com os parafusos em volta.
    o.sombra(elipse(-32, 0, 54, 54), 10)
    q.bloco(elipse(0, 0, 54, 54), 0, 6, FERRO, 1, { camada: 1, bisel: 2, contorno: 0.54, metal: 0.26, pincel: comTempo(0.3 + gasto * 0.5, 1) })
    porRebites(q, rebitesEmRoda(0, 0, 49, 22, 1.7), 6, ACO, 2, 1)
    // Os dois canos, em três grossuras, com a boca escura.
    for (const [i, y] of [-19, 19].entries()) {
      const caido = gasto > 0 && i === 1
      const r = caido ? o.em(-26, y + 2, 0.13) : o.em(-32, y)
      const ate = caido ? 96 : 138
      r.chapa(comFolga(capsula(34, 7, ate - 4, 7, 7), 5), 3, FULIGEM, 4 + i, { camada: 1, alfa: 0.26, contorno: 0, bisel: 0, suave: 5 })
      const [z0, z1] = caido ? [6, 16] : [18, 29]
      r.bloco(poligono([[30, -11.4], [72, -10], [72, 10], [30, 11.4]]), z0, z1 + 2, corpo, 6 + i * 5, { camada: 2, bisel: 4.6, contorno: 0.56, metal: 0.16 })
      r.bloco(poligono([[68, -7.6], [ate, -5.8], [ate, 5.8], [68, 7.6]]), z0 + 1, z1, CANO, 7 + i * 5, { camada: 2, bisel: 4, contorno: 0.56, metal: 0.3 })
      r.bloco(caixa(66, -10.6, 74, 10.6, 2), z0, z1 + 2.6, faixa, 8 + i * 5, { camada: 2, bisel: 2, contorno: 0.54 })
      if (!caido) {
        r.bloco(caixa(ate - 8, -7.6, ate + 3, 7.6, 2.4), z0 + 1, z1 + 0.6, CANO, 9 + i * 5, { camada: 2, bisel: 2.6, contorno: 0.56, metal: 0.36 })
        r.chapa(elipse(ate + 1, 0, 2.2, 4.2), z1 + 1, FULIGEM, 10 + i * 5, { camada: 2, contorno: 0.3 })
      } else porRachadura(r, [[ate - 10, -6], [ate - 4, 0], [ate - 9, 6]], z1, 20, { camada: 2 })
    }
    // O casco blindado, a escotilha e a mira.
    const casco = poligono(CASCO)
    q.sombra(casco, 34)
    q.bloco(casco, 6, 38, corpo, 24, { camada: 3, bisel: 5, contorno: 0.6, frente: 0.94, pincel: juntos(faixaNoLado(14, 22, faixa), (x, y, s, _z, topo) => { if (topo) puxar(s, rgbDe(faixa), dentro(Math.abs(x + 34) - 5, 1) * dentro(Math.abs(y) - 44, 2) * (0.94 - gasto * 0.4)) }, comTempo(0.15 + gasto * 0.6, 24)) })
    porRebites(q, uniao(rebitesNaReta([42, -34], [-18, -41], 9, 1.6), rebitesNaReta([42, 34], [-18, 41], 9, 1.6)), 38, corpo, 26, 3)
    if (feitio === 'coberto') {
      // A lona amarrada por cima dos canos e do casco.
      const lona = uniao(poligono([[-44, -34], [50, -40], [50, 40], [-44, 34]]), poligono([[46, -34], [92, -29], [92, 29], [46, 34]]))
      const PANO = mais([0x8c, 0x88, 0x6c], rgbDe(faixa), 0.16)
      q.bloco(lona, 30, 42, PANO, 30, { camada: 4, bisel: 6, contorno: 0.58, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.13 * Math.sin(x / 9 + Math.sin(y / 11) * 1.6) - 0.16 * dentro(9 - Math.abs(Math.abs(y) - 19), 10) } })
      for (const [i, x] of [-26, 14, 66].entries()) q.bloco(capsula(x, -37, x + 3, 37, 1.6), 41, 44, [0xb8, 0xa2, 0x78], 34 + i, { camada: 4, bisel: 1, contorno: 0.5 })
      return
    }
    q.bloco(elipse(-20, 0, 17, 17), 38, 43, corpo, 30, { camada: 4, bisel: 2.6, contorno: 0.56, pincel: comTempo(gasto * 0.6, 30) })
    q.bloco(elipse(-20, 0, 10, 10), 43, 46, faixa, 31, { camada: 4, bisel: 2.4, contorno: 0.54 })
    q.bloco(caixa(18, -7, 38, 7, 2.4), 38, 46, FERRO, 32, { camada: 4, bisel: 2.2, contorno: 0.56, metal: 0.26 })
    q.chapa(caixa(34, -5, 37.4, 5, 1), 46.4, gasto > 0 ? FULIGEM : [0x9c, 0xc4, 0xd2], 33, { camada: 4, contorno: 0.36 })
    if (gasto > 0) { porRachadura(q, [[-46, -22], [-28, -30], [-14, -22], [4, -34]], 38, 36, { camada: 4 }); porEntulho(o, [[86, 34], [104, 22], [70, 44]], CANO, 0, 40, 1) }
  })
}
export const canhaoGiratorioDuplo: VersoesDaMaquina = { pronto: duplo('pronto'), coberto: duplo('coberto'), quebrado: duplo('quebrado') }

// ---------- a casamata ----------

function daCasamata(feitio: 'concreto' | 'gramada' | 'gasta'): VersaoDaMaquina {
  const gasto = feitio === 'gasta' ? 1 : 0
  return naMedida(4.4, 3.4).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const GRAMA: readonly [number, number, number] = [0x86, 0x9a, 0x62]
    // O barranco que protege as costas, e a casa de concreto de frente chanfrada, com a boca do canhão para a direita.
    const barranco = uniao(elipse(-24, 0, 94, 88), caixa(-70, -84, 30, 84, 30))
    o.sombra(barranco, 12)
    o.bloco(barranco, 0, 9, feitio === 'gramada' ? GRAMA : [0xb4, 0xa6, 0x86], 1, { camada: 1, bisel: 8, contorno: 0.46, pincel: comTempo(0.5, 1) })
    const casa = poligono([[-86, -56], [-66, -72], [54, -72], [100, -40], [100, 40], [54, 72], [-66, 72], [-86, 56]])
    o.sombra(casa, 36)
    o.bloco(casa, 0, 36, corpo, 4, { camada: 2, bisel: 3.4, contorno: 0.58, frente: 0.94, pincel: juntos(faixaNoLado(8, 15, faixa), comTempo(0.25 + gasto * 0.6, 4)) })
    // A fresta larga, o cano que sai dela e a sombra dele.
    o.chapa(poligono([[74, -22], [101, -34], [101, 34], [74, 22]]), 36.4, FULIGEM, 6, { camada: 2, contorno: 0.44, pincel: (x, _y, s) => { s[3] += 0.12 * dentro(x - 82, 8) } })
    o.chapa(caixa(84, 3, 121, 15, 4), 4, FULIGEM, 7, { camada: 1, alfa: 0.3, contorno: 0, bisel: 0, suave: 5 })
    o.bloco(poligono([[66, -11], [120, -7.4], [120, 7.4], [66, 11]]), 24, 38, CANO, 8, { camada: 3, bisel: 5, contorno: 0.58, metal: 0.3 })
    o.bloco(caixa(114, -9, 122, 9, 2), 24, 39, CANO, 9, { camada: 3, bisel: 2.4, contorno: 0.56, metal: 0.36 })
    // O teto: a laje de cima com a faixa, o respiro e a escotilha.
    const laje = poligono([[-74, -48], [-58, -60], [40, -60], [66, -34], [66, 34], [40, 60], [-58, 60], [-74, 48]])
    porSombraEmCima(o.em(4, 5), laje, 36, 12, 3, 0.26)
    o.bloco(laje, 36, 44, feitio === 'gramada' ? GRAMA : mais(corpo, BRANCO, 0.12), 14, {
      camada: 3, bisel: feitio === 'gramada' ? 6 : 3, contorno: 0.56,
      pincel: juntos(feitio === 'gramada' ? undefined : (x, _y, s, _z, topo) => { if (topo) puxar(s, rgbDe(faixa), dentro(Math.abs(x - 40) - 6, 1.2) * (0.94 - gasto * 0.4)) }, comTempo(0.2 + gasto * 0.7, 14)),
    })
    if (feitio === 'gramada') porMato(o, [[-46, -34], [-20, 40], [22, -42], [36, 26], [-52, 22], [4, 6]], 44, 60, 4)
    o.bloco(caixa(-52, -18, -16, 18, 3), 44, 49, FERRO, 18, { camada: 4, bisel: 2.2, contorno: 0.56, metal: 0.24, pincel: comTempo(gasto * 0.6, 18) })
    porRebites(o, uniao(rebitesNaReta([-47, -13], [-21, -13], 4, 1.8), rebitesNaReta([-47, 13], [-21, 13], 4, 1.8)), 49, ACO, 20, 4)
    o.bloco(anel(-34, 0, 7, 7, 4, 4), 49, 52, LATAO, 21, { camada: 4, bisel: 1.2, contorno: 0.5, metal: 0.36 })
    for (const [i, y] of [-36, 36].entries()) { o.bloco(elipse(10, y, 9, 9), 44, 54, corpo, 22 + i * 2, { camada: 4, bisel: 2.4, contorno: 0.56 }); o.chapa(elipse(10, y, 5, 5), 54.4, FULIGEM, 23 + i * 2, { camada: 4, contorno: 0.36 }) }
    if (gasto > 0) {
      porRachadura(o, [[-66, 34], [-40, 28], [-30, 44], [0, 36], [14, 54]], 44, 30, { camada: 4 })
      porEntulho(o, [[86, -58], [104, -46], [72, 78], [-94, 60]], corpo, 0, 34, 1)
      porMato(o, [[-60, -44], [56, 12], [-104, -30]], 44, 38, 4)
    }
  })
}
export const casamata: VersoesDaMaquina = { deConcreto: daCasamata('concreto'), gramada: daCasamata('gramada'), gasta: daCasamata('gasta') }

// ---------- a torre de comando ----------

/** A vela do radar: a grade que gira no alto do mastro. */
function porRadar(o: Obra, z: number, n: number): void {
  o.bloco(capsula(-26, 0, 26, 0, 2.4), z, z + 3, ACO, n, { camada: 8, bisel: 1.2, contorno: 0.52, metal: 0.36 })
  o.bloco(poligono([[-30, -8], [-18, -13], [18, -13], [30, -8], [27, -4], [16, -8], [-16, -8], [-27, -4]]), z, z + 6, ACO, n + 1, { camada: 8, bisel: 1.6, contorno: 0.54, metal: 0.3, pincel: (x, _y, s) => { s[3] -= 0.2 * dentro(1 - Math.abs(naRepeticao(x, 7) - 3.5) + 0.3, 1) } })
  o.bloco(elipse(0, 0, 6, 6), z, z + 7, LATAO, n + 2, { camada: 8, bisel: 2, contorno: 0.54, metal: 0.36 })
}

function comando(feitio: 'nova' | 'emblema' | 'gasta'): VersaoDaMaquina {
  const gasto = feitio === 'gasta' ? 1 : 0
  const medida = naMedida(4.6, 4.6)
  const [mx, my] = [-6, -14]
  return medida.versao((o, _a, _b, { m, apagada }) => {
    const { corpo, faixa } = m
    const ligado = apagada !== true && gasto === 0
    const pe = caixa(-112, -96, 112, 112, 8)
    o.sombra(pe, 48)
    o.sombra(elipse(0, 0, 88, 88), 92, 0.22)
    // O andar de baixo, com a porta e as janelas na frente, e o terraço em volta.
    o.bloco(caixa(-118, -102, 118, 118, 8), 0, 5, mais(corpo, CONCRETO, 0.5), 1, { camada: 1, bisel: 2, contorno: 0.5, pincel: comTempo(0.5, 1) })
    o.bloco(pe, 5, 46, mais(corpo, CONCRETO, 0.42), 3, {
      camada: 1, bisel: 2.4, contorno: 0.56, frente: 0.96,
      pincel: juntos((_x, _y, s, _z, topo) => { if (!topo) puxar(s, rgbDe(corpo), 0.92) }, faixaNoLado(36, 43, faixa), (x, _y, s, z, topo) => {
        if (topo || z < 14 || z > 30 || Math.abs(naRepeticao(x + 200, 40) - 20) > 9) return
        puxar(s, corDoVidro(ligado), 0.94)
        s[4] = ligado ? 0.8 : 0
      }, comTempo(0.25 + gasto * 0.6, 3)),
    })
    o.bloco(menos(pe, caixa(-98, -82, 98, 98, 6)), 46, 53, mais(corpo, BRANCO, 0.12), 6, { camada: 2, bisel: 2.4, contorno: 0.56, pincel: comTempo(gasto * 0.7, 6) })
    if (ligado) porClarao(o, caixa(-20, 112, 20, 124, 4), 0.5, 7, 1, 0.4)
    o.bloco(caixa(-24, 100, 24, 122, 3), 28, 34, faixa, 8, { camada: 2, bisel: 2.2, contorno: 0.54, pincel: comTempo(gasto * 0.7, 8) })
    // A ponte de comando: a sala redonda com vidro em volta e a aba do telhado.
    porSombraEmCima(o.em(8, 10), elipse(0, 0, 86, 86), 46, 10, 2, 0.32)
    o.bloco(elipse(0, 0, 76, 76), 46, 60, corpo, 12, { camada: 3, bisel: 2, contorno: 0.54, pincel: comTempo(gasto * 0.7, 12) })
    if (ligado) porClarao(o, elipse(0, 0, 90, 90), 46.4, 13, 2, 0.26)
    o.bloco(elipse(0, 0, 82, 82), 60, 76, corDoVidro(ligado), 14, {
      camada: 4, bisel: 1, contorno: 0.5,
      pincel: (x, y, s) => {
        const d = Math.hypot(x, y)
        s[4] = ligado ? 0.75 : 0
        puxar(s, rgbDe(corpo), dentro(Math.abs(naRepeticao(Math.atan2(y, x), VOLTA / 16) - VOLTA / 32) * d - 2.4, 1) * 0.95)
      },
    })
    o.bloco(elipse(0, 0, 72, 72), 76, 84, corpo, 18, { camada: 5, bisel: 3, contorno: 0.58, pincel: juntos(faixaEmRoda(56, 66, faixa, gasto * 0.8), comTempo(gasto * 0.8, 18)) })
    porBalaustrada(o, 50, 84, LATAO, 20, 6, 18)
    if (feitio === 'emblema') porMedalhao(o, 0, 26, 21, 84, corpo, faixa, 'emblema', 24, 6)
    else o.bloco(caixa(-13, 18, 13, 40, 2), 84, 88, FERRO, 24, { camada: 6, bisel: 1.8, contorno: 0.54, metal: 0.24 })
    o.bloco(elipse(mx, my, 13, 13), 84, 92, FERRO, 28, { camada: 6, bisel: 2.6, contorno: 0.56, metal: 0.24 })
    for (const [i, ang] of [0.5, 2.6, 4.5].entries()) porTirante(o, [mx, my], [Math.cos(ang) * 60, Math.sin(ang) * 60], 90, 30 + i, 6, 1)
    for (const [i, [x, y]] of ([[30, -24], [-36, 14]] as const).entries()) { o.bloco(elipse(x, y, 7, 7), 84, 90, COBRE, 34 + i * 2, { camada: 6, bisel: 2, contorno: 0.54, metal: 0.3 }); porPonteira(o, x, y, 3.4, 90, LATAO, 35 + i * 2, 6) }
    if (gasto > 0) {
      porRachadura(o, [[-60, -20], [-40, -34], [-22, -30], [-14, -50]], 84, 40, { camada: 6 })
      porMato(o, [[-94, 90], [96, -70], [-90, -60], [84, 94]], 53, 44, 2)
      porEntulho(o, [[60, 92], [76, 84]], corpo, 46, 48, 2)
      porRadar(o.em(mx + 16, my + 22, 0.9), 86, 60)
    }
  }, gasto > 0 ? {} : { pecas: [{ desenhar: (o) => porRadar(o.em(mx, my, 0.5), 94, 60), animacao: medida.gira(mx, my, 6) }] })
}
export const torreDeComando: VersoesDaMaquina = { nova: comando('nova'), comEmblema: comando('emblema'), gasta: comando('gasta') }
