/**
 * A OBRA NA TELA (P35): o botão "Encher" ou "Outra cidade pronta" até a última casa. O worker faz a conta (`regras/cidade/pronta/`), e
 * cada leva entra no mapa no mesmo passo do desfazer: um Ctrl+Z só traz de volta o que havia. Parar deixa o que já nasceu. Param também,
 * do mesmo jeito, outro gesto na cidade e a parede, o chão ou a água que o mestre muda no meio; o desfazer e a outra cena a largam.
 */
import { create } from 'zustand'
import { mesmosArredores } from '../../regras/cidade/arredores'
import type { VoltaDaConta } from '../../regras/cidade/conta.worker'
import { bairrosEmTexto, casasEmTexto } from '../../regras/cidade/emTexto'
import { cenaEmTexto } from '../../regras/cidade/noMapa'
import { criarAtendente, type PedidoDaObra } from '../../regras/cidade/pronta/atender'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { lugarDaCidade, marcaDaCidade, semACidade, terrenoDaObra, type CidadeQueSai } from '../../regras/cidade/pronta/lugar'
import { comALeva, type LevaDaObra } from '../../regras/cidade/pronta/obra'
import type { MapData } from '../../types/map'
import type { CidadePronta, EscolhasDaCidade } from '../../types/mapa/cidade'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDoBairro } from '../ferramentaDoBairro'
import { mapChangeCause, useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { mandarAoFio, outraSemente, ouvirOFio } from './fioDaConta'

interface EstadoDaObra {
  escolhas: EscolhasDaCidade
  /** `null` = sorteia uma a cada cidade. */
  semente: number | null
  /** A cidade que está nascendo. */
  obra: { readonly feitas: number; readonly total: number } | null
  /** Não há lugar ao lado da cidade do mestre: o cartão pergunta antes de trocar. */
  pergunta: { readonly casas: number; readonly sai: CidadeQueSai } | null
  mudarEscolhas: (muda: Partial<EscolhasDaCidade>) => void
  usarSemente: (semente: number | null) => void
  largarAPergunta: () => void
}

/** As escolhas da próxima cidade: preferência da mão, fora do mapa e do desfazer. */
export const useObraDaCidade = create<EstadoDaObra>()((set) => ({
  escolhas: ESCOLHAS_DA_CIDADE,
  semente: null,
  obra: null,
  pergunta: null,
  mudarEscolhas: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda }, pergunta: null })),
  usarSemente: (semente) => set({ semente }),
  largarAPergunta: () => set({ pergunta: null }),
}))

interface Obra {
  readonly numero: number
  readonly cena: string
  readonly grade: number
  readonly deAntes: CidadeQueSai
  readonly total: number
  readonly pronta: Omit<CidadePronta, 'marca'>
  /** Só a cidade que nasceu sozinha no mapa dá lugar a outra sem pergunta. */
  readonly sozinha: boolean
  readonly pedido: PedidoDaObra
  /** A pilha do desfazer no passo desta obra. */
  passo: readonly MapData[]
  /** Quem faz a conta sem worker. */
  naPagina: ((pedido: PedidoDaObra) => LevaDaObra | null) | null
  comecou: boolean
  acabando: boolean
  pararDeOuvir: () => void
}

const AVISO_DO_TERREO = 'A cidade fica no térreo. Volte para o térreo e faça ela lá.'
const AVISO_SEM_LUGAR = 'A imagem de fundo ocupa o maior mapa que existe, e a cidade não cabe ao lado dela.'

let obra: Obra | null = null
let contador = 0
let aplicando = false

/** O mapa que mudou agora mudou pela obra, e não pela mão do mestre. */
export const aplicandoAObra = (): boolean => aplicando

function mudarOMapa(mudar: (map: MapData) => MapData, noPasso?: readonly MapData[]): boolean {
  aplicando = true
  try {
    return useMapStore.getState().mudarNaObra(mudar, noPasso)
  } finally {
    aplicando = false
  }
}

/** O recado do cartão; com outra ferramenta na mão, ele sai no aviso. */
function dizer(texto: string): void {
  useFerramentaDoBairro.getState().dizer(texto)
  if (useMapStore.getState().activeTool !== 'bairro') useToastStore.getState().push('info', texto, undefined, { chave: 'cidade-gesto' })
}

const quantas = ({ cidade }: MapData): CidadeQueSai => ({ casas: (cidade?.casas.length ?? 0) + (cidade?.abertas?.length ?? 0), bairros: cidade?.bairros.length ?? 0 })
const emTexto = ({ casas, bairros }: CidadeQueSai): string => `${casasEmTexto(casas)} em ${bairrosEmTexto(bairros)}`

function mandar(esta: Obra, pedido: PedidoDaObra): void {
  if (esta.naPagina === null && mandarAoFio(pedido)) return
  esta.naPagina ??= criarAtendente(() => performance.now())
  const atender = esta.naPagina
  setTimeout(() => {
    const leva = atender(pedido)
    if (leva !== null) voltou({ numero: pedido.numero, leva })
  }, 0)
}

function largar(): void {
  obra?.pararDeOuvir()
  obra = null
  useObraDaCidade.setState({ obra: null })
}

function voltou(volta: VoltaDaConta): void {
  if (!('leva' in volta) || obra === null || volta.numero !== obra.numero) return
  const esta = obra
  const { leva } = volta
  esta.comecou = true
  // A conta da próxima corre enquanto esta entra no mapa.
  if (!leva.fim && !esta.acabando) mandar(esta, { numero: esta.numero, obra: 'seguir' })
  const mudou = mudarOMapa((map) => {
    const comEla = comALeva(map, leva, esta.grade)
    if (!leva.fim || comEla.cidade === undefined) return comEla
    return { ...comEla, cidade: { ...comEla.cidade, pronta: { ...esta.pronta, marca: esta.sozinha ? marcaDaCidade(comEla) : '' } } }
  }, esta.passo)
  if (!mudou) {
    largar()
    return
  }
  const agora = quantas(useMapStore.getState().map)
  const nova: CidadeQueSai = { casas: agora.casas - esta.deAntes.casas, bairros: agora.bairros - esta.deAntes.bairros }
  if (!leva.fim) {
    useObraDaCidade.setState({ obra: { feitas: nova.casas, total: esta.total } })
    return
  }
  const parou = esta.acabando
  largar()
  dizer(nova.casas === 0 ? 'Não há chão livre para a cidade aqui. Ctrl+Z desfaz.' : `${parou ? 'Parou com' : 'Nasceram'} ${emTexto(nova)}. Ctrl+Z traz de volta o que havia.`)
}

ouvirOFio({
  aoVoltar: voltou,
  aoQuebrar: () => {
    if (obra === null) return
    // O worker que nem abriu não fez nada: a página faz desde o começo. O que quebrou no meio levou a conta, e fica o que nasceu.
    if (!obra.comecou) mandar(obra, obra.pedido)
    else largar()
  },
})

/** Acaba onde está: o que nasceu fica, com o campo em volta dele. */
export function pararAObra(): void {
  if (obra === null || obra.acabando) return
  obra.acabando = true
  mandar(obra, { numero: obra.numero, obra: 'fechar' })
}

/** O mestre mudou o mapa no meio? A porta que abre e a ficha que anda não contam. */
function mesmoTerreno(a: MapData, b: MapData): boolean {
  const paredes = (map: MapData): string => map.walls.map((w) => `${w.id}|${w.x1}|${w.y1}|${w.x2}|${w.y2}`).join()
  return a.cidade === b.cidade && (mesmosArredores(a, b) || (mesmosArredores(a, { ...b, walls: a.walls }) && paredes(a) === paredes(b)))
}

function ouvirOMestre(): () => void {
  return useMapStore.subscribe((s, antes) => {
    if (aplicando || obra === null || s.map === antes.map) return
    if (s.map.id !== obra.cena || mapChangeCause(s, antes) === 'history') {
      largar()
      return
    }
    // O passo que ele fez agora é o último da pilha: as próximas casas entram nele.
    obra.passo = s.past
    if (!mesmoTerreno(antes.map, s.map)) pararAObra()
  })
}

/** Ergue uma cidade de umas `casas` casas. `trocar` = o mestre já disse que a daqui pode sair. Peça por `erguerACidade` (`fazerACidade.ts`), que espera os gestos. */
export function erguer(casas: number, trocar: boolean): void {
  if (obra !== null) return
  const { map, pisoAtivo } = useMapStore.getState()
  const { escolhas, semente } = useObraDaCidade.getState()
  if (pisoAtivo !== 0) {
    dizer(AVISO_DO_TERREO)
    return
  }
  const lugar = lugarDaCidade(map, casas, escolhas, trocar)
  if (lugar.tipo === 'perguntar') {
    useObraDaCidade.setState({ pergunta: { casas, sai: lugar.sai } })
    return
  }
  if (lugar.tipo === 'semLugar') {
    dizer(AVISO_SEM_LUGAR)
    return
  }
  if (!mudarOMapa((m) => terrenoDaObra(m, lugar))) return
  const { map: terreno, past } = useMapStore.getState()
  const daVez = semente ?? outraSemente()
  contador += 1
  const pedido: PedidoDaObra = { numero: contador, obra: 'comecar', cena: cenaEmTexto(terreno), casas: lugar.casas, escolhas, semente: daVez, origem: lugar.origem }
  obra = {
    numero: contador, cena: terreno.id, grade: terreno.cidade?.grade ?? terreno.grid, deAntes: quantas(terreno), total: lugar.casas, sozinha: terreno.cidade === undefined,
    pronta: { semente: daVez, escolhas, origem: lugar.origem, lados: lugar.lados }, pedido, passo: past, naPagina: null, comecou: false, acabando: false, pararDeOuvir: ouvirOMestre(),
  }
  useFerramentaDoBairro.getState().escolher(null)
  useObraDaCidade.setState({ obra: { feitas: 0, total: lugar.casas }, pergunta: null })
  useAdventureStore.setState({ cameraRequest: { camera: null } })
  mandar(obra, pedido)
}

/** Tira a cidade do mapa. O chão, o tamanho dele e tudo o que não é dela ficam. */
export function comecarVazio(): void {
  const { map } = useMapStore.getState()
  if (map.cidade === undefined) {
    dizer('Não há cidade neste mapa.')
    return
  }
  const sai = quantas(map)
  if (mudarOMapa(semACidade)) dizer(`Saíram ${emTexto(sai)}. Ctrl+Z traz tudo de volta.`)
}
