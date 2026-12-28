import type { ComponentProps } from 'react'
import { EstadoDaLuz, EstadoDaPorta, EstadoDaZona } from '../components/DependeDoEstadoControls'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { RotinaDaFichaControls } from '../components/RotinaDaFichaControls'
import { useMapStore } from '../stores/mapStore'
import { usePatrulhaAndandoStore } from '../stores/patrulhaAndandoStore'
import { useRotinaAndandoStore } from '../stores/rotinaAndandoStore'
import type { ConcealZone, Light, Token, Wall } from '../types/map'
import { estadoDoPinoNoPainel, type ContextoDoEstadoDoPino } from './estadoDoPinoNoPainel'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** O que depende do estado do mundo no painel (porta, pino, zona e luz amarradas a um estado) e a rotina do NPC. */
export type PropsDosEstadosNoPainel = Pick<PropsDoPainel, 'estadoDaPorta' | 'estadoDoPino' | 'estadoDaZona' | 'estadoDaLuz' | 'rotinaDaFicha'>

/** O que essas props leem do App: a aventura (os estados moram nela), o item selecionado e as rotinas andando. */
export interface ContextoDosEstadosNoPainel extends ContextoDoEstadoDoPino {
  selectedWall: Wall | null
  selectedConcealZone: ConcealZone | null
  selectedLight: Light | null
  selectedToken: Token | null
  rotinasAndando: ReturnType<typeof useRotinaAndandoStore.getState>['andando']
}

/** Sem aventura não há estado do mundo: as seções somem. Amarrar e gravar a rotina entram no Ctrl+Z, como antes de sair do App. */
export function propsDosEstadosNoPainel(ctx: ContextoDosEstadosNoPainel): PropsDosEstadosNoPainel {
  const { adventure, activeSceneId, selectedWall, selectedConcealZone, selectedLight, selectedToken, rotinasAndando, amarrarAoEstado } = ctx
  return {
    estadoDaPorta:
      adventure === null || selectedWall === null ? undefined : (
        <EstadoDaPorta wall={selectedWall} estados={adventure.estados ?? []} onAmarrar={amarrarAoEstado} />
      ),
    // Só o pino de VIAGEM tem passagem para o estado mudar — e só ele
    // pode ser parada de cabine (elevador, cesto), que mora na aventura.
    estadoDoPino: estadoDoPinoNoPainel(ctx),
    estadoDaZona:
      adventure === null || selectedConcealZone === null ? undefined : (
        <EstadoDaZona zone={selectedConcealZone} estados={adventure.estados ?? []} onAmarrar={amarrarAoEstado} />
      ),
    estadoDaLuz:
      adventure === null || selectedLight === null ? undefined : (
        <EstadoDaLuz light={selectedLight} estados={adventure.estados ?? []} onAmarrar={amarrarAoEstado} />
      ),
    // ROTINA DO NPC: o posto da ficha em cada valor do estado; gravar entra no Ctrl+Z.
    rotinaDaFicha:
      adventure === null || activeSceneId === null || selectedToken === null ? undefined : (
        <RotinaDaFichaControls
          token={selectedToken}
          estados={adventure.estados ?? []}
          cenas={adventure.scenes}
          cenaAberta={activeSceneId}
          onChange={(rotina) => useMapStore.getState().setTokenRotina(selectedToken.id, rotina)}
          // ROTINA ANDANDO: a ficha anda sozinha de posto em posto até o mestre parar.
          andando={rotinasAndando.has(selectedToken.id)}
          onAndar={(ligar) => {
            const rotinas = useRotinaAndandoStore.getState()
            if (!ligar) {
              rotinas.desligar(selectedToken.id)
              return
            }
            // Uma ficha não segue as duas ao mesmo tempo: a patrulha para (a rota dela fica gravada).
            usePatrulhaAndandoStore.getState().desligar(selectedToken.id)
            rotinas.ligar(selectedToken.id)
          }}
        />
      ),
  }
}
