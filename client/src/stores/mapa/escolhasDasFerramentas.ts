/** As ESCOLHAS DAS FERRAMENTAS: textura e carimbo padrão, o que existe na cena, o Desenho e o material da parede nova, a espessura válida do desenho. */
import type { MapData, Wall, FeitioDaParede } from '../../types/map'
import { estiloDoMapa } from '../../lib/estiloDoMapa'
import { texturaDoCatalogo } from '../../texturas/catalogo'
import { ESPACO_DO_TRACO_MAX, ESPACO_DO_TRACO_MIN, limitar as limitarCarimbo, type ModoDoCarimbo } from '../../lib/carimbos'
import { carimboDoCatalogo, tracoDoCarimbo } from '../../carimbos/catalogo'
import { type MapStoreState } from './estado'

/** A textura que a ferramenta Texturas escolhe quando a escolhida some (a mais usada no continente). */
export const TEXTURA_ESCOLHIDA_PADRAO = 'floresta'

/** A textura existe para ESTA cena: da biblioteca (ou do pacote que este aparelho tem) ou importada nela. */
export function texturaNaCena(map: MapData, id: string): boolean {
  return texturaDoCatalogo(id) !== null || (map.texturasImportadas ?? []).some((t) => t.id === id)
}

/**
 * A parede que nasce por ferramenta com o Desenho escolhido nela (`wallFeitio`):
 * Linha grava `feitio: 'linha'`, e só com o mapa no Desenhado (fora dele o grupo
 * da ferramenta fica esmaecido e não vale); Pedra deixa a parede sem o campo.
 */
export function comFeitioDaFerramenta(map: MapData, feitio: FeitioDaParede, wall: Wall): Wall {
  return feitio === 'linha' && estiloDoMapa(map) === 'desenhado' ? { ...wall, feitio: 'linha' } : wall
}

/**
 * A parede que a FERRAMENTA PAREDE risca com "Com textura" (`wallAcabamento`)
 * leva o material escolhido (`wallMaterial`, gravado em `Wall.material`); "Só
 * linhas" deixa a parede sem o campo, o desenho de hoje. Só o `addWall` (o traço
 * da ferramenta Parede) passa por aqui: as Salas, a Sala livre e o "Criar
 * paredes" da região nascem Só linhas (regra do usuário de 07/11/2026: "a padrão
 * seja a linha atual, só paredes específicas").
 */
export function comMaterialDaFerramenta(s: Pick<MapStoreState, 'wallAcabamento' | 'wallMaterial'>, wall: Wall): Wall {
  return s.wallAcabamento === 'textura' ? { ...wall, material: s.wallMaterial } : wall
}

/** O carimbo que a ferramenta Carimbos escolhe quando o escolhido some (o mais usado no continente). */
export const CARIMBO_ESCOLHIDO_PADRAO = 'pinheiro'

/** O Espaço do traço guardado: na faixa do controle, com duas casas (o controle anda de 2 em 2%). */
export function espacoDoTraco(espaco: number): number {
  return limitarCarimbo(Math.round(espaco * 100) / 100, ESPACO_DO_TRACO_MIN, ESPACO_DO_TRACO_MAX)
}

/** O Espaço com que o traço deste carimbo começa. */
export function espacoDoTracoDe(id: string): number {
  return espacoDoTraco(tracoDoCarimbo(id).espaco)
}

/**
 * Escolher um carimbo: o Espaço do traço volta ao dele, e o que prefere o
 * Traço (a sebe, `TracoDoCarimbo.preferido`) o liga. O próximo escolhido sem
 * essa preferência volta ao Carimbo, se o Traço estava ligado pelo anterior:
 * a árvore depois da sebe espalha, como sempre espalhou.
 */
export function escolhaDoCarimbo(
  s: Pick<MapStoreState, 'carimboEscolhido' | 'carimboModo'>,
  id: string,
): Pick<MapStoreState, 'carimboEscolhido' | 'carimboModo' | 'carimboEspaco'> {
  const prefereOTraco = (tipo: string) => tracoDoCarimbo(tipo).preferido === true
  const modo: ModoDoCarimbo = prefereOTraco(id) ? 'traco' : s.carimboModo === 'traco' && prefereOTraco(s.carimboEscolhido) ? 'carimbo' : s.carimboModo
  return { carimboEscolhido: id, carimboModo: modo, carimboEspaco: espacoDoTracoDe(id) }
}

/** O carimbo existe para ESTA cena: da biblioteca (ou do pacote que este aparelho tem) ou importado nela. */
export function carimboNaCena(map: MapData, id: string): boolean {
  return carimboDoCatalogo(id) !== null || (map.carimbosImportados ?? []).some((c) => c.id === id)
}

/** Espessura mínima de desenho — mesmo `min` do slider de DrawingStyleControls. */
export const MIN_DRAWING_WIDTH = 1

export function isValidDrawingWidth(width: number): boolean {
  return Number.isFinite(width) && width >= MIN_DRAWING_WIDTH
}


