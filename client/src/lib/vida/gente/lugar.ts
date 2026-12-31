import type { MapData, Prop, Region } from '../../../types/map'
import { type LugarDaGente, ROUPA_DO_LUGAR_PADRAO } from '../../../types/mapa/vida'
import { GRUPO_DA_CONSTRUCAO } from '../../mobilia/construcoes'
import { GRUPO_DO_OBJETO, type IdDoGrupoDeObjeto } from '../../mobilia/gruposDoObjeto'
import { pointInPolygonInclusive } from '../../roomNesting'
import { efetivoDaArea, SEM_ZONAS, type ZonasDaCampanha } from '../../../regras/populacao/efetivo'
import { DESENHO_PADRAO, type DesenhoDaArea, forcaDoBalanco } from './aparencia'

/**
 * O LUGAR DA GENTE (R1.3, "roupa do lugar"): de que tipo é a sala onde a área de gente anda, lido do que o mapa
 * já tem, sem campo novo para o mestre preencher.
 *
 * 1. O mestre escolheu (`AreaDeGente.roupaDoLugar.lugar`): vale a escolha. Desligada: `cidade` (a do protótipo).
 * 2. Os OBJETOS da sala, pelo grupo do catálogo (`GRUPO_DO_OBJETO` e `GRUPO_DA_CONSTRUCAO`): o lugar com mais
 *    objetos dentro da sala, com pelo menos `MINIMO_DE_OBJETOS`. Âncora e cordame dão porto; bigorna e fornalha,
 *    oficina; altar e túmulo, templo; barraca de soldado e paliçada, base militar; trono e tesouro, castelo; feno e
 *    arado, campo. Móvel de casa, de feira e de taverna vota em `cidade`; caixa, barril e o resto não votam.
 * 3. Sem objeto que decida, o NOME da sala ("Cais", "Capela", "Quartel"...).
 * 4. Nada disso: `cidade`.
 *
 * Puro e barato: a conta de cada área fica guardada enquanto as áreas, os objetos e as salas forem os mesmos.
 */

/** Uma sala só vira um lugar pelos objetos com pelo menos isto deles dentro. */
export const MINIMO_DE_OBJETOS = 2

/** O lugar que cada grupo do catálogo puxa. Grupo fora daqui não vota. */
const LUGAR_DO_GRUPO: Readonly<Record<Exclude<IdDoGrupoDeObjeto, 'outros'>, LugarDaGente>> = {
  // Casa.
  mesasEAssentos: 'cidade',
  sala: 'cidade',
  enfeites: 'cidade',
  quarto: 'cidade',
  cozinha: 'cidade',
  banheiro: 'cidade',
  // Cidade.
  ruaECalcada: 'cidade',
  veiculos: 'cidade',
  ruaEJardim: 'cidade',
  esgotoECanal: 'cidade',
  lojaEMercado: 'cidade',
  lanchonete: 'cidade',
  feira: 'cidade',
  tavernaEFesta: 'cidade',
  esporteELazer: 'cidade',
  diversao: 'cidade',
  cassino: 'cidade',
  armazenagem: 'cidade',
  // Trabalho.
  escritorioEDelegacia: 'cidade',
  radioETransmissao: 'militar',
  baseDeTransmissao: 'militar',
  necroterioELaboratorio: 'cidade',
  periciaELaboratorio: 'cidade',
  eletronicos: 'cidade',
  obra: 'oficina',
  oficina: 'oficina',
  mina: 'oficina',
  caverna: 'campo',
  vulcao: 'campo',
  fabricaEUsina: 'oficina',
  maquinasAVapor: 'oficina',
  dieselpunk: 'oficina',
  frostpunk: 'oficina',
  megaestruturas: 'oficina',
  canosEEngrenagens: 'oficina',
  ceu: 'porto',
  fazenda: 'campo',
  portoENavio: 'porto',
  // Aventura.
  castelo: 'castelo',
  cercoEDefesa: 'militar',
  baseMilitar: 'militar',
  marEPiratas: 'porto',
  tesouro: 'castelo',
  marinha: 'porto',
  destrocosESucata: 'oficina',
  // Mistério.
  temploEMasmorra: 'templo',
  prisaoECela: 'templo',
  masmorraEArmadilha: 'templo',
  salaDeTortura: 'militar',
  cemiterio: 'templo',
  magiaEAlquimia: 'templo',
  // Construção.
  torresEPredios: 'cidade',
  pracaRuaECampo: 'cidade',
  monumentosEColunas: 'cidade',
  abrigosEPassagens: 'cidade',
  construcoesDoCastelo: 'castelo',
  construcoesDaBaseMilitar: 'militar',
  cidadeEPorto: 'cidade',
  vilaECampo: 'campo',
  lazer: 'cidade',
  naturezaERelevo: 'campo',
}
const LUGAR_POR_GRUPO: ReadonlyMap<string, LugarDaGente> = new Map(Object.entries(LUGAR_DO_GRUPO))

/** O lugar em que as peças de um grupo do Objeto ou da Construção votam; `undefined` = "Outros" (não vota). */
export function lugarDoGrupo(grupo: string): LugarDaGente | undefined {
  return LUGAR_POR_GRUPO.get(grupo)
}

/** As palavras do nome da sala, sem acento e em minúsculas, que dizem o lugar. */
const PALAVRAS_DO_LUGAR: readonly (readonly [LugarDaGente, RegExp])[] = [
  ['porto', /\b(porto|cais|doca|docas|pier|navio|barco|conves|estaleiro|pescadores?)\b/],
  ['oficina', /\b(oficina|ferraria|forja|ferreiro|carpintaria|serraria|mina|fundicao|marcenaria)\b/],
  ['templo', /\b(templo|igreja|capela|santuario|mosteiro|abadia|cripta|catedral|altar|sacristia)\b/],
  ['militar', /\b(quartel|forte|fortaleza|guarnicao|caserna|arsenal|guarita|muralha|acampamento|base|patio de armas)\b/],
  ['castelo', /\b(castelo|palacio|trono|corte|mansao|salao nobre)\b/],
  ['campo', /\b(fazenda|celeiro|sitio|horta|estabulo|curral|moinho|campo|roca|plantacao|pomar)\b/],
]

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** O lugar pelo nome da sala; `null` = o nome não diz. */
export function lugarPeloNome(nome: string | undefined): LugarDaGente | null {
  if (nome === undefined || nome.trim() === '') return null
  const limpo = semAcento(nome)
  for (const [lugar, palavras] of PALAVRAS_DO_LUGAR) if (palavras.test(limpo)) return lugar
  return null
}

function grupoDoObjeto(prop: Prop): string | undefined {
  const tipo = prop.mobilia
  if (tipo === undefined) return undefined
  return GRUPO_DO_OBJETO[tipo] ?? (GRUPO_DA_CONSTRUCAO as Readonly<Partial<Record<string, string>>>)[tipo]
}

/** O lugar pelos objetos dentro da sala; `null` = nenhum lugar com objetos bastantes. */
export function lugarPelosObjetos(sala: Region, props: readonly Prop[]): LugarDaGente | null {
  const votos = new Map<LugarDaGente, number>()
  const piso = sala.piso ?? 0
  for (const prop of props) {
    const grupo = grupoDoObjeto(prop)
    const lugar = grupo === undefined ? undefined : lugarDoGrupo(grupo)
    if (lugar === undefined || (prop.piso ?? 0) !== piso) continue
    if (!pointInPolygonInclusive({ x: prop.x, y: prop.y }, sala.points)) continue
    votos.set(lugar, (votos.get(lugar) ?? 0) + 1)
  }
  let melhor: LugarDaGente | null = null
  let quantos = 0
  for (const [lugar, n] of votos) {
    // Empate: o lugar com cara própria vence a cidade (uma bigorna e uma cadeira ainda são oficina).
    if (n > quantos || (n === quantos && melhor === 'cidade')) {
      melhor = lugar
      quantos = n
    }
  }
  return quantos >= MINIMO_DE_OBJETOS ? melhor : null
}

/** O lugar de uma sala pelo que o mapa tem (objetos, depois o nome). Sala que não existe: `cidade`. */
export function lugarDaSala(mapa: Pick<MapData, 'regions' | 'props'>, salaId: string): LugarDaGente {
  const sala = mapa.regions.find((r) => r.id === salaId)
  if (sala === undefined) return 'cidade'
  return lugarPelosObjetos(sala, mapa.props) ?? lugarPeloNome(sala.room?.name) ?? 'cidade'
}

interface Guardado {
  props: readonly Prop[]
  regions: readonly Region[]
  zonas: ZonasDaCampanha
  epoca: MapData['epoca']
  desenhos: ReadonlyMap<string, DesenhoDaArea>
}
const guardados = new WeakMap<object, Guardado>()
const SEM_DESENHOS: ReadonlyMap<string, DesenhoDaArea> = new Map()

/** A roupa de hoje, na cena moderna; vazio nas outras, para o desenho de antes sair igual. */
const deHoje = ({ epoca }: Pick<MapData, 'epoca'>): Pick<DesenhoDaArea, 'moderno'> => (epoca === 'moderno' ? { moderno: true } : {})

/** O desenho de quem não tem área (o morador, que anda de casa em casa): a roupa da cidade, na época da cena. */
export function desenhoSemArea(mapa: Pick<MapData, 'epoca'>): DesenhoDaArea {
  return { ...DESENHO_PADRAO, ...deHoje(mapa) }
}

/**
 * O desenho de cada área de gente do mapa (o lugar da roupa, a força do balanço e o padrão da zona), por id da área. É
 * a mesma conta para o mapa do mestre (`pixi/canvas/desenho/genteNoMapa.ts`) e para o recorte da jogadora
 * (`genteParaJogador`). Com zona (Cidade viva, B4), o lugar e o padrão vêm dela pelo `efetivoDaArea`; sem zona (ou sem
 * as `zonas`), a conta de sempre. A época da cena (28/12/2026) só troca as peças da roupa.
 */
export function desenhoDasAreas(mapa: Pick<MapData, 'gente' | 'regions' | 'props' | 'epoca'>, zonas: ZonasDaCampanha = SEM_ZONAS): ReadonlyMap<string, DesenhoDaArea> {
  const areas = mapa.gente
  if (areas === undefined || areas.length === 0) return SEM_DESENHOS
  const antes = guardados.get(areas)
  if (antes !== undefined && antes.props === mapa.props && antes.regions === mapa.regions && antes.zonas === zonas && antes.epoca === mapa.epoca) return antes.desenhos
  const desenhos = new Map<string, DesenhoDaArea>()
  for (const area of areas) {
    const efetivo = efetivoDaArea(area, zonas)
    // Parte 6, fatia b: com zona que tem o balanço, a força é a dela (o mesmo número vai ao fio da jogadora).
    const forca = forcaDoBalanco(efetivo.balanco)
    if (efetivo.lugar !== undefined && efetivo.padrao !== undefined) {
      desenhos.set(area.id, { lugar: efetivo.lugar, forcaDoBalanco: forca, padrao: efetivo.padrao, ...deHoje(mapa) })
      continue
    }
    const roupa = area.roupaDoLugar ?? ROUPA_DO_LUGAR_PADRAO
    const lugar = !roupa.ligada ? 'cidade' : (roupa.lugar ?? lugarDaSala(mapa, area.sala))
    desenhos.set(area.id, { lugar, forcaDoBalanco: forca, ...deHoje(mapa) })
  }
  guardados.set(areas, { props: mapa.props, regions: mapa.regions, zonas, epoca: mapa.epoca, desenhos })
  return desenhos
}
