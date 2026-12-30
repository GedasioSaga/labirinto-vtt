import { entre } from '../../regras/cidade/contas'
import type { PonteParaPintar, RelevoParaPintar } from './cenaDaPintura'
import type { DoPintor, MudancaDaCena, PedidoAoPintor, PedidoDeAzulejo } from './maoDoPintor'
import { ladoEmQuadrados } from './medidas'

/**
 * AS MÃOS DO PINTOR DO RELEVO: até três workers. Cada um prefere sempre o mesmo pedaço do mapa, porque a altura de lá ele já tem
 * calculada. Sem worker, o mesmo pintor corre aqui, um azulejo por vez.
 */
export interface MaosDoRelevo {
  /** `sujas` null = outro relevo. */
  trocarCena: (versao: number, cena: RelevoParaPintar, sujas: MudancaDaCena['sujas']) => void
  /** Entrega os pedidos a quem está livre, na ordem da fila, e devolve os que saíram. */
  repartir: (fila: readonly PedidoDeAzulejo[]) => PedidoDeAzulejo[]
  pintarPonte: (chave: string, ponte: PonteParaPintar) => void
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

/** `aoChegar(null)` = as mãos quebraram e a página assumiu: o que estava no ar se pede de novo. */
export function abrirMaosDoRelevo(aoChegar: (pintado: DoPintor | null) => void): MaosDoRelevo {
  let viva = true
  let atual: MudancaDaCena | null = null
  let maos: Mao[] = []
  let vezDaPonte = 0

  function chegou(mao: Mao, pintado: DoPintor): void {
    if (pintado.tipo === 'azulejo') mao.noAr -= 1
    if (viva) aoChegar(pintado)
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
    if (atual !== null) maos[0].mandar({ ...atual, sujas: null })
    aoChegar(null)
  }

  function abrirWorker(): Mao {
    const worker = new Worker(new URL('./azulejos.worker.ts', import.meta.url), { type: 'module' })
    const mao: Mao = { noAr: 0, mandar: (p) => worker.postMessage(p), fechar: () => worker.terminate() }
    worker.onmessage = (evento: MessageEvent<DoPintor>) => chegou(mao, evento.data)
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
    trocarCena(versao, cena, sujas) {
      atual = { tipo: 'cena', versao, cena, sujas }
      for (const mao of maos) mao.mandar(atual)
    },
    repartir(fila) {
      const resta = [...fila]
      const sairam: PedidoDeAzulejo[] = []
      maos.forEach((mao, qual) => {
        while (mao.noAr < NO_AR && resta.length > 0) {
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
    pintarPonte(chave, ponte) {
      vezDaPonte += 1
      maos[vezDaPonte % maos.length]?.mandar({ tipo: 'ponte', chave, ponte })
    },
    destruir() {
      viva = false
      for (const mao of maos) mao.fechar()
      maos = []
    },
  }
}
