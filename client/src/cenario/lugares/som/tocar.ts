// TOCAR O SOM DE UM LUGAR. A onda é escrita antes, fora da página (`escritor.worker.ts`), para o primeiro toque sair na hora e nada travar.
// O volume é o dos efeitos da mesa vezes o do pino, e pode mudar com a animação no ar.
import { obterSaidaDeSom, type BufferDeSom, type ContextoDeSom } from '../../../lib/sons/contexto'
import { type OpcoesDaCena } from '../dados'
import { duracaoDe } from '../motor/encenar'
import type { Partitura } from '../motor/tipos'
import { TAXA, type Pista } from './instrumentos'
import { escreverSom } from './sons'

/** Some em 0,12 s para não estalar. */
const SAI_S = 0.12
/** Rampa exponencial não aceita 0. */
const SILENCIO = 0.0001
/** Cada som pronto pesa uns 2 MB: só os últimos ficam. */
const SONS_GUARDADOS = 6

export interface PedidoDeSom {
  id: number
  estilo: Partitura
  opcoes: OpcoesDaCena
}
export interface SomEscrito {
  id: number
  lados: Pista[]
}
export interface SomNoAr {
  volume(v: number): void
  calar(): void
}

const prontos = new Map<string, Promise<Pista[] | null>>()
const chave = (estilo: Partitura, o: OpcoesDaCena): string => `${estilo.info.id}|${duracaoDe(estilo, o).toFixed(2)}|${o.curta ? 'c' : ''}${o.reduzirMovimento ? 'm' : ''}`

let escritor: Worker | null = null
let ultimoPedido = 0
/** O escritor fica no ar enquanto houver pedido; sem nenhum, a página o solta. */
const esperando = new Map<number, (lados: Pista[] | null) => void>()
function soltarEscritor(): void {
  escritor?.terminate()
  escritor = null
}
function pedirAoEscritor(estilo: Partitura, opcoes: OpcoesDaCena): Promise<Pista[] | null> {
  if (escritor === null) {
    escritor = new Worker(new URL('./escritor.worker.ts', import.meta.url), { type: 'module' })
    escritor.addEventListener('message', ({ data }: MessageEvent<SomEscrito>) => {
      esperando.get(data.id)?.(data.lados)
      esperando.delete(data.id)
      if (esperando.size === 0) soltarEscritor()
    })
    // Sem o escritor a animação toca muda: o som é um extra, e quem espera não pode ficar preso.
    escritor.addEventListener('error', () => {
      for (const segue of esperando.values()) segue(null)
      esperando.clear()
      soltarEscritor()
    })
  }
  const pedido: PedidoDeSom = { id: ++ultimoPedido, estilo: { info: estilo.info, sons: estilo.sons }, opcoes }
  const fio = escritor
  return new Promise((segue) => {
    esperando.set(pedido.id, segue)
    fio.postMessage(pedido)
  })
}
async function escreverAquiMesmo(estilo: Partitura, opcoes: OpcoesDaCena): Promise<Pista[]> {
  const g = escreverSom(estilo, opcoes)
  let r = g.next()
  while (!r.done) {
    await new Promise((segue) => setTimeout(segue, 0))
    r = g.next()
  }
  return r.value
}

/** Deixa o som desta escolha pronto. Chamar de novo com a mesma escolha não custa nada. */
export function prepararSom(estilo: Partitura, o: OpcoesDaCena): Promise<Pista[] | null> {
  // Sem saída de som (antes do primeiro gesto, ou navegador sem áudio) não há para que escrever.
  if (o.volume <= 0 || obterSaidaDeSom() === null) return Promise.resolve(null)
  const k = chave(estilo, o)
  const feito = prontos.get(k)
  if (feito !== undefined) return feito
  const novo = typeof Worker === 'undefined' ? escreverAquiMesmo(estilo, o) : pedirAoEscritor(estilo, o)
  prontos.set(k, novo)
  // O que falhou não fica guardado como mudo.
  void novo.then((lados) => { if (lados === null) prontos.delete(k) })
  const maisVelho = prontos.keys().next().value
  if (prontos.size > SONS_GUARDADOS && maisVelho !== undefined) prontos.delete(maisVelho)
  return novo
}

function naMemoriaDoSom(ctx: ContextoDeSom<AudioNode>, lados: readonly Pista[]): BufferDeSom {
  const onda = ctx.createBuffer(lados.length, lados[0].length, TAXA)
  lados.forEach((lado, i) => onda.getChannelData(i).set(lado))
  return onda
}

/** Toca junto com o relógio da animação, que está no segundo `desde`. */
export function tocarLugar(estilo: Partitura, o: OpcoesDaCena, desde: number): SomNoAr {
  let calado = false
  let volume = o.volume
  let noAr: { ganho: (alvo: number, emS: number) => void; parar: (emS: number) => void } | null = null
  const inicio = performance.now() - desde * 1000
  void prepararSom(estilo, o).then((lados) => {
    const saida = obterSaidaDeSom()
    if (calado || lados === null || saida === null) return
    const { ctx } = saida
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
    const atraso = (performance.now() - inicio) / 1000
    if (atraso >= lados[0].length / TAXA) return
    const fonte = ctx.createBufferSource()
    const ganho = ctx.createGain()
    let agora = Math.max(SILENCIO, volume)
    fonte.buffer = naMemoriaDoSom(ctx, lados)
    ganho.gain.setValueAtTime(agora, ctx.currentTime)
    fonte.connect(ganho)
    // Direto na saída, como a revelação de hoje: o abafador dos sons de clima comeria os agudos.
    ganho.connect(ctx.destination)
    fonte.start(0, atraso)
    noAr = {
      ganho: (alvo, emS) => {
        ganho.gain.setValueAtTime(agora, ctx.currentTime)
        agora = Math.max(SILENCIO, alvo)
        ganho.gain.exponentialRampToValueAtTime(agora, ctx.currentTime + emS)
      },
      parar: (emS) => fonte.stop(ctx.currentTime + emS),
    }
  })
  return {
    volume(v) {
      volume = v
      noAr?.ganho(v, SAI_S)
    },
    calar() {
      if (calado) return
      calado = true
      noAr?.ganho(0, SAI_S)
      noAr?.parar(SAI_S * 2)
    },
  }
}
