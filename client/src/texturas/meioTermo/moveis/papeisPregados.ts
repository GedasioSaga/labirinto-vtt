/**
 * PAPÉIS PREGADOS (29/12/2026): as folhas presas na parede por tachinhas, vistas de frente: o bilhete, a tabela, o mapinha e o desenho de um
 * aparelho. O que está escrito é só risco: nenhuma letra se lê.
 *
 * Material: nenhum. Os velhos, amarelados e rasgados, moram em `versoes/papeisPregadosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE, PAPEL_BRANCO } from './apoioDaDelegacia'
import { entre, naRepeticao, type Obra, type Pincel } from './apoioDaLoja'
import { acaso } from './apoioDoLaboratorioEDaObra'
import { dentro, DO_PONTEIRO, LATAO, MAPA_DOS_MARES, MARINHO, pintarMapa, puxar } from './apoioDaTransmissao'
import { caixa, elipse, type Forma } from './formas'
import { ruido } from './motor'

type Escrito = 'linhas' | 'tabela' | 'mapa' | 'aparelho'
interface Papel {
  readonly x: number
  readonly y: number
  readonly meia: readonly [number, number]
  readonly ang: number
  readonly escrito: Escrito
}

const PAPEIS: readonly Papel[] = [
  { x: -17, y: -1.4, meia: [6.4, 9.4], ang: -0.09, escrito: 'linhas' },
  { x: 16.4, y: 0.6, meia: [7, 9.8], ang: 0.07, escrito: 'aparelho' },
  { x: -1, y: -3.6, meia: [10, 7.2], ang: 0.03, escrito: 'mapa' },
  { x: -6.6, y: 7.8, meia: [5.6, 4.6], ang: -0.14, escrito: 'tabela' },
  { x: 5.4, y: 8, meia: [4.8, 4.4], ang: 0.12, escrito: 'linhas' },
]

const pincelDo = (escrito: Escrito, [mx, my]: readonly [number, number], n: number): Pincel => {
  if (escrito === 'mapa') return pintarMapa({ ...MAPA_DOS_MARES, rosa: [mx - 4.4, my - 4.2, 3], semente: n })
  return (x, y, s) => {
    if (Math.max(Math.abs(x) - mx, Math.abs(y) - my) > -1.4) return
    if (escrito === 'linhas' && entre(y, -my + 3, my - 1.4)) puxar(s, MARINHO, dentro(Math.abs(naRepeticao(y + my, 2.4) - 1.2) - 0.35) * (x < mx * (0.2 + 0.7 * acaso(Math.floor((y + my) / 2.4) + n * 9)) ? 0.75 : 0))
    if (escrito === 'tabela') puxar(s, GRAFITE, dentro(Math.min(Math.abs(naRepeticao(x + mx, 3) - 1.5), Math.abs(naRepeticao(y + my, 2.6) - 1.3)) - 0.25) * 0.6)
    if (escrito === 'aparelho') {
      const [d, dy] = [Math.hypot(x, y + 3), y + 3]
      puxar(s, MARINHO, Math.max(dentro(Math.abs(d - 3.6) - 0.35), dentro(Math.abs(x) - 0.35) * dentro(Math.abs(dy - 5.6) - 2), dentro(Math.abs(y - 6) - 0.35) * dentro(Math.abs(x) - 4)) * 0.8)
    }
  }
}

interface DosPapeis {
  readonly folha: Rgb
  readonly tachinha: Rgb
  /** Quanto a beira está comida, em px, e quanto a folha escureceu. */
  readonly roida?: number
}

export function porPapeis(o: Obra, { folha, tachinha, roida = 0 }: DosPapeis): void {
  for (const [n, { x, y, meia: [mx, my], ang, escrito }] of PAPEIS.entries()) {
    const q = o.em(x, y, ang)
    const inteira = caixa(-mx, -my, mx, my, 0.4)
    const forma: Forma = roida === 0 ? inteira : { b: inteira.b, d: (px, py) => inteira.d(px, py) + Math.max(0, ruido(px * 0.3 + n * 5, py * 0.3) + (py > my * 0.4 ? 0.3 : 0.05)) * roida }
    const pinta = pincelDo(escrito, [mx, my], n)
    q.sombra(forma, 1.4)
    q.chapa(forma, 0.8 + n * 0.7, folha, 1 + n * 3, {
      camada: 2 + n, contorno: 0.42, bisel: 0.3,
      pincel: (px, py, s, z, topo) => { pinta(px, py, s, z, topo); if (roida > 0) { puxar(s, folha, 0.45); s[3] -= Math.max(0, ruido(px * 0.12, py * 0.12 + n)) * 0.34 } },
    })
    q.bloco(elipse(0, -my + 1.5, 1.4, 1.4), 1 + n * 0.7, 3 + n * 0.7, n % 2 === 0 ? tachinha : LATAO, 2 + n * 3, { camada: 2 + n, bisel: 0.7, contorno: 0.42 })
  }
}

export const montarPapeisPregados = naPegada(0.9, 0.5, (o) => porPapeis(o, { folha: PAPEL_BRANCO, tachinha: DO_PONTEIRO }))
