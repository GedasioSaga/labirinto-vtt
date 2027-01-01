/**
 * REFAZER GUARDANDO O QUE O MESTRE MEXEU (01/01/2027). O lugar de agora se compara, peça a peça, com o que ele era quando nasceu. A peça intocada troca
 * pela da planta nova; a mexida fica como ele deixou; a apagada não volta. A que não tem par na planta nova fica assim mesmo, marcada como dele
 * (`doMestre`). Cada peça que continua guarda o número, e com ele o gatilho, o selo e a porta que apontavam para ela. Puro.
 */
import { isRecord } from '../../../lib/fio/validar'
import { comIdsNovos } from '../../../lib/idsDaCopia'
import { semOQueMoraNasSalas } from '../../../lib/moraNaSala'
import { pedacoComASala } from '../../../lib/vida/gente/pedaco'
import type { MapData, RegionPoint } from '../../../types/map'
import type { PecaGuardada } from '../../../types/mapa/guardada'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { distanciaAoTrecho } from '../../cidade/contas'
import type { CaixaNoMapa, TipoDePeca } from '../inteiro'
import { mesmoValor } from '../montar'
import { chaoComOLugar } from '../ordemDoChao'
import { quemEApontada } from '../presos'
import { casarPorPerto, casarSalas, deCaixaEmCaixa, destinoDe, feitioDa, gruposDe, maisPerto, naCaixa, pisoDela, type Grupo, type SalaQueVai, type Vaga } from './contas'
import { achador, caixaDela, caixaDeVarias, camposDe, comLista, comoNasceu, emLista, listaDe, meioDa, ondeSeguiu, passoDe, pecaLevada, TIPOS_EM_LISTA, type Passo, type Peca, type TipoEmLista } from './peca'

export interface PecaDoRegistro extends PecaGuardada {
  readonly tipo: TipoDePeca
  readonly id: string
  readonly piso?: number
}
/** O que o lugar, a base e a megaestrutura têm em comum na lista do mapa. */
export interface Registro {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  readonly entrada: number
  readonly piso?: number
  readonly placa?: string
  readonly pecas: readonly PecaDoRegistro[]
}

export interface PedidoDeGuardar {
  /** O mapa como o mestre o vê. */
  readonly antes: MapData
  readonly era: Registro
  /** O lugar de antes levantado de novo num mapa vazio: é com ele que se vê o que foi mexido. */
  readonly nasceu: { readonly map: MapData; readonly pecas: readonly PecaDoRegistro[] }
  /** O mapa já com o lugar novo no lugar do antigo. */
  readonly depois: MapData
  readonly novo: Registro
  /** As mesmas escolhas de planta: só virou, mudou de canto, de cor ou de hora. */
  readonly mesmaPlanta: boolean
}
export interface ContaDoQueFica {
  /** As coisas dele que continuam como ele deixou, contando as que ele apagou. */
  readonly ficaram: number
  /** Das que ficaram, as que cairiam fora ou numa parede nova, e foram para o canto mais perto que serve. */
  readonly andaram: number
  /** As que não têm canto livre no arranjo novo: ficaram por cima dele. */
  readonly naoCouberam: number
  /** O que não tem mais onde existir: a gente de uma sala que sumiu, a cor de uma parede que não há mais. */
  readonly sairam: number
  /** As do arranjo novo que não entraram: cairiam dentro de uma sala que o mestre levou. */
  readonly novasDeFora: number
}
export interface Guardado {
  readonly map: MapData
  readonly pecas: readonly PecaDoRegistro[]
  readonly placa?: string
  /** O passo de uma coisa que o mestre pôs no lugar, com o meio em `meio`. `procura` = se ali não serve, vai para o canto mais perto que serve, e entra na conta. */
  readonly passoPara: (meio: RegionPoint, piso: number, procura: boolean) => Passo
  /** Depois de levar as coisas dele: elas também contam. */
  readonly conta: () => ContaDoQueFica
}
export const somar = (a: ContaDoQueFica, b: ContaDoQueFica): ContaDoQueFica => ({ ficaram: a.ficaram + b.ficaram, andaram: a.andaram + b.andaram, naoCouberam: a.naoCouberam + b.naoCouberam, sairam: a.sairam + b.sairam, novasDeFora: a.novasDeFora + b.novasDeFora })

interface Velha extends Vaga {
  /** Como ela está; `undefined` = o mestre a apagou, ou ela nem entrou (`deFora`). */
  readonly agora: Peca | undefined
  readonly estado: 'igual' | 'mexida' | 'apagada' | 'deFora'
  readonly levada: PecaGuardada['levada']
  /** Algo que não é do lugar aponta para ela. */
  readonly presa: boolean
}

const aMaoDele = ({ estado }: Velha): boolean => estado === 'mexida' || estado === 'apagada'
/** Ela não troca pela da planta nova sem mais nem menos. */
const ehDele = (v: Velha): boolean => aMaoDele(v) || v.presa

const PARADO: Passo = passoDe({ x: 0, y: 0 }, { x: 0, y: 0 }, 0)

/** Até onde a peça nova ainda é a mesma da antiga, em casas. */
const PERTO = 4
/** Ficam onde o mestre as vê mesmo quando só a cor mudou: cada uma tem o canto dela, e não é parte de uma sala. */
const AVULSAS: ReadonlySet<TipoDePeca> = new Set<TipoDePeca>(['objeto', 'arvore', 'plataforma', 'escada', 'ficha'])
/** Os campos que só fazem sentido juntos: mexido um, valem todos os do mestre. */
const JUNTOS: Readonly<Partial<Record<TipoDePeca, readonly (readonly string[])[]>>> = {
  objeto: [['x', 'y'], ['width', 'height']], arvore: [['x', 'y']], parede: [['x1', 'y1', 'x2', 'y2', 'curva']], chao: [['shape', 'rotation']], agua: [['pontos', 'ilhas', 'bancos', 'areia', 'reto']],
  escada: [['segments', 'stepWidth', 'curva']], plataforma: [['x', 'y', 'largura', 'altura']], gente: [['mancha']],
}
const DE_ONDE_ESTA: readonly string[] = ['x', 'y', 'rotation', 'giro', 'segments', 'largura', 'altura']
/** O que liga a peça às outras é sempre o da planta nova. */
const LIGACOES: readonly string[] = ['regionId', 'regionEdgeIndex', 'parentId', 'sala', 'trilho']

const semVazios = (campos: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined))

/** O valor da planta nova, com o que o mestre mudou por cima, campo por campo. */
function comAMao(agora: unknown, era: unknown, nova: unknown): unknown {
  if (mesmoValor(agora, era)) return nova
  if (!isRecord(agora) || !isRecord(era) || !isRecord(nova)) return agora
  return semVazios(Object.fromEntries([...new Set([...Object.keys(era), ...Object.keys(agora), ...Object.keys(nova)])].map((campo) => [campo, comAMao(agora[campo], era[campo], nova[campo])])))
}

/** A peça nova com a mão do mestre, no papel da antiga. `passo` leva a antiga ao canto dela no lugar novo. */
function juntar({ tipo, id, agora, peca }: Velha, nova: Peca, passo: Passo, mesmaPlanta: boolean, grid: number): Peca {
  if (agora === undefined) return { ...nova, id }
  const [aqui, era, la] = [pecaLevada(tipo, agora, passo, grid), pecaLevada(tipo, peca, passo, grid), nova].map(camposDe)
  const feita = { ...(comAMao(aqui, era, la) as Record<string, unknown>) } // as: as três são a mesma peça, campo por campo
  const valemOsDele = (campos: readonly string[]): void => campos.forEach((campo) => { feita[campo] = aqui[campo] })
  for (const campos of JUNTOS[tipo] ?? []) if (campos.some((campo) => !mesmoValor(aqui[campo], era[campo]))) valemOsDele(campos)
  if (AVULSAS.has(tipo) && (!mesmaPlanta || aqui.locked === true)) valemOsDele(DE_ONDE_ESTA.filter((campo) => campo in aqui || campo in feita))
  LIGACOES.forEach((campo) => { feita[campo] = tipo === 'gente' && campo === 'sala' && feita.mancha !== undefined ? id : la[campo] })
  return { ...semVazios(feita), id }
}

/** Cada peça do botão com o que ela era ao nascer; `null` = a planta de hoje é outra, e não há como casar umas com as outras. */
function velhasDe({ antes, era, nasceu }: PedidoDeGuardar): Velha[] | null {
  const doBotao = era.pecas.filter((p) => p.doMestre !== true)
  // O trem que não coube na linha ficou de fora quando o lugar nasceu: não foi o mestre que o tirou.
  const nasceram = doBotao.some((p) => p.tipo === 'trem') ? nasceu.pecas : nasceu.pecas.filter((p) => p.tipo !== 'trem')
  if (doBotao.length !== nasceram.length || doBotao.some((p, i) => p.tipo !== nasceram[i].tipo)) return null
  const [aqui, la, apontada] = [achador(antes), achador(nasceu.map), quemEApontada(antes, era.pecas)]
  return doBotao.flatMap(({ tipo, id, semLugar, levada }, n): Velha[] => {
    const daPlanta = la(tipo, nasceram[n].id)
    if (daPlanta === undefined) return []
    const [agora, peca] = [aqui(tipo, id), ondeSeguiu(tipo, daPlanta, levada, antes.grid)]
    const estado = agora === undefined ? (semLugar === true ? 'deFora' : 'apagada') : comoNasceu(tipo, agora, peca) ? 'igual' : 'mexida'
    return [{ n, tipo, id, peca, agora, estado, levada, presa: apontada(id), feitio: feitioDa(tipo, daPlanta, era.piso ?? 0), caixa: caixaDaVaga(nasceu.map, tipo, daPlanta) }]
  })
}
/** A gente de uma sala está onde a sala está. */
function caixaDaVaga(map: MapData, tipo: TipoDePeca, peca: Peca): CaixaNoMapa | null {
  const propria = caixaDela(tipo, peca, map.grid)
  if (propria !== null || tipo !== 'gente') return propria
  const sala = map.regions.find((r) => r.id === camposDe(peca).sala)
  return sala === undefined ? null : caixaDela('sala', sala, map.grid)
}

const loteDe = ({ x, y, largura, altura }: Registro): CaixaNoMapa => ({ minX: x, minY: y, maxX: x + largura, maxY: y + altura })

type Tabelas = ReadonlyMap<TipoEmLista, ReadonlyMap<string, string>>
/** O campo de cada tipo que guarda o número de outra peça, e de que tipo ela é. A área de gente da rua aponta para si mesma. */
const LIGA: Readonly<Partial<Record<TipoEmLista, readonly [campo: string, de: TipoEmLista]>>> = { sala: ['parentId', 'sala'], parede: ['regionId', 'sala'], trem: ['trilho', 'trilho'], gente: ['sala', 'gente'] }
/** O mapa com a peça nova sob o número da antiga, e tudo o que apontava para a nova apontando para ela. */
function comOsNumeros(map: MapData, tabelas: Tabelas): MapData {
  const de = (tipo: TipoEmLista): ReadonlyMap<string, string> => tabelas.get(tipo) ?? new Map<string, string>()
  const novo = (tipo: TipoEmLista, v: unknown): unknown => (typeof v === 'string' ? (de(tipo).get(v) ?? v) : v)
  const comElas = comIdsNovos(map, { region: de('sala'), wall: de('parede'), prop: de('objeto'), agua: de('agua'), carimbo: de('arvore'), floor: de('chao'), stair: de('escada'), trilho: de('trilho'), token: de('ficha'), barranco: de('risco') })
  return TIPOS_EM_LISTA.reduce((atual, tipo) => {
    const liga = LIGA[tipo]
    if (de(tipo).size === 0 && (liga === undefined || de(liga[1]).size === 0)) return atual
    return comLista(atual, tipo, listaDe(atual, tipo).map((p) => {
      const campos = camposDe(p)
      return { ...p, id: de(tipo).get(p.id) ?? p.id, ...(liga === undefined || campos[liga[0]] === undefined ? {} : { [liga[0]]: novo(liga[1], campos[liga[0]]) }) }
    }))
  }, comElas)
}

export function guardarAsPecas(pedido: PedidoDeGuardar): Guardado | null {
  const { antes, era, depois, novo } = pedido
  const { grid } = antes
  const velhas = velhasDe(pedido)
  if (velhas === null) return null
  const acharNova = achador(depois)
  const novas = novo.pecas.flatMap(({ tipo, id }, n): Vaga[] => {
    const peca = acharNova(tipo, id)
    return peca === undefined ? [] : [{ n, tipo, id, peca, feitio: feitioDa(tipo, peca, novo.piso ?? 0), caixa: caixaDaVaga(depois, tipo, peca) }]
  })
  const [daAntiga, daNova] = [new Map(velhas.map((v) => [v.n, v])), new Map(novas.map((v) => [v.n, v]))]
  const semTrem = (lista: readonly Vaga[]): Vaga[] => lista.filter((v) => v.tipo !== 'trem')
  const [umas, outras] = [semTrem(velhas), semTrem(novas)]
  const mesmaPlanta = pedido.mesmaPlanta && umas.length === outras.length && umas.every((v, i) => v.n === outras[i].n && v.tipo === outras[i].tipo && v.feitio === outras[i].feitio)

  const quartos = (((novo.entrada - era.entrada) % 4) + 4) % 4
  const graus = quartos * 90
  const [lote, loteNovo] = [loteDe(era), loteDe(novo)]
  const noLote = deCaixaEmCaixa(lote, loteNovo, quartos)
  const escala = ((loteNovo.maxX - loteNovo.minX) * (loteNovo.maxY - loteNovo.minY)) / Math.max(1, (lote.maxX - lote.minX) * (lote.maxY - lote.minY))

  // ------------------------------------------------ as salas
  const [gruposDeAntes, gruposDeAgora] = [gruposDe(velhas), gruposDe(novas)]
  const novoGrupo = new Map(gruposDeAgora.map((g) => [g.sala, g]))
  const parDaSala = mesmaPlanta
    ? new Map(gruposDeAntes.filter((g) => novoGrupo.has(g.sala)).map((g) => [g.sala, g.sala]))
    : casarSalas(gruposDeAntes, gruposDeAgora, (n, nova) => (nova ? daNova : daAntiga).get(n)?.feitio ?? '', noLote, escala, grid)
  const doRegistro = new Set(era.pecas.map((p) => p.id))
  const paredesDe = (sala: string): Peca[] => antes.walls.filter((w) => w.regionId === sala && !doRegistro.has(w.id))
  const velhasDoGrupo = (g: Grupo): Velha[] => g.membros.flatMap((n) => daAntiga.get(n) ?? [])
  const naForma = (tipo: TipoDePeca, p: Peca): unknown => {
    const { points, x1, y1, x2, y2, curva, door, shape, rotation, piso } = camposDe(p)
    return tipo === 'chao' ? [shape, rotation, piso] : [points, x1, y1, x2, y2, curva, isRecord(door) ? { ...door, open: undefined, locked: undefined } : door, piso]
  }
  /** O mestre mexeu na forma dela, e não só na cor: a sala inteira fica como ele deixou. */
  const ficaInteira = (g: Grupo): boolean => {
    const sala = daAntiga.get(g.sala)
    return sala?.agora === undefined || paredesDe(sala.id).length > 0 || velhasDoGrupo(g).some((v) => v.estado !== 'deFora' && (v.agora === undefined ? v.tipo !== 'chao' : v.estado === 'mexida' && !mesmoValor(naForma(v.tipo, v.agora), naForma(v.tipo, v.peca))))
  }

  const par = new Map<number, number>()
  const inteiras: { readonly grupo: readonly Peca[]; readonly tipos: ReadonlyMap<string, TipoEmLista>; readonly nova: Grupo | undefined; readonly velhas: readonly Velha[] }[] = []
  const salasQueVao: SalaQueVai[] = []
  const gruposLivres = new Set(gruposDeAgora.map((g) => g.sala))
  const umGrupo = (pecas: readonly { readonly tipo: TipoDePeca; readonly peca: Peca | undefined }[], extras: readonly Peca[]): Pick<(typeof inteiras)[number], 'grupo' | 'tipos'> => {
    const vivas = pecas.flatMap(({ tipo, peca }) => (peca === undefined || !emLista(tipo) ? [] : [{ tipo, peca }]))
    return { grupo: [...vivas.map((v) => v.peca), ...extras], tipos: new Map([...vivas.map((v) => [v.peca.id, v.tipo] as const), ...extras.map((p) => [p.id, 'parede'] as const)]) } // as const: pares, e não listas
  }
  const resolvidas = new Set<number>()
  for (const g of gruposDeAntes) {
    const dela = velhasDoGrupo(g)
    dela.forEach((v) => resolvidas.add(v.n))
    const sala = daAntiga.get(g.sala)
    const nova = novoGrupo.get(parDaSala.get(g.sala) ?? -1)
    if (ficaInteira(g) || (nova === undefined && dela.some(ehDele))) {
      if (nova !== undefined) gruposLivres.delete(nova.sala)
      inteiras.push({ ...umGrupo(dela.map((v) => ({ tipo: v.tipo, peca: v.agora })), sala === undefined ? [] : paredesDe(sala.id)), nova, velhas: dela })
      continue
    }
    if (nova === undefined || sala?.agora === undefined) continue
    salasQueVao.push({ pontos: (camposDe(sala.agora).points as RegionPoint[]), piso: pisoDela(sala.agora), leva: deCaixaEmCaixa(g.caixa, nova.caixa, quartos) }) // as: a sala do mapa tem sempre os pontos dela
    const novasDela = nova.membros.flatMap((n) => daNova.get(n) ?? [])
    const iguais = dela.length === novasDela.length && dela.every((v, i) => v.tipo === novasDela[i].tipo && v.feitio === novasDela[i].feitio)
    const leva = deCaixaEmCaixa(g.caixa, nova.caixa, quartos)
    par.set(nova.sala, g.sala)
    if (iguais) novasDela.forEach((v, i) => par.set(v.n, dela[i].n))
    else {
      // As que ele mexeu escolhem primeiro.
      for (const daVez of [dela.filter(ehDele), dela.filter((v) => v.estado === 'igual' && !v.presa)]) {
        casarPorPerto(daVez.flatMap((v) => (v.n === g.sala || v.caixa === null ? [] : [{ vaga: v, onde: leva(meioDa(v.caixa)) }])), novasDela.filter((v) => v.n !== nova.sala && !par.has(v.n)), Number.POSITIVE_INFINITY).forEach((antiga, n) => par.set(n, antiga))
      }
    }
  }
  // As que já tinham ficado sem par da outra vez, do mesmo jeito: a sala dele com as paredes e o piso dela, e o resto peça por peça.
  const acharAqui = achador(antes)
  const suas = era.pecas.filter((p) => p.doMestre === true).flatMap(({ tipo, id }, n): Vaga[] => {
    const peca = acharAqui(tipo, id)
    return peca === undefined ? [] : [{ n, tipo, id, peca, feitio: '', caixa: caixaDaVaga(antes, tipo, peca) }]
  })
  const suasAvulsas = new Map(suas.map((v) => [v.n, v]))
  for (const g of gruposDe(suas)) {
    const dela = g.membros.flatMap((n) => suasAvulsas.get(n) ?? [])
    const sala = suasAvulsas.get(g.sala)
    g.membros.forEach((n) => suasAvulsas.delete(n))
    inteiras.push({ ...umGrupo(dela, sala === undefined ? [] : paredesDe(sala.id)), nova: undefined, velhas: [] })
  }

  // ------------------------------------------------ onde cada sala dele cai
  let [andaram, naoCouberam, sairam, novasDeFora] = [0, 0, 0, 0]
  const ocupadas = gruposDeAgora.filter((g) => gruposLivres.has(g.sala)).map((g) => ({ caixa: g.caixa, piso: pisoDela(daNova.get(g.sala)?.peca ?? { id: '' }) }))
  const trocas = new Map<string, Peca | null>()
  /** As salas que ele deixou noutro canto: onde a planta nova poria cada uma, e onde ela está. */
  const levadas: { readonly piso: number; readonly era: CaixaNoMapa | null; readonly ficou: CaixaNoMapa }[] = []
  const entram: { readonly tipo: TipoEmLista; readonly peca: Peca }[] = []
  const ficaramSemPar: PecaDoRegistro[] = []
  const chave = (tipo: TipoDePeca, id: string): string => `${tipo}:${id}`
  const marcar = (tipo: TipoDePeca, peca: Peca): void => void ficaramSemPar.push({ tipo, id: peca.id, ...(pisoDela(peca) === (novo.piso ?? 0) ? {} : { piso: pisoDela(peca) }), doMestre: true })
  const apagar = (v: Vaga): void => void trocas.set(chave(v.tipo, v.id), null)
  /** O que o registro anota de cada peça da planta nova: sem isto, a próxima vez tomaria por mão do mestre o que foi feito aqui. */
  const notas = new Map<string, PecaGuardada>()
  const deixarDeFora = (v: Vaga): void => {
    apagar(v)
    notas.set(chave(v.tipo, v.id), { semLugar: true })
  }

  for (const { grupo, tipos, nova, velhas: dela } of inteiras) {
    const tipoDe = (p: Peca): TipoEmLista => tipos.get(p.id) ?? 'parede'
    const caixa = caixaDeVarias(grupo.flatMap((p) => caixaDela(tipoDe(p), p, grid) ?? []))
    if (caixa !== null) {
      const [meio, piso] = [meioDa(caixa), pisoDela(grupo[0])]
      const [w, h] = quartos % 2 === 0 ? [caixa.maxX - caixa.minX, caixa.maxY - caixa.minY] : [caixa.maxY - caixa.minY, caixa.maxX - caixa.minX]
      const dentro = naCaixa(meio, lote)
      const quer = dentro ? noLote(meio) : meio
      const emVolta = ({ x, y }: RegionPoint): CaixaNoMapa => ({ minX: x - w / 2, minY: y - h / 2, maxX: x + w / 2, maxY: y + h / 2 })
      const serve = (p: RegionPoint): boolean => {
        const c = emVolta(p)
        const [x, y] = [grid / 2, grid / 2]
        return (!dentro || (c.minX >= loteNovo.minX - x && c.minY >= loteNovo.minY - y && c.maxX <= loteNovo.maxX + x && c.maxY <= loteNovo.maxY + y)) &&
          ocupadas.every((o) => o.piso !== piso || c.maxX <= o.caixa.minX + 1 || c.maxY <= o.caixa.minY + 1 || c.minX >= o.caixa.maxX - 1 || c.minY >= o.caixa.maxY - 1)
      }
      const achado = mesmaPlanta ? quer : maisPerto(quer, loteNovo, grid, serve)
      // A parede da sala continua encaixada no quadriculado como estava.
      const encaixa = (v: number, era: number, lado: number): number => era + Math.round((v - lado / 2 - era) / grid) * grid + lado / 2
      const onde = achado ?? quer
      const vai = mesmaPlanta ? onde : { x: encaixa(onde.x, caixa.minX, w), y: encaixa(onde.y, caixa.minY, h) }
      if (achado === null) naoCouberam += 1
      else if (Math.hypot(achado.x - quer.x, achado.y - quer.y) > 1) andaram += 1
      const passo = passoDe(meio, vai, graus)
      ocupadas.push({ caixa: emVolta(vai), piso })
      levadas.push({ piso, era: nova?.caixa ?? null, ficou: emVolta(vai) })
      const sala = grupo.find((p) => tipoDe(p) === 'sala')
      if (sala !== undefined) salasQueVao.unshift({ pontos: camposDe(sala).points as RegionPoint[], piso, leva: passo.leva }) // as: a sala do mapa tem sempre os pontos dela
      const vagas = nova?.membros.flatMap((n) => daNova.get(n) ?? []) ?? []
      const comVaga = new Set<string>()
      for (const tipo of ['sala', 'parede', 'chao'] as const) { // as const: nomes de tipo de peça
        const [daqui, deLa] = [dela.filter((v) => v.tipo === tipo && v.estado !== 'deFora'), vagas.filter((v) => v.tipo === tipo)]
        deLa.forEach((v, i) => {
          if (i < daqui.length) par.set(v.n, daqui[i].n)
          else deixarDeFora(v)
        })
        daqui.slice(0, deLa.length).forEach((v) => comVaga.add(v.id))
      }
      const doLugar = new Set([...dela, ...suas].map((v) => v.id))
      for (const p of grupo) {
        const tipo = tipoDe(p)
        const levada = pecaLevada(tipo, p, passo, grid)
        if (comVaga.has(p.id)) trocas.set(chave(tipo, p.id), levada)
        else {
          entram.push({ tipo, peca: levada })
          if (doLugar.has(p.id)) marcar(tipo, levada)
        }
      }
      for (const v of dela) if (v.agora === undefined && comVaga.has(v.id)) trocas.set(chave(v.tipo, v.id), null)
    } else if (nova !== undefined) {
      // Não sobrou nada dela: a nova também não entra.
      nova.membros.forEach((n) => { const v = daNova.get(n); if (v !== undefined) apagar(v) })
    }
  }
  const destino = destinoDe(salasQueVao, lote, noLote)
  const seguir = (tipo: TipoDePeca, id: string, daPlanta: Peca, levada: readonly [number, number]): Peca => {
    const peca = ondeSeguiu(tipo, daPlanta, levada, grid)
    trocas.set(chave(tipo, id), peca)
    if (levada[0] !== 0 || levada[1] !== 0) notas.set(chave(tipo, id), { levada })
    return peca
  }
  /** O que a planta nova pôs dentro da sala que ele levou vai para dentro dela; a árvore nova que cairia no meio dela não nasce. */
  const arrumarAsNovas = (novas: readonly Vaga[]): void => {
    for (const v of novas) {
      if (v.caixa === null || !AVULSAS.has(v.tipo)) continue
      const [meio, piso] = [meioDa(v.caixa), pisoDela(v.peca)]
      const daSala = levadas.find((s) => s.piso === piso && s.era !== null && naCaixa(meio, s.era))
      if (daSala !== undefined && daSala.era !== null) {
        const onde = deCaixaEmCaixa(daSala.era, daSala.ficou, 0)(meio)
        seguir(v.tipo, v.id, v.peca, [Math.round(onde.x - meio.x), Math.round(onde.y - meio.y)])
      } else if (levadas.some((s) => s.piso === piso && naCaixa(meio, s.ficou))) {
        deixarDeFora(v)
        novasDeFora += 1
      }
    }
  }

  // ------------------------------------------------ as que não são de sala nenhuma
  const avulsas = velhas.filter((v) => !resolvidas.has(v.n))
  const livres = novas.filter((v) => !par.has(v.n) && trocas.get(chave(v.tipo, v.id)) !== null && !gruposDeAgora.some((g) => g.membros.includes(v.n)))
  if (mesmaPlanta) {
    const deAgora = new Map(livres.map((v) => [v.n, v]))
    for (const v of avulsas) if (deAgora.get(v.n)?.tipo === v.tipo) par.set(v.n, v.n)
  } else {
    /** Onde a peça estaria na planta nova, se ninguém a tivesse mexido. */
    const nasceriaEm = destinoDe(gruposDeAntes.flatMap((g): SalaQueVai[] => {
      const nova = novoGrupo.get(parDaSala.get(g.sala) ?? -1)
      const sala = daAntiga.get(g.sala)
      return nova === undefined || sala === undefined ? [] : [{ pontos: camposDe(sala.peca).points as RegionPoint[], piso: pisoDela(sala.peca), leva: deCaixaEmCaixa(g.caixa, nova.caixa, quartos) }] // as: a sala do mapa tem sempre os pontos dela
    }), lote, noLote)
    const comOnde = (lista: readonly Velha[]): { readonly vaga: Vaga; readonly onde: RegionPoint }[] => lista.flatMap((v) => (v.caixa === null ? [] : [{ vaga: v, onde: nasceriaEm(meioDa(v.caixa), pisoDela(v.peca)) }]))
    const mexidas = avulsas.filter(ehDele)
    casarPorPerto(comOnde(mexidas), livres, PERTO * grid).forEach((antiga, n) => par.set(n, antiga))
    // O que ele apagou não volta: some a parecida mais perto. Apagadas todas de um tipo, nenhuma dele volta.
    const comPar = new Set(par.values())
    const mesmas = (v: Vaga) => (w: Vaga): boolean => w.tipo === v.tipo && w.feitio === v.feitio
    const apagadas = mexidas.filter((v) => v.estado === 'apagada')
    casarPorPerto(comOnde(apagadas.filter((v) => !comPar.has(v.n))), livres.filter((v) => !par.has(v.n)), Number.POSITIVE_INFINITY).forEach((antiga, n) => par.set(n, antiga))
    for (const v of livres) if (!par.has(v.n) && apagadas.some(mesmas(v)) && avulsas.filter(mesmas(v)).every((w) => w.estado === 'apagada')) apagar(v)
    arrumarAsNovas(livres.filter((v) => !par.has(v.n) && !trocas.has(chave(v.tipo, v.id))))
  }

  // ------------------------------------------------ cada uma como fica
  const tabelas = new Map<TipoEmLista, Map<string, string>>()
  for (const [n, antiga] of par) {
    const [nova, velha] = [daNova.get(n), daAntiga.get(antiga)]
    if (nova === undefined || velha === undefined || !emLista(nova.tipo)) continue
    tabelas.set(nova.tipo, (tabelas.get(nova.tipo) ?? new Map<string, string>()).set(nova.id, velha.id))
  }
  const base = comOsNumeros(depois, tabelas)
  const paredes = base.walls.map((w) => ({ w, meia: (typeof w.thickness === 'number' ? w.thickness : 0) / 2 + grid * NA_PAREDE }))
  const paredesDeAntes = antes.walls.map((w) => ({ w, meia: (typeof w.thickness === 'number' ? w.thickness : 0) / 2 + grid * NA_PAREDE }))
  const naParede = (lista: typeof paredes, { x, y }: RegionPoint, piso: number): boolean => lista.some(({ w, meia }) => (w.piso ?? 0) === piso && trocas.get(chave('parede', w.id)) !== null && distanciaAoTrecho(x, y, w.x1, w.y1, w.x2, w.y2) < meia)
  /** Para o mesmo canto relativo, ou o mais perto que serve. */
  const passoPara = (meio: RegionPoint, piso: number, procura: boolean): Passo => {
    const [quer, dentro] = [destino(meio, piso), naCaixa(meio, lote)]
    if (mesmaPlanta || !procura) return passoDe(meio, quer, dentro ? graus : 0)
    const jaEstava = naParede(paredesDeAntes, meio, piso)
    const achado = maisPerto(quer, loteNovo, grid, (p) => (!dentro || naCaixa(p, loteNovo)) && (jaEstava || !naParede(paredes, p, piso)))
    if (achado === null) naoCouberam += 1
    else if (Math.hypot(achado.x - quer.x, achado.y - quer.y) > 1) andaram += 1
    return passoDe(meio, achado ?? quer, dentro ? graus : 0)
  }
  const passoDela = (tipo: TipoDePeca, peca: Peca): Passo => {
    const caixa = caixaDela(tipo, peca, grid)
    return caixa === null ? PARADO : passoPara(meioDa(caixa), pisoDela(peca), AVULSAS.has(tipo))
  }
  const acharFeita = achador(base)
  const comPar = new Set(par.values())
  for (const velha of velhas) {
    const { tipo, id, agora, estado } = velha
    if (!emLista(tipo) || trocas.has(chave(tipo, id))) continue
    if (comPar.has(velha.n)) {
      const nova = acharFeita(tipo, id)
      if (estado === 'deFora') deixarDeFora(velha)
      else if (estado === 'apagada') apagar(velha)
      else if (nova !== undefined && agora !== undefined) {
        // Com a mesma planta a sala dele continua onde está, e a peça que a seguiu também.
        const naSala = mesmaPlanta && velha.levada !== undefined ? seguir(tipo, id, nova, virada(velha.levada, quartos)) : nova
        if (estado === 'mexida') trocas.set(chave(tipo, id), juntar(velha, naSala, passoDela(tipo, agora), mesmaPlanta, grid))
      }
      continue
    }
    if (agora === undefined || !ehDele(velha) || inteiras.some((g) => g.tipos.has(id))) continue
    // A parede de uma sala que na planta nova tem menos paredes: solta, ela cortaria o arranjo novo.
    if (resolvidas.has(velha.n)) sairam += 1
    else entrarSozinha(tipo, agora)
  }
  for (const { tipo, peca } of suasAvulsas.values()) if (emLista(tipo)) entrarSozinha(tipo, peca)
  function entrarSozinha(tipo: TipoEmLista, peca: Peca): void {
    const levada = pecaLevada(tipo, peca, passoDela(tipo, peca), grid)
    entram.push({ tipo, peca: levada })
    marcar(tipo, levada)
  }
  // Ele pintou a sala inteira, e a nova tem mais paredes: as que sobram seguem a parede dele mais perto.
  for (const g of gruposDeAntes) {
    const nova = novoGrupo.get(parDaSala.get(g.sala) ?? -1)
    const pintadas = velhasDoGrupo(g).filter((v) => v.tipo === 'parede')
    if (nova === undefined || !par.has(nova.sala) || pintadas.length === 0 || ficaInteira(g) || pintadas.some((v) => v.estado !== 'mexida')) continue
    const leva = deCaixaEmCaixa(g.caixa, nova.caixa, quartos)
    for (const n of nova.membros) {
      const v = daNova.get(n)
      if (v === undefined || v.tipo !== 'parede' || v.caixa === null || par.has(n)) continue
      const aqui = meioDa(v.caixa)
      const perto = pintadas.map((velha) => ({ velha, d: velha.caixa === null ? Number.POSITIVE_INFINITY : Math.hypot(leva(meioDa(velha.caixa)).x - aqui.x, leva(meioDa(velha.caixa)).y - aqui.y) })).reduce((a, b) => (b.d < a.d ? b : a)).velha
      trocas.set(chave('parede', v.id), { ...juntar(perto, acharFeita('parede', v.id) ?? v.peca, PARADO, true, grid), id: v.id })
    }
  }

  // ------------------------------------------------ o mapa
  const comElas = TIPOS_EM_LISTA.reduce((atual, tipo) => {
    const lista = listaDe(atual, tipo)
    const [chegam, estao] = [entram.filter((e) => e.tipo === tipo).map((e) => e.peca), new Set(lista.map((p) => p.id))]
    if (chegam.length === 0 && !lista.some((p) => trocas.has(chave(tipo, p.id)))) return atual
    return comLista(atual, tipo, [...lista.flatMap((p): Peca[] => { const troca = trocas.get(chave(tipo, p.id)); return troca === null ? [] : [troca ?? p] }), ...chegam.filter((p) => !estao.has(p.id))])
  }, base)
  const salasAgora = new Map(comElas.regions.map((r) => [r.id, r]))
  const salasDeAntes = new Set(era.pecas.filter((p) => p.tipo === 'sala').map((p) => p.id))
  const jaTem = new Set((comElas.gente ?? []).map((a) => a.id))
  // A gente que ele pôs numa sala do lugar segue a sala; a do próprio lugar, na sala que não existe mais, não tem onde ficar.
  const daGente = (comElas.gente ?? []).filter((area) => area.mancha !== undefined || salasAgora.has(area.sala) || !(salasDeAntes.has(area.sala) || doRegistro.has(area.id)))
  const ficouGente = new Set(daGente.map((a) => a.id))
  sairam += velhas.filter((v) => v.tipo === 'gente' && v.estado === 'mexida' && !ficouGente.has(v.id)).length
  const deSala = (antes.gente ?? []).filter((area) => salasDeAntes.has(area.sala) && !doRegistro.has(area.id) && !jaTem.has(area.id) && salasAgora.has(area.sala)).map((area): AreaDeGente => {
    const [eraAssim, ficou] = [antes.regions.find((r) => r.id === area.sala), salasAgora.get(area.sala)]
    return area.pedaco === undefined || eraAssim === undefined || ficou === undefined ? area : { ...area, pedaco: pedacoComASala(area.pedaco, eraAssim, ficou) }
  })
  const comGente = comLista(comElas, 'gente', daGente.length === comElas.gente?.length && deSala.length === 0 ? listaDe(comElas, 'gente') : [...daGente, ...deSala])
  const semSalas = semOQueMoraNasSalas(comGente, new Set([...salasDeAntes].filter((id) => !salasAgora.has(id))))

  const pecas: PecaDoRegistro[] = [
    ...novo.pecas.map((p): PecaDoRegistro => {
      const id = (emLista(p.tipo) ? tabelas.get(p.tipo)?.get(p.id) : undefined) ?? p.id
      return { ...p, id, ...notas.get(chave(p.tipo, id)) }
    }),
    ...ficaramSemPar.filter((p) => p.tipo !== 'gente' || semSalas.gente?.some((a) => a.id === p.id) === true),
  ]
  return {
    map: { ...semSalas, floor: comOChaoEmOrdem(antes, semSalas, pecas) }, pecas, passoPara,
    ...(novo.placa === undefined ? {} : { placa: tabelas.get('objeto')?.get(novo.placa) ?? novo.placa }),
    conta: () => ({ ficaram: velhas.filter(aMaoDele).length + suas.length - sairam, andaram, naoCouberam, sairam, novasDeFora }),
  }
}
const virada = ([x, y]: readonly [number, number], quartos: number): readonly [number, number] => (quartos === 0 ? [x, y] : virada([-y, x], quartos - 1))
/** O meio da peça a menos disto da parede, em casas: ela está dentro da parede. */
const NA_PAREDE = 0.12

/** O chão do lugar na altura em que o mestre o via. */
function comOChaoEmOrdem(antes: MapData, { floor, grid }: MapData, pecas: readonly PecaDoRegistro[]): MapData['floor'] {
  const dele = new Set(pecas.filter((p) => p.tipo === 'chao').map((p) => p.id))
  const [resto, doLugar] = [floor.filter((p) => !dele.has(p.id)), floor.filter((p) => dele.has(p.id))]
  // Com um material que não estava ali, vale a ordem da planta: a de antes não sabe onde pô-lo.
  const jaEstavam = doLugar.every((p) => antes.floor.some((q) => q.material === p.material && (q.piso ?? 0) === (p.piso ?? 0)))
  return chaoComOLugar(resto, doLugar, grid, antes.floor, jaEstavam)
}
