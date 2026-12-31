/**
 * O BRILHO EM VOLTA DA CHAMA (22/12/2026, item 10; `LuzViva.brilho`): a névoa quente e curta que o olho vê em volta de um
 * fogo no escuro. Aqui, quem tem brilho, onde e de que tamanho; quem desenha é o mapa de luz, em `porCima.ts`.
 *
 * Só brilha o que JÁ ilumina na tela de quem olha (a mesma lista do claro), dentro do polígono da própria luz: a chama
 * atrás da parede não aparece para o outro lado.
 */
import { Graphics, type Texture } from 'pixi.js'
import { luzDoObjeto, type FogoQueIlumina } from '../../lib/luzDoFogo'
import { CASA_DO_FOGO_PX } from '../../lib/mobilia/fogo'
import { deslocamentoDaChama } from '../../lib/mobilia/vistaTresQuartos'
import { rotationTrig } from '../../lib/roomRotation'
import { cortarPelaJanela } from '../../regras/olharParaBaixo'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { TipoDeRitmoDaLuz } from '../../types/mapa/luzes'
import type { LuzNoMapa } from './partePura'
import { matrizRedonda } from './quedas'
import { corDoBrilho } from './realce'

/** O raio do brilho sai do alcance da luz: a vela tem um curto, a fogueira um largo. Os limites são em casas. */
const PARTE_DO_ALCANCE = 0.38
const RAIO_MINIMO_EM_CASAS = 0.8
const RAIO_MAXIMO_EM_CASAS = 2
/** A névoa sempre passa um pouco da pegada do fogo grande (o incêndio de 4 x 3 casas). */
const ALEM_DA_PEGADA = 1.15

/**
 * Os objetos que iluminam mas não têm a chama no meio da peça: o fogo está dentro de um vidro ou de uma porta, é lâmpada
 * que ilumina para um lado, ou uma peça larga. Um brilho no meio deles pareceria uma mancha em cima do telhado.
 */
const SEM_CHAMA_NO_MEIO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'iglu', 'arcossolio', 'caldeiraAVapor', 'caldeiraColossal', 'estufaDeVidro', 'mesaDeCalibragem', 'relogioEmblema', 'dinamoGigante',
  'varalDeLanternas', 'tanqueDeVidro', 'bussolaDePedestal', 'sarcofagoDeCristais', 'lajeTumularAcesa', 'idoloDourado',
  'luminariaDeChao', 'mesaDeCirurgia', 'mesaDeLuz', 'capelaDeExaustao',
  'luminariaDeLatao', 'lustreDeLanternas', 'lanternaDeLatao', 'radarDeParede', 'bancadaDeRadio',
  'cristaisQueBrilham', 'cogumeloGigante', 'cogumelosQueBrilham', 'lampiaoDeMineiro', 'capaceteDeMineiro', 'buracoComLuz',
  'caldeiraDeFornalha', 'mesaDeComando', 'bobinaDeCobre', 'paraRaios', 'holofoteGiratorio', 'bancadaDeInventor',
  'cupulaDeCobre', 'predioRedondo', 'campanario', 'cascataDoCeu',
  'torreFarol', 'guaritaDePedra', 'antenaMastro', 'caixaDeForca', 'holofoteDeVigia', 'circuloDePouso', 'radiografia',
  'rodaGigante', 'carrossel', 'montanhaRussa', 'portalDoPasseio', 'palcoDeTeatro',
  'pocaDeLava', 'bombaVulcanica', 'colunaDeBasalto', 'pedraEmCorda', 'altarDeLava', 'forjaDeLava', 'canalDeLava', 'estatuaDePedraNegra',
  'fornoDeFundicao', 'letreiroDeco', 'sirene', 'bombaDeGasolina', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra',
  'muralhaPortao', 'porticoDeEntrada', 'portaoDoMar', 'torreDeComando',
  'torreDoRelogio', 'arcoDeLanternas', 'barracaDaFeira', 'torreDeLuz', 'placarDoEstadio', 'vitrineDeMuseu',
  'geradorCentral', 'torreDeCalor', 'portaoDeEngrenagem', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata', 'panelaoDoRefeitorio', 'automatoDeQuatroPatas',
])

/** A vela que não fica no meio da peça: em frações da largura e da altura, a partir do meio (`CHAMA_DO_CRIADO_MUDO`, no desenho dele). */
const CHAMA_FORA_DO_MEIO: Readonly<Partial<Record<TipoMobilia, { readonly x: number; readonly y: number }>>> = { criadoMudo: { x: -0.18, y: -0.17 } }

/** O que o brilho lê do objeto além do que a luz lê: o giro leva a vela do canto, e a vista 3/4 sobe a chama. */
export type FogoQueBrilha = FogoQueIlumina & Partial<Pick<Prop, 'rotation' | 'mobiliaTresQuartos' | 'mobiliaVista' | 'mobiliaDesenho'>>

/** O que muda o LUGAR do brilho sem mudar a luz: entra na chave de quem refaz os desenhos (a vista do mapa entra à parte). */
export function conteudoDoBrilho(fogos: readonly FogoQueBrilha[] | undefined): string {
  return (fogos ?? []).reduce((chave, f) => (luzDoObjeto(f) === null ? chave : `${chave}${f.rotation ?? 0}|${f.mobiliaTresQuartos ?? ''}|${f.mobiliaVista ?? ''};`), '')
}

export interface OndeBrilha {
  x: number
  y: number
  /** Em px de mundo. */
  raio: number
}

/** `grade`: a do mapa em px de mundo; ausente ou torta, a de referência dos móveis, como no alcance da luz. */
function raioDoBrilho(alcance: number, grade: number | undefined, meiaPegada: number): number {
  const casa = grade !== undefined && Number.isFinite(grade) && grade > 0 ? grade : CASA_DO_FOGO_PX
  const doAlcance = Math.min(RAIO_MAXIMO_EM_CASAS * casa, Math.max(RAIO_MINIMO_EM_CASAS * casa, alcance * PARTE_DO_ALCANCE))
  return Math.max(doAlcance, meiaPegada * ALEM_DA_PEGADA)
}

/** O brilho deste objeto aceso, ou `null` (não ilumina, ou a chama não está no meio dele). */
export function brilhoDoObjeto(fogo: FogoQueBrilha, alcance: number, casa: number | undefined, vista?: MapData['vistaDosMoveis']): OndeBrilha | null {
  if (fogo.mobilia === undefined || SEM_CHAMA_NO_MEIO.has(fogo.mobilia) || luzDoObjeto(fogo) === null) return null
  const fora = CHAMA_FORA_DO_MEIO[fogo.mobilia]
  const { sin, cos } = rotationTrig(fogo.rotation ?? 0)
  const [dx, dy] = fora === undefined ? [0, 0] : [fora.x * fogo.width, fora.y * fogo.height]
  return {
    x: fogo.x + dx * cos - dy * sin,
    y: fogo.y + dx * sin + dy * cos + deslocamentoDaChama(fogo, vista),
    raio: raioDoBrilho(alcance, casa, fora === undefined ? Math.hypot(fogo.width, fogo.height) / 2 : 0),
  }
}

/** As animações de luz que são de uma chama. */
const RITMOS_QUE_QUEIMAM: ReadonlySet<TipoDeRitmoDaLuz> = new Set<TipoDeRitmoDaLuz>(['crepita', 'vela', 'tocha', 'brasa'])

/** A luz posta à mão ou de um item: só a que queima ("Crepita como fogo" ou uma animação de fogo). A luz de ambiente não tem chama. */
export function brilhoDaLuz(luz: Pick<LuzNoMapa, 'x' | 'y' | 'crepita' | 'ritmo'>, alcance: number, casa: number | undefined): OndeBrilha | null {
  const queima = luz.crepita === true || (luz.ritmo !== undefined && RITMOS_QUE_QUEIMAM.has(luz.ritmo.tipo))
  return queima ? { x: luz.x, y: luz.y, raio: raioDoBrilho(alcance, casa, 0) } : null
}

/**
 * O desenho do brilho, recortado pela parede como o claro. A opacidade (o tremor) é de quem chama. O polígono da luz é
 * cortado no quadrado da névoa: além dele o preenchimento global REPETE a textura, e nasciam bolas de luz pela sala.
 */
export function desenharBrilho(luz: LuzNoMapa, { x, y, raio }: OndeBrilha, textura: Texture): Graphics {
  const quadrado = [{ x: x - raio, y: y - raio }, { x: x + raio, y: y - raio }, { x: x + raio, y: y + raio }, { x: x - raio, y: y + raio }]
  // A luz com cone brilha em volta da chama inteira: cortada pelo cone, a névoa viraria uma fatia de borda dura.
  const poligono = cortarPelaJanela(luz.poligonoInteiro ?? luz.poligono, quadrado)
  const desenho = new Graphics()
  desenho.blendMode = 'add'
  if (poligono.length >= 3) desenho.poly(poligono, true).fill({ texture: textura, matrix: matrizRedonda(x, y, raio), textureSpace: 'global', color: corDoBrilho(luz.cor), alpha: 1 })
  desenho.alpha = luz.forca
  return desenho
}
