/**
 * TELA ENVIADA: a última tela de cada conexão (`SentView`), as entradas do
 * último recorte de cada jogador (`ViewInputs`) e as comparações que decidem
 * se o broadcast refaz o recorte, manda `patch` ou a tela inteira. Saiu de
 * hostSession.ts sem mudar nada.
 */
import type { LeitorDoPreludio } from '../regras/reveladoNoPino'
import type { DoorState, MapData, Wall } from '../types/map'
import { casasMenos, encodeExploration, mesmasCasas, noFormatoAntigo, type Casas, type Exploration, type ExploredEmBlocos, type ExploredWire, type MemoryRing } from '../lib/exploration'
import { comOVaoQueSaiu, paredesQueSairam, type PlanMemory } from '../lib/fogFilter'
import { paredeInteira } from '../lib/nevoa/ateOndeConhece'
import { semPortaSecretaNaCurva } from '../lib/nevoa/curvaDaPortaSecreta'
import { cacheDoRecorte } from '../lib/cacheDoRecorte'
import type { CabineDeTransporte } from '../lib/cabine'
import { mesmasFormasVisiveis, type FormasVisiveis } from '../lib/mudarFicha'
import { mesmasPastilhas, type PastilhasDasFichas } from '../lib/condicoes/pastilhas'
import { mesmasAurasDasFormas } from '../lib/batalha/transformacao'
import type { TipoDeAura } from '../lib/auras'
import { NENHUMA_AGUA } from '../lib/nevoa/aguaLembrada'
import { ficaNaLembranca } from '../lib/nevoa/moveisLembrados'
import { pecasQueSairam } from '../lib/nevoa/ruaEmTrechos'
import type { HostMessage } from './protocol'
import type { PlayerViewContent } from './viewPatch'
import type { PlayerMemory } from './memoriaNoHost'
import type { Figurante } from '../lib/vida/tipos'
import type { ConeDaFicha } from '../lib/vida/cones'
import type { AvisosDaCena } from '../lib/vida/tiro'
import type { FurtividadeNoFio } from '../regras/vida/furtividade'
import type { MarcaDeRastro } from '../types/mapa/rastros'
import type { ViagemDaCena } from '../regras/veiculo/viagem'
import { luzParaComparar } from '../regras/luz/passagem'

/**
 * Com o que o último recorte de um jogador foi feito. Igual no broadcast
 * seguinte = o recorte sairia igual: o host não refiltra nem reenvia. Os mapas
 * são comparados por REFERÊNCIA — as stores do mestre (mapStore e o cache da
 * aventura) nunca editam um `MapData` no lugar, então mapa que mudou é outro
 * objeto. `epoch` cobre o que é da sessão e vale para todos ("Quem vê").
 */
export interface ViewInputs {
  map: MapData
  /** Mapas das OUTRAS cenas onde ele tem ficha (a lista "minhas fichas em outras cenas"). */
  elsewhere: MapData[]
  owned: string
  radius: number
  epoch: number
  /**
   * CABINE DE TRANSPORTE: as cabines da aventura (por referência) e as que
   * outro jogador ocupa, vistas por ele. Mudam o "aqui/longe/ocupada" da
   * parada no recorte sem mudar o mapa.
   */
  cabines: readonly CabineDeTransporte[] | undefined
  ocupadas: string
  /**
   * MUDAR FICHA: a imagem da forma de cada token da cena (`formasDoMapa`). Vem
   * da ficha de personagem, não do mapa: trocar a imagem do cartão muda o
   * recorte sem o mapa mudar. Comparada por conteúdo (`mesmasFormasVisiveis`).
   */
  formas: FormasVisiveis | undefined
  /**
   * CONDIÇÕES NA FICHA (E4a): as pastilhas de cada token cuja ficha de
   * personagem tem condição (`pastilhasDoMapa`). Vêm da ficha, não do mapa: pôr
   * condição muda o recorte sem o mapa mudar. Comparadas por conteúdo (`mesmasPastilhas`).
   */
  pastilhas: PastilhasDasFichas | undefined
  /**
   * Transformações (M4, D8): a aura da forma ligada de cada token da cena (`aurasDoMapa`). Vem da ficha, não do mapa:
   * ligar a forma muda o recorte sem o mapa mudar. Comparada por conteúdo (`mesmasAurasDasFormas`).
   */
  auras: ReadonlyMap<string, TipoDeAura> | undefined
  /** PRELÚDIO: o que ela pode ler, por referência (`PreludioDaMesa.leitorDe`): revelar ou ocultar muda o recorte sem o mapa mudar. */
  preludio?: LeitorDoPreludio
  /**
   * GENTE DE FUNDO (R0.2a): os figurantes da cena dele, por referência, só se ele lê a vida (`genteQueSegue`,
   * `net/vidaNoHost.ts`). A gente anda sem o mapa mudar; ausente = o passo dela não refaz este recorte.
   */
  gente?: readonly Figurante[]
  /** R0.3: os cones da cena dele, por referência, só se ele lê a vida (`avisosQueSeguem`, `net/vidaNoHost.ts`). */
  conesDaVida?: readonly ConeDaFicha[]
  /** R0.3: as marcas e as ondas no ar na cena dele, por referência, só se ele lê a vida. */
  avisosDaVida?: AvisosDaCena
  /** 23/12/2026: a furtividade da ficha DELE, por referência, só se ele lê a vida: o anel cresce sem o mapa mudar. */
  furtiva?: FurtividadeNoFio
  /** RASTROS: as marcas da cena dele, por referência, só se ele as lê (`rastrosQueSeguem`, `net/rastrosNoHost.ts`). */
  rastros?: readonly MarcaDeRastro[]
  /** A VIAGEM: o que a cena dele sente, por referência (`stores/viagemStore.ts` só troca o que mudou): o veículo parte e para sem o mapa mudar. */
  viagem?: ViagemDaCena
}

export function sameViewInputs(a: ViewInputs, b: ViewInputs): boolean {
  return (
    a.map === b.map &&
    a.gente === b.gente &&
    a.conesDaVida === b.conesDaVida &&
    a.avisosDaVida === b.avisosDaVida &&
    a.furtiva === b.furtiva &&
    a.rastros === b.rastros &&
    a.viagem === b.viagem &&
    a.owned === b.owned &&
    a.radius === b.radius &&
    a.epoch === b.epoch &&
    a.cabines === b.cabines &&
    a.ocupadas === b.ocupadas &&
    a.preludio === b.preludio &&
    mesmasFormasVisiveis(a.formas, b.formas) &&
    mesmasPastilhas(a.pastilhas, b.pastilhas) &&
    mesmasAurasDasFormas(a.auras, b.auras) &&
    a.elsewhere.length === b.elsewhere.length &&
    a.elsewhere.every((map, i) => map === b.elsewhere[i])
  )
}

/** O explorado `exp` continua igual às casas e aos contornos guardados antes de uma soma nele. */
export function sameExploration(exp: Exploration, casasBefore: Casas, ringsBefore: readonly MemoryRing[]): boolean {
  return (
    mesmasCasas(exp.blocos, casasBefore) &&
    exp.rings.length === ringsBefore.length &&
    exp.rings.every((ring, i) => ring === ringsBefore[i])
  )
}

/**
 * A última tela que uma CONEXÃO recebeu, e de quais entradas ela saiu. É o que
 * deixa o broadcast mandar só o que mudou: o mapa da cena (referência — o
 * `mapStore` e o cache da aventura trocam o objeto a cada edição, nunca o
 * alteram no lugar), o raio, a posse e a memória do jogador.
 */
export interface SentView {
  playerId: string
  /** Mapa da cena de onde a tela saiu; `null` = a espera (sem cena). */
  map: MapData | null
  radius: number
  ownershipRev: number
  memory: PlayerMemory | undefined
  /** CABINE DE TRANSPORTE: as mesmas entradas de `ViewInputs.cabines`/`ocupadas`. */
  cabines: readonly CabineDeTransporte[] | undefined
  ocupadas: string
  /** O que a conexão tem na tela; `null` = a espera. É de onde sai o próximo `patch`. */
  view: PlayerViewContent | null
  /**
   * Os campos do snapshot que o `patch` NÃO leva (batalha, perigo,
   * lugares…), em JSON; `null` = a espera. Mudou algum: vai o
   * snapshot inteiro, senão o jogador ficaria com o de antes.
   */
  extras: string | null
  /** `rev` da última tela que a conexão recebeu: a `base` do próximo `patch`. */
  rev: number
  /**
   * Caracteres do JSON da última tela INTEIRA que a conexão recebeu (0 = não
   * medida: espera, ou conexão que não aplica `patch`). Decide se vale
   * mandar `patch` (`PATCH_MIN_SNAPSHOT_LENGTH`).
   */
  snapshotLength: number
  /**
   * O último recálculo, com estas MESMAS entradas, repetiu a tela e deixou a
   * memória como estava: recalcular de novo daria o mesmo, e o recorte pode
   * ser pulado. O primeiro recálculo depois de uma mudança nunca é estável — a
   * marcação do explorado pode mostrar mais no seguinte.
   */
  stable: boolean
  /**
   * As entradas de `lastViews` (`ViewInputs`: `viewEpoch` do "Quem vê", da
   * espera e do kick, mapas das outras cenas onde ele tem ficha); `null` = a
   * espera. Sem elas, o atalho do `stable` pularia o que só sobe o epoch.
   */
  inputs: ViewInputs | null
  /** Vez da iniciativa, hora do relógio e fator de visão, em JSON: entram na tela sem mudar o mapa. */
  session: string
}

export type SnapshotMessage = Extract<HostMessage, { type: 'snapshot' }>

/**
 * A tela montada, ainda sem o `rev`: o número é de cada conexão e só vai na hora do envio
 * (`sessao/revPorConexao.ts`, R0.2b). `snapshotFor` e `tableView` devolvem esta.
 */
export type TelaSemRev = Omit<SnapshotMessage, 'rev'>
/** A tela montada para quem não está em cena: a espera, que não leva `rev`. */
export type EsperaDaTela = Extract<HostMessage, { type: 'lobby.waiting' }>
export type TelaMontada = TelaSemRev | EsperaDaTela

/** A espera de quem não tem cena; com o motivo, quando é o mestre que está sem mapa. */
export function esperaDoMundo(world: { semMapa?: true }): EsperaDaTela {
  return world.semMapa === true ? { type: 'lobby.waiting', motivo: 'sem-mapa' } : { type: 'lobby.waiting' }
}

/** O que sai na tela do jogador, sem o `rev` (que é de cada conexão e sobe a cada envio a ela). */
export function contentOf(msg: TelaSemRev): PlayerViewContent {
  // GRUPO: muda quando um colega cruza a metade do raio ou a borda da visão; nos extras, era a causa das 51 telas inteiras em 140 passos.
  // Caça 12/11 (O2): as portas por atravessar mudam a cada passo na cidade; nos extras, cada passo ia inteiro (~300 kB).
  // QUEDA DO ALCANCE (peça D das sombras): os olhares mudam a cada passo, como a visão; vão no patch junto dela.
  const tela: PlayerViewContent = { map: msg.map, vision: msg.vision, explored: msg.explored, ownTokens: msg.ownTokens, concealed: msg.concealed, partyTokens: msg.partyTokens ?? [], porAtravessar: msg.porAtravessar ?? [], olhares: msg.olhares ?? [] }
  // CEGUEIRA: as ondas andam com quem é sentido, a cada passo; vão no patch como os olhares. Sem onda, a tela é a de antes.
  if (msg.ondas !== undefined) tela.ondas = msg.ondas
  // TERRENO ALTO: no patch, não nos extras — o passo de uma ficha do piso de baixo ia como a tela inteira, com as fotos.
  if (msg.alto !== undefined) tela.alto = msg.alto
  // MODO BATALHA (análise 18/11, 2.2): o caminho andado muda a cada passo em batalha; nos extras, cada passo ia como a tela inteira.
  if (msg.caminhos !== undefined) tela.caminhos = msg.caminhos
  // GENTE DE FUNDO (R0.2a): anda a cada tique da vida; nos extras, cada passo da gente iria como a tela inteira.
  if (msg.vida !== undefined) tela.vida = msg.vida
  // RASTROS: mudam a cada passo de quem anda; nos extras, cada passo iria como a tela inteira.
  if (msg.rastros !== undefined) tela.rastros = msg.rastros
  return tela
}

/**
 * O resto do snapshot (fora `contentOf`, `type` e `rev`), em JSON: batalha,
 * perigo, andares, relógio… O `patch` não leva nada disto — o jogador mantém
 * o que já tinha —, então mudou, vai inteiro. As portas por atravessar e o grupo vão no patch (`contentOf`).
 */
export function extrasOf(msg: TelaSemRev): string {
  const rest: Partial<SnapshotMessage> = { ...msg }
  delete rest.type
  delete rest.rev
  delete rest.map
  delete rest.vision
  delete rest.explored
  delete rest.ownTokens
  delete rest.concealed
  delete rest.partyTokens
  delete rest.porAtravessar
  delete rest.olhares
  delete rest.ondas
  delete rest.alto
  delete rest.caminhos
  delete rest.vida
  delete rest.rastros
  // A PASSAGEM DA LUZ (22/12/2026): o andamento muda a cada pergunta e a página anda sozinha; comparar por ele reenviaria sempre.
  if (rest.luz !== undefined) rest.luz = luzParaComparar(rest.luz)
  if (rest.andares !== undefined) rest.andares = { ...rest.andares, outros: rest.andares.outros.map((andar) => ({ ...andar, explored: exploradoParaComparar(andar.explored) })) }
  return JSON.stringify(rest)
}

/**
 * O explorado de outro andar, igual nos dois formatos quando eles dizem o mesmo: a tela da entrada sai no antigo, e sem isto a primeira
 * mudança mandaria a tela inteira de novo. No mapa grande o antigo diz menos, e aí a tela inteira é a que leva o que faltou.
 */
function exploradoParaComparar(wire: ExploredWire): ExploredWire {
  const antigo = noFormatoAntigo(wire)
  return antigo.cell === wire.cell ? antigo : wire
}

/** Mesmas entradas, item a item (a planta lembrada guarda o objeto do mapa, não cópia). */
export function samePlan(a: PlanMemory, b: PlanMemory): boolean {
  const keys = ['walls', 'floor', 'regions', 'drawings', 'markers', 'lines', 'stairs', 'pins'] as const // chaves de PlanMemory, conferidas pelo tsc
  return keys.every((key) => {
    const left: ReadonlyMap<string, unknown> = a[key]
    const right: ReadonlyMap<string, unknown> = b[key]
    if (left.size !== right.size) return false
    for (const [id, item] of left) if (right.get(id) !== item) return false
    return true
  }) && mesmosOpcionais(a.construcoes, b.construcoes) && mesmosOpcionais(a.casas, b.casas) && mesmosOpcionais(a.quintal, b.quintal) && a.caverna?.blocos === b.caverna?.blocos && a.caverna?.cara === b.caverna?.cara && a.relevo?.blocos === b.relevo?.blocos && a.relevo?.cara === b.relevo?.cara && (a.aguas ?? NENHUMA_AGUA) === (b.aguas ?? NENHUMA_AGUA) && a.terreno === b.terreno && a.ruas === b.ruas && a.estilo === b.estilo
}

/** Os campos opcionais da planta (construções, casas do bairro e os fundos delas): ausente conta como vazio. */
function mesmosOpcionais<T>(a: ReadonlyMap<string, T> | undefined, b: ReadonlyMap<string, T> | undefined): boolean {
  const left = a ?? new Map<string, T>()
  const right = b ?? new Map<string, T>()
  if (left.size !== right.size) return false
  for (const [id, item] of left) if (right.get(id) !== item) return false
  return true
}

/**
 * O explorado ganhou célula que o recorte anterior não tinha (`before`):
 * mesa retomada, memória por ficha, mapa de papel, planta revelada, "Dar o que
 * o grupo viu". Sem recorte anterior, qualquer célula conta.
 */
export function explorationGrewSince(exp: Exploration, before: Casas | undefined): boolean {
  return (before === undefined ? exp.blocos : casasMenos(exp.blocos, before)).size > 0
}

/**
 * A memória da planta de um recorte feito sem ela (`explorationGrewSince`): a
 * versão do mestre de cada item que saiu ao jogador. Peça recortada (zona,
 * cone) tem outro id e fica de fora, como em `planOfWholeMap`.
 */
/** A cópia "revelada" de cada parede invisível: a mesma a cada recorte, para a planta lembrada não mudar à toa. */
const paredeRevelada = new WeakMap<Wall, Wall>()
/** O mapa com as paredes reveladas, por mapa e por conjunto: o mesmo objeto enquanto nada muda. */
const mapaRevelado = new WeakMap<MapData, Map<string, MapData>>()

/**
 * MODO BATALHA (regra de 27/10, esbarrar REVELA): o mapa como o recorte DESTE
 * jogador o lê — as paredes invisíveis em que ele esbarrou viram parede comum.
 * Sem nenhuma, o próprio mapa.
 */
export function comParedesReveladas(map: MapData, reveladas: ReadonlySet<string> | undefined): MapData {
  if (reveladas === undefined || reveladas.size === 0) return map
  const chave = [...reveladas].sort().join('\u0000')
  const porConjunto = mapaRevelado.get(map) ?? new Map<string, MapData>()
  const pronto = porConjunto.get(chave)
  if (pronto !== undefined) return pronto
  let mudou = false
  const walls = map.walls.map((w) => {
    if (w.hidden !== true || !reveladas.has(w.id)) return w
    mudou = true
    const copia = paredeRevelada.get(w) ?? { ...w, hidden: false }
    paredeRevelada.set(w, copia)
    return copia
  })
  const mapa = mudou ? { ...map, walls } : map
  porConjunto.set(chave, mapa)
  mapaRevelado.set(map, porConjunto)
  return mapa
}

export function planOfSent(map: MapData, sent: MapData): PlanMemory {
  const keep = <T extends { id: string }>(all: readonly T[], out: readonly { id: string }[]): Map<string, T> => {
    const ids = new Set(out.map((item) => item.id))
    return new Map(all.filter((item) => ids.has(item.id)).map((item) => [item.id, item]))
  }
  // A parede curva com porta secreta vai refeita no recorte: a memória guarda a refeita (`lib/nevoa/curvaDaPortaSecreta.ts`).
  const comoElaConhece = semPortaSecretaNaCurva(map)
  // A parede comprida foi só até onde ela conhece (`lib/nevoa/ateOndeConhece.ts`): a memória guarda a inteira, como a das outras peças.
  const paredes = sent.walls.map(paredeInteira)
  return {
    walls: paredesQueSairam(comOVaoQueSaiu(comoElaConhece.walls, paredes), paredes),
    floor: new Map(pecasQueSairam(map, sent.floor).map((f) => [f.id, f])),
    regions: keep(comoElaConhece.regions, sent.regions),
    drawings: keep(map.drawings, sent.drawings),
    markers: keep(map.markers, sent.markers),
    lines: keep(map.lines, sent.lines),
    stairs: keep(map.stairs, sent.stairs),
    pins: keep(map.pins ?? [], sent.pins ?? []),
    // CONSTRUÇÕES (12/11/2026) e MÓVEIS (30/12/2026): o que saiu no recorte fica lembrado, como o telhado.
    construcoes: keep(map.props.filter(ficaNaLembranca), sent.props),
    // CIDADE (P30): o que saiu já é o que ela viu.
    ...(sent.casasVistas === undefined ? {} : { casas: new Map(sent.casasVistas.map((c) => [c.id, c])) }),
    ...(sent.quintalVisto === undefined ? {} : { quintal: new Map(sent.quintalVisto.map((b) => [b.id, b])) }),
    ...(sent.cavernaVista === undefined || sent.caraDaCaverna === undefined ? {} : { caverna: { cara: sent.caraDaCaverna, blocos: sent.cavernaVista } }),
    ...(sent.alturasVistas === undefined || sent.caraDasAlturas === undefined ? {} : { relevo: { cara: sent.caraDasAlturas, blocos: sent.alturasVistas } }),
  }
}

export function doorsKey(doors: ReadonlyMap<string, DoorState>): string {
  return JSON.stringify([...doors])
}

/** O último explorado codificado de cada memória: o que ele era e o que saiu. */
const lastEncoded = new WeakMap<Exploration, { cell: number; cols: number; rows: number; blocos: Casas; rings: MemoryRing[]; ringCount: number; wire: ExploredEmBlocos }>()

/**
 * `encodeExploration` que devolve o MESMO objeto quando o explorado não mudou
 * desde a última vez (as casas iguais, e os anéis: a lista só cresce por
 * `push` ou é trocada inteira): o patch resolve o explorado por identidade.
 */
export function encodeExplorationKept(exp: Exploration): ExploredEmBlocos {
  if (!cacheDoRecorte.ligado) return encodeExploration(exp)
  const kept = lastEncoded.get(exp)
  if (
    kept !== undefined &&
    kept.cell === exp.cell &&
    kept.cols === exp.cols &&
    kept.rows === exp.rows &&
    kept.rings === exp.rings &&
    kept.ringCount === exp.rings.length &&
    mesmasCasas(kept.blocos, exp.blocos)
  ) {
    return kept.wire
  }
  const wire = encodeExploration(exp)
  lastEncoded.set(exp, { cell: exp.cell, cols: exp.cols, rows: exp.rows, blocos: exp.blocos, rings: exp.rings, ringCount: exp.rings.length, wire })
  return wire
}
