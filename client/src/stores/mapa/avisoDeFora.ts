/**
 * O AVISO DE FORA DO MAPA (E08): um aviso só na tela, do último motivo. Diminuir o mapa deixa um que não some sozinho; a
 * peça arrastada para além da borda ganha um curto, que o mestre pode desligar. Sem importar a store do mapa, que chama daqui.
 */
import { conjuntosDeFora } from '../../lib/foraDoMapa/conjuntos'
import { pecasDeFora, pecasQueSairam } from '../../lib/foraDoMapa/fora'
import { contaDasPecas } from '../../lib/foraDoMapa/textos'
import { chaveDoItem } from '../../lib/gruposSalvos'
import type { SelectionSet } from '../../lib/selectionModel'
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

function textoDoTamanho(map: MapData): string | null {
  const { fora } = pecasDeFora(map)
  return fora.length === 0 ? null : `Ficou fora do mapa: ${contaDasPecas(fora.map((peca) => peca.item.kind))}. Nada foi apagado.`
}

/** Depois de diminuir o mapa: a conta do que ficou além da borda. Fica até o mestre fechar ou resolver. */
export function avisarDoTamanho(map: MapData): void {
  const texto = textoDoTamanho(map)
  if (texto === null) return
  contado = { mapId: map.id, motivo: 'tamanho' }
  useToastStore.getState().push('info', texto, null, { chave: CHAVE, actions: [verALista] })
}

/** Depois de um passo do mestre: a peça que ele acabou de levar para fora da borda, pelo nome. */
export function avisarDoArrasto(antes: MapData, depois: MapData, trazer: (itens: SelectionSet) => void): void {
  if (antes === depois || antes.id !== depois.id || !useAvisarForaDoMapa.getState().ligado) return
  // O aviso do tamanho já está contando tudo o que está fora: ele se acerta sozinho e não dá lugar ao curto.
  if (contado?.motivo === 'tamanho' && naTela() !== undefined) return
  const passaram = pecasQueSairam(antes, depois)
  if (passaram.length === 0) return
  // Só o que o "Trazer" traz: a parede que saiu mas segue presa a uma casa cortada pela borda fica com a casa.
  const fora = new Set(pecasDeFora(depois).fora.map((peca) => chaveDoItem(peca.item)))
  const sairam = passaram.filter((peca) => fora.has(chaveDoItem(peca.item)))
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
