/** Fatia da store do mapa: o JEITO DE ANDAR da ficha, o custo da área e o que as condições mudam na ficha (`types/mapa/movimento.ts`), com desfazer. */
import { FAIXA_DO_CUSTO_DA_AREA, lerEfeitosNasFichas, lerMovimentoDaFicha, noPassoDeMeia } from '../../regras/movimento/leitura'
import type { MapData, Token } from '../../types/map'
import type { EfeitosNasFichas, MovimentoDaFicha } from '../../types/mapa/movimento'
import { comCampoDoMapa, comFichaTrocada, mesmoConteudo } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoMovimento {
  /** Troca só as chaves dadas (`undefined` tira), pelos limites da leitura; vazio tira o campo. */
  mudarMovimentoDaFicha: (tokenId: string, mudanca: Partial<MovimentoDaFicha>, juntar?: string) => void
  /** `null` tira. O primeiro custo do mapa liga "Terreno custa mais" no MESMO passo do Ctrl+Z. */
  mudarCustoDaArea: (regiaoId: string, custo: number | null, juntar?: string) => void
  mudarEfeitosNasFichas: (mudanca: Partial<Record<keyof EfeitosNasFichas, boolean>>) => void
}

function comMovimento(ficha: Token, mudanca: Partial<MovimentoDaFicha>): Token {
  const movimento = lerMovimentoDaFicha({ ...ficha.movimento, ...mudanca })
  if (mesmoConteudo(movimento, ficha.movimento)) return ficha
  const { movimento: _antes, ...resto } = ficha
  return movimento === undefined ? resto : { ...resto, movimento }
}

function comCusto(map: MapData, regiaoId: string, pedido: number | null): MapData {
  const area = map.regions.find((r) => r.id === regiaoId)
  const custo = pedido === null ? undefined : (noPassoDeMeia(pedido, FAIXA_DO_CUSTO_DA_AREA) ?? area?.custoDeAndar)
  if (area === undefined || area.custoDeAndar === custo) return map
  const regions = map.regions.map((r) => {
    if (r.id !== regiaoId) return r
    const { custoDeAndar: _antes, ...resto } = r
    return custo === undefined ? resto : { ...resto, custoDeAndar: custo }
  })
  // Só o PRIMEIRO custo liga a regra: quem a desligou depois não a vê voltar a cada área nova.
  const ligaTerreno = custo !== undefined && map.movement?.terreno === undefined && map.regions.every((r) => r.custoDeAndar === undefined)
  return { ...map, regions, ...(ligaTerreno ? { movement: { ...map.movement, terreno: {} } } : {}) }
}

export function criarFatiaDoMovimento({ passoSeMudou }: ContextoDaStore): AcoesDoMovimento {
  return {
    mudarMovimentoDaFicha: (tokenId, mudanca, juntar) => passoSeMudou((m) => comFichaTrocada(m, tokenId, (ficha) => comMovimento(ficha, mudanca)), juntar),
    mudarCustoDaArea: (regiaoId, custo, juntar) => passoSeMudou((m) => comCusto(m, regiaoId, custo), juntar),
    mudarEfeitosNasFichas: (mudanca) => passoSeMudou((m) => comCampoDoMapa(m, 'efeitosNasFichas', lerEfeitosNasFichas({ ...m.efeitosNasFichas, ...mudanca }))),
  }
}
