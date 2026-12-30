/**
 * A ILHA ESCOLHIDA NA MÃO (P58), no modo Mover: a alça redonda no meio dela. Arrastando, só a margem e as ligações andam na tela; ao
 * soltar, vira um gesto só, que leva tudo o que há nela.
 */
import type { Ponto } from '../../regras/cidade/contas'
import { ilhaDaTela, ligacoesDaIlha, terrasDaTela, type IlhaDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import { beiraDaTerra } from '../../regras/cidade/mar/ilhas/terras'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import { gradeDaCidade } from './noPonto'
import type { PontosDaMuralha } from './pontosDaMuralha'
import { BRASA, LATAO, riscarAIlhaPuxada, riscarAlcaDaIlha } from './riscos'

/** Quanto a mão pode errar a alça, em px da tela. */
const PEGA_ATE_PX = 18

interface NaMao {
  readonly ilha: IlhaDaTela
  readonly beira: readonly Ponto[]
  readonly ligacoes: readonly (readonly [Ponto, Ponto])[]
  /** Onde a mão pegou, em px do mundo. */
  readonly de: RegionPoint
  readonly dx: number
  readonly dy: number
  readonly cabe: boolean
  readonly solta: boolean
}

function escolhida(map: MapData): IlhaDaTela | null {
  const { escolhido, modo } = useFerramentaDoBairro.getState()
  return escolhido?.tipo !== 'ilha' || modo !== 'mover' || useMapStore.getState().activeTool !== 'bairro' ? null : ilhaDaTela(map, [escolhido.x, escolhido.y])
}

export function criarPontosDaIlha(aoMudar: () => void): PontosDaMuralha {
  let mao: NaMao | null = null

  return {
    pegar(p, umPx) {
      const { map } = useMapStore.getState()
      const ilha = escolhida(map)
      const grade = gradeDaCidade(map)
      if (ilha === null || Math.hypot(ilha.medida.x * grade - p.x, ilha.medida.y * grade - p.y) > PEGA_ATE_PX * umPx) return false
      mao = { ilha, beira: beiraDaTerra(ilha.terra), ligacoes: ligacoesDaIlha(map, ilha.terra), de: { x: p.x, y: p.y }, dx: 0, dy: 0, cabe: true, solta: false }
      return true
    },
    puxando: () => mao !== null && !mao.solta,
    levar(p) {
      if (mao === null || mao.solta) return
      const { map } = useMapStore.getState()
      const grade = gradeDaCidade(map)
      // De quadrado em quadrado do mapa: a ficha e a sala que vão junto continuam na grade.
      const passo = (de: number, ate: number): number => (Math.round((ate - de) / map.grid) * map.grid) / grade
      const [dx, dy] = [passo(mao.de.x, p.x), passo(mao.de.y, p.y)]
      if (dx === mao.dx && dy === mao.dy) return
      const cabe = terrasDaTela(map)?.cabeAli(mao.ilha.terra, mao.beira.map(([x, y]): Ponto => [x + dx, y + dy])) === true
      mao = { ...mao, dx, dy, cabe }
      aoMudar()
    },
    soltar() {
      if (mao === null || mao.solta) return
      if (mao.dx === 0 && mao.dy === 0) {
        mao = null
        aoMudar()
        return
      }
      const esta = { ...mao, solta: true }
      mao = esta
      const { em, medida } = esta.ilha
      fazerNaCidade({ tipo: 'moverIlha', em, dx: esta.dx, dy: esta.dy }, {
        onda: { x: medida.x + esta.dx, y: medida.y + esta.dy },
        aoAcabar() {
          if (mao !== esta) return
          mao = null
          aoMudar()
        },
      })
    },
    largar() {
      mao = null
    },
    riscar(pena, map) {
      const grade = gradeDaCidade(map)
      if (mao !== null) {
        const { ilha, dx, dy, cabe, ligacoes } = mao
        const levar = ([x, y]: Ponto): Ponto => [x + dx, y + dy]
        if (dx !== 0 || dy !== 0) riscarAIlhaPuxada(pena, grade, { margem: ilha.terra.p.map(levar), ligacoes: ligacoes.map(([fica, vai]) => [fica, levar(vai)]), cabe })
        riscarAlcaDaIlha(pena, { x: (ilha.medida.x + dx) * grade, y: (ilha.medida.y + dy) * grade }, cabe ? LATAO : BRASA)
        return
      }
      const ilha = escolhida(map)
      if (ilha !== null) riscarAlcaDaIlha(pena, { x: ilha.medida.x * grade, y: ilha.medida.y * grade }, LATAO)
    },
  }
}
