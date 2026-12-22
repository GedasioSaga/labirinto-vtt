/** Fatia da store do mapa: pôr a MASMORRA gerada (`regras/masmorra/indice.ts`), com desfazer. */
import { montarMasmorra, type MasmorraGerada } from '../../regras/masmorra/indice'
import type { RegionPoint } from '../../types/map'
import { camadaRecusa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaMasmorra {
  /** A masmorra inteira é um passo do Ctrl+Z. `null` = nada foi posto (uma das camadas está travada ou oculta, com o aviso). */
  porMasmorra: (planta: MasmorraGerada, onde: RegionPoint) => { salas: number; pecas: number } | null
}

export function criarFatiaDaMasmorra({ get, withHistory }: ContextoDaStore): AcoesDaMasmorra {
  return {
    porMasmorra: (planta, onde) => {
      const { map } = get()
      if (camadaRecusa(map, ['paredes', 'portas', 'objetos'])) return null
      const posta = montarMasmorra(map, planta, onde, () => crypto.randomUUID())
      if (posta.map === map) return null
      withHistory(() => posta.map)
      return { salas: posta.salas, pecas: posta.pecas }
    },
  }
}
