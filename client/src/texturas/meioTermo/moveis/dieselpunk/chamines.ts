/**
 * AS CHAMINÉS E AS TORRES DO DIESELPUNK (31/12/2026), vistas de cima: a chaminé de fábrica de tijolo, com as cintas de aço que vão fechando até
 * a boca, e a torre de resfriamento de concreto, larga embaixo, apertada na garganta e aberta em cima.
 *
 * De cima o que diz a altura é a sequência de anéis: cada degrau é mais claro do lado da luz e joga sombra no de baixo.
 */
import { passoSuave } from '../../../ruido'
import { ACO, naRepeticao } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import { anel, caixa, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, rebitesEmRoda, type Desenho, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, CONCRETO_SUJO, encardido, noConcreto, noConeAlto, porCacos, porFarol, porRombo, sujo, tijolosEmRoda } from './apoio'

const emOito = (r: number): Forma => poligono(Array.from({ length: 8 }, (_nada, i): Ponto => [Math.cos(((i + 0.5) / 8) * VOLTA) * r, Math.sin(((i + 0.5) / 8) * VOLTA) * r]))

interface DaChamine { readonly r: number; readonly degraus: number; readonly alto: number; readonly galeria?: true }

/** A mordida no alto da quebrada: some um gomo da boca e o de baixo aparece. */
const MORDIDA: Forma = poligono([[0, 0], [70, -34], [74, 40], [30, 66]])

const chamine = ({ r, degraus, alto, galeria }: DaChamine, estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const quebrada = estado === 'quebrada'
  o.sombra(emOito(r), 12)
  o.bloco(emOito(r), 0, 9, CONCRETO_SUJO, 1, { camada: 1, bisel: 2.4, contorno: 0.46, pincel: noConcreto(estado, 1) })
  // A sombra comprida da chaminé, que diz a altura dela.
  o.sombra(elipse(0, 0, r * 0.8, r * 0.8), alto, 0.24, true)
  const [fora, boca] = [r * 0.84, r * 0.4]
  for (let i = 0; i < degraus; i += 1) {
    const raio = fora - ((fora - boca) * i) / degraus
    const [z0, z1] = [9 + (alto * i) / degraus, 9 + (alto * (i + 1)) / degraus]
    const falta = quebrada && i >= degraus - 2
    const forma = falta ? menos(elipse(0, 0, raio, raio), MORDIDA) : elipse(0, 0, raio, raio)
    o.bloco(forma, z0, z1, m.corpo, 10 + i * 4, { camada: 2 + i, bisel: 1.6, contorno: 0.44, pincel: juntos(tijolosEmRoda(raio, 6.4, 15, i), noConeAlto(raio, 0.42), sujo(estado, 3 + i), (x, y, s) => { puxar(s, FULIGEM, 0.5 * passoSuave(boca + 13, boca, Math.hypot(x, y))) }) })
    // A cinta de aço que abraça cada degrau.
    const cinta = anel(0, 0, raio + 0.4, raio + 0.4, raio - 1.8, raio - 1.8)
    if (!falta) o.bloco(cinta, z1 - 4, z1 + 0.6, m.friso, 12 + i * 4, { camada: 2 + i, bisel: 0.7, contorno: 0.36, metal: 0.3, pincel: noConeAlto(raio, 0.2) })
  }
  const topo = 9 + alto
  const camada = 3 + degraus
  if (galeria === true) {
    // A passarela em volta, com o piso vazado e as duas luzes de aviso.
    const g = boca + 11
    o.bloco(anel(0, 0, g, g, boca + 1, boca + 1), topo - 14, topo - 12, m.friso, 60, { camada, bisel: 0.8, contorno: 0.46, metal: 0.24, pincel: (x, y, s) => { const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 48, 1); s[3] -= 0.2 * dentro(Math.abs(u - 0.5) - 0.2, 0.08) } })
    o.bloco(anel(0, 0, g + 1, g + 1, g - 1.2, g - 1.2), topo - 12, topo - 5, m.friso, 61, { camada, bisel: 0.6, contorno: 0.44, metal: 0.36 })
    for (const [i, x] of [-g, g].entries()) porFarol(o, x, 0, 4, topo - 6, 64 + i * 2, camada, estado === 'nova', [0xd8, 0x6a, 0x58])
  }
  const labio = quebrada ? menos(elipse(0, 0, boca + 4, boca + 4), MORDIDA) : elipse(0, 0, boca + 4, boca + 4)
  o.bloco(labio, topo - 3, topo + 3, m.corpo, 70, { camada, bisel: 2, contorno: 0.5, pincel: juntos(tijolosEmRoda(boca + 4, 7, 11, 9), (_x, _y, s) => { puxar(s, FULIGEM, 0.42) }) })
  o.chapa(elipse(0, 0, boca - 3, boca - 3), topo + 3.2, [0x26, 0x22, 0x21], 72, { camada, contorno: 0.5, pincel: (x, y, s) => { s[3] += (0.22 * (x + y)) / boca } })
  // A escada de marinheiro, encostada embaixo à direita.
  for (let i = 0; i < 6; i += 1) { const q = o.em(0, 0, 0.95); const x = fora - 5 - i * ((fora - boca - 6) / 6); q.bloco(caixa(x - 1, -5, x + 1, 5, 0.6), 12 + (alto * i) / 7, 14 + (alto * i) / 7, ACO, 80 + i, { camada: 2 + Math.floor((i * degraus) / 6), bisel: 0.6, contorno: 0.44, metal: 0.3 }) }
  if (quebrada) {
    porCacos(o, [[r * 0.72, r * 0.5], [r * 0.86, r * 0.1], [r * 0.52, r * 0.82], [r * 0.9, -r * 0.3], [-r * 0.5, r * 0.86]], m.corpo, 90, camada + 1, r * 0.12)
    porRachadura(o, [[-fora + 4, -8], [-fora + 14, -2], [-fora + 20, -12], [-boca - 4, -4]], topo, 98, { camada: camada + 1 })
  }
}

const daChamine = (lado: number, feitio: DaChamine, estado: Estado): VersaoDaMaquina => naMedida(lado, lado).versao(chamine(feitio, estado), estado === 'quebrada' ? {} : { vapor: { x: 0, y: 0, fumaca: 'escura' } })

export const chamineDeFabrica: VersoesDaMaquina = {
  media: daChamine(2.6, { r: 70, degraus: 3, alto: 62 }, 'nova'),
  baixa: daChamine(2, { r: 54, degraus: 2, alto: 40 }, 'gasta'),
  alta: daChamine(3.4, { r: 92, degraus: 4, alto: 96, galeria: true }, 'nova'),
  quebrada: daChamine(2.6, { r: 70, degraus: 3, alto: 50 }, 'quebrada'),
}

// ---------- a torre de concreto ----------

const TORRE = naMedida(7, 7)
const RACHA_DA_TORRE: Forma = poligono([[96, 60], [200, 40], [190, 160], [70, 190]])

const torreDeConcreto = (estado: Estado): Desenho => (o) => {
  const quebrada = estado === 'quebrada'
  const [pe, garganta, boca] = [186, 112, 124]
  o.sombra(elipse(0, 0, 190, 190), 20)
  // A bacia de água embaixo e os pés cruzados por onde o ar entra.
  o.bloco(anel(0, 0, 192, 192, 168, 168), 0, 5, CONCRETO_SUJO, 1, { camada: 1, bisel: 2, contorno: 0.44, pincel: noConcreto(estado, 2) })
  o.chapa(anel(0, 0, 186, 186, 150, 150), 5.2, [0x3c, 0x46, 0x46], 2, { camada: 1, contorno: 0.4 })
  for (let i = 0; i < 28; i += 1) {
    const q = o.em(0, 0, (i / 28) * VOLTA)
    for (const lado of [-1, 1]) q.bloco(poligono([[186, lado * 15 - 2.4], [162, -lado * 5 - 2.4], [162, -lado * 5 + 2.4], [186, lado * 15 + 2.4]]), 5, 14, CONCRETO_SUJO, 4 + i, { camada: 2, bisel: 1, contorno: 0.44 })
  }
  o.sombra(elipse(0, 0, pe - 12, pe - 12), 60, 0.22, true)
  const casca = quebrada ? menos(elipse(0, 0, pe - 10, pe - 10), RACHA_DA_TORRE) : elipse(0, 0, pe - 10, pe - 10)
  o.bloco(casca, 14, 50, CONCRETO_SUJO, 40, {
    camada: 3, bisel: 3, contorno: 0.46,
    pincel: juntos(noConeAlto(pe, 0.46), encardido(estado === 'nova' ? 0.05 : 0.5, 40), (x, y, s, _z, topo) => {
      if (!topo) return
      const d = Math.hypot(x, y)
      // As nervuras de cima a baixo, e o escorrido escuro que desce da boca.
      const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 56, 1)
      s[3] -= 0.1 * dentro(Math.abs(u - 0.5) - 0.1, 0.06)
      s[3] -= 0.16 * passoSuave(garganta + 26, garganta, d)
      s[3] -= 0.06 * dentro(naRepeticao(d, 17) - 1, 1)
      puxar(s, FULIGEM, 0.34 * passoSuave(0.62, 1, Math.sin(Math.atan2(y, x) * 9 + Math.sin(Math.atan2(y, x) * 4) * 2)) * passoSuave(pe, garganta, d))
    }),
  })
  // A boca abre de novo por cima da garganta: o anel claro, com a passarela, joga sombra na casca.
  o.sombra(elipse(0, 0, boca, boca), 14, 0.3, true)
  const labio = anel(0, 0, boca, boca, boca - 12, boca - 12)
  o.bloco(quebrada ? menos(labio, RACHA_DA_TORRE) : labio, 50, 74, CONCRETO_SUJO, 44, { camada: 5, bisel: 2.6, contorno: 0.5, pincel: juntos(noConeAlto(boca, 0.24), noConcreto(estado, 6)) })
  o.chapa(elipse(0, 0, boca - 12, boca - 12), 51, [0x4e, 0x52, 0x50], 46, {
    camada: 5, contorno: 0.5,
    pincel: (x, y, s) => {
      const d = Math.hypot(x, y) / (boca - 12)
      // Por dentro a luz bate do lado de lá: escuro em cima à esquerda, claro embaixo à direita.
      s[3] += 0.3 * ((x + y) / (boca * 1.4)) * passoSuave(0.3, 1, d) - 0.36 * passoSuave(0.9, 0.2, d)
      s[3] += 0.07 * dentro(Math.abs(naRepeticao(x, 15) - 7.5) - 1.4, 1) * passoSuave(0.86, 0.7, d)
    },
  })
  if (estado === 'nova') for (const [i, a] of [0.4, 2.5, 4.6].entries()) porFarol(o, Math.cos(a) * (boca - 6), Math.sin(a) * (boca - 6), 5, 74, 50 + i * 2, 6, true, [0xd8, 0x6a, 0x58])
  if (!quebrada) return
  porRachadura(o, [[-60, -150], [-50, -132], [-66, -118], [-48, -104]], 60, 60, { camada: 6, r: 2.4 })
  porRachadura(o, [[60, 176], [74, 150], [64, 128], [82, 104]], 60, 64, { camada: 6, r: 2.4 })
  porRombo(o, -118, 62, 15, 50, 68, 6, CONCRETO_SUJO)
  porCacos(o, [[150, 90], [120, 140], [168, 128], [96, 170], [176, 70], [140, 170], [112, 104], [152, 150]], CONCRETO_SUJO, 72, 6, 13)
  porRebites(o, rebitesEmRoda(0, 0, boca - 6, 20, 1.6), 74, ACO_ESCURO, 90, 6)
}

/** As duas versões que a torre de antes ganhou. */
export const torresDeConcreto: VersoesDaMaquina = {
  deConcreto: TORRE.versao(torreDeConcreto('nova'), { vapor: { x: 0, y: 0 } }),
  rachada: TORRE.versao(torreDeConcreto('quebrada')),
}
