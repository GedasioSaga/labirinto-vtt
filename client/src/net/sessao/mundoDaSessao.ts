import { type Equipe } from '../../lib/batalha/equipes'
import type { TelaDaFicha } from '../../lib/vida/furtividade'
import type { CondicaoPropria, MapData, Token } from '../../types/map'
import { type CabineDeTransporte } from '../../lib/cabine'
import { isArrivalOnly, type TravelScene } from '../../lib/pinTravel'
import { pinClearance, type KeepClear } from '../../lib/gatherParty'
import { tamanhoPadraoDaCena } from '../../lib/tamanhoAoEntrar'
import { type HostMessage } from '../protocol'
import { readArrivalText } from '../../lib/arrivalText'
import { type Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { Figurante } from '../../lib/vida/tipos'
import type { ZonasDaCampanha } from '../../regras/populacao/efetivo'
import type { ConeDaFicha } from '../../lib/vida/cones'
import type { AvisosDaCena } from '../../lib/vida/tiro'
import type { MarcaDeRastro } from '../../types/mapa/rastros'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { TremNaCena } from '../../regras/ferrovia/naCena'
import { mesaSemOsTirados } from '../../lib/nevoa/semOsTirados'
import { mapaDaMesa } from '../../regras/cidade/abertas'
import { comQuemTem } from '../../regras/pinos/quemTem'

// O MUNDO DA SESSÃO: as cenas que o host serve e as contas pequenas sobre elas.
// Saiu de hostSession.ts (Fase 3); hostSession.ts reexporta o que era público.

/**
 * Uma cena que o host serve. `sceneId` é o id da cena na aventura (`null` =
 * mapa solto). `name` é o nome que o MESTRE lê: nunca vai ao jogador.
 * `publicName` é o NOME PARA OS JOGADORES, opcional: vai só a quem está nesta
 * cena, pelo `sceneNameForPlayer` (`lib/fogFilter.ts`).
 */
export interface HostScene {
  sceneId: string | null
  name: string
  publicName?: string
  map: MapData
  /**
   * "Planta conhecida por todos": quem está nesta cena recebe a planta inteira
   * como explorada (fora de zona oculta, sala secreta e teto), igual ao
   * "Revelar planta". Ausente = não. Fica no mestre: nunca vai ao jogador.
   */
  planKnownByAll?: boolean
  /**
   * GENTE DE FUNDO (R0.2a): os figurantes desta cena agora (`stores/vidaStore.ts`). Ausente = nenhum. Nunca vai
   * ao jogador como está: sai só pelo `genteParaJogador`, recortada e com número sorteado (`net/vidaNoHost.ts`).
   */
  gente?: readonly Figurante[]
  /**
   * Cidade viva, B4: as zonas da campanha (`regras/populacao/efetivo.ts`), só para a roupa da gente com zona no
   * `genteParaJogador`. Nunca vão ao jogador: dela sai só o número da aparência de cada figurante à vista.
   */
  zonasDaGente?: ZonasDaCampanha
  /** R0.3: o cone de cada ficha com vida desta cena (`lib/vida/cones.ts`). Sai só pelo `vidaParaJogador`. */
  cones?: readonly ConeDaFicha[]
  /** R0.3: as marcas e as ondas do barulho no ar nesta cena (`lib/vida/tiro.ts`). Sai só pelo `vidaParaJogador`. */
  avisos?: AvisosDaCena
  /** R5.2: a tela da furtividade de cada ficha de jogador desta cena (`lib/vida/furtividade.ts`). Sai só pelo `vidaNoHost`, para a dona da ficha. */
  furtiva?: ReadonlyMap<string, TelaDaFicha>
  /**
   * RASTROS: as marcas vivas desta cena, todos os pisos (`stores/rastrosStore.ts`, `mundoComOsRastros`). Ausente =
   * nenhuma. Nunca vão como estão: saem só pelo `rastrosParaJogador`, sem número, ficha nem piso (`net/rastrosNoHost.ts`).
   */
  rastros?: readonly MarcaDeRastro[]
  /**
   * A VIAGEM (27/12/2026): esta cena é o lado de dentro de um veículo que anda (`stores/viagemStore.ts`, `mundoComAViagem`).
   * Ausente = parado, ou não é. Só vai a quem está nela, campo a campo (`net/viagemNoHost.ts`).
   */
  viagem?: ViagemDaCena
  /** TREM (28/12/2026): os trens desta cena, com os carros no lugar (`stores/trensStore.ts`). Sai só pelo `trensNaSessao.ts`, vagão a vagão. */
  trens?: readonly TremNaCena[]
  /**
   * B8, o toque de recolher da cidade desta cena: as lojas dela não atendem agora (`stores/vidaStore.ts`). Ausente = cada uma pela hora dela.
   * Nunca vai ao jogador: dele o balcão à vista só diz "fechada", como em qualquer noite (`comBalcaoParaJogador`), sem o motivo.
   */
  lojasFechadas?: true
}

/**
 * Tudo o que o host pode servir: a cena ABERTA no editor e as de FUNDO da
 * aventura que abriram (cache do `adventureStore`). Mapa solto = só a aberta.
 */
export interface HostWorld {
  open: HostScene
  background: HostScene[]
  /** O mestre não tem mapa aberto (apagou o que estava em jogo): `open` é só o vazio, e ninguém o vê. */
  semMapa?: true
  /** A TV da mesa toca o trem que o grupo vê. Ausente = ela não recebe som nem apito. */
  somDoTremNaTv?: true
  /**
   * CABINE DE TRANSPORTE: as cabines da aventura (`Adventure.cabines`).
   * Ausente = mapa solto ou aventura sem cabine — todo pino de viagem é o de
   * sempre. Nunca vai ao jogador: dela sai só o "aqui/longe" da parada.
   */
  cabines?: readonly CabineDeTransporte[]
  /**
   * FICHA DE PERSONAGEM: o sistema de RPG da aventura e os personagens dela.
   * Ausente = mapa solto (ou integrador que não serve ficha): nenhuma ficha
   * sai para jogador nenhum. De cada jogador sai SÓ o personagem ligado às
   * fichas (tokens) dele (`Token.characterId`), nunca o de outro.
   */
  rpg?: RpgDoMundo
}

export interface RpgDoMundo {
  /** `null` = a aventura não escolheu sistema, ou o escolhido não está na biblioteca deste computador. */
  sistema: SistemaDeRpg | null
  personagens: readonly Personagem[]
  /** BATALHA F1: as equipes do dono dos personagens (aventura ou pasta). Ausente = nenhuma: todo jogador é aliado. */
  equipes?: readonly Equipe[]
  /**
   * CONDIÇÕES NA FICHA (E4a): as condições que o mestre criou (o catálogo da
   * pasta, `stores/condicoesPropriasStore.ts`), para desenhar a pastilha de quem
   * as tem na ficha. Ausente = só as de fábrica acendem.
   */
  condicoesCriadas?: readonly CondicaoPropria[]
}

/** De onde a sessão lê o mapa: um `MapData` (mapa solto, o de sempre) ou o mundo da aventura. */
export type HostMapSource = MapData | HostWorld

/** O mapa solto como mundo: uma cena só, a aberta. */
export function singleSceneWorld(map: MapData): HostWorld {
  return { open: { sceneId: null, name: map.name, map }, background: [] }
}

// `open` e não `background`: `MapData` já tem um campo `background` (a imagem de fundo).
/**
 * A PORTA ÚNICA DA SESSÃO: a casa da cidade que o mestre abriu e a mesa ainda não viu por dentro entra aqui como telhado
 * (`mapaDaMesa`), então nenhuma conta da sessão, do eco ou do recorte chega a saber que há uma sala ali. O pino que pede uma perícia ou um
 * item sai daqui já com as fichas que o têm (`comQuemTem`), e a planta que ele tirou da cidade já não está no quintal (`mesaSemOsTirados`).
 */
export function toWorld(source: HostMapSource): HostWorld {
  if (!('open' in source)) return singleSceneWorld(comQuemTem(mesaSemOsTirados(mapaDaMesa(source))))
  const servido = (map: MapData): MapData => comQuemTem(mesaSemOsTirados(mapaDaMesa(map)), source.rpg?.personagens)
  if (allScenes(source).every(({ map }) => servido(map) === map)) return source
  const pronto = mundosDaMesa.get(source)
  if (pronto !== undefined) return pronto
  const daMesa = (cena: HostScene): HostScene => ({ ...cena, map: servido(cena.map) })
  const mundo: HostWorld = { ...source, open: daMesa(source.open), background: source.background.map(daMesa) }
  mundosDaMesa.set(source, mundo)
  return mundo
}

const mundosDaMesa = new WeakMap<HostWorld, HostWorld>()

/**
 * CHAVE DE CENA = `MapData.id`, e não o id da cena na aventura. O id do mapa
 * mora no próprio arquivo da cena e não muda quando o mapa solto vira a
 * primeira cena de uma aventura (`createScene`) — com o id da cena, a memória
 * de exploração de quem já jogava ali se apagaria no meio da mesa.
 */
export function sceneKey(scene: HostScene): string {
  return scene.map.id
}

export function allScenes(world: HostWorld): HostScene[] {
  return [world.open, ...world.background]
}

/**
 * O `scene.changed` de quem CHEGA à cena de mapa `to`. Leva o TEXTO DE CHEGADA
 * dela (`lib/arrivalText.ts`) quando há: é o único caminho do texto até o
 * jogador — o recorte nunca o manda — e só quem chega recebe este aviso.
 */
export function sceneChangedFor(to: MapData, by?: 'master' | 'gather' | 'veiculo'): Extract<HostMessage, { type: 'scene.changed' }> {
  const chegada = readArrivalText(to.textoChegada)
  return { type: 'scene.changed', ...(by === undefined ? {} : { by }), ...(chegada === undefined ? {} : { chegada }) }
}

/** As cenas como a ligação de um pino de viagem as enxerga (`resolvePinTravel`). */
/**
 * Os círculos que a ficha que chega colada a um pino não cobre: casa e cabeça
 * de cada pino de viagem que o jogador pode tocar. Vale para a ficha trazida
 * pelo "Trazer" (quem acabou de chegar pela ponte está colado ao pino par, e
 * o anel em volta dele passa pela casa do pino) e para quem chega a bordo de
 * um veículo (`adventureStore.transferToken`). Pino secreto, oculto no editor
 * ou só de chegada fica de fora: o lugar onde a ficha senta não pode entregar
 * um pino que o jogador não vê.
 */
export function travelPinsClearance(map: MapData): KeepClear[] {
  return map.pins.filter((p) => p.kind === 'viagem' && p.secret !== true && p.hidden !== true && !isArrivalOnly(p)).flatMap(pinClearance)
}

/**
 * TAMANHO AO ENTRAR (`lib/tamanhoAoEntrar.ts`): `token` com o lado com que
 * ele chega a `to` — o padrão da cena quando a ficha MUDA de cena; no atalho
 * (`mudaDeCena` falso, mesma cena) o que ela tem. As casas de chegada são
 * procuradas nesse lado; quem grava o tamanho é a travessia
 * (`lib/travessiaDaFicha.ts`). Sem padrão, ou já nele: o MESMO objeto.
 */
export function noLadoDeChegada(token: Token, to: MapData, mudaDeCena: boolean): Token {
  const padrao = tamanhoPadraoDaCena(to)
  return !mudaDeCena || padrao === null || padrao === token.size || token.corpo !== undefined ? token : { ...token, size: padrao }
}

export function travelLookup(scenes: readonly HostScene[]): (sceneId: string) => TravelScene | null {
  return (sceneId) => {
    const scene = scenes.find((s) => s.sceneId === sceneId)
    return scene === undefined ? null : { name: scene.name, map: scene.map }
  }
}

/**
 * TELA DA MESA — como o mestre aponta a cena que a TV mostra: o id da cena na
 * aventura ou, no mapa solto (que não tem id de cena), o id do mapa. É o valor
 * que o seletor da aba Jogo guarda e que `setTableScene` recebe.
 */
export function tableSceneKey(scene: HostScene): string {
  return scene.sceneId ?? scene.map.id
}

/**
 * Quantas telas da mesa uma sala aceita. Cada uma custa um recorte a mais por
 * broadcast (o mesmo para todas, calculado uma vez), e a mesa real tem uma TV
 * e talvez um projetor: o teto segura quem abre a página em loop na LAN.
 */
export const MAX_TABLE_SCREENS = 4
