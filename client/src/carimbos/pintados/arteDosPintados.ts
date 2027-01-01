/**
 * A ARTE DAS PEÇAS VISTAS DE CIMA, pedida pela página (22/12/2026, item 16).
 *
 * Cada desenho custa de 10 a 140 ms: oito copas novas de uma vez, na thread da página, travariam a tela por mais de meio
 * segundo. Quem pinta são trabalhadores (`pintados.worker.ts`), com a mesma conta. A fila mora aqui e cada um leva um
 * pedido por vez, então quem tem pressa passa na frente: o esboço do mapa, depois a arte cheia do mapa, depois a
 * miniatura do painel. No mapa, o pedido mais novo sai primeiro: a cena que acabou de abrir não espera a anterior.
 *
 * Sem trabalhador (o navegador recusa, o arquivo não carrega, o jsdom dos testes), a mesma fila anda na thread da
 * página em fatias de poucos ms, e os desenhos chegam por `import()`: nada deles entra no pacote de partida.
 */
import { FATIA_DO_LADRILHO_MS } from '../../texturas/ladrilhos'
import { silhuetaDaSombra, type ArteEmTela } from '../arte'
import type { SombraDoCarimbo } from '../embutidos'
import { QUADRO_CENTRADO, type PintarDeCima } from './definicao'

/** O pedido que vai ao trabalhador. */
export interface PedidoDePintura {
  readonly pedido: number
  readonly id: string
  readonly variante: number
  readonly lado: number
}

/** O que ele manda de volta: o aviso de que abriu, os pixels de um pedido, ou que não deu. */
export type RespostaDaPintura =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'pintada'; readonly pedido: number; readonly pixels: Uint8ClampedArray }
  | { readonly tipo: 'erro'; readonly pedido: number }

/** A vez na fila: o menor número passa na frente. */
export const VEZ = { esboco: 0, cheia: 1, miniatura: 2 } as const
type Vez = (typeof VEZ)[keyof typeof VEZ]

interface Espera extends PedidoDePintura {
  readonly vez: Vez
  readonly resolver: (pixels: Uint8ClampedArray | null) => void
}

interface Trabalhador {
  readonly canal: Worker
  pronto: boolean
  atual: Espera | null
  relogio: ReturnType<typeof setTimeout> | null
}

/** Tempo para o trabalhador carregar e dizer "pronto"; passou, a fila anda em fatias na página. */
const ESPERA_DO_TRABALHADOR_MS = 20_000
/** No máximo três: cada um guarda uma cópia dos desenhos, e o resto do jogo também usa a máquina. */
const TRABALHADORES_NO_MAXIMO = 3
const NUCLEOS_POR_TRABALHADOR = 3
/** O esboço tem um quarto do lado: custa 1/16 da arte cheia. */
const REDUCAO_DO_ESBOCO = 4
/** O arquivo dos desenhos que não baixou (a rede do jogador oscilou) é pedido de novo. */
const TENTATIVAS_DE_BAIXAR = 3
const ESPERA_ENTRE_TENTATIVAS_MS = 2000

const fila: Espera[] = []
const trabalhadores: Trabalhador[] = []
let semTrabalhador = false
let pintandoAqui = false
let proximoPedido = 1

function passaNaFrente(a: Espera, b: Espera): boolean {
  if (a.vez !== b.vez) return a.vez < b.vez
  // No painel, a ordem da grade; no mapa, o mais novo.
  return a.vez === VEZ.miniatura ? a.pedido < b.pedido : a.pedido > b.pedido
}

function tirarDaFila(): Espera | undefined {
  let melhor = 0
  for (let i = 1; i < fila.length; i += 1) if (passaNaFrente(fila[i], fila[melhor])) melhor = i
  return fila.splice(melhor, 1).at(0)
}

/** Os pixels de um desenho, na vez dele; `null` = não deu. */
export function pixelsDaPeca(id: string, variante: number, lado: number, vez: Vez): Promise<Uint8ClampedArray | null> {
  return new Promise((resolver) => {
    fila.push({ pedido: proximoPedido, id, variante, lado, vez, resolver })
    proximoPedido += 1
    andar()
  })
}

function quantosTrabalhadores(): number {
  return Math.min(TRABALHADORES_NO_MAXIMO, Math.max(1, Math.floor((navigator.hardwareConcurrency || 1) / NUCLEOS_POR_TRABALHADOR)))
}

function andar(): void {
  if (!semTrabalhador && typeof Worker === 'undefined') semTrabalhador = true
  if (semTrabalhador) {
    void pintarNaPagina()
    return
  }
  for (const t of trabalhadores) if (t.atual === null) entregar(t)
  // O segundo só abre depois que o primeiro carregou: na partida, a rede e o disco são de todos.
  if (fila.length > 0 && trabalhadores.length < quantosTrabalhadores() && trabalhadores.every((t) => t.pronto)) abrirTrabalhador()
}

function entregar(t: Trabalhador): void {
  const espera = tirarDaFila()
  if (espera === undefined) return
  t.atual = espera
  const pedido: PedidoDePintura = { pedido: espera.pedido, id: espera.id, variante: espera.variante, lado: espera.lado }
  t.canal.postMessage(pedido)
}

function abrirTrabalhador(): void {
  let canal: Worker
  try {
    // O `new URL(..., import.meta.url)` é o que o Vite reconhece para empacotar o trabalhador à parte.
    canal = new Worker(new URL('./pintados.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    dispensarTrabalhadores()
    return
  }
  const t: Trabalhador = { canal, pronto: false, atual: null, relogio: setTimeout(dispensarTrabalhadores, ESPERA_DO_TRABALHADOR_MS) }
  canal.onmessage = (evento) => receber(t, evento.data)
  canal.onerror = (evento) => {
    // O erro vira a volta às fatias: sem isto o navegador o repete no console como erro não tratado.
    evento.preventDefault()
    dispensarTrabalhadores()
  }
  trabalhadores.push(t)
  entregar(t)
}

/** Lê a mensagem do trabalhador; forma estranha = `null` (ignorada). */
function respostaDaPintura(valor: unknown): RespostaDaPintura | null {
  if (typeof valor !== 'object' || valor === null || !('tipo' in valor)) return null
  if (valor.tipo === 'pronto') return { tipo: 'pronto' }
  if (!('pedido' in valor) || typeof valor.pedido !== 'number') return null
  if (valor.tipo === 'erro') return { tipo: 'erro', pedido: valor.pedido }
  if (valor.tipo === 'pintada' && 'pixels' in valor && valor.pixels instanceof Uint8ClampedArray) return { tipo: 'pintada', pedido: valor.pedido, pixels: valor.pixels }
  return null
}

function receber(t: Trabalhador, mensagem: unknown): void {
  const resposta = respostaDaPintura(mensagem)
  if (resposta === null) return
  if (t.relogio !== null) clearTimeout(t.relogio)
  t.relogio = null
  t.pronto = true
  if (resposta.tipo !== 'pronto' && t.atual?.pedido === resposta.pedido) {
    const espera = t.atual
    t.atual = null
    espera.resolver(resposta.tipo === 'pintada' ? resposta.pixels : null)
  }
  andar()
}

/** Um deles falhou: fecham todos, e o que estava com eles volta para a fila, que segue em fatias na página. */
function dispensarTrabalhadores(): void {
  semTrabalhador = true
  for (const t of trabalhadores.splice(0)) {
    if (t.relogio !== null) clearTimeout(t.relogio)
    t.canal.onmessage = null
    t.canal.onerror = null
    t.canal.terminate()
    if (t.atual !== null) fila.push(t.atual)
  }
  andar()
}

function esperar(ms: number): Promise<void> {
  return new Promise((ok) => setTimeout(ok, ms))
}

async function baixarDesenhos(tentativa = 1): Promise<{ pintar: (e: Espera) => Generator<void, Uint8ClampedArray, void> | null } | null> {
  try {
    const [{ desenhoDoTipo }, { pintarNoQuadro }] = await Promise.all([import('./indice'), import('./pintarNoQuadro')])
    return {
      pintar: (e) => {
        const peca = desenhoDoTipo(e.id)
        return peca === undefined ? null : pintarNoQuadro(peca, e.variante, e.lado)
      },
    }
  } catch (erro) {
    if (tentativa >= TENTATIVAS_DE_BAIXAR) {
      console.warn('[carimbos] os desenhos vistos de cima não carregaram', erro)
      return null
    }
    await esperar(ESPERA_ENTRE_TENTATIVAS_MS)
    return baixarDesenhos(tentativa + 1)
  }
}

/** Anda o desenho em fatias curtas, dando a vez à tela entre elas. */
async function emFatias(passos: Generator<void, Uint8ClampedArray, void>): Promise<Uint8ClampedArray> {
  let fim = performance.now() + FATIA_DO_LADRILHO_MS
  for (;;) {
    const passo = passos.next()
    if (passo.done === true) return passo.value
    if (performance.now() < fim) continue
    await esperar(0)
    fim = performance.now() + FATIA_DO_LADRILHO_MS
  }
}

/** A volta: a mesma fila, um desenho por vez, na thread da página. */
async function pintarNaPagina(): Promise<void> {
  if (pintandoAqui) return
  pintandoAqui = true
  const desenhos = await baixarDesenhos()
  for (let espera = tirarDaFila(); espera !== undefined; espera = tirarDaFila()) {
    let pixels: Uint8ClampedArray | null = null
    try {
      const passos = desenhos?.pintar(espera) ?? null
      if (passos !== null) pixels = await emFatias(passos)
    } catch (erro) {
      console.warn('[carimbos] o desenho falhou', espera.id, erro)
    }
    espera.resolver(pixels)
  }
  pintandoAqui = false
}

function telaDosPixels(pixels: Uint8ClampedArray, lado: number): HTMLCanvasElement | null {
  const tela = document.createElement('canvas')
  tela.width = lado
  tela.height = lado
  const g = tela.getContext('2d')
  if (g === null) return null
  const imagem = g.createImageData(lado, lado)
  imagem.data.set(pixels)
  g.putImageData(imagem, 0, 0)
  return tela
}

/** O `pintar` da ficha: a arte da peça `id`, com o esboço antes para quem o pede (o mapa). */
export function pintorDe(id: string, sombra: SombraDoCarimbo): PintarDeCima {
  const chao = sombra === 'nenhuma'
  const arteDe = (pixels: Uint8ClampedArray | null, lado: number, silhuetaPronta: HTMLCanvasElement | null): ArteEmTela | null => {
    const corpo = pixels === null ? null : telaDosPixels(pixels, lado)
    if (corpo === null) return null
    return { corpo, quadro: QUADRO_CENTRADO, sombra: chao ? null : (silhuetaPronta ?? silhuetaDaSombra(corpo, QUADRO_CENTRADO, sombra)), chao }
  }
  return async (variante, lado, aoEsbocar) => {
    let silhueta: HTMLCanvasElement | null = null
    let chegou = false
    if (aoEsbocar !== undefined) {
      const ladoDoEsboco = Math.round(lado / REDUCAO_DO_ESBOCO)
      void pixelsDaPeca(id, variante, ladoDoEsboco, VEZ.esboco).then((pixels) => {
        const esboco = chegou ? null : arteDe(pixels, ladoDoEsboco, null)
        if (esboco === null) return
        // A sombra é macia: a do esboço já serve, e a arte cheia a reaproveita sem repintar a camada.
        silhueta = esboco.sombra
        aoEsbocar(esboco)
      })
    }
    const pixels = await pixelsDaPeca(id, variante, lado, aoEsbocar === undefined ? VEZ.miniatura : VEZ.cheia)
    chegou = true
    return arteDe(pixels, lado, silhueta)
  }
}
