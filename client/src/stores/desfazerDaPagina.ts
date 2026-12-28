/**
 * O DESFAZER DA PÁGINA POPULAÇÃO (conferência da 0.6.63, 26/12/2026). A página muda duas coisas com históricos próprios: o
 * mapa (moradores e lojas, no Ctrl+Z do mapa) e a campanha (cidades, `historicoDaPopulacao`). Aqui mora só a ORDEM: a lista
 * do que foi feito, para o Ctrl+Z desfazer sempre a última, em qual das duas ela estiver.
 *
 * O passo do mapa entra sempre, e o que nasceu com o foco fora da página leva a marca `fora`. A TECLA segue a ordem real: se a
 * última coisa é de fora (a rua pintada, a parede), ela não é da página, e o Ctrl+Z do mapa a desfaz (28/12/2026: antes a
 * página só mandava clicar no mapa, e com um pincel na mão esse clique pintava). Os BOTÕES do alto prometem "na população":
 * pulam o que é de fora. O morador que tem coisa de fora por cima, no mapa, fica barrado neles com um aviso: a fila do mapa é
 * uma só, e desfazer calado o trabalho de outro lugar seria pior.
 */
import { create } from 'zustand'
import type { MapData } from '../types/map'
import { cenaEntrando, useAdventureStore } from './adventureStore'
import { historicoQueVale, podeDesfazerPopulacao, podeRefazerPopulacao } from './aventura/seletores'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/** `mapa`: o mapa guardado no histórico por este passo (o de antes em `feitos`, o de depois em `desfeitos`). `fora`: não foi feito nesta página. */
type Passo = { readonly onde: 'cidade' } | { readonly onde: 'mapa'; readonly mapa: MapData; readonly fora: boolean }

interface Lista {
  readonly feitos: readonly Passo[]
  readonly desfeitos: readonly Passo[]
}

export const useDesfazerDaPagina = create<Lista>(() => ({ feitos: [], desfeitos: [] }))

export const O_MAPA_MUDOU_DEPOIS = 'Depois disso você mexeu no mapa. O Ctrl+Z desfaz primeiro o que foi feito lá.'

let pagina: Element | null = null
/** O desfazer daqui mexendo nas duas stores: não é passo novo. */
let voltando = false

/** A página aberta: é por ela que se sabe onde o passo do mapa foi feito. Devolve o desligar. */
export function acompanharAPagina(elemento: Element): () => void {
  pagina = elemento
  return () => {
    if (pagina === elemento) pagina = null
  }
}

const feitoNaPagina = (): boolean => pagina !== null && pagina.contains(document.activeElement)
const doMapa = (mapa: MapData | undefined) => (p: Passo): boolean => p.onde === 'mapa' && p.mapa === mapa
const daPagina = (p: Passo): boolean => p.onde === 'cidade' || !p.fora
/** O de fora não tira o Refazer das cidades: só o que se faz aqui recomeça a fila daqui. O do mapa cai sozinho, com a fila dele (`conferir`). */
const entrou = (passo: Passo): void => useDesfazerDaPagina.setState((s) => ({ feitos: [...s.feitos, passo], desfeitos: daPagina(passo) ? [] : s.desfeitos }))

/** Os passos do mapa que ainda estão no histórico dele, com o endereço de agora (a mudança do jogador refaz a fila). */
function conferir(lista: readonly Passo[], eram: readonly MapData[], sao: readonly MapData[]): readonly Passo[] {
  if (!lista.some((p) => p.onde === 'mapa')) return lista
  const ficou = new Set(sao)
  // A mudança do jogador passa por todos os passos: mesma fila, cada mapa trocado no lugar.
  const trocados = eram.length === sao.length ? new Map(eram.map((m, i) => [m, sao[i]] as const)) : null
  return lista.flatMap((p): Passo[] => {
    if (p.onde === 'cidade' || ficou.has(p.mapa)) return [p]
    const novo = trocados?.get(p.mapa)
    return novo === undefined ? [] : [{ ...p, mapa: novo }]
  })
}

type FilaDoMapa = Pick<ReturnType<typeof useMapStore.getState>, 'map' | 'past' | 'future'>

/** O Ctrl+Z (ou o Ctrl+Y) do próprio mapa: o passo troca de lista, com a marca que tinha, e não conta como novo. */
function voltouPeloMapa(s: FilaDoMapa, antes: FilaDoMapa): boolean {
  const desfez = s.past.length === antes.past.length - 1 && s.future.length === antes.future.length + 1 && s.future.at(-1) === antes.map
  const refez = s.future.length === antes.future.length - 1 && s.past.length === antes.past.length + 1 && s.past.at(-1) === antes.map
  if (!desfez && !refez) return false
  const { feitos, desfeitos } = useDesfazerDaPagina.getState()
  const passo = (desfez ? feitos : desfeitos).find(doMapa((desfez ? antes.past : antes.future).at(-1)))
  // O que já estava no histórico quando a página abriu pela primeira vez não está na lista: é de fora.
  const volta: Passo = { onde: 'mapa', mapa: antes.map, fora: passo === undefined || !daPagina(passo) }
  const semEle = (lista: readonly Passo[]): readonly Passo[] => lista.filter((p) => p !== passo)
  useDesfazerDaPagina.setState(desfez ? { feitos: semEle(feitos), desfeitos: [...desfeitos, volta] } : { feitos: [...feitos, volta], desfeitos: semEle(desfeitos) })
  return true
}

useMapStore.subscribe((s, antes) => {
  if (voltando || (s.past === antes.past && s.map === antes.map) || voltouPeloMapa(s, antes)) return
  const topo = s.past.at(-1)
  // Um passo novo empurrou o mapa de antes; no teto do histórico a fila anda uma casa.
  const empurrou = topo !== undefined && s.past !== antes.past && (s.past.length > antes.past.length || (s.past.length > 1 && s.past[0] === antes.past[1]))
  if (s.past !== antes.past || s.future !== antes.future) {
    const { feitos, desfeitos } = useDesfazerDaPagina.getState()
    const [f, d] = [conferir(feitos, empurrou ? [] : antes.past, s.past), conferir(desfeitos, antes.future, s.future)]
    if (f.length !== feitos.length || d.length !== desfeitos.length || f.some((p, i) => p !== feitos[i]) || d.some((p, i) => p !== desfeitos[i])) useDesfazerDaPagina.setState({ feitos: f, desfeitos: d })
  }
  // A cena que volta ao editor devolve a fila dela: ninguém fez nada agora. Comparar o mapa não serve, porque o arrasto também
  // faz a fila crescer com o mapa parado (ele já tinha mudado durante o gesto).
  if (topo === undefined || cenaEntrando()) return
  const fora = !feitoNaPagina()
  if (empurrou && s.future.length === 0) entrou({ onde: 'mapa', mapa: topo, fora })
  else if (!fora && s.past === antes.past && s.map !== antes.map) {
    // Os cliques seguidos no + juntam no mesmo passo do mapa: ele volta a ser a última coisa feita.
    const { feitos } = useDesfazerDaPagina.getState()
    const ele = feitos.find(doMapa(topo))
    if (ele !== undefined && feitos.at(-1) !== ele) useDesfazerDaPagina.setState({ feitos: [...feitos.filter((p) => p !== ele), ele], desfeitos: [] })
  }
})

useAdventureStore.subscribe((s, antes) => {
  if (voltando || (s.historicoDaPopulacao === antes.historicoDaPopulacao && s.adventure === antes.adventure)) return
  const quantos = historicoQueVale(s)?.passado.length ?? 0
  const { feitos } = useDesfazerDaPagina.getState()
  // Outra aventura, ou a sessão que subiu: o histórico das cidades recomeçou, e os passos delas saem.
  if (quantos === 0) {
    const semCidade = (lista: readonly Passo[]): readonly Passo[] => (lista.some((p) => p.onde === 'cidade') ? lista.filter((p) => p.onde !== 'cidade') : lista)
    useDesfazerDaPagina.setState((lista) => ({ feitos: semCidade(lista.feitos), desfeitos: semCidade(lista.desfeitos) }))
    return
  }
  if (s.historicoDaPopulacao === antes.historicoDaPopulacao) return
  // O campo digitado letra a letra junta no passo dele: ele volta a ser o último, e não um passo a mais.
  const juntou = s.historicoDaPopulacao?.passado === antes.historicoDaPopulacao?.passado
  const ultima = feitos.map((p) => p.onde).lastIndexOf('cidade')
  const semEle = juntou ? feitos.filter((_, i) => i !== ultima) : feitos
  // No teto do histórico das cidades, o mais velho sai.
  let sobram = semEle.filter((p) => p.onde === 'cidade').length + 1 - quantos
  useDesfazerDaPagina.setState({ feitos: [...semEle.filter((p) => p.onde !== 'cidade' || (sobram -= 1) < 0), { onde: 'cidade' }], desfeitos: [] })
})

/** Faz o desfazer (ou o refazer) de um passo, sem que ele conte como passo novo. */
function voltar(mexer: () => void): void {
  voltando = true
  try {
    mexer()
  } finally {
    voltando = false
  }
}

function mover(de: 'feitos' | 'desfeitos'): boolean {
  const lista = useDesfazerDaPagina.getState()
  const qual = lista[de].map(daPagina).lastIndexOf(true)
  if (qual === -1) return false
  const passo = lista[de][qual]
  const indo = de === 'feitos'
  let volta: Passo = passo
  if (passo.onde === 'cidade') {
    const store = useAdventureStore.getState()
    voltar(() => void (indo ? store.desfazerPopulacao() : store.refazerPopulacao()))
  } else {
    const antes = useMapStore.getState()
    const fila = indo ? antes.past : antes.future
    if (fila.at(-1) !== passo.mapa) {
      useToastStore.getState().push('info', O_MAPA_MUDOU_DEPOIS)
      return false
    }
    voltar(() => (indo ? antes.undo() : antes.redo()))
    // Um arrasto em curso segura o desfazer do mapa (`barradoPeloGesto`): o passo continua na lista.
    if (useMapStore.getState().map === antes.map) return false
    volta = { ...passo, mapa: antes.map }
  }
  const semEle = lista[de].filter((_, i) => i !== qual)
  useDesfazerDaPagina.setState(indo ? { feitos: semEle, desfeitos: [...lista.desfeitos, volta] } : { feitos: [...lista.feitos, volta], desfeitos: semEle })
  return true
}

/** A tecla é da página? Só quando a última coisa feita (ou desfeita) é dela; senão, é do Ctrl+Z do mapa. */
export function aVezEDaPagina(qual: 'feitos' | 'desfeitos'): boolean {
  const passo = useDesfazerDaPagina.getState()[qual].at(-1)
  if (passo === undefined || !daPagina(passo)) return false
  if (passo.onde === 'cidade') return true
  const { past, future } = useMapStore.getState()
  return (qual === 'feitos' ? past : future).at(-1) === passo.mapa
}

/** A última coisa feita na página, no mapa ou nas cidades. */
export const desfazerNaPagina = (): boolean => mover('feitos')
export const refazerNaPagina = (): boolean => mover('desfeitos')

/** Há o que desfazer e refazer nela; o que a cidade já tinha antes de a lista existir também conta. */
export const podeDesfazerNaPagina = (s: Lista): boolean => s.feitos.some(daPagina)
export const podeRefazerNaPagina = (s: Lista): boolean => s.desfeitos.some(daPagina)

// A lista nasce com o que as cidades já tinham no histórico (a página só carrega este módulo ao abrir pela primeira vez).
{
  const aventura = useAdventureStore.getState()
  const n = historicoQueVale(aventura)
  if (podeDesfazerPopulacao(aventura) || podeRefazerPopulacao(aventura)) {
    useDesfazerDaPagina.setState({ feitos: (n?.passado ?? []).map(() => ({ onde: 'cidade' as const })), desfeitos: (n?.futuro ?? []).map(() => ({ onde: 'cidade' as const })) })
  }
}
