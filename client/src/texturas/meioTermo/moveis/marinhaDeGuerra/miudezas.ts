/**
 * AS PEÇAS QUE FALTAVAM DO PEDIDO (31/12/2026): a mina marítima, a boia de amarrar, o periscópio, o quadro de patentes, a rampa de barcos, a cela do mar e a sirene de
 * alarme. Px de 56 por casa. As patentes são riscos e estrelas de ninguém: nenhuma marinha usa este quadro.
 */
import { naRepeticao, sorteado, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, enferrujado, LATAO, puxar } from '../apoioDaTransmissao'
import { corDoVidro, ESPUMA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comFolga, comTempo, CONCRETO, emBlocos, faixaReta, FERRO, pendente, porClarao, porCorrente, porEntulho, porMato, VERMELHO } from '../basePorFora/apoio'

type Rgb = readonly [number, number, number]
const BRANCO: Rgb = [0xff, 0xff, 0xf6]
const TABUA: Rgb = [0x96, 0x74, 0x50]
const AREIA: Rgb = [0xce, 0xb6, 0x86]
const SISAL: Rgb = [0xc2, 0xa6, 0x74]
const AGUA: Rgb = [0x5c, 0x8c, 0x9e]
const ROCHA: Rgb = [0x86, 0x88, 0x84]
const FELTRO: Rgb = [0x3c, 0x50, 0x6c]
const VOLTA = Math.PI * 2

/** As ondinhas da água presa numa peça. */
const emOndas: Pincel = (x, y, s) => {
  const onda = Math.sin(x / 15 + Math.sin(y / 12) * 1.8) * Math.sin(y / 10 + x / 54)
  s[3] += 0.07 * onda
  puxar(s, ESPUMA, 0.42 * dentro(0.86 - onda, 0.2))
}

// ---------- a mina marítima ----------

/** O chifre de contato, para fora do casco. */
function porChifre(o: Obra, ang: number, r: number, z: number, n: number, torto: boolean): void {
  const q = o.em(Math.cos(ang) * r, Math.sin(ang) * r, ang + (torto ? 0.7 : 0))
  q.bloco(capsula(0, 0, 9, 0, 4.4), z, z + 8, FERRO, n, { camada: 3, bisel: 2.4, contorno: 0.56, metal: 0.24 })
  q.bloco(elipse(12, 0, 4.4, 4.4), z + 1, z + 10, LATAO, n + 1, { camada: 3, bisel: 2.6, contorno: 0.56, metal: 0.36 })
}

function mina(feitio: 'boiando' | 'naAreia' | 'aberta'): VersaoDaMaquina {
  const gasta = feitio === 'naAreia'
  return naMedida(2, 2).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const ferro = mais(FERRO, [0x34, 0x3a, 0x42], 0.3)
    if (feitio === 'boiando') {
      o.chapa(comFolga(elipse(0, 2, 44, 43), 8), 0.3, ESPUMA, 1, { camada: 1, alfa: 0.46, contorno: 0, bisel: 0, suave: 7 })
      o.chapa(comFolga(menos(elipse(0, 2, 40, 39), elipse(0, 0, 33, 32)), 4), 0.5, ESPUMA, 2, { camada: 1, alfa: 0.7, contorno: 0, bisel: 0, suave: 3 })
    } else if (gasta) {
      o.chapa(comFolga(elipse(2, 6, 45, 41), 8), 0.3, AREIA, 1, { camada: 1, alfa: 0.9, contorno: 0.14, bisel: 0, suave: 8 })
    } else {
      // O berço de tábuas em que ela é aberta.
      for (const [i, y] of [-20, 20].entries()) { o.sombra(caixa(-42, y - 7, 42, y + 7, 2), 12); o.bloco(caixa(-42, y - 7, 42, y + 7, 2), 0, 12, TABUA, 3 + i, { camada: 1, bisel: 2.2, contorno: 0.58, pincel: comTempo(0.3, 3 + i) }) }
    }
    if (feitio !== 'boiando') o.sombra(elipse(0, 0, 32, 32), 34)
    for (let i = 0; i < 8; i += 1) porChifre(o, (i / 8) * VOLTA + 0.2, 29, 12, 10 + i * 2, gasta && i % 3 === 0)
    // A bola em quatro cintas: na vista 3/4 ela afina embaixo e em cima, e não vira um tambor.
    const casca = gasta ? enferrujado(0.9, 31) : comTempo(0.1, 30)
    o.bloco(elipse(0, 0, 29, 29), 3, 10, ferro, 29, { camada: 3, bisel: 3, contorno: 0.5, frente: 0.86, pincel: casca })
    o.bloco(elipse(0, 0, 33, 33), 10, 24, ferro, 30, { camada: 3, bisel: 6, contorno: 0.62, metal: 0.18, pincel: juntos(naCupula(0, 0, 33, 33, undefined, 0.5, 24), casca) })
    o.bloco(elipse(0, 0, 28.4, 28.4), 23, 33, ferro, 31, { camada: 3, bisel: 5, contorno: 0.3, metal: 0.18, pincel: casca })
    o.bloco(elipse(0, 0, 22, 22), 32, 40, ferro, 32, { camada: 4, bisel: 5, contorno: 0.3, metal: 0.18, pincel: juntos((x, y, s) => { const d = Math.abs(Math.hypot(x, y) - 15.4); puxar(s, rgbDe(corpo), 0.86 * dentro(d - 4.4, 0.8)); puxar(s, rgbDe(faixa), 0.94 * dentro(d - 2.8, 0.8)) }, casca) })
    porRebites(o, rebitesEmRoda(0, 0, 25.4, 18, 1.1), 33, mais(ferro, BRANCO, 0.35), 34, 4)
    if (feitio === 'aberta') {
      o.bloco(menos(elipse(0, 0, 15, 15), elipse(0, 0, 11, 11)), 38, 43, LATAO, 36, { camada: 5, bisel: 1.6, contorno: 0.56, metal: 0.36 })
      o.chapa(elipse(0, 0, 11, 11), 41, FULIGEM, 37, { camada: 5, contorno: 0.4 })
      for (const [i, [x, y]] of ([[-4, -3], [4, -2], [0, 5]] as const).entries()) o.bloco(elipse(x, y, 3, 3), 41, 44, [VERMELHO, LATAO, faixa][i], 38 + i, { camada: 6, bisel: 1.4, contorno: 0.5 })
      const tampa = o.em(38, 38)
      tampa.sombra(elipse(0, 0, 12, 12), 4)
      tampa.bloco(elipse(0, 0, 13, 13), 0, 5, ferro, 42, { camada: 2, bisel: 2.4, contorno: 0.58, metal: 0.24 })
      porRebites(tampa, rebitesEmRoda(0, 0, 9, 8, 1.1), 5, LATAO, 43, 2)
    } else {
      o.bloco(elipse(0, 0, 8, 8), 38, 45, LATAO, 36, { camada: 5, bisel: 3, contorno: 0.56, metal: 0.36 })
      if (gasta) porMato(o, [[-34, 30], [38, -20]], 0.4, 44, 1)
    }
  })
}
export const minaMaritima: VersoesDaMaquina = { boiando: mina('boiando'), naAreia: mina('naAreia'), aberta: mina('aberta') }

// ---------- a boia de amarrar ----------

function boia(feitio: 'boiando' | 'comCabo' | 'naAreia'): VersaoDaMaquina {
  const gasta = feitio === 'naAreia'
  return naMedida(1.4, 1.4).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    if (gasta) o.chapa(comFolga(elipse(1, 4, 34, 31), 6), 0.3, AREIA, 1, { camada: 1, alfa: 0.9, contorno: 0.14, bisel: 0, suave: 6 })
    else {
      o.chapa(comFolga(elipse(0, 1, 34, 33), 6), 0.3, ESPUMA, 1, { camada: 1, alfa: 0.46, contorno: 0, bisel: 0, suave: 6 })
      o.chapa(comFolga(menos(elipse(0, 1, 31, 30), elipse(0, 0, 25, 24)), 3), 0.5, ESPUMA, 2, { camada: 1, alfa: 0.72, contorno: 0, bisel: 0, suave: 2.6 })
    }
    if (gasta) o.sombra(elipse(0, 0, 25, 25), 18)
    // O casco de tambor: a beira de borracha, a chapa branca e a cinta pintada.
    o.bloco(elipse(0, 0, 26, 26), 2, 12, FERRO, 3, { camada: 2, bisel: 3.4, contorno: 0.6 })
    o.bloco(elipse(0, 0, 23, 23), 10, 22, mais(faixa, BRANCO, 0.5), 5, { camada: 3, bisel: 4, contorno: 0.58, pincel: gasta ? enferrujado(0.5, 5) : comTempo(0.2, 5) })
    o.bloco(menos(elipse(0, 0, 18.4, 18.4), elipse(0, 0, 13, 13)), 21, 23, corpo, 7, { camada: 4, bisel: 1, contorno: 0.44, pincel: gasta ? enferrujado(0.4, 7) : undefined })
    porRebites(o, rebitesEmRoda(0, 0, 20.6, 12, 1), 22, LATAO, 9, 4)
    // O olhal e a argola de amarrar, deitada para um lado.
    o.bloco(caixa(-3, -6, 3, 6, 1.4), 22, 30, FERRO, 11, { camada: 5, bisel: 1.6, contorno: 0.58, metal: 0.26 })
    o.em(gasta ? 8 : 5, 0).bloco(anel(0, 0, 8.6, 8.6, 5.4, 5.4), 24, 28, LATAO, 13, { camada: 5, bisel: 1.6, contorno: 0.58, metal: 0.36 })
    if (feitio === 'comCabo') {
      // O cabo sai da argola, passa a beira do casco e desce até boiar: gomos curtos, cada um na altura dele.
      for (let i = 0; i < 16; i += 1) {
        const [t, u] = [i / 16, (i + 1) / 16]
        const em = (k: number): Ponto => [11 + 27 * k, 1 + 14 * k + Math.sin(k * 7) * 2.6]
        const z = 24 - 21 * Math.min(1, Math.max(0, (t - 0.34) / 0.4))
        o.bloco(capsula(...em(t), ...em(u), 2), z, z + 4, i % 2 === 0 ? SISAL : mais(SISAL, FULIGEM, 0.2), 15 + i, { camada: 6, bisel: 1.6, contorno: 0.4 })
      }
    }
    if (gasta) porMato(o, [[-26, 22]], 0.34, 21, 1)
  })
}
export const boiaDeAmarrar: VersoesDaMaquina = { boiando: boia('boiando'), comCabo: boia('comCabo'), naAreia: boia('naAreia') }

// ---------- o periscópio ----------

function visor(feitio: 'emUso' | 'recolhido' | 'quebrado'): VersaoDaMaquina {
  const quebrado = feitio === 'quebrado'
  return naMedida(1.4, 1.4).versao((o, _a, _b, { m, apagada }) => {
    const { corpo } = m
    // Um nada mais clara: é a cor que mais aparece aqui, e o estilo tem teto de saturação.
    const faixa = mais(m.faixa, BRANCO, 0.03)
    const ligado = apagada !== true && !quebrado
    // O poço no chão, com o aro aparafusado e a grade em volta do tubo.
    o.bloco(elipse(0, 0, 36, 36), 0, 4, FERRO, 1, { camada: 1, bisel: 2.4, contorno: 0.58, metal: 0.24, pincel: juntos((x, y, s) => { s[3] -= 0.2 * dentro(1 - Math.abs(naRepeticao(Math.atan2(y, x), VOLTA / 16) - VOLTA / 32) * Math.hypot(x, y) * 0.5, 1) * dentro(Math.abs(Math.hypot(x, y) - 25) - 7, 1) }, comTempo(quebrado ? 0.6 : 0.1, 1)) })
    porRebites(o, rebitesEmRoda(0, 0, 32.4, 12, 1.5), 4, LATAO, 3, 1)
    const q = o.em(0, 0, quebrado ? 0.5 : -0.3)
    const z = feitio === 'recolhido' ? 14 : 46
    q.sombra(elipse(0, 0, 14, 14), z)
    q.bloco(elipse(0, 0, 14, 14), 4, z + 22, mais(corpo, FERRO, 0.35), 5, { camada: 3, bisel: 4, contorno: 0.6, metal: 0.24, pincel: quebrado ? enferrujado(0.6, 5) : undefined })
    q.bloco(anel(0, 0, 16.4, 16.4, 12, 12), z + 8, z + 14, LATAO, 7, { camada: 4, bisel: 1.8, contorno: 0.56, metal: 0.36 })
    // Os dois punhos: abertos para girar, dobrados quando ele desce.
    for (const [i, lado] of [-1, 1].entries()) {
      if (quebrado && lado > 0) continue
      if (feitio === 'recolhido') q.bloco(capsula(lado * 17, -8, lado * 17, 10, 3.4), z + 6, z + 13, faixa, 9 + i, { camada: 4, bisel: 2, contorno: 0.56 })
      else {
        q.bloco(barra(lado * 13, 0, lado * 22, 0, 5), z + 6, z + 11, FERRO, 9 + i, { camada: 4, bisel: 1.6, contorno: 0.56, metal: 0.26 })
        q.bloco(capsula(lado * 22, 0, lado * 33, 3, 4), z + 5, z + 13, faixa, 11 + i, { camada: 4, bisel: 2.4, contorno: 0.58 })
      }
    }
    // A caixa da ocular, com as duas lentes viradas para quem olha.
    porSombraEmCima(q.em(3, 5), caixa(-11, 6, 11, 24, 3), 5, 13, 2, 0.3)
    q.bloco(caixa(-11, 6, 11, 24, 3), z, z + 16, corpo, 14, { camada: 4, bisel: 2.6, contorno: 0.6 })
    for (const [i, x] of [-5, 5].entries()) {
      q.bloco(elipse(x, 25, 4.6, 4.6), z + 3, z + 13, LATAO, 16 + i, { camada: 5, bisel: 1.6, contorno: 0.56, metal: 0.36 })
      q.chapa(elipse(x, 26, 2.8, 2.8), z + 13.4, quebrado ? FULIGEM : corDoVidro(ligado), 18 + i, { camada: 5, contorno: 0.4, pincel: (_x, _y, s) => { s[4] = ligado ? 0.6 : 0 } })
    }
    q.bloco(elipse(0, 0, 7, 7), z + 22, z + 25, faixa, 20, { camada: 5, bisel: 2, contorno: 0.54 })
    if (quebrado) { porRachadura(q, [[-10, -6], [-3, -2], [2, -8], [10, -4]], z + 23, 22, { camada: 5 }); o.em(24, 26, 0.9).bloco(capsula(-8, 0, 8, 2, 4), 4, 11, faixa, 24, { camada: 2, bisel: 2.2, contorno: 0.56 }) }
  })
}
export const periscopio: VersoesDaMaquina = { emUso: visor('emUso'), recolhido: visor('recolhido'), quebrado: visor('quebrado') }

// ---------- o quadro de patentes ----------

const estrela = (cx: number, cy: number, r: number): readonly Ponto[] => Array.from({ length: 10 }, (_, i): Ponto => {
  const [a, q] = [(i / 10) * VOLTA - Math.PI / 2, i % 2 === 0 ? r : r * 0.46]
  return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]
})

function patentes(feitio: 'completo' | 'umaSo' | 'gasto'): VersaoDaMaquina {
  const gasto = feitio === 'gasto'
  return naMedida(2.4, 1).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    const moldura = caixa(-a + 3, -b + 5, a - 3, b - 4, 3)
    o.sombra(moldura, 12)
    o.bloco(moldura, 0, 10, corpo, 1, { camada: 1, bisel: 2.8, contorno: 0.6, frente: 0.94, pincel: comTempo(gasto ? 0.7 : 0, 1) })
    o.chapa(caixa(-a + 9, -b + 11, a - 9, b - 10, 2), 10.4, mais(faixa, FELTRO, 0.5), 3, { camada: 1, contorno: 0.48, bisel: 0.6, pincel: gasto ? comTempo(0.7, 3) : undefined })
    const ouro = gasto ? mais(LATAO, FULIGEM, 0.24) : LATAO
    if (feitio === 'umaSo') {
      // Uma patente só, grande: três galões e a estrela.
      for (let i = 0; i < 3; i += 1) o.bloco(caixa(-44, -11 + i * 9, 14, -6 + i * 9, 1), 10, 12.4, ouro, 6 + i, { camada: 2, bisel: 1.2, contorno: 0.52, metal: 0.34 })
      o.bloco(poligono(estrela(36, 0, 12)), 10, 13, ouro, 12, { camada: 2, bisel: 1.6, contorno: 0.54, metal: 0.36 })
      return
    }
    // Seis, da mais baixa à mais alta: um galão a mais em cada, e estrela nas três de cima.
    const passo = (a * 2 - 26) / 6
    for (let i = 0; i < 6; i += 1) {
      if (gasto && (i === 1 || i === 4)) continue
      const q = o.em(-a + 13 + passo * (i + 0.5), gasto && i === 2 ? 2 : 0, gasto && i === 2 ? 0.3 : 0)
      q.bloco(caixa(-passo * 0.38, -b + 14, passo * 0.38, b - 13, 2), 10, 11.6, mais(faixa, FULIGEM, 0.36), 10 + i * 8, { camada: 2, bisel: 1, contorno: 0.5 })
      const riscos = Math.min(3, (i % 3) + 1)
      for (let j = 0; j < riscos; j += 1) q.bloco(caixa(-passo * 0.28, 7 - j * 4.6, passo * 0.28, 9.4 - j * 4.6, 0.6), 11.6, 12.8, ouro, 12 + i * 8 + j, { camada: 3, bisel: 0.7, contorno: 0.44, metal: 0.32 })
      if (i > 2) q.bloco(poligono(estrela(0, -9, 4.6)), 11.6, 13, ouro, 16 + i * 8, { camada: 3, bisel: 0.8, contorno: 0.46, metal: 0.34 })
    }
  })
}
export const quadroDePatentes: VersoesDaMaquina = { completo: patentes('completo'), umaSo: patentes('umaSo'), gasto: patentes('gasto') }

// ---------- a rampa de barcos ----------

function rampa(feitio: 'comBote' | 'vazia' | 'gasta'): VersaoDaMaquina {
  const gasta = feitio === 'gasta' ? 1 : 0
  return naMedida(6, 4).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    // A rampa desce para a direita: o concreto escurece onde a maré molha e some na espuma.
    const agua = a - 96
    o.chapa(comFolga(caixa(agua, -b + 12, a - 6, b - 12, 16), 8), 0.2, AGUA, 1, { camada: 1, alfa: 0.86, contorno: 0, bisel: 0, suave: 9, pincel: emOndas })
    o.sombra(caixa(-a + 2, -b + 6, agua, b - 6, 3), 7)
    o.bloco(caixa(-a + 2, -b + 6, a - 40, b - 6, 3), 0, 4, mais(corpo, CONCRETO, 0.8), 2, {
      camada: 1, bisel: 2, contorno: 0.5,
      pincel: juntos(comTempo(0.3 + gasta * 0.5, 2), (x, y, s, _z, topo) => {
        if (!topo) return
        s[3] -= 0.14 * dentro(1.2 - (11 - Math.abs(naRepeticao(x, 22) - 11)), 1) * dentro(Math.abs(y) - (b - 22), 1)
        const molhado = Math.min(1, Math.max(0, (x - agua + 46 + 7 * Math.sin(y / 13)) / 60))
        s[3] -= 0.2 * molhado
        puxar(s, AGUA, 0.72 * dentro(agua + 26 + 6 * Math.sin(y / 11) - x, 9))
      }),
    })
    o.chapa(comFolga(caixa(agua + 20, -b + 14, agua + 26, b - 14, 3), 5), 4.6, ESPUMA, 4, { camada: 1, alfa: 0.6, contorno: 0, bisel: 0, suave: 4 })
    for (const [i, y] of [-b + 11, b - 11].entries()) o.bloco(caixa(-a + 2, y - 6, agua + 8, y + 6, 2), 0, 12, corpo, 6 + i, { camada: 2, bisel: 2.6, contorno: 0.58, pincel: juntos(emBlocos(38, 6 + i), faixaReta(2.4, faixa, gasta), comTempo(0.3 + gasta * 0.5, 6 + i)) })
    // Os dois trilhos e os rolos de madeira.
    for (const [i, y] of [-24, 24].entries()) o.bloco(caixa(-a + 34, y - 2.6, agua + 30, y + 2.6, 1), 3, 7, FERRO, 10 + i, { camada: 2, bisel: 1.2, contorno: 0.56, metal: 0.28, pincel: enferrujado(0.3 + gasta * 0.6, 10 + i) })
    for (let i = 0, x = -a + 62; x < agua + 10; i += 1, x += 34) if (!(gasta > 0 && i % 3 === 1)) o.bloco(capsula(x, -30, x, 30, 4), 3, 9, TABUA, 14 + i, { camada: 2, bisel: 2.6, contorno: 0.56, pincel: comTempo(0.3 + gasta * 0.4, 14 + i) })
    // O sarilho que puxa o barco, no alto da rampa.
    const s = o.em(-a + 26, 0)
    s.sombra(caixa(-14, -32, 14, 32, 3), 20)
    for (const [i, y] of [-29, 29].entries()) s.bloco(caixa(-13, y - 5, 13, y + 5, 2), 4, 26, FERRO, 30 + i, { camada: 3, bisel: 2.2, contorno: 0.58, metal: 0.24 })
    s.bloco(capsula(0, -24, 0, 24, 9), 10, 26, TABUA, 32, { camada: 3, bisel: 5, contorno: 0.58, pincel: (_x, y, t) => { t[3] -= 0.2 * dentro(1.2 - (2.6 - Math.abs(naRepeticao(y, 5.2) - 2.6)), 0.8) * dentro(Math.abs(y) - 16, 1) } })
    s.bloco(anel(0, 38, 9, 4, 6, 2), 16, 22, LATAO, 34, { camada: 4, bisel: 1.2, contorno: 0.54, metal: 0.36 })
    if (feitio === 'comBote') {
      o.bloco(cadeia([[-a + 34, 0], [-44, 0]], 1.8), 14, 17, [0xbc, 0xa4, 0x78], 40, { camada: 3, bisel: 1, contorno: 0.52 })
      const casco = (k: number): readonly Ponto[] => [[92 - k * 2, 0], [64 - k, -26 + k], [14, -35 + k], [-36 + k, -30 + k], [-44 + k, 0], [-36 + k, 30 - k], [14, 35 - k], [64 - k, 26 - k]]
      o.sombra(poligono(casco(0)), 22)
      o.bloco(poligono(casco(0)), 9, 30, mais(corpo, BRANCO, 0.2), 42, { camada: 4, bisel: 3, contorno: 0.62, frente: 0.94, pincel: comTempo(0.1, 42) })
      o.chapa(menos(poligono(casco(1.5)), poligono(casco(5))), 30.3, faixa, 43, { camada: 4, contorno: 0.4 })
      o.chapa(poligono(casco(6)), 22, TABUA, 44, { camada: 4, contorno: 0.5, pincel: (_x, y, t) => { t[3] -= 0.24 * dentro(1.3 - (4 - Math.abs(naRepeticao(y, 8) - 4)), 1) + 0.12 } })
      for (const [i, x] of [-14, 22, 54].entries()) o.bloco(caixa(x - 5, -26 + i * 3, x + 5, 26 - i * 3, 1.4), 24, 29, mais(TABUA, BRANCO, 0.16), 46 + i, { camada: 4, bisel: 1.6, contorno: 0.56 })
      for (const [i, y] of [-9, 9].entries()) o.em(8, y, i === 0 ? 0.06 : -0.05).bloco(uniao(capsula(-44, 0, 40, 0, 1.7), caixa(36, -4, 56, 4, 2)), 30, 33, mais(TABUA, BRANCO, 0.3), 50 + i, { camada: 5, bisel: 1.2, contorno: 0.54 })
    } else if (gasta > 0) {
      porRachadura(o, [[-60, -40], [-34, -20], [-30, 6], [-6, 22], [2, 46]], 4.4, 54, { camada: 1 })
      porMato(o, [[-a + 20, b - 24], [-10, -b + 24], [-90, 38], [agua - 20, b - 26]], 4, 60, 2)
      porEntulho(o, [[-20, 44], [30, -44]], CONCRETO, 4, 80, 2)
    }
  })
}
export const rampaDeBarcos: VersoesDaMaquina = { comBote: rampa('comBote'), vazia: rampa('vazia'), gasta: rampa('gasta') }

// ---------- a cela do mar ----------

function celaDeMare(feitio: 'seca' | 'alagada' | 'arrombada'): VersaoDaMaquina {
  const rompida = feitio === 'arrombada'
  return naMedida(4, 3.4).versao((o, a, b, { m }) => {
    // A pedra puxa para a tinta do mestre; a faixa dele fica no friso do alto e na placa da porta.
    const pedra = mais(m.corpo, ROCHA, 0.74)
    // Três paredes de rocha molhada e a grade na frente: a maré entra por baixo dela.
    const dentroDela = caixa(-a + 26, -b + 26, a - 26, b - 4, 5)
    const alagada = feitio === 'alagada'
    o.chapa(caixa(-a + 20, -b + 20, a - 20, b - 6, 4), 0.4, mais(pedra, FULIGEM, 0.24), 1, { camada: 1, contorno: 0.4, bisel: 0, pincel: juntos(comTempo(0.7, 1), (x, y, s) => { s[3] -= 0.16 * dentro(1.4 - Math.min(20 - Math.abs(naRepeticao(x + (Math.floor((y + 200) / 34) % 2) * 20, 40) - 20), 17 - Math.abs(naRepeticao(y + 200, 34) - 17)), 1) }) })
    if (alagada) o.chapa(caixa(-a + 24, -b + 24, a - 24, b - 6, 6), 5, AGUA, 2, { camada: 1, alfa: 0.86, contorno: 0.3, bisel: 0, pincel: emOndas })
    else o.chapa(comFolga(elipse(18, b - 34, 40, 18), 4), 0.7, AGUA, 2, { camada: 1, alfa: 0.62, contorno: 0, bisel: 0, suave: 6, pincel: emOndas })
    o.chapa(uniao(caixa(-a + 22, -b + 22, -a + 42, b - 8), caixa(-a + 22, -b + 22, a - 22, -b + 44)), alagada ? 5.4 : 1, FULIGEM, 3, { camada: 1, alfa: 0.3, contorno: 0, bisel: 0, suave: 8 })
    // O banco de pedra e as argolas da corrente, na parede do fundo.
    o.bloco(caixa(-a + 26, -b + 28, a - 70, -b + 52, 3), 0, 16, pedra, 5, { camada: 2, bisel: 3, contorno: 0.6, frente: 0.94, pincel: comTempo(0.6, 5) })
    for (const [i, x] of [a - 56, a - 38].entries()) {
      porCorrente(o, pendente([x, -b + 28], [x - 8 + i * 12, -b + 62 + i * 8], 6), () => 7, 9, FERRO, 60 + i * 20, 2)
      o.bloco(anel(x - 8 + i * 12, -b + 68 + i * 8, 7, 6, 4, 3), 6, 10, FERRO, 100 + i, { camada: 2, bisel: 1.2, contorno: 0.56, metal: 0.26 })
    }
    const parede = menos(caixa(-a + 2, -b + 2, a - 2, b - 8, 8), uniao(dentroDela, caixa(-a + 26, 0, a - 26, b, 2)))
    const rombo = rompida ? menos(parede, uniao(elipse(a - 8, 6, 26, 24), elipse(a - 16, 22, 16, 14))) : parede
    o.sombra(rombo, 40)
    o.bloco(rombo, 0, 44, pedra, 8, {
      camada: 3, bisel: 4.4, contorno: 0.64, frente: 0.95,
      pincel: juntos(comTempo(0.6, 8), (x, y, s, z, topo) => {
        const [u, v] = topo ? [x, y] : [x, z * 1.6]
        const fiada = Math.floor((v + 400) / 22)
        s[3] -= 0.18 * dentro(1.3 - Math.min(16 - Math.abs(naRepeticao(u + (fiada % 2) * 16, 32) - 16), 11 - Math.abs(naRepeticao(v + 400, 22) - 11)), 1)
        s[3] += (sorteado(fiada * 31 + Math.floor((u + (fiada % 2) * 16 + 400) / 32) * 7) - 0.5) * 0.12
        if (topo) puxar(s, rgbDe(m.faixa), 0.72 * dentro(Math.abs(Math.max(Math.abs(x) - (a - 14), -(y + b - 14))) - 1.8, 1))
      }),
    })
    // A grade da frente, com a porta no meio.
    const y = b - 14
    const [g0, g1] = [-a + 26, a - 26]
    const grade = (q: Obra, x0: number, x1: number, n: number, z: number): void => {
      q.sombra(caixa(x0, -3, x1, 3, 1), 30)
      for (let i = 0, x = x0 + 5; x < x1; i += 1, x += 11) q.bloco(elipse(x, 0, 3, 3), 0, z, FERRO, n + i, { camada: 3, bisel: 1.6, contorno: 0.56, metal: 0.26, pincel: enferrujado(0.5, n + i) })
      q.bloco(caixa(x0, -4, x1, 4, 1.4), z - 6, z, FERRO, n + 30, { camada: 4, bisel: 1.8, contorno: 0.6, metal: 0.24, pincel: enferrujado(0.5, n) })
    }
    grade(o.em(0, y), g0, -20, 120, 40)
    grade(o.em(0, y), 20, g1, 160, 40)
    grade(rompida ? o.em(-20, y, 0.9) : o.em(-20, y), 0, 40, 200, 38)
    if (!rompida) o.bloco(caixa(10, y - 6, 20, y + 6, 1.6), 34, 42, m.faixa, 240, { camada: 5, bisel: 1.6, contorno: 0.56, metal: 0.36 })
    else porEntulho(o, [[a - 30, 30], [a - 44, 10], [a - 10, 40], [a - 50, 34]], pedra, 0, 250, 2)
  })
}
export const celaDoMar: VersoesDaMaquina = { seca: celaDeMare('seca'), alagada: celaDeMare('alagada'), arrombada: celaDeMare('arrombada') }

// ---------- a sirene de alarme ----------

function alarme(feitio: 'parada' | 'tocando' | 'quebrada'): VersaoDaMaquina {
  const quebrada = feitio === 'quebrada'
  return naMedida(1.6, 1.6).versao((o, _a, _b, { m, apagada }) => {
    const { corpo } = m
    // Um nada mais clara: é a cor que mais aparece aqui, e o estilo tem teto de saturação.
    const faixa = mais(m.faixa, BRANCO, 0.03)
    const acesa = feitio === 'tocando' && apagada !== true
    const uso = quebrada ? 0.7 : 0.15
    if (acesa) o.chapa(comFolga(elipse(0, 0, 40, 40), 4), 0.4, [0xf2, 0x7a, 0x5e], 1, { camada: 1, alfa: 0.26, contorno: 0, bisel: 0, suave: 10, pincel: (_x, _y, s) => { s[4] = 0.6 } })
    o.sombra(caixa(-19, -19, 19, 19, 3), 8)
    o.bloco(caixa(-19, -19, 19, 19, 3), 0, 8, mais(corpo, CONCRETO, 0.6), 2, { camada: 1, bisel: 2.6, contorno: 0.58, pincel: comTempo(uso, 2) })
    porRebites(o, uniao(rebitesNaReta([-14, -14], [14, -14], 2, 2), rebitesNaReta([-14, 14], [14, 14], 2, 2)), 8, FERRO, 3, 1)
    o.bloco(elipse(0, 0, 7, 7), 8, 46, FERRO, 4, { camada: 2, bisel: 2.4, contorno: 0.58, metal: 0.24 })
    // As duas cornetas, uma para cada lado, e a luz no alto.
    const q = o.em(0, 0, quebrada ? 0.5 : -0.35)
    const corneta = (lado: number, cor: Cor, n: number): void => {
      const c = quebrada && lado > 0 ? o.em(26, 22, 1.1) : q
      const [z, x0] = quebrada && lado > 0 ? [4, -24] : [46, 0]
      const s = quebrada && lado > 0 ? 1 : lado
      c.sombra(poligono([[x0 + s * 6, -6], [x0 + s * 36, -16], [x0 + s * 36, 16], [x0 + s * 6, 6]]), z, 0.24, true)
      c.bloco(poligono([[x0 + s * 4, -6], [x0 + s * 20, -8], [x0 + s * 36, -16], [x0 + s * 36, 16], [x0 + s * 20, 8], [x0 + s * 4, 6]]), z, z + 14, cor, n, { camada: 3, bisel: 5, contorno: 0.6, pincel: comTempo(uso * 0.6, n) })
      c.bloco(caixa(x0 + s * 35 - 2.4, -17.4, x0 + s * 35 + 2.4, 17.4, 2), z - 1, z + 16, faixa, n + 1, { camada: 3, bisel: 1.8, contorno: 0.58 })
    }
    corneta(-1, corpo, 6)
    corneta(1, corpo, 10)
    q.bloco(caixa(-9, -10, 9, 10, 3), 44, 62, FERRO, 14, { camada: 4, bisel: 2.6, contorno: 0.58, metal: 0.24 })
    q.bloco(elipse(0, 0, 7.4, 7.4), 62, 72, acesa ? [0xff, 0x7c, 0x5c] : mais(VERMELHO, FULIGEM, quebrada ? 0.4 : 0.12), 16, { camada: 5, bisel: 4, contorno: 0.56, pincel: (_x, _y, s) => { s[4] = acesa ? 0.95 : 0 } })
    if (acesa) porClarao(o, elipse(0, 0, 14, 14), 62.4, 18, 4, 0.34)
    if (quebrada) porEntulho(o, [[-26, 24], [20, -26]], FERRO, 0, 20, 1)
  })
}
export const sireneDeAlarme: VersoesDaMaquina = { parada: alarme('parada'), tocando: alarme('tocando'), quebrada: alarme('quebrada') }
