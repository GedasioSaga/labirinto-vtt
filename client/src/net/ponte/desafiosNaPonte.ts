/**
 * O resultado dos desafios no mapa do mestre: o baú, a caixa e o barril
 * abertos, o puzzle e o documento lido. `gravarDesafio` grava ANTES de a
 * jogadora ler a resposta; depois dela, cada um manda a vista nova a todos e
 * avisa o mestre com "Ver". Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { AppliedObjetoAberto } from '../objetoNoHost'
import type { AppliedPuzzle } from '../puzzleNoHost'
import { paredeDoSelo } from '../../lib/fechaduras/fechadura'
import type { AppliedDocumento } from '../documentoNoHost'
import type { HostResult } from '../sessao/resultadoDaSessao'
import { useDocumentosDoMestreStore } from '../../components/documentos/documentosDoMestreStore'
import { useDesafiosStore } from '../../stores/desafiosStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import type { HostBridgeDeps } from './tiposDaPonte'
import { DOCUMENTO_TOAST_MS, OBJETO_ABERTO_TOAST_MS, PUZZLE_TOAST_MS } from './limitesDaPonte'

/** O que os desafios leem da ponte. `broadcastNow` nasce depois no `createHostBridge`: entra por uma seta. */
export interface ContextoDosDesafios {
  deps: HostBridgeDeps
  toastSink: ToastSink
  broadcastNow: () => void
}

export function criarDesafiosNaPonte(ctx: ContextoDosDesafios) {
  const { deps, toastSink, broadcastNow } = ctx
  /**
   * O baú, o puzzle e o documento de `result`, no mapa e nas fichas do mestre. `false` = o Lobby recusou a ficha dela e
   * nada mudou: quem chama responde `seNaoGravar`. Sem `seNaoGravar` não há o que dizer a ela, e segue (o "lido" do papel).
   */
  const gravarDesafio = (result: Pick<HostResult, 'applyObjetoAberto' | 'applyPuzzle' | 'applyDocumento' | 'seNaoGravar'>): boolean => {
    const { applyObjetoAberto, applyPuzzle, applyDocumento, seNaoGravar } = result
    const gravou = [
      applyObjetoAberto === undefined || deps.applyObjetoAberto?.(applyObjetoAberto) !== false,
      applyPuzzle === undefined || deps.applyPuzzle?.(applyPuzzle) !== false,
      applyDocumento === undefined || deps.applyDocumento?.(applyDocumento) !== false,
    ]
    return seNaoGravar === undefined || !gravou.includes(false)
  }

  /**
   * BAÚ, CAIXA E BARRIL: a vitória já está no mapa do mestre
   * (`gravarDesafio`) e a jogadora já recebeu o desfecho no `outbound`. Aqui
   * todos veem o objeto aberto (ou os destroços), e o mestre lê o resultado ao
   * vivo na página Jogos, com "Ver" no aviso.
   */
  const aplicarObjetoAberto = (aplicado: AppliedObjetoAberto) => {
    if (deps.applyObjetoAberto === undefined) return
    broadcastNow()
    const { registro } = aplicado
    useDesafiosStore.getState().registrarAbertura(registro)
    const detalhe = [registro.levou, registro.armadilha, ...registro.avisos].join(' ')
    toastSink.push('info', `${registro.titulo}. ${detalhe}`, OBJETO_ABERTO_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDesafiosStore.getState().destacar(registro.propId)
            useDesafiosStore.getState().abrir(null)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
          },
        },
      ],
    })
  }

  /**
   * PUZZLES: a ação já está no mapa do mestre, numa gravação só (progresso,
   * porta, mochilas, fichas). O broadcast leva a todos a mochila nova e, a
   * quem está dentro, a vista nova (`syncPuzzles` da sessão). O mestre vê o
   * progresso ao vivo no painel do desafio; o aviso sai só no que pede
   * atenção (resolveu, errou, trocou, ou a peça que não voltou), com "Ver".
   */
  const aplicarPuzzle = (aplicado: AppliedPuzzle) => {
    if (deps.applyPuzzle === undefined) return
    broadcastNow()
    const aviso = aplicado.aviso
    if (aviso === undefined) return
    const tom = aviso.tipo === 'errou' || aviso.tipo === 'perdeu' ? 'error' : 'info'
    // FECHADURAS: o selo da porta não é desafio; o "Ver" abre a página Jogos na lista, onde fica o registro das tentativas.
    if (paredeDoSelo(aviso.desafioId) !== null) {
      toastSink.push(tom, `${aviso.titulo}. ${aviso.linhas.join(' ')}`, PUZZLE_TOAST_MS, {
        actions: [
          {
            label: 'Ver',
            run: () => {
              useDesafiosStore.getState().abrir(null)
              useLivroDoMestreStore.getState().abrirPagina('jogos')
            },
          },
        ],
      })
      return
    }
    toastSink.push(tom, `${aviso.titulo}. ${aviso.linhas.join(' ')}`, PUZZLE_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDesafiosStore.getState().abrir(aviso.desafioId)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
          },
        },
      ],
    })
  }

  /**
   * DOCUMENTOS: a leitura já está no mapa e nas fichas do mestre. O
   * broadcast leva a lista nova a quem leu e tira o papel pego do
   * mapa de todos. O mestre é avisado da primeira leitura de cada um, do papel
   * que saiu do mapa e da lista que não guardou, com "Ver" (página Documentos).
   */
  const aplicarDocumento = (aplicado: AppliedDocumento) => {
    if (deps.applyDocumento === undefined) return
    broadcastNow()
    const aviso = aplicado.aviso
    if (aviso === undefined) return
    toastSink.push(aviso.tom, aviso.texto, DOCUMENTO_TOAST_MS, {
      actions: [
        {
          label: 'Ver',
          run: () => {
            useDocumentosDoMestreStore.getState().abrir(aviso.docId)
            useLivroDoMestreStore.getState().abrirPagina('documentos')
          },
        },
      ],
    })
  }

  return { gravarDesafio, aplicarObjetoAberto, aplicarPuzzle, aplicarDocumento }
}
