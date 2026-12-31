/**
 * Pinos do mapa (criar, pôr, mudar, arrastar e tirar) e as zonas ocultas que
 * o mestre desenha (criar do rascunho, pôr, mudar e tirar).
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, ConcealZone, Pin, PinIcon, PinKind } from '../../types/map'
import type { Point } from '../../pixi/world'
import { sameDestination, sameExits } from '../pinTravel'
import { minigamePadrao, passageOf, sameMinigame } from '../pins'
import { sameLock } from '../pinLock'
import { samePinPass } from '../pinPass'
import { sameColecao } from '../colecao'
import { sameLoja } from '../loja'
import { sameTransicao } from '../../transicoes/catalogo'
import { sameCenario } from '../../cenario/catalogo'

/**
 * Pino novo no ponto clicado, sem descrição e sem imagem — o painel completa
 * depois. `icon` é opcional e o padrão é a AUSÊNCIA: quem não escolhe símbolo
 * crava o pino de hoje, com o glifo de `kind`. O MINIGAME nasce com o desafio
 * do protótipo (cópia de `MINIGAME_PADRAO`): sem ele, o pino não teria o que
 * propor ao jogador.
 */
export function buildPin(id: string, point: Point, kind: PinKind, icon?: PinIcon): Pin {
  const base: Pin = { id, x: point.x, y: point.y, kind, description: '', image: null }
  const pin = kind === 'minigame' ? { ...base, minigame: minigamePadrao() } : base
  return icon === undefined ? pin : { ...pin, icon }
}

export function addPin(map: MapData, pin: Pin): MapData {
  return { ...map, pins: [...map.pins, pin] }
}

/**
 * Tipo, símbolo, forma (com ou sem haste), descrição, nota do mestre, imagem,
 * trava e destino (pino de viagem) do pino.
 * Id inexistente ou nada mudando devolve o mesmo `map`.
 */
export function updatePin(
  map: MapData,
  id: string,
  patch: Partial<Pick<Pin, 'kind' | 'vitrine' | 'icon' | 'semHaste' | 'cor' | 'escala' | 'description' | 'nome' | 'image' | 'locked' | 'destino' | 'passagem' | 'passe' | 'mudo' | 'motivo' | 'rotulo' | 'saidas' | 'item' | 'abreCom' | 'presoA' | 'portaLigada' | 'aguaLigada' | 'mudaOMundo' | 'minigame' | 'marco' | 'lerDePerto' | 'segredo' | 'colecao' | 'loja' | 'daVista' | 'transicao' | 'cenario' | 'estilo' | 'regra' | 'mesa'>>,
): MapData {
  const pin = map.pins.find((p) => p.id === id)
  if (!pin) return map
  const next = { ...pin, ...patch }
  // ITEM PEGÁVEL: ligar, renomear ou trocar "pega sem pedir" é mudança;
  // desligar um item que nunca existiu não é.
  const sameItem = next.item?.nome === pin.item?.nome && next.item?.livre === pin.item?.livre
  // `locked` por veracidade, não por igualdade estrita: `undefined` === false é
  // o contrato de compatibilidade do schema (types/map.ts), e `false !== undefined`
  // faria destravar um pino nunca travado empurrar uma entrada de undo vazia.
  if (
    next.kind === pin.kind &&
    // `icon` também é opcional: `undefined` é "sem símbolo", e tirar o símbolo
    // de um pino que nunca teve não pode empurrar entrada vazia no histórico.
    next.icon === pin.icon &&
    // Sem haste: opcional, só `true` liga. Desligar o que nunca foi ligado
    // (`undefined` sobre ausente) não é mudança.
    next.semHaste === pin.semHaste &&
    // Cor e tamanho (fatia 14): opcionais; voltar ao padrão o que já era padrão não é mudança.
    next.cor === pin.cor &&
    next.escala === pin.escala &&
    next.description === pin.description &&
    // Nome só do mestre: opcional, `undefined` = sem nome.
    next.nome === pin.nome &&
    // Nota do mestre é opcional: `undefined` === '' (sem nota). Apagar a nota
    // de um pino que nunca teve não empurra entrada vazia no histórico.
    next.image === pin.image &&
    !!next.locked === !!pin.locked &&
    // Marco e "ler só de perto": opcionais também — desligar o que nunca foi
    // ligado (`undefined` sobre ausente) não é mudança.
    next.marco === pin.marco &&
    next.lerDePerto === pin.lerDePerto &&
    // Mesma regra: desligar um pino que nunca foi ligado não é mudança.
    sameDestination(next.destino, pin.destino) &&
    // Encruzilhada: acrescentar, desligar ou renomear uma saída é mudança;
    // escrever de novo o mesmo nome não é.
    sameExits(next, pin) &&
    // E aqui também: `undefined` === 'pede'. Escolher "Pede ao mestre" num
    // pino que nunca teve modo não empurra entrada vazia no histórico.
    passageOf(next) === passageOf(pin) &&
    // Preso à ficha: soltar um pino que nunca foi preso não é mudança.
    next.presoA === pin.presoA &&
    // Alavanca: desligar uma alavanca que nunca foi ligada não é mudança.
    next.portaLigada === pin.portaLigada &&
    // Alavanca ligada a uma água (08/12/2026): a mesma regra.
    next.aguaLigada === pin.aguaLigada &&
    // O MUNDO QUE MUDA (ideia 8): por valor, como o minigame; tirar de quem nunca teve não é mudança.
    JSON.stringify(next.mudaOMundo) === JSON.stringify(pin.mudaOMundo) &&
    // Minigame: por valor — o painel grava um objeto novo a cada mudança, e
    // gravar o mesmo desafio de novo não é mudança.
    sameMinigame(next.minigame, pin.minigame) &&
    sameItem &&
    // CHAVE ABRE PORTA: `undefined` === sem chave; apagar um campo vazio não é mudança.
    next.abreCom === pin.abreCom &&
    // "Aceita tentativas" do trancado: só `true` é mudo, ausente é aceita.
    (next.mudo === true) === (pin.mudo === true) &&
    // Fechadura com segredo: gravar a mesma combinação de novo não é mudança.
    sameLock(next.segredo, pin.segredo) &&
    // Motivo do bloqueio: `undefined` é "Está trancada". Tirar o motivo de
    // quem nunca teve não é mudança; trocar "Desabou" por "Alagada" é.
    next.motivo === pin.motivo &&
    // PASSE: trocar o item ou marcar/desmarcar uma ficha é mudança; gravar o
    // mesmo passe (ou apagar um que nunca existiu) não é.
    samePinPass(next.passe, pin.passe) &&
    // Coleção de pistas: gravar a mesma peça de novo não é mudança.
    sameColecao(next.colecao, pin.colecao) &&
    // LOJA COM PREÇOS: gravar a mesma lista de novo, ou tirar a loja de um
    // pino que nunca teve, não é mudança.
    sameLoja(next.loja, pin.loja) &&
    // A VITRINE: por valor, como o minigame; tirar de quem nunca teve não é mudança.
    JSON.stringify(next.vitrine) === JSON.stringify(pin.vitrine) &&
    // "Dá vista": ausente é "não dá vista", e desligar o que nunca foi ligado não é mudança.
    next.daVista === pin.daVista &&
    // Transição especial: tirar de quem nunca teve, ou gravar a mesma de novo, não é mudança.
    sameTransicao(next.transicao, pin.transicao) &&
    // Animação do cenário: gravar a mesma de novo, ou tirar de quem nunca teve, não é mudança.
    sameCenario(next.cenario, pin.cenario) &&
    // O PINO DE INTENÇÃO: a cara, as frases e o andamento, por valor.
    JSON.stringify([next.estilo, next.regra, next.mesa]) === JSON.stringify([pin.estilo, pin.regra, pin.mesa])
  ) {
    return map
  }
  return { ...map, pins: map.pins.map((p) => (p.id === id ? next : p)) }
}

/**
 * Posição do pino durante o arrasto do mestre. Sem snap de propósito: o pino é
 * anotação e fica ONDE o mestre soltou, a mesma regra de `buildPin`.
 *
 * Não checa `locked` aqui — quem decide se o gesto começa é o `pointerdown` de
 * `pixi/PixiCanvas.tsx`, do mesmo jeito que o arrasto de Token faz com
 * `canInteract`. Id inexistente ou posição igual devolve o mesmo `map`, para o
 * `set` da store nem acontecer (dezenas de pointermove por gesto).
 */
export function setPinPosition(map: MapData, id: string, x: number, y: number): MapData {
  const pin = map.pins.find((p) => p.id === id)
  if (!pin || (pin.x === x && pin.y === y)) return map
  return { ...map, pins: map.pins.map((p) => (p.id === id ? { ...p, x, y } : p)) }
}

export function removePin(map: MapData, id: string): MapData {
  if (!map.pins.some((p) => p.id === id)) return map
  return { ...map, pins: map.pins.filter((p) => p.id !== id) }
}

/** Nome padrão da zona nova. */
export const DEFAULT_CONCEAL_ZONE_NAME = 'Zona oculta'

/** Zona retangular a partir de dois cantos quaisquer do arrasto (ordem horária a partir do canto de cima à esquerda). */
export function buildConcealZoneFromDraft(id: string, start: Point, end: Point, name: string = DEFAULT_CONCEAL_ZONE_NAME): ConcealZone {
  const minX = Math.min(start.x, end.x)
  const maxX = Math.max(start.x, end.x)
  const minY = Math.min(start.y, end.y)
  const maxY = Math.max(start.y, end.y)
  return {
    id,
    name,
    revealed: false,
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
  }
}

export function addConcealZone(map: MapData, zone: ConcealZone): MapData {
  return { ...map, concealZones: [...map.concealZones, zone] }
}

/** Nome e "Revelar para jogadores". Id inexistente ou nada mudando devolve o mesmo `map`. */
export function updateConcealZone(map: MapData, id: string, patch: Partial<Pick<ConcealZone, 'name' | 'revealed'>>): MapData {
  const zone = map.concealZones.find((z) => z.id === id)
  if (!zone) return map
  const next = { ...zone, ...patch }
  if (next.name === zone.name && next.revealed === zone.revealed) return map
  return { ...map, concealZones: map.concealZones.map((z) => (z.id === id ? next : z)) }
}

export function removeConcealZone(map: MapData, id: string): MapData {
  if (!map.concealZones.some((z) => z.id === id)) return map
  return { ...map, concealZones: map.concealZones.filter((z) => z.id !== id) }
}
