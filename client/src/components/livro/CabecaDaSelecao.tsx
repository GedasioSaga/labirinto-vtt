import { Fragment, useId, useRef, useState, type ReactElement } from 'react'
import type { Agua, DoorState, Drawing, FloorPiece, Light, MapData, PinKind, Prop, Region, RegionPoint, Stair, TipoMobilia, Token, Wall } from '../../types/map'
import { compileFloor } from '../../lib/floorSdf'
import { ROTULO_MOBILIA } from '../../lib/mobilia'
import { propCorners } from '../../lib/objectTransform'
import { cenaTemChao, chaoQueLimita, foraDoChaoLivre } from '../../lib/offFloor'
import { PISO_MAX, PISO_MIN, mapaDoPiso, nomeDoPiso } from '../../lib/pisos'
import { salasDaPorta } from '../../lib/mapObjects'
import { findContainingRoom } from '../../lib/roomNesting'
import { selectionSingle, type SelectionItem, type SelectionSet } from '../../lib/selectionModel'
import type { MotivoSemCorredor, bloqueioDaSala } from '../../lib/abrirCorredor'
import { TOKEN_COLOR_DEFAULT } from '../../lib/tokenColor'
import { selectBloqueioParaAbrir, selectCorredoresParaAbrir, selectMotivoSemCorredor, useMapStore } from '../../stores/mapStore'
import type { SelectionSummary } from '../SelectionControls'
import { MOTIVO_SALA_SECRETA_SEM_VAO, MOTIVO_SALA_TRAVADA_SEM_VAO, MOTIVO_SEM_CORREDOR, deleteSelectionLabel, rotuloAbrirParaOCorredor } from '../labels'
import { iniciaisDaFicha } from '../EscolherFichaDeTeste'
import { AbismoIcon, AguaIcon, BarrancoIcon, BrushIcon, CarimbosIcon, ConcealZoneIcon, DoorIcon, FloorIcon, LightIcon, MobiliaIcon, PropIcon, RegionIcon, RoomIcon, StairIcon, TextIcon, TokenIcon, TrilhosIcon, WallIcon } from '../icons'
import { Balao } from '../grimorio/Balao'
import { Botao } from '../grimorio/Botao'
import { Cabeca, CabecaMedalha, CabecaRetrato } from '../grimorio/Cabeca'
import { MenuItem, MenuNota, MenuSeparador, Pop } from '../grimorio/Pop'
import { IconeDoLivro, type NomeDoIcone } from './icones'
import { MedalhaDaPorta, type MedalhaDaPortaProps } from './MedalhaDaPorta'
import './fichaDaSelecao.css'

/** De que tipo é o que está selecionado — decide o ícone da medalha. */
export type SelectionIconKind =
  | 'room'
  | 'region'
  | 'token'
  | 'wall'
  | 'door'
  | 'light'
  | 'stair'
  | 'prop'
  | 'mobilia'
  | 'text'
  | 'drawing'
  | 'floor'
  | 'carimbo'
  | 'pin'
  | 'zona'
  | 'agua'
  | 'barranco'
  | 'abismo'
  | 'trilhos'
  | 'several'

/** O que a cabeça diz da seleção. */
export type SelectionIdentity = IdentidadeComum | IdentidadeDeMovel | IdentidadeDoPino

interface IdentidadeBase {
  /** O tipo, com o nome do botão da ferramenta que cria a coisa ("Sala", "Porta", "Token"). */
  type: string
  /** O nome do item, quando ele tem um; `null` = a cabeça diz só o tipo. */
  name: string | null
}

interface IdentidadeComum extends IdentidadeBase {
  icon: Exclude<SelectionIconKind, 'mobilia' | 'pin'>
}

/** Móvel desenhado: a medalha leva o desenho DAQUELE móvel, o mesmo da setinha da ferramenta Objeto. */
interface IdentidadeDeMovel extends IdentidadeBase {
  icon: 'mobilia'
  mobilia: TipoMobilia
}

/** Pino (fatia 12): a medalha leva o ícone do tipo, o mesmo "!", "?", viagem ou alavanca do seletor. */
interface IdentidadeDoPino extends IdentidadeBase {
  icon: 'pin'
  pinKind: PinKind
}

/** Os itens que o painel já recebe; com UM item selecionado, só um deles não é `null`. */
export interface SelectedItems {
  region: Region | null
  token: Token | null
  wall: Wall | null
  prop: Prop | null
  light: Light | null
  stair: Stair | null
  textLabel: Extract<Drawing, { kind: 'text' }> | null
  floorPiece: FloorPiece | null
  /** CARIMBO (Fase 2): o nome que a biblioteca dá ao tipo dele ("Pinheiro"); ausente ou `null` = sem nome. */
  nomeDoCarimbo?: string | null
}

/** Texto vazio (sala sem nome, rótulo em branco) não é nome: a cabeça cai no tipo. */
function nameOrNull(text: string | undefined): string | null {
  const trimmed = text?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

/**
 * Tipo e nome da seleção. O tipo repete o rótulo do botão da barra que cria a
 * coisa: quem desenhou com "Sala" lê "Sala", não "Região". Vários itens não
 * têm um tipo só, então a cabeça conta quantos são.
 */
export function selectionIdentity(summary: SelectionSummary, items: SelectedItems): SelectionIdentity {
  if (summary.count > 1) return { icon: 'several', type: 'Seleção', name: `${summary.count} itens` }
  switch (summary.kind) {
    case 'region': {
      const room = items.region?.room
      if (room !== undefined) return { icon: 'room', type: 'Sala', name: nameOrNull(room.name) }
      return { icon: 'region', type: 'Região', name: null }
    }
    case 'token':
      return { icon: 'token', type: 'Token', name: nameOrNull(items.token?.name) }
    case 'wall':
      return items.wall?.door ? { icon: 'door', type: 'Porta', name: null } : { icon: 'wall', type: 'Parede', name: null }
    case 'light':
      return { icon: 'light', type: 'Luz', name: null }
    case 'stair':
      return { icon: 'stair', type: 'Escada', name: null }
    case 'prop': {
      const mobilia = items.prop?.mobilia
      if (mobilia !== undefined) return { icon: 'mobilia', type: ROTULO_MOBILIA[mobilia], name: null, mobilia }
      // "Peça" saiu da tela: o nome da aba que cria a coisa (`TOOL_LABELS.prop`; caça 12/11, E20).
      return { icon: 'prop', type: 'Objeto de imagem', name: null }
    }
    case 'drawing':
      // Rótulo de texto se chama pelo que diz; a primeira linha basta para achar.
      return items.textLabel !== null
        ? { icon: 'text', type: 'Texto', name: nameOrNull(items.textLabel.text.split('\n')[0]) }
        : { icon: 'drawing', type: 'Desenho', name: null }
    case 'floor':
      return { icon: 'floor', type: 'Peça de chão', name: null }
    case 'carimbo':
      // O tipo repete o botão da barra ("Carimbos"), no singular; o nome é o da biblioteca.
      return { icon: 'carimbo', type: 'Carimbo', name: nameOrNull(items.nomeDoCarimbo ?? undefined) }
    // Fase 4: o pino e a zona sozinhos abrem no painel deles (`setSelection`); a cabeça só os vê no meio de um conjunto.
    case 'pin':
      return { icon: 'zona', type: 'Pino', name: null }
    case 'zone':
      return { icon: 'zona', type: 'Zona oculta', name: null }
    case 'agua':
      return { icon: 'agua', type: 'Água', name: null }
    case 'barranco':
      return { icon: 'barranco', type: 'Barranco', name: null }
    case 'abismo':
      return { icon: 'abismo', type: 'Abismo', name: null }
    case 'trilho':
      return { icon: 'trilhos', type: 'Trilho', name: null }
    case 'poca':
      return { icon: 'agua', type: 'Poça', name: null }
    case 'plataforma':
      return { icon: 'stair', type: 'Plataforma', name: null }
    case 'gente':
      return { icon: 'token', type: 'Gente da rua', name: null }
  }
}

/**
 * Nome do botão Apagar: os testes e2e o procuram pelo nome e pelo texto
 * (`toHaveText('Apagar parede selecionada')`). Com os itens, a coisa se chama
 * como na cabeça (caça 12/11, E20): região que é sala diz "sala", desenho que é
 * texto diz "texto". Sem eles, o nome do tipo da seleção.
 */
export function deleteLabelFor(summary: SelectionSummary, items?: Pick<SelectedItems, 'region' | 'textLabel'>): string {
  if (summary.count !== 1) return `Apagar ${summary.count} itens selecionados`
  if (summary.kind === 'region' && items?.region?.room !== undefined) return 'Apagar sala selecionada'
  if (summary.kind === 'drawing' && items !== undefined && items.textLabel !== null) return 'Apagar texto selecionado'
  return deleteSelectionLabel(summary.kind)
}

/**
 * O Apagar da PORTA selecionada sozinha (pedido de 12/11/2026): ele tira a porta
 * e a parede fica inteira (`mapStore.removeSelected`), então o nome diz isso.
 */
export const TIRAR_PORTA = 'Tirar porta'

/**
 * O título de cada tipo de pino: as jornadas acham a ficha por ele. "Pino",
 * o nome da ferramenta, no lugar de "Ponto de interesse" (caça 12/11, E20).
 */
export const TITULO_DO_PINO: Record<PinKind, string> = {
  exclamacao: 'Pino',
  interrogacao: 'Pino',
  viagem: 'Pino de viagem',
  alavanca: 'Alavanca',
  minigame: 'Minigame',
}

/** O Apagar do pino (os testes e2e o procuram pelo nome): "Apagar" em tudo, como a seleção (caça 12/11, E20). */
export const EXCLUIR_PINO: Record<PinKind, string> = {
  exclamacao: 'Apagar pino',
  interrogacao: 'Apagar pino',
  viagem: 'Apagar pino de viagem',
  alavanca: 'Apagar alavanca',
  minigame: 'Apagar minigame',
}

/**
 * PINO SELECIONADO (fatia 12): ele não entra no resumo `selection.selection`,
 * então a identidade sai do próprio pino — o tipo pelo título, e o nome do local.
 */
export function pinIdentity(kind: PinKind, nome: string): SelectionIdentity {
  return { icon: 'pin', type: TITULO_DO_PINO[kind], name: nameOrNull(nome), pinKind: kind }
}

/** O tipo da zona oculta: o título do bloco de antes, que as jornadas procuram. */
const TIPO_DA_ZONA = 'Zona oculta'

/** O Apagar da zona (os testes e2e o procuram pelo nome): "Apagar" em tudo (caça 12/11, E20). */
export const EXCLUIR_ZONA = 'Apagar zona'

/**
 * ZONA OCULTA ABERTA (fatia 16a): como o pino, fica fora do resumo
 * "selection.selection", então a identidade sai da própria zona. Ela nasce
 * chamada "Zona oculta", o mesmo nome do tipo: aí a cabeça diz só o tipo, sem
 * repetir a palavra embaixo.
 */
export function zonaIdentity(nome: string): SelectionIdentity {
  const proprio = nameOrNull(nome)
  return { icon: 'zona', type: TIPO_DA_ZONA, name: proprio === TIPO_DA_ZONA ? null : proprio }
}

/** O ícone de cada tipo de pino, na medalha da cabeça e no Tipo da ficha (o minigame não está no protótipo: fica o "play"). */
export const ICONE_DO_PINO: Record<PinKind, NomeDoIcone> = {
  exclamacao: 'exclamacao',
  interrogacao: 'interrogacao',
  viagem: 'viagem',
  alavanca: 'alavanca',
  minigame: 'play',
}

/** Um item do menu "Mais ações". */
export interface SelectionAction {
  /** Texto do item e o nome acessível dele ("Levar ao 1º piso"). */
  label: string
  onSelect: () => void
  /** Presente = o item fica no lugar, apagado, e diz por que não age agora. */
  disabledReason?: string
  /** Tecla desenhada à direita, a que faz o mesmo sem abrir o menu ("Alt"). */
  atalho?: string
  /** O que o item faz, na linha de baixo. Com `disabledReason`, o motivo vence. */
  detalhe?: string
  icone?: NomeDoIcone
  /** Itens do mesmo assunto ficam juntos; um fio separa um assunto do seguinte. */
  grupo: string
  /** A nota do pé do menu também explica este item (a frase do "Levar ao piso"). */
  explicadoPelaNota?: boolean
}

/**
 * PISOS NA MESMA CENA — "Levar ao piso" da seleção inteira, um piso acima e um
 * abaixo do piso em edição. Na ponta da faixa de pisos o item continua no
 * menu, apagado, com o motivo: o mestre aprende onde ele mora.
 */
export function floorActions(pisoAtivo: number, onLevar: (piso: number) => void): SelectionAction[] {
  const acima = pisoAtivo + 1
  const abaixo = pisoAtivo - 1
  return [
    {
      label: `Levar ao ${nomeDoPiso(acima)}`,
      onSelect: () => onLevar(acima),
      disabledReason: acima > PISO_MAX ? 'Não há piso acima deste.' : undefined,
      icone: 'cenas',
      grupo: 'piso',
      explicadoPelaNota: true,
    },
    {
      label: `Levar ao ${nomeDoPiso(abaixo)}`,
      onSelect: () => onLevar(abaixo),
      disabledReason: abaixo < PISO_MIN ? 'Não há subsolo abaixo deste.' : undefined,
      icone: 'cenas',
      grupo: 'piso',
      explicadoPelaNota: true,
    },
  ]
}

/**
 * ENDIREITAR (pedido 5): o clique faz o mesmo que tocar o Alt, num passo só de
 * Ctrl+Z. Quem monta só o põe no menu quando o clique mudaria alguma coisa
 * (`selectEndireitarMudaria`): Linha, Parede solta ou Caminho tortos.
 */
export function endireitarAction(onEndireitar: () => void): SelectionAction {
  return { label: 'Endireitar', onSelect: onEndireitar, atalho: 'Alt', detalhe: 'Sem mudar o tamanho', icone: 'regua', grupo: 'forma' }
}

/**
 * PORTA SELECIONADA (fatia 11): "Abrir agora"/"Fechar agora" e
 * "Trancar"/"Destrancar" com o rótulo do que o clique FAZ, e "Virar parede
 * sólida", que muda a forma do item (outro assunto, depois do fio). Os mesmos
 * handlers do bloco essencial da ficha: trancar fecha e abrir destranca.
 */
export function doorActions(
  porta: Pick<DoorState, 'open' | 'locked'>,
  handlers: { onToggleOpen: () => void; onToggleLocked: () => void; onToggleDoor: () => void },
): SelectionAction[] {
  return [
    { label: porta.open ? 'Fechar agora' : 'Abrir agora', onSelect: handlers.onToggleOpen, icone: 'porta', grupo: 'porta' },
    { label: porta.locked ? 'Destrancar' : 'Trancar', onSelect: handlers.onToggleLocked, icone: 'cadeado', grupo: 'porta' },
    { label: 'Virar parede sólida', onSelect: handlers.onToggleDoor, icone: 'parede', grupo: 'forma' },
  ]
}

/** O botão de um clique na cabeça, ao lado do Apagar (a ação frequente de um tipo, fora do "Mais ações"). */
export interface AcaoRapida {
  rotulo: string
  /** A frase do balão: o que o clique faz. */
  detalhe: string
  onClick: () => void
}

export const SUBIR_A_AGUA = 'Subir a água'
export const BAIXAR_A_AGUA = 'Baixar a água'

/**
 * ÁGUA ALTA E BAIXA (pedido de 08/12/2026: "precisa ser algo que dê para
 * mudar rápido"): a água selecionada troca de nível num clique, sem abrir o
 * painel. `mudar` é o `mudarAgua` da store (um passo do Ctrl+Z).
 */
export function acaoDoNivelDaAgua(agua: Pick<Agua, 'id' | 'nivel' | 'barra'>, mudar: (id: string, mudanca: Pick<Agua, 'nivel'>) => void): AcaoRapida {
  const alta = agua.nivel === 'alta'
  const naAlta = agua.barra === true ? 'A água cobre a ponte e os degraus: o jogador não passa por cima.' : 'A água cobre a ponte e os degraus.'
  return alta
    ? { rotulo: BAIXAR_A_AGUA, detalhe: 'A ponte e os degraus aparecem e dá para passar.', onClick: () => mudar(agua.id, { nivel: undefined }) }
    : { rotulo: SUBIR_A_AGUA, detalhe: naAlta, onClick: () => mudar(agua.id, { nivel: 'alta' }) }
}

/**
 * PAREDE LISA SELECIONADA (fatia 16a): "Virar porta" saiu do corpo da ficha
 * para o "Mais ações", como o "Virar parede sólida" da porta — muda a forma do
 * item. O mesmo handler do botão de antes.
 */
export function virarPortaAction(onToggleDoor: () => void): SelectionAction {
  return { label: 'Virar porta', onSelect: onToggleDoor, icone: 'porta', grupo: 'forma' }
}

/** O que a store diz do "Abrir para o corredor" da Sala selecionada. */
export interface ContaDoCorredor {
  /** Corredores (par de linhas) que o clique abre. */
  corredores: number
  /** Sala secreta ou travada: o item fica apagado, com o motivo. */
  bloqueio: ReturnType<typeof bloqueioDaSala>
  /** Parede encostando sem formar corredor: o que acertar no desenho. */
  semCorredor: MotivoSemCorredor | null
}

/** A frase do item apagado, por bloqueio da Sala. `Record`: bloqueio novo em `lib/abrirCorredor.ts` sem frase aqui não compila. */
const MOTIVO_SEM_VAO: Record<NonNullable<ReturnType<typeof bloqueioDaSala>>, string> = {
  secreta: MOTIVO_SALA_SECRETA_SEM_VAO,
  travada: MOTIVO_SALA_TRAVADA_SEM_VAO,
}

/** Por que o clique não abriria nada agora. Sem corredor vale o motivo do desenho: enquanto ele não muda, destravar a Sala não abriria nada. */
function motivoParaNaoAbrir({ corredores, bloqueio, semCorredor }: ContaDoCorredor): string | undefined {
  if (corredores === 0) return semCorredor === null ? undefined : MOTIVO_SEM_CORREDOR[semCorredor]
  return bloqueio === null ? undefined : MOTIVO_SEM_VAO[bloqueio]
}

/** O item só entra no menu com corredor a abrir, ou com parede encostando que não forma corredor (aí apagado, com o motivo). */
function mostraAbrirCorredor({ corredores, semCorredor }: Pick<ContaDoCorredor, 'corredores' | 'semCorredor'>): boolean {
  return corredores > 0 || semCorredor !== null
}

/**
 * ABRIR PARA O CORREDOR (pedido 4 de 30/09/2026; no "Mais ações" desde a fatia
 * 15): a parede da Sala abre entre as duas linhas de cada corredor que encosta
 * nela e as linhas param na borda, num passo só de Ctrl+Z
 * (`mapStore.abrirSalaParaCorredores`). Sala secreta ou travada, ou parede
 * encostando que não forma corredor: o item fica no lugar, apagado, com o
 * motivo. Porta ou parede travada no caminho só aparecem no clique, que recusa
 * e diz por quê.
 */
export function abrirCorredorAction(conta: ContaDoCorredor, onAbrir: () => void): SelectionAction {
  return {
    label: rotuloAbrirParaOCorredor(conta.corredores),
    onSelect: onAbrir,
    disabledReason: motivoParaNaoAbrir(conta),
    icone: 'porta',
    grupo: 'forma',
  }
}

/**
 * O item "Abrir para o corredor" da Sala `salaId`, ou `null` sem nada a mostrar
 * (sem Sala, ou nada encostando nela). A conta e o motivo vêm da store e mudam
 * quando o mestre desenha ou mexe numa linha com a ficha aberta, sem passar
 * pelo App.
 */
export function useAcaoAbrirCorredor(salaId: string | null): SelectionAction | null {
  const corredores = useMapStore((state) => (salaId === null ? 0 : selectCorredoresParaAbrir(state, salaId)))
  const bloqueio = useMapStore((state) => (salaId === null ? null : selectBloqueioParaAbrir(state, salaId)))
  const semCorredor = useMapStore((state) => (salaId === null ? null : selectMotivoSemCorredor(state, salaId)))
  const abrirSalaParaCorredores = useMapStore((state) => state.abrirSalaParaCorredores)
  const conta = { corredores, bloqueio, semCorredor }
  if (salaId === null || !mostraAbrirCorredor(conta)) return null
  return abrirCorredorAction(conta, () => abrirSalaParaCorredores(salaId))
}

/** As salas de uma porta ligadas por '↔' ("Cais do Porto ↔ corredor", a linha do protótipo); vazio para o resto. */
export function ondeDaPorta(map: MapData, paredeId: string): string {
  return salasDaPorta(map, paredeId).join(' ↔ ')
}

/** `ondeDaPorta` na cena aberta; vazio sem porta selecionada. */
export function useOndeDaPorta(paredeId: string | null): string {
  return useMapStore((state) => (paredeId === null ? '' : ondeDaPorta(state.map, paredeId)))
}

/** A Sala com nome onde o pino está ("Cais do Porto", o local do protótipo); vazio fora de sala ou para id que não existe. */
export function ondeDoPino(map: MapData, pinId: string): string {
  const pino = map.pins.find((p) => p.id === pinId)
  if (pino === undefined) return ''
  return findContainingRoom(map.regions, [{ x: pino.x, y: pino.y }])?.room?.name.trim() ?? ''
}

/** `ondeDoPino` na cena aberta; vazio sem pino aberto. */
export function useOndeDoPino(pinId: string | null): string {
  return useMapStore((state) => (pinId === null ? '' : ondeDoPino(state.map, pinId)))
}

/*
 * FORA DO CHÃO (caça de 12/11/2026, item N7, decisão 22 do mestre). Numa cena
 * com peça de Chão e "Fora do Chão: Bloqueado", o jogador não vê nada além da
 * borda do Chão, nem dentro de uma Sala (`lib/offFloor.ts`). A regra fica; o
 * editor avisa, na cabeça da ficha, quando a Sala, a parede ou o objeto
 * selecionado tem um ponto fora do Chão.
 */

/** Como a linha do aviso chama a peça selecionada. */
type PecaForaDoChao = 'sala' | 'regiao' | 'parede' | 'porta' | 'objeto'

/** A linha do aviso, por peça. `Record`: peça nova no tipo sem frase aqui não compila. */
const AVISO_FORA_DO_CHAO: Record<PecaForaDoChao, string> = {
  sala: 'Parte desta sala está fora do Chão: os jogadores não vão ver.',
  regiao: 'Parte desta região está fora do Chão: os jogadores não vão ver.',
  parede: 'Parte desta parede está fora do Chão: os jogadores não vão ver.',
  porta: 'Parte desta porta está fora do Chão: os jogadores não vão ver.',
  objeto: 'Parte deste objeto está fora do Chão: os jogadores não vão ver.',
}

/**
 * Folga da borda (px): canto de Sala ou ponta de parede EM CIMA da borda do
 * Chão não está fora. É o caso de tudo desenhado na grade, e a distância ali
 * dá zero ou um ruído de conta.
 */
const FOLGA_DA_BORDA_DO_CHAO = 1

/**
 * Os pontos que o aviso confere e o nome da peça: os vértices da Sala ou
 * Região, as duas pontas da parede, o centro e os quatro cantos do objeto
 * (girado, como a tela o desenha). `null` = a seleção é de outro tipo, ou o
 * item não está no piso.
 */
function pontosDaPeca(mapa: MapData, item: SelectionItem): { peca: PecaForaDoChao; pontos: readonly RegionPoint[] } | null {
  switch (item.kind) {
    case 'region': {
      const regiao = mapa.regions.find((r) => r.id === item.id)
      if (regiao === undefined) return null
      return { peca: regiao.room === undefined ? 'regiao' : 'sala', pontos: regiao.points }
    }
    case 'wall': {
      const parede = mapa.walls.find((w) => w.id === item.id)
      if (parede === undefined) return null
      return { peca: parede.door === null ? 'parede' : 'porta', pontos: [{ x: parede.x1, y: parede.y1 }, { x: parede.x2, y: parede.y2 }] }
    }
    case 'prop': {
      const objeto = mapa.props.find((p) => p.id === item.id)
      if (objeto === undefined) return null
      return { peca: 'objeto', pontos: [{ x: objeto.x, y: objeto.y }, ...propCorners(objeto)] }
    }
    default:
      return null
  }
}

/**
 * A linha do aviso "fora do Chão" para a seleção, ou `null` sem nada a dizer:
 * cena livre, piso sem Chão, seleção de vários itens ou de outro tipo, ou tudo
 * dentro. Ponto no Chão = a ÚLTIMA peça visível que o contém soma; é o sinal
 * de `compileFloor` (negativo dentro), o mesmo motor do contorno que corta a
 * visão do jogador. O Chão é o do piso em edição: o item selecionado está nele.
 */
export function avisoForaDoChao(map: MapData, piso: number, selection: SelectionSet): string | null {
  if (foraDoChaoLivre(map)) return null
  const item = selectionSingle(selection)
  if (item === null) return null
  const mapa = mapaDoPiso(map, piso)
  if (!cenaTemChao(mapa)) return null
  const peca = pontosDaPeca(mapa, item)
  if (peca === null) return null
  const chao = compileFloor(chaoQueLimita(mapa))
  const algumFora = peca.pontos.some((ponto) => chao.sample(ponto.x, ponto.y) > FOLGA_DA_BORDA_DO_CHAO)
  return algumFora ? AVISO_FORA_DO_CHAO[peca.peca] : null
}

/** A cor do disco de um token sem cor própria: a mesma do mapa. */
const COR_DO_TOKEN_PADRAO = `#${TOKEN_COLOR_DEFAULT.toString(16).padStart(6, '0')}`
const MAIS_ACOES = 'Mais ações'
/** A tecla de "Apagar a seleção", com o nome que a tela de atalhos usa (`shortcutSheet.ts`). */
const TECLA_DE_APAGAR = 'Delete'

export interface CabecaDaSelecaoProps {
  identidade: SelectionIdentity
  /** Token selecionado: o retrato na cor dele, com as iniciais, no lugar da medalha. */
  token?: Pick<Token, 'name' | 'color'> | null
  /** Porta selecionada: a medalha mostra a folha, que gira quando ela abre ou fecha. */
  porta?: MedalhaDaPortaProps['porta'] | null
  /** Onde o item está (as salas de uma porta), depois do tipo. */
  onde?: string
  /** Nome acessível (e texto) do Apagar: `deleteLabelFor`. */
  rotuloApagar: string
  onApagar: () => void
  /** Itens do "Mais ações", por assunto. Vazio = o botão não aparece (menu sem ação é controle falso). */
  acoes: readonly SelectionAction[]
  /** Frase no pé do menu, ligada aos itens com `explicadoPelaNota`. */
  notaDasAcoes: string | null
  /**
   * Item que a tecla Delete não apaga (a zona oculta: o "deleteSelected" do
   * mapa atende só a seleção e o pino). O Apagar fica sem o balão "Del" e sem
   * "aria-keyshortcuts", para a cabeça não prometer um atalho que não existe.
   */
  semAtalho?: boolean
  /** A ação de um clique, ao lado do Apagar (o nível da água selecionada). Ausente = só Apagar e "Mais ações". */
  acaoRapida?: AcaoRapida
}

/**
 * CABEÇA DA FICHA da seleção (fatia 8 do design consolidado, o `.cabeca` do
 * protótipo): retrato do token ou medalha de latão com o ícone do tipo, o nome
 * em serifa, o tipo (e onde) embaixo, e à direita Apagar (Del) e "Mais ações",
 * o menu das ações raras de cada tipo ("Levar ao piso", "Endireitar").
 *
 * O nome não é título (`h2`) de propósito: o primeiro título da página
 * continua sendo o do item ("Sala", "Ficha"), que as jornadas leem. A cabeça
 * é a barra das ações (`toolbar`) descrita pelo nome: os botões ficam na
 * ordem do Tab, e as setas continuam sendo atalho do mapa.
 */
export function CabecaDaSelecao({ identidade, token, porta, onde, rotuloApagar, onApagar, acoes, notaDasAcoes, semAtalho = false, acaoRapida }: CabecaDaSelecaoProps) {
  const [menuAberto, setMenuAberto] = useState(false)
  const gatilho = useRef<HTMLButtonElement | null>(null)
  const notaId = useId()
  // Pino e zona oculta têm cabeça própria, fora da seleção do mapa: não têm o que conferir no Chão.
  const daSelecao = identidade.icon !== 'pin' && identidade.icon !== 'zona'
  // Seletor que devolve a frase (texto fixo) ou `null`: primitivo, a cabeça só renderiza quando o aviso muda.
  const avisoDoChao = useMapStore((state) => (daSelecao ? avisoForaDoChao(state.map, state.pisoAtivo, state.selection) : null))
  const nome = identidade.name ?? identidade.type
  const marca =
    token !== undefined && token !== null ? (
      <CabecaRetrato cor={token.color ?? COR_DO_TOKEN_PADRAO} iniciais={iniciaisDaFicha(nome)} />
    ) : (
      <CabecaMedalha>{porta !== undefined && porta !== null ? <MedalhaDaPorta porta={porta} /> : iconeDoTipo(identidade)}</CabecaMedalha>
    )
  return (
    <div className="lb-cabeca-da-selecao">
      <Cabeca
        marca={marca}
        nome={nome}
        tipo={identidade.name === null ? undefined : identidade.type}
        onde={onde === '' ? undefined : onde}
        rotuloDasAcoes="Ações da seleção"
        acoes={
          <>
            {acaoRapida !== undefined && (
              <Balao texto={acaoRapida.detalhe}>
                {(propsDoBalao) => (
                  <Botao tamanho="p" {...propsDoBalao} onClick={acaoRapida.onClick}>
                    {acaoRapida.rotulo}
                  </Botao>
                )}
              </Balao>
            )}
            <Balao texto={rotuloApagar} atalho={semAtalho ? undefined : 'Del'}>
              {(propsDoBalao) => (
                <Botao soIcone aria-label={rotuloApagar} aria-keyshortcuts={semAtalho ? undefined : TECLA_DE_APAGAR} {...propsDoBalao} onClick={onApagar}>
                  <IconeDoLivro nome="lixo" />
                  {/* O texto do botão, para quem lê pelo texto (`toHaveText`); a vista tem só o ícone. */}
                  <span className="gr-sr">{rotuloApagar}</span>
                </Botao>
              )}
            </Balao>
            {acoes.length > 0 && (
              <Balao texto={MAIS_ACOES}>
                {(propsDoBalao) => (
                  <Botao
                    soIcone
                    aria-label={MAIS_ACOES}
                    aria-haspopup="menu"
                    aria-expanded={menuAberto}
                    {...propsDoBalao}
                    ref={(no) => {
                      propsDoBalao.ref(no)
                      gatilho.current = no
                    }}
                    onClick={() => setMenuAberto((aberto) => !aberto)}
                  >
                    <IconeDoLivro nome="reticencias" />
                  </Botao>
                )}
              </Balao>
            )}
          </>
        }
      />
      {avisoDoChao !== null && <p className="gr-nota">{avisoDoChao}</p>}
      {acoes.length > 0 && (
        <Pop aberto={menuAberto} gatilho={gatilho} onFechar={() => setMenuAberto(false)} rotulo={MAIS_ACOES}>
          {acoes.map((acao, indice) => (
            <Fragment key={acao.label}>
              {indice > 0 && acoes[indice - 1]?.grupo !== acao.grupo && <MenuSeparador />}
              <MenuItem
                icone={acao.icone === undefined ? undefined : <IconeDoLivro nome={acao.icone} />}
                atalho={acao.atalho}
                detalhe={acao.disabledReason ?? acao.detalhe}
                disabled={acao.disabledReason !== undefined}
                descritoPor={acao.explicadoPelaNota === true && notaDasAcoes !== null ? notaId : undefined}
                onClick={acao.onSelect}
              >
                {acao.label}
              </MenuItem>
            </Fragment>
          ))}
          {notaDasAcoes !== null && <MenuNota id={notaId}>{notaDasAcoes}</MenuNota>}
        </Pop>
      )}
    </div>
  )
}

/** O desenho da medalha: o mesmo do botão da ferramenta que cria a coisa (do móvel, o da setinha). */
function iconeDoTipo(identidade: SelectionIdentity): ReactElement {
  switch (identidade.icon) {
    case 'room':
      return <RoomIcon />
    case 'region':
      return <RegionIcon />
    case 'token':
      return <TokenIcon />
    case 'wall':
      return <WallIcon />
    case 'door':
      return <DoorIcon />
    case 'light':
      return <LightIcon />
    case 'stair':
      return <StairIcon />
    case 'prop':
      return <PropIcon />
    case 'mobilia':
      return <MobiliaIcon tipo={identidade.mobilia} />
    case 'text':
      return <TextIcon />
    case 'drawing':
      return <BrushIcon />
    case 'floor':
      return <FloorIcon />
    case 'carimbo':
      return <CarimbosIcon />
    case 'pin':
      return <IconeDoLivro nome={ICONE_DO_PINO[identidade.pinKind]} />
    case 'zona':
      return <ConcealZoneIcon />
    case 'agua':
      return <AguaIcon />
    case 'barranco':
      return <BarrancoIcon />
    case 'abismo':
      return <AbismoIcon />
    case 'trilhos':
      return <TrilhosIcon />
    case 'several':
      return <VariosIcon />
  }
}

/** Vários itens: duas folhas, uma atrás da outra (traço da família de `icons.tsx`). */
function VariosIcon(): ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="4" y="8.5" width="11.5" height="11.5" rx="1.5" />
      <path d="M8.5 8.5V5.5c0-.6.4-1 1-1h9c.6 0 1 .4 1 1v9c0 .6-.4 1-1 1h-3" />
    </svg>
  )
}
