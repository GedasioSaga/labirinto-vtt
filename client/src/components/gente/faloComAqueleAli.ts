/**
 * "FALO COM AQUELE ALI" (rotina de NPC, R1.2): o mestre arma no painel da gente e clica num figurante do mapa. O
 * figurante mais perto do clique (até 2 casas) vira ficha no mesmo lugar, na cor da roupa dele, com nome e o dia de
 * Morador (`lib/vida/gente/virarFicha.ts`, um passo do Ctrl+Z) e sai da multidão. O desfazer tira a ficha; o
 * figurante não volta (outro nasce fora da vista).
 */
import { lerAparencia } from '../../lib/vida/gente/aparencia'
import { figuranteMaisPerto } from '../../lib/vida/gente/aVista'
import { desenhoDasAreas } from '../../lib/vida/gente/lugar'
import { nomeDoFigurante } from '../../lib/vida/gente/virarFicha'
import { aparenciaDoFigurante } from '../../lib/nevoa/genteParaJogador'
import { corDaRoupa } from '../../pixi/gente/desenhoDoBoneco'
import { zonasDaCampanha } from '../../regras/populacao/efetivo'
import { useAdventureStore } from '../../stores/adventureStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { cenaAbertaDaVida, useVidaStore } from '../../stores/vidaStore'
import { temMoradores } from '../../regras/moradia/quemMoraOnde'
import { NINGUEM_ALI_SO_MORADOR } from '../populacao/rotulosDaMoradia'
import { NINGUEM_ALI, viraramFicha } from './rotulosDaGente'

/** Até onde o clique alcança um figurante, em casas: o boneco na tela desliza uns 400 ms atrás de onde ele já está. */
const ALCANCE_DO_CLIQUE_CASAS = 2
export const DONO_DO_FALO = 'gente:falo'

/** O id da ficha nova: o mesmo molde das fichas do mapa (`token_` + tempo + sorte). */
function idDaFichaNova(): string {
  return `token_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** A ficha nasce do figurante mais perto do ponto. Devolve o nome dela, ou `null` se não havia ninguém ali. */
export function faloComOFiguranteEm(ponto: { x: number; y: number }): string | null {
  const map = useMapStore.getState().map
  const sceneId = cenaAbertaDaVida()
  // O morador de uma casa ainda não vira ficha: tem cama e hora próprias (`regras/moradia/`).
  const figurantes = (useVidaStore.getState().gente.get(sceneId) ?? []).filter((f) => f.morador === undefined)
  const figurante = figuranteMaisPerto(figurantes, ponto, ALCANCE_DO_CLIQUE_CASAS * map.grid)
  if (figurante === null) return null
  // Com as zonas da campanha: a ficha nasce na cor da roupa que o mestre vê, a do padrão da zona (Cidade viva, B4 e
  // parte 6, fatia e).
  const zonas = zonasDaCampanha(useAdventureStore.getState().adventure?.populacao)
  const { cara, lugar, padrao } = lerAparencia(aparenciaDoFigurante(figurante.id, desenhoDasAreas(map, zonas).get(figurante.area)))
  const cor = corDaRoupa(lugar, cara, padrao)
  const nome = nomeDoFigurante(map)
  if (!useMapStore.getState().faloComAqueleAli({ figurante, tokenId: idDaFichaNova(), cor })) return null
  useVidaStore.getState().tirarFigurante(figurante.id, sceneId)
  return nome
}

/** Arma o clique no mapa; o clique faz a ficha e desarma (se errou, avisa e continua armado). */
export function armarOFalo(): void {
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DO_FALO,
    aoEscolher: (ponto) => {
      const nome = faloComOFiguranteEm(ponto)
      if (nome === null) {
        useToastStore.getState().push('info', temMoradores(useMapStore.getState().map) ? NINGUEM_ALI_SO_MORADOR : NINGUEM_ALI)
        return
      }
      useEscolhaNoMapaStore.getState().desarmar()
      useToastStore.getState().push('info', viraramFicha(nome))
    },
  })
}
