/** Fatia da store do mapa: as BORDAS VIVAS (`types/mapa/bordas.ts`), com desfazer. */
import { lerBordas } from '../../lib/doMapFile/bordasDoArquivo'
import { FORCA_DAS_BORDAS, SEMENTE_MAXIMA } from '../../regras/bordas/limites'
import type { MapData } from '../../types/map'
import type { BordasDoMapa, EncontroDeChaos, EscolhaDaBorda } from '../../types/mapa/bordas'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDasBordas {
  /** Uma parte por vez, inteira. `juntar`: a mesma chave em sequência é um passo só do desfazer (o deslizante da força). */
  definirBordas: (mudanca: Partial<BordasDoMapa>, juntar?: string) => void
  /** `null` = volta à automática. Liga o encontro se ele não existia. */
  definirBordaDaTextura: (textura: string, escolha: EscolhaDaBorda | null) => void
  /** "Sortear de novo": outra semente, um passo do desfazer. */
  sortearBordas: () => void
}

/** Pelos limites da leitura: a store não guarda o que o arquivo não aceitaria. */
function comBordas(map: MapData, mudanca: Partial<BordasDoMapa>): MapData {
  return comCampoDoMapa(map, 'bordas', lerBordas({ ...map.bordas, ...mudanca }))
}

function comTextura(antes: EncontroDeChaos | undefined, textura: string, escolha: EscolhaDaBorda | null): EncontroDeChaos {
  const { texturas: antigas, ...resto } = antes ?? { ligado: true, valor: FORCA_DAS_BORDAS.padrao, texturas: undefined }
  const texturas = Object.fromEntries(Object.entries(antigas ?? {}).filter(([id]) => id !== textura))
  if (escolha !== null) texturas[textura] = escolha
  return Object.keys(texturas).length === 0 ? resto : { ...resto, texturas }
}

export function criarFatiaDasBordas({ passoSeMudou }: ContextoDaStore): AcoesDasBordas {
  return {
    definirBordas: (mudanca, juntar) => passoSeMudou((m) => comBordas(m, mudanca), juntar),
    definirBordaDaTextura: (textura, escolha) =>
      passoSeMudou((m) => {
        // Voltar à automática sem ter escolhido nada não liga o encontro.
        if (escolha === null && m.bordas?.encontro?.texturas?.[textura] === undefined) return m
        return comBordas(m, { encontro: comTextura(m.bordas?.encontro, textura, escolha) })
      }),
    sortearBordas: () => {
      const semente = Math.floor(Math.random() * (SEMENTE_MAXIMA + 1))
      passoSeMudou((m) => comBordas(m, { semente }))
    },
  }
}
