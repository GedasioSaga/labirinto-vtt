/**
 * COGUMELO GIGANTE visto de cima (29/12/2026): o chapéu de casa e meia, com as pintas claras e a aba que brilha, e os filhotes no pé dele.
 * As outras cores e o cortado moram em `versoes/cogumeloGiganteVersoes.ts`. O brilho tem chave e força na ficha. Material: nenhum.
 */
import { misturar } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao } from './apoioDaLoja'
import { dentro, puxar } from './apoioDaTransmissao'
import { OSSO, porCogumelo, roida, type CorQueBrilha } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { elipse } from './formas'
import { ruido } from './motor'
import { AZUL_DA_GRUTA } from './oQueNasceNaCaverna'
import { quartosDoGiro } from './pipaDeitada'

export const cogumeloGiganteDe = (cores: CorQueBrilha): MontarMovel => naPegada(2, 2, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  porCogumelo(o, q, { x: -38, y: 31, raio: 13, alto: 22, pintas: 5 }, cores, 30, 1)
  porCogumelo(o, q, { x: 39, y: 36, raio: 10.5, alto: 17, pintas: 4 }, cores, 34, 1)
  porCogumelo(o, q, { x: -2, y: -5, raio: 42, alto: 64, pe: [4, 7], pintas: 13 }, cores, 20, 3)
  porCogumelo(o, q, { x: 25, y: 43, raio: 6.6, alto: 11, pintas: 3 }, cores, 38, 1)
})

export const montarCogumeloGigante = cogumeloGiganteDe(AZUL_DA_GRUTA)

/** O cortado: o toco do pé com os anéis e o chapéu virado no chão, com as lâminas para cima. */
export const montarCogumeloCortado = naPegada(2, 2, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const cores = AZUL_DA_GRUTA
  const [tx, ty] = [-28, -24]
  o.sombra(elipse(tx, ty, 16, 16), 14)
  o.bloco(roida(elipse(tx, ty, 16, 15.4), 0.8, 3), 0, 15, OSSO, 3, {
    camada: 1, bisel: 1.6, contorno: 0.46, frente: 0.86,
    pincel: (x, y, s, _z, topo) => { const d = Math.hypot(x - tx, y - ty) + ruido(x * 0.2, y * 0.2) * 1.4; if (topo) { s[3] += Math.sin(d * 1.9) * 0.07; puxar(s, cores.funda, dentro(12.6 - d) * 0.35) } },
  })
  const p = o.em(13, 12, 0.3)
  p.sombra(elipse(0, 0, 37, 34), 13, 0.28)
  p.bloco(roida(elipse(0, 0, 38, 35), 1.2, 5), 0, 13, cores.cor, 6, { camada: 2, bisel: 3, contorno: 0.48, pincel: (_x, _y, s, z, topo) => { if (!topo) s[3] -= 0.1 + (1 - z / 13) * 0.16 } })
  p.chapa(roida(elipse(0, 0, 33, 30), 1, 7), 13.4, misturar(cores.clara, OSSO, 0.5), 8, {
    camada: 3, bisel: 0, contorno: 0.4,
    pincel: (x, y, s) => {
      const [d, ang] = [Math.hypot(x / 33, y / 30), Math.atan2(y, x)]
      // As lâminas: finas, do pé para a beira, mais escuras no fundo.
      const lamina = naRepeticao(ang * 11 + ruido(d * 3, ang * 2) * 0.4, 1)
      s[3] += (lamina < 0.34 ? -0.26 : 0.03) * Math.min(1, d * 1.8) - (1 - d) * 0.16
      puxar(s, cores.funda, dentro(d - 0.24, 0.1) * 0.5)
    },
  })
  p.bloco(elipse(0, 0, 8.6, 8.2), 12, 18, OSSO, 12, { camada: 4, bisel: 1.6, contorno: 0.46, pincel: (x, y, s) => { s[3] += Math.sin(Math.hypot(x, y) * 1.9) * 0.07 } })
  porCogumelo(o, q, { x: -40, y: 28, raio: 10, alto: 16, pintas: 4 }, cores, 30, 1)
})
