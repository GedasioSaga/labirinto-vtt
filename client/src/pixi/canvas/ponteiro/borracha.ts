import { avisarCamadaTravada } from '../../../lib/avisoCamadaTravada'
import { carimboPorId } from '../../../lib/carimbos'
import { desenhoFicaSobAsSalas } from '../../../lib/desenhoSobAsSalas'
import { eraseDecisionForProp, eraseDecisionForStair, eraseDecisionForToken, eraseDecisionForWall } from '../../../lib/eraseGeometry'
import { canInteract, isHidden } from '../../../lib/itemTransform'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import { camadaTravadaNaBorrachaNoPiso } from '../../../lib/pisoEmEdicao'
import { findErasableAt, type SelectableHit } from '../../../lib/selectionHitTest'
import { terrenoNoPonto, type AcertoNoTerreno } from '../../../lib/terrenoNaSelecao'
import { estaNoAr } from '../../../regras/carimbosDeCima'
import { ehCopa } from '../../../regras/copas'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData, Region, Wall } from '../../../types/map'
import type { SelectionKind } from '../../../types/tools'
import type { criarPassadaDaBorracha } from '../../passadaDaBorracha'
import { TIPOS_SO_COM_CONTORNO } from '../../shapesRedraw'
import type { Point } from '../../world'

/**
 * A BORRACHA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): `eraseAt`, o
 * que um toque da borracha apaga (inteiro ou só a parte que o círculo cobre),
 * respeitando a camada travada. Saiu do `useEffect` gigante sem mudar o
 * comportamento: a função é a de antes, criada uma vez por `criarBorracha`; a
 * passada (um Ctrl+Z por gesto) continua em `passadaDaBorracha.ts`. Teste:
 * `PixiCanvas.camadaTravada.test.tsx`, `PixiCanvas.fantasmaDeTeste.test.tsx` e, o cadeado da Sala e o de cada item, `PixiCanvas.arrastos.test.tsx`.
 */

// Fase 5, N1 "borracha: apagar parte" — raio do círculo de corte, como fração
// do grid do mapa (não px fixo: assim escala com mapas de grid diferente,
// mesma filosofia de STAIR_SIZE_PRESET_RATIO em lib/stairs.ts). Decisão de UX
// do integrador — a geometria pura (lib/eraseGeometry.ts) recebe qualquer
// raio, não tem opinião sobre o valor.
const ERASE_PART_RADIUS_RATIO = 0.25

/** Os tipos que a cadeia da Borracha geral (`findErasableAt`) não devolve: o Terreno, o pino e a zona têm caminho próprio. */
type TipoDoTerrenoNaBorracha = 'carimbo' | 'pin' | 'zone' | 'agua' | 'barranco' | 'abismo' | 'trilho' | 'poca' | 'plataforma' | 'gente'
function ehTipoDoTerrenoNaBorracha(kind: SelectionKind): kind is TipoDoTerrenoNaBorracha {
  return TIPOS_SO_COM_CONTORNO.has(kind)
}

/** Do fundo para a frente, como o editor desenha (`FAIXAS_EDITOR`, `lib/camadas/ordem.ts`). */
const ORDEM_NA_TELA: readonly SelectionKind[] = ['region', 'drawing', 'wall', 'stair', 'prop', 'light', 'token']

/** A copa ligada e o que está no ar ficam por cima dos móveis (`pixi/copas/carimbosComCopas.ts`); o resto do Terreno, embaixo. */
function porCimaDosMoveis(map: MapData, acerto: AcertoNoTerreno): boolean {
  const carimbo = acerto.kind === 'carimbo' ? carimboPorId(map.carimbos, acerto.id) : undefined
  return carimbo !== undefined && (estaNoAr(carimbo.tipo) || (map.coberturas?.copa?.ligada === true && ehCopa(carimbo)))
}

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaBorracha {
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly floorHitAt: (map: MapData, point: Point) => SelectableHit | null
  readonly hitTestMap: (map: MapData) => MapData
  readonly passadaDaBorracha: ReturnType<typeof criarPassadaDaBorracha>
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
}

export function criarBorracha(ctx: ContextoDaBorracha) {
  /**
   * "O círculo da borracha encostou no CONTORNO desta Região/Sala?" — as
   * `n` arestas de `region.points`, cada uma testada como o segmento que
   * é. Diferente de `eraseDecisionForRegion` (lib/eraseGeometry.ts), que
   * responde `remove` também com o círculo inteiramente DENTRO do
   * polígono; ver a docstring de `eraseAt` logo abaixo para o porquê de a
   * borracha "Só uma parte" precisar da leitura estrita.
   *
   * Reusa `eraseDecisionForWall` com uma parede-sonda em vez de repetir a
   * conta círculo↔segmento aqui: é a MESMA tolerância que o ramo `wall` do
   * `eraseAt` usa duas linhas adiante, e manter uma implementação só evita
   * que borda de Sala e parede de Sala passem a responder diferente. Os
   * campos da sonda fora da geometria (`id`, `blocksLight`, `blocksMove`,
   * `door`) não são lidos por `eraseDecisionForWall` — ela só olha
   * `x1,y1,x2,y2` — e a sonda nunca entra no `map`.
   *
   * Região com menos de 3 pontos (não deveria existir; defensivo, igual ao
   * guard de `eraseDecisionForRegion`) não tem contorno fechado: nunca some
   * por toque.
   */
  const circleTouchesRegionOutline = (region: Region, center: Point, radius: number): boolean => {
    const n = region.points.length
    if (n < 3) return false
    return region.points.some((from, index) => {
      const to = region.points[(index + 1) % n]
      const probe: Wall = {
        id: 'erase-outline-probe',
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        blocksLight: false,
        blocksMove: false,
        door: null,
      }
      return eraseDecisionForWall(probe, center, radius) === 'remove'
    })
  }

  /**
   * A SALA COM O CADEADO É BARREIRA (22/12/2026, bug 12): a borracha para nela, na parede e no chão. `hitTestMap` tira a
   * sala travada da lista, e o toque seguia até a casa de baixo e a apagava inteira, com a travada dentro.
   */
  const naSalaTravada = (map: MapData, point: Point): boolean => {
    const { regions } = ctx.doPisoEmEdicao(map)
    const porCima = findErasableAt({ ...ctx.hitTestMap(map), regions }, point, ctx.pinosNoToque(map))
    const salaId = porCima?.kind === 'region' ? porCima.id : porCima?.kind === 'wall' ? map.walls.find((w) => w.id === porCima.id)?.regionId : undefined
    const sala = regions.find((r) => r.id === salaId)
    return sala !== undefined && !canInteract(sala)
  }

  /**
   * O ITEM COM O CADEADO É BARREIRA (23/12/2026): `hitTestMap` tira o travado da lista, e o toque em cima da mesa travada
   * seguia até a sala de baixo e a apagava inteira. Devolve o id do travado que cobre o que a borracha pegaria (`hit`), ou
   * `null`. O solto por cima dele na tela sai como sempre, mesmo quando o clique prefere o de baixo (a luz sobre o móvel, a
   * escada sobre a parede). Não seguram: o escondido no editor e a tinta travada, que pode cobrir o mapa inteiro. A sala
   * tem a regra dela, em `naSalaTravada`.
   */
  const travadoPorCima = (map: MapData, point: Point, hit: SelectableHit | null): string | null => {
    const piso = ctx.doPisoEmEdicao(map)
    const aVista: MapData = {
      ...piso,
      tokens: piso.tokens.filter((token) => !isHidden(token)),
      props: piso.props.filter((prop) => !isHidden(prop)),
      drawings: piso.drawings.filter((drawing) => canInteract(drawing) || !desenhoFicaSobAsSalas(drawing)),
    }
    const porCima = findErasableAt(aVista, point, ctx.pinosNoToque(map))
    if (porCima === null || porCima.kind === 'region' || porCima.id === hit?.id) return null
    return hit !== null && ORDEM_NA_TELA.indexOf(hit.kind) > ORDEM_NA_TELA.indexOf(porCima.kind) ? null : porCima.id
  }

  /**
   * Hit-test da borracha: reaproveita a mesma cadeia de prioridade da
   * ferramenta "Selecionar" (token > prop > light > drawing > wall >
   * region — drawing já cobre texto/linha/círculo/curva/pincel) e decide
   * o que fazer com o que estiver mais "por cima" sob o cursor, se houver
   * algo.
   *
   * Fase 5, N1 "apagar parte ou objeto todo": `eraseMode === 'objeto'`
   * (default, comportamento IDÊNTICO ao de antes desta fase) remove a
   * entidade inteira, como sempre. `eraseMode === 'parte'` recorta
   * freehand/curve/line pelo círculo (`eraseFromDrawing`,
   * lib/eraseGeometry.ts) e, pros kinds sem recorte possível
   * (wall/region/stair/token/prop — formas fechadas/segmento único),
   * decide remove/mantém pelo mesmo círculo em vez de remover
   * incondicionalmente. Light fica de fora da tabela de decisão do
   * agente D (não documentada no contrato); cai no comportamento
   * "objeto inteiro" mesmo em modo "parte" — mais seguro que não fazer
   * nada com o clique.
   *
   * CONTORNO, NÃO INTERIOR (correção do gesto "apaguei um risco dentro do
   * saguão e a sala inteira sumiu"): `eraseDecisionForRegion` responde por
   * `circleOverlapsPolygon`, que trata "círculo CONTIDO no polígono" como
   * toque. Numa Sala isso significa que qualquer pincelada no MEIO do
   * cômodo — justamente onde estão os riscos que a borracha "Só uma parte"
   * existe para recortar — decidia `remove`, e `mapFactory.removeRegion`
   * apaga em cascata a subárvore inteira de Salas MAIS todas as paredes
   * com `regionId` nelas (mapFactory.ts:144-151) — ou seja, o cômodo, as
   * paredes dele e as portas cravadas nessas paredes, de uma vez. O menu
   * da ferramenta promete outra coisa: "formas fechadas somem só se o
   * círculo TOCAR". Tocar é encostar no contorno. `circleTouchesRegionOutline`
   * abaixo implementa exatamente essa leitura, e só ela, no modo "parte" —
   * e, para SALA (`region.room`), nem isso: ver o comentário no ramo
   * `region` do `eraseAt`. Arrastar sobre a borda continua apagando a
   * PAREDE encostada, que ganha o hit-test antes da região (wall > region
   * em `findErasableAt`); Região solta, sem parede, segue sumindo ao
   * encostar no próprio contorno. O modo "objeto" (default) não muda em
   * nada — lá o clique é deliberado e removedor por definição.
   *
   * `findErasableAt`, não `findSelectableAt`: no clique a parede passou na
   * frente do desenho (pedido de 08/10/2026), mas a borracha segue achando
   * o desenho primeiro — passar a borracha na tinta rente à parede tem de
   * tirar a tinta, não a parede.
   */
  const eraseAt = (point: Point) => {
    const { map, eraseMode, pisoAtivo } = useMapStore.getState()
    // Camada travada é BARREIRA, como no clique de seleção: `hitTestMap`
    // tira o item travado da lista e a borracha seguiria até o item de
    // baixo, apagando-o sem aviso. Quem está por cima no mapa CRU decide.
    const travada = camadaTravadaNaBorrachaNoPiso(map, pisoAtivo, point, ctx.pinosNoToque(map))
    if (travada !== null) {
      avisarCamadaTravada(travada)
      return
    }
    const hit = findErasableAt(ctx.hitTestMap(map), point, ctx.pinosNoToque(map))
    // FASE 4 — A BORRACHA GERAL NO TERRENO: o carimbo e o risco do Barranco
    // estão por cima da sala na tela, então ganham dela; a água (área
    // grande, por baixo) só onde não há sala nem nada apagável. Camada
    // travada é barreira, como no resto. No modo "Só uma parte" só o
    // carimbo sai (pequeno, inteiro): a água e o risco esperam o modo
    // "Objeto inteiro", ou a borracha da ferramenta deles.
    const terreno = hit === null || hit.kind === 'region' ? terrenoNoPonto(ctx.doPisoEmEdicao(map), pisoAtivo, point, hit === null) : null
    const travado = travadoPorCima(map, point, hit)
    if (travado !== null && (terreno === null || !porCimaDosMoveis(map, terreno.acerto))) {
      ctx.passadaDaBorracha.avisarDoTravado(travado)
      return
    }
    if (terreno !== null) {
      if (terreno.travada !== null) {
        avisarCamadaTravada(terreno.travada)
        return
      }
      if (eraseMode !== 'parte' || terreno.acerto.kind === 'carimbo') {
        useMapStore.getState().apagarItemDoTerreno(terreno.acerto)
        return
      }
    }
    if (!hit) {
      // Nada apagável aqui, mas pode haver CHÃO: `findErasableAt` nunca
      // devolve peça de chão, que só vira alvo por `floorHitAt`. A
      // borracha não apaga chão por decisão (22/09/2026) — só que calar
      // fazia a pessoa achar que errou o alvo. Vale nos dois modos: nenhum
      // deles alcança chão.
      if (ctx.floorHitAt(map, point)) ctx.passadaDaBorracha.avisarQueNaoApagaChao()
      return
    }
    // Depois do Terreno: o carimbo e o risco por cima da sala travada não são dela, e saem como sempre.
    if ((hit.kind === 'wall' || hit.kind === 'region') && naSalaTravada(map, point)) return

    if (eraseMode === 'parte') {
      const radius = map.grid * ERASE_PART_RADIUS_RATIO
      if (hit.kind === 'drawing') {
        useMapStore.getState().erasePartOfDrawing(hit.id, point, radius)
        return
      }
      if (hit.kind === 'wall') {
        const wall = map.walls.find((w) => w.id === hit.id)
        // A curva perde só o trecho tocado; a porta dela, como a da reta, só sai quando o círculo a cobre.
        if (wall?.curva !== undefined && wall.door === null) {
          useMapStore.getState().apagarTrechoDaParedeCurva(wall.id, point, radius)
          return
        }
        if (wall && eraseDecisionForWall(wall, point, radius) === 'remove') useMapStore.getState().removeWall(hit.id)
        return
      }
      if (hit.kind === 'region') {
        const region = map.regions.find((r) => r.id === hit.id)
        // SALA NUNCA MORRE AQUI (`region.room`): apagar uma Sala é apagar o
        // chão, as paredes dela, as portas cravadas nessas paredes e a
        // subárvore de sub-salas (`mapFactory.removeRegion`) — o oposto de
        // "só uma parte", em qualquer leitura. Passada de borracha que
        // encosta na borda continua apagando a PAREDE encostada (o ramo
        // `wall` acima ganha o hit-test antes deste), que é de fato uma
        // parte da sala; o cômodo inteiro sai pelo modo "Objeto inteiro" ou
        // por selecionar e apagar, onde o gesto é deliberado. Região SOLTA
        // (sem `room`) segue a regra de forma fechada prometida no menu:
        // some ao tocar o contorno.
        if (region && !region.room && circleTouchesRegionOutline(region, point, radius)) {
          useMapStore.getState().removeRegion(hit.id)
        }
        return
      }
      if (hit.kind === 'stair') {
        const stair = map.stairs.find((s) => s.id === hit.id)
        if (stair && eraseDecisionForStair(stair, point, radius) === 'remove') useMapStore.getState().removeStair(hit.id)
        return
      }
      if (hit.kind === 'token') {
        const token = map.tokens.find((t) => t.id === hit.id)
        if (token && eraseDecisionForToken(token, point, radius) === 'remove') useMapStore.getState().removeToken(hit.id)
        return
      }
      if (hit.kind === 'prop') {
        const prop = map.props.find((p) => p.id === hit.id)
        if (prop && eraseDecisionForProp(prop, point, radius) === 'remove') useMapStore.getState().removeProp(hit.id)
        return
      }
      // Sobrou `light` — sem função de decisão dedicada, ver docstring
      // acima. O `if` explícito (em vez de cair direto no removeLight) é
      // para que um `kind` novo em `SelectionKind`, ou um `floor` vindo de
      // `findSelectableAt`, não seja apagado como se fosse uma luz: id de
      // outra entidade passado para `removeLight` apagaria a coisa errada
      // em silêncio. Kind desconhecido não apaga nada.
      if (hit.kind === 'light') useMapStore.getState().removeLight(hit.id)
      return
    }

    // Sem `floor` na tabela: `findSelectableAt` nunca devolve chão, então a
    // entrada `removeFloorPiece` que existia aqui nunca rodava — e se um
    // dia rodasse, contradiria a decisão de a borracha não apagar chão. O
    // `if` abaixo mantém a tabela exaustiva no tipo sem fingir que o caso
    // existe; chão é respondido pelo aviso no topo desta função.
    // Sem o Terreno também: a cadeia da borracha (`findErasableAt`) não o
    // acha — o carimbo, a água e o risco saem pelo ramo do Terreno, acima.
    const removers: Record<Exclude<SelectionKind, 'floor' | TipoDoTerrenoNaBorracha>, (id: string) => void> = {
      token: useMapStore.getState().removeToken,
      wall: useMapStore.getState().removeWall,
      light: useMapStore.getState().removeLight,
      region: useMapStore.getState().removeRegion,
      stair: useMapStore.getState().removeStair,
      prop: useMapStore.getState().removeProp,
      drawing: useMapStore.getState().removeDrawing,
    }
    if (hit.kind === 'floor' || ehTipoDoTerrenoNaBorracha(hit.kind)) return
    removers[hit.kind](hit.id)
  }

  /** Há alguma coisa por cima da caverna neste ponto, solta ou com cadeado? É por ela que a passada começa. O Chão não conta: fica debaixo dela. */
  const haAlgoEm = (point: Point): boolean => {
    const { map, pisoAtivo } = useMapStore.getState()
    const doPiso = ctx.doPisoEmEdicao(map)
    return findErasableAt(doPiso, point, ctx.pinosNoToque(map)) !== null || terrenoNoPonto(doPiso, pisoAtivo, point, true) !== null
  }

  return { eraseAt, haAlgoEm }
}
