/**
 * AS TORRES DE PEDRA BRANCA (30/12/2026, base de transmissão por fora): a torre-farol com a galeria e a sala da lanterna, o torreão com faixa
 * e a guarita. As três barram a passagem. Na torre-farol, o que gira é a lente de dois olhos atrás do vidro; o facho comprido é da luz do
 * mapa (`lib/luzDoFogo.ts`), e os dois andam pela mesma conta (`lib/fachoDoFarol.ts`).
 */
import { misturar } from '../../../ruido'
import { entre, naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, LATAO, porLanterna, puxar } from '../apoioDaTransmissao'
import { emGomos, emTelhas, noCone, porBalaustrada, porPonteira, VOLTA } from '../basesNoCeu/apoio'
import { rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, caixa, capsula, elipse, poligono, uniao } from '../formas'
import {
  FULIGEM, juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina,
} from '../vapor/apoio'
import {
  comFolga, comTempo, emLajes, faixaEmRoda, faixaNoLado, FERRO, LANTERNA_APAGADA, LUZ_DA_LANTERNA, porAmeias, porClarao, porEntulho, porMato, porMedalhao,
} from './apoio'

const MADEIRA_DA_PORTA = [0x86, 0x64, 0x48] as const

// ---------- a torre-farol ----------

type DoFarol = 'emblema' | 'lisa' | 'gasta' | 'imagem'
/** Os raios da torre, da rua para o alto: o embasamento, o corpo, a galeria, o vidro da lanterna e a cúpula. */
const [PE, CORPO, GALERIA, VIDRO, CUPULA] = [164, 122, 137, 68, 46]
/** Onde o medalhão fica na galeria, para a imagem do mestre (`lib/mobilia/pintura.ts`): mudou aqui, mude lá. */
const MEDALHAO = { y: 102, raio: 29 }

/** A entrada da frente: os degraus, a porta escura e o telhadinho na cor da faixa, com as duas lanternas. */
function porEntrada(o: Obra, corpo: Cor, faixa: Cor, ligado: boolean, n: number): void {
  for (let i = 0; i < 3; i += 1) o.bloco(caixa(-24 + i * 2, 146, 24 - i * 2, 166 - i * 5, 2), i * 3, 3 + i * 3, corpo, n + i, { camada: 1, bisel: 1.2, contorno: 0.46 })
  if (ligado) porClarao(o, elipse(0, 158, 34, 18), 9, n + 4, 1, 0.34)
  o.bloco(caixa(-22, 118, 22, 146, 2), 26, 32, faixa, n + 6, {
    camada: 2, bisel: 2, contorno: 0.52,
    pincel: (x, _y, s, _z, topo) => { if (topo) s[3] += 0.1 - 0.2 * Math.abs(x / 20) - 0.18 * dentro(3.4 - Math.abs(naRepeticao(x + 100, 8) - 4), 1) },
  })
  o.bloco(capsula(0, 120, 0, 147, 1.8), 32, 34, LATAO, n + 8, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.36 })
  for (const [i, x] of [-27, 27].entries()) porLanterna(o, x, 146, 6, 22, n + 10 + i * 6, { camada: 2, ...(ligado ? {} : { vidro: LANTERNA_APAGADA }) })
}

function paradaDoFarol(feitio: DoFarol): Desenho {
  const gasto = feitio === 'gasta' ? 1 : 0
  return (o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true
    const { corpo, faixa } = m
    o.sombra(elipse(0, 0, PE, PE), 9)
    o.sombra(elipse(0, 0, GALERIA, GALERIA), 96, 0.26)
    o.bloco(elipse(0, 0, PE, PE), 0, 9, corpo, 2, { camada: 1, bisel: 2.6, contorno: 0.52, pincel: juntos(emLajes(PE, 17, 40, 5), comTempo(0.3 + gasto * 0.6, 3)) })
    porEntrada(o, corpo, faixa, ligado, 20)
    porSombraEmCima(o.em(10, 13), elipse(0, 0, GALERIA, GALERIA), 9, 40, 1, 0.36)
    o.bloco(elipse(0, 0, CORPO, CORPO), 9, 74, corpo, 42, { camada: 2, bisel: 2, contorno: 0.5, frente: 0.95, pincel: juntos(faixaNoLado(42, 58, faixa), comTempo(gasto * 0.8, 9)) })
    // A galeria, com a faixa pintada em volta e a grade de latão.
    o.bloco(elipse(0, 0, GALERIA, GALERIA), 74, 80, corpo, 50, { camada: 3, bisel: 2.6, contorno: 0.54, pincel: juntos(emLajes(GALERIA, 21, 36, 9), faixaEmRoda(102, 122, faixa, gasto * 0.8), comTempo(gasto * 0.7, 13)) })
    porBalaustrada(o, GALERIA - 5, 80, LATAO, 54, 3, 40)
    if (feitio === 'emblema' || feitio === 'imagem') porMedalhao(o, 0, MEDALHAO.y, MEDALHAO.raio, 80, corpo, faixa, feitio, 58, 4)
    if (gasto > 0) {
      porRachadura(o, [[-112, -40], [-94, -34], [-86, -48], [-72, -46]], 80, 62, { camada: 4 })
      porRachadura(o, [[58, 96], [70, 86], [66, 74]], 80, 64, { camada: 4 })
      porMato(o, [[-148, 52], [-128, 96], [142, -66]], 9, 66, 1)
    }
    // A sala da lanterna: o murete, o vidro em volta com os montantes e o claro que cai na galeria.
    porSombraEmCima(o.em(7, 9), elipse(0, 0, VIDRO + 6, VIDRO + 6), 80, 70, 4, 0.3)
    if (ligado) porClarao(o, elipse(0, 0, VIDRO + 34, VIDRO + 34), 80.4, 71, 4, 0.36)
    o.bloco(elipse(0, 0, VIDRO + 5, VIDRO + 5), 80, 86, corpo, 72, { camada: 5, bisel: 2, contorno: 0.52, pincel: comTempo(gasto * 0.5, 15) })
    o.bloco(elipse(0, 0, VIDRO, VIDRO), 86, 100, ligado ? LUZ_DA_LANTERNA : LANTERNA_APAGADA, 74, {
      camada: 5, bisel: 1, contorno: 0.44,
      pincel: (x, y, s, _z, topo) => {
        const d = Math.hypot(x, y)
        s[4] = ligado ? 0.72 : 0
        if (topo) s[3] -= 0.16 * dentro(d - CUPULA - 6, 9)
        const meio = Math.abs(naRepeticao(Math.atan2(y, x), VOLTA / 12) - VOLTA / 24) * d
        puxar(s, rgbDe(LATAO), dentro(meio - 1.7, 1) * 0.94)
      },
    })
    o.bloco(anel(0, 0, VIDRO + 2, VIDRO + 2, VIDRO - 3, VIDRO - 3), 99, 102, LATAO, 78, { camada: 5, bisel: 1.2, contorno: 0.5, metal: 0.36 })
    // A cúpula na cor da faixa.
    porSombraEmCima(o.em(4, 5), elipse(0, 0, CUPULA + 3, CUPULA + 3), 100, 80, 6, 0.26)
    o.bloco(elipse(0, 0, CUPULA, CUPULA), 104, 114, faixa, 82, {
      camada: 7, bisel: 3, contorno: 0.54, pincel: juntos(comTempo(gasto * 0.7, 21), emGomos(0, 0, CUPULA, 12, [0.6], LATAO, 1.2), naCupula(0, 0, CUPULA, CUPULA, undefined, 0.42, 40)),
    })
    o.bloco(anel(0, 0, CUPULA + 3, CUPULA + 3, CUPULA - 3, CUPULA - 3), 112, 116, LATAO, 86, { camada: 7, bisel: 1.6, contorno: 0.52, metal: 0.36 })
    porRebites(o, rebitesEmRoda(0, 0, CUPULA, 20, 1.2), 116, LATAO, 88, 7)
    porPonteira(o, 0, 0, 6.4, 116, LATAO, 90, 8)
  }
}

/** A lente que gira: os dois olhos de vidro grosso, um de cada lado, entre a cúpula e o vidro. */
const lente: Desenho = (o, _a, _b, { apagada }) => {
  const ligado = apagada !== true
  for (const [i, lado] of [1, -1].entries()) {
    const q = o.em(0, lado * 57.5)
    if (ligado) q.chapa(comFolga(elipse(0, lado * 6, 30, 15), 9), 102.4, LUZ_DA_LANTERNA, 1 + i, { camada: 6, alfa: 0.55, contorno: 0, bisel: 0, suave: 5, pincel: (_x, _y, s) => { s[4] = 0.95 } })
    q.bloco(caixa(-20, -9, 20, 9, 5), 102, 104, LATAO, 3 + i, { camada: 6, bisel: 1.4, contorno: 0.5, metal: 0.36 })
    q.chapa(elipse(0, 0, 16.5, 6.6), 104.4, ligado ? [0xff, 0xf6, 0xd8] : [0xb0, 0xbe, 0xc0], 5 + i, {
      camada: 6, contorno: 0.42, bisel: 1,
      pincel: (x, y, s) => { s[4] = ligado ? 1 : 0; s[3] -= 0.14 * dentro(Math.abs(naRepeticao(Math.hypot(x / 2.4, y), 2.4) - 1.2) - 0.3, 0.8) },
    })
  }
}

const doFarol = naMedida(6, 6)
/** A lente anda pela conta do facho; o período daqui só vale para quem não tem luz acesa. */
export const VOLTA_DA_LENTE_S = 12
const farol = (feitio: DoFarol): VersaoDaMaquina => doFarol.versao(paradaDoFarol(feitio), { pecas: [{ desenhar: lente, animacao: doFarol.gira(0, 0, VOLTA_DA_LENTE_S) }] })
export const torreFarol: VersoesDaMaquina = { comEmblema: farol('emblema'), lisa: farol('lisa'), gasta: farol('gasta'), imagemSua: farol('imagem') }

// ---------- o torreão ----------

type DoTorreao = 'ameias' | 'telhado' | 'canhao' | 'gasto'

/** O alçapão de tábuas por onde se sobe. */
function porAlcapao(o: Obra, x: number, y: number, lado: number, z: number, n: number, camada: number): void {
  const q = o.em(x, y, 0.12)
  q.bloco(caixa(-lado, -lado, lado, lado, 1.6), z, z + 2, FERRO, n, { camada, bisel: 1, contorno: 0.5 })
  q.bloco(caixa(-lado + 3, -lado + 3, lado - 3, lado - 3, 1), z + 2, z + 3.4, MADEIRA_DA_PORTA, n + 1, { camada, bisel: 0.8, contorno: 0.44, pincel: (px, _py, s, _z, topo) => { if (topo) s[3] -= 0.22 * dentro(3.4 - Math.abs(naRepeticao(px + 40, 8) - 4), 1) } })
  q.bloco(capsula(-4, lado * 0.4, 4, lado * 0.4, 1.8), z + 3.4, z + 5.4, LATAO, n + 2, { camada, contorno: 0.46, metal: 0.36 })
}

/** O canhão no reparo de madeira, com a boca para a direita. */
function porCanhao(o: Obra, z: number, n: number, camada: number): void {
  const CANO = [0x50, 0x54, 0x5a] as const
  o.bloco(elipse(-2, 0, 25, 25), z, z + 2.4, MADEIRA_DA_PORTA, n, { camada, bisel: 1.6, contorno: 0.5, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(4 - Math.abs(naRepeticao(y + 60, 9) - 4.5), 1) } })
  for (const [i, y] of [-14, 14].entries()) o.bloco(caixa(-26, y - 4, 16, y + 4, 2), z + 2, z + 10, MADEIRA_DA_PORTA, n + 1 + i, { camada, bisel: 1.6, contorno: 0.5 })
  porSombraEmCima(o.em(3, 5), poligono([[-28, -11], [66, -7], [66, 7], [-28, 11]]), z + 2, n + 4, camada, 0.34)
  o.bloco(uniao(poligono([[-26, -11.5], [58, -7.4], [58, 7.4], [-26, 11.5]]), elipse(-27, 0, 8, 11)), z + 10, z + 20, CANO, n + 6, { camada: camada + 1, bisel: 5, contorno: 0.54, metal: 0.24, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] += 0.2 * dentro(Math.abs(y + 3.4) - 1.4, 2.4) } })
  o.bloco(elipse(-37, 0, 4.4, 4.4), z + 12, z + 18, CANO, n + 8, { camada: camada + 1, bisel: 2, contorno: 0.5, metal: 0.3 })
  for (const [i, x] of [-14, 14, 56].entries()) o.bloco(caixa(x - 3, -13 + i * 1.6, x + 3, 13 - i * 1.6, 1.4), z + 19, z + 21.4, LATAO, n + 10 + i, { camada: camada + 1, bisel: 1.1, contorno: 0.5, metal: 0.34 })
  o.chapa(caixa(60, -4.4, 63, 4.4, 1), z + 21.6, FULIGEM, n + 14, { camada: camada + 1, contorno: 0.3 })
}

function torreao(feitio: DoTorreao): VersaoDaMaquina {
  const gasto = feitio === 'gasto' ? 1 : 0
  return naMedida(3, 3).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const R = 80
    o.sombra(elipse(0, 0, R, R), 62)
    o.bloco(elipse(0, 0, R - 2, R - 2), 0, 6, corpo, 1, { camada: 1, bisel: 2, contorno: 0.48, pincel: comTempo(0.5, 2) })
    o.bloco(elipse(0, 0, R - 7, R - 7), 6, 50, corpo, 3, { camada: 1, bisel: 1.4, contorno: 0.46, frente: 0.95, pincel: juntos(faixaNoLado(26, 38, faixa), comTempo(gasto * 0.8, 4)) })
    if (feitio === 'telhado') {
      o.bloco(elipse(0, 0, R, R), 50, 56, corpo, 8, { camada: 2, bisel: 2.4, contorno: 0.54, pincel: juntos(emLajes(R, 12, 24, 8), comTempo(0, 6)) })
      porSombraEmCima(o.em(4, 5), elipse(0, 0, R - 8, R - 8), 56, 9, 3, 0.3)
      o.bloco(elipse(0, 0, R - 7, R - 7), 58, 72, faixa, 10, { camada: 3, bisel: 2, contorno: 0.56, pincel: juntos(emTelhas(0, 0, 12, 14, 41), noCone(0, 0, 0.22), comTempo(0.1, 7)) })
      o.bloco(elipse(0, 0, 22, 22), 72, 78, faixa, 12, { camada: 4, bisel: 2, contorno: 0.52, pincel: noCone(0, 0, 0.26) })
      o.bloco(anel(0, 0, 25, 25, 20, 20), 74, 78, LATAO, 14, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.36 })
      porPonteira(o, 0, 0, 5.4, 80, LATAO, 16, 5)
      return
    }
    // O passadiço de lajes, o parapeito com a faixa pintada e as ameias.
    o.bloco(elipse(0, 0, R, R), 50, 54, corpo, 8, { camada: 2, bisel: 2, contorno: 0.54, pincel: juntos(emLajes(58, 15, 27, 11), (_x, _y, s, _z, topo) => { if (topo) s[3] -= 0.1 }, comTempo(0.3 + gasto * 0.6, 6)) })
    o.chapa(anel(0, 0, 61, 61, 53, 53), 54.3, FULIGEM, 9, { camada: 2, alfa: 0.24, contorno: 0, bisel: 0, suave: 4 })
    o.bloco(anel(0, 0, R, R, 58, 58), 54, 62, corpo, 10, { camada: 3, bisel: 2, contorno: 0.54, pincel: juntos(faixaEmRoda(60, 78, faixa, gasto * 0.9), comTempo(gasto * 0.7, 12)) })
    porAmeias(o, { raio: R, fundo: 15, quantas: 10, z: [62, 74], camada: 4, faltam: gasto > 0 ? [1, 5, 6] : [], gasta: gasto * 0.8 }, corpo, 20)
    if (feitio === 'canhao') {
      porCanhao(o, 54, 60, 4)
      for (const [i, [x, y]] of ([[-34, 30], [-25, 37], [-36, 40]] as const).entries()) o.bloco(elipse(x, y, 5.4, 5.4), 54, 61 + (i === 2 ? 3 : 0), [0x4c, 0x50, 0x56], 80 + i, { camada: 4, bisel: 3, contorno: 0.52, metal: 0.3 })
      return
    }
    porAlcapao(o, -4, 6, 21, 54, 60, 3)
    if (gasto > 0) {
      porRachadura(o, [[-52, -20], [-34, -26], [-28, -14], [-10, -22], [4, -40]], 54, 70, { camada: 3 })
      porEntulho(o, [[30, -28], [42, -14], [22, -40]], corpo, 54, 72, 4)
      porMato(o, [[-38, 34], [34, 32], [-20, -46]], 54, 76, 4)
    }
  })
}
export const torreaoComFaixa: VersoesDaMaquina = { comAmeias: torreao('ameias'), comTelhado: torreao('telhado'), comCanhao: torreao('canhao'), gasto: torreao('gasto') }

// ---------- a guarita ----------

/** As três frestas da guarita, com a luz que sai por elas: a frente e os lados. */
const FRESTAS: readonly number[] = [Math.PI / 2, 0, Math.PI]

function guarita(feitio: 'telhado' | 'ameias' | 'gasta'): VersaoDaMaquina {
  const gasto = feitio === 'gasta' ? 1 : 0
  return naMedida(1.8, 1.8).versao((o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true
    const { corpo, faixa } = m
    const R = 40
    o.sombra(elipse(0, 0, R + 3, R + 3), 44)
    for (const [i, a] of FRESTAS.entries()) if (ligado) porClarao(o.em(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3), a), elipse(4, 0, 9, 13), 0.4, 1 + i, 1, 0.42)
    o.bloco(elipse(0, 0, R + 4, R + 4), 0, 5, corpo, 6, { camada: 1, bisel: 1.8, contorno: 0.5, pincel: comTempo(0.4 + gasto * 0.5, 3) })
    // O corpo, com a faixa e as frestas acesas na parede.
    o.bloco(elipse(0, 0, R, R), 5, 40, corpo, 8, {
      camada: 1, bisel: 1.4, contorno: 0.5, frente: 0.95,
      pincel: juntos(faixaNoLado(8, 14, faixa), comTempo(gasto * 0.7, 5), (x, y, s, z, topo) => {
        if (topo || !entre(z, 20, 34)) return
        const a = Math.atan2(y, x)
        if (FRESTAS.some((f) => Math.abs(naRepeticao(a - f + Math.PI, VOLTA) - Math.PI) * R < 7)) { puxar(s, ligado ? LUZ_DA_LANTERNA : [0x4a, 0x50, 0x56], 0.95); s[4] = ligado ? 0.8 : 0 }
      }),
    })
    if (feitio === 'ameias') {
      o.bloco(elipse(0, 0, R + 5, R + 5), 40, 44, corpo, 12, { camada: 2, bisel: 2, contorno: 0.54, pincel: juntos(faixaEmRoda(R - 13, R - 1, faixa), emLajes(R - 12, 13, 22, 4), comTempo(0.2, 7)) })
      porAmeias(o, { raio: R + 5, fundo: 11, quantas: 8, z: [44, 53], camada: 3 }, corpo, 20)
      porLanterna(o, 0, 0, 12, 44, 60, { camada: 4, ...(ligado ? {} : { vidro: LANTERNA_APAGADA }) })
      return
    }
    o.bloco(elipse(0, 0, R + 6, R + 6), 40, 43, corpo, 12, { camada: 2, bisel: 1.8, contorno: 0.54, pincel: comTempo(gasto * 0.6, 7) })
    porSombraEmCima(o.em(3, 4), elipse(0, 0, R + 1, R + 1), 43, 13, 3, 0.28)
    o.bloco(elipse(0, 0, R + 1, R + 1), 45, 56, faixa, 14, { camada: 3, bisel: 2, contorno: 0.56, pincel: juntos(emTelhas(0, 0, 10.5, 12, 53), noCone(0, 0, 0.22), comTempo(gasto * 0.8, 9)) })
    if (gasto > 0) {
      // As telhas que caíram deixam ver a madeira de baixo.
      o.chapa(uniao(elipse(16, -14, 9, 6), elipse(22, -8, 6, 7)), 56.4, [0x54, 0x44, 0x38], 16, { camada: 3, contorno: 0.54, pincel: (x, _y, s) => { if (naRepeticao(x + 40, 6) < 1.8) s[3] += 0.24 } })
      porEntulho(o, [[-34, 30], [-42, 14]], faixa, 0, 18, 1)
      porMato(o, [[38, 22], [-18, 42]], 5, 20, 1)
    }
    o.bloco(elipse(0, 0, 10, 10), 56, 60, misturar(rgbDe(faixa), [0x20, 0x20, 0x26], 0.16), 22, { camada: 4, bisel: 2, contorno: 0.5, pincel: noCone(0, 0, 0.26) })
    porPonteira(o, 0, 0, 4, 60, LATAO, 24, 5)
  })
}
export const guaritaDePedra: VersoesDaMaquina = { comTelhado: guarita('telhado'), comAmeias: guarita('ameias'), gasta: guarita('gasta') }
