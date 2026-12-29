/**
 * O MUNDO QUE MUDA (ideia 8 da imersão, protótipo aprovado em 14/12/2026): o pino de alavanca ou um objeto do mapa
 * (alavanca de parede ou de chão, roda de válvula, painel, disjuntor) liga a um ESTADO DO MUNDO da aventura. O
 * jogador puxa, o mestre deixa (ou muda na hora, se ele desligou a pergunta), o estado troca de valor e tudo o que
 * já obedece a esse estado (porta, pino de viagem, zona, luz, rotina) muda junto, em todas as cenas.
 *
 * Regra pura, igual para o mestre e o jogador: sem React, Pixi, rede nem store. A ligação nunca sai no recorte do
 * jogador (o `pinForPlayer` e o `pecasParaJogador` são listas do que vai): ele só vê o mundo depois da mudança.
 */
import { efeitoDaLuz, efeitoDaPorta, efeitoDaZona, type EstadoDoMundo } from '../lib/estadoDoMundo'
import { passageOf } from '../lib/pins'
import { mapaDoPiso } from '../lib/pisos'
import { pointInPolygonInclusive, roomsAt } from '../lib/roomNesting'
import { ehNumeroFinito, isRecord } from '../lib/fio/validar'
import type { GatilhoDoMundo, MapData, Region, Wall } from '../types/map'
import { limitarNaFaixa, type Faixa } from './faixa'
import { ondaDoBarulho } from './vida/onda'

/** O que a próxima puxada faria. `nada` diz por quê, para o mestre (o jogador lê a mesma frase de sempre). */
export type ProximaMudanca =
  | { estadoId: string; valor: string; antes: string; volta: boolean }
  | { nada: 'sem-estado' | 'sem-valor' | 'gasto' | 'ja-vale' }

/**
 * Os objetos do catálogo que servem de gatilho (pedido do dono, 14/12/2026 14:46: "existem varios objetos que servem
 * para isso"). Ids do catálogo de mobília (`Prop.mobilia`).
 */
export const OBJETOS_QUE_MUDAM_O_MUNDO: readonly string[] = [
  'alavancaDeParede',
  'alavancaDeChao',
  'painelDeAlavancas',
  'manivelaDeValvula',
  'painelDeValvulas',
  'quadroDeDisjuntores',
  'rodaDeEmpurrar',
  'painelComunicador',
  'painelDeBotoes',
  'mesaDeComunicacoes',
  'mapaComLuzes',
  'caixaDeJuncao',
  'detonador',
]

export function objetoMudaOMundo(mobilia: string | undefined): boolean {
  return mobilia !== undefined && OBJETOS_QUE_MUDAM_O_MUNDO.includes(mobilia)
}

/**
 * O objeto tem a lista "Ao acionar": o que se aciona com a mão, e a placa de pressão, que o pé aciona (`regras/placa/`). Só do lado do
 * mestre: o que a jogadora toca é `objetoMudaOMundo`, e o pedido dela para tocar numa placa é recusado como o de um objeto qualquer.
 */
export const objetoComLista = (mobilia: string | undefined): boolean => mobilia === 'placaDePressao' || objetoMudaOMundo(mobilia)

/** O gatilho novo, como o painel o cria: pergunta ao mestre e, puxado de novo, volta. */
export function novoGatilho(estadoId: string, valor: string): GatilhoDoMundo {
  return { estadoId, valor, perguntar: true, deNovo: 'volta' }
}

/**
 * Para onde a volta leva: o valor de antes da ida. Sem ele (ou se ele saiu da lista), a outra ponta da lista: o
 * contrário de "Ligada" (a primeira) é a última, e o de qualquer outro é a primeira. É a conta do protótipo.
 */
function alvoDaVolta(gatilho: GatilhoDoMundo, valores: readonly string[]): string {
  const { antes, valor } = gatilho
  if (antes !== undefined && antes !== valor && valores.includes(antes)) return antes
  return valores[0] === valor ? valores[valores.length - 1] : valores[0]
}

/** O que a próxima puxada faz com o mundo de agora. */
export function proximaMudanca(gatilho: GatilhoDoMundo, estados: readonly EstadoDoMundo[]): ProximaMudanca {
  const estado = estados.find((e) => e.id === gatilho.estadoId)
  if (estado === undefined) return { nada: 'sem-estado' }
  if (!estado.valores.includes(gatilho.valor)) return { nada: 'sem-valor' }
  if (gatilho.deNovo === 'nada' && gatilho.usado === true) return { nada: 'gasto' }
  if (estado.atual !== gatilho.valor) return { estadoId: estado.id, valor: gatilho.valor, antes: estado.atual, volta: false }
  if (gatilho.deNovo === 'nada') return { nada: 'ja-vale' }
  const alvo = alvoDaVolta(gatilho, estado.valores)
  if (alvo === estado.atual) return { nada: 'ja-vale' }
  return { estadoId: estado.id, valor: alvo, antes: estado.atual, volta: true }
}

/** O gatilho depois que a mudança valeu: a ida guarda o valor de antes (e gasta a de uma vez só); a volta não mexe. */
export function gatilhoDepois(gatilho: GatilhoDoMundo, mudanca: { antes: string; volta: boolean }): GatilhoDoMundo {
  if (mudanca.volta) return gatilho
  return { ...gatilho, antes: mudanca.antes, ...(gatilho.deNovo === 'nada' ? { usado: true as const } : {}) }
}

/** O gatilho antes da mudança desfeita: o Desfazer do mestre devolve o mundo e a ligação juntos. */
export function gatilhoDesfeito(gatilho: GatilhoDoMundo, antesDaMudanca: GatilhoDoMundo): GatilhoDoMundo {
  const { antes: _a, usado: _u, ...base } = gatilho
  return {
    ...base,
    ...(antesDaMudanca.antes === undefined ? {} : { antes: antesDaMudanca.antes }),
    ...(antesDaMudanca.usado === true ? { usado: true as const } : {}),
  }
}

const textoCheio = (v: unknown): v is string => typeof v === 'string' && v !== ''

/**
 * LEITOR TOLERANTE do disco: sem estado ou sem valor, a ligação sai (o pino volta a ser solto e o objeto, enfeite);
 * o resto tem padrão. Campo torto não derruba o mapa.
 */
export function gatilhoDoArquivo(bruto: unknown): GatilhoDoMundo | undefined {
  if (typeof bruto !== 'object' || bruto === null) return undefined
  const lido: Record<string, unknown> = { ...bruto }
  if (!textoCheio(lido.estadoId) || !textoCheio(lido.valor)) return undefined
  return {
    estadoId: lido.estadoId,
    valor: lido.valor,
    perguntar: lido.perguntar !== false,
    deNovo: lido.deNovo === 'nada' ? 'nada' : 'volta',
    ...(textoCheio(lido.antes) ? { antes: lido.antes } : {}),
    ...(lido.usado === true ? { usado: true as const } : {}),
  }
}

/** O campo `mudaOMundo` de um pino ou objeto lido do disco: torto sai, o resto da entidade fica. */
export function comGatilhoDoArquivo<T extends { mudaOMundo?: GatilhoDoMundo }>(entidade: T): T {
  if (entidade.mudaOMundo === undefined) return entidade
  const gatilho = gatilhoDoArquivo(entidade.mudaOMundo)
  if (gatilho !== undefined) return { ...entidade, mudaOMundo: gatilho }
  const { mudaOMundo: _fora, ...sem } = entidade
  return { ...sem } as T // o mesmo T sem um campo opcional: a forma continua valendo
}

// ------------------------------------------------------------------ o que mudou, o que cada ficha percebe, quem fica presa

interface Ponto {
  x: number
  y: number
}

/** Uma coisa do mapa que a mudança mexeu (volta 2 do conselho). O nome é só do mestre: o recado nunca o leva. */
export interface CoisaQueMudou {
  tipo: 'porta' | 'luz' | 'zona' | 'pino'
  id: string
  de: string
  para: string
  /** "Porta entre Salão e Cozinha", "Luz (Salão)", o nome da zona ou a descrição do pino. */
  nome: string
  ponto: Ponto
  piso: number
  /** Porta secreta: nunca vira recado, nem perto. */
  secreta: boolean
  /** O raio da luz; 0 no resto. */
  raio: number
}

/**
 * O QUE OS JOGADORES PERCEBEM (cartão do protótipo, `docs/design/imersao/mundo/paineis.js`): no prédio todo, seja qual
 * for a alavanca. Mora na aventura (`Adventure.percebemDoMundo`); ausente = `PERCEBEM_PADRAO`, o de antes das opções.
 */
export interface PercebemDoMundo {
  /** "Avisar quando a luz muda": a ficha no raio da luz que apagou ou voltou recebe o recado. */
  luz: boolean
  /** "Ouvem portas até": em casas, em linha reta, de 0 (não ouvem) a 15. */
  ouvirCasas: number
}

/** A faixa do "Ouvem portas até", em casas: 0 = não ouvem; o padrão é o de antes das opções. */
export const OUVIR_PORTAS_CASAS: Faixa = { minimo: 0, maximo: 15, padrao: 6 }

export const PERCEBEM_PADRAO: Readonly<PercebemDoMundo> = { luz: true, ouvirCasas: OUVIR_PORTAS_CASAS.padrao }

/** LEITOR TOLERANTE do disco: não é objeto = ausente; luz torta = ligada; casas tortas = o padrão, fora da faixa = a beira. */
export function percebemDoArquivo(bruto: unknown): PercebemDoMundo | undefined {
  if (!isRecord(bruto)) return undefined
  const { luz, ouvirCasas } = bruto
  return { luz: luz !== false, ouvirCasas: ehNumeroFinito(ouvirCasas) ? limitarNaFaixa(ouvirCasas, OUVIR_PORTAS_CASAS) : OUVIR_PORTAS_CASAS.padrao }
}

/** O raio da busca de quem fica presa, em casas: sala maior que isto nunca dá aviso (o "antes" também ficaria preso). */
const BUSCA_DO_PRESO_CASAS = 40

/** A sala com nome sob o ponto, no piso (também a frase da automação, `regras/automacao/nomes.ts`). */
export const salaEm = (map: MapData, piso: number, p: Ponto): Region | undefined =>
  roomsAt(mapaDoPiso(map, piso).regions, p).find((r) => r.room !== undefined && r.room.name.trim() !== '')

/** As salas dos dois lados da porta, para o mestre saber qual é (também a frase da automação). */
export function nomeDaPorta(map: MapData, w: Wall): string {
  const piso = w.piso ?? 0
  const dx = w.x2 - w.x1
  const dy = w.y2 - w.y1
  const comprimento = Math.hypot(dx, dy) || 1
  const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
  const passo = map.grid / 2
  const lados = [1, -1].map((s) => salaEm(map, piso, { x: meio.x + (-dy / comprimento) * passo * s, y: meio.y + (dx / comprimento) * passo * s })?.room?.name.trim())
  const nomes = [...new Set(lados.filter((n): n is string => n !== undefined))]
  if (nomes.length === 2) return `Porta entre ${nomes[0]} e ${nomes[1]}`
  return nomes.length === 1 ? `Porta (${nomes[0]})` : 'Porta'
}

/** As coisas que mudaram entre o mapa de antes e o de depois da troca do estado, na ordem do mapa. */
export function coisasQueMudaram(antes: MapData, depois: MapData): CoisaQueMudou[] {
  if (antes === depois) return []
  const coisas: CoisaQueMudou[] = []
  const paredesDeAntes = new Map(antes.walls.map((w) => [w.id, w]))
  for (const w of depois.walls) {
    const era = paredesDeAntes.get(w.id)
    if (w.door === null || era === undefined || era.door === null || era === w) continue
    const de = efeitoDaPorta(era.door)
    const para = efeitoDaPorta(w.door)
    if (de === para) continue
    coisas.push({ tipo: 'porta', id: w.id, de, para, nome: nomeDaPorta(depois, w), ponto: { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, piso: w.piso ?? 0, secreta: w.door.secret === true, raio: 0 })
  }
  const luzesDeAntes = new Map(antes.lights.map((l) => [l.id, l]))
  for (const l of depois.lights) {
    const era = luzesDeAntes.get(l.id)
    if (era === undefined || efeitoDaLuz(era) === efeitoDaLuz(l)) continue
    const sala = salaEm(depois, l.piso ?? 0, l)?.room?.name.trim()
    coisas.push({ tipo: 'luz', id: l.id, de: efeitoDaLuz(era), para: efeitoDaLuz(l), nome: sala === undefined ? 'Luz' : `Luz (${sala})`, ponto: { x: l.x, y: l.y }, piso: l.piso ?? 0, secreta: false, raio: l.radius })
  }
  const zonasDeAntes = new Map(antes.concealZones.map((z) => [z.id, z]))
  for (const z of depois.concealZones) {
    const era = zonasDeAntes.get(z.id)
    if (era === undefined || efeitoDaZona(era) === efeitoDaZona(z)) continue
    const p = z.points[0] ?? { x: 0, y: 0 }
    coisas.push({ tipo: 'zona', id: z.id, de: efeitoDaZona(era), para: efeitoDaZona(z), nome: z.name.trim() === '' ? 'Zona oculta' : z.name.trim(), ponto: { x: p.x, y: p.y }, piso: z.piso ?? 0, secreta: true, raio: 0 })
  }
  const pinosDeAntes = new Map(antes.pins.map((p) => [p.id, p]))
  for (const p of depois.pins) {
    const era = pinosDeAntes.get(p.id)
    if (era === undefined || passageOf(era) === passageOf(p)) continue
    coisas.push({ tipo: 'pino', id: p.id, de: passageOf(era), para: passageOf(p), nome: p.description.trim() === '' ? 'Pino de viagem' : p.description.trim(), ponto: { x: p.x, y: p.y }, piso: p.piso ?? 0, secreta: true, raio: 0 })
  }
  return coisas
}

const VERBO: Readonly<Record<string, string>> = {
  aberta: 'abre',
  fechada: 'fecha',
  trancada: 'tranca',
  acesa: 'acende',
  apagada: 'apaga',
  revelada: 'aparece',
  oculta: 'some',
  livre: 'passa a deixar passar',
  pede: 'passa a pedir',
  passe: 'passa a pedir o passe',
}

/** A linha da lista do mestre: "Porta entre Salão e Cozinha tranca". */
export function linhaDaCoisa(coisa: CoisaQueMudou): string {
  const verbo = coisa.tipo === 'pino' && coisa.para === 'trancada' ? 'tranca' : VERBO[coisa.para] ?? 'muda'
  return `${coisa.nome} ${verbo}`
}

const PORTA_VISTA: Readonly<Record<string, string>> = { aberta: 'Uma porta abriu.', fechada: 'Uma porta fechou.', trancada: 'Uma porta trancou.' }
const PORTA_OUVIDA: Readonly<Record<string, string>> = { aberta: 'Você ouve uma porta abrir.', fechada: 'Você ouve uma porta bater.', trancada: 'Você ouve uma tranca.' }

/** Quanto a ficha olha para o lado dela a partir do meio da porta, em casas. */
const OLHAR_DO_LADO_DA_PORTA_CASAS = 0.3

/** Onde a ficha olha a porta: um pouco para o lado dela, para o meio do vão não cair na própria parede. */
function pontoParaOlhar(coisa: CoisaQueMudou, ficha: Ponto, grid: number): Ponto {
  const d = Math.hypot(ficha.x - coisa.ponto.x, ficha.y - coisa.ponto.y)
  if (d === 0) return coisa.ponto
  const passo = Math.min(d, grid * OLHAR_DO_LADO_DA_PORTA_CASAS) / d
  return { x: coisa.ponto.x + (ficha.x - coisa.ponto.x) * passo, y: coisa.ponto.y + (ficha.y - coisa.ponto.y) * passo }
}

/**
 * O que UMA ficha percebe da mudança (o `percepcoes` do protótipo): a luz em cujo raio ela está (só com
 * `percebem.luz`) e a porta mais perto que ela VIU mexer (`ve`: o ponto estava na luz dela antes da troca, e a porta no
 * mapa dela) ou, sem nenhuma vista, a que ela ouviu até `percebem.ouvirCasas` (0 = não ouve), das que ela já `conhecia`
 * (ausente = todas). Porta que só tranca ou só
 * destranca, sem abrir nem fechar, não se vê: se ouve. Passagem secreta, zona e pino nunca viram texto. O recado nunca
 * diz o nome do estado, o valor nem qual porta.
 */
export function recadosDaFicha(
  coisas: readonly CoisaQueMudou[],
  ficha: Ponto & { piso: number },
  grid: number,
  ve: (p: Ponto, coisa: CoisaQueMudou) => boolean,
  percebem: Readonly<PercebemDoMundo> = PERCEBEM_PADRAO,
  conhecia: (coisa: CoisaQueMudou) => boolean = () => true,
): string[] {
  const daqui = coisas.filter((c) => c.piso === ficha.piso && !c.secreta)
  const dist = (c: CoisaQueMudou) => Math.hypot(c.ponto.x - ficha.x, c.ponto.y - ficha.y)
  const linhas: string[] = []
  const luzes = percebem.luz ? daqui.filter((c) => c.tipo === 'luz' && dist(c) < c.raio) : []
  const apagou = luzes.some((c) => c.para === 'apagada')
  const voltou = luzes.some((c) => c.para === 'acesa')
  if (voltou) linhas.push('A luz voltou.')
  else if (apagou) linhas.push('A luz apagou.')
  const portas = daqui.filter((c) => c.tipo === 'porta').sort((a, b) => dist(a) - dist(b))
  const mexeuAFolha = (c: CoisaQueMudou) => (c.de === 'aberta') !== (c.para === 'aberta')
  const vista = portas.find((c) => mexeuAFolha(c) && ve(pontoParaOlhar(c, ficha, grid), c))
  const ouvida = percebem.ouvirCasas > 0 ? portas.find((c) => dist(c) <= percebem.ouvirCasas * grid && conhecia(c)) : undefined
  if (vista !== undefined) linhas.push(PORTA_VISTA[vista.para] ?? 'Uma porta mexeu.')
  else if (ouvida !== undefined) linhas.push(ouvida.de === 'trancada' && ouvida.para === 'fechada' ? 'Você ouve uma tranca abrir.' : PORTA_OUVIDA[ouvida.para] ?? 'Você ouve uma porta.')
  // Na ordem em que acontece: a porta se mexe às claras, a luz apaga depois.
  return apagou && !voltou ? linhas.reverse() : linhas
}

/** O mapa como os pés o veem: porta destrancada abre com a mão (vira vão), trancada e secreta viram parede. */
function mapaDosPes(map: MapData): MapData {
  const walls = map.walls.map((w): Wall => {
    if (w.door === null) return w
    if (w.door.locked || w.door.secret === true) return { ...w, door: null }
    return w.door.open ? w : { ...w, door: { ...w.door, open: true } }
  })
  return { ...map, walls }
}

const PAREDE_QUE_NAO_SE_PASSA = { porta: Number.POSITIVE_INFINITY, parede: Number.POSITIVE_INFINITY }

/** A ficha não sai da sala a pé: toda casa aonde ela chega tem o meio dentro da sala. */
function presaNaSala(map: MapData, ficha: Ponto & { piso: number }, sala: Region): boolean {
  const onda = ondaDoBarulho(mapaDosPes(map), ficha, BUSCA_DO_PRESO_CASAS, ficha.piso, PAREDE_QUE_NAO_SE_PASSA)
  for (let i = 0; i < onda.custo.length; i += 1) {
    if (!Number.isFinite(onda.custo[i] ?? Number.POSITIVE_INFINITY)) continue
    const meio = { x: (onda.coluna + (i % onda.largura) + 0.5) * map.grid, y: (onda.linha + Math.floor(i / onda.largura) + 0.5) * map.grid }
    if (!pointInPolygonInclusive(meio, sala.points)) return false
  }
  return true
}

/**
 * Quem a troca prende (foto 4 do protótipo): a ficha que antes saía da sala dela a pé e depois não sai mais. Porta só
 * fechada abre com a mão; trancada e secreta, não. Ficha fora de sala com nome não entra. Linha pronta para o mestre:
 * "Lara fica presa na Cozinha".
 */
export function quemFicaPreso(antes: MapData, depois: MapData, fichas: readonly (Ponto & { nome: string; piso?: number })[]): string[] {
  if (antes === depois) return []
  const linhas: string[] = []
  for (const f of fichas) {
    const ficha = { x: f.x, y: f.y, piso: f.piso ?? 0 }
    const sala = salaEm(depois, ficha.piso, ficha)
    if (sala?.room === undefined) continue
    if (presaNaSala(depois, ficha, sala) && !presaNaSala(antes, ficha, sala)) linhas.push(`${f.nome} fica presa na ${sala.room.name.trim()}`)
  }
  return linhas
}
