/** Fatia da store do mapa: as BORDAS VIVAS (`types/mapa/bordas.ts`), com desfazer. */
import { lerBordas } from '../../lib/doMapFile/bordasDoArquivo'
import { FORCA_DAS_BORDAS } from '../../regras/bordas/limites'
import { comOPasseDoMato, type lugaresDoPasse, type PasseDoMato } from '../../regras/bordas/semMato'
import type { MapData } from '../../types/map'
import type { BordasDoMapa, EncontroDeChaos, EscolhaDaBorda, MatoDaBeira } from '../../types/mapa/bordas'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDasBordas {
  /** Uma parte por vez, inteira. `juntar`: a mesma chave em sequência é um passo só do desfazer (o deslizante da força). */
  definirBordas: (mudanca: Partial<BordasDoMapa>, juntar?: string) => void
  /** `null` = volta à automática. Liga o encontro se ele não existia. */
  definirBordaDaTextura: (textura: string, escolha: EscolhaDaBorda | null) => void
  /**
   * O mato na beira só desta trilha: a peça de Chão ou o desenho do Caminho. `undefined` = volta a seguir a cena. A da água é
   * de `mudarAgua`, e a das pintadas, de `definirBordas`.
   */
  definirMatoDaTrilha: (item: 'chao' | 'desenho', id: string, mato: MatoDaBeira | undefined, juntar?: string) => void
  /** A borracha do mato, no piso em edição (`regras/bordas/semMato.ts`). Um arrasto inteiro leva a mesma `juntar`. */
  passarABorrachaDoMato: (lugares: ReturnType<typeof lugaresDoPasse>, passe: PasseDoMato, juntar: string) => void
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

function comMato<T extends { mato?: MatoDaBeira }>(item: T, mato: MatoDaBeira | undefined): T {
  if (mato !== undefined) return { ...item, mato }
  const limpo = { ...item }
  delete limpo.mato
  return limpo
}

export function criarFatiaDasBordas({ passoSeMudou, get }: ContextoDaStore): AcoesDasBordas {
  return {
    definirBordas: (mudanca, juntar) => passoSeMudou((m) => comBordas(m, mudanca), juntar),
    definirBordaDaTextura: (textura, escolha) =>
      passoSeMudou((m) => {
        // Voltar à automática sem ter escolhido nada não liga o encontro.
        if (escolha === null && m.bordas?.encontro?.texturas?.[textura] === undefined) return m
        return comBordas(m, { encontro: comTextura(m.bordas?.encontro, textura, escolha) })
      }),
    definirMatoDaTrilha: (item, id, mato, juntar) =>
      passoSeMudou((m) => {
        if (item === 'chao') return m.floor.some((p) => p.id === id) ? { ...m, floor: m.floor.map((p) => (p.id === id ? comMato(p, mato) : p)) } : m
        return m.drawings.some((d) => d.id === id && d.kind === 'path') ? { ...m, drawings: m.drawings.map((d) => (d.id === id && d.kind === 'path' ? comMato(d, mato) : d)) } : m
      }, juntar),
    passarABorrachaDoMato: (lugares, passe, juntar) => passoSeMudou((m) => comOPasseDoMato(m, lugares, passe, get().pisoAtivo), juntar),
  }
}
