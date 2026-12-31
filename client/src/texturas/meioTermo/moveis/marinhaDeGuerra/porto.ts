/**
 * O PORTO DA BASE (31/12/2026): a doca seca, com o navio dentro, vazia ou alagada, o guindaste que corre no cais, o portão do mar e a corrente do
 * porto. Px de 56 por casa. A PROA fica à direita, como em todo barco do programa; o navio é nosso, sem bandeira nem nome de lugar nenhum.
 */
import { ACO, naRepeticao, sorteado, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, LATAO, puxar } from '../apoioDaTransmissao'
import { corDoVidro, ESPUMA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, cadeia, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comFolga, comTempo, CONCRETO, emBlocos, faixaNoLado, faixaReta, FERRO, pendente, porClarao, porCorrente, porEntulho, porMato, VERMELHO } from '../basePorFora/apoio'

const BRANCO: readonly [number, number, number] = [0xff, 0xff, 0xf6]
const AGUA_DO_PORTO: readonly [number, number, number] = [0x5c, 0x8c, 0x9e]
const CONVES: readonly [number, number, number] = [0xb8, 0x96, 0x6a]
const TABUA: readonly [number, number, number] = [0x96, 0x74, 0x50]
const CANO: readonly [number, number, number] = [0x5a, 0x60, 0x68]

const emTabuas = (largura: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const f = Math.floor(y / largura)
  s[3] -= 0.2 * dentro(largura / 2 - Math.abs(naRepeticao(y, largura) - largura / 2) - 0.5, 1)
  s[3] += (sorteado(f * 17 + Math.floor((x + f * 37) / 90) * 5 + n) - 0.5) * 0.1
}

// ---------- o navio ----------

/** O contorno do casco: a popa redonda, o corpo reto e a proa em bico. `k` encolhe para dentro. */
const doCasco = (k: number): Forma => poligono([
  [292 - k * 1.8, 0], [246 - k, -34 + k * 0.7], [180, -58 + k], [60, -72 + k], [-150, -72 + k], [-230 + k * 0.5, -62 + k], [-262 + k, -38 + k * 0.6],
  [-272 + k, 0], [-262 + k, 38 - k * 0.6], [-230 + k * 0.5, 62 - k], [-150, 72 - k], [60, 72 - k], [180, 58 - k], [246 - k, 34 - k * 0.7],
])

/** A torreta do convés, com os dois canos para a proa. */
function porTorreta(o: Obra, x: number, z: number, corpo: Cor, faixa: Cor, n: number, vira = 1): void {
  const q = o.em(x, 0, vira > 0 ? 0 : Math.PI)
  porSombraEmCima(q.em(3, 4), elipse(0, 0, 27, 27), z, n, 5, 0.3)
  q.bloco(elipse(0, 0, 26, 26), z, z + 4, FERRO, n + 1, { camada: 5, bisel: 1.8, contorno: 0.54, metal: 0.24 })
  for (const [i, y] of [-8, 8].entries()) q.bloco(poligono([[14, y - 4.6], [62, y - 3], [62, y + 3], [14, y + 4.6]]), z + 6, z + 13, CANO, n + 2 + i, { camada: 5, bisel: 3, contorno: 0.56, metal: 0.3 })
  q.bloco(poligono([[22, -18], [26, -9], [26, 9], [22, 18], [-10, 21], [-22, 12], [-22, -12], [-10, -21]]), z + 4, z + 17, corpo, n + 5, { camada: 6, bisel: 3.6, contorno: 0.58 })
  q.bloco(caixa(-13, -7, 1, 7, 2), z + 17, z + 20, faixa, n + 6, { camada: 6, bisel: 1.8, contorno: 0.52 })
}

function porNavio(o: Obra, corpo: Cor, faixa: Cor, ligado: boolean, z: number): void {
  const casco = doCasco(0)
  o.chapa(comFolga(doCasco(-6), 8), z + 0.3, FULIGEM, 1, { camada: 2, alfa: 0.36, contorno: 0, bisel: 0, suave: 9 })
  o.bloco(casco, z, z + 30, corpo, 2, { camada: 3, bisel: 3, contorno: 0.6, frente: 0.94, pincel: juntos(faixaNoLado(z + 14, z + 22, faixa), comTempo(0.12, 2)) })
  o.bloco(doCasco(8), z + 26, z + 31, CONVES, 4, { camada: 3, bisel: 1.6, contorno: 0.52, pincel: emTabuas(8, 5) })
  // O círculo de carga pintado no convés da proa, sem emblema, e a âncora com o cabrestante.
  o.chapa(elipse(170, 0, 27, 27), z + 31.4, faixa, 6, { camada: 4, contorno: 0.4, pincel: (x, y, s) => puxar(s, rgbDe(corpo), dentro(2.4 - Math.abs(Math.hypot(x - 170, y) - 18), 1) * 0.94) })
  o.bloco(elipse(226, 0, 9, 9), z + 31, z + 40, LATAO, 8, { camada: 5, bisel: 2.6, contorno: 0.54, metal: 0.36 })
  for (const [i, y] of [-11, 11].entries()) o.bloco(capsula(232, y * 0.6, 256, y, 2.2), z + 31, z + 34, FERRO, 9 + i, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.3 })
  porTorreta(o, 96, z + 31, corpo, faixa, 12)
  porTorreta(o, -186, z + 31, corpo, faixa, 22, -1)
  // A casa do meio: dois andares, a ponte com vidro e a chaminé com a faixa.
  const casa = caixa(-132, -44, 48, 44, 12)
  porSombraEmCima(o.em(6, 8), casa, z + 31, 30, 5, 0.34)
  o.bloco(casa, z + 31, z + 46, corpo, 32, { camada: 5, bisel: 2.6, contorno: 0.58, frente: 0.95, pincel: juntos(comTempo(0.1, 32), (x, _y, s, zz, topo) => { if (!topo && Math.abs(zz - z - 38) < 4 && Math.abs(naRepeticao(x + 300, 24) - 12) < 5) { puxar(s, corDoVidro(ligado), 0.94); s[4] = ligado ? 0.7 : 0 } }) })
  porSombraEmCima(o.em(5, 7), caixa(-8, -34, 40, 34, 8), z + 46, 34, 6, 0.3)
  o.bloco(caixa(-10, -34, 38, 34, 8), z + 46, z + 58, corpo, 36, { camada: 6, bisel: 2.4, contorno: 0.58 })
  o.chapa(menos(caixa(26, -30, 36.4, 30, 5), caixa(20, -26, 30, 26, 4)), z + 58.4, corDoVidro(ligado), 38, { camada: 6, contorno: 0.46, pincel: (_x, y, s) => { s[4] = ligado ? 0.8 : 0; puxar(s, rgbDe(corpo), dentro(1.6 - (5 - Math.abs(naRepeticao(y + 100, 10) - 5)), 1) * 0.9) } })
  o.bloco(caixa(-4, -10, 16, 10, 3), z + 58, z + 64, faixa, 40, { camada: 7, bisel: 2, contorno: 0.54 })
  for (const [i, x] of [-44, -88].entries()) {
    porSombraEmCima(o.em(5, 7), elipse(x, 0, 19, 16), z + 46, 44 + i, 6, 0.32)
    o.bloco(elipse(x, 0, 18, 15), z + 46, z + 66, faixa, 46 + i * 4, { camada: 6, bisel: 2, contorno: 0.58, frente: 0.94 })
    o.bloco(menos(elipse(x, 0, 19.4, 16.4), elipse(x, 0, 13, 10)), z + 64, z + 68, LATAO, 47 + i * 4, { camada: 6, bisel: 1.6, contorno: 0.54, metal: 0.36 })
    o.chapa(elipse(x, 0, 13, 10), z + 66.4, FULIGEM, 48 + i * 4, { camada: 6, contorno: 0.36 })
  }
  // Os botes nos turcos e a amurada.
  for (const [i, [x, y]] of ([[-104, -56], [-50, -56], [-104, 56], [-50, 56]] as const).entries()) {
    const bote = poligono([[x + 24, y], [x + 12, y - 8], [x - 18, y - 8], [x - 22, y], [x - 18, y + 8], [x + 12, y + 8]])
    o.bloco(bote, z + 33, z + 41, mais(corpo, BRANCO, 0.3), 60 + i * 2, { camada: 5, bisel: 2.2, contorno: 0.56 })
    o.chapa(poligono([[x + 17, y], [x + 9, y - 5], [x - 15, y - 5], [x - 18, y], [x - 15, y + 5], [x + 9, y + 5]]), z + 41.3, TABUA, 61 + i * 2, { camada: 5, contorno: 0.44, pincel: (px, _py, s) => { s[3] -= 0.26 * dentro(1.4 - Math.abs(naRepeticao(px, 12) - 6), 1) } })
  }
}

// ---------- a doca seca ----------

function doca(feitio: 'navio' | 'vazia' | 'alagada'): VersaoDaMaquina {
  return naMedida(13, 5.4).versao((o, a, b, { m, apagada }) => {
    const { corpo, faixa } = m
    const [fx0, fx1] = [-a + 34, a - 36]
    const FUNDO = b - 36
    const cova = caixa(fx0, -FUNDO, a + 4, FUNDO, 4)
    // O cais em volta, no nível do chão, com a beira amarela gasta; no meio, a cova em degraus.
    o.sombra(menos(caixa(-a, -b, a, b, 4), cova), 5)
    const DEGRAUS = 4
    for (let i = DEGRAUS - 1; i >= 0; i -= 1) {
      const d = i * 7
      o.chapa(caixa(fx0 + d, -FUNDO + d, a - 2, FUNDO - d, 3), 0.2 + (DEGRAUS - i) * 0.02, mais(CONCRETO, [0x3c, 0x44, 0x4c], 0.16 + i * 0.13), 1 + i, { camada: 1, contorno: 0.6, bisel: 1.2, pincel: comTempo(0.5, 1 + i) })
    }
    const chao = caixa(fx0 + 28, -FUNDO + 28, a - 2, FUNDO - 28, 2)
    if (feitio === 'alagada') {
      o.chapa(caixa(fx0 + 6, -FUNDO + 6, a - 2, FUNDO - 6, 3), 0.6, AGUA_DO_PORTO, 8, { camada: 1, contorno: 0.5, bisel: 0, pincel: (x, y, s) => { const onda = Math.sin(x / 17 + Math.sin(y / 13) * 1.8) * Math.sin(y / 11 + x / 60); s[3] += 0.07 * onda; puxar(s, ESPUMA, 0.4 * dentro(0.88 - onda, 0.2)) } })
    } else {
      o.chapa(chao, 0.5, mais(CONCRETO, [0x3c, 0x44, 0x4c], 0.5), 8, { camada: 1, contorno: 0.5, bisel: 0, pincel: juntos(comTempo(0.8, 9), (x, y, s) => { s[3] -= 0.18 * dentro(1.2 - (30 - Math.abs(naRepeticao(x, 60) - 30)), 1) + 0.1 * dentro(Math.abs(y) - 3, 3) }) })
      // Os picadeiros: os tocos de madeira em que a quilha descansa.
      for (let i = 0, x = fx0 + 58; x < a - 70; i += 1, x += 44) o.bloco(caixa(x - 9, -15, x + 9, 15, 2), 0, 6, TABUA, 14 + i, { camada: 1, bisel: 2, contorno: 0.56, pincel: comTempo(0.4, 14 + i) })
    }
    // A sombra que a parede da cova joga no fundo: a luz vem de cima à esquerda.
    o.chapa(uniao(caixa(fx0, -FUNDO, fx0 + 24, FUNDO), caixa(fx0, -FUNDO, a - 2, -FUNDO + 26)), 0.8, FULIGEM, 40, { camada: 1, alfa: 0.3, contorno: 0, bisel: 0, suave: 10 })
    const cais = menos(caixa(-a, -b, a - 6, b, 4), cova)
    o.bloco(cais, 0, 5, mais(corpo, CONCRETO, 0.72), 42, { camada: 1, bisel: 2.6, contorno: 0.56, pincel: juntos(emBlocos(70, 7), comTempo(0.45, 42)) })
    o.chapa(menos(caixa(fx0 - 9, -FUNDO - 9, a - 8, FUNDO + 9, 5), caixa(fx0 - 3, -FUNDO - 3, a + 4, FUNDO + 3, 4)), 5.3, faixa, 44, { camada: 1, contorno: 0.36, pincel: comTempo(0.4, 44) })
    // A comporta que segura o mar, na ponta da proa.
    o.bloco(caixa(fx1 + 8, -FUNDO - 6, fx1 + 30, FUNDO + 6, 3), 0, 16, FERRO, 46, { camada: 2, bisel: 3, contorno: 0.58, metal: 0.22, pincel: comTempo(0.4, 46) })
    for (let y = -FUNDO + 14, i = 0; y < FUNDO; y += 34, i += 1) o.bloco(caixa(fx1 + 5, y - 3.4, fx1 + 33, y + 3.4, 1.4), 14, 19, VERMELHO, 48 + i, { camada: 2, bisel: 1.4, contorno: 0.54 })
    for (const [i, y] of [-b + 17, b - 17].entries()) for (let j = 0, x = -a + 60; x < a - 60; j += 1, x += 128) {
      o.bloco(elipse(x, y, 8.4, 8.4), 5, 13, FERRO, 60 + i * 20 + j, { camada: 2, bisel: 3, contorno: 0.56, metal: 0.26 })
      if (feitio === 'navio' && j > 0 && j < 5) o.bloco(cadeia([[x, y], [x + 14, y + (i === 0 ? 34 : -34)]], 2), 12, 15, [0xbc, 0xa4, 0x78], 100 + i * 20 + j, { camada: 2, bisel: 1.2, contorno: 0.52 })
    }
    if (feitio === 'navio') porNavio(o.em(-26, 0), corpo, faixa, apagada !== true, 6)
    if (feitio === 'vazia') {
      for (const [i, [x, y, ang]] of ([[-120, 44, 0.3], [60, -46, -0.2], [180, 40, 0.8]] as const).entries()) o.em(x, y, ang).bloco(caixa(-26, -5, 26, 5, 1.6), 0.6, 6, TABUA, 140 + i, { camada: 1, bisel: 1.6, contorno: 0.54, pincel: comTempo(0.5, 140 + i) })
      o.bloco(elipse(-210, -46, 13, 13), 0.6, 20, VERMELHO, 146, { camada: 1, bisel: 2.4, contorno: 0.56, pincel: comTempo(0.5, 146) })
      o.bloco(elipse(-184, -52, 13, 13), 0.6, 20, faixa, 148, { camada: 1, bisel: 2.4, contorno: 0.56, pincel: comTempo(0.5, 148) })
    }
  })
}
export const docaSeca: VersoesDaMaquina = { comNavio: doca('navio'), vazia: doca('vazia'), alagada: doca('alagada') }

// ---------- o guindaste do cais ----------

/** A lança em treliça de `x0` a `x1`, no eixo x. */
function porTrelica(o: Obra, x0: number, x1: number, meia: number, z: number, cor: Cor, n: number, camada: number): void {
  for (const [i, y] of [-meia, meia].entries()) o.bloco(caixa(x0, y - 2.6, x1, y + 2.6, 1.4), z, z + 5, cor, n + i, { camada, bisel: 1.6, contorno: 0.56, metal: 0.14 })
  const passo = (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 24))
  for (let i = 0, x = x0; x < x1 - 1; i += 1, x += passo) o.bloco(capsula(x, i % 2 === 0 ? -meia : meia, x + passo, i % 2 === 0 ? meia : -meia, 1.7), z + 1, z + 4, cor, n + 4 + i, { camada, bisel: 1, contorno: 0.52 })
}

function guindaste(feitio: 'parado' | 'carga' | 'gasto'): VersaoDaMaquina {
  const gasto = feitio === 'gasto' ? 1 : 0
  return naMedida(7, 3.4).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    // A lança é quase toda da cor da faixa: um nada de cinza nela, ou a peça inteira grita.
    const cor = gasto > 0 ? mais(faixa, [0x8c, 0x66, 0x4c], 0.5) : mais(faixa, CONCRETO, 0.12)
    const eixo = -a + 84
    // Os dois trilhos e o pórtico de quatro pernas.
    for (const [i, y] of [-b + 12, b - 12].entries()) {
      o.bloco(caixa(-a + 4, y - 3.4, -a + 172, y + 3.4, 1), 0, 3, FERRO, 1 + i, { camada: 1, bisel: 1.4, contorno: 0.54, metal: 0.3, pincel: comTempo(0.3 + gasto * 0.5, 1 + i) })
      for (const [j, x] of [eixo - 50, eixo + 50].entries()) {
        o.sombra(caixa(x - 13, y - 9, x + 13, y + 9, 2), 26)
        o.bloco(caixa(x - 14, y - 9, x + 14, y + 9, 3), 2, 14, FERRO, 4 + i * 4 + j, { camada: 2, bisel: 2.4, contorno: 0.56, metal: 0.24 })
        o.bloco(barra(x, y, eixo + (x - eixo) * 0.5, y * 0.4, 12), 12, 34, cor, 12 + i * 4 + j, { camada: 2, bisel: 2.4, contorno: 0.56, pincel: comTempo(gasto * 0.6, 12) })
      }
    }
    o.sombra(barra(eixo, 0, a - 20, 0, 34), 70, 0.24, true)
    o.bloco(elipse(eixo, 0, 44, 44), 30, 38, corpo, 24, { camada: 3, bisel: 3, contorno: 0.58, pincel: comTempo(0.2 + gasto * 0.6, 24) })
    porRebites(o, rebitesNaReta([eixo - 34, 0], [eixo + 34, 0], 2, 3), 38, ACO, 25, 3)
    // O contrapeso atrás, a casa das máquinas e a cabine de vidro do lado.
    const alto = o.em(eixo, 0)
    alto.bloco(caixa(-72, -26, -40, 26, 4), 40, 66, CONCRETO, 28, { camada: 4, bisel: 3.4, contorno: 0.58, pincel: juntos(faixaReta(6, cor, gasto), comTempo(0.4, 28)) })
    porSombraEmCima(alto.em(5, 7), caixa(-38, -30, 34, 30, 4), 38, 29, 3, 0.3)
    alto.bloco(caixa(-38, -30, 34, 30, 4), 40, 62, corpo, 30, { camada: 4, bisel: 3.2, contorno: 0.6, frente: 0.95, pincel: juntos(faixaNoLado(44, 52, faixa), (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(1.6 - (6 - Math.abs(naRepeticao(x + 100, 12) - 6)), 1) }, comTempo(gasto * 0.7, 30)) })
    alto.bloco(caixa(12, 24, 44, 46, 4), 40, 58, mais(corpo, BRANCO, 0.2), 32, { camada: 4, bisel: 2.6, contorno: 0.58 })
    alto.chapa(caixa(26, 27, 41, 43, 3), 58.4, gasto > 0 ? FULIGEM : [0x9c, 0xc4, 0xd2], 33, { camada: 4, contorno: 0.44 })
    // A lança, o carrinho e o gancho.
    const ponta = a - eixo - 16
    porTrelica(alto, -40, ponta, 13, 66, cor, 40, 6)
    alto.bloco(caixa(ponta - 12, -17, ponta + 4, 17, 3), 65, 73, cor, 70, { camada: 6, bisel: 2.4, contorno: 0.58 })
    const carro = feitio === 'carga' ? ponta - 62 : ponta - 120
    if (gasto === 0) alto.bloco(caixa(carro - 13, -17, carro + 13, 17, 3), 71, 78, FERRO, 72, { camada: 7, bisel: 2.4, contorno: 0.58, metal: 0.24 })
    if (feitio === 'carga') {
      const q = alto.em(carro, 0, 0.12)
      q.sombra(caixa(-32, -32, 32, 32, 3), 40, 0.26, true)
      q.bloco(caixa(-31, -31, 31, 31, 3), 26, 54, TABUA, 76, { camada: 5, bisel: 3, contorno: 0.6, frente: 0.94, pincel: emTabuas(12, 78) })
      for (const [i, y] of [-20, 20].entries()) q.bloco(caixa(-32, y - 4, 32, y + 4, 1), 53, 56, FERRO, 80 + i, { camada: 5, bisel: 1.2, contorno: 0.54, metal: 0.26 })
      for (const [i, [x, y]] of ([[-24, -24], [24, -24], [24, 24], [-24, 24]] as const).entries()) q.bloco(capsula(0, 0, x, y, 1.5), 56, 72, FERRO, 84 + i, { camada: 5, bisel: 0.8, contorno: 0.5 })
    } else if (gasto === 0) {
      alto.bloco(elipse(carro, 0, 7, 7), 40, 50, LATAO, 76, { camada: 5, bisel: 2.6, contorno: 0.56, metal: 0.36 })
    } else {
      porRachadura(alto, [[-30, -14], [-10, -22], [6, -10], [24, -18]], 62, 78, { camada: 5 })
      porMato(o, [[-a + 20, b - 24], [eixo + 60, -b + 26], [eixo, b - 14]], 0.4, 82, 1)
      alto.bloco(cadeia(pendente([ponta - 60, 0], [ponta - 40, 44], 12), 2.2), 6, 9, FERRO, 90, { camada: 5, bisel: 1, contorno: 0.52 })
    }
  })
}
export const guindasteDeCais: VersoesDaMaquina = { parado: guindaste('parado'), comCarga: guindaste('carga'), gasto: guindaste('gasto') }

// ---------- o portão do mar ----------

/** Cada folha fecha meio vão; aberta, ela encosta no pilar, para dentro. */
const MEIO_VAO = 112

function portaoDeAgua(feitio: 'fechado' | 'aberto' | 'arrombado'): VersaoDaMaquina {
  return naMedida(6, 2.4).versao((o, a, b, { m, apagada }) => {
    const { corpo, faixa } = m
    const ligado = apagada !== true
    for (const [i, lado] of [-1, 1].entries()) {
      const cx = lado * (a + MEIO_VAO) / 2
      const pilar = lado < 0 ? caixa(-a, -b + 10, -MEIO_VAO, b - 10, 6) : caixa(MEIO_VAO, -b + 10, a, b - 10, 6)
      // A espuma no pé do pilar: ele nasce na água.
      o.chapa(comFolga(lado < 0 ? caixa(-a - 3, -b + 6, -MEIO_VAO + 5, b - 6, 9) : caixa(MEIO_VAO - 5, -b + 6, a + 3, b - 6, 9), 6), 0.3, ESPUMA, 1 + i, { camada: 1, alfa: 0.5, contorno: 0, bisel: 0, suave: 5 })
      o.sombra(pilar, 56)
      o.bloco(pilar, 0, 64, corpo, 4 + i, { camada: 2, bisel: 3.4, contorno: 0.6, frente: 0.95, pincel: juntos(emBlocos(34, 4 + i), faixaNoLado(38, 50, faixa), comTempo(0.35, 4 + i)) })
      o.bloco(caixa(cx - 18, -34, cx + 18, 34, 4), 64, 72, faixa, 8 + i, { camada: 3, bisel: 3, contorno: 0.58, pincel: comTempo(0.15, 8 + i) })
      o.bloco(elipse(cx, 0, 13, 13), 72, 80, LATAO, 10 + i, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.36 })
      o.bloco(elipse(cx, 0, 9, 9), 80, 86, ligado ? [0xff, 0xd8, 0x8c] : [0x8c, 0x9c, 0xa0], 12 + i, { camada: 4, bisel: 3, contorno: 0.5, pincel: (_x, _y, s) => { s[4] = ligado ? 0.9 : 0 } })
      if (ligado) porClarao(o, elipse(cx, 0, 20, 20), 64.4, 14 + i, 3, 0.4)
      // A folha de grade grossa: fecha o vão ou encosta no pilar.
      const quebrada = feitio === 'arrombado' && lado > 0
      const ang = feitio === 'aberto' ? -lado * 1.36 : quebrada ? -0.5 : 0
      const q = o.em(lado * (MEIO_VAO - 1), quebrada ? -26 : -14, ang)
      const [x0, x1] = lado < 0 ? [0, MEIO_VAO - 3] : [-MEIO_VAO + 3, 0]
      q.sombra(caixa(x0, -7, x1, 7, 2), 28)
      for (let j = 0; j < 7; j += 1) {
        const x = x0 + 10 + (j * (x1 - x0 - 20)) / 6
        if (!(quebrada && j % 3 === 0)) q.bloco(capsula(x, -9, x, 9, 3.6), 0, 34, FERRO, 20 + i * 20 + j, { camada: 2, bisel: 2, contorno: 0.56, metal: 0.26 })
      }
      q.bloco(caixa(x0, -7, x1, 7, 2), 10, 38, FERRO, 60 + i, { camada: 2, bisel: 2.4, contorno: 0.6, metal: 0.24, pincel: juntos(faixaReta(2.6, faixa), comTempo(0.3, 60 + i)) })
      porRebites(q, rebitesNaReta([x0 + 8, -4.6], [x1 - 8, -4.6], 9, 1.6), 38, LATAO, 64 + i, 2)
      if (quebrada) { porRachadura(q, [[-80, -5], [-64, 3], [-52, -3], [-40, 6]], 38, 70, { camada: 3 }); porEntulho(o, [[34, 30], [58, 42], [12, 44]], FERRO, 0, 74, 1) }
    }
  })
}
export const portaoDoMar: VersoesDaMaquina = { fechado: portaoDeAgua('fechado'), aberto: portaoDeAgua('aberto'), arrombado: portaoDeAgua('arrombado') }

// ---------- a corrente do porto ----------

function corrente(feitio: 'esticada' | 'boias' | 'partida'): VersaoDaMaquina {
  return naMedida(8, 1).versao((o, a, _b, { m }) => {
    const { corpo, faixa } = m
    const [e, d] = [-a + 24, a - 24]
    const pontos: readonly (readonly Ponto[])[] = feitio === 'partida'
      ? [pendente([e, 0], [-40, 12], 10), pendente([46, -10], [d, 0], -9)]
      : [pendente([e, 0], [d, 0], 9, 24)]
    for (const [i, fila] of pontos.entries()) {
      o.chapa(comFolga(cadeia(fila.map(([x, y]): Ponto => [x + 2, y + 5]), 6), 5), 0.3, FULIGEM, 1 + i, { camada: 1, alfa: 0.24, contorno: 0, bisel: 0, suave: 5 })
      porCorrente(o, fila, () => 6, 17, FERRO, 10 + i * 60, 2)
    }
    if (feitio === 'boias') for (let i = 0, x = e + 62; x < d - 30; i += 1, x += 74) {
      const y = 9 * Math.sin((Math.PI * (x - e)) / (d - e))
      o.chapa(comFolga(elipse(x, y, 17, 17), 6), 0.4, ESPUMA, 140 + i, { camada: 1, alfa: 0.4, contorno: 0, bisel: 0, suave: 5 })
      o.bloco(elipse(x, y, 14, 14), 2, 18, i % 2 === 0 ? VERMELHO : corpo, 150 + i * 2, { camada: 3, bisel: 6, contorno: 0.58 })
      o.bloco(caixa(x - 3, y - 14, x + 3, y + 14, 1.4), 15, 19, i % 2 === 0 ? corpo : faixa, 151 + i * 2, { camada: 3, bisel: 1.4, contorno: 0.5 })
    }
    for (const [i, x] of [e, d].entries()) {
      o.sombra(elipse(x, 0, 20, 20), 24)
      o.bloco(elipse(x, 0, 22, 22), 0, 10, corpo, 180 + i * 4, { camada: 3, bisel: 2.6, contorno: 0.58, pincel: comTempo(0.4, 180 + i) })
      o.bloco(elipse(x, 0, 14, 14), 10, 24, FERRO, 181 + i * 4, { camada: 3, bisel: 4, contorno: 0.58, metal: 0.26 })
      o.bloco(elipse(x, 0, 8, 8), 24, 28, mais(faixa, CONCRETO, 0.2), 182 + i * 4, { camada: 3, bisel: 2.4, contorno: 0.54 })
    }
  })
}
export const correnteDoPorto: VersoesDaMaquina = { esticada: corrente('esticada'), comBoias: corrente('boias'), partida: corrente('partida') }
