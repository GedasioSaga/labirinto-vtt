import { debaixoDaPonte } from '../../../regras/relevo/genteNaPonte'
import { debaixoDaPlaca } from '../../../lib/vida/gente/debaixoDaPlaca'
import type { Container, Ticker } from 'pixi.js'
import { aparenciaDoFigurante } from '../../../lib/fogFilter'
import { desenhoDasAreas, desenhoSemArea } from '../../../lib/vida/gente/lugar'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Figurante } from '../../../lib/vida/tipos'
import { registrarNaSonda } from '../../../lib/sondaDeDesempenho'
import type { MapData } from '../../../types/map'
import { useMapStore } from '../../../stores/mapStore'
import { useAdventureStore } from '../../../stores/adventureStore'
import { zonasDaCampanha } from '../../../regras/populacao/efetivo'
import { cenaAbertaDaVida, useVidaStore } from '../../../stores/vidaStore'
import { criarCamadaDaGente, type MarcaNoDesenho, type OndaNoDesenho, type VidaNoDesenho } from '../../gente/camadaDaGente'

/**
 * A VIDA NO MAPA DO MESTRE (R0.3 da rotina de NPC): a gente de fundo, os cones de todas as fichas com vida, as marcas
 * e as ondas do barulho da cena aberta, na faixa `genteDaVida` (embaixo das fichas e do mapa de luz). O desenho é o
 * de `pixi/gente/`, o mesmo da jogadora; aqui só se lê o `vidaStore` a cada tique dele.
 *
 * Sem vida na cena, o tique nem roda e a camada fica vazia: nada novo a cada quadro.
 */
export interface ContextoDaGenteNoMapa {
  /** O container da faixa `genteDaVida` (`canvas/camadasDoMapa.ts`). */
  camada: Container
  /** O da faixa `marcasDaVida`, acima das fichas. */
  marcas: Container
  relogio: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  /** Onde a ficha está desenhada agora, no meio do deslize inclusive: a marca dela vai junto. */
  ondeEstaAFicha: (tokenId: string) => { readonly x: number; readonly y: number } | null
  /** As fichas com marca na tela: o balão da fala sai de cima delas (`TokensRenderer.definirMarcasDaVida`). */
  aoMarcar: (tokenIds: ReadonlySet<string>) => void
}

export interface GenteNoMapa {
  destruir(): void
}

function marcasDaCena(map: MapData, avisos: ReturnType<typeof useVidaStore.getState>['avisos'], sceneId: string, piso: number): MarcaNoDesenho[] {
  const daCena = avisos.get(sceneId)
  if (daCena === undefined || daCena.marcas.length === 0) return []
  const porId = new Map(map.tokens.map((t) => [t.id, t]))
  const marcas: MarcaNoDesenho[] = []
  for (const m of daCena.marcas) {
    const t = porId.get(m.tokenId)
    if (t !== undefined && pisoDe(t) === piso) marcas.push({ id: m.tokenId, x: t.x, y: t.y, sinal: m.sinal })
  }
  return marcas
}

/** Quem está neste piso: o morador diz o dele, e a gente de fundo está no da sala ou da rua da área dela. */
function doPiso(gente: readonly Figurante[], map: MapData, piso: number): readonly Figurante[] {
  if (gente.length === 0) return gente
  const daSala = new Map(map.regions.map((r) => [r.id, pisoDe(r)] as const))
  const daArea = new Map((map.gente ?? []).map((a) => [a.id, a.mancha === undefined ? (daSala.get(a.sala) ?? 0) : pisoDe(a.mancha)] as const))
  const [embaixo, naPlaca] = [debaixoDaPonte(map, piso), debaixoDaPlaca(map, piso)]
  return gente.filter((f) => (f.morador?.piso ?? daArea.get(f.area) ?? 0) === piso && embaixo?.(f) !== true && naPlaca?.(f) !== true)
}

/** A vida da cena aberta, no piso em que o mestre está, como a camada a desenha. */
export function vidaDoMestreNoDesenho(sceneId: string, map: MapData, piso: number): VidaNoDesenho {
  const { gente, cones, avisos } = useVidaStore.getState()
  const ondas: OndaNoDesenho[] = (avisos.get(sceneId)?.ondas ?? []).filter((o) => o.piso === piso).map((o) => ({
    id: o.id,
    coluna: o.onda.coluna,
    linha: o.onda.linha,
    largura: o.onda.largura,
    altura: o.onda.altura,
    custo: o.onda.custo,
    alcance: o.onda.alcance,
  }))
  // A roupa do lugar e o balanço de cada área: a mesma conta do recorte da jogadora (`genteParaJogador`), com as zonas
  // da campanha (Cidade viva, B4: a área com zona veste o que a zona dá).
  const desenhos = desenhoDasAreas(map, zonasDaCampanha(useAdventureStore.getState().adventure?.populacao))
  return {
    // Cidade viva, C4: o sentado de fato ganha o boneco sentado (o deslize até a cadeira ainda é o boneco em pé).
    gente: doPiso(gente.get(sceneId) ?? [], map, piso).map((f) => ({ id: f.id, x: f.x, y: f.y, aparencia: aparenciaDoFigurante(f.id, desenhos.get(f.area) ?? desenhoSemArea(map)), sentado: f.sentadoEm?.fase === 'sentado', ...(f.morador?.fase === 'dorme' ? { deitado: f.ang } : {}) })),
    cones: (cones.get(sceneId) ?? []).filter((c) => c.piso === piso).map((c) => c.pontos),
    marcas: marcasDaCena(map, avisos, sceneId, piso),
    ondas,
  }
}

export function criarGenteNoMapa(ctx: ContextoDaGenteNoMapa): GenteNoMapa {
  const camada = criarCamadaDaGente({ paiDasMarcas: ctx.marcas, ticker: ctx.relogio, reducedMotion: ctx.reducedMotion, ondeEstaAFicha: ctx.ondeEstaAFicha })
  ctx.camada.addChild(camada.container)
  registrarNaSonda('vidaMestre', camada)
  let vazia = true
  let cenaNaTela = cenaAbertaDaVida()
  let pisoNaTela = useMapStore.getState().pisoAtivo
  let epocaNaTela = useMapStore.getState().map.epoca
  const desenhar = (): void => {
    const { map, pisoAtivo } = useMapStore.getState()
    cenaNaTela = cenaAbertaDaVida()
    pisoNaTela = pisoAtivo
    epocaNaTela = map.epoca
    const vida = vidaDoMestreNoDesenho(cenaNaTela, map, pisoAtivo)
    const nada = vida.gente.length === 0 && vida.cones.length === 0 && vida.marcas.length === 0 && vida.ondas.length === 0
    if (nada && vazia) return
    vazia = nada
    camada.mostrar(vida, map.grid)
    ctx.aoMarcar(new Set(vida.marcas.map((m) => m.id)))
  }
  const pararDaVida = useVidaStore.subscribe((estado, antes) => {
    if (estado.gente !== antes.gente || estado.cones !== antes.cones || estado.avisos !== antes.avisos) desenhar()
  })
  // A troca de cena não mexe no `vidaStore`: com os NPCs pausados nenhum tique viria, e a gente e os cones da cena de
  // antes ficavam no mapa desta. Pelo mapa, e não pela aventura: a cena aberta muda antes de o mapa dela entrar.
  // O mestre que troca de piso vê a gente do outro na hora, sem esperar o tique; o que troca a época
  // da cena vê a roupa nova na hora, também com os NPCs pausados.
  const pararDoMapa = useMapStore.subscribe((estado) => {
    if (estado.pisoAtivo !== pisoNaTela || estado.map.epoca !== epocaNaTela || cenaAbertaDaVida() !== cenaNaTela) desenhar()
  })
  return {
    destruir() {
      pararDaVida()
      pararDoMapa()
      camada.destruir()
    },
  }
}
