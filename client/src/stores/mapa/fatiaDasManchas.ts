/** Fatia da store do mapa: a mancha pintada escolhida, uma de cada vez. A conta mora em `regras/manchas/mexer.ts`; aqui entra o resultado, num passo só do desfazer. */
import type { OndeHaMancha } from '../../regras/manchas/achar'
import type { ManchaMexida } from '../../regras/manchas/mexer'
import type { MapData } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

export function criarFatiaDasManchas({ get, withHistory, terrenoBarrado }: ContextoDaStore) {
  return {
    naMancha: (onde, conta, juntar) => {
      // O cadeado do Terreno segura a textura, o penhasco, o abismo e o barranco, como segura o pincel deles; a neblina, o clima e o gás não têm cadeado.
      if (onde !== 'neblinaPintada' && onde !== 'ambientePintado' && onde !== 'gas' && terrenoBarrado()) return null
      const { map, pisoAtivo } = get()
      const feito = conta(map, pisoAtivo)
      // O andar do gás já está dentro dele: nada nasce com andar.
      if (feito.map !== map) withHistory(() => feito.map, juntar, onde === 'gas' ? 0 : undefined)
      return feito
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDasManchas {
  /** O que o mestre fez com a mancha escolhida. `null` = o cadeado do Terreno segurou. `juntar`: a mesma chave em sequência é um passo só. */
  naMancha: (onde: OndeHaMancha, conta: (map: MapData, piso: number) => ManchaMexida, juntar?: string) => ManchaMexida | null
}
