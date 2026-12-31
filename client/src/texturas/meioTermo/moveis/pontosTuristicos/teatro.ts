/** O TEATRO (30/12/2026): o palco com a cortina aberta, fechada ou em concha ao ar livre, e a fila de poltronas. O público fica embaixo, ao sul. */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import { beira, mais, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, dentroDe, elipse, menos, uniao, type Forma } from '../formas'
import { juntos, naMedida, porRachadura, porSombraEmCima, usoDe, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CREME, desbotada, emTabuas, LAMPADA, MADEIRA_ESCURA, OURO, porLampadas } from './apoio'

const PALCO = naMedida(8, 4.5)
type JeitoDoPalco = 'cortinaAberta' | 'cortinaFechada' | 'concha'

/** O pano pendurado visto de cima: a faixa em pregas fundas. `prega` = de quanto em quanto ela dobra. */
function porCortina(o: Obra, x0: number, x1: number, y: number, meia: number, z: number, cor: Cor, n: number, camada: number, prega = 15): void {
  const onda = (x: number): number => 3.4 * Math.sin((x / prega) * VOLTA)
  const forma: Forma = { b: [x0, y - meia - 4, x1, y + meia + 4], d: (x, v) => Math.max(x0 - x, x - x1, (Math.abs(v - y - onda(x)) - meia) * 0.7) }
  porSombraEmCima(o.em(4, 9), forma, z - 12, n, camada - 1, 0.32)
  o.bloco(forma, z, z + 8, cor, n + 1, { camada, bisel: 3, contorno: 0.54, pincel: (x, v, s, _z, topo) => { if (topo) s[3] += 0.24 * Math.cos((x / prega) * VOLTA) - 0.1 + 0.012 * (y - v) } })
}

/** A cortina recolhida num lado, juntada em gomos com o cordão dourado. */
function porCortinaRecolhida(o: Obra, lado: 1 | -1, x: number, y0: number, y1: number, z: number, cor: Cor, n: number, camada: number): void {
  const meio = lado * x
  const forma: Forma = { b: [meio - 26, y0, meio + 26, y1], d: (px, py) => Math.max(y0 - py, py - y1, (Math.abs(px - meio) - 19 - 3.6 * Math.sin((py / 19) * VOLTA + lado)) * 0.72) }
  porSombraEmCima(o.em(6, 7), forma, z - 12, n, camada - 1, 0.34)
  o.bloco(forma, z, z + 9, cor, n + 1, { camada, bisel: 4, contorno: 0.54, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += 0.2 * Math.cos((py / 19) * VOLTA + lado) - 0.1 * lado * ((px - meio) / 20) } })
  o.bloco(caixa(meio - 23, (y0 + y1) / 2 - 3.4, meio + 23, (y0 + y1) / 2 + 3.4, 3), z + 9, z + 12, OURO, n + 3, { camada, bisel: 1.6, contorno: 0.5, metal: 0.3 })
}

/** O tablado, com a boca arredondada para o público e as luzes na beira. */
function porTablado(o: Obra, madeira: Cor, pano: Cor, n: number): void {
  const forma = uniao(caixa(-212, -116, 212, 78, 3), dentroDe(elipse(0, 20, 214, 98), caixa(-212, 40, 212, 122)))
  o.sombra(forma, 16)
  o.bloco(forma, 0, 14, mais(madeira, MADEIRA_ESCURA, 0.3), n, { camada: 1, bisel: 2.4, contorno: 0.56 })
  o.chapa({ b: forma.b, d: (x, y) => forma.d(x, y) + 7 }, 14.4, madeira, n + 1, { camada: 1, contorno: 0.44, pincel: juntos(emTabuas(17, 23, false, 150), (_x, y, s) => { s[3] += 0.12 - 0.26 * dentro(y + 70, 44) }) })
  o.bloco(beira(forma, 7, -1), 14, 16, pano, n + 2, { camada: 1, bisel: 2, contorno: 0.5, pincel: (_x, y, s) => { s[3] -= y < 0 ? 0.1 : 0 } })
  porLampadas(o, Array.from({ length: 13 }, (_, i): [number, number] => { const a = Math.PI * (0.14 + (0.72 * i) / 12); return [Math.cos(a) * 200, 20 + Math.sin(a) * 88] }), 3.8, 16, n + 10, 2)
}

/** O claro que as luzes jogam no tablado. */
const clarao = (o: Obra, x: number, y: number, rx: number, ry: number, z: number, n: number): void =>
  o.chapa(elipse(x, y, rx, ry), z, LAMPADA, n, { camada: 2, alfa: 0.2, contorno: 0, bisel: 0, suave: 16, pincel: (_x, _y, s) => { s[4] = 0.4 } })

function palco(jeito: JeitoDoPalco): VersaoDaMaquina {
  return PALCO.versao((o, _a, _b, { m, apagada }) => {
    porTablado(o, m.estrutura, m.pano, 2)
    if (jeito === 'concha') {
      // A concha: as costelas em leque, da boca larga para o fundo, e a beira dourada.
      const casca = dentroDe(menos(elipse(0, 34, 204, 150), elipse(0, 60, 158, 112)), caixa(-210, -120, 210, 34))
      porSombraEmCima(o.em(8, 14), casca, 16, 40, 2, 0.34)
      o.bloco(casca, 16, 46, CREME, 42, {
        camada: 3, bisel: 5, contorno: 0.54,
        pincel: (x, y, s, _z, topo) => {
          if (!topo) return
          const u = (Math.atan2(y - 40, x) / VOLTA) * 44
          if (naRepeticao(Math.floor(u), 2) === 0) puxar(s, 'classe' in m.pano ? m.pano.rgb : m.pano, 0.86)
          s[3] -= 0.2 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * 22 - 0.8, 1.4)
          s[3] += -0.1 * (x / 200) - 0.0014 * (y + 60)
        },
      })
      o.bloco(dentroDe(menos(elipse(0, 60, 163, 117), elipse(0, 60, 156, 110)), caixa(-210, -120, 210, 34)), 46, 50, OURO, 44, { camada: 3, bisel: 1.8, contorno: 0.52, metal: 0.34 })
      for (const l of [-1, 1]) o.bloco(elipse(l * 180, 34, 17, 17), 14, 52, OURO, 48 + l, { camada: 3, bisel: 4, contorno: 0.54, metal: 0.3 })
      if (apagada !== true) clarao(o, 0, 30, 120, 60, 14.8, 60)
      return
    }
    if (jeito === 'cortinaAberta') {
      if (apagada !== true) clarao(o, 0, 18, 128, 62, 14.8, 60)
      porCortina(o, -186, 186, -94, 8, 34, mais(m.pano, MADEIRA_ESCURA, 0.24), 30, 4)
      for (const l of [-1, 1] as const) {
        porCortinaRecolhida(o, l, 150, -98, 18, 36, mais(m.pano, MADEIRA_ESCURA, 0.12), 40 + l * 4, 4)
        porCortinaRecolhida(o, l, 186, -104, 58, 42, m.pano, 50 + l * 4, 5)
      }
    } else {
      porCortina(o, -200, 200, 34, 14, 40, m.pano, 30, 5, 21)
      for (const l of [-1, 1] as const) porCortinaRecolhida(o, l, 190, -104, 46, 42, mais(m.pano, MADEIRA_ESCURA, 0.12), 50 + l * 4, 5)
      o.bloco(barra(0, 18, 0, 52, 4), 50, 52, OURO, 60, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.3 })
    }
    // A moldura da boca de cena: a barra dourada do alto com a sanefa e os dois pilares.
    const y = jeito === 'cortinaAberta' ? 62 : 60
    porSombraEmCima(o.em(5, 9), caixa(-212, y - 5, 212, y + 5, 3), 20, 70, 5, 0.26)
    for (const l of [-1, 1]) {
      o.bloco(caixa(l * 204 - 13, y - 26, l * 204 + 13, y + 14, 5), 14, 62, CREME, 72 + l, { camada: 6, bisel: 3.4, contorno: 0.56 })
      o.bloco(caixa(l * 204 - 7, y - 20, l * 204 + 7, y + 8, 4), 62, 66, OURO, 76 + l, { camada: 6, bisel: 2.2, contorno: 0.5, metal: 0.34 })
    }
    o.bloco(caixa(-196, y - 6, 196, y + 6, 4), 56, 64, OURO, 80, { camada: 6, bisel: 3, contorno: 0.54, metal: 0.32, pincel: (x, _v, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(naRepeticao(x, 28) - 14) - 12.8, 1.2) } })
    o.bloco(anel(0, y, 21, 15, 13, 8), 64, 70, OURO, 84, { camada: 6, bisel: 2.4, contorno: 0.54, metal: 0.36 })
    o.bloco(elipse(0, y, 13, 8), 64, 68, m.pano, 86, { camada: 6, bisel: 2, contorno: 0.48 })
  })
}
export const palcoDeTeatro: VersoesDaMaquina = { cortinaAberta: palco('cortinaAberta'), cortinaFechada: palco('cortinaFechada'), concha: palco('concha') }

// ---------- as poltronas ----------

const POLTRONAS = naMedida(3, 1)
type JeitoDaPoltrona = 'veludo' | 'madeira' | 'gastas'
const LUGAR = 53
const RASGO: Rgb = [0xd8, 0xcc, 0xb0]

function poltronas(jeito: JeitoDaPoltrona): VersaoDaMaquina {
  return POLTRONAS.versao((o, _a, _b, { m }) => {
    const estado: Estado = jeito === 'gastas' ? 'gasta' : 'nova'
    const pano = estado === 'nova' ? m.pano : desbotada(m.pano, 0.4)
    const uso = usoDe(estado, 13)
    o.sombra(caixa(-80, -22, 80, 24, 4), 15)
    for (let i = 0; i < 3; i += 1) {
      const q = o.em((i - 1) * LUGAR, 0)
      const erguida = estado !== 'nova' && i === 1
      // O assento, o encosto em cima da beira sul e o capitonê.
      if (!erguida) {
        q.bloco(caixa(-20, -21, 20, 12, 6), 4, 11, jeito === 'madeira' ? mais(m.estrutura, CREME, 0.16) : pano, 10 + i * 12, {
          camada: 2, bisel: jeito === 'madeira' ? 2 : 4.4, contorno: 0.54,
          pincel: juntos(jeito === 'madeira' ? (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(naRepeticao(x, 8) - 4) - 3.2, 1) } : (x, y, s, _z, topo) => { if (topo) s[3] -= 0.2 * dentro(Math.hypot(Math.abs(x) - 8, y + 4) - 1.6, 1.8) }, uso),
        })
        if (jeito === 'madeira') q.bloco(caixa(-15, -17, 15, 7, 6), 11, 14, pano, 12 + i * 12, { camada: 2, bisel: 3.4, contorno: 0.5 })
      } else q.bloco(caixa(-20, 0, 20, 12, 4), 4, 24, mais(pano, MADEIRA_ESCURA, 0.24), 10 + i * 12, { camada: 2, bisel: 3, contorno: 0.54, pincel: uso })
      porSombraEmCima(q.em(-1, -4), caixa(-20, 6, 20, 14, 4), 11.4, 14 + i * 12, 2, 0.3)
      q.bloco(caixa(-21, 9, 21, 24, 7), 14, 34, jeito === 'madeira' ? m.estrutura : pano, 15 + i * 12, { camada: 3, bisel: 4.4, contorno: 0.56, pincel: juntos((x, _y, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(Math.abs(Math.abs(x) - 10) - 0.8, 1.4) }, uso) })
      if (estado !== 'nova' && i === 0) porRachadura(q, [[-9, -12], [2, -6], [-3, 1], [7, 5]], 11.4, 18, { camada: 2, r: 1.4, fundo: RASGO })
    }
    for (let i = 0; i < 4; i += 1) {
      const x = (i - 1.5) * LUGAR
      o.bloco(caixa(x - 5, -18, x + 5, 21, 4), 8, 22, m.estrutura, 60 + i * 3, { camada: 4, bisel: 2.6, contorno: 0.56, pincel: uso })
      o.bloco(elipse(x, -14, 5.6, 5.6), 20, 25, estado === 'nova' ? OURO : desbotada(OURO), 61 + i * 3, { camada: 4, bisel: 2.4, contorno: 0.5, metal: 0.3 })
    }
  })
}
export const poltronasDeTeatro: VersoesDaMaquina = { veludo: poltronas('veludo'), madeira: poltronas('madeira'), gastas: poltronas('gastas') }
