/**
 * MEMÓRIA DA PLANTA: o que o jogador lembra do mapa (portas, paredes, objetos já vistos) e como o lembrado volta no recorte.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { OQueEDoTerreno, PlanMemory } from './tiposDaVista'

export function emptyPlanMemory(): PlanMemory {
  return { walls: new Map(), floor: new Map(), regions: new Map(), drawings: new Map(), markers: new Map(), lines: new Map(), stairs: new Map(), pins: new Map() }
}

/** O que a planta guarda do mapa inteiro, e não do que saiu: vai junto quando ela é refeita pelo que saiu. */
export const oDoTerreno = ({ aguas, terreno, ruas, estilo }: PlanMemory): OQueEDoTerreno => ({ ...(aguas === undefined ? {} : { aguas }), ...(terreno === undefined ? {} : { terreno }), ...(ruas === undefined ? {} : { ruas }), ...(estilo === undefined ? {} : { estilo }) })

export function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

/** Só os itens de `all` cujo id saiu em `sent`, na versão ORIGINAL (a do mapa, não a recortada). */
export function keepSent<T extends { id: string }>(all: ReadonlyMap<string, T>, sent: readonly { id: string }[]): Map<string, T> {
  const ids = new Set(sent.map((item) => item.id))
  return new Map([...all].filter(([id]) => ids.has(id)))
}

/** De onde veio a versão que sai: a vista agora, a lembrada, ou a nunca vista (planta fora da memória). */
type RecallSource = 'agora' | 'lembrado' | 'nunca-visto'

export interface RecallRules<T> {
  /**
   * O mestre deixa o jogador receber o item (não está oculto nem secreto).
   * Vale para a versão atual E para a lembrada: a memória nunca devolve o que o
   * mestre esconde. A lembrança de item escondido fica guardada SEM sair
   * (desfeito o oculto, volta a versão que ele viu), a menos que o jogador veja o
   * lugar enquanto está escondido: aí ele viu o lugar sem o item e esquece.
   */
  allowed: (item: T) => boolean
  /**
   * A camada do item está à mostra (`hiddenLayers`). Camada escondida não sai,
   * mas NÃO apaga a memória: é um interruptor do mapa inteiro, e religá-lo não
   * pode deixar o explorado de todo jogador vazio.
   */
  shown: (item: T) => boolean
  /**
   * O lugar do item permite mandá-lo (sala secreta, teto fechado, zona oculta).
   * Lugar escondido não apaga a memória: ligar e desligar uma zona longe do
   * jogador não pode deixar buraco sem chão nem sala no explorado dele.
   */
  placeOk: (item: T) => boolean
  /** O item está na visão ATUAL do jogador. */
  seenNow: (item: T) => boolean
  /** Item que o jogador nunca viu (ou esqueceu) ainda sai. */
  unseenOk: (item: T) => boolean
  /**
   * A versão que o jogador recebe da peça à vista que o mestre mexeu: a parte que mudou longe do olhar dele segue como ele a viu
   * (`mudouAVista.ts`). Ausente = a de agora: basta ver a peça.
   */
  comoElaVe?: (era: T, eh: T) => T
}

interface Recalled<T> {
  items: { item: T; source: RecallSource }[]
  plan: Map<string, T>
}

/**
 * Escolhe, item a item, a versão que o jogador recebe.
 *
 * `all`: a lista do mapa do mestre. Item que o mestre esconde agora
 * (`rules.allowed` ou `rules.placeOk` falso) não sai: o jogador não recebe nem
 * a versão que viu antes, mas ela fica na memória. Saem na ordem do mapa; o
 * apagado que ele lembra, logo depois do vizinho que tinha antes (`ordemComOsApagados`).
 *
 * Sem `memory` (quem não guarda memória por jogador), o explorado mostra o
 * presente: é a regra antiga, e `unseenOk` é que decide.
 */
export function recallItems<T extends { id: string }>(
  all: readonly T[],
  memory: ReadonlyMap<string, T> | undefined,
  rules: RecallRules<T>,
): Recalled<T> {
  const items: { item: T; source: RecallSource }[] = []
  const plan = new Map<string, T>()
  for (const current of all) {
    const remembered = memory?.get(current.id)
    const allowedNow = rules.allowed(current)
    if (allowedNow && !rules.shown(current)) {
      if (remembered !== undefined) plan.set(current.id, remembered)
      continue
    }
    const mexida =
      allowedNow && remembered !== undefined && remembered !== current && rules.comoElaVe !== undefined &&
      rules.allowed(remembered) && rules.shown(remembered) && rules.placeOk(remembered) && (rules.seenNow(current) || rules.seenNow(remembered))
        ? rules.comoElaVe(remembered, current)
        : current
    if (mexida !== current) {
      // Ela está vendo a peça: só a mudança de lugar é que não.
      items.push({ item: mexida, source: 'agora' })
      plan.set(current.id, mexida)
      continue
    }
    if (allowedNow && rules.placeOk(current) && rules.seenNow(current)) {
      items.push({ item: current, source: 'agora' })
      plan.set(current.id, current)
      continue
    }
    // O lugar lembrado está à vista e o item não está lá como era: ele vê que mudou e esquece.
    if (remembered !== undefined && rules.allowed(remembered) && rules.shown(remembered) && !rules.seenNow(remembered)) {
      if (allowedNow && rules.placeOk(remembered)) {
        items.push({ item: remembered, source: 'lembrado' })
        plan.set(current.id, remembered)
        continue
      }
      // O mestre esconde agora o item ou o lugar lembrado (oculto, secreto, zona,
      // sala secreta, teto): não sai, mas a lembrança fica para quando ele desfizer.
      plan.set(current.id, remembered)
    }
    if (allowedNow && rules.placeOk(current) && rules.unseenOk(current)) items.push({ item: current, source: 'nunca-visto' })
  }
  if (memory === undefined) return { items, plan }
  const present = new Set(all.map((item) => item.id))
  const apagados = new Set<string>()
  // Apagado pelo mestre depois que o jogador viu: continua na memória até ele ver o lugar vazio.
  for (const [id, remembered] of memory) {
    if (present.has(id) || !rules.allowed(remembered)) continue
    if (!rules.shown(remembered)) {
      plan.set(id, remembered)
      apagados.add(id)
      continue
    }
    if (rules.seenNow(remembered)) continue
    apagados.add(id)
    // Lugar escondido agora (zona, sala secreta, teto): guarda sem mandar.
    if (rules.placeOk(remembered)) items.push({ item: remembered, source: 'lembrado' })
    plan.set(id, remembered)
  }
  if (apagados.size === 0) return { items, plan }
  // O lugar dele na ordem é parte do que ela viu: no fim da lista, ele passaria para cima do que o cobria.
  const ordem = ordemComOsApagados(all.map((item) => item.id), [...memory.keys()], (id) => apagados.has(id))
  const daLista = new Map(items.map((entrada) => [entrada.item.id, entrada]))
  const planoEmOrdem = new Map<string, T>()
  for (const id of ordem) {
    const item = plan.get(id)
    if (item !== undefined) planoEmOrdem.set(id, item)
  }
  return { items: ordem.flatMap((id) => daLista.get(id) ?? []), plan: planoEmOrdem }
}

/** A lembrança de `antiga` vale; `nova` só acrescenta o que ela não tem. */
export function somadas<T>(antiga: ReadonlyMap<string, T>, nova: ReadonlyMap<string, T>): Map<string, T> {
  return new Map([...antiga, ...[...nova].filter(([id]) => !antiga.has(id))])
}

/** A ordem de agora com cada apagado que ela lembra (`fica`) logo depois do vizinho que o antecedia. */
export function ordemComOsApagados(agora: readonly string[], antes: readonly string[], fica: (id: string) => boolean): string[] {
  const presentes = new Set(agora)
  const depoisDe = new Map<string, string[]>()
  const naFrente: string[] = []
  let lugar = naFrente
  for (const id of antes) {
    if (presentes.has(id)) {
      lugar = depoisDe.get(id) ?? []
      depoisDe.set(id, lugar)
    } else if (fica(id)) lugar.push(id)
  }
  return [...naFrente, ...agora.flatMap((id) => [id, ...(depoisDe.get(id) ?? [])])]
}

/**
 * MEMÓRIA SEM SPOILER na SAÍDA. Com memória da planta (`memoryMode`), cada item
 * sai na versão que `recallItems` escolheu — a vista agora, a lembrada, ou a
 * nunca vista que `unseenOk` deixa — e NÃO sai se ela não escolheu nenhuma; o
 * apagado que ele ainda lembra entra no lugar que tinha. `alsoCurrent`: item que a regra
 * do tipo manda por outro caminho (marco, escada, cômodo lembrado, chão
 * recortado pelo pincel) sai na versão de agora. Sem memória, a lista do mapa.
 */
export function recalledList<T extends { id: string }>(
  all: readonly T[],
  recalled: Recalled<T>,
  memoryMode: boolean,
  alsoCurrent: (item: T) => boolean = () => false,
): T[] {
  if (!memoryMode) return [...all]
  const byId = new Map(recalled.items.map(({ item }) => [item.id, item]))
  const present = new Set(all.map((item) => item.id))
  const deAgora = all.flatMap((current) => {
    const version = byId.get(current.id)
    if (version !== undefined) return [version]
    return alsoCurrent(current) ? [current] : []
  })
  if (recalled.items.every(({ item }) => present.has(item.id))) return deAgora
  const saida = new Map(deAgora.map((item) => [item.id, item]))
  return ordemComOsApagados([...saida.keys()], recalled.items.map(({ item }) => item.id), () => true).flatMap((id) => saida.get(id) ?? byId.get(id) ?? [])
}
