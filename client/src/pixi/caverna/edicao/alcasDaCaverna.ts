/**
 * AS ALÇAS DO QUE ESTÁ ESCOLHIDO NA CAVERNA: os pontos do contorno do salão, do nível e do abismo, a linha do túnel, a margem da água e as duas
 * pontas da ponte. O gesto é o de todas as formas (`pixi/formaDoTraco/alcasNaMao.ts`); aqui se diz o que cada uma muda. Enquanto a mão puxa só o
 * risco anda: o mapa muda uma vez, ao soltar.
 */
import { caixaDosPontos, type Caixa, type Ponto } from '../../../regras/cidade/contas'
import { mapearVoltas, type Volta } from '../../../regras/formaDoTraco/voltas'
import { LARGURA_DO_RIO } from '../../../lib/agua/dados'
import { aguaTocada, ligacaoTocada } from '../../../regras/caverna/luzDaCaverna'
import { gradeDaCaverna } from '../../../regras/caverna/noMapa'
import { useFerramentaDaCaverna, type ModoDaCaverna } from '../../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../../stores/mapStore'
import { modoNaMao, mudarAParte, parteEscolhida } from '../../../stores/parteEscolhida'
import type { Agua } from '../../../types/map'
import type { LigacaoDaCaverna, ParteDaCaverna } from '../../../types/mapa/caverna'
import { criarGestoDasAlcas, type ComAlcas, type GestoDasAlcas } from '../../formaDoTraco/alcasNaMao'
import { fioDe, lugaresDasAlcas, type AlcasDaForma } from '../../relevo/edicao/alcasDaForma'
import { contornoDa, type NoAr } from './levarAEscolhida'

/** Nestes o aperto parado já é o gesto: uma alça no caminho o engoliria. */
const SEM_ALCAS: ReadonlySet<ModoDaCaverna> = new Set(['luz', 'enfeites', 'apagar'])
const POUCOS_PONTOS = 'O contorno precisa de pelo menos 3 pontos.'
const POUCOS_NA_LINHA = 'A linha precisa de pelo menos 2 pontos.'

/** O que as alças seguram. `parte` e as outras duas nunca estão escolhidas juntas. */
type Dono = { readonly parte: ParteDaCaverna } | { readonly agua: Agua } | { readonly ligacao: LigacaoDaCaverna }

const meioDa = ([x0, y0, x1, y1]: Caixa): Ponto => [(x0 + x1) / 2, (y0 + y1) / 2]

export interface AlcasDaCaverna extends GestoDasAlcas {
  /** Como o que está na mão ficaria se ela soltasse agora. */
  readonly noAr: () => NoAr | null
}

export function criarAlcasDaCaverna(): AlcasDaCaverna {
  let noAr: NoAr | null = null
  let prontas: (ComAlcas<Dono> & { readonly de: object; readonly escala: number }) | null = null
  const grade = (): number => {
    const { map, pisoAtivo } = useMapStore.getState()
    return gradeDaCaverna(map, pisoAtivo)
  }
  const pxPorQuadrado = (): number => grade() * useMapStore.getState().camera.scale
  const pontosDa = ({ pontos }: Agua): Ponto[] => pontos.map(({ x, y }): Ponto => [x / grade(), y / grade()])

  /** As linhas que se puxam: as do contorno, ou a do meio, com a largura dela. */
  function linhasDe(dono: Dono): { readonly voltas: readonly Volta[]; readonly largura: number | null } {
    if ('ligacao' in dono) return { voltas: [[dono.ligacao.a, dono.ligacao.b]], largura: dono.ligacao.largura }
    if ('agua' in dono) {
      const { agua } = dono
      const quadrado = useMapStore.getState().map.grid / grade()
      return { voltas: [pontosDa(agua)], largura: agua.tipo === 'rio' ? (agua.largura ?? LARGURA_DO_RIO.padrao) * quadrado : null }
    }
    const { linha, largura } = dono.parte
    return linha !== undefined && largura !== undefined ? { voltas: [linha.map(([x, y]): Ponto => [x, y])], largura } : { voltas: contornoDa(dono.parte), largura: null }
  }

  function escolhido(): { readonly dono: Dono; readonly de: object; readonly id: string } | null {
    const { mexer, tocada } = useFerramentaDaCaverna.getState()
    const modo = modoNaMao()
    if (SEM_ALCAS.has(modo) || mexer !== 'nada') return null
    const { map, pisoAtivo } = useMapStore.getState()
    const [agua, ligacao] = [aguaTocada(map, tocada), ligacaoTocada(map, pisoAtivo, tocada)]
    if (agua !== null) return { dono: { agua }, de: agua, id: agua.id }
    if (ligacao !== null) return { dono: { ligacao }, de: ligacao, id: ligacao.id }
    // Na Ponte a mão começa outra ponte em cima do salão: o contorno dele fica quieto.
    const parte = modo === 'ponte' ? null : parteEscolhida()
    return parte === null || parte.trancada === true ? null : { dono: { parte }, de: parte, id: parte.id }
  }

  function daMao(): ComAlcas<Dono> | null {
    const deAgora = escolhido()
    if (deAgora === null) return null
    const escala = pxPorQuadrado()
    if (prontas?.de !== deAgora.de || prontas.escala !== escala) {
      const { voltas, largura } = linhasDe(deAgora.dono)
      const soAsPontas = 'ligacao' in deAgora.dono
      const pontos = voltas.flat()
      const alcas: AlcasDaForma = {
        fios: voltas.map((volta) => fioDe(volta, largura === null, escala, soAsPontas)),
        caixa: soAsPontas || pontos.length === 0 ? null : caixaDosPontos(pontos),
        cruz: null,
      }
      prontas = { ...deAgora, escala, alcas, lugares: lugaresDasAlcas(alcas, escala) }
    }
    return prontas
  }

  const mostrar = (voltas: readonly Volta[], largura: number | null): void => {
    noAr = largura === null ? { tipo: 'voltas', voltas } : { tipo: 'linha', linha: voltas[0], largura }
  }
  const puxar = (que: 'agua' | 'ligacao', id: string, muda: Parameters<ReturnType<typeof useMapStore.getState>['puxarDaCaverna']>[1]): void => {
    useFerramentaDaCaverna.getState().dizer(useMapStore.getState().puxarDaCaverna({ que, id }, muda))
  }

  const gesto = criarGestoDasAlcas<Dono>({
    pxPorQuadrado,
    daMao,
    meio: (dono) => meioDa(caixaDosPontos(linhasDe(dono).voltas.flat())),
    comFio(dono, qual, pontos) {
      const { voltas: antes, largura } = linhasDe(dono)
      const voltas = antes.map((volta, n) => (n === qual ? pontos : volta))
      mostrar(voltas, largura)
      if ('agua' in dono) return () => puxar('agua', dono.agua.id, { pontos })
      if ('ligacao' in dono) return () => puxar('ligacao', dono.ligacao.id, { pontos })
      return () => void mudarAParte(largura === null ? { como: 'voltas', voltas } : { como: 'linha', linha: pontos })
    },
    comLeva(dono, leva) {
      const { voltas, largura } = linhasDe(dono)
      mostrar(mapearVoltas(voltas, leva), largura)
      if ('agua' in dono) return () => puxar('agua', dono.agua.id, { leva })
      return () => void mudarAParte({ como: 'transformar', leva })
    },
    faltamPontos: (fechado) => useFerramentaDaCaverna.getState().dizer(fechado ? POUCOS_PONTOS : POUCOS_NA_LINHA),
    largar: () => {
      noAr = null
    },
  })
  return { ...gesto, noAr: () => noAr }
}
