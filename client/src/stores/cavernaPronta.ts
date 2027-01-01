/**
 * FAZER A CAVERNA PRONTA: o que o cartão escolhe, a conta no worker e a troca num passo só do desfazer. Se o mapa mudou enquanto a conta
 * corria, ela é refeita sobre o de agora, para não cavar por cima do que o mestre acabou de pôr. A ficha que anda não conta.
 */
import { create } from 'zustand'
import { avisarCamadaOculta } from '../lib/avisoCamadaTravada'
import { isLayerVisible } from '../lib/layers'
import { cavernaDoPiso, comoNasce } from '../regras/caverna/noMapa'
import type { PedidoAoFio, VoltaDoFio } from '../regras/caverna/pronta/conta.worker'
import { CAVERNAS_PRONTAS, ESCOLHAS_DE_FABRICA } from '../regras/caverna/pronta/escolhas'
import { fazerAPronta, mexida, semAPronta, type PedidoDaCaverna, type ProntaFeita } from '../regras/caverna/pronta/fazer'
import { lugarDaPronta, oQueAContaLe } from '../regras/caverna/pronta/lugar'
import type { MapData } from '../types/map'
import type { CavernaDoMapa, CavernaPronta, EscolhasDaPronta, TipoDaPronta } from '../types/mapa/caverna'
import { useAdventureStore } from './adventureStore'
import { outraSemente } from './cidade/fioDaConta'
import { CARAS_DE_FABRICA, useFerramentaDaCaverna } from './ferramentaDaCaverna'
import { useMapStore } from './mapStore'

/** Trocar uma caverna que tem a mão do mestre pede um sim. */
interface PerguntaDaPronta {
  readonly tipo: TipoDaPronta
  readonly semente: number | null
  /** A caverna de que se falou: mudou ela, ou o andar, a pergunta não vale mais. */
  readonly caverna: CavernaDoMapa
}

interface CavernaProntaState {
  readonly escolhas: EscolhasDaPronta
  /** `null` = sorteia a cada caverna. */
  readonly semente: number | null
  readonly fazendo: TipoDaPronta | null
  readonly pergunta: PerguntaDaPronta | null
  readonly mudarEscolhas: (muda: Partial<EscolhasDaPronta>) => void
  readonly voltarAoDeFabrica: () => void
  readonly usarSemente: (semente: number | null) => void
  readonly usarAsDe: (pronta: CavernaPronta) => void
  readonly largarAPergunta: () => void
}

export const useCavernaPronta = create<CavernaProntaState>((set) => ({
  escolhas: ESCOLHAS_DE_FABRICA,
  semente: null,
  fazendo: null,
  pergunta: null,
  mudarEscolhas: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  voltarAoDeFabrica: () => set({ escolhas: ESCOLHAS_DE_FABRICA, semente: null }),
  usarSemente: (semente) => set({ semente }),
  usarAsDe: ({ escolhas, semente }) => set({ escolhas, semente }),
  largarAPergunta: () => set({ pergunta: null }),
}))

const NAO_CABE = 'Não há lugar para ela: o mapa já está no maior tamanho.'
const MUDOU_DEMAIS = 'O mapa mudou enquanto a caverna nascia. Tente de novo.'
/** Quantas vezes a conta recomeça se o mapa muda no meio dela. */
const TENTATIVAS = 3

let fio: Worker | null = null
let semWorker = typeof Worker === 'undefined'
let numero = 0

function abrir(): Worker | null {
  if (semWorker || fio !== null) return fio
  try {
    fio = new Worker(new URL('../regras/caverna/pronta/conta.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
  }
  return fio
}

/** A imagem das fichas não entra na conta, e copiá-la para o worker custaria mais que ela. */
const semRetratos = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, image: null })) })

function contar(map: MapData, pedido: PedidoDaCaverna): Promise<ProntaFeita> {
  const naPagina = (): ProntaFeita => fazerAPronta(map, pedido, () => crypto.randomUUID())
  const worker = abrir()
  if (worker === null) return Promise.resolve().then(naPagina)
  numero += 1
  const meu = numero
  return new Promise((entregar, falhar) => {
    worker.onmessage = ({ data }: MessageEvent<VoltaDoFio>) => {
      if (data.numero === meu) entregar(data.feita)
    }
    worker.onerror = (evento) => {
      // O worker que não carrega não cala o botão: a mesma conta corre aqui (segura a tela, mas sai).
      evento.preventDefault()
      worker.terminate()
      fio = null
      semWorker = true
      try {
        entregar(naPagina())
      } catch (erro) {
        falhar(erro)
      }
    }
    worker.postMessage({ numero: meu, map: semRetratos(map), pedido } satisfies PedidoAoFio)
  })
}

/** A que está no andar como o botão a fez, pela semente dela. `null` = foi cavada à mão, ou a conta de hoje não a refaz igual. */
async function comoNasceu(livre: MapData, piso: number, { pronta, casca }: CavernaDoMapa): Promise<CavernaDoMapa | null> {
  if (pronta === undefined) return null
  const { tipo, semente, escolhas, marca } = pronta
  const lugar = lugarDaPronta(livre, piso, escolhas.tamanho)
  if (lugar === null) return null
  const { caverna } = await contar({ ...livre, width: lugar.largura, height: lugar.altura }, { tipo, semente, escolhas, piso, canto: lugar.canto, rocha: casca === undefined ? 'tudo' : 'volta', caras: CARAS_DE_FABRICA })
  return caverna.pronta?.marca === marca ? caverna : null
}

/** Uma caverna pronta neste andar. `trocar` = o mestre já disse sim à troca da que ele cavou; `guardar` = o que ele mexeu vai por cima da nova. */
export async function fazerACavernaPronta(tipo: TipoDaPronta, { semente: pedida = null, trocar = false, guardar = false }: { readonly semente?: number | null; readonly trocar?: boolean; readonly guardar?: boolean } = {}): Promise<void> {
  const { fazendo, escolhas, semente: doCartao } = useCavernaPronta.getState()
  if (fazendo !== null) return
  const { map: antes, pisoAtivo: piso, cavernaProntaBarrada } = useMapStore.getState()
  const { dizer, tocar, encheOVazio } = useFerramentaDaCaverna.getState()
  if (cavernaProntaBarrada()) return
  if (!isLayerVisible(antes.hiddenLayers, 'objetos')) {
    avisarCamadaOculta('objetos')
    return
  }
  const deAgora = cavernaDoPiso(antes, piso)
  if (deAgora !== undefined && mexida(deAgora) && !trocar) {
    useCavernaPronta.setState({ pergunta: { tipo, semente: pedida, caverna: deAgora } })
    return
  }
  const semente = pedida ?? doCartao ?? outraSemente()
  useCavernaPronta.setState({ fazendo: tipo, pergunta: null })
  try {
    for (let tenta = 0; tenta < TENTATIVAS; tenta += 1) {
      const { map } = useMapStore.getState()
      if (map.id !== antes.id) return
      const livre = semAPronta(map, piso)
      const lugar = lugarDaPronta(livre, piso, escolhas.tamanho)
      if (lugar === null) {
        dizer(NAO_CABE)
        return
      }
      const rocha = comoNasce(livre, piso, encheOVazio)
      const feita = await contar({ ...livre, width: lugar.largura, height: lugar.altura }, { tipo, semente, escolhas, piso, canto: lugar.canto, rocha, caras: CARAS_DE_FABRICA })
      const original = deAgora !== undefined && guardar ? await comoNasceu(livre, piso, deAgora) : null
      const agora = useMapStore.getState()
      if (agora.map.id !== antes.id) return
      if (oQueAContaLe.some((campo) => agora.map[campo] !== map[campo])) continue
      const avisos = agora.porACavernaPronta(feita, lugar, piso, deAgora === undefined ? undefined : { antes: deAgora, original, tudo: guardar })
      if (avisos === null) return
      tocar(null)
      const cresceu = lugar.largura !== map.width || lugar.altura !== map.height
      const nome = CAVERNAS_PRONTAS.find((c) => c.id === tipo)?.nome ?? ''
      dizer([`${nome} pronta. Um Ctrl+Z desfaz tudo.`, ...(cresceu ? [`O mapa foi de ${map.width} x ${map.height} para ${lugar.largura} x ${lugar.altura} quadrados.`] : []), ...avisos].join(' '))
      if (cresceu || deAgora === undefined) useAdventureStore.setState({ cameraRequest: { camera: null } })
      return
    }
    dizer(MUDOU_DEMAIS)
  } catch {
    dizer('A caverna não ficou pronta. Tente outra semente.')
  } finally {
    useCavernaPronta.setState({ fazendo: null })
  }
}

/** Outra do mesmo tipo, com outra semente. */
export const outraCavernaPronta = (tipo: TipoDaPronta): Promise<void> => fazerACavernaPronta(tipo, { semente: outraSemente() })
