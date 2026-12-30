/**
 * O QUE MANDA E O QUE BRILHA NA CASA DE MÁQUINAS, visto de cima (29/12/2026, o céu steampunk): a mesa de comando, o telégrafo de ordens, a
 * bobina que faísca, o para-raios, o holofote que gira e o relógio grande de engrenagens.
 *
 * O TELÉGRAFO só tem símbolo, sem palavra: a seta para a frente, o quadrado de parar e a seta para trás. Cada ordem é uma versão, e quem
 * troca a ordem no meio do jogo é o "Ao acionar" da peça.
 *
 * O HOLOFOTE desenhado aponta para baixo. A cabeça gira pela conta do facho dele (`lib/fachoDoFarol.ts`), e a luz aponta para onde ela olha.
 */
import { engrenadaEm, MODULO_DAS_RODAS, periodoDaRoda, type RodaDentada } from '../../../../regras/engrenagem/rodas'
import type { Rgb } from '../../../ruido'
import { ACO, naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, FUNDO_DO_MOSTRADOR, puxar } from '../apoioDaTransmissao'
import type { MateriaisDoMovel } from '../contexto'
import { anel, barra, caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import {
  FULIGEM, naCupula, naMedida, noTubo, porCanoFino, porManometro, porRachadura, porRebites, porRegistro, porRodinha, porSombraEmCima, porVigia, rebitarCaixa, rebitesEmRoda, usoDe, VERMELHO_DO_REGISTRO, VIDRO_AMBAR,
  type Desenho, type Estado, type VersoesDaMaquina,
} from './apoio'

const GRAFITE: Rgb = [0x44, 0x40, 0x3e]
const VIDRO_APAGADO: Rgb = [0x84, 0x7c, 0x6c]

/** Uma alavanca no rasgo: a haste e o punho, `t` de -1 (para a frente) a 1 (para trás). */
function porAlavanca(o: Obra, x: number, y: number, t: number, z: number, m: MateriaisDoMovel, n: number, punho: Rgb | null = null): void {
  o.chapa(caixa(x - 2.6, y - 11, x + 2.6, y + 11, 2.4), z + 0.3, FULIGEM, n, { camada: 3, contorno: 0.46 })
  o.bloco(capsula(x, y, x, y + t * 9, 1.6), z + 1, z + 5, ACO, n + 1, { camada: 4, bisel: 0.9, contorno: 0.44, metal: 0.36 })
  o.bloco(elipse(x, y + t * 10, 4, 4), z + 4, z + 9, punho ?? m.friso, n + 2, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.36, pincel: naCupula(x, y + t * 10, 4, 4) })
}

// ---------- a mesa de comando ----------

const MESA = naMedida(2.4, 1)
const mesaQue = (estado: Estado): Desenho => (o, _a, _b, { m, apagada }) => {
  const uso = usoDe(estado, 111)
  const [acesa, nova] = [estado !== 'quebrada' && apagada !== true, estado === 'nova']
  o.sombra(caixa(-65, -26, 65, 26, 4), 40)
  o.bloco(caixa(-65, -26, 65, 26, 4), 0, 36, m.madeira, 2, { camada: 1, bisel: 2.4, contorno: 0.52 })
  o.bloco(caixa(-60, -22, 60, 22, 3), 36, 39, m.corpo, 4, { camada: 2, bisel: 1.6, contorno: 0.5, metal: 0.22, pincel: uso })
  rebitarCaixa(o, [-57, -19, 57, 19], 39, 19, m.friso, 6, 2)
  for (const [i, [x, rumo]] of ([[-45, -0.7], [-25, -1.6], [-5, -2.3]] as const).entries()) porManometro(o, x, -9, 8, 41, 8 + i * 3, nova ? rumo : 2.6 + i * 0.2, 4)
  porVigia(o, 17, -11, 6.4, 39, 20, { camada: 4, vidro: acesa ? VIDRO_AMBAR : VIDRO_APAGADO })
  porVigia(o, 33, -11, 6.4, 39, 24, { camada: 4, vidro: acesa ? VIDRO_AMBAR : VIDRO_APAGADO })
  for (const [i, t] of [-1, 0.7, -0.4, 1, -0.9].entries()) if (nova || i !== 3) porAlavanca(o, -48 + i * 13, 9, t, 39, m, 30 + i * 4, i === 2 ? VERMELHO_DO_REGISTRO : null)
  porRegistro(o, 40, 9, 10, 45, 54, { cor: m.friso })
  o.chapa(caixa(15, 3, 25, 15, 1), 39.4, [0xd6, 0xc6, 0x9e], 60, { camada: 3, contorno: 0.36, pincel: (_x, y, s) => { if (naRepeticao(y, 2.6) < 0.7) s[3] -= 0.22 } })
}

export const mesaDeComando: VersoesDaMaquina = {
  ligada: MESA.versao(mesaQue('nova')),
  gasta: MESA.versao(mesaQue('gasta')),
  quebrada: MESA.versao((o, a, b, c) => {
    mesaQue('quebrada')(o, a, b, c)
    porRachadura(o, [[-38, -20], [-32, -12], [-36, -4], [-28, 2]], 43, 70)
    o.em(10, 22, 0.5).bloco(capsula(-12, 0, 8, 0, 1.6), 39, 43, ACO, 74, { camada: 6, bisel: 0.9, contorno: 0.46, metal: 0.36 })
  }),
}

// ---------- o telégrafo de ordens ----------

const TELEGRAFO = naMedida(0.9, 0.9)
/** O rumo do ponteiro em cada ordem: adiante, para cima e à esquerda; parar, no meio; à ré, para baixo. */
const RUMO_DA_ORDEM = { adiante: -2.36, parar: -Math.PI / 2, aRe: -0.78 } as const
const emVolta = (rumo: number, r: number): Ponto => [Math.cos(rumo) * r, Math.sin(rumo) * r]

const telegrafoEm = (rumo: number, estado: Estado): Desenho => (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 21, 21), 52)
  o.bloco(elipse(0, 0, 15, 15), 0, 6, m.corpo, 2, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.24 })
  o.bloco(elipse(0, 0, 22.4, 22.4), 38, 48, m.friso, 4, { camada: 2, bisel: 2.4, contorno: 0.54, metal: 0.4, pincel: usoDe(estado, 121) })
  o.chapa(elipse(0, 0, 18.4, 18.4), 48.4, FUNDO_DO_MOSTRADOR, 6, {
    camada: 3, contorno: 0.44,
    pincel: (x, y, s) => {
      const [r, ang] = [Math.hypot(x, y), Math.atan2(y, x)]
      // Os três setores do alto: verde de adiante, creme de parar e vermelho de à ré, com a risca entre eles.
      if (y < 0 && r > 6) {
        if (ang < -1.97) puxar(s, [0x86, 0xa0, 0x82], 0.62)
        else if (ang > -1.17) puxar(s, [0xb8, 0x74, 0x64], 0.62)
        for (const risca of [-1.97, -1.17]) puxar(s, GRAFITE, dentro(Math.abs(Math.sin(ang - risca)) * r - 0.5))
      }
      puxar(s, GRAFITE, dentro(Math.abs(y - 0.5) - 0.5) * (Math.abs(x) > 5 ? 0.8 : 0))
      s[3] -= (x + y) * 0.004
    },
  })
  const [ax, ay] = emVolta(RUMO_DA_ORDEM.adiante, 12.4)
  const [px, py] = emVolta(RUMO_DA_ORDEM.parar, 12.4)
  const [rx, ry] = emVolta(RUMO_DA_ORDEM.aRe, 12.4)
  o.chapa(uniao(poligono([[ax, ay - 4.4], [ax + 4, ay + 0.4], [ax - 4, ay + 0.4]]), caixa(ax - 1.4, ay, ax + 1.4, ay + 3.8)), 48.8, GRAFITE, 8, { camada: 3, contorno: 0.2 })
  o.chapa(caixa(px - 3, py - 3, px + 3, py + 3, 0.6), 48.8, GRAFITE, 9, { camada: 3, contorno: 0.2 })
  o.chapa(uniao(poligono([[rx, ry + 4.4], [rx + 4, ry - 0.4], [rx - 4, ry - 0.4]]), caixa(rx - 1.4, ry - 3.8, rx + 1.4, ry)), 48.8, GRAFITE, 10, { camada: 3, contorno: 0.2 })
  // O manípulo: a haste atravessa o mostrador e o punho sobra para fora, do lado oposto à ordem.
  const [ux, uy] = emVolta(rumo, 1)
  porSombraEmCima(o, barra(-ux * 20 + 2, -uy * 20 + 2.6, ux * 9 + 2, uy * 9 + 2.6, 3.4), 49, 11, 4)
  o.bloco(uniao(barra(-ux * 21, -uy * 21, ux * 5, uy * 5, 3), poligono([[ux * 10, uy * 10], [ux * 4 - uy * 3, uy * 4 + ux * 3], [ux * 4 + uy * 3, uy * 4 - ux * 3]])), 50, 53, m.friso, 12, { camada: 4, bisel: 1, contorno: 0.52, metal: 0.4 })
  o.bloco(elipse(-ux * 21, -uy * 21, 4.2, 4.2), 50, 58, m.madeira, 14, { camada: 5, bisel: 2, contorno: 0.52, pincel: naCupula(-ux * 21, -uy * 21, 4.2, 4.2) })
  o.bloco(elipse(0, 0, 4, 4), 53, 57, m.friso, 16, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 4, 4) })
}

export const telegrafoDeOrdens: VersoesDaMaquina = {
  parar: TELEGRAFO.versao(telegrafoEm(RUMO_DA_ORDEM.parar, 'nova')),
  adiante: TELEGRAFO.versao(telegrafoEm(RUMO_DA_ORDEM.adiante, 'nova')),
  aRe: TELEGRAFO.versao(telegrafoEm(RUMO_DA_ORDEM.aRe, 'nova')),
  quebrado: TELEGRAFO.versao((o, a, b, c) => {
    telegrafoEm(1.9, 'quebrada')(o, a, b, c)
    porRachadura(o, [[-15, 2], [-8, 6], [-9, 12], [-2, 15]], 49, 30, { camada: 4, r: 0.8 })
  }),
}

// ---------- a bobina ----------

const BOBINA = naMedida(1.6, 1.6)
const bobinaQue = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const queimada = estado === 'quebrada'
  const oito = (r: number): Forma => poligono(Array.from({ length: 8 }, (_, i): Ponto => emVolta(Math.PI / 8 + (i * Math.PI) / 4, r)))
  o.sombra(oito(44), 40)
  o.bloco(oito(44), 0, 8, m.madeira, 2, { camada: 1, bisel: 2.4, contorno: 0.52 })
  o.bloco(anel(0, 0, 39, 39, 24, 24), 8, 14, queimada ? FULIGEM : m.bobina, 4, {
    camada: 2, bisel: 2.4, contorno: 0.52, metal: 0.36,
    pincel: (x, y, s, _z, topo) => { if (!topo) return; const r = Math.hypot(x, y); if (naRepeticao(r - 24, 3) < 0.9) s[3] -= 0.34; s[3] -= (0.16 * (x + y)) / 39; usoDe(estado, 131)?.(x, y, s, _z, topo) },
  })
  // As quatro hastes de latão com a bola: é nelas que a faísca salta.
  for (let i = 0; i < 4; i += 1) {
    const [x, y] = emVolta(Math.PI / 4 + (i * Math.PI) / 2, 33)
    porSombraEmCima(o, elipse(x + 3, y + 4, 6, 6), 14, 10 + i, 3)
    o.bloco(elipse(x, y, 5.6, 5.6), 14, 38, m.friso, 14 + i, { camada: 4, bisel: 2, contorno: 0.52, metal: 0.4, pincel: naCupula(x, y, 5.6, 5.6) })
  }
  porSombraEmCima(o, elipse(5, 6, 21, 21), 14, 18, 4)
  o.bloco(elipse(0, 0, 11, 11), 8, 48, m.bobina, 20, { camada: 4, bisel: 1.4, contorno: 0.46, metal: 0.3 })
  // A coroa: o anel polido de cima, redondo como um pneu.
  o.bloco(anel(0, 0, 20, 20, 8, 8), 44, 56, queimada ? FULIGEM : ACO, 22, {
    camada: 5, bisel: 1, contorno: 0.54, metal: 0.4,
    pincel: (x, y, s, _z, topo) => { if (!topo) return; const r = Math.hypot(x, y) || 1; const q = Math.max(-1, Math.min(1, (r - 14) / 6)); s[3] += 0.62 * (((-0.62 * x - 0.48 * y) / r) * q + 0.62 * (Math.sqrt(1 - q * q) - 1)) },
  })
  o.bloco(elipse(0, 0, 8.6, 8.6), 50, 60, m.friso, 24, { camada: 6, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 8.6, 8.6) })
  if (queimada) o.chapa(uniao(elipse(14, -12, 20, 15), elipse(28, 4, 12, 15)), 56.4, FULIGEM, 26, { camada: 7, alfa: 0.42, contorno: 0, suave: 4 })
}

export const bobinaDeCobre: VersoesDaMaquina = {
  ligada: BOBINA.versao(bobinaQue('nova')),
  gasta: BOBINA.versao(bobinaQue('gasta')),
  queimada: BOBINA.versao(bobinaQue('quebrada')),
}

// ---------- o para-raios ----------

const PARA_RAIOS = naMedida(1, 1)
const paraRaiosDe = (globo: boolean): Desenho => (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 9, 9), 90, 0.24)
  o.bloco(caixa(-17, -17, 17, 17, 3), 0, 7, m.corpo, 2, { camada: 1, bisel: 2, contorno: 0.52, metal: 0.24 })
  porRebites(o, rebitesEmRoda(0, 0, 18, 4, 1.8, Math.PI / 4), 7, m.friso, 4, 2)
  // Os três esticadores que seguram a haste, e o cabo que leva o raio para a terra.
  for (let i = 0; i < 3; i += 1) { const [x, y] = emVolta(-Math.PI / 2 + (i * 2 * Math.PI) / 3, 26); o.bloco(barra(0, 0, x, y, 1.8), 20, 23, ACO, 6 + i, { camada: 2, bisel: 0.7, contorno: 0.46, metal: 0.3 }) }
  porCanoFino(o, [[4, 4], [14, 12], [25, 14]], 2, 8, m.canos, 10, { camada: 2, flanges: false })
  if (globo) {
    o.bloco(elipse(0, 0, 14, 14), 50, 66, [0xb4, 0xd2, 0xd0], 14, { camada: 4, bisel: 1.6, contorno: 0.54, pincel: naCupula(0, 0, 14, 14, undefined, 0.42, 60) })
    o.bloco(anel(0, 0, 15, 15, 12.4, 12.4), 58, 61, m.friso, 16, { camada: 5, bisel: 1, contorno: 0.48, metal: 0.4 })
  } else {
    const braco = uniao(barra(-15, 0, 15, 0, 2.6), barra(0, -15, 0, 15, 2.6))
    porSombraEmCima(o, uniao(barra(-12, 5, 18, 5, 3), barra(3, -10, 3, 20, 3)), 8, 13, 3)
    o.bloco(braco, 56, 59, m.friso, 14, { camada: 4, bisel: 1.1, contorno: 0.52, metal: 0.4 })
    for (let i = 0; i < 4; i += 1) { const [x, y] = emVolta((i * Math.PI) / 2, 15); o.bloco(elipse(x, y, 3.4, 3.4), 56, 62, m.friso, 18 + i, { camada: 5, bisel: 1.4, contorno: 0.5, metal: 0.4, pincel: naCupula(x, y, 3.4, 3.4) }) }
  }
  o.bloco(elipse(0, 0, 5.4, 5.4), 60, 78, m.friso, 24, { camada: 6, bisel: 2, contorno: 0.52, metal: 0.42, pincel: naCupula(0, 0, 5.4, 5.4) })
  o.bloco(elipse(0, 0, 1.8, 1.8), 78, 92, ACO, 26, { camada: 6, bisel: 0.8, contorno: 0.46, metal: 0.4 })
}

export const paraRaios: VersoesDaMaquina = {
  deLatao: PARA_RAIOS.versao(paraRaiosDe(false)),
  comGlobo: PARA_RAIOS.versao(paraRaiosDe(true)),
  torto: PARA_RAIOS.versao((o, _a, _b, { m }) => {
    o.sombra(barra(0, 0, 22, -18, 6), 20, 0.22)
    o.bloco(caixa(-17, -17, 17, 17, 3), 0, 7, m.corpo, 2, { camada: 1, bisel: 2, contorno: 0.52, metal: 0.24, pincel: usoDe('quebrada', 141) })
    porRebites(o, rebitesEmRoda(0, 0, 18, 4, 1.8, Math.PI / 4), 7, m.friso, 4, 2)
    // A haste dobrada no pé, com um braço a menos e a ponta queimada pelo raio.
    const haste: readonly Ponto[] = [[0, 0], [6, -8], [20, -17], [25, -24]]
    porCanoFino(o, haste, 2.8, 16, m.friso, 8, { camada: 4, flanges: false })
    const q = o.em(15, -14, -0.6)
    q.bloco(uniao(barra(0, 0, 0, 13, 2.4), barra(0, 0, 0, -9, 2.4)), 20, 23, m.friso, 12, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.36 })
    q.bloco(elipse(0, 13, 3.4, 3.4), 20, 26, m.friso, 14, { camada: 5, bisel: 1.4, contorno: 0.5, metal: 0.4 })
    o.chapa(elipse(24, -22, 7, 6), 26, FULIGEM, 16, { camada: 6, alfa: 0.5, contorno: 0, suave: 2 })
    o.bloco(elipse(0, 0, 6, 6), 7, 14, m.friso, 18, { camada: 3, bisel: 2, contorno: 0.52, metal: 0.4 })
  }),
}

// ---------- o holofote ----------

const HOLOFOTE = naMedida(1.4, 1.4)
/** Uma volta em dez segundos: a mesma do facho (`LUZ_DOS_OBJETOS.holofoteGiratorio`). */
export const VOLTA_DO_HOLOFOTE = 10

const peDoHolofote = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 34, 34), 30)
  for (let i = 0; i < 3; i += 1) { const [x, y] = emVolta(Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / 3, 33); o.bloco(capsula(0, 0, x, y, 5), 0, 6, m.corpo, 2 + i, { camada: 1, bisel: 1.8, contorno: 0.52, metal: 0.24 }); o.chapa(elipse(x, y, 2, 2), 6.4, m.friso, 5 + i, { camada: 1, bisel: 1, contorno: 0.44, metal: 0.4 }) }
  o.bloco(elipse(0, 0, 22, 22), 4, 14, m.corpo, 8, { camada: 2, bisel: 2.4, contorno: 0.54, metal: 0.24, pincel: usoDe(estado, 151) })
  porRebites(o, rebitesEmRoda(0, 0, 18.4, 12, 1.3), 14, m.friso, 10, 2)
}
const cabecaDoHolofote = (estado: Estado): Desenho => (o, _a, _b, { m, apagada }) => {
  const aceso = estado !== 'quebrada' && apagada !== true
  // O garfo que segura o canhão pelos dois lados.
  for (const lado of [-1, 1]) o.bloco(caixa(lado * 21 - 3, -7, lado * 21 + 3, 7, 2), 14, 42, m.friso, 20 + lado, { camada: 4, bisel: 1.6, contorno: 0.52, metal: 0.38 })
  o.bloco(caixa(-22, -4, 22, 4, 2), 14, 20, m.friso, 23, { camada: 3, bisel: 1.4, contorno: 0.5, metal: 0.36 })
  const canhao = poligono([[-13, -21], [13, -21], [19, 20], [-19, 20]])
  o.bloco(canhao, 18, 44, m.corpo, 24, { camada: 5, bisel: 1.4, contorno: 0.54, metal: 0.24, pincel: noTubo([[0, -21], [0, 20]], 18, usoDe(estado, 153)) })
  for (const [i, [y, meia]] of ([[-14, 14.6], [6, 17.6]] as const).entries()) o.bloco(caixa(-meia, y - 2, meia, y + 2, 1), 44, 46, m.friso, 28 + i, { camada: 5, bisel: 1, contorno: 0.48, metal: 0.4, pincel: noTubo([[0, y - 9], [0, y + 9]], meia) })
  o.bloco(elipse(0, -21, 11, 6), 22, 42, m.friso, 32, { camada: 4, bisel: 2.4, contorno: 0.52, metal: 0.4, pincel: naCupula(0, -21, 11, 6) })
  o.bloco(caixa(-21, 18, 21, 25, 3), 18, 46, m.friso, 34, { camada: 6, bisel: 1.8, contorno: 0.54, metal: 0.4, pincel: noTubo([[0, 10], [0, 30]], 21) })
  o.chapa(caixa(-17, 24, 17, 29, 2.6), 40, aceso ? [0xf0, 0xd8, 0x9c] : FULIGEM, 36, { camada: 6, contorno: 0.5, pincel: (x, _y, s) => { s[3] -= 0.0006 * x * x } })
}
const holofoteQue = (estado: Estado) => HOLOFOTE.versao(peDoHolofote(estado), { pecas: [{ desenhar: cabecaDoHolofote(estado), animacao: HOLOFOTE.gira(0, 0, VOLTA_DO_HOLOFOTE) }] })

export const holofoteGiratorio: VersoesDaMaquina = {
  aceso: holofoteQue('nova'),
  gasto: holofoteQue('gasta'),
  quebrado: HOLOFOTE.versao((o, a, b, c) => {
    peDoHolofote('quebrada')(o, a, b, c)
    cabecaDoHolofote('quebrada')(o.em(2, -2, 0.7), a, b, c)
    porRachadura(o.em(2, -2, 0.7), [[-13, 25], [-5, 27], [2, 25], [9, 28]], 47, 40, { camada: 7, r: 0.7, fundo: [0xc8, 0xcc, 0xc8] })
  }),
}

// ---------- o relógio de engrenagens ----------

const RELOGIO = naMedida(4, 4)
/** As três rodas do miolo, engrenadas de verdade: a grande no meio move a do alto, e ela, a de baixo. */
const RODA_DO_MEIO: RodaDentada = { cx: 0, cy: 0, dentes: 26, modulo: MODULO_DAS_RODAS * 0.86, fase: 0.1 }
const RODA_DE_CIMA = engrenadaEm(RODA_DO_MEIO, -2.2, 12)
const RODA_DE_BAIXO = engrenadaEm(RODA_DO_MEIO, 0.75, 12)
/** As horas do mostrador em algarismo romano, em traços: quantos riscos em cada marca. */
const [HORAS, RAIO_DAS_HORAS] = [12, 88]

const caixaDoRelogio = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const uso = usoDe(estado, 161)
  o.sombra(elipse(0, 0, 108, 108), 14, 0.24, true)
  o.bloco(elipse(0, 0, 108, 108), 4, 8, m.corpo, 2, { camada: 1, bisel: 2.4, contorno: 0.54, metal: 0.2, pincel: uso })
  o.chapa(elipse(0, 0, 70, 70), 8.4, FULIGEM, 4, { camada: 1, contorno: 0.54, pincel: (x, y, s) => { s[3] -= 0.12 + (0.1 * (x + y)) / 70 } })
  // As quatro travessas que seguram o miolo, por trás das rodas.
  o.bloco(uniao(barra(-72, 0, 72, 0, 8), barra(0, -72, 0, 72, 8)), 9, 12, m.corpo, 6, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.22 })
  o.bloco(anel(0, 0, 104, 104, 70, 70), 8, 14, FUNDO_DO_MOSTRADOR, 8, {
    camada: 2, bisel: 1.4, contorno: 0.5,
    pincel: (x, y, s, z, topo) => {
      if (!topo) return
      const [r, ang] = [Math.hypot(x, y), Math.atan2(y, x)]
      const passo = (2 * Math.PI) / HORAS
      const [doMeio, minuto] = [(naRepeticao(ang + passo / 2, passo) - passo / 2) * r, (naRepeticao(ang + passo / 10, passo / 5) - passo / 10) * r]
      const quarto = Math.round(ang / passo + HORAS) % 3 === 0
      const naFaixa = dentro(Math.abs(r - RAIO_DAS_HORAS) - 9.5)
      for (const lugar of quarto ? [-5, 0, 5] : [-2.6, 2.6]) puxar(s, GRAFITE, naFaixa * dentro(Math.abs(doMeio - lugar) - 1.2))
      puxar(s, GRAFITE, dentro(Math.abs(r - 100.5) - 1.4) * dentro(Math.abs(minuto) - 0.7))
      s[3] -= (0.16 * (x + y)) / 104
      uso?.(x, y, s, z, topo)
    },
  })
  for (const [i, r] of [108, 74].entries()) o.bloco(anel(0, 0, r, r, r - 5, r - 5), 12, 18, m.friso, 12 + i, { camada: 3, bisel: 2, contorno: 0.54, metal: 0.4, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= (0.2 * (x + y)) / r } })
  porRebites(o, rebitesEmRoda(0, 0, 105.5, 24, 1.5), 18, m.corpo, 16, 3)
}
const rodaDoRelogio = (r: RodaDentada, raios: number, n: number, deCobre: boolean): Desenho => (o, _a, _b, { m }) => porRodinha(o, r.cx, r.cy, r.dentes, r.modulo, deCobre ? 14 : 16, deCobre ? m.canos : m.friso, n, { camada: 4, fase: r.fase, raios })
/** Um ponteiro vazado, da ponta ao contrapeso; aponta para cima. */
const ponteiro = (longo: number, largo: number, z: number, n: number): Desenho => (o, _a, _b, { m }) => {
  const lanca = uniao(poligono([[0, -longo], [largo, -longo * 0.62], [largo * 0.4, -longo * 0.4], [largo * 0.5, 12], [-largo * 0.5, 12], [-largo * 0.4, -longo * 0.4], [-largo, -longo * 0.62]]), elipse(0, 14, largo * 0.8, largo * 0.8))
  o.bloco(lanca, z, z + 3, m.corpo, n, { camada: 6, bisel: 1.4, contorno: 0.56, metal: 0.3 })
  o.bloco(elipse(0, 0, 7.4, 7.4), z, z + 5, m.friso, n + 1, { camada: 6, bisel: 2, contorno: 0.52, metal: 0.4, pincel: naCupula(0, 0, 7.4, 7.4) })
}
const segundosDaRoda = ({ dentes }: RodaDentada): number => periodoDaRoda(dentes) / 1000
const relogioQue = (estado: Estado) => RELOGIO.versao(caixaDoRelogio(estado), {
  pecas: [
    { desenhar: rodaDoRelogio(RODA_DO_MEIO, 6, 20, false), animacao: RELOGIO.gira(0, 0, segundosDaRoda(RODA_DO_MEIO)) },
    { desenhar: rodaDoRelogio(RODA_DE_CIMA, 0, 26, true), animacao: RELOGIO.gira(RODA_DE_CIMA.cx, RODA_DE_CIMA.cy, segundosDaRoda(RODA_DE_CIMA)), sentido: -1 },
    { desenhar: rodaDoRelogio(RODA_DE_BAIXO, 0, 32, true), animacao: RELOGIO.gira(RODA_DE_BAIXO.cx, RODA_DE_BAIXO.cy, segundosDaRoda(RODA_DE_BAIXO)), sentido: -1 },
    { desenhar: (o, a, b, c) => ponteiro(58, 8, 22, 40)(o.em(0, 0, 0.9), a, b, c), animacao: RELOGIO.gira(0, 0, 720) },
    { desenhar: (o, a, b, c) => ponteiro(92, 6, 27, 44)(o.em(0, 0, -0.5), a, b, c), animacao: RELOGIO.gira(0, 0, 60) },
  ],
})

export const relogioDeEngrenagens: VersoesDaMaquina = {
  andando: relogioQue('nova'),
  gasto: relogioQue('gasta'),
  parado: RELOGIO.versao((o, a, b, c) => {
    caixaDoRelogio('quebrada')(o, a, b, c)
    rodaDoRelogio(RODA_DO_MEIO, 6, 20, false)(o, a, b, c)
    rodaDoRelogio({ ...RODA_DE_CIMA, cx: RODA_DE_CIMA.cx - 9, cy: RODA_DE_CIMA.cy + 5 }, 0, 26, true)(o, a, b, c)
    ponteiro(58, 8, 22, 40)(o.em(0, 0, 2.6), a, b, c)
    porRachadura(o, [[60, -84], [72, -70], [66, -58], [84, -44], [80, -28]], 18, 50, { r: 1.8 })
  }),
}

