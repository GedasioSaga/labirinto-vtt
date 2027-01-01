import { entre } from '../../regras/cidade/contas'
import type { CavernaParaPintar, MudouNaCaverna } from './cenaDaPintura'
import type { AzulejoPintado, MudancaDaCena, PedidoAoPintor, PedidoDeAzulejo } from './maoDoPintor'
import { ladoEmQuadrados } from './pintorDaRocha'

/**
 * AS MÃOS DO PINTOR DA CAVERNA: até três workers. Cada um prefere sempre o mesmo pedaço do mapa, porque o relevo de lá ele já
 * tem calculado. Sem worker, o mesmo pintor corre aqui, um azulejo por vez.
 */
export interface MaosDaCaverna {
  /** `mudou` null = outra caverna. */
  trocarCena: (versao: number, cena: CavernaParaPintar, mudou: MudouNaCaverna | null) => void
  /** Entrega os pedidos a quem está livre, na ordem da fila, e devolve os que saíram. `comPressa` = um por mão: o gesto muda tudo a cada instante. */
  repartir: (fila: readonly PedidoDeAzulejo[], comPressa: boolean) => PedidoDeAzulejo[]
  destruir: () => void
}

const MAIS_MAOS = 3
const NO_AR = 2
/** Lado do pedaço que cada mão adota, em quadrados. */
const REGIAO = 48

interface Mao {
  noAr: number
  mandar: (pedido: PedidoAoPintor) => void
  fechar: () => void
}

const cenaInteira = (versao: number, { L, A, falta, blocos, grao, aparencia, enfeites = {}, salas, degrau, passagens }: CavernaParaPintar): MudancaDaCena => ({ tipo: 'cena', versao, doZero: true, L, A, falta, blocos, sairam: [], cara: { grao, aparencia }, enfeites, salas, degrau, passagens, sujas: [] })

/** `aoChegar(null)` = as mãos quebraram e a página assumiu: o que estava no ar se pede de novo. */
export function abrirMaosDaCaverna(aoChegar: (azulejo: AzulejoPintado | null) => void): MaosDaCaverna {
  let viva = true
  let atual: { readonly versao: number; readonly cena: CavernaParaPintar } | null = null
  let maos: Mao[] = []

  function chegou(mao: Mao, azulejo: AzulejoPintado): void {
    mao.noAr -= 1
    if (viva) aoChegar(azulejo)
  }

  /** A mão da página: o pintor só é carregado se nenhum worker abriu. */
  function maoDaPagina(): Mao {
    const pintor = import('./maoDoPintor').then(({ criarMaoDoPintor }) => criarMaoDoPintor())
    const mao: Mao = {
      noAr: 0,
      mandar: (p) => {
        void pintor.then((atender) => {
          const fazer = (): void => {
            if (!viva) return
            const pintado = atender(p)
            if (pintado !== null) chegou(mao, pintado)
          }
          if (p.tipo === 'cena') fazer()
          else setTimeout(fazer, 0)
        })
      },
      fechar: () => undefined,
    }
    return mao
  }

  /** O worker que quebra leva todos: dali em diante quem pinta é a página, com a cena de agora. */
  function quebrou(evento: ErrorEvent): void {
    evento.preventDefault()
    if (!viva) return
    for (const mao of maos) mao.fechar()
    maos = [maoDaPagina()]
    if (atual !== null) maos[0].mandar(cenaInteira(atual.versao, atual.cena))
    aoChegar(null)
  }

  function abrirWorker(): Mao {
    const worker = new Worker(new URL('./azulejos.worker.ts', import.meta.url), { type: 'module' })
    const mao: Mao = { noAr: 0, mandar: (p) => worker.postMessage(p), fechar: () => worker.terminate() }
    worker.onmessage = (evento: MessageEvent<AzulejoPintado>) => chegou(mao, evento.data)
    worker.onerror = quebrou
    return mao
  }

  try {
    maos = typeof Worker === 'undefined' ? [maoDaPagina()] : Array.from({ length: entre((navigator.hardwareConcurrency || MAIS_MAOS + 1) - 1, 1, MAIS_MAOS) }, abrirWorker)
  } catch {
    maos = [maoDaPagina()]
  }

  const donaDe = ({ nivel, i, j }: PedidoDeAzulejo): number => {
    const l = ladoEmQuadrados(nivel)
    return (Math.floor(((i + 0.5) * l) / REGIAO) + Math.floor(((j + 0.5) * l) / REGIAO) * 2) % maos.length
  }

  return {
    trocarCena(versao, cena, mudou) {
      atual = { versao, cena }
      const { L, A, falta, grao, aparencia, enfeites = {}, salas, degrau, passagens } = cena
      const pedido = mudou === null ? cenaInteira(versao, cena) : { tipo: 'cena' as const, versao, doZero: false, L, A, falta, blocos: mudou.blocos, sairam: mudou.sairam, cara: mudou.cara ? { grao, aparencia } : null, enfeites: mudou.enfeites ? enfeites : null, salas: mudou.salas ? salas : null, degrau, passagens: mudou.passagens ? passagens : null, sujas: mudou.sujas }
      for (const mao of maos) mao.mandar(pedido)
    },
    repartir(fila, comPressa) {
      const resta = [...fila]
      const sairam: PedidoDeAzulejo[] = []
      maos.forEach((mao, qual) => {
        while (mao.noAr < (comPressa ? 1 : NO_AR) && resta.length > 0) {
          const dela = resta.findIndex((p) => donaDe(p) === qual)
          const [p] = resta.splice(Math.max(0, dela), 1)
          mao.noAr += 1
          // Campo por campo: quem pede guarda mais coisa no pedido, e ela não atravessa para o worker.
          mao.mandar({ tipo: 'pintar', chave: p.chave, nivel: p.nivel, i: p.i, j: p.j })
          sairam.push(p)
        }
      })
      return sairam
    },
    destruir() {
      viva = false
      for (const mao of maos) mao.fechar()
      maos = []
    },
  }
}
