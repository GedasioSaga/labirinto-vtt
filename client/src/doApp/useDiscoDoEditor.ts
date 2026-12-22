import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { ask } from '@tauri-apps/plugin-dialog'
import { criarPedidoDeFechar } from '../lib/avisoAoFechar'
import { apagarBatalhaSalva, gravarBatalhaSalva, lerBatalhaSalva } from '../lib/batalha/batalhaSalvaNoDisco'
import { seguirAPastaDasTentativas } from '../lib/fechaduras/tentativasNoDisco'
import {
  clearRecoveryCopy,
  clearSetAsideRecoveryCopy,
  setAsideRecoveryCopy,
  writeRecoveryCopy,
  type PendingRecoveryCopy,
} from '../lib/recoveryCopy'
import type { HostBridge } from '../net/hostBridge'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import { preludioDeixaFechar } from '../preludio/aoFechar'
import { hasUnsavedWork } from '../stores/adventureStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { assinarLugarDaAventura, assinarTudoSalvo, iniciarBatalhaSalva, lugarDaAventura, tudoSalvoNoApp, type BatalhaSalvaNaMesa, type OfertaDaBatalhaSalva } from '../stores/batalhaSalvaNaMesa'
import { seguirAPastaDasCondicoes } from '../stores/condicoesPropriasStore'
import { ligarOConjuntoDeEtiquetas, seguirAPastaDasEtiquetas } from '../stores/etiquetasCriadasStore'
import { useMapStore } from '../stores/mapStore'
import { mesaDaAventura } from '../stores/mesaDaAventura'
import { startRecoveryAutosave, type RecoveryAutosave } from '../stores/recoveryAutosave'
import { gravarTentativasAgora } from '../stores/tentativasNasFechadurasStore'
import { useToastStore } from '../stores/toastStore'
import type { Screen } from '../types/screen'
import { copiaParaOferecer } from './aberturaDepoisDaVolta'
import { CLOSE_DIALOG_MAX_WAIT_MS, pararDeOuvir, reportFileError } from './ajudantesDoEditor'
import { fecharNoLobbyComPrazo } from './salaNoLobbyDoApp'

/** O que o disco do editor lê e escreve no App. */
export interface ContextoDoDisco {
  screen: Screen
  /** O caminho do mapa solto aberto (`null` = mapa novo ou aventura). */
  currentMapPath: string | null
  currentMapPathRef: RefObject<string | null>
  recoveryCopy: PendingRecoveryCopy | null
  setRecoveryCopy: Dispatch<SetStateAction<PendingRecoveryCopy | null>>
  recoveryReminderShownRef: RefObject<boolean>
  recoveryAutosaveRef: RefObject<RecoveryAutosave | null>
  setOfertaDaBatalha: Dispatch<SetStateAction<OfertaDaBatalhaSalva | null>>
  batalhaSalvaRef: RefObject<BatalhaSalvaNaMesa | null>
  hostBridgeRef: RefObject<HostBridge | null>
  salaNoLobbyRef: RefObject<SalaNoLobby | null>
}

/**
 * O DISCO DO EDITOR no app instalado: a cópia de recuperação (e o lembrete
 * dela), a batalha guardada da mesa, as pastas que a lista de condições, as
 * etiquetas e as fechaduras seguem, e o aviso ao fechar a janela. Os efeitos
 * na mesma ordem em que o App os declarava.
 */
export function useDiscoDoEditor(ctx: ContextoDoDisco): void {
  const {
    screen,
    currentMapPath,
    currentMapPathRef,
    recoveryCopy,
    setRecoveryCopy,
    recoveryReminderShownRef,
    recoveryAutosaveRef,
    setOfertaDaBatalha,
    batalhaSalvaRef,
    hostBridgeRef,
    salaNoLobbyRef,
  } = ctx
  useEffect(() => {
    currentMapPathRef.current = currentMapPath
    // S5: a batalha do mapa solto mora na pasta dele. Fora do app (sem Tauri) não há batalha guardada.
    batalhaSalvaRef.current?.definirMapaSolto(currentMapPath, useMapStore.getState().map.id)
  }, [currentMapPath])

  /**
   * Salvamento automático com recuperação: ao abrir, procura a cópia de
   * recuperação de uma abertura anterior (oferta no menu); enquanto o mestre
   * edita, guarda a cópia sozinho. Só no app (Tauri) — no `vite` puro dos
   * testes e2e sem a ponte não existe disco, mesmo guard do efeito abaixo.
   * Ler a cópia é melhor esforço: sem cópia legível não há o que oferecer, e
   * um erro ali não pode virar aviso na tela inicial. Se a campanha acabou de
   * voltar no tempo, a cópia de antes não é oferecida (`aberturaDepoisDaVolta.ts`).
   */
  useEffect(() => {
    if (!isTauri()) return
    let cancelled = false
    copiaParaOferecer()
      .then((pending) => {
        if (!cancelled) setRecoveryCopy(pending)
      })
      .catch(() => undefined)
    const autosave = startRecoveryAutosave({
      // `setAside`: a cópia de uma abertura anterior que o mestre ainda não recuperou não é sobrescrita pela desta.
      storage: { write: writeRecoveryCopy, clear: clearRecoveryCopy, setAside: setAsideRecoveryCopy, clearSetAside: clearSetAsideRecoveryCopy },
      getLooseMapPath: () => currentMapPathRef.current,
      getStoredTokens: () => hostBridgeRef.current?.storedTokens() ?? [],
      onError: (err) => reportFileError('guardar a cópia de recuperação', err),
    })
    recoveryAutosaveRef.current = autosave
    return () => {
      cancelled = true
      autosave.stop()
      recoveryAutosaveRef.current = null
    }
  }, [])

  /**
   * Conserto das fichas F1, fatia S5 (P8): a batalha em andamento vai para a
   * pasta da aventura a cada mudança feita com tudo salvo (ou junto com o
   * Salvar, se havia ficha por salvar) e, ao abrir uma mesa com batalha
   * guardada, vira a pergunta "Retomar a batalha" / "Encerrar". Só no app
   * (Tauri), como a cópia de recuperação.
   */
  useEffect(() => {
    if (!isTauri()) return
    const batalhaSalva = iniciarBatalhaSalva({
      loja: useBatalhaStore,
      mesa: mesaDaAventura,
      disco: { ler: lerBatalhaSalva, gravar: gravarBatalhaSalva, apagar: apagarBatalhaSalva },
      lugar: lugarDaAventura,
      assinarLugar: assinarLugarDaAventura,
      tudoSalvo: tudoSalvoNoApp,
      assinarSalvo: assinarTudoSalvo,
      aoOfertar: setOfertaDaBatalha,
      aoAvisar: (texto) => useToastStore.getState().push('info', texto),
      aoFalhar: reportFileError,
    })
    batalhaSalvaRef.current = batalhaSalva
    // O caminho do mapa solto já aberto (o efeito do caminho rodou antes deste).
    batalhaSalva.definirMapaSolto(currentMapPathRef.current, useMapStore.getState().map.id)
    return () => {
      batalhaSalva.parar()
      batalhaSalvaRef.current = null
    }
  }, [])

  // A lista de condições criadas mora na pasta aberta (`condicoes.json`): segue a pasta a cada abertura.
  // Só no app (Tauri): no navegador não há disco, e a lista fica neste computador.
  useEffect(() => (isTauri() ? seguirAPastaDasCondicoes() : undefined), [])

  // O seletor de etiquetas (pedido de 04/12/2026): as técnicas, as condições, as fichas, o Acervo e o catálogo de
  // etiquetas do mestre. O catálogo mora na pasta aberta (`etiquetas.json`), como a lista de condições; sem Tauri, neste computador.
  useEffect(() => ligarOConjuntoDeEtiquetas(), [])
  useEffect(() => (isTauri() ? seguirAPastaDasEtiquetas() : undefined), [])

  // Fechaduras (G3): as tentativas da página Jogos moram na pasta da aventura; fechar o app não as apaga. Só no app (Tauri).
  useEffect(() => (isTauri() ? seguirAPastaDasTentativas(reportFileError) : undefined), [])

  // Entrou no editor por outro caminho (mapa novo ou aberto) com a oferta de
  // "Recuperar" ainda sem resposta: ela NÃO some mais — a cópia fica guardada
  // (`setAsideRecoveryCopy`) e continua no Início. O mestre é avisado uma vez
  // por abertura, para não achar que o trabalho da queda se perdeu.
  useEffect(() => {
    if (screen !== 'editor' || recoveryCopy === null || recoveryReminderShownRef.current) return
    recoveryReminderShownRef.current = true
    useToastStore.getState().push('info', `A cópia de recuperação de "${recoveryCopy.copy.map.name}" continua guardada: ela está no Início, em "Recuperar mapa".`)
    // Só a troca de tela dispara: a oferta que chega ou sai com o editor já aberto não é motivo de aviso.
  }, [screen])

  /**
   * Avisa antes de fechar a janela (X, Alt+F4, taskbar) se houver edição não
   * salva ou jogador conectado na sala (`lib/avisoAoFechar.ts`) — item 11
   * (Frente D), com UM desvio deliberado do CONTRATO da
   * frente (ver relatório do integrador): `getCurrentWindow()` lê
   * `window.__TAURI_INTERNALS__.metadata` de forma SÍNCRONA e lança
   * `TypeError` fora do webview real — e este app roda a suíte inteira de
   * e2e (111 specs) contra um `vite` puro no browser, sem essa ponte (ver
   * `pixi/tokensRenderer.ts:142`, mesma condição já documentada para
   * `convertFileSrc`). Sem o guard `isTauri()`, TODO teste que monta a tela
   * 'editor' quebraria neste efeito — exatamente a "janela travada" que a
   * regra de segurança deste item pede pra evitar, só que na CI em vez do
   * usuário. Fora do Tauri real, o efeito não faz nada (sem aviso, sem
   * risco) — dentro dele, o comportamento é o do CONTRATO original.
   */
  useEffect(() => {
    if (!isTauri()) return
    let unlisten: (() => void) | undefined
    let cancelled = false
    // Pergunta com edição não salva OU com jogador conectado: fechar o app
    // derruba a sala, e com o mapa salvo o X levava os 7 sem perguntar.
    // Sem ponte (sala nunca aberta), ninguém está na sala.
    const perguntarAoFechar = criarPedidoDeFechar({
      estado: () => ({
        alteracoesNaoSalvas: hasUnsavedWork(),
        jogadoresNaSala: hostBridgeRef.current?.connectedPlayerCount() ?? 0,
      }),
      perguntar: (texto) => ask(texto, { title: 'Labirinto', kind: 'warning' }),
      // ENTRAR PELO LOBBY: a sala sai do Lobby antes de a janela sumir.
      // Fechaduras (G3): a tentativa que a espera de 1 s segurava vai ao disco antes.
      fechar: async () => {
        await gravarTentativasAgora()
        await fecharNoLobbyComPrazo(salaNoLobbyRef.current)
        await getCurrentWindow().destroy()
      },
      esperaMaximaMs: CLOSE_DIALOG_MAX_WAIT_MS,
    })
    getCurrentWindow()
      .onCloseRequested(async (pedido) => {
        // O Prelúdio grava o que a digitação ainda segura e, se algo não gravou, pergunta antes (preludio/aoFechar.ts).
        if (!(await preludioDeixaFechar({ esperaMaximaMs: CLOSE_DIALOG_MAX_WAIT_MS }))) return pedido.preventDefault()
        await perguntarAoFechar(pedido)
        // Sem pergunta, o Tauri fecha a janela logo depois deste handler: as tentativas nas fechaduras vão ao disco e a sala sai do Lobby antes.
        if (!pedido.isPreventDefault()) {
          await gravarTentativasAgora()
          await fecharNoLobbyComPrazo(salaNoLobbyRef.current)
        }
      })
      .then((fn) => {
        if (cancelled) pararDeOuvir(fn)
        else unlisten = fn
      })
      // Registrar o aviso é melhor esforço: sem ele o app fecha sem perguntar,
      // que é ruim — mas uma promessa rejeitada sem dono derruba a tela, que é
      // pior, e foi assim que este efeito quebrou a jornada do acervo.
      .catch(() => undefined)
    return () => {
      cancelled = true
      pararDeOuvir(unlisten)
    }
  }, [])
}
