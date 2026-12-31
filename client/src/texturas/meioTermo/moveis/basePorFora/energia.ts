/**
 * O QUE DÁ ENERGIA E O QUE VIGIA (30/12/2026, base de transmissão por fora): o gerador de fora, a caixa de força, o holofote de vigia que varre
 * de um lado ao outro e a hélice de vento. A cabeça do holofote anda pela mesma conta da luz dela (`lib/fachoDoFarol.ts`).
 */
import { entre, naRepeticao, type Obra } from '../apoioDaLoja'
import { CHAPA, COBRE, dentro, enferrujado, LATAO, porMostrador, puxar } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, capsula, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import {
  FULIGEM, juntos, naCupula, naMedida, porCanoFino, porCinta, porCorpoDeitado, porOleo, porRachadura, porRebites, porSombraEmCima, rebitarCaixa, rebitesEmRoda,
  type Desenho, type VersaoDaMaquina, type VersoesDaMaquina,
} from '../vapor/apoio'
import { comFolga, comTempo, CONCRETO, faixaReta, FERRO, LANTERNA_APAGADA, LUZ_DA_LANTERNA, VERMELHO } from './apoio'

/** As pás tortas de uma ventoinha pequena, em volta de `x`, `y`. */
function porPas(o: Obra, r: number, quantas: number, z: number, cor: Cor, n: number, faltam: readonly number[] = []): void {
  for (let i = 0; i < quantas; i += 1) {
    if (faltam.includes(i)) continue
    o.em(0, 0, (i / quantas) * VOLTA).bloco(poligono([[r * 0.2, -r * 0.1], [r * 0.9, -r * 0.34], [r * 0.98, r * 0.06], [r * 0.24, r * 0.16]]), z, z + 2, cor, n + i, {
      camada: 6, bisel: 1.2, contorno: 0.5, metal: 0.26, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] += y > 0 ? 0.1 : -0.1 },
    })
  }
  o.bloco(elipse(0, 0, r * 0.26, r * 0.26), z + 2, z + 5, LATAO, n + quantas, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.38 })
}

// ---------- o gerador de fora ----------

type DoGerador = 'ligado' | 'antigo' | 'enferrujado'
/** O meio da ventoinha e o da chaminé, em px. */
const VENTOINHA: Ponto = [-45, 0]
const ESCAPE: Ponto = [58, -24]

function paradaDoGerador(feitio: DoGerador): Desenho {
  const velho = feitio === 'enferrujado'
  const uso = velho ? enferrujado(0.85, 3) : undefined
  return (o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const piso = caixa(-82, -47, 82, 47, 3)
    o.sombra(piso, 5)
    o.bloco(piso, 0, 5, CONCRETO, 1, { bisel: 2, contorno: 0.5, pincel: comTempo(velho ? 0.8 : 0.35, 1) })
    o.sombra(caixa(-74, -38, 74, 38, 5), 36)
    if (feitio === 'antigo') {
      // O motor de antes, sem capa: o cárter, os quatro cilindros com a bobina atrás e o tubo de escape comprido.
      o.bloco(caixa(-74, -36, -16, 36, 6), 5, 30, corpo, 4, { camada: 2, bisel: 2.6, contorno: 0.54, pincel: juntos(faixaReta(9, faixa), comTempo(0.3, 4)) })
      porCorpoDeitado(o, [-14, 8], [46, 8], 24, [5, 34], COBRE, 8, { camada: 2, mais: (x, _y, s) => { s[3] -= 0.22 * dentro(2.2 - Math.abs(naRepeticao(x, 5) - 2.5), 1) } })
      for (const [i, u] of [0.04, 0.5, 0.96].entries()) porCinta(o, [-14, 8], [46, 8], u, 24, 34, faixa, 14 + i * 2, 7, 3)
      for (let i = 0; i < 4; i += 1) {
        const x = -8 + i * 15
        o.bloco(elipse(x, -26, 6.6, 8), 5, 28, FERRO, 22 + i * 2, { camada: 2, bisel: 2, contorno: 0.52, metal: 0.24 })
        o.bloco(elipse(x, -26, 3, 3.6), 28, 32, LATAO, 23 + i * 2, { camada: 2, bisel: 1.2, contorno: 0.48, metal: 0.38 })
      }
      porCanoFino(o, [[-8, -40], [44, -40], [58, -30]], 4, 20, LATAO, 32, { camada: 3 })
      o.bloco(caixa(50, 2, 74, 36, 3), 5, 30, corpo, 36, { camada: 2, bisel: 2, contorno: 0.52, pincel: comTempo(0.3, 36) })
      porMostrador(o, 62, 12, 7.6, 31, 38, { camada: 3 })
      porMostrador(o, 62, 28, 6, 31, 42, { camada: 3, rumo: -2.2 })
    } else {
      // A capa branca com a faixa ao comprido, as persianas e o painel.
      o.bloco(caixa(-74, -38, 74, 38, 6), 5, 36, corpo, 4, {
        camada: 2, bisel: 3, contorno: 0.54, frente: 0.95,
        pincel: juntos(faixaReta(11, faixa, velho ? 0.8 : 0), (x, y, s, _z, topo) => {
          if (!topo) return
          if (entre(x, -6, 34) && Math.abs(y) > 17 && Math.abs(y) < 33) s[3] -= 0.34 * dentro(1.3 - Math.abs(naRepeticao(x, 6) - 3) + 0.4, 1)
          if (Math.abs(x + 12) < 0.8 || Math.abs(x - 40) < 0.8) s[3] -= 0.3
        }, comTempo(velho ? 0.5 : 0.2, 4), uso),
      })
      rebitarCaixa(o, [-69, -33, 69, 33], 36, 23, FERRO, 8, 2)
      o.bloco(caixa(45, 12, 70, 34, 2), 36, 39, velho ? FULIGEM : CHAPA, 12, { camada: 3, bisel: 1.2, contorno: 0.52 })
      if (velho) {
        for (const [i, [x, y]] of ([[50, 18], [58, 26], [64, 17]] as const).entries()) o.bloco(capsula(x, y, x + 6, y + 9, 1.4), 39, 41, [COBRE, VERMELHO, LATAO][i] ?? COBRE, 14 + i, { camada: 3, contorno: 0.48 })
        o.em(40, 44, 0.3).bloco(caixa(-13, -4, 13, 4, 1), 5, 7, corpo, 18, { camada: 1, bisel: 1, contorno: 0.5, pincel: enferrujado(0.7, 2) })
        porRachadura(o, [[-18, -34], [-14, -22], [-20, -16]], 36, 20, { camada: 3 })
      } else {
        porMostrador(o, 57.5, 19, 5.6, 39.4, 14, { camada: 3 })
        for (const [i, [x, cor]] of ([[50, VERMELHO], [57.5, LATAO], [65, faixa]] as const).entries()) o.bloco(elipse(x, 29.5, 2.8, 2.8), 39, 41, cor, 18 + i, { camada: 3, bisel: 1, contorno: 0.46 })
      }
    }
    // A boca da ventoinha e a chaminé.
    const [vx, vy] = VENTOINHA
    o.bloco(anel(vx, vy, 27, 27, 21, 21), 35, 40, velho ? FERRO : LATAO, 50, { camada: 3, bisel: 1.8, contorno: 0.54, metal: 0.34, pincel: uso })
    o.chapa(elipse(vx, vy, 21.6, 21.6), 36.4, [0x34, 0x36, 0x3a], 52, { camada: 3, contorno: 0.4 })
    porRebites(o, rebitesEmRoda(vx, vy, 24, 12, 1.2), 40, FERRO, 54, 3)
    if (velho) porPas(o.em(vx, vy, 0.4), 20, 5, 37, [0x8a, 0x78, 0x66], 56, [1, 3])
    const [ex, ey] = ESCAPE
    porSombraEmCima(o.em(4, 6), elipse(ex, ey, 9, 9), 36, 64, 3, 0.36)
    o.bloco(elipse(ex, ey, 9.4, 9.4), 34, 50, FERRO, 66, { camada: 4, bisel: 2, contorno: 0.54, metal: 0.3, pincel: uso })
    o.chapa(elipse(ex, ey, 5.8, 5.8), 50.4, [0x26, 0x24, 0x26], 68, { camada: 4, contorno: 0.36 })
    if (velho || feitio === 'antigo') porOleo(o, 18, 44, 8, 70)
  }
}

const doGerador = naMedida(3, 1.8)
const pasDoGerador: Desenho = (o) => porPas(o.em(VENTOINHA[0], VENTOINHA[1]), 20, 6, 37, [0xb4, 0xb8, 0xba], 1)
const gerador = (feitio: 'ligado' | 'antigo'): VersaoDaMaquina => doGerador.versao(paradaDoGerador(feitio), {
  pecas: [{ desenhar: pasDoGerador, animacao: doGerador.gira(VENTOINHA[0], VENTOINHA[1], 3.2) }], vapor: { x: ESCAPE[0], y: ESCAPE[1], fumaca: true },
})
export const geradorDeFora: VersoesDaMaquina = { ligado: gerador('ligado'), antigo: gerador('antigo'), enferrujado: doGerador.versao(paradaDoGerador('enferrujado')) }

// ---------- a caixa de força ----------

type DaCaixa = 'fechada' | 'aberta' | 'queimada'
/** O raio de aviso, em px, no meio da tampa. */
const RAIO: readonly Ponto[] = [[3, -10], [-6, 2], [-0.5, 2], [-4, 11], [7, -2.4], [1.4, -2.4], [6, -10]]

function caixaForte(feitio: DaCaixa): VersaoDaMaquina {
  return naMedida(1.4, 1).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const queimada = feitio === 'queimada'
    const fundo = feitio === 'fechada' ? 20 : 4
    o.sombra(caixa(-34, -24, 34, fundo, 2), 34)
    o.bloco(caixa(-37, -26, 37, fundo + 3, 2), 0, 4, CONCRETO, 1, { bisel: 1.4, contorno: 0.48, pincel: comTempo(0.4, 1) })
    const negro = (x: number, y: number, s: Float32Array): void => { if (queimada) puxar(s, FULIGEM, 0.86 * dentro(Math.hypot(x - 8, (y - 2) * 1.2) - 17, 22)) }
    o.bloco(caixa(-33, -23, 33, fundo, 3), 4, 38, corpo, 4, {
      camada: 2, bisel: 2.6, contorno: 0.54, frente: 0.94,
      pincel: juntos((x, y, s, _z, topo) => {
        if (!topo) return
        if (y > fundo - 9) puxar(s, rgbDe(faixa), 0.94)
        if (Math.abs(x) > 17 && Math.abs(x) < 29 && y < fundo - 12) s[3] -= 0.3 * dentro(1.4 - Math.abs(naRepeticao(y, 5) - 2.5) + 0.3, 1)
      }, comTempo(queimada ? 0.6 : 0.2, 5), negro),
    })
    const q = o.em(0, feitio === 'fechada' ? -5 : -11, 0)
    const k = feitio === 'fechada' ? 1 : 0.72
    q.chapa(poligono(RAIO.map(([x, y]): Ponto => [x * k, y * k])), 38.4, queimada ? [0x74, 0x62, 0x40] : [0xd6, 0xae, 0x54], 8, { camada: 2, contorno: 0.44, bisel: 0.6 })
    for (const [i, x] of [-30, 30].entries()) o.bloco(capsula(x, -26, x, -12, 2.6), 20, 26, COBRE, 10 + i, { camada: 1, contorno: 0.46, metal: 0.3 })
    if (feitio === 'fechada') {
      o.bloco(capsula(-4, 21, 4, 21, 1.8), 18, 24, LATAO, 14, { camada: 3, contorno: 0.5, metal: 0.36 })
      return
    }
    // O quadro de dentro, deitado para quem olha, e as duas portas abertas para a frente.
    o.bloco(caixa(-30, 4, 30, 21, 1), 4, 8, queimada ? [0x3c, 0x38, 0x38] : [0x54, 0x5c, 0x64], 16, { camada: 2, bisel: 1, contorno: 0.52 })
    for (let i = 0; i < 6; i += 1) {
      const x = -23 + i * 9.2
      o.bloco(caixa(x - 3.2, 7, x + 3.2, 14, 0.8), 8, 11, queimada ? [0x5a, 0x50, 0x4a] : [0xc8, 0xc4, 0xb6], 20 + i * 2, { camada: 3, bisel: 0.8, contorno: 0.5, pincel: queimada ? negro : undefined })
      o.chapa(caixa(x - 1.6, i % 3 === 1 ? 10.6 : 7.8, x + 1.6, i % 3 === 1 ? 13.2 : 10.4, 0.5), 11.4, i % 3 === 1 ? VERMELHO : FULIGEM, 21 + i * 2, { camada: 3, contorno: 0.36 })
    }
    o.bloco(barra(-25, 17.6, 25, 17.6, 2.4), 8, 10, COBRE, 34, { camada: 3, contorno: 0.44, metal: 0.3 })
    for (const [i, lado] of [-1, 1].entries()) {
      const caida = queimada && lado === 1
      const p = caida ? o.em(28, 17, -0.5) : o.em(lado * 33, 4, lado * -0.16)
      p.bloco(caida ? caixa(-9, -7, 9, 7, 1) : caixa(-2.6, 0, 2.6, 22, 1), 4, caida ? 7 : 34, mais(corpo, [0x80, 0x80, 0x80], 0.1), 36 + i, { camada: 3, bisel: 1, contorno: 0.54, pincel: queimada ? juntos(comTempo(0.6, 8), (_x, _y, s) => puxar(s, FULIGEM, 0.4)) : undefined })
    }
    if (queimada) {
      for (const [i, [x, y]] of ([[4, 12], [-8, 15], [15, 9]] as const).entries()) o.bloco(capsula(x, y, x + 7 - i * 4, y + 8, 1.3), 10, 12, [COBRE, FULIGEM, VERMELHO][i] ?? COBRE, 40 + i, { camada: 4, contorno: 0.46 })
      o.chapa(elipse(2, 22, 24, 7), 0.6, FULIGEM, 44, { camada: 1, alfa: 0.4, contorno: 0, bisel: 0, suave: 4 })
    }
  })
}
export const caixaDeForca: VersoesDaMaquina = { fechada: caixaForte('fechada'), aberta: caixaForte('aberta'), queimada: caixaForte('queimada') }

// ---------- o holofote de vigia ----------

type DoHolofote = 'tripe' | 'grade' | 'gasto' | 'quebrado'

function paradaDoHolofote(feitio: DoHolofote): Desenho {
  const uso = feitio === 'gasto' || feitio === 'quebrado' ? enferrujado(0.75, 4) : undefined
  return (o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    if (feitio === 'grade') {
      const base = caixa(-46, -46, 46, 46, 5)
      o.sombra(base, 14)
      o.bloco(base, 0, 14, corpo, 1, { bisel: 2.2, contorno: 0.52, pincel: comTempo(0.3, 1) })
      o.chapa(menos(caixa(-42, -42, 42, 42, 4), caixa(-34, -34, 34, 34, 3)), 14.4, faixa, 2, { camada: 1, contorno: 0.36 })
    } else {
      for (const [i, a] of [-Math.PI / 2, -Math.PI / 2 + VOLTA / 3, -Math.PI / 2 - VOLTA / 3].entries()) {
        const [x, y] = [Math.cos(a) * 42, Math.sin(a) * 42]
        o.sombra(capsula(x, y, x * 0.3, y * 0.3, 4), 8)
        o.bloco(elipse(x, y, 7, 7), 0, 4, FERRO, 4 + i, { bisel: 1.6, contorno: 0.52, pincel: uso })
        o.bloco(capsula(x, y, x * 0.24, y * 0.24, 4), 4, 10, corpo, 8 + i, { camada: 2, bisel: 1.8, contorno: 0.54, pincel: juntos((px, py, s) => { if (naRepeticao(Math.hypot(px, py), 18) < 7) puxar(s, rgbDe(faixa), 0.94) }, uso) })
      }
    }
    o.bloco(elipse(0, 0, 18, 18), feitio === 'grade' ? 14 : 8, 20, LATAO, 14, { camada: 3, bisel: 2.2, contorno: 0.54, metal: 0.34, pincel: uso })
    porRebites(o, rebitesEmRoda(0, 0, 14, 8, 1.4), 20, FERRO, 16, 3)
  }
}

/** A cabeça, com a lente para baixo: é para lá que o facho do mapa aponta no giro zero. */
function cabecaDoHolofote(feitio: DoHolofote): Desenho {
  const quebrado = feitio === 'quebrado'
  const uso = feitio === 'gasto' || quebrado ? enferrujado(0.6, 9) : undefined
  return (o, _a, _b, { m, apagada }) => {
    const { corpo, faixa } = m
    const aceso = apagada !== true && !quebrado
    const q = quebrado ? o.em(3, 2, 0.6) : o
    for (const [i, lado] of [-1, 1].entries()) q.bloco(caixa(lado * 27 - 3.4, -9, lado * 27 + 3.4, 9, 2), 20, 36, FERRO, 1 + i, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.2, pincel: uso })
    // O tambor, com os respiros atrás, a faixa e o aro da lente.
    q.bloco(uniao(caixa(-23, -18, 23, 24, 5), elipse(0, -18, 21, 9)), 24, 42, corpo, 4, {
      camada: 5, bisel: 3, contorno: 0.56,
      pincel: juntos((x, y, s, _z, topo) => {
        if (!topo) return
        s[3] += 0.18 * (1 - (x / 23) ** 2) - 0.1 - 0.14 * dentro(x - 12, 10)
        if (entre(y, 2, 13)) puxar(s, rgbDe(faixa), 0.94)
        if (y < -7) s[3] -= 0.26 * dentro(1.3 - Math.abs(naRepeticao(y, 5) - 2.5) + 0.3, 1) * dentro(Math.abs(x) - 15, 1)
      }, uso),
    })
    q.bloco(caixa(-25, 20, 25, 27, 2), 23, 44, LATAO, 8, { camada: 5, bisel: 1.8, contorno: 0.54, metal: 0.36, pincel: uso })
    if (aceso) q.chapa(comFolga(elipse(0, 40, 24, 14), 12), 42.6, LUZ_DA_LANTERNA, 10, { camada: 5, alfa: 0.42, contorno: 0, bisel: 0, suave: 7, pincel: (_x, _y, s) => { s[4] = 0.9 } })
    q.bloco(uniao(caixa(-22, 25, 22, 29, 1), elipse(0, 29, 22, 6.4)), 25, 42, aceso ? [0xff, 0xf4, 0xd0] : LANTERNA_APAGADA, 12, {
      camada: 5, bisel: 1.6, contorno: 0.5, pincel: juntos((_x, _y, s) => { s[4] = aceso ? 1 : 0 }, quebrado ? undefined : naCupula(0, 27, 26, 12, undefined, 0.2, 40)),
    })
    if (feitio === 'grade') for (const [i, x] of [-15, -5, 5, 15].entries()) q.bloco(capsula(x, 26, x, 35 - Math.abs(x) * 0.12, 1.2), 42, 44, FERRO, 14 + i, { camada: 6, contorno: 0.46 })
    if (quebrado) porRachadura(q, [[-14, 27], [-5, 32], [2, 27], [12, 33]], 42, 20, { camada: 6, r: 1.2, fundo: [0x2c, 0x32, 0x38] })
    q.bloco(capsula(-7, -21, 7, -21, 2.2), 42, 46, LATAO, 24, { camada: 6, bisel: 1, contorno: 0.5, metal: 0.36 })
  }
}

const doHolofote = naMedida(1.8, 1.8)
/** De um lado ao outro, em graus para cada lado, e o tempo de ir e voltar. A conta que vale é a do facho: `LUZ_DOS_OBJETOS.holofoteDeVigia`. */
export const [VARRE_GRAUS, VARRE_S] = [50, 9]
const holofote = (feitio: 'tripe' | 'grade' | 'gasto'): VersaoDaMaquina => doHolofote.versao(paradaDoHolofote(feitio), { pecas: [{ desenhar: cabecaDoHolofote(feitio), animacao: doHolofote.tremula(0, 0, VARRE_S, VARRE_GRAUS) }] })
export const holofoteDeVigia: VersoesDaMaquina = {
  noTripe: holofote('tripe'), comGrade: holofote('grade'), gasto: holofote('gasto'),
  quebrado: doHolofote.versao((o, a, b, c) => { paradaDoHolofote('quebrado')(o, a, b, c); cabecaDoHolofote('quebrado')(o, a, b, c) }),
}

// ---------- a hélice de vento ----------

const Z_DA_HELICE = 66
/** A pá comprida, da raiz à ponta, em partes do raio. */
const PA: readonly Ponto[] = [[0.1, -0.05], [0.26, -0.12], [0.62, -0.085], [0.98, -0.035], [1, 0.012], [0.6, 0.03], [0.1, 0.05]]
/** A chapa larga de quem tem muitas pás. */
const CHAPA_DA_PA: readonly Ponto[] = [[0.24, -0.06], [0.96, -0.2], [1, 0.1], [0.24, 0.07]]

function porPasDoVento(o: Obra, quantas: number, r: number, corpo: Cor, faixa: Cor, n: number, faltam: readonly number[], uso?: ReturnType<typeof enferrujado>): void {
  const molde = quantas > 4 ? CHAPA_DA_PA : PA
  for (let i = 0; i < quantas; i += 1) {
    if (faltam.includes(i)) continue
    o.em(0, 0, (i / quantas) * VOLTA + 0.35).bloco(poligono(molde.map(([x, y]): Ponto => [x * r, y * r])), Z_DA_HELICE, Z_DA_HELICE + 3, corpo, n + i, {
      camada: 5, bisel: 1.8, contorno: 0.54,
      pincel: juntos((x, y, s, _z, topo) => { if (!topo) return; s[3] += 0.12 * dentro(y + 0.05 * r, 5) - 0.12 * dentro(-0.01 * r - y, 5) * 0.4; if (entre(x, r * 0.8, r * 0.93)) puxar(s, rgbDe(faixa), 0.94) }, uso),
    })
  }
  if (quantas > 4) o.bloco(anel(0, 0, r * 0.62, r * 0.62, r * 0.585, r * 0.585), Z_DA_HELICE + 3, Z_DA_HELICE + 5, FERRO, n + 20, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.3, pincel: uso })
  o.bloco(elipse(0, 0, r * 0.15, r * 0.15), Z_DA_HELICE + 2, Z_DA_HELICE + 9, faixa, n + 22, { camada: 6, bisel: 3, contorno: 0.56, pincel: juntos(naCupula(0, 0, r * 0.15, r * 0.15, undefined, 0.6, 44), uso) })
  o.bloco(elipse(0, 0, r * 0.05, r * 0.05), Z_DA_HELICE + 9, Z_DA_HELICE + 12, LATAO, n + 24, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.4 })
}

/** A base: a sapata de pedra com a faixa, os quatro pés da treliça e a casa do motor. */
function porPeDaHelice(o: Obra, corpo: Cor, faixa: Cor, uso?: ReturnType<typeof enferrujado>): void {
  o.sombra(elipse(0, 0, 58, 58), 8)
  o.sombra(elipse(0, 0, 100, 100), Z_DA_HELICE, 0.1, true)
  o.bloco(elipse(0, 0, 58, 58), 0, 8, corpo, 1, {
    bisel: 2.4, contorno: 0.52,
    pincel: juntos((x, y, s, _z, topo) => { const d = Math.hypot(x, y); if (topo && entre(d, 41, 51)) puxar(s, rgbDe(faixa), 0.94) }, comTempo(uso === undefined ? 0.35 : 0.9, 2)),
  })
  for (let i = 0; i < 4; i += 1) {
    const q = o.em(0, 0, (i / 4) * VOLTA + Math.PI / 4)
    for (let z = 8; z <= Z_DA_HELICE - 4; z += 5) q.chapa(elipse(35 - z * 0.34, 0, 3.4, 3.4), z, FERRO, 4 + i, { camada: 2, contorno: 0.48, pincel: uso })
    q.bloco(caixa(8, -1.6, 32, 1.6), 24, 27, FERRO, 10 + i, { camada: 2, contorno: 0.46, pincel: uso })
  }
  o.bloco(caixa(-15, -15, 15, 15, 5), Z_DA_HELICE - 12, Z_DA_HELICE - 2, CHAPA, 16, { camada: 3, bisel: 2.4, contorno: 0.54, metal: 0.2, pincel: uso })
}

const deVento = naMedida(4, 4)
function helice(quantas: number, estado: 'nova' | 'gasta' | 'quebrada'): VersaoDaMaquina {
  const uso = estado === 'nova' ? undefined : enferrujado(0.6, 7)
  const pas: Desenho = (o, _a, _b, { m }) => porPasDoVento(o, quantas, 106, m.corpo, m.faixa, 30, estado === 'quebrada' ? [1] : [], uso)
  const pe: Desenho = (o, _a, _b, { m }) => porPeDaHelice(o, m.corpo, m.faixa, uso)
  if (estado !== 'quebrada') return deVento.versao(pe, { pecas: [{ desenhar: pas, animacao: deVento.gira(0, 0, quantas > 4 ? 7 : 5) }] })
  return deVento.versao((o, a, b, c) => {
    pe(o, a, b, c)
    // A pá que caiu, partida no chão.
    const { corpo, faixa } = c.m
    o.sombra(barra(-84, 50, -22, 88, 12), 4)
    o.em(-54, 70, 0.55).bloco(poligono([[-40, -9], [10, -10], [16, -3], [8, 4], [14, 9], [-38, 8]]), 1, 5, corpo, 60, { camada: 1, bisel: 1.8, contorno: 0.54, pincel: juntos((x, _y, s, _z, topo) => { if (topo && entre(x, -32, -19)) puxar(s, rgbDe(faixa), 0.94) }, uso) })
    o.em(-14, 92, -0.2).bloco(poligono([[-14, -7], [16, -4], [18, 3], [-10, 7], [-5, 0]]), 1, 4, corpo, 62, { camada: 1, bisel: 1.6, contorno: 0.54, pincel: uso })
    pas(o, a, b, c)
  })
}
export const heliceDeVento: VersoesDaMaquina = { tresPas: helice(3, 'nova'), seisPas: helice(8, 'nova'), gasta: helice(3, 'gasta'), quebrada: helice(3, 'quebrada') }
