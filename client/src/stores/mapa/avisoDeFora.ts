/**
 * O AVISO DE FORA DO MAPA (E08): um aviso só na tela, do último motivo. Diminuir o mapa deixa um que não some sozinho; a
 * peça arrastada para além da borda ganha um curto, que o mestre pode desligar. Sem importar a store do mapa, que chama daqui.
 */
import { conjuntosDeFora } from '../../lib/foraDoMapa/conjuntos'
import { pecasDeFora, pecasQueSairam, type PecaDeFora } from '../../lib/foraDoMapa/fora'
import type { ItemDeFora } from '../../lib/foraDoMapa/semSelecao'
import { contaDasPecas } from '../../lib/foraDoMapa/textos'
import type { MapData } from '../../types/map'
import { useAvisarForaDoMapa } from '../avisarForaDoMapaStore'
import { useLivroDoMestreStore } from '../livroDoMestreStore'
import { useToastStore } from '../toastStore'

const CHAVE = 'fora-do-mapa'
/** O cartão da página Cena com a lista (`components/foraDoMapa/FichaForaDoMapa.tsx`). */
export const FICHA_FORA_DO_MAPA = 'fora-do-mapa'
/** O aviso do arrasto: tempo de ler o nome e escolher, sem empilhar enquanto o mestre arruma o mapa. */
const PRAZO_DO_ARRASTO_MS = 8000

/** O que o aviso na tela conta. O texto dele muda junto com o mapa (`acertarAvisoDeFora`). */
let contado: { readonly mapId: string; readonly motivo: 'tamanho' | 'arrasto' } | null = null

const verALista = { label: 'Ver a lista', run: () => useLivroDoMestreStore.getState().abrirNaPagina('cena', FICHA_FORA_DO_MAPA) }

const naTela = () => useToastStore.getState().toasts.find((toast) => toast.chave === CHAVE)

/** O que passa da borda só um pouco não é assunto; a casa que ela partiu, com parede inteira do lado de fora, é. */
function textoDoTamanho(map: MapData): string | null {
  const { fora, cortadas, casaPartida } = pecasDeFora(map)
  const conta = (pecas: readonly PecaDeFora[]) => contaDasPecas(pecas.map((peca) => peca.item.kind))
  const partes = [fora.length === 0 ? '' : `Ficou fora do mapa: ${conta(fora)}.`, casaPartida ? `A borda corta: ${conta(cortadas)}.` : ''].filter((parte) => parte !== '')
  return partes.length === 0 ? null : `${partes.join(' ')} Nada foi apagado.`
}

/** Depois de diminuir o mapa: a conta do que ficou além da borda. Fica até o mestre fechar ou resolver. */
export function avisarDoTamanho(map: MapData): void {
  const texto = textoDoTamanho(map)
  if (texto === null) return
  contado = { mapId: map.id, motivo: 'tamanho' }
  useToastStore.getState().push('info', texto, null, { chave: CHAVE, actions: [verALista] })
}

/** Depois de um passo do mestre: a peça que ele acabou de levar para fora da borda, pelo nome. */
export function avisarDoArrasto(antes: MapData, depois: MapData, trazer: (itens: readonly ItemDeFora[]) => void): void {
  if (antes === depois || antes.id !== depois.id || !useAvisarForaDoMapa.getState().ligado) return
  // O aviso do tamanho já está contando tudo o que está fora: ele se acerta sozinho e não dá lugar ao curto.
  if (contado?.motivo === 'tamanho' && naTela() !== undefined) return
  const sairam = pecasQueSairam(antes, depois)
  if (sairam.length === 0) return
  const conjuntos = conjuntosDeFora(depois, sairam)
  const itens = sairam.map((peca) => peca.item)
  const quem = conjuntos.length === 1 ? conjuntos[0].nome : contaDasPecas(itens.map((item) => item.kind))
  contado = { mapId: depois.id, motivo: 'arrasto' }
  useToastStore.getState().push('info', `Fora do mapa: ${quem}.`, PRAZO_DO_ARRASTO_MS, {
    chave: CHAVE,
    actions: [{ label: 'Trazer para dentro', run: () => trazer(itens) }, verALista],
  })
}

/** O mapa mudou com o aviso na tela: sai quando nada mais está fora, ou quando é outro mapa; a conta do tamanho acompanha. */
export function acertarAvisoDeFora(map: MapData): void {
  const toast = naTela()
  if (toast === undefined || contado === null) return
  const texto = contado.mapId === map.id ? textoDoTamanho(map) : null
  if (texto === null) {
    contado = null
    useToastStore.getState().dismiss(toast.id)
  } else if (contado.motivo === 'tamanho' && texto !== toast.text) avisarDoTamanho(map)
}
