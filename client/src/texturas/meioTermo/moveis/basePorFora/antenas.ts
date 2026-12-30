/**
 * AS ANTENAS DE FORA (30/12/2026, base de transmissão): o mastro fino com os cabos esticados em três rumos, e as duas versões grandes de peças
 * que já existiam, a antena giratória Colossal e a torre de hastes Grande. As duas últimas moram aqui porque dividem a base de pedra com faixa.
 */
import type { Rgb } from '../../../ruido'
import { porPrato } from '../antenaGiratoria'
import { entre, naRepeticao, type Obra } from '../apoioDaLoja'
import { CHAPA, CHAPA_CLARA, COBRE, dentro, DO_PONTEIRO, LATAO, porBotao, porMostrador } from '../apoioDaTransmissao'
import { VOLTA } from '../basesNoCeu/apoio'
import type { Cor } from '../dirigiveis/apoio'
import { anel, caixa, capsula, cadeia, elipse, menos, uniao, type Ponto } from '../formas'
import { porTorreDeHastes } from '../torreDeHastes'
import {
  FULIGEM, juntos, naCupula, naMedida, porCanoFino, porRachadura, porRebites, rebitesEmRoda, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina,
} from '../vapor/apoio'
import { comTempo, CONCRETO, emSegmentos, faixaReta, FERRO, pendente, porTirante, VERMELHO } from './apoio'

type DoMastro = 'travessas' | 'hastes' | 'pratos' | 'torta'

const RUMOS = [Math.PI / 2, Math.PI / 2 + VOLTA / 3, Math.PI / 2 - VOLTA / 3] as const
const LONGE = 126
const ALTO_DO_MASTRO = 100

/** A âncora do cabo: o bloco de concreto com o esticador. */
function porAncora(o: Obra, a: number, solta: boolean, n: number): Ponto {
  const [x, y] = [Math.cos(a) * LONGE, Math.sin(a) * LONGE]
  const q = o.em(x, y, a + (solta ? 0.5 : 0))
  o.sombra(elipse(x, y, 10, 10), 5)
  q.bloco(caixa(-10, -9, 10, 9, 2), 0, 6, CONCRETO, n, { bisel: 1.8, contorno: 0.5, pincel: comTempo(0.4, n) })
  q.bloco(anel(-3, 0, 5, 5, 2.4, 2.4), 6, 8, FERRO, n + 1, { camada: 2, bisel: 1, contorno: 0.5, metal: 0.3 })
  return [x - Math.cos(a) * 5, y - Math.sin(a) * 5]
}

/** O braço do mastro: a verga pintada em segmentos, com o isolador de latão em cada ponta. */
function porVerga(o: Obra, cx: number, cy: number, ang: number, meia: number, z: number, corpo: Cor, faixa: Cor, n: number): void {
  const q = o.em(cx, cy, ang)
  q.bloco(caixa(-meia, -3.4, meia, 3.4, 1.4), z, z + 3.4, corpo, n, { camada: 5, bisel: 1.6, contorno: 0.52, pincel: emSegmentos(17, faixa) })
  for (const [i, x] of [-meia, meia].entries()) q.bloco(elipse(x, 0, 4.6, 4.6), z + 1, z + 6, LATAO, n + 1 + i, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.38 })
}

function mastro(feitio: DoMastro): VersaoDaMaquina {
  const torta = feitio === 'torta'
  return naMedida(5, 5).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    /** Onde o alto do mastro cai: a torta pende para a direita e para cima. */
    const topo: Ponto = torta ? [44, -26] : [0, 0]
    const em = (z: number): Ponto => [(topo[0] * z) / ALTO_DO_MASTRO, (topo[1] * z) / ALTO_DO_MASTRO]
    const ancoras = RUMOS.map((a, i) => porAncora(o, a, torta && i === 1, 10 + i * 4))
    // A sapata, a casinha dos aparelhos e o cabo que liga os dois.
    o.sombra(caixa(-26, -26, 26, 26, 4), 6)
    o.bloco(caixa(-26, -26, 26, 26, 4), 0, 6, CONCRETO, 24, { bisel: 2, contorno: 0.5, pincel: comTempo(0.4, 24) })
    porRebites(o, uniao(rebitesNaReta([-21, -21], [21, -21], 3, 2), rebitesNaReta([-21, 21], [21, 21], 3, 2)), 6, FERRO, 26, 2)
    o.bloco(cadeia([[-52, 44], [-36, 40], [-22, 18]], 2.4), 0.4, 3, FULIGEM, 28, { camada: 1, contorno: 0.44 })
    o.sombra(caixa(-74, 34, -44, 56, 2), 20)
    o.bloco(caixa(-74, 34, -44, 56, 2), 0, 22, corpo, 30, { camada: 2, bisel: 2, contorno: 0.52, pincel: juntos((x, _y, s, _z, alto) => { if (alto && naRepeticao(x, 5) < 1.4) s[3] -= 0.18 }, comTempo(torta ? 0.8 : 0.3, 30)) })
    o.bloco(caixa(-75, 41, -43, 49, 1), 21, 23, faixa, 32, { camada: 2, bisel: 0.9, contorno: 0.44 })
    // A treliça, um quadro a cada tanto, afinando de leve para o alto.
    for (let z = 6; z <= ALTO_DO_MASTRO; z += 4) {
      const [x, y] = em(z)
      const lado = 11 - (z / ALTO_DO_MASTRO) * 3
      o.em(x, y).chapa(menos(caixa(-lado, -lado, lado, lado, 1), caixa(-lado + 3, -lado + 3, lado - 3, lado - 3, 0.6)), z, Math.floor(z / 14) % 2 === 0 ? corpo : faixa, 34 + z, { camada: 3, contorno: 0.46 })
      if (z % 12 === 6) o.em(x, y, z % 24 === 6 ? Math.PI / 4 : -Math.PI / 4).chapa(caixa(-lado * 1.2, -1.2, lado * 1.2, 1.2), z + 1, FERRO, 60 + z, { camada: 3, contorno: 0.36 })
    }
    // Os cabos: dois de cada rumo, da âncora ao meio e ao alto do mastro.
    for (const [i, p] of ancoras.entries()) {
      if (torta && i === 1) {
        o.chapa(cadeia([...pendente(p, [-46, -14], 22), ...pendente([-46, -14], [-6, -40], -14)], 1.2), 1, [0x6e, 0x72, 0x76], 80, { camada: 1, contorno: 0.36 })
        continue
      }
      const [de, meio] = [em(ALTO_DO_MASTRO - 6), em(56)]
      const lado = [-Math.sin(RUMOS[i]) * 3.4, Math.cos(RUMOS[i]) * 3.4] as const
      porTirante(o, [p[0] + lado[0], p[1] + lado[1]], [de[0] + lado[0], de[1] + lado[1]], ALTO_DO_MASTRO - 6, 82 + i * 2, 4)
      porTirante(o, [p[0] - lado[0], p[1] - lado[1]], [meio[0] - lado[0], meio[1] - lado[1]], 58, 83 + i * 2, 4)
    }
    const [tx, ty] = topo
    const z = ALTO_DO_MASTRO
    if (feitio === 'hastes') {
      // A haste comprida com as varetas em escada, cada uma menor que a de trás.
      const q = o.em(tx, ty, -0.5)
      q.bloco(caixa(-78, -3, 98, 3, 1.4), z - 6, z - 2, corpo, 100, { camada: 5, bisel: 1.4, contorno: 0.52, pincel: emSegmentos(22, faixa) })
      for (let i = 0; i < 8; i += 1) {
        const [x, meia] = [-72 + i * 23.5, 52 - i * 4.6]
        q.bloco(capsula(x, -meia, x, meia, 2), z - 2, z + 1, i === 0 ? COBRE : CHAPA_CLARA, 104 + i, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.3 })
      }
      q.bloco(caixa(-6, -8, 12, 8, 2), z - 2, z + 5, faixa, 116, { camada: 6, bisel: 1.6, contorno: 0.5 })
    } else if (feitio === 'pratos') {
      for (const [i, a] of [0.35, 0.35 + VOLTA / 3, 0.35 - VOLTA / 3].entries()) {
        const q = o.em(tx, ty, a)
        const zi = z - 8 - i * 14
        q.bloco(caixa(6, -4, 26, 4, 1), zi, zi + 5, FERRO, 100 + i * 6, { camada: 4 - (i > 0 ? 1 : 0), contorno: 0.46 })
        // O tambor virado para fora: o fundo escuro, o aro na faixa e a tampa clara abaulada.
        q.bloco(caixa(22, -29, 34, 29, 4), zi - 6, zi + 10, faixa, 102 + i * 6, { camada: 4, bisel: 2, contorno: 0.54 })
        q.bloco(uniao(caixa(33, -27, 38, 27, 2), elipse(37, 0, 12, 27)), zi - 5, zi + 10, corpo, 104 + i * 6, { camada: 4, bisel: 3, contorno: 0.54, pincel: naCupula(36, 0, 18, 30, undefined, 0.4, 40) })
      }
      o.bloco(elipse(tx, ty, 13, 13), z - 4, z + 2, faixa, 124, { camada: 5, bisel: 2, contorno: 0.52 })
    } else {
      // As duas vergas em cruz, com os fios esticados de ponta a ponta em três voltas.
      const cruz = torta ? 0.5 : 0.24
      const pontas = (meia: number): Ponto[] => [0, 1, 2, 3].map((i): Ponto => [tx + Math.cos(cruz + (i * Math.PI) / 2) * meia, ty + Math.sin(cruz + (i * Math.PI) / 2) * meia])
      for (const [i, meia] of [36, 60, 84].entries()) {
        const p = pontas(meia)
        const fios: Ponto[] = torta && i === 2 ? [p[0], p[1], p[2]] : [...p, p[0]]
        o.chapa(cadeia(fios, 1), z - 1 + i * 0.3, COBRE, 100 + i, { camada: 5, contorno: 0.34 })
      }
      porVerga(o, tx, ty, cruz, 86, z - 4, corpo, faixa, 104)
      if (torta) {
        porVerga(o, tx + Math.cos(cruz + 1.57) * 34, ty + Math.sin(cruz + 1.57) * 34, cruz + 1.57, 40, z - 5, corpo, faixa, 108)
        o.sombra(capsula(8, 78, 50, 98, 4), 4)
        porVerga(o, 34, 92, 0.44, 24, 1, corpo, faixa, 112)
      } else porVerga(o, tx, ty, cruz + Math.PI / 2, 86, z, corpo, faixa, 108)
    }
    if (torta) porRachadura(o, [[-20, 8], [-10, 12], [-4, 4], [12, 10]], 6, 120, { camada: 2 })
    // A luz do alto.
    o.bloco(elipse(tx, ty, 8.4, 8.4), z + 2, z + 6, FERRO, 126, { camada: 6, bisel: 1.6, contorno: 0.5 })
    o.bloco(elipse(tx, ty, 5.4, 5.4), z + 6, z + 12, VERMELHO, 128, { camada: 7, bisel: 2.4, contorno: 0.5 })
    o.chapa(elipse(tx - 1.7, ty - 1.7, 1.7, 1.7), z + 12.4, [0xff, 0xd8, 0xc4], 130, { camada: 7, contorno: 0, alfa: 0.8 })
  })
}
export const antenaMastro: VersoesDaMaquina = { comTravessas: mastro('travessas'), comHastes: mastro('hastes'), comPratos: mastro('pratos'), torta: mastro('torta') }

// ---------- a antena giratória Colossal ----------

/** Pedra clara e azul da casa: a antena giratória não tem cor à escolha, então estas são fixas. */
const PEDRA_CLARA: Rgb = [0xd8, 0xd6, 0xcc]
const AZUL: Rgb = [0x5c, 0x7c, 0xa0]
const Z_DO_PRATO = 78
const T_DO_PRATO = 1.96

const colossal = naMedida(6, 6)
/** O garfo que segura o prato: a mesa redonda e os dois braços de latão. Gira junto com ele. */
function porGarfo(o: Obra): void {
  o.bloco(elipse(0, 0, 62, 62), 44, 52, CHAPA, 1, { camada: 4, bisel: 2.4, contorno: 0.52, metal: 0.2, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(2.6 - Math.abs(naRepeticao(Math.hypot(x, y), 11) - 5.5), 1) } })
  for (const [i, y] of [-1, 1].entries()) o.bloco(caixa(-26, y * 116 - 13, 34, y * 116 + 13, 5), 48, Z_DO_PRATO + 4, LATAO, 4 + i, { camada: 4, bisel: 2.6, contorno: 0.52, metal: 0.3 })
  o.bloco(uniao(caixa(-20, -116, 12, -52, 3), caixa(-20, 52, 12, 116, 3)), 48, 60, LATAO, 8, { camada: 4, bisel: 2.4, contorno: 0.5, metal: 0.3 })
}

export const antenaColossal: VersaoDaMaquina = colossal.versao((o) => {
  const casa = caixa(-160, -160, 160, 160, 12)
  o.sombra(casa, 40)
  o.sombra(elipse(0, 0, 132, 146), Z_DO_PRATO, 0.22, true)
  // A casa de máquinas: a laje do telhado com a faixa em volta, os respiros, o alçapão e os canos.
  o.bloco(casa, 0, 36, PEDRA_CLARA, 20, {
    camada: 1, bisel: 3, contorno: 0.54, frente: 0.95,
    pincel: juntos((x, y, s, z, topo) => {
      const d = Math.max(Math.abs(x), Math.abs(y))
      if (topo) {
        s[3] -= 0.13 * dentro(Math.min(26 - Math.abs(naRepeticao(x, 52) - 26), 26 - Math.abs(naRepeticao(y, 52) - 26)) - 0.6, 1)
        const q = dentro(Math.abs(d - 145) - 6, 1.2) * 0.92
        s[0] += (AZUL[0] - s[0]) * q
        s[1] += (AZUL[1] - s[1]) * q
        s[2] += (AZUL[2] - s[2]) * q
      } else if (entre(z, 16, 27)) { s[0] = AZUL[0]; s[1] = AZUL[1]; s[2] = AZUL[2] }
    }, comTempo(0.35, 21)),
  })
  for (const [i, [x, y]] of ([[-114, -118], [112, 116]] as const).entries()) {
    o.bloco(caixa(x - 20, y - 15, x + 20, y + 15, 3), 36, 45, CHAPA_CLARA, 26 + i * 3, { camada: 2, bisel: 1.8, contorno: 0.5, pincel: (px, _py, s, _z, topo) => { if (topo && naRepeticao(px, 6) < 2.4) s[3] -= 0.3 } })
  }
  o.bloco(caixa(94, -134, 132, -98, 2), 36, 40, CHAPA, 34, { camada: 2, bisel: 1.6, contorno: 0.5 })
  o.bloco(capsula(106, -116, 120, -116, 2), 40, 42.4, LATAO, 36, { camada: 2, contorno: 0.46, metal: 0.34 })
  porCanoFino(o, [[-130, 60], [-130, 118], [-70, 130]], 6, 36, COBRE, 38, { camada: 2 })
  porCanoFino(o, [[-116, 40], [-116, 104], [-60, 114]], 4, 36, LATAO, 42, { camada: 2 })
  porMostrador(o, -128, 20, 11, 42, 46, { camada: 3 })
  porBotao(o, 128, 60, 9, 36, 50, 0.6, DO_PONTEIRO, 3)
  // A coroa de girar, parafusada no telhado.
  o.bloco(elipse(0, 0, 78, 78), 36, 44, CHAPA_CLARA, 54, { camada: 3, bisel: 2.4, contorno: 0.52, metal: 0.2 })
  porRebites(o, rebitesEmRoda(0, 0, 71, 24, 2.2), 44, FERRO, 56, 3)
}, { pecas: [{ desenhar: (o) => { porGarfo(o); porPrato(o, Z_DO_PRATO, { t: T_DO_PRATO, nervuras: 24 }) }, animacao: colossal.gira(0, 0, 36) }] })

// ---------- a torre de hastes Grande ----------

/** A mesma torre da peça de sempre, crescida, no pátio dela: a base de pedra com a faixa, os quatro cabos e o armário. */
export const torreDeHastesGrande: VersaoDaMaquina = naMedida(6, 6).versao((o) => {
  const pe = caixa(-112, -112, 112, 112, 10)
  o.sombra(pe, 8)
  o.bloco(pe, 0, 8, PEDRA_CLARA, 1, {
    bisel: 2.8, contorno: 0.52,
    pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= 0.13 * dentro(Math.min(22 - Math.abs(naRepeticao(x, 44) - 22), 22 - Math.abs(naRepeticao(y, 44) - 22)) - 0.6, 1) }, comTempo(0.35, 2)),
  })
  o.chapa(menos(caixa(-104, -104, 104, 104, 7), caixa(-93, -93, 93, 93, 5)), 8.4, AZUL, 3, { camada: 1, contorno: 0.34, pincel: comTempo(0.3, 4) })
  o.bloco(caixa(-40, 72, 6, 90, 2), 8, 30, CHAPA_CLARA, 5, { camada: 2, bisel: 1.8, contorno: 0.5, pincel: faixaReta(3, AZUL) })
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
    const [x, y] = [sx * 146, sy * 146]
    o.sombra(elipse(x, y, 11, 11), 6)
    o.em(x, y, Math.PI / 4).bloco(caixa(-10, -10, 10, 10, 2), 0, 7, CONCRETO, 7 + i, { bisel: 2, contorno: 0.5, pincel: comTempo(0.4, 7 + i) })
    porTirante(o, [x - sx * 4, y - sy * 4], [sx * 24, sy * 24], 80, 12 + i, 2, 1.3)
  }
  porTorreDeHastes(o.em(0, 0, 0.12), { ferro: [0x74, 0x80, 0x88], haste: CHAPA_CLARA, miolo: LATAO, cresce: 1.42 })
})
