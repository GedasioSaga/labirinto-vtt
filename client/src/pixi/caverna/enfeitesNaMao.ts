/**
 * O PINCEL DE PLANTAS E PEDRAS da ferramenta Caverna (tecla P): por onde a mão passa, tira ou põe só o que está marcado no cartão, ou devolve
 * o lugar ao sorteio. O chão muda na hora, num rascunho fora da store, e o mapa recebe o traço inteiro ao soltar. Alt troca tirar por pôr.
 */
import { DO_SORTEIO, MUITOS, POUCOS, TIRADO, pintarEnfeites } from '../../regras/caverna/enfeites'
import { medidaDaMalha } from '../../regras/caverna/malha'
import { cavernaDoPiso, comEnfeites, gradeDaCaverna } from '../../regras/caverna/noMapa'
import type { Ponto } from '../../regras/cidade/contas'
import { useFerramentaDaCaverna, type JeitoDosEnfeites } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { EnfeitesDaCaverna } from '../../types/mapa/caverna'
import type { CavernaNoMapa } from './cavernaNoMapa'
import { terrenoTravado } from './pincelada'

/** De quanto em quanto tempo os pontos da mão mudam o chão, em ms. */
const RITMO = 50
const AO_CONTRARIO: Readonly<Record<JeitoDosEnfeites, JeitoDosEnfeites>> = { tirar: 'por', por: 'tirar', voltar: 'voltar' }

export interface EnfeitesNaMao {
  readonly comecar: (p: RegionPoint, alt: boolean) => void
  readonly mover: (pontos: readonly RegionPoint[]) => void
  readonly soltar: () => void
  readonly desistir: () => void
  readonly pintando: () => boolean
}

export function criarEnfeitesNaMao(noMapa: Pick<CavernaNoMapa, 'rascunhar'>): EnfeitesNaMao {
  interface EmCurso {
    readonly map: MapData
    readonly piso: number
    readonly grade: number
    readonly marca: number
    enfeites: EnfeitesDaCaverna | undefined
    de: Ponto
    espera: Ponto[]
    relogio: ReturnType<typeof setTimeout> | null
  }
  let traco: EmCurso | null = null

  function passar(): void {
    if (traco === null) return
    traco.relogio = null
    if (traco.espera.length === 0) return
    const pontos = [traco.de, ...traco.espera]
    traco.espera = []
    traco.de = pontos[pontos.length - 1]
    const { pincel, enfeites: { tocam } } = useFerramentaDaCaverna.getState()
    const { map, piso, grade, marca } = traco
    const depois = pintarEnfeites(traco.enfeites, medidaDaMalha(map, grade), pontos, pincel, tocam, marca)
    if (depois === traco.enfeites) return
    traco.enfeites = depois
    noMapa.rascunhar(comEnfeites(map, piso, depois), null)
  }

  function acabar(): EmCurso | null {
    const feito = traco
    if (feito !== null && feito.relogio !== null) clearTimeout(feito.relogio)
    traco = null
    return feito
  }

  return {
    comecar(p, alt) {
      const { map, pisoAtivo } = useMapStore.getState()
      const { enfeites: { jeito, muitas, tocam }, dizer } = useFerramentaDaCaverna.getState()
      const caverna = cavernaDoPiso(map, pisoAtivo)
      if (terrenoTravado(map)) return
      if (caverna === undefined) return dizer('Cave primeiro: as plantas e as pedras nascem no chão da caverna.')
      if (tocam.length === 0) return dizer('Marque no cartão o que o pincel toca.')
      acabar()
      dizer('')
      const faz = alt ? AO_CONTRARIO[jeito] : jeito
      const grade = gradeDaCaverna(map, pisoAtivo)
      const comeco: Ponto = [p.x / grade, p.y / grade]
      traco = { map, piso: pisoAtivo, grade, marca: faz === 'tirar' ? TIRADO : faz === 'voltar' ? DO_SORTEIO : muitas ? MUITOS : POUCOS, enfeites: caverna.enfeites, de: comeco, espera: [comeco], relogio: null }
      passar()
    },
    mover(pontos) {
      if (traco === null) return
      const { grade } = traco
      for (const p of pontos) traco.espera.push([p.x / grade, p.y / grade])
      traco.relogio ??= setTimeout(passar, RITMO)
    },
    soltar() {
      passar()
      const feito = acabar()
      if (feito === null) return
      useMapStore.getState().porEnfeitesNaCaverna(feito.enfeites)
      noMapa.rascunhar(null, null)
    },
    desistir() {
      if (acabar() !== null) noMapa.rascunhar(null, null)
    },
    pintando: () => traco !== null,
  }
}
