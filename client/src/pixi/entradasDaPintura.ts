import { contextoDeCamadas } from '../lib/camadas/consulta'
import { visibleDrawings, visibleRegions } from '../lib/layers'
import { passosDeBaixo } from '../lib/pinturaDeCima'
import { regioesDaTerra } from '../lib/relevo'
import type { FloorPiece, MapData, PinceladaDeTextura, Region } from '../types/map'
import type { EntradaDoRelevo } from './drawRelevo'
import type { EntradaDasTexturas } from './drawTexturas'
import type { EntradaDaPinturaDeCima } from './pinturaDeCima'

/**
 * De um mapa ao que o relevo e as texturas pintam: a mesma conta para o palco do mestre, a imagem exportada e o andar de
 * baixo (`andarDeBaixo/`). `map` é o de um piso só (`mapaDoPiso`).
 */

/** O que o relevo desenha deste mapa: as salas e os desenhos à vista, e os riscos de penhasco. */
export function entradaDoRelevo(map: MapData): EntradaDoRelevo {
  return {
    cena: map.id,
    mapa: map,
    // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
    regioes: regioesDaTerra(map, visibleRegions(map.regions, map.hiddenLayers)),
    desenhos: visibleDrawings(map.drawings, map),
    // PENHASCO: os riscos do mestre; a parede nasce na costa debaixo deles.
    penhascos: map.penhascos,
    // TEXTURAS: o chão do alto da borda do penhasco Desenhado (só a malha; a textura do relevo não muda).
    texturas: map.texturas,
  }
}

/**
 * O que a camada das texturas pinta deste mapa: os passos e as formas que o balde enche.
 *
 * PISOS: cada `piso` é uma pintura própria. Trocar de piso cai em "cena nova" e a pintura do piso anterior sai NA HORA,
 * em vez de ficar ~250 ms por cima da planta do outro (a espera é da edição, não da troca).
 */
export function entradaDasTexturas(map: MapData, piso: number): EntradaDasTexturas {
  return {
    cena: `${map.id}|${piso}`,
    mapa: map,
    // A pincelada por cima do Chão com material é pintada nas faixas dela (`entradaDaPinturaDeCima`).
    passos: passosDeBaixo(map.texturas),
    importadas: map.texturasImportadas,
    regioes: visibleRegions(map.regions, map.hiddenLayers),
    desenhos: visibleDrawings(map.drawings, map),
  }
}

const SEM_PECAS: readonly FloorPiece[] = []

/** O que as faixas de cima pintam deste mapa (`pinturaDeCima.ts`), com as mesmas formas e a mesma `cena` das texturas. */
export function entradaDaPinturaDeCima(map: MapData, piso: number): EntradaDaPinturaDeCima {
  // No render fiel o Chão é a imagem lá de baixo: não há peça a desenhar de novo.
  const comPecas = map.floorStyle.renderMode !== 'raster' && contextoDeCamadas(map).mestreVe('chao')
  return { ...entradaDasTexturas(map, piso), passos: map.texturas, floor: comPecas ? map.floor : SEM_PECAS }
}

/** O que as salas que abrem o terreno leem do mapa; quem pinta um terreno sem mapa por trás não tem nenhuma. */
export type MapaComSalasNoTerreno = Partial<Pick<MapData, 'texturas' | 'regions' | 'hiddenLayers'>>

const NENHUM_PASSO: readonly PinceladaDeTextura[] = []
const passosQueAbrem = new WeakMap<readonly PinceladaDeTextura[], readonly PinceladaDeTextura[]>()

function passosDasSalas(texturas: readonly PinceladaDeTextura[] | undefined): readonly PinceladaDeTextura[] {
  if (texturas === undefined) return NENHUM_PASSO
  let passos = passosQueAbrem.get(texturas)
  if (passos === undefined) {
    passos = texturas.filter((p) => p.tipo === 'sala' && p.sobreOChao === true)
    passosQueAbrem.set(texturas, passos)
  }
  return passos
}

/**
 * AS SALAS QUE ABREM O TERRENO (29/12/2026, a casa aberta da cidade). As peças de Chão com material são pintadas acima das
 * texturas, e o piso destas salas é textura: o passo delas entra no fim da pintura do terreno e tira dali a forma da sala. O que
 * se vê na abertura é o que o mestre pintou nela, na ordem de sempre, e nada muda de faixa. Vale igual para o mestre, a jogadora,
 * a imagem e o andar de baixo: todos passam por aqui (`terrenoDoChao.ts`).
 */
export function salasNoTerreno(map: MapaComSalasNoTerreno): { readonly passos: readonly PinceladaDeTextura[]; readonly regioes: readonly Region[] } {
  const passos = passosDasSalas(map.texturas)
  if (passos.length === 0) return { passos, regioes: [] }
  const quais = new Set(passos.flatMap((p) => (p.tipo === 'sala' ? [p.regiao] : [])))
  return { passos, regioes: visibleRegions(map.regions ?? [], map.hiddenLayers ?? []).filter((r) => quais.has(r.id)) }
}

/** A forma destas salas num texto: o terreno só se refaz quando ela muda, e não a cada sala do mapa que se mexe. */
export function assinaturaDasSalasNoTerreno(map: MapaComSalasNoTerreno): string {
  const { regioes } = salasNoTerreno(map)
  return regioes.length === 0 ? '' : JSON.stringify(regioes.map((r) => [r.id, r.filled !== false, r.points]))
}
