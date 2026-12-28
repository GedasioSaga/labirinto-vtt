/** As versões do CONTÊINER DE LIXO (28/12/2026): a 1ª, fechado, é o desenho de `../conteinerDeLixo.ts`. */
import type { Rgb } from '../../../ruido'
import { PAPELAO } from '../apoioDaDelegacia'
import { PRETO_FOSCO } from '../apoioDaPericia'
import { ACO, comObra, embalagem, naRepeticao, sorteado, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { ALTO_DO_CONTEINER, CORPO_DO_CONTEINER, PEGADA_DO_CONTEINER, porConteinerFechado, porCorpoDoConteiner, porTampa } from '../conteinerDeLixo'
import { G } from '../contexto'
import { caixa, capsula, elipse, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { VersoesDesenhadas } from '.'

const SACOS: readonly Rgb[] = [[0x5c, 0x5e, 0x62], [0x6a, 0x72, 0x80], [0x74, 0x7c, 0x74]]
const DE_COR = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })

/** Um saco de lixo cheio, com as dobras e o nó em cima. */
function porSaco(o: Obra, r: number, z: number, n: number, camada = 3): void {
  const forma = mancha(Array.from({ length: 9 }, (_, i): Ponto => [Math.cos(i * 0.7) * r * (0.9 + sorteado(n * 9 + i) * 0.22), Math.sin(i * 0.7) * r * (0.84 + sorteado(n * 7 + i) * 0.2)]))
  o.bloco(forma, z, z + r * 0.9, SACOS[n % SACOS.length] ?? PRETO_FOSCO, 40 + n * 2, { camada, bisel: r * 0.55, pincel: (x, y, s) => { s[3] += Math.sin(Math.atan2(y, x) * 7 + n) * 0.05 * Math.min(1, Math.hypot(x, y) / r) + ruido(x * 0.4, y * 0.4) * 0.05 } })
  o.bloco(elipse(0, 0, 1.7, 1.3), z + r * 0.9, z + r * 0.9 + 2.4, SACOS[(n + 1) % SACOS.length] ?? PRETO_FOSCO, 41 + n * 2, { camada: camada + 1 })
}

function porCaixaDePapelao(o: Obra, m: Ponto, z: number, alto: number, n: number, camada = 3): void {
  o.bloco(caixa(-m[0], -m[1], m[0], m[1], 0.4), z, z + alto, PAPELAO, 70 + n, { camada, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(y) < 0.5) s[3] -= 0.24; else if (topo && Math.abs(x) < 1.6) s[3] += 0.12 } })
}

export const versoesDoConteinerDeLixo = {
  // Uma tampa jogada para trás e o lixo passando da beira.
  cheio: (c, cena) => comObra(c, cena, PEGADA_DO_CONTEINER, (o) => {
    porCorpoDoConteiner(o)
    o.chapa(caixa(-33, -24.4, 33, 24.4, 3), ALTO_DO_CONTEINER + 0.2, [0x4e, 0x52, 0x52], 5, { camada: 2 })
    porTampa(o, c.m.pintura, 6, 35, 14)
    for (const [i, [x, y, r]] of ([[-23, -13, 10.4], [-7, -14, 9.6], [-25, 8, 9.8], [-8, 7, 11], [-17, 18, 7.6]] as const).entries()) porSaco(o.em(x, y, i * 0.7), r, ALTO_DO_CONTEINER - 6 + (i % 2) * 3, i)
    porCaixaDePapelao(o.em(-15, -3, 0.5), [6.4, 4.6], ALTO_DO_CONTEINER + 6, 5, 1, 5)
    // A outra tampa pende atrás, vista de quina.
    o.bloco(caixa(-35, -30.4, 3, -27.4, 1.2), ALTO_DO_CONTEINER - 22, ALTO_DO_CONTEINER + 2, c.m.pintura, 20, { bisel: 1 })
  }),
  // Virado para a frente: as tampas abertas no chão e o lixo esparramado.
  tombado: (c, cena) => comObra(c, cena, [0.9 * G, 0.7 * G], (raiz) => {
    const o = raiz.em(-3, -12, 0.08)
    const corpo = caixa(-34, -24, 34, 12, 3)
    o.sombra(corpo, 44)
    for (const x of [-28, 28]) o.bloco(caixa(x - 3, -27.4, x + 3, -22, 1.4), 34, 46, PRETO_FOSCO, 1)
    o.bloco(corpo, 0, 46, CORPO_DO_CONTEINER, 2, {
      bisel: 1.8,
      pincel: (x, y, s, _z, topo) => { s[3] += naRepeticao(x + 5.5, 11) < 1.6 ? -0.16 : naRepeticao(x + 5.5, 11) < 3 ? 0.08 : 0; if (topo && y > 7) s[3] += 0.1 },
    })
    o.bloco(capsula(-13, -8, 13, -8, 1.7), 46, 49, ACO, 3)
    // A boca escura e as duas tampas caídas na frente.
    o.chapa(caixa(-32, 11, 32, 15, 1), 1, [0x4a, 0x4c, 0x4c], 4, { camada: 1 })
    for (const [i, [x, ang]] of ([[-17, 0.04], [18, -0.1]] as const).entries()) o.em(x, 26, ang).bloco(caixa(-15.6, -12, 15.6, 12, 2.6), 0, 2.4, c.m.pintura, 5 + i, { bisel: 1.6, pincel: (px, _y, s, _z, topo) => { if (topo && naRepeticao(px + 4.4, 8.8) < 1.2) s[3] -= 0.16 } })
    for (const [i, [x, y, r]] of ([[-20, 21, 9.6], [2, 24, 10.6], [22, 26, 8.6], [-36, 27, 7.4]] as const).entries()) { const saco = raiz.em(x, y, i); saco.sombra(elipse(0, 0, r, r * 0.9), 6, 0.18); porSaco(saco, r, 2, i, 3) }
    porCaixaDePapelao(raiz.em(40, 18, 0.7), [7, 5], 0, 6, 3)
    for (let i = 0; i < 9; i += 1) raiz.em(-40 + i * 10.4, 27 + sorteado(i + 3) * 9, sorteado(i) * 3).bloco(i % 2 === 0 ? elipse(0, 0, 2.2, 2.2) : caixa(-3, -1.8, 3, 1.8, 0.5), 0, 2, embalagem(i * 2 + 1), 80 + i, { camada: 3 })
  }),
  // Três na calçada, cada um com a tampa de uma cor: a do material, a azul do papel e a amarela do metal.
  fileira: (c, cena) => comObra(c, cena, [2.2 * G, 0.55 * G], (o) => {
    const cores = [c.m.pintura, DE_COR([0x64, 0x80, 0x9c]), DE_COR([0xc4, 0xa4, 0x5a])]
    cores.forEach((cor, i) => porConteinerFechado(o.em(-83 + i * 83, 0), cor))
  }),
} as const satisfies VersoesDesenhadas
