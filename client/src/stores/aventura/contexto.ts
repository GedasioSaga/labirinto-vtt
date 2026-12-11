import type { StoreApi } from 'zustand'
import type { AdventureState } from './estado'

/**
 * O que toda fatia de ações (`fatia*.ts`) recebe da store da aventura
 * (`useAdventureStore`, `stores/adventureStore.ts`): o `set` e o `get` que o
 * `create` deu. São as mesmas funções de `useAdventureStore.setState` e
 * `getState`; a fatia não guarda estado próprio. A fatia que precisa de mais
 * alguma função da store estende este contexto com ela.
 */
export interface ContextoDaAventura {
  set: StoreApi<AdventureState>['setState']
  get: () => AdventureState
}
