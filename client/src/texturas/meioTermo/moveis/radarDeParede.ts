/**
 * RADAR DE PAREDE (29/12/2026): o painel inclinado de quem olha de frente, como o mapa pregado e a pintura: a tela redonda azul-funda com a
 * quadrícula e os círculos, a moldura de latão com as marcas de grau, os mostradores nos cantos e a plaqueta embaixo, onde cai o nome que
 * o mestre escreve (`lib/mobilia/letreiros.ts`).
 *
 * O PONTEIRO E OS PONTOS NÃO ESTÃO AQUI: são da luz do objeto (`lib/mobilia/luzesDosModernos.ts`, `radarDeParede`), no meio e no raio de
 * `TELA_DO_RADAR`. Desligado, fica só esta tela escura. Mudou um, mude o outro.
 *
 * O grande é o mesmo desenho, uma vez e meia. Material: nenhum. Os outros moram em `versoes/radarDeParedeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { entre, naRepeticao, tinta, type Obra, type Pincel } from './apoioDaLoja'
import { aro, dentro, DE_LATAO, LATAO_FUNDO, MARINHO, porBotao, porChaves, porMostrador, puxar } from './apoioDaTransmissao'
import { caixa, elipse } from './formas'

/** O meio e o raio da tela redonda, na régua do desenho. */
export const TELA_DO_RADAR = { x: 0, y: -6.6, raio: 30 } as const
const VIDRO_DO_RADAR: Rgb = [0x3c, 0x54, 0x6a]
const LINHA: Rgb = [0x86, 0xb4, 0xac]

/** A quadrícula, os círculos de distância e a cruz. */
const pincelDaTela: Pincel = (x, y, s) => {
  const [dx, dy] = [x - TELA_DO_RADAR.x, y - TELA_DO_RADAR.y]
  const d = Math.hypot(dx, dy)
  puxar(s, LINHA, dentro(Math.min(Math.abs(naRepeticao(dx + 3.75, 7.5) - 3.75), Math.abs(naRepeticao(dy + 3.75, 7.5) - 3.75)) - 0.3) * 0.2)
  puxar(s, LINHA, dentro(Math.abs(naRepeticao(d + 5, 10) - 5) - 0.4) * 0.5)
  puxar(s, LINHA, dentro(Math.min(Math.abs(dx), Math.abs(dy)) - 0.4) * 0.45)
  s[3] -= Math.max(0, d / TELA_DO_RADAR.raio - 0.7) * 0.4
  if (entre(dx + dy * 0.8, -26, -20)) s[3] += 0.07
}

export function porRadar(o: Obra, daTela?: (o: Obra) => void): void {
  const { x, y, raio } = TELA_DO_RADAR
  o.sombra(caixa(-54.6, -43.4, 54.6, 43.4, 7), 8)
  o.bloco(caixa(-54.6, -43.4, 54.6, 43.4, 7), 0, 3, DE_LATAO, 1, { bisel: 2.4, contorno: 0.46 })
  o.chapa(caixa(-51, -39.8, 51, 39.8, 5), 3.2, MARINHO, 2, {
    camada: 2, contorno: 0.36,
    pincel: (px, py, s) => {
      s[3] += 0.08 - (py + 40) * 0.0016
      // Os respiros dos dois lados da tela.
      if (Math.abs(px) > 40 && Math.abs(px) < 48 && entre(py, -34, -8) && naRepeticao(py, 4) < 1.4) s[3] -= 0.26
    },
  })
  for (const [i, [px, py]] of ([[-48, -36.8], [48, -36.8], [-48, 36.8], [48, 36.8]] as const).entries()) o.bloco(elipse(px, py, 1.7, 1.7), 3, 4.4, DE_LATAO, 4 + i, { camada: 3 })
  // A moldura redonda, com uma marca a cada dez graus.
  o.bloco(elipse(x, y, raio + 5.6, raio + 5.6), 3, 6, DE_LATAO, 10, {
    camada: 3, bisel: 1.8, contorno: 0.46,
    pincel: (px, py, s, _z, topo) => {
      const d = Math.hypot(px - x, py - y)
      if (!topo || !entre(d, raio + 1, raio + 4)) return
      const marca = Math.abs(naRepeticao(Math.atan2(py - y, px - x) + Math.PI / 36, Math.PI / 18) - Math.PI / 36) * d
      puxar(s, GRAFITE, dentro(marca - 0.45) * 0.7)
    },
  })
  o.chapa(elipse(x, y, raio, raio), 6.2, VIDRO_DO_RADAR, 12, { camada: 4, contorno: 0.4, pincel: pincelDaTela })
  o.chapa(elipse(x, y, 1.4, 1.4), 6.6, LINHA, 13, { camada: 5, contorno: 0 })
  daTela?.(o)
  porMostrador(o, -42.4, 24, 6.2, 3.4, 20, { rumo: -1.1, camada: 3 })
  porMostrador(o, 42.4, 24, 6.2, 3.4, 23, { rumo: -2, camada: 3 })
  porBotao(o, -42.6, 6.4, 3.8, 3.4, 26, -1.2, LATAO_FUNDO, 3)
  porBotao(o, 42.6, 6.4, 3.8, 3.4, 27, -0.4, LATAO_FUNDO, 3)
  // A plaqueta do nome, e as chaves dos lados dela.
  o.bloco(caixa(-26, 29.4, 26, 38.4, 1.4), 3.4, 4.6, DE_LATAO, 30, { camada: 3, contorno: 0.42 })
  o.chapa(caixa(-24.4, 30.8, 24.4, 37, 0.8), 4.8, GRAFITE, 31, { camada: 4, contorno: 0.24 })
  porChaves(o, [-48.6, -33.6], 35.4, 3.6, 34, { camada: 3 })
  porChaves(o, [33.6, 48.6], 35.4, 3.6, 36, { camada: 3 })
}

/** A tela trincada, com o miolo furado e os cacos claros nas pontas do trinco. */
export function porTrincos(o: Obra): void {
  const { x, y, raio } = TELA_DO_RADAR
  o.chapa(elipse(x, y, raio - 0.6, raio - 0.6), 6.5, [0x46, 0x50, 0x58], 60, {
    camada: 6, contorno: 0,
    pincel: (px, py, s) => {
      const [dx, dy] = [px - 7, py + 11]
      const [d, ang] = [Math.hypot(dx, dy), Math.atan2(dy, dx)]
      const torto = ang + Math.sin(d * 0.34) * 0.12
      const raioDoTrinco = Math.abs(naRepeticao(torto * 1.6, 1) - 0.5) * d * 0.62
      const volta = Math.abs(d - 11 - Math.sin(ang * 5) * 2.4)
      const nele = Math.max(dentro(raioDoTrinco - 0.32), dentro(volta - 0.4) * 0.8)
      s[5] = Math.min(1, 0.5 + nele)
      tinta(s, [0x40, 0x4c, 0x56])
      puxar(s, [0xc0, 0xcc, 0xca], nele)
      if (d < 5.4 + Math.sin(ang * 4) * 1.4) { tinta(s, [0x38, 0x3a, 0x3c]); s[5] = 1 }
    },
  })
  o.chapa(aro(x, y, raio, 1), 6.8, GRAFITE, 61, { camada: 6, contorno: 0 })
}

export const montarRadarDeParede = naPegada(2, 1.6, (o) => porRadar(o))
