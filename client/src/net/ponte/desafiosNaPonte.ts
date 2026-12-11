/**
 * O resultado dos desafios no mapa do mestre: o baú, a caixa e o barril
 * abertos, o puzzle e o documento lido. Cada um grava, manda a vista nova a
 * todos e avisa o mestre com "Ver". Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { AppliedObjetoAberto } from '../objetoNoHost'
import type { AppliedPuzzle } from '../puzzleNoHost'
import { paredeDoSelo } from '../../lib/fechaduras/fechadura'
import type { AppliedDocumento } from '../documentoNoHost'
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
   * BAÚ, CAIXA E BARRIL: a vitória no mapa do mestre. O jogador já recebeu o
   * desfecho no `outbound`; aqui o objeto abre (ou vira destroços), a ficha
   * ganha a pastilha e a mochila, a ficha de personagem a picada, e o mestre
   * lê o resultado ao vivo na página Jogos, com "Ver" no aviso.
   */
  const aplicarObjetoAberto = (aplicado: AppliedObjetoAberto) => {
    if (deps.applyObjetoAberto === undefined) return
    deps.applyObjetoAberto(aplicado)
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
   * PUZZLES: a ação no mapa do mestre, numa gravação só (progresso, porta,
   * mochilas, fichas). O broadcast logo atrás leva a todos a mochila nova e,
   * a quem está dentro, a vista nova (`syncPuzzles` da sessão). O mestre vê o
   * progresso ao vivo no painel do desafio; o aviso sai só no que pede
   * atenção (resolveu, errou, trocou, ou a peça que não voltou), com "Ver".
   */
  const aplicarPuzzle = (aplicado: AppliedPuzzle) => {
    if (deps.applyPuzzle === undefined) return
    deps.applyPuzzle(aplicado)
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
   * DOCUMENTOS: a leitura no mapa e nas fichas do mestre, numa gravação só. O
   * broadcast logo atrás leva a lista nova a quem leu e tira o papel pego do
   * mapa de todos. O mestre é avisado da primeira leitura de cada um, do papel
   * que saiu do mapa e da lista que não guardou, com "Ver" (página Documentos).
   */
  const aplicarDocumento = (aplicado: AppliedDocumento) => {
    if (deps.applyDocumento === undefined) return
    deps.applyDocumento(aplicado)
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

  return { aplicarObjetoAberto, aplicarPuzzle, aplicarDocumento }
}
