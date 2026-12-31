/**
 * AS PEÇAS DE ANTES VESTIDAS PARA O FRIO (31/12/2026): o desenho de sempre, com a neve por cima de cada peça e os montes onde ela se junta. A estufa
 * com horta, a enfermaria e a torre caída são desenho novo. Nenhuma ganhou lugar de material: a cor livre delas é a que já tinham.
 */
import { passoSuave, type Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { montarArvoreSeca } from '../arvoreSeca'
import { posteDeAltoFalantes } from '../basePorFora/patio'
import { sorte } from '../basesNoCeu/apoio'
import { montarCarroBatido } from '../carroBatido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { esteiraDeCarga } from '../dieselpunk/fabrica'
import { ACO_ESCURO, porCacos } from '../dieselpunk/apoio'
import { formaDaVariante } from '../../../../lib/mobilia/dirigivel'
import { balaoDeCesto } from '../dirigiveis/pequenos'
import { montarEstatua } from '../estatua'
import { barra, caixa, capsula, elipse, poligono } from '../formas'
import type { Cena } from '../motor'
import { montarPilhaDeCarvao } from '../pilhaDeMinerio'
import { montarTendaMilitar } from '../tendaMilitar'
import { montarTorreDeVigia } from '../torreDeVigia'
import { montarTreno } from '../treno'
import { juntos, naMedida, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { versoesDoLampiao } from '../versoes/lampiaoVersoes'
import { comGeada, GELO_CLARO, LUZ_DE_DENTRO, monte, onda, porNeve, porNeveNaBeira, porPingentes, roda, salpicado, VIDRO_FRIO } from './apoio'

type Passo = (c: ContextoDoMovel, cena: Cena) => void

/** O clarão pintado no chão é bem maior que a peça. */
const ehClarao = (c: ContextoDoMovel, { forma }: Cena['partes'][number]): boolean => forma.b[2] - forma.b[0] > 2 * c.w
/** Passa o pincel por cima da textura de cada peça do desenho de sempre; o clarão no chão fica como é. */
const passar = (pincel: Pincel): Passo => (c, cena) => cena.partes.forEach((p, i) => {
  if (ehClarao(c, p)) return
  cena.partes[i] = { ...p, tex: (u, v, x, y, peca, s, escala) => { p.tex?.(u, v, x, y, peca, s, escala); pincel(x, y, s, 0, true) } }
})
/** O que o desenho pinta aceso fica frio, sem o clarão no chão: sobra o vidro escuro. */
const apagar: Passo = (c, cena) => {
  const ficam = cena.partes.filter((p) => !ehClarao(c, p))
  cena.partes.splice(0, cena.partes.length, ...ficam)
  passar((_x, _y, s) => {
    if (s[4] <= 0) return
    puxar(s, VIDRO_FRIO, 0.86)
    s[4] = 0
  })(c, cena)
}
/** O que entra por cima, na medida da peça. O tom do piso do desenho de sempre continua valendo. */
const porCima = (largura: number, altura: number, desenhar: (o: Obra, a: number, b: number) => void): Passo => {
  const montar = naPegada(largura, altura, (o, a, b) => desenhar(o, a, b))
  return (c, cena) => {
    const antes = cena.corDoPiso
    montar(c, cena)
    cena.corDoPiso = antes
  }
}
const montada = (montar: MontarMovel, ...passos: readonly Passo[]): MontarMovel => (c, cena) => {
  montar(c, cena)
  for (const passo of passos) passo(c, cena)
}
const parada = (inteira: MontarMovel): VersaoDaMaquina => ({ inteira, mexe: null, vapor: null })

type Monte = readonly [x: number, y: number, rx: number, ry: number]
/** Os montes de neve, em px do desenho; `z` alto = por cima de tudo. */
const montes = (largura: number, altura: number, z: number, lista: readonly Monte[], alto = 5): Passo => porCima(largura, altura, (o) => { for (const [i, [x, y, rx, ry]] of lista.entries()) porNeve(o, monte(x, y, rx, ry, 700 + i * 5), z, 701 + i, { camada: 9, alto }) })
const noChao = (largura: number, altura: number, lista: readonly Monte[]): Passo => montes(largura, altura, 0, lista, 7)

// ---------- a estufa ----------

const ESTUFA = naMedida(6, 4)
const FOLHA: readonly Rgb[] = [[0x6a, 0x92, 0x4e], [0x84, 0xa4, 0x56], [0x58, 0x84, 0x58], [0x9a, 0xa2, 0x52]]

/** Os canteiros vistos pelo vidro embaçado: quatro fileiras de verduras, com o caminho no meio e as lâmpadas de calor. */
const estufa = (viva: boolean): Desenho => (o, a, b, { m }) => {
  const { caixilho } = m
  o.sombra(caixa(-a + 4, -b + 4, a - 4, b - 4, 4), 22)
  o.bloco(caixa(-a + 4, -b + 4, a - 4, b - 4, 4), 0, 10, ACO_ESCURO, 1, { camada: 1, bisel: 2.4, contorno: 0.5, metal: 0.16, pincel: comGeada(viva ? 0.1 : 0.4, 1) })
  o.chapa(caixa(-a + 12, -b + 12, a - 12, b - 12, 2), 10.4, viva ? [0x7a, 0x66, 0x4c] : [0x6c, 0x74, 0x7a], 2, { camada: 1, contorno: 0.4, pincel: (x, y, s) => { s[3] += 0.24 * onda(x, y, 11, 3) } })
  for (const [i, y] of [-74, -34, 34, 74].entries()) {
    o.bloco(caixa(-a + 22, y - 16, a - 22, y + 16, 3), 10, 17, [0x7c, 0x5c, 0x44], 6 + i, { camada: 2, bisel: 2, contorno: 0.46, tabua: 60 })
    o.chapa(caixa(-a + 26, y - 12, a - 26, y + 12, 2), 17.2, viva ? [0x54, 0x40, 0x34] : [0x7c, 0x86, 0x8e], 10 + i, { camada: 2, contorno: 0.4, pincel: (x, py, s) => { s[3] += 0.3 * onda(x, py, 7, 5) } })
    for (let x = -a + 38, j = 0; x < a - 30; x += 21, j += 1) {
      const n = 40 + i * 20 + j
      const [cx, cy] = [x + 4 * (sorte(n) - 0.5), y + 5 * (sorte(n + 1) - 0.5)]
      if (!viva) { if (sorte(n + 2) > 0.45) o.bloco(monte(cx, cy, 5.5, 4, n, 0.4), 17, 20, [0x7a, 0x72, 0x5e], n, { camada: 3, bisel: 1.4, contorno: 0.42, pincel: comGeada(0.5, n) }); continue }
      const cor = FOLHA[(i + Math.floor(j / 4)) % FOLHA.length]
      for (let k = 0; k < 5; k += 1) { const q = o.em(cx, cy, k * 1.257 + sorte(n + k)); q.bloco(elipse(5, 0, 6, 3.6), 17 + k * 0.6, 22 + k * 0.6, cor, n * 3 + k, { camada: 3, bisel: 1.8, contorno: 0.4, pincel: (_x, py, s) => { s[3] += 0.12 * dentro(Math.abs(py) - 0.5, 0.5) } }) }
      if (i === 2 && j % 2 === 0) for (const d of [-3, 3]) o.bloco(roda(2.6, cx + d, cy + d * 0.6), 23, 26, [0xc8, 0x62, 0x44], n + d, { camada: 3, bisel: 1.4, contorno: 0.42 })
    }
  }
  // As lâmpadas de calor penduradas em cima do caminho.
  if (viva) for (const x of [-96, 0, 96]) { o.bloco(capsula(x - 22, 0, x + 22, 0, 4), 26, 32, ACO_ESCURO, 200 + x, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.3 }); o.chapa(capsula(x - 20, 0, x + 20, 0, 2), 32.4, LUZ_DE_DENTRO, 201 + x, { camada: 4, contorno: 0.3, pincel: (_x, _y, s) => { s[4] = 0.8 } }) }
  // O vidro: quase limpo no meio, com a geada subindo dos cantos de cada folha.
  o.chapa(caixa(-a + 6, -b + 6, a - 6, b - 6, 3), 48, viva ? [0xc0, 0xd4, 0xcc] : [0xb4, 0xca, 0xd8], 220, {
    camada: 6, alfa: viva ? 0.22 : 0.6, contorno: 0.3,
    pincel: (x, y, s) => {
      const [u, v] = [naRepeticao(x + a, 55.6) / 27.8 - 1, naRepeticao(y + b, 54) / 27 - 1]
      const canto = Math.max(Math.abs(u), Math.abs(v)) + 0.5 * onda(x, y, 15, 230)
      puxar(s, GELO_CLARO, passoSuave(0.4, 1.1, canto))
      s[3] += 0.14 * passoSuave(0.5, 1.1, canto)
    },
  })
  const nervura = (forma: ReturnType<typeof caixa>, n: number, z = 48): void => o.bloco(forma, z, z + 5, caixilho, n, { camada: 7, bisel: 1.4, contorno: 0.5, metal: 0.28, pincel: comGeada(viva ? 0.1 : 0.42, n) })
  for (let x = -a + 6 + 55.6, i = 0; x < a - 20; x += 55.6, i += 1) nervura(caixa(x - 1.8, -b + 5, x + 1.8, b - 5, 0.8), 240 + i)
  for (const y of [-54, 54]) nervura(caixa(-a + 5, y - 1.4, a - 5, y + 1.4, 0.8), 250 + y)
  nervura(caixa(-a + 3, -4, a - 3, 4, 1.4), 254, 52)
  for (const y of [-b + 6, b - 6]) nervura(caixa(-a + 3, y - 3.4, a - 3, y + 3.4, 1.4), 256 + y)
  for (const x of [-a + 6, a - 6]) nervura(caixa(x - 3.4, -b + 3, x + 3.4, b - 3, 1.4), 258 + x)
  porNeveNaBeira(o, [-a + 10, -b + 9], [a - 10, -b + 9], viva ? 7 : 14, 53, 270, { camada: 8, falta: viva ? 0.4 : 0.05, alto: 6 })
  if (viva) return
  porNeve(o, monte(-84, -34, 58, 26, 280), 53, 281, { camada: 8, alto: 8 })
  porNeve(o, monte(92, 40, 48, 22, 284), 53, 285, { camada: 8, alto: 8 })
  porNeve(o, monte(10, 60, 36, 15, 288), 53, 289, { camada: 8, alto: 7 })
}

// ---------- a torre de vigia caída ----------

const VIGIA = naMedida(2, 2)
const torreCaida: Desenho = (o, _a, _b, { m }) => {
  // As pernas ainda no lugar, e o resto espalhado para um lado, com a neve entrando.
  for (const [i, [x, y]] of ([[-38, -38], [-34, 36], [32, -34]] as const).entries()) { o.sombra(roda(6, x, y), 12); o.bloco(caixa(x - 5, y - 5, x + 5, y + 5, 1), 0, 16 + i * 5, m.madeira, 1 + i, { camada: 2, bisel: 1.4, contorno: 0.52, pincel: comGeada(0.16, i) }) }
  for (const [i, [x, y, longo, ang]] of ([[-8, -8, 42, 0.5], [14, 10, 40, -0.72], [-12, 22, 34, 0.1], [22, -14, 30, 1.4], [6, 32, 28, -0.2]] as const).entries()) { const q = o.em(x, y, ang); q.sombra(caixa(-longo, -4, longo, 4, 1), 7); q.bloco(caixa(-longo, -4.4, longo, 4.4, 1), 2 + i * 3, 8 + i * 3, m.madeira, 10 + i, { camada: 3, bisel: 1.4, contorno: 0.52, tabua: 50, pincel: comGeada(0.12, 10 + i) }) }
  const q = o.em(12, 14, 0.42)
  const teto = poligono([[-34, -20], [4, -26], [30, -18], [34, 14], [12, 9], [2, 24], [-30, 20]])
  q.sombra(teto, 12)
  q.bloco(teto, 14, 24, m.telhado, 30, { camada: 4, bisel: 2.4, contorno: 0.5, pincel: juntos((x, _y, s) => { s[3] -= 0.2 * dentro(naRepeticao(x, 8) - 1.2, 0.8) }, salpicado(0.4, 30, 26)) })
  porNeve(o, monte(-22, -16, 21, 12, 40), 14, 41, { camada: 5, alto: 6 })
  porNeve(o, monte(18, 40, 26, 9, 44), 0, 45, { camada: 1, alto: 7 })
  porCacos(o, [[40, -40], [-44, 6], [44, 30]], m.madeira, 50, 2, 6)
}

// ---------- o que entra por cima ----------

const VERDE_DO_SOCORRO: Rgb = [0x6c, 0xa0, 0x84]
/** A faixa lisa que marca a enfermaria: de uma beira à outra da lona, sem símbolo nenhum. */
const faixaVerde: Passo = porCima(3, 2, (o, a, b) => {
  for (const x of [-26, 26]) o.chapa(caixa(x - 7, -b * 0.68, x + 7, b * 0.68, 1), 62, VERDE_DO_SOCORRO, 300 + x, { camada: 8, alfa: 0.88, contorno: 0.24, pincel: (px, y, s) => { s[3] += 0.12 * onda(px, y, 18, 301) - 0.16 * passoSuave(0, b, y) } })
  o.bloco(roda(6, a - 14, b - 12), 20, 34, [0xc8, 0xcc, 0xc4], 304, { camada: 8, bisel: 1.8, contorno: 0.5 })
  o.chapa(roda(3.6, a - 14, b - 12), 34.4, LUZ_DE_DENTRO, 305, { camada: 8, contorno: 0.4, pincel: (_x, _y, s) => { s[4] = 0.7 } })
})
/** A carga do trenó dos caçadores: as peles enroladas, a rede e o par de raquetes de neve. */
const doCacador: Passo = porCima(1, 2, (o) => {
  for (const [i, [x, y, ang, cor]] of ([[-6, -16, 0.1, [0x8c, 0x6a, 0x50]], [5, -3, -0.14, [0xb4, 0xa8, 0x98]], [-3, 11, 0.06, [0x70, 0x56, 0x46]]] as const).entries()) {
    const q = o.em(x, y, ang)
    q.sombra(capsula(-11, 0, 11, 0, 6), 6, 0.24, true)
    q.bloco(capsula(-11, 0, 11, 0, 6.4), 20 + i * 2, 31 + i * 2, cor, 310 + i * 3, { camada: 7, bisel: 3.4, contorno: 0.42, suave: 0.8, pincel: (px, py, s) => { s[3] += 0.3 * onda(px * 2, py, 4, 311 + i) } })
    q.bloco(caixa(-1.4, -6.6, 1.4, 6.6, 0.6), 31 + i * 2, 33 + i * 2, [0xb8, 0x9c, 0x6c], 312 + i * 3, { camada: 7, bisel: 0.7, contorno: 0.44 })
  }
  for (const lado of [-1, 1]) { const q = o.em(lado * 9, 32, lado * 0.2); q.bloco(elipse(0, 0, 5, 11), 18, 20, [0xa4, 0x7a, 0x50], 330 + lado, { camada: 7, bisel: 1, contorno: 0.48, pincel: (x, y, s) => { const d = Math.hypot(x / 5, y / 11); if (d < 0.72) { puxar(s, [0xe0, 0xd4, 0xba], 0.7); s[3] -= 0.3 * dentro(Math.abs(naRepeticao(x + y, 4) - 2) - 0.4, 0.4) + 0.3 * dentro(Math.abs(naRepeticao(x - y, 4) - 2) - 0.4, 0.4) } } }) }
  o.bloco(barra(-13, -30, 12, 24, 2), 38, 41, [0x6a, 0x4a, 0x36], 334, { camada: 8, bisel: 0.8, contorno: 0.48 })
  o.bloco(barra(-4, -10, -14, -32, 1.4), 40, 42, ACO_ESCURO, 335, { camada: 8, bisel: 0.6, contorno: 0.46, metal: 0.4 })
})
/** O balão remendado e gelado, com os sacos e o rolo de corda amarrados na beira do cesto. */
const doExplorador: Passo = porCima(5, 5, (o) => {
  for (const [i, [x, y, ang]] of ([[-46, -30, 0.3], [40, 26, -0.5], [10, -78, 0.1]] as const).entries()) { const q = o.em(x, y, ang); q.chapa(caixa(-15, -11, 15, 11, 2), 90, i === 1 ? [0x8a, 0x6a, 0x58] : [0xb4, 0xa4, 0x86], 340 + i, { camada: 9, contorno: 0.42, pincel: (px, py, s) => { s[3] += 0.2 * dentro(Math.min(15 - Math.abs(px), 11 - Math.abs(py)) - 1.6, 0.6) * (naRepeticao(px + py, 5) < 2.6 ? -1 : 0) } }) }
})

const comNeve = (montar: MontarMovel, quanto: number, n: number, ...mais: readonly Passo[]): MontarMovel => montada(montar, passar(comGeada(0.12, n)), passar(salpicado(quanto, n, 26)), ...mais)
const noBalao = (montar: MontarMovel): MontarMovel => montada(montar, passar(comGeada(0.1, 9)), passar(salpicado(0.2, 9, 84)), doExplorador)
const gelar = (montar: MontarMovel, quanto: number, n: number, ...mais: readonly Passo[]): MontarMovel => montada(montar, passar(comGeada(quanto, n)), passar(salpicado(0.2, n, 22)), ...mais)
const pingos = (largura: number, altura: number, x: readonly [number, number], y: number, longo: number, passo = 7): Passo => porCima(largura, altura, (o) => porPingentes(o, x, y, 40, 360, { longo, passo, camada: 9 }))

const GAS = versoesDoLampiao.posteAGas
/** O balão gasto na forma que o mestre escolheu para ele. */
const balaoGasto: MontarMovel = (c, cena) => balaoDeCesto('gasta', formaDaVariante('balaoDeCesto', c.variante)).inteira(c, cena)

export const NEVADAS_DAS_DE_ANTES = {
  pilhaDeMinerio: { carvaoComNeve: parada(comNeve(montarPilhaDeCarvao, 0.24, 1, montes(1, 1, 24, [[-5, -7, 11, 6], [11, 8, 6, 4]], 4))) },
  esteiraDeCarga: { congelada: parada(gelar(esteiraDeCarga.carvao.inteira, 0.36, 5, porCima(4, 1.2, (o, a, b) => { porPingentes(o, [-a + 6, a - 6], b - 8, 14, 364, { longo: 13, passo: 11, camada: 8 }); porNeve(o, monte(-a * 0.5, -4, 30, 12, 366), 28, 367, { camada: 9 }); porNeve(o, monte(a * 0.42, 4, 26, 11, 370), 28, 371, { camada: 9 }) }))) },
  estufaDeVidro: { comHorta: ESTUFA.versao(estufa(true)), congelada: ESTUFA.versao(estufa(false)) },
  treno: { deCacadores: parada(montada(montarTreno, doCacador, montes(1, 2, 20, [[-9, -40, 9, 5]]))) },
  balaoDeCesto: { deExploracao: parada(noBalao(balaoGasto)) },
  tendaMilitar: {
    comNeve: parada(comNeve(montarTendaMilitar, 0.3, 13, montes(3, 2, 60, [[-34, -20, 30, 11], [36, -30, 24, 9]]), noChao(3, 2, [[-70, 38, 12, 14], [66, 44, 16, 9]]))),
    enfermaria: parada(comNeve(montarTendaMilitar, 0.1, 14, faixaVerde, montes(3, 2, 62, [[-56, -34, 20, 8]]))),
  },
  torreDeVigia: { comNeve: parada(comNeve(montarTorreDeVigia, 0.34, 17, montes(2, 2, 80, [[-12, -14, 24, 14], [20, 20, 13, 9]]), pingos(2, 2, [-34, 34], 38, 11))), caida: VIGIA.versao(torreCaida) },
  lampiao: { gasComNeve: parada(comNeve(GAS, 0.1, 21)), gasApagado: parada(montada(GAS, apagar, passar(comGeada(0.4, 22)), passar(salpicado(0.2, 22, 12)))) },
  carroBatido: { soterrado: parada(comNeve(montarCarroBatido, 0.42, 25, montes(3.2, 1.8, 50, [[-6, -6, 40, 26], [54, 8, 20, 17]], 9), noChao(3.2, 1.8, [[-70, 26, 17, 22], [10, 46, 46, 8]]))) },
  estatua: { congelada: parada(gelar(montarEstatua, 0.44, 29, montes(1, 1, 60, [[-4, -8, 9, 5]], 3), noChao(1, 1, [[-19, 18, 9, 6], [16, 22, 8, 4]]))) },
  arvoreSeca: { comGelo: parada(gelar(montarArvoreSeca, 0.46, 33, montes(2, 2, 40, [[-3, -6, 11, 7], [-24, 10, 8, 4], [20, -20, 9, 4]], 3))) },
  posteDeAltoFalantes: { comGelo: parada(gelar(Object.values(posteDeAltoFalantes)[0].inteira, 0.34, 37, montes(1.4, 1.4, 60, [[-15, -17, 10, 6], [17, -9, 8, 5], [-6, 20, 9, 5]], 4))) },
} as const satisfies Readonly<Record<string, VersoesDaMaquina>>
