import { atom, type Editor, type TLShape, type TLShapeId, type TLStore } from 'tldraw'

/**
 * O QUADRO GRANDE ENTRA EM LEVAS (24/12/2026, plano P5). O tldraw monta todas
 * as formas da página de uma vez, também as que estão fora da vista, e um
 * quadro de sessão com centenas de cartões e imagens travava a tela ao abrir.
 * Aqui elas ficam escondidas (`getShapeVisibility`) e aparecem um tanto por
 * quadro de tela: primeiro as molduras, depois o que está perto de onde o
 * mestre olha, e as setas no fim. Só a vista: o documento já abriu inteiro, e
 * nada disto entra no desfazer nem no arquivo.
 */

/** Até tantas formas, o quadro monta de uma vez: não há o que dividir. */
const FORMAS_DE_UMA_VEZ = 60
const LEVA_INICIAL = 16
const LEVA_MINIMA = 6
const LEVA_MAXIMA = 90
/** Um quadro de tela mais longo que isto encolhe a leva seguinte; um mais curto que o outro a aumenta. */
const QUADRO_PESADO_MS = 40
const QUADRO_FOLGADO_MS = 22

const NENHUMA: ReadonlySet<TLShapeId> = new Set()

export interface MontagemEmPartes {
  readonly visibilidade: (forma: TLShape) => 'hidden' | 'inherit'
  /** Com a câmera já no lugar. `aoTerminar` vem uma vez, com tudo na tela. Devolve como parar. */
  comecar: (editor: Editor, aoTerminar: () => void) => () => void
  /** Mostra o que falta agora: exportar leva o quadro inteiro. */
  terminar: () => void
}

/** Molduras e grupos primeiro (os filhos ficam escondidos com eles), setas por último, e o resto do mais perto ao mais longe do meio da vista. */
function emOrdem(editor: Editor, ids: ReadonlySet<TLShapeId>): TLShapeId[] {
  const meio = editor.getViewportPageBounds().center
  const peso = (id: TLShapeId): number => {
    const tipo = editor.getShape(id)?.type
    if (tipo === 'frame' || tipo === 'group') return -1
    if (tipo === 'arrow') return Number.POSITIVE_INFINITY
    const centro = editor.getShapePageBounds(id)?.center
    return centro === undefined ? Number.MAX_VALUE : Math.hypot(centro.x - meio.x, centro.y - meio.y)
  }
  const pesos = new Map([...ids].map((id) => [id, peso(id)]))
  // Infinito menos infinito não é número: compara em vez de subtrair.
  return [...ids].sort((a, b) => {
    const [pesoA, pesoB] = [pesos.get(a) ?? 0, pesos.get(b) ?? 0]
    return pesoA === pesoB ? 0 : pesoA < pesoB ? -1 : 1
  })
}

export function criarMontagemEmPartes(store: TLStore): MontagemEmPartes {
  const formas = store.query.ids('shape').get()
  const esperando = atom<ReadonlySet<TLShapeId>>('formas do quadro que ainda não entraram', formas.size > FORMAS_DE_UMA_VEZ ? new Set(formas) : NENHUMA)
  return {
    // Pela lista do que falta, e não do que já entrou: a forma criada agora aparece na hora.
    visibilidade: (forma) => (esperando.get().has(forma.id) ? 'hidden' : 'inherit'),
    comecar(editor, aoTerminar) {
      const fila = emOrdem(editor, esperando.get())
      let leva = LEVA_INICIAL
      let proxima = 0
      let antes = performance.now()
      let pedido = requestAnimationFrame(function passo(agora) {
        const durou = agora - antes
        antes = agora
        if (durou > QUADRO_PESADO_MS) leva = Math.max(LEVA_MINIMA, Math.floor(leva / 2))
        else if (durou < QUADRO_FOLGADO_MS) leva = Math.min(LEVA_MAXIMA, Math.ceil(leva * 1.4))
        proxima += leva
        const faltam = fila.slice(proxima)
        if (esperando.get() !== NENHUMA) esperando.set(faltam.length === 0 ? NENHUMA : new Set(faltam))
        if (faltam.length > 0) pedido = requestAnimationFrame(passo)
        // O que vem depois do quadro (a gaveta) não divide a tarefa com a última leva.
        else pedido = requestAnimationFrame(aoTerminar)
      })
      return () => cancelAnimationFrame(pedido)
    },
    terminar: () => {
      esperando.set(NENHUMA)
    },
  }
}
