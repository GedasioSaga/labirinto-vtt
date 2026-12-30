/**
 * ABRIR UMA CASA DA CIDADE (P31): a planta e os móveis saem do worker, e a casa entra no mapa num passo só do desfazer.
 * Escolher a casa já adianta a conta, então o clique em "Abrir esta casa" quase sempre a encontra pronta. A resposta só
 * vale se o telhado ainda estiver no lugar, na cena em que ele foi pedido.
 */
import { casaPorDentro, comACasaAberta, type CasaPronta, type PedidoDeAbrir } from '../../regras/cidade/abrirCasa'
import type { PedidoDaCasa } from '../../regras/cidade/abrirCasa.worker'
import { casasAbertas } from '../../regras/cidade/abertas'
import { N, X, Y, naPonte } from '../../regras/cidade/modelos'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDoBairro } from '../ferramentaDoBairro'
import { useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { marcarOnda } from './onda'

const DEMOROU_MS = 250
const ABRINDO = 'Abrindo a casa...'
const NAO_ABRE = 'A casa em cima da ponte não abre: ela sai e volta com a ponte.'
/** O telhado sai em círculo, do meio da casa para fora. */
const ONDA_DA_CASA_MS = 300
/** Cada casa aberta traz sala, paredes e móveis para o mapa: com tantas, ele começa a pesar. */
const MUITAS_ABERTAS = 200

interface Conta {
  readonly pedido: PedidoDeAbrir
  readonly pronta: Promise<CasaPronta>
}

const novoId = (): string => crypto.randomUUID()
/** A conta de cada telhado. A casa que o mestre moveu, ou a grade que ele mudou, é outro pedido. */
const contas = new WeakMap<CasaLeve, Conta>()
const esperando = new Map<number, { readonly pedido: PedidoDeAbrir; readonly entregar: (pronta: CasaPronta) => void }>()
let contador = 0
let worker: Worker | null = null
let semWorker = typeof Worker === 'undefined'

function abrirWorker(): Worker | null {
  if (semWorker || worker !== null) return worker
  try {
    worker = new Worker(new URL('../../regras/cidade/abrirCasa.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
    return null
  }
  worker.onmessage = (evento: MessageEvent<{ numero: number; pronta: CasaPronta }>) => {
    esperando.get(evento.data.numero)?.entregar(evento.data.pronta)
    esperando.delete(evento.data.numero)
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala o botão: a mesma conta corre aqui.
    evento.preventDefault()
    worker?.terminate()
    worker = null
    semWorker = true
    for (const { pedido, entregar } of esperando.values()) entregar(casaPorDentro(pedido, novoId))
    esperando.clear()
  }
  return worker
}

/** A casa `c` por dentro, pronta para entrar no mapa. `null` = o mapa não tem cidade, ou a casa está em cima de uma ponte. */
export function prepararCasa(map: MapData, c: CasaLeve): Promise<CasaPronta> | null {
  if (map.cidade === undefined || naPonte(c)) return null
  const pedido: PedidoDeAbrir = { c, grade: map.cidade.grade, grid: map.grid, epoca: map.epoca ?? 'medieval' }
  const guardada = contas.get(c)
  if (guardada !== undefined && guardada.pedido.grade === pedido.grade && guardada.pedido.grid === pedido.grid && guardada.pedido.epoca === pedido.epoca) return guardada.pronta
  const pronta = new Promise<CasaPronta>((entregar) => {
    const fio = abrirWorker()
    if (fio === null) {
      entregar(casaPorDentro(pedido, novoId))
      return
    }
    contador += 1
    esperando.set(contador, { pedido, entregar })
    fio.postMessage({ numero: contador, pedido } satisfies PedidoDaCasa)
  })
  contas.set(c, { pedido, pronta })
  return pronta
}

const telhado = (map: MapData, n: number): CasaLeve | undefined => map.cidade?.casas.find((c) => c[N] === n)

/** Adianta a conta da casa que o mestre escolheu. */
export function aquecerCasa(n: number): void {
  const { map } = useMapStore.getState()
  const c = telhado(map, n)
  if (c !== undefined) void prepararCasa(map, c)
}

/** O recado mora no cartão da ferramenta Bairro; com outra na mão, só um aviso aparece, e volta o id dele. */
function avisar(texto: string): string | null {
  if (useMapStore.getState().activeTool !== 'bairro') return useToastStore.getState().push('info', texto, undefined, { chave: 'abrindo-casa' })
  useFerramentaDoBairro.getState().dizer(texto)
  return null
}

/**
 * Abre a casa `n` da cena aberta ou, com `cena`, da cena de fundo (a jogadora bateu numa casa de lá). Devolve se ela abriu:
 * a casa apagada, movida ou de outra cena enquanto a conta corria não abre.
 */
export async function abrirCasa(n: number, cena?: string): Promise<boolean> {
  const { map } = useMapStore.getState()
  const aberta = cena === undefined || cena === map.id
  const daqui = aberta ? map : cenaDeFundo(cena)?.map
  const c = daqui === undefined ? undefined : telhado(daqui, n)
  if (c !== undefined && naPonte(c)) avisar(NAO_ABRE)
  const conta = daqui === undefined || c === undefined ? null : prepararCasa(daqui, c)
  if (daqui === undefined || c === undefined || conta === null) return false
  const avisos: string[] = []
  const relogio = setTimeout(() => {
    const aviso = avisar(ABRINDO)
    if (aviso !== null) avisos.push(aviso)
  }, DEMOROU_MS)
  const pronta = await conta
  clearTimeout(relogio)
  avisos.forEach(useToastStore.getState().dismiss)
  const naTela = useMapStore.getState().map.id === daqui.id
  if (naTela) marcarOnda({ x: c[X], y: c[Y], dura: ONDA_DA_CASA_MS })
  const abriu = naTela ? useMapStore.getState().porCasaAberta(c, pronta) : porNaCenaDeFundo(daqui.id, c, pronta)
  if (!abriu) marcarOnda(null)
  const { dizer, recado } = useFerramentaDoBairro.getState()
  if (abriu) {
    dizer('Casa aberta: só você vê os cômodos.')
    avisarQuandoSaoMuitas()
  } else if (recado === ABRINDO) dizer('')
  return abriu
}

/** Dois cliques numa casa, ou o botão do cartão: a leve abre, e a aberta ganha ou perde o telhado por cima dos cômodos. */
export function alternarTelhado(n: number): void {
  const { map, fecharTelhadoDaCasa } = useMapStore.getState()
  const aberta = casasAbertas(map).find((a) => a.c[N] === n)
  if (aberta === undefined) {
    void abrirCasa(n)
    return
  }
  const fechar = aberta.telhado !== 'fechado'
  marcarOnda({ x: aberta.c[X], y: aberta.c[Y], dura: ONDA_DA_CASA_MS })
  fecharTelhadoDaCasa(n, fechar)
  useFerramentaDoBairro.getState().dizer(fechar ? 'Telhado fechado.' : 'Casa aberta: só você vê os cômodos.')
}

function cenaDeFundo(mapaId: string): { readonly sceneId: string; readonly map: MapData } | undefined {
  for (const [sceneId, slot] of Object.entries(useAdventureStore.getState().cache)) if (slot.status === 'ok' && slot.map.id === mapaId) return { sceneId, map: slot.map }
  return undefined
}

function porNaCenaDeFundo(mapaId: string, c: CasaLeve, pronta: CasaPronta): boolean {
  const cena = cenaDeFundo(mapaId)
  if (cena === undefined || cena.map.cidade?.casas.includes(c) !== true) return false
  useAdventureStore.getState().passoNaCenaDeFundo(cena.sceneId, (m) => comACasaAberta(m, c, pronta, novoId))
  return true
}

function avisarQuandoSaoMuitas(): void {
  const quantas = useMapStore.getState().map.cidade?.abertas?.length ?? 0
  if (quantas === MUITAS_ABERTAS) useToastStore.getState().push('info', `Já são ${MUITAS_ABERTAS} casas abertas nesta cena. Cada uma pesa no mapa: apague as que não vai usar.`, undefined, { chave: 'casas-abertas' })
}
