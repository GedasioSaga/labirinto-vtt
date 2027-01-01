/**
 * O PINCEL DE ÁGUA da ferramenta Caverna (tecla 9): lago, rio ou lava por onde a mão passa. A mão deixa um rastro da cor do líquido, que
 * não custa conta nenhuma; a água de verdade sai inteira ao soltar, num passo só do desfazer. Alt tira.
 */
import type { Graphics } from 'pixi.js'
import { liquidoDa } from '../../lib/agua/dados'
import { corDoHex } from '../luz/partePura'
import { pintarAgua, tirarAgua, type AguaFeita } from '../../regras/caverna/aguaDaCaverna'
import { gradeDaCaverna } from '../../regras/caverna/noMapa'
import type { Ponto } from '../../regras/cidade/contas'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { BRASA } from '../bairro/riscos'
import { cenaDoGesto, dizerDaCaverna, terrenoTravado } from './pincelada'

/** O traço guarda um ponto a cada tantos quadrados. */
const PASSO_DA_MAO = 0.2
const ALFA_DO_RASTRO = 0.55

export interface AguaNaMao {
  /** `false` = o cadeado segurou. */
  readonly comecar: (p: RegionPoint, tira: boolean) => boolean
  readonly mover: (pontos: readonly RegionPoint[]) => void
  readonly soltar: () => void
  readonly desistir: () => void
  readonly pintando: () => boolean
  readonly riscar: (g: Graphics) => void
}

/** Molha ou seca o que o traço cobriu, em quadrados. `fechado`: a linha é o contorno de uma área. */
export function gravarAgua(linha: readonly Ponto[], tira: boolean, fechado = false): void {
  const { map, pisoAtivo, porAguaNaCaverna } = useMapStore.getState()
  const { agua, pincel, tocar } = useFerramentaDaCaverna.getState()
  const { cena, nascida, nascer } = cenaDoGesto(map, pisoAtivo, !tira)
  const antes = { cena, piso: pisoAtivo, grade: gradeDaCaverna(map, pisoAtivo), grid: map.grid, aguas: map.aguas ?? [] }
  const novoId = (): string => crypto.randomUUID()
  const feita: AguaFeita = tira ? tirarAgua(antes, linha, pincel, novoId, fechado) : pintarAgua(antes, linha, { tipo: agua.tipo, cara: agua.caras[agua.liquido], largura: pincel, novoId }, fechado)
  const gravou = porAguaNaCaverna({ cena: feita.cena, caixa: feita.caixa, nascida }, feita.aguas === antes.aguas ? null : feita.aguas, nascer)
  if (feita.tocada !== undefined) tocar({ que: 'agua', id: feita.tocada })
  dizerDaCaverna([feita.aviso], gravou)
}

export function criarAguaNaMao(): AguaNaMao {
  let traco: { readonly pontos: RegionPoint[]; readonly tira: boolean } | null = null

  return {
    comecar(p, tira) {
      if (terrenoTravado(useMapStore.getState().map)) return false
      traco = { pontos: [{ x: p.x, y: p.y }], tira }
      return true
    },
    mover(pontos) {
      if (traco === null) return
      const { map, pisoAtivo } = useMapStore.getState()
      const passo = PASSO_DA_MAO * gradeDaCaverna(map, pisoAtivo)
      for (const p of pontos) {
        const ultimo = traco.pontos[traco.pontos.length - 1]
        if (Math.hypot(p.x - ultimo.x, p.y - ultimo.y) >= passo) traco.pontos.push({ x: p.x, y: p.y })
      }
    },
    soltar() {
      const feito = traco
      traco = null
      if (feito === null) return
      const { map, pisoAtivo } = useMapStore.getState()
      const grade = gradeDaCaverna(map, pisoAtivo)
      gravarAgua(feito.pontos.map((p): Ponto => [p.x / grade, p.y / grade]), feito.tira)
    },
    desistir() {
      traco = null
    },
    pintando: () => traco !== null,
    riscar(g) {
      if (traco === null) return
      const { map, pisoAtivo } = useMapStore.getState()
      const { agua, pincel } = useFerramentaDaCaverna.getState()
      const cara = agua.caras[agua.liquido]
      const cor = traco.tira ? BRASA : corDoHex(cara.cor)
      const largura = pincel * gradeDaCaverna(map, pisoAtivo)
      const [comeco, ...resto] = traco.pontos
      const alpha = traco.tira ? ALFA_DO_RASTRO / 2 : liquidoDa(cara) === 'lava' ? ALFA_DO_RASTRO + 0.15 : ALFA_DO_RASTRO
      if (resto.length === 0) {
        g.circle(comeco.x, comeco.y, largura / 2).fill({ color: cor, alpha })
        return
      }
      g.moveTo(comeco.x, comeco.y)
      for (const p of resto) g.lineTo(p.x, p.y)
      g.stroke({ width: largura, color: cor, alpha, cap: 'round', join: 'round' })
    },
  }
}
