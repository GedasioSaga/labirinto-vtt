/**
 * TRAÇAR POR FORMA na Caverna: liga o seletor (`components/formaDoTraco`) ao Cavar, Encher, Salão, Níveis, Abismo, Água e Plantas e pedras, e ao
 * somar e tirar contorno da parte escolhida. A prévia dourada e o soltar fazem a mesma conta. O pincel de sempre e o salão à mão continuam em
 * `cavernaNoEditor.ts` e `pincelada.ts`.
 */
import { cavar, encher, porSalao, type GestoFeito } from '../../regras/caverna/gestos'
import { ROCHA, ehAberta } from '../../regras/caverna/malha'
import { porNivel } from '../../regras/caverna/niveis'
import { gradeDaCaverna } from '../../regras/caverna/noMapa'
import { celulasDe, contornoDasCelulas } from '../../regras/caverna/partes/celulas'
import { voltasDasCelulas } from '../../regras/caverna/previa'
import { caixaDosPontos, comprimento, type Ponto } from '../../regras/cidade/contas'
import { celulasDaArea, PONTOS_DO_POLIGONO, type AreaDoTraco, type FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { comEstas, voltasExatas } from '../../regras/formaDoTraco/voltas'
import { outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDaCaverna, type FazComForma, type ModoDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { mudarAParte, parteEscolhida } from '../../stores/parteEscolhida'
import type { MapData, RegionPoint } from '../../types/map'
import { criarGestoDaForma } from '../formaDoTraco/gestoDaForma'
import { gravarAgua } from './aguaNaMao'
import type { CavernaNoMapa } from './cavernaNoMapa'
import { gravarEnfeites } from './enfeitesNaMao'
import { AVISO_DE_OUTRO, CAVAM, cenaDoGesto, codigoQuePinta, deOutro, gravarNaCaverna, terrenoTravado, type CenaDoGesto, type OQuePincela } from './pincelada'
import { riscarPrevia, type PenaDaCaverna } from './riscosDaCaverna'

/** O clique em cima do primeiro canto fecha o polígono: a folga, em px da tela. */
const PERTO_PX = 12
const PEQUENO = 'Ficou pequeno demais: puxe uma área maior.'
const JA_ESTA = 'Aqui já está assim.'

type NaRocha = Exclude<OQuePincela, 'tirar'> | 'salao'
type OQueFaz = NaRocha | 'agua' | 'secar' | 'enfeites' | 'enfeitesAoContrario' | 'somar' | 'descontar'

export interface PorForma {
  /** Com o modo e a forma de agora, o traço é daqui? */
  readonly vale: () => boolean
  readonly forma: () => FormaDoTraco
  readonly aberto: () => boolean
  readonly comecar: (p: RegionPoint) => void
  /** `iguala`: o Shift deixa os lados iguais. */
  readonly mover: (pontos: readonly RegionPoint[], iguala: boolean) => void
  readonly pairar: (p: RegionPoint) => void
  readonly soltar: () => void
  readonly quantosCantos: () => number
  readonly fechar: () => void
  readonly tirarUltimo: () => void
  readonly desistir: () => void
  /** `false` = não há traço aberto. */
  readonly riscar: (pena: PenaDaCaverna) => boolean
}

const FAZ: Partial<Readonly<Record<ModoDaCaverna, FazComForma>>> = { cavar: 'cavar', encher: 'encher', salao: 'salao', niveis: 'niveis', abismo: 'abismo', agua: 'agua', enfeites: 'enfeites' }

const tamanhoDaVolta = (volta: readonly Ponto[]): number => {
  const [x0, y0, x1, y1] = caixaDosPontos(volta)
  return comprimento(x1 - x0, y1 - y0)
}
/** O contorno de fora da área: o pincel também contorna um lugar. */
const contornoDaArea = (area: AreaDoTraco): readonly Ponto[] =>
  area.tipo === 'contorno' ? area.voltas[0] : voltasExatas(celulasDaArea(area)).reduce<readonly Ponto[]>((maior, volta) => (maior.length === 0 || tamanhoDaVolta(volta) > tamanhoDaVolta(maior) ? volta : maior), [])

export function criarPorForma({ noMapa, alt, oQuePincela }: { readonly noMapa: Pick<CavernaNoMapa, 'marcarOnda'>; readonly alt: () => boolean; readonly oQuePincela: () => Exclude<OQuePincela, 'tirar'> | null }): PorForma {
  const ferramenta = () => useFerramentaDaCaverna.getState()
  const grade = (): number => {
    const { map, pisoAtivo } = useMapStore.getState()
    return gradeDaCaverna(map, pisoAtivo)
  }
  const forma = (): FormaDoTraco => {
    const { modo, mexer, formas } = ferramenta()
    const faz = mexer === 'nada' ? FAZ[modo] : 'parte'
    return faz === undefined ? 'pincel' : formas[faz]
  }
  const gesto = criarGestoDaForma({ forma, tamanho: () => ferramenta().pincel, perto: () => PERTO_PX / (grade() * useMapStore.getState().camera.scale) })
  let emCurso: OQueFaz | null = null
  /** A cena e o sorteio das colunas do traço em curso: a prévia mostra exatamente o que o soltar vai fazer. */
  let doTraco: (CenaDoGesto & { readonly map: MapData; readonly sorteio: number }) | null = null

  function oQueFaz(): OQueFaz | null {
    const { modo, mexer, formas, agua } = ferramenta()
    if (mexer !== 'nada') return (mexer === 'tirar') !== alt() ? 'descontar' : 'somar'
    if (modo === 'salao') return formas.salao === 'mao' || formas.salao === 'poligono' ? null : 'salao'
    if (forma() === 'pincel') return null
    if (modo === 'agua') return agua.tipo === 'rio' ? null : alt() ? 'secar' : 'agua'
    if (modo === 'enfeites') return alt() ? 'enfeitesAoContrario' : 'enfeites'
    return oQuePincela()
  }

  function naRocha(oQue: NaRocha, contorno: readonly Ponto[]): { readonly feito: GestoFeito; readonly com: CenaDoGesto } {
    const { map, pisoAtivo } = useMapStore.getState()
    if (doTraco?.map !== map) doTraco = { ...cenaDoGesto(map, pisoAtivo, oQue === 'salao' || CAVAM.has(oQue)), map, sorteio: doTraco?.sorteio ?? outraSemente() }
    const com = doTraco
    const { cena, sorteio } = com
    if (oQue === 'cavar') return { feito: cavar(cena, contorno, 0, true), com }
    if (oQue === 'encher') return { feito: encher(cena, contorno, 0, true), com }
    if (oQue === 'salao') return { feito: porSalao(cena, contorno, ferramenta().colunas, sorteio), com }
    const noChao = porNivel(cena, contorno, 0, codigoQuePinta(oQue), false, true)
    // Sem chão nenhum dentro da área, ela cava junto; o Alt só devolve o chão, e nunca cava.
    return { feito: noChao.caixa === null && oQue !== 'planar' ? porNivel(cena, contorno, 0, codigoQuePinta(oQue), true, true) : noChao, com }
  }

  function voltasDaPrevia(oQue: OQueFaz, area: AreaDoTraco): readonly (readonly Ponto[])[] {
    if (oQue === 'somar' || oQue === 'descontar') {
      const parte = parteEscolhida()
      return parte === null ? [] : contornoDasCelulas(comEstas(celulasDe(parte), celulasDaArea(area), oQue === 'descontar'))
    }
    if (oQue === 'agua' || oQue === 'secar' || oQue === 'enfeites' || oQue === 'enfeitesAoContrario') return contornoDasCelulas(celulasDaArea(area))
    const { feito: { cena: { celulas }, caixa }, com: { cena } } = naRocha(oQue, contornoDaArea(area))
    const serve = (v: number): boolean => (oQue === 'encher' ? v === ROCHA : ehAberta(v))
    return caixa === null ? [] : voltasDasCelulas(cena, (q) => celulas[q] !== cena.celulas[q] && serve(celulas[q]), caixa)
  }

  function largar(): void {
    gesto.cancelar()
    emCurso = null
    doTraco = null
  }

  function entregar(oQue: OQueFaz, area: AreaDoTraco): void {
    if (oQue === 'somar' || oQue === 'descontar') mudarAParte({ como: oQue === 'somar' ? 'somar' : 'tirar', area })
    else {
      const contorno = contornoDaArea(area)
      if (oQue === 'agua' || oQue === 'secar') gravarAgua(contorno, oQue === 'secar', true)
      else if (oQue === 'enfeites' || oQue === 'enfeitesAoContrario') gravarEnfeites(contorno, oQue === 'enfeitesAoContrario')
      else {
        const { feito, com } = naRocha(oQue, contorno)
        const [x0, y0, x1, y1] = caixaDosPontos(contorno)
        const meio: Ponto = [(x0 + x1) / 2, (y0 + y1) / 2]
        noMapa.marcarOnda({ x: meio[0], y: meio[1] })
        const aviso = feito.caixa !== null ? feito.aviso : deOutro(com.cena, meio) ? AVISO_DE_OUTRO : (feito.aviso ?? JA_ESTA)
        gravarNaCaverna({ ...feito, nascida: com.nascida }, com.nascer, [aviso])
      }
    }
    largar()
  }

  /** `null` = o polígono espera o próximo canto, ou o gesto foi pequeno demais. */
  function acabar(area: AreaDoTraco | null): void {
    if (area !== null && emCurso !== null) entregar(emCurso, area)
    else if (!gesto.aberto()) {
      if (emCurso !== null) ferramenta().dizer(PEQUENO)
      largar()
    }
  }

  const noQuadrado = ({ x, y }: RegionPoint): Ponto => [x / grade(), y / grade()]
  const noMundo = ([x, y]: Ponto): RegionPoint => ({ x: x * grade(), y: y * grade() })

  return {
    vale: () => emCurso !== null || oQueFaz() !== null,
    forma,
    aberto: () => emCurso !== null,
    comecar(p) {
      if (!gesto.aberto() && terrenoTravado(useMapStore.getState().map)) return
      emCurso ??= oQueFaz()
      gesto.comecar(noQuadrado(p))
    },
    mover: (pontos, iguala) => pontos.forEach((p) => gesto.mover(noQuadrado(p), iguala)),
    pairar: (p) => gesto.pairar(noQuadrado(p)),
    soltar: () => acabar(gesto.soltar()),
    quantosCantos: gesto.quantosCantos,
    fechar: () => acabar(gesto.fechar()),
    tirarUltimo() {
      gesto.tirarUltimo()
      if (!gesto.aberto()) largar()
    },
    desistir: largar,
    riscar(pena) {
      if (emCurso === null) return false
      const area = gesto.previa()
      const cantos = gesto.cantos()
      const primeiro = cantos[0]
      const ultimo = cantos[cantos.length - 1]
      const fecha = cantos.length > PONTOS_DO_POLIGONO && comprimento(ultimo[0] - primeiro[0], ultimo[1] - primeiro[1]) * grade() <= PERTO_PX * pena.z
      const linha = cantos.length > 0 ? cantos : area?.tipo === 'contorno' && forma() === 'mao' ? area.voltas[0] : []
      riscarPrevia(pena, { voltas: area === null ? [] : voltasDaPrevia(emCurso, area), pontos: linha.map(noMundo), fechado: false, quinas: cantos.slice(0, -1).map(noMundo), fecha }, grade())
      return true
    },
  }
}
