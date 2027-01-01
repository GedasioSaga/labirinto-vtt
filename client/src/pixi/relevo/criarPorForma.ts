/** CRIAR POR ÁREA no Relevo: liga o seletor de formas (`components/formaDoTraco`) aos modos Montanha, Altura, Penhasco, Material e Água (o lago). */
import type { Ponto } from '../../regras/cidade/contas'
import type { AreaDoTraco, FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { porLagoNaArea, porMontanhaNaArea, porPenhascoNaArea } from '../../regras/relevo/aMao/porForma'
import { outraSemente, passarNaArea, pintarNaArea, type CenaDoRelevo, type FeitoNoRelevo } from '../../regras/relevo/gestos'
import { caraDaProxima, type ModoDoRelevo, type NovoNoRelevo } from '../../stores/ferramentaDoRelevo'
import { LATAO } from '../bairro/riscos'
import { criarGestoDaForma, type GestoDaForma } from '../formaDoTraco/gestoDaForma'
import { dizerTamanho, riscarPuxada } from './edicao/riscosDaEdicao'
import { linha, naTela, riscar, type PenaDoRelevo } from './penaDoRelevo'
import type { Placa } from './placasDoRelevo'

/** O clique em cima do primeiro canto fecha o polígono: a folga, em px da tela. */
const PERTO_PX = 12
const RAIO_DO_CANTO_PX = 4
const ACIMA_PX = 18
/** O canto já posto, na cor dos pontos que se puxam depois. */
const CLARO = 0xfffaee

export function criarTracoPorForma({ forma, tamanho, pxPorQuadrado }: { readonly forma: () => FormaDoTraco | null; readonly tamanho: () => number; readonly pxPorQuadrado: () => number }): GestoDaForma & { riscarPrevia: (pena: PenaDoRelevo) => readonly Placa[] } {
  const gesto = criarGestoDaForma({ forma: () => forma() ?? 'pincel', tamanho, perto: () => PERTO_PX / pxPorQuadrado() })
  return {
    ...gesto,
    riscarPrevia(pena) {
      const area = gesto.previa()
      const cantos = gesto.cantos()
      if (area?.tipo === 'contorno') riscarPuxada(pena, area.voltas)
      else if (area !== null) riscarFaixa(pena, area.traco, area.tamanho)
      else if (cantos.length > 1) riscar(pena, () => linha(pena, cantos), LATAO, 2)
      for (const [x, y] of cantos.slice(0, -1)) pena.g.circle(x * pena.grade, y * pena.grade, RAIO_DO_CANTO_PX * pena.z).fill({ color: CLARO })
      return area?.tipo === 'contorno' && cantos.length === 0 ? [placaDoTamanho(pena, area.voltas[0])] : []
    },
  }
}

function riscarFaixa(pena: PenaDoRelevo, traco: readonly Ponto[], tamanho: number): void {
  const [x, y] = traco[0]
  const largura = tamanho * pena.grade
  if (traco.length === 1) {
    pena.g.circle(x * pena.grade, y * pena.grade, largura / 2).fill({ color: LATAO, alpha: 0.4 })
    return
  }
  pena.g.poly(naTela(traco, pena.grade), false).stroke({ width: largura, color: LATAO, alpha: 0.4, cap: 'round', join: 'round' })
}

function placaDoTamanho({ grade }: PenaDoRelevo, volta: readonly Ponto[]): Placa {
  const [xs, ys] = [volta.map((p) => p[0]), volta.map((p) => p[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { x: ((x0 + x1) / 2) * grade, y: y0 * grade, texto: dizerTamanho(x1 - x0, y1 - y0), acima: ACIMA_PX }
}

/** O que a área vira, pelo modo do cartão. */
export function criarNaArea(cena: CenaDoRelevo, modo: ModoDoRelevo, area: AreaDoTraco, novo: NovoNoRelevo): FeitoNoRelevo {
  if (modo === 'montanha') return porMontanhaNaArea(cena, area, novo.montanha, outraSemente(cena.piso, 1))
  if (modo === 'penhasco') return porPenhascoNaArea(cena, area, novo.penhasco)
  if (modo === 'altura') return passarNaArea(cena, area, novo.altura.desce ? -novo.altura.degrau : novo.altura.degrau)
  if (modo === 'material') return pintarNaArea(cena, area, novo.material.material)
  return porLagoNaArea(cena, area, { id: crypto.randomUUID(), cara: caraDaProxima(novo.agua) })
}
