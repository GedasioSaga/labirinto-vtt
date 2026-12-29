import type { AzulejoPintado, PedidoAoPintor } from './azulejos.worker'
import type { AndarDaCidade, CenaDoPintor } from './pintor'

/**
 * AS MÃOS DO PINTOR DA CIDADE (P30): um worker para os quintais e dois para os telhados. Cada um dos dois prefere sempre
 * o mesmo pedaço da cidade: os telhados de lá ele já tem pintados. Sem worker, o mesmo pintor corre aqui, um por vez.
 */
export interface PedidoDeAzulejo {
  readonly chave: string
  readonly andar: AndarDaCidade
  readonly nivel: number
  readonly i: number
  readonly j: number
}

export interface MaosDaCidade {
  trocarCena: (versao: number, cena: CenaDoPintor) => void
  /** Entrega os pedidos a quem está livre, na ordem da fila, e devolve os que saíram. */
  repartir: (fila: readonly PedidoDeAzulejo[]) => PedidoDeAzulejo[]
  destruir: () => void
}

/** Dois por mão: ela não para entre um quadro e outro, e pouco se pinta à toa quando a vista muda. */
const NO_AR = 2
/** O lado do pedaço da cidade que cada mão dos telhados prefere, em azulejos do nível 3. */
const VIZINHANCA = 3

interface Mao {
  readonly andares: readonly AndarDaCidade[]
  /** 0 ou 1: a vizinhança dela. */
  readonly lado: number
  noAr: number
  mandar: (pedido: PedidoAoPintor) => void
  fechar: () => void
}

const lado = ({ nivel, i, j }: PedidoDeAzulejo): number => {
  const k = 2 ** (nivel - VIZINHANCA)
  return (Math.floor(i * k) + Math.floor(j * k)) & 1
}

export function abrirMaosDaCidade(aoChegar: (azulejo: AzulejoPintado) => void): MaosDaCidade {
  let viva = true
  let ultimaCena: Extract<PedidoAoPintor, { tipo: 'cena' }> | null = null
  let maos: Mao[] = []

  function chegou(mao: Mao, azulejo: AzulejoPintado): void {
    mao.noAr -= 1
    if (viva) aoChegar(azulejo)
  }

  /** A mão da página: o pintor só é carregado se nenhum worker abriu. */
  function maoDaPagina(): Mao {
    const pintor = import('./pintor').then(({ criarPintor }) => criarPintor())
    let versao = 0
    const mao: Mao = {
      andares: ['quintal', 'telhado'],
      lado: 0,
      noAr: 0,
      mandar: (p) => {
        void pintor.then((pronto) => {
          if (!viva) return
          if (p.tipo === 'cena') {
            versao = p.versao
            // O texto é o `JSON.stringify` de `trocarCena`, logo abaixo.
            pronto.trocarCena(JSON.parse(p.cena) as CenaDoPintor)
          } else setTimeout(() => viva && chegou(mao, { chave: p.chave, versao, pixels: pronto.pintarAzulejo(p.andar, p.nivel, p.i, p.j) }), 0)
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
    if (ultimaCena !== null) maos[0].mandar(ultimaCena)
    aoChegar({ chave: '', versao: 0, pixels: null })
  }

  function abrirWorker(andar: AndarDaCidade, qual: number): Mao {
    const worker = new Worker(new URL('./azulejos.worker.ts', import.meta.url), { type: 'module' })
    const mao: Mao = { andares: [andar], lado: qual, noAr: 0, mandar: (p) => worker.postMessage(p), fechar: () => worker.terminate() }
    worker.onmessage = (evento: MessageEvent<AzulejoPintado>) => chegou(mao, evento.data)
    worker.onerror = quebrou
    return mao
  }

  try {
    maos = typeof Worker === 'undefined' ? [maoDaPagina()] : [abrirWorker('quintal', 0), abrirWorker('telhado', 0), abrirWorker('telhado', 1)]
  } catch {
    maos = [maoDaPagina()]
  }

  return {
    trocarCena(versao, cena) {
      ultimaCena = { tipo: 'cena', versao, cena: JSON.stringify(cena) }
      for (const mao of maos) mao.mandar(ultimaCena)
    },
    repartir(fila) {
      const resta = [...fila]
      const sairam: PedidoDeAzulejo[] = []
      for (const mao of maos) {
        while (mao.noAr < NO_AR) {
          const dela = resta.findIndex((p) => mao.andares.includes(p.andar) && lado(p) === mao.lado)
          const onde = dela >= 0 ? dela : resta.findIndex((p) => mao.andares.includes(p.andar))
          if (onde < 0) break
          const [p] = resta.splice(onde, 1)
          mao.noAr += 1
          // Campo por campo: quem pede guarda mais coisa no pedido (a textura de antes), e ela não atravessa para o worker.
          mao.mandar({ tipo: 'pintar', chave: p.chave, andar: p.andar, nivel: p.nivel, i: p.i, j: p.j })
          sairam.push(p)
        }
      }
      return sairam
    },
    destruir() {
      viva = false
      for (const mao of maos) mao.fechar()
      maos = []
    },
  }
}
