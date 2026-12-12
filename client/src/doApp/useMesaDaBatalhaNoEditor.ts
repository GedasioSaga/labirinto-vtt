import { useEffect, useRef } from 'react'
import { iniciarMesaDaBatalha } from '../batalhaJanela/controleDaJanela'
import { useLugarDaMesa } from '../batalhaJanela/TelaDaBatalhaNoApp'
import { useTelaDaMesa } from '../batalhaJanela/telaDaMesa'
import { useColocacaoDoMestre } from '../components/batalha/colocacaoDoMestre'
import { useLivroDaMesaStore } from '../stores/livroDaMesaStore'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { useToastStore } from '../stores/toastStore'
import type { Screen } from '../types/screen'

/** O que a mesa da batalha lê do App. */
export interface ContextoDaMesaDaBatalha {
  screen: Screen
  chaveDaCenaAberta: string
  batalhaNaCenaAberta: boolean
  batalhaDBTNaCenaAberta: boolean
  /** O livro da mesa (direita): sai da frente na batalha e volta como estava. */
  rightOpen: boolean
  setRightOpen: (aberto: boolean) => void
}

/**
 * A MESA DA BATALHA no editor: o fio da janela à parte, onde a mesa do mestre
 * mora durante a batalha, os dois livros que saem da frente e voltam, o
 * pedido do livro da batalha e a colocação de um invocado. Os hooks na mesma
 * ordem em que o App os chamava.
 */
export function useMesaDaBatalhaNoEditor(ctx: ContextoDaMesaDaBatalha) {
  const { screen, chaveDaCenaAberta, batalhaNaCenaAberta, batalhaDBTNaCenaAberta, rightOpen, setRightOpen } = ctx
  // Pedido de 18/11: a mesa da batalha (diálogo do meio ou janela à parte). O fio liga na montagem: a janela que sobreviveu
  // ao F5 da principal volta a receber o estado antes do primeiro clique.
  useEffect(() => iniciarMesaDaBatalha((texto) => useToastStore.getState().push('info', texto)), [])
  // Mesa do mestre aplicada (19/11): durante a batalha a mesa encosta na direita do mapa (ou vai para a janela à parte).
  const mestreEmBatalha = screen === 'editor' && (batalhaNaCenaAberta || batalhaDBTNaCenaAberta)
  const lugarDaMesa = useLugarDaMesa(mestreEmBatalha)
  const mesaAVista = lugarDaMesa === 'doca' || lugarDaMesa === 'janela'
  // Os dois livros saem da frente do mapa quando a batalha começa (o da esquerda recolhe, o da direita fica na lombada) e
  // voltam como estavam quando ela acaba. Uma vez por batalha: o mestre pode reabrir um livro no meio dela.
  const livrosAntesDaBatalha = useRef<{ esquerdoRecolhido: boolean; direitoAberto: boolean } | null>(null)
  const livroDaDireitaRef = useRef({ aberto: rightOpen, abrir: setRightOpen })
  livroDaDireitaRef.current = { aberto: rightOpen, abrir: setRightOpen }
  useEffect(() => {
    const livroDoMestre = useLivroDoMestreStore.getState()
    const direita = livroDaDireitaRef.current
    if (mestreEmBatalha) {
      if (livrosAntesDaBatalha.current !== null) return
      livrosAntesDaBatalha.current = { esquerdoRecolhido: livroDoMestre.recolhido, direitoAberto: direita.aberto }
      livroDoMestre.setRecolhido(true)
      direita.abrir(false)
      return
    }
    const antes = livrosAntesDaBatalha.current
    if (antes === null) return
    livrosAntesDaBatalha.current = null
    livroDoMestre.setRecolhido(antes.esquerdoRecolhido)
    direita.abrir(antes.direitoAberto)
  }, [mestreEmBatalha])
  // O "Dano, selos, extras e regras" do Mais da mesa: a página Batalha do livro da direita, aberta.
  const pedidosDoLivroDaBatalha = useTelaDaMesa((state) => state.pedidosDoLivro)
  useEffect(() => {
    if (pedidosDoLivroDaBatalha === 0) return
    useLivroDaMesaStore.getState().abrirPagina('batalha', true)
    livroDaDireitaRef.current.abrir(true)
  }, [pedidosDoLivroDaBatalha])
  /** INVOCAÇÃO F3: o "Escolher no mapa" do Colocar (a cena da colocação armada). */
  const cenaDaColocacao = useColocacaoDoMestre((state) => state.armada?.sceneKey ?? null)
  const colocandoInvocado = batalhaNaCenaAberta && cenaDaColocacao === chaveDaCenaAberta
  return { mestreEmBatalha, lugarDaMesa, mesaAVista, colocandoInvocado }
}
