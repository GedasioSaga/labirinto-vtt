import type { ComponentProps, ReactNode, RefObject } from 'react'
import { useAvisosDeSoLeitura } from '../components/avisosDeSoLeitura'
import { RetomarBatalhaDialog } from '../components/batalha/RetomarBatalhaDialog'
import { FaixaDaColocacao } from '../components/FaixaDaColocacao'
import { FechaduraDoMestre } from '../components/fechaduras/FechaduraDoMestre'
import { JogoDeMesaDoMestre } from '../components/jogosDeMesa/JogoDeMesaDoMestre'
import { LerJuntoDoMestre } from '../components/LerJuntoDoMestre'
import { PerguntaDoEnvio } from '../components/PerguntaDoEnvio'
import { JanelaDoSol } from '../components/sol/JanelaDoSol'
import { PerguntaDoVeiculo } from '../components/veiculo/PerguntaDoVeiculo'
import { Toast } from '../components/Toast'
import type { BatalhaSalvaNaMesa, OfertaDaBatalhaSalva } from '../stores/batalhaSalvaNaMesa'
import { useToastStore } from '../stores/toastStore'
import type { Screen } from '../types/screen'

/** O que a pilha de avisos lê do App. */
export interface ContextoDaPilhaDeAvisos {
  pilhaDeAvisos: ReturnType<typeof useAvisosDeSoLeitura>
  pausarAvisos: ComponentProps<typeof Toast>['onPausar']
  retomarAvisos: ComponentProps<typeof Toast>['onRetomar']
  unsavedDialog: ReactNode
  screen: Screen
  ofertaDaBatalha: OfertaDaBatalhaSalva | null
  batalhaSalvaRef: RefObject<BatalhaSalvaNaMesa | null>
}

/**
 * Avisos e erros valem em toda tela, não só no editor: "Mapa salvo" ao sair
 * por Início e um erro ao abrir um mapa da lista aparecem no menu. A
 * pergunta de trabalho não salvo anda junto pelo mesmo motivo — ela também
 * dispara da lista "Carregar Mapa", fora do editor.
 */
export function pilhaDeAvisosDoApp({ pilhaDeAvisos, pausarAvisos, retomarAvisos, unsavedDialog, screen, ofertaDaBatalha, batalhaSalvaRef }: ContextoDaPilhaDeAvisos) {
  return (
    <>
      <Toast toasts={pilhaDeAvisos.toasts} onDismiss={pilhaDeAvisos.onDismiss} onPausar={pausarAvisos} onRetomar={retomarAvisos} />
      {unsavedDialog}
      {screen === 'editor' && <FaixaDaColocacao />}
      {/* FECHADURA (01/12/2026): o mestre tenta abrir a porta trancada com fechadura pela ficha encostada. */}
      {screen === 'editor' && <FechaduraDoMestre />}
      {/* JOGOS DE MESA (09/12/2026): o convite, a escolha do jogo e a janela da partida do mestre. */}
      {screen === 'editor' && <JogoDeMesaDoMestre />}
      {/* SOL E SOMBRA (24/12/2026): a janela dos ajustes do sol da cena aberta, chamada de Período. */}
      {screen === 'editor' && <JanelaDoSol />}
      {/* "Ana está pescando": antes de mudar de cena quem está no meio de um jogo. */}
      {screen === 'editor' && <PerguntaDoEnvio />}
      {/* Antes de apagar o veículo com jogador no mapa de dentro. */}
      {screen === 'editor' && <PerguntaDoVeiculo />}
      <LerJuntoDoMestre />
      {screen === 'editor' && ofertaDaBatalha !== null && (
        <RetomarBatalhaDialog
          oferta={ofertaDaBatalha}
          onRetomar={() => batalhaSalvaRef.current?.retomar()}
          onEncerrar={() => {
            for (const linha of batalhaSalvaRef.current?.encerrar() ?? []) useToastStore.getState().push('info', linha)
          }}
        />
      )}
    </>
  )
}
