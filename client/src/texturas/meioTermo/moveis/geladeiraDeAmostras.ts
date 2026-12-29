/**
 * GELADEIRA DE AMOSTRAS vista de cima (lote M6 da Cidade viva, 28/12/2026): a de laboratório, alta e branca, com a porta de vidro na
 * frente mostrando os tubos em grade. No teto, o floco de gelo azul e a grade do motor. Como lê de longe: a caixa branca do floco.
 *
 * Material: nenhum. A aberta e a arrombada moram em `versoes/geladeiraDeAmostrasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESMALTE, naPegada, SANGUE } from './apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { tampa } from './apoioDoLaboratorioEDaObra'
import { caixa, capsula, uniao } from './formas'

export const ALTO_DA_GELADEIRA = 76
const RODAPE = 7
const PRATELEIRA = 15
const GELO: Rgb = [0x64, 0x90, 0xae]
const DENTRO: Rgb = [0xc2, 0xd6, 0xda]

/** O que se vê na prateleira, em `x` e `z` a partir dela: os tubos na grade ou as bolsas; `null` = o fundo claro. */
function amostra(x: number, z: number, andar: number): Rgb | null {
  if (z < 1.2) return [0x92, 0xa2, 0xa8]
  if (andar % 3 === 1) {
    const naBolsa = naRepeticao(x, 7.6)
    return z < 10 && naBolsa > 1.2 ? (z > 4 && z < 7 && entre(naBolsa, 2.6, 6.2) ? [0xe4, 0xe0, 0xd4] : SANGUE) : null
  }
  const noTubo = naRepeticao(x, 3.4)
  if (z > 10 || noTubo < 0.8) return z < 4 ? [0xb8, 0xc0, 0xc0] : null
  return z > 7.6 ? tampa(Math.floor(x / 3.4) + andar * 11 + 60) : z < 4.4 ? [0xb8, 0xc0, 0xc0] : [0xe2, 0xe8, 0xe6]
}

/** O floco de gelo: seis braços com as pontas em V. */
export function porFloco(o: Obra, x: number, y: number, z: number, r: number, n: number, camada = 3): void {
  for (let i = 0; i < 3; i += 1) {
    const f = o.em(x, y, (i * Math.PI) / 3 + Math.PI / 6)
    const pontas = [-1, 1].flatMap((lado) => [capsula(lado * r * 0.62, 0, lado * r * 0.94, r * 0.3, r * 0.08), capsula(lado * r * 0.62, 0, lado * r * 0.94, -r * 0.3, r * 0.08)])
    f.chapa(pontas.reduce(uniao, capsula(-r, 0, r, 0, r * 0.1)), z, GELO, n + i, { camada, contorno: 0.3 })
  }
}

/** A geladeira com o meio em `o` e a meia pegada `a` por `b`. `porta` = de vidro inteiro, quebrado ou aberta (sem ela na frente). */
export function porGeladeira(o: Obra, a: number, b: number, porta: 'vidro' | 'quebrada' | 'aberta'): void {
  const corpo = caixa(-a + 1, -b + 1, a - 1, b - 2, 2)
  o.sombra(corpo, ALTO_DA_GELADEIRA * 0.8)
  o.bloco(corpo, 0, ALTO_DA_GELADEIRA, ESMALTE, 1, {
    bisel: 1.8, contorno: 0.42,
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (z < RODAPE) { if (naRepeticao(z, 2.2) < 0.9) s[3] -= 0.26; return }
      if (z > ALTO_DA_GELADEIRA - 9) { if (entre(x, -14, -3) && entre(z, ALTO_DA_GELADEIRA - 7, ALTO_DA_GELADEIRA - 2.6)) { tinta(s, GRAFITE); if (entre(z, ALTO_DA_GELADEIRA - 6, ALTO_DA_GELADEIRA - 3.6) && naRepeticao(x, 2.8) < 1.7) { tinta(s, [0x86, 0xc0, 0xd8]); s[4] = 0.5 } } return }
      if (Math.abs(x) > a - 4) return
      const noAlto = z - RODAPE
      tinta(s, amostra(x + 40, naRepeticao(noAlto, PRATELEIRA), Math.floor(noAlto / PRATELEIRA)) ?? DENTRO)
      if (porta === 'aberta') return
      const buraco = porta === 'quebrada' && Math.hypot(x - 2, (z - 40) * 0.8) < 9.4 + 2.6 * Math.sin(x * 1.7 + z)
      if (!buraco && entre(naRepeticao(x + noAlto * 0.5, 2 * a), 6, 11)) s[3] += 0.22
      if (!buraco && porta === 'quebrada' && Math.abs(Math.sin(Math.atan2(z - 40, x - 2) * 4.5)) < 0.09) s[3] += 0.3
    },
  })
  // A moldura da porta, saliente, com o puxador.
  if (porta !== 'aberta') {
    for (const lado of [-1, 1]) o.bloco(caixa(lado * (a - 3) - 1.7, b - 3, lado * (a - 3) + 1.7, b - 0.8, 0.6), RODAPE, ALTO_DA_GELADEIRA - 9, ACO, 4 + lado, { camada: 2, contorno: 0.36 })
    o.bloco(caixa(-a + 6, b - 1.6, -a + 8, b, 0.6), 28, 50, GRAFITE, 7, { camada: 3, contorno: 0.36 })
  }
  porFloco(o, 0, 4.4, ALTO_DA_GELADEIRA + 0.4, 8.6, 10)
  o.chapa(caixa(-14, -b + 4, 14, -b + 11, 0.8), ALTO_DA_GELADEIRA + 0.3, [0x9c, 0xa6, 0xa8], 14, { contorno: 0.32, pincel: (x, _y, s) => { if (naRepeticao(x, 2.8) < 1.3) s[3] -= 0.26 } })
}

export const montarGeladeiraDeAmostras = naPegada(0.8, 0.8, (o, a, b) => porGeladeira(o, a, b, 'vidro'))
