/**
 * A PONTE NA MÃO do mestre (tecla 8 da Caverna): puxar de um lado a outro, ou clicar nas duas pontas. A prévia fica dourada onde a ponte
 * encaixa e em brasa onde não dá, com o motivo ao lado do mouse. O clique numa ponte pronta a escolhe para o cartão.
 */
import { LIGACOES } from '../../regras/caverna/apoio'
import { preverLigacao, type LigacaoNaMao } from '../../regras/caverna/ligacoes'
import { gradeDaCaverna } from '../../regras/caverna/noMapa'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { BRASA } from '../bairro/riscos'
import type { CavernaNoMapa } from './cavernaNoMapa'
import { escolherNoPonto } from './luzENoApagar'
import { terrenoTravado } from './pincelada'
import { cantosDaLigacao, riscarLigacao, type PenaDaCaverna } from './riscosDaCaverna'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** A placa fica acima do mouse, em px da tela. */
const ACIMA_DO_MOUSE_PX = 26

export interface PonteNaMao {
  readonly comecar: (p: RegionPoint) => void
  readonly mover: (p: RegionPoint) => void
  readonly soltar: (p: RegionPoint) => void
  readonly pairar: (p: RegionPoint) => void
  /** Enter: a outra ponta é onde o mouse está. */
  readonly terminar: () => void
  readonly desistir: () => void
  readonly temComeco: () => boolean
  /** O botão está apertado. */
  readonly puxando: () => boolean
  readonly riscar: (pena: PenaDaCaverna) => void
}

const naMao = (): LigacaoNaMao => {
  const { tipoDeLigacao, ligacoes } = useFerramentaDaCaverna.getState()
  return { que: tipoDeLigacao, ...ligacoes[tipoDeLigacao] }
}

export function criarPonteNaMao(noMapa: Pick<CavernaNoMapa, 'mostrarPlacas'>): PonteNaMao {
  let de: RegionPoint | null = null
  let ate: RegionPoint | null = null
  /** Onde o botão desceu; a primeira ponta pode ter sido posta antes, por um clique. */
  let apertou: { readonly em: RegionPoint; readonly jaTinhaComeco: boolean } | null = null
  let comPlaca = false

  const emQuadrados = (p: RegionPoint): Ponto => {
    const { map, pisoAtivo } = useMapStore.getState()
    const g = gradeDaCaverna(map, pisoAtivo)
    return [p.x / g, p.y / g]
  }
  const andou = (a: RegionPoint, b: RegionPoint): boolean => Math.hypot(a.x - b.x, a.y - b.y) >= TREMOR_PX / useMapStore.getState().camera.scale

  function desistir(): void {
    de = null
    ate = null
    apertou = null
    if (comPlaca) noMapa.mostrarPlacas([])
    comPlaca = false
  }

  function entregar(a: RegionPoint, b: RegionPoint): void {
    desistir()
    const posta = useMapStore.getState().porLigacaoNaCaverna(naMao(), emQuadrados(a), emQuadrados(b))
    const { dizer, tocar } = useFerramentaDaCaverna.getState()
    dizer('motivo' in posta ? posta.motivo : '')
    if ('id' in posta) tocar({ que: 'ligacao', id: posta.id })
  }

  return {
    comecar(p) {
      if (terrenoTravado(useMapStore.getState().map)) return
      apertou = { em: { x: p.x, y: p.y }, jaTinhaComeco: de !== null }
      de ??= apertou.em
      ate = apertou.em
    },
    mover(p) {
      if (apertou !== null) ate = { x: p.x, y: p.y }
    },
    soltar(p) {
      if (apertou === null || de === null) return
      const { em, jaTinhaComeco } = apertou
      apertou = null
      if (jaTinhaComeco || andou(em, p)) {
        // O segundo clique do duplo cai no mesmo lugar: a outra ponta ainda não foi dita.
        if (andou(de, p)) entregar(de, p)
        return
      }
      if (escolherNoPonto(em)) desistir()
    },
    pairar(p) {
      if (de !== null) ate = { x: p.x, y: p.y }
    },
    terminar() {
      if (de !== null && ate !== null && andou(de, ate)) entregar(de, ate)
      else desistir()
    },
    desistir,
    temComeco: () => de !== null,
    puxando: () => apertou !== null,
    riscar(pena) {
      if (de === null || ate === null || !andou(de, ate)) {
        if (comPlaca) noMapa.mostrarPlacas([])
        comPlaca = false
        if (de !== null) riscarLigacao(pena, de, de, [])
        return
      }
      const { map, pisoAtivo } = useMapStore.getState()
      const mao = naMao()
      const prevista = preverLigacao(map, pisoAtivo, mao, emQuadrados(de), emQuadrados(ate))
      comPlaca = true
      if ('motivo' in prevista) {
        riscarLigacao(pena, de, ate, null)
        noMapa.mostrarPlacas([{ ...ate, texto: prevista.motivo, cor: BRASA, acima: ACIMA_DO_MOUSE_PX }])
        return
      }
      const { a, b } = prevista.ligacao
      const g = gradeDaCaverna(map, pisoAtivo)
      riscarLigacao(pena, { x: a[0] * g, y: a[1] * g }, { x: b[0] * g, y: b[1] * g }, cantosDaLigacao(prevista.ligacao, g))
      const quadrados = Math.round(comprimento(b[0] - a[0], b[1] - a[1]))
      noMapa.mostrarPlacas([{ ...ate, texto: `${LIGACOES[mao.que].nome}, ${quadrados} ${quadrados === 1 ? 'quadrado' : 'quadrados'}`, acima: ACIMA_DO_MOUSE_PX }])
    },
  }
}
