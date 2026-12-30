/** Fatia da store do mapa: a cena pronta das bases no céu, inteira num passo só do desfazer. A conta mora em `regras/ceu/cenaPronta.ts`. */
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { comABaseNoCeu } from '../../regras/ceu/cenaPronta'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

export function criarFatiaDoCeu({ get, withHistory, terrenoBarrado }: ContextoDaStore) {
  return {
    porBaseNoCeu: (hora) => {
      if (terrenoBarrado()) return null
      const { map, pisoAtivo } = get()
      const feita = comABaseNoCeu(map, pisoAtivo, hora, () => crypto.randomUUID())
      withHistory(() => feita.map)
      return feita.avisos
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDoCeu {
  /** Põe a "Base no céu" por cima da cena. Devolve o que a cena já tinha e ficou; `null` = o cadeado segurou. */
  porBaseNoCeu: (hora: HoraDaCena) => readonly string[] | null
}
