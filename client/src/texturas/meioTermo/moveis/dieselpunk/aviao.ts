/**
 * O AVIÃO A HÉLICE (31/12/2026), de frente para a direita: a asa inteira de ponta redonda, os dois motores, a fuselagem de alumínio com a cabine de
 * vidro e a cauda. De cima a hélice é uma linha: a volta dela aparece no disco claro que pisca na ponta de cada motor.
 */
import { ACO, naRepeticao } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import { barra, caixa, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, noTubo, porRebites, rebitesNaReta, usoDe, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, pisca, porCacos, porPocaDeOleo, porRombo, porVidro, sujo } from './apoio'

const M_AVIAO: Ponto = [8, 7]
const AVIAO = naMedida(...M_AVIAO)
const MOTORES = [-74, 74] as const
const PONTA_DO_MOTOR = 122

/** A asa de um lado: larga na raiz, a ponta redonda. */
const asa = (lado: number): Forma => uniao(poligono([[86, 0], [62, lado * 162], [10, lado * 162], [-22, 0]]), elipse(36, lado * 162, 26, 30))
const naAsa = (o: Parameters<Desenho>[0], lado: number, cor: Parameters<Desenho>[3]['m'], estado: Estado, n: number): void => {
  o.sombra(asa(lado), 26, 0.24, true)
  o.bloco(asa(lado), 20, 29, cor.pintura, n, {
    camada: 2, bisel: 3, contorno: 0.48, metal: 0.18,
    pincel: juntos(sujo(estado, n), (x, y, s, _z, topo) => {
      if (!topo) return
      s[3] -= 0.08 * dentro(naRepeticao(Math.abs(y), 26) - 1, 0.8) + 0.08 * dentro(Math.abs(x - 40) - 0.8, 0.8)
      s[3] += 0.12 * dentro(Math.abs(x - 62) - 8, 8)
      // O aileron, na beira de trás.
      if (Math.abs(y) > 92 && Math.abs(y) < 160) s[3] -= 0.2 * dentro(Math.abs(x - 16 - (160 - Math.abs(y)) * -0.04) - 0.9, 0.7)
    }),
  })
}

const celula = (estado: Estado, semAsa: boolean): Desenho => (o, _a, _b, { m }) => {
  const uso = juntos(sujo(estado, 5), usoDe(estado, 5))
  naAsa(o, -1, m, estado, 2)
  if (!semAsa) naAsa(o, 1, m, estado, 8)
  // A cauda: o estabilizador largo e a deriva fina.
  const cauda = poligono([[-142, -8], [-150, -62], [-164, -72], [-190, -70], [-194, -8], [-194, 8], [-190, 70], [-164, 72], [-150, 62], [-142, 8]])
  o.sombra(cauda, 22, 0.24, true)
  o.bloco(cauda, 20, 26, m.pintura, 14, { camada: 2, bisel: 2.4, contorno: 0.48, metal: 0.18, pincel: juntos(uso, (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(Math.abs(x + 178) - 0.9, 0.7) }) })
  for (const [i, y] of MOTORES.entries()) {
    if (semAsa && y > 0) continue
    // A nacele: o anel do capô, a barriga que afina para trás e a mancha do escape na asa.
    o.chapa(elipse(18, y, 44, 9), 29.4, FULIGEM, 20 + i, { camada: 3, alfa: 0.36, contorno: 0, bisel: 0, suave: 7 })
    o.bloco(poligono([[96, y - 19], [40, y - 13], [6, y - 4], [6, y + 4], [40, y + 13], [96, y + 19]]), 26, 42, m.pintura, 22 + i * 4, { camada: 4, bisel: 3, contorno: 0.5, metal: 0.2, pincel: juntos(uso, noTubo([[6, y], [96, y]], 19)) })
    o.bloco(caixa(92, y - 20, 112, y + 20, 7), 24, 44, m.friso, 24 + i * 4, { camada: 4, bisel: 2.6, contorno: 0.5, metal: 0.3, pincel: noTubo([[92, y], [112, y]], 20) })
    o.bloco(elipse(114, y, 9, 8), 28, 40, ACO, 26 + i * 4, { camada: 5, bisel: 2.4, contorno: 0.5, metal: 0.44, pincel: naCupula(114, y, 9, 8) })
  }
  // A fuselagem, em charuto, com a emenda das chapas e a fila de janelas.
  const corpo = uniao(uniao(elipse(96, 0, 62, 24), caixa(-60, -24, 100, 24, 6)), poligono([[-56, -24], [-200, -7], [-206, 0], [-200, 7], [-56, 24]]))
  o.sombra(corpo, 32, 0.26, true)
  o.bloco(corpo, 24, 52, m.pintura, 40, { camada: 6, bisel: 4, contorno: 0.52, metal: 0.22, pincel: juntos(uso, (x, y, s, _z, topo) => { if (!topo) return; const r = x > -56 ? 24 : 24 + (x + 56) * 0.115; s[3] += 0.24 - 0.62 * ((y + r * 0.3) / Math.max(6, r * 1.3)) ** 2; s[3] -= 0.12 * dentro(naRepeticao(x, 34) - 1, 0.8) }) })
  porRebites(o, rebitesNaReta([-50, -14], [70, -14], 12, 1.2), 52, m.friso, 44, 6)
  o.bloco(caixa(-206, -2, -146, 2, 1.6), 52, 66, m.pintura, 48, { camada: 7, bisel: 1.2, contorno: 0.52, metal: 0.2 })
  // A cabine: a gaiola de vidro na frente, com os caixilhos.
  const vidro = uniao(elipse(112, 0, 26, 14), caixa(84, -14, 112, 14, 5))
  o.bloco(vidro, 50, 58, m.friso, 52, { camada: 7, bisel: 1.6, contorno: 0.5, metal: 0.3 })
  for (const [i, [x0, y0, x1, y1]] of ([[88, -11, 100, -1.4], [88, 1.4, 100, 11], [103, -11, 117, -1.4], [103, 1.4, 117, 11]] as const).entries()) porVidro(o, [x0, y0, x1, y1], 58.3, 54 + i, 7, false)
  o.chapa(elipseGirada(127, 0, 7, 7, 0), 58.4, [0x7c, 0x8a, 0x88], 60, { camada: 7, contorno: 0.44 })
}

/** A hélice parada: as duas pás de quina, com a ponta pintada. */
const helices = (tortas: boolean, quais: readonly number[] = MOTORES): Desenho => (o) => {
  for (const [i, y] of quais.entries()) {
    const q = o.em(PONTA_DO_MOTOR, y, tortas ? 0.3 - i * 0.5 : 0)
    for (const lado of [-1, 1]) q.bloco(barra(0, lado * 6, 0, lado * 44, 5), 32, 38, ACO_ESCURO, 70 + i * 4 + lado, { camada: 6, bisel: 1.4, contorno: 0.5, metal: 0.3, pincel: (_x, py, s, _z, topo) => { if (topo && Math.abs(py) > 36) { s[0] = 200; s[1] = 164; s[2] = 84 } } })
  }
}
/** O disco da hélice que gira: a névoa clara, fina, e o risco das pás. */
const disco = (y: number, forte: boolean): Desenho => (o) => {
  o.chapa(caixa(PONTA_DO_MOTOR - (forte ? 4 : 2.6), y - 46, PONTA_DO_MOTOR + (forte ? 4 : 2.6), y + 46, 3), 40, [0xd6, 0xd8, 0xd4], 80, { camada: 8, alfa: forte ? 0.5 : 0.34, contorno: 0, bisel: 0, suave: 2, pincel: (_x, py, s) => { s[3] -= 0.2 * dentro(naRepeticao(py + (forte ? 6 : 0), 14) - 3, 2) } })
}

export const aviaoAHelice: VersoesDaMaquina = {
  ligado: AVIAO.versao((o, a, b, c) => { celula('nova', false)(o, a, b, c); for (const y of MOTORES) disco(y, false)(o, a, b, c) }, {
    pecas: MOTORES.map((y, i) => ({ desenhar: disco(y, true), animacao: pisca(M_AVIAO, [PONTA_DO_MOTOR, y], 0.4 + i * 0.06), efeito: 'giro' as const })),
  }),
  parado: AVIAO.versao((o, a, b, c) => { celula('gasta', false)(o, a, b, c); helices(false)(o, a, b, c) }),
  caido: AVIAO.versao((o, a, b, c) => {
    celula('quebrada', true)(o, a, b, c)
    helices(true, [MOTORES[0]])(o, a, b, c)
    // A asa arrancada, um pouco adiante da raiz, e o sulco no chão.
    naAsa(o.em(-26, 26, 0.24), 1, c.m, 'quebrada', 90)
    porRombo(o, 34, 18, 20, 30, 96, 8, c.m.pintura)
    porCacos(o, [[70, 60], [110, 40], [128, 86], [92, 112], [-70, 60], [150, 20]], c.m.pintura, 100, 5, 9)
    porPocaDeOleo(o, 96, 70, 20, 110)
    for (const [i, [x, y, r]] of ([[40, 14, 46], [96, -74, 34]] as const).entries()) o.chapa(elipse(x, y, r, r * 0.8), 60, FULIGEM, 114 + i, { camada: 9, alfa: 0.4, contorno: 0, bisel: 0, suave: 14 })
  }),
}
