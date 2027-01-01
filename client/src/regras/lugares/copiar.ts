/**
 * COPIAR O LUGAR INTEIRO (01/01/2027): outro igual, com o que o mestre mudou, pôs nas salas ou apagou. O recorte só com as peças dele ganha números novos
 * (`cloneSceneMap`, a mesma cópia de "Duplicar cena"), anda até o canto apontado (`levado`) e entra no mapa. Ficha, pino e o que está no terreno, fora
 * das salas, não se copiam. Puro, menos o sorteio dos números.
 */
import { cloneSceneMap } from '../../lib/entityClone'
import { doEditor } from '../../lib/foraDoMapa/semSelecao'
import { comCadaTipo } from '../../lib/tiposDoEditor'
import type { Agua, MapData } from '../../types/map'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import { baseMexida, marcaDaBase } from '../marinha/marca'
import { marcaDaMega, megaMexida } from '../megaestruturas/marca'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { copiar } from '../relevo/aMao/copiar'
import { alturasDoAndar, comOGestoNoRelevo } from '../relevo/noMapa'
import { acharInteiro, oQueEstaNele, type CoisasNele, type Inteiro, type PecaDoInteiro, type RefDoInteiro } from './inteiro'
import { levado, type PassoDoLugar } from './levar'
import { chaoComOLugar } from './ordemDoChao'

export interface InteiroCopiado {
  readonly map: MapData
  readonly ref: RefDoInteiro
}

/** O mar que vai até a borda do mapa é do primeiro: o da cópia fica no terreno dela, senão alagaria os dois. */
function marNoTerreno(agua: Agua, { caixa: { minX, minY, maxX, maxY } }: Inteiro): Agua {
  const xs = agua.pontos.map((p) => p.x)
  if (agua.reto !== true || Math.max(...xs) - Math.min(...xs) <= maxX - minX + 1) return agua
  return { ...agua, pontos: [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }] }
}

/** Só as peças dele e o que o mestre pôs nas salas, com número novo no que a cópia da cena deixa como está. */
function recortado(map: MapData, inteiro: Inteiro, dentro: CoisasNele, novoId: () => string): MapData {
  const fica = new Set([...inteiro.pecas.map((p) => p.id), ...doEditor(dentro.itens).map((i) => i.id), ...dentro.extras.map((e) => e.id)])
  const salas = new Set(map.regions.filter((r) => fica.has(r.id)).map((r) => r.id))
  const novos = new Map<string, string>()
  const comOutro = <T extends { readonly id: string }>(p: T): T => {
    const id = novoId()
    novos.set(p.id, id)
    return { ...p, id }
  }
  const dele = <T extends { readonly id: string }>(lista: readonly T[] | undefined, tambem: (p: T) => boolean = () => false): T[] => (lista ?? []).filter((p) => fica.has(p.id) || tambem(p)).map(comOutro)
  const vivas = new Set<string>()
  const so = comCadaTipo({ ...map, walls: map.walls.filter((w) => fica.has(w.id) || (w.regionId !== undefined && salas.has(w.regionId))) }, (lista, tipo) => {
    const ficam = tipo === 'wall' ? lista : lista.filter((p) => fica.has(p.id))
    for (const p of ficam) vivas.add(p.id)
    return ficam
  })
  const trilhos = dele(so.trilhos)
  const feito: MapData = {
    ...so, lines: [], markers: [], pins: [], trilhos,
    aguas: dele(so.aguas).map((a) => marNoTerreno(a, inteiro)), carimbos: dele(so.carimbos), abismos: dele(so.abismos), plataformas: dele(map.plataformas),
    ...(so.barranco === undefined ? {} : { barranco: { ...so.barranco, riscos: dele(so.barranco.riscos) } }),
    trens: dele(map.trens).map((t) => ({ ...t, trilho: novos.get(t.trilho) ?? t.trilho, vagoes: t.vagoes.map((v) => ({ ...v, id: novoId() })) })),
    // A gente na rua tem por sala o próprio número.
    gente: dele(map.gente, (a) => salas.has(a.sala)).map((a) => ({ ...a, sala: novos.get(a.sala) ?? a.sala })),
    texturas: dele(map.texturas, (passo) => (passo.tipo === 'sala' ? salas.has(passo.regiao) : 'alvo' in passo && passo.alvo.tipo === 'regiao' && salas.has(passo.alvo.id))),
    gatilhos: dele(map.gatilhos, (g) => salas.has(g.regionId)), conveyors: dele(map.conveyors, (c) => salas.has(c.roomId)),
    cidade: undefined, alturas: undefined, cavernas: undefined, penhascos: undefined, grupos: undefined, moradia: undefined, bancasDaFeira: undefined, festaNoMapa: undefined, arrumacoesGuardadas: undefined, desafios: undefined, documentos: undefined, hazards: undefined, perigos: undefined,
    lugares: undefined, basesDaMarinha: undefined, megaestruturas: undefined,
  }
  // A que o mestre apagou continua na lista, e a lista é o que diz que ela falta; com o número da primeira, a cópia responderia por ela.
  const outro = <P extends PecaDoInteiro>(pecas: readonly P[]): P[] => pecas.map((p) => ({ ...p, id: novos.get(p.id) ?? (vivas.has(p.id) ? p.id : novoId()) }))
  if (inteiro.qual === 'base') return { ...feito, basesDaMarinha: [{ ...inteiro.registro, id: novoId(), cresceu: undefined, pecas: outro(inteiro.registro.pecas.filter((p) => p.tipo !== 'relevo')) }] }
  if (inteiro.qual === 'mega') return { ...feito, megaestruturas: [{ ...inteiro.registro, id: novoId(), cresceu: undefined, pecas: outro(inteiro.registro.pecas) }] }
  const numeros = new Map([inteiro.registro, ...inteiro.dentro].map((l) => [l.id, novoId()]))
  return {
    ...feito,
    // O quarteirão que abriu para o primeiro é dele; e a hora, o fundo e o ar da cena já são os do mapa.
    lugares: [inteiro.registro, ...inteiro.dentro].map(({ abriu: _so, cresceu: _dele, pos: _jaPostos, dentro, ...l }): LugarNoMapa => ({
      ...l, id: numeros.get(l.id) ?? l.id, pecas: outro(l.pecas), ...(dentro === undefined ? {} : { dentro: dentro.flatMap((d) => numeros.get(d) ?? []) }),
    })),
  }
}

/** A lista com mais estas no fim; sem nenhuma, o campo nem aparece. */
const comMais = <C extends string, T>(campo: C, antes: readonly T[] | undefined, mais: readonly T[] | undefined): Partial<Record<C, T[]>> =>
  mais === undefined || mais.length === 0 ? {} : ({ [campo]: [...(antes ?? []), ...mais] } as Partial<Record<C, T[]>>) // as: a chave calculada é o próprio `campo`

/** O que a cópia levou entra no mapa por cima do que já havia ali, como um lugar recém-posto. */
function juntos(map: MapData, copia: MapData): MapData {
  // As peças da cena e as de cada lugar de dentro: o asfalto que ficasse de fora subiria por cima da faixa de pedestres, na cópia e na primeira.
  const registros: readonly { readonly pecas: readonly { readonly id: string }[] }[] = [...(copia.lugares ?? []), ...(copia.basesDaMarinha ?? []), ...(copia.megaestruturas ?? [])]
  const doLugar = new Set(registros.flatMap((r) => r.pecas.map((p) => p.id)))
  return {
    ...map, width: copia.width, height: copia.height,
    floor: [...chaoComOLugar(map.floor, copia.floor.filter((p) => doLugar.has(p.id)), map.grid, map.floor, true), ...copia.floor.filter((p) => !doLugar.has(p.id))],
    walls: [...map.walls, ...copia.walls], regions: [...map.regions, ...copia.regions], props: [...map.props, ...copia.props], stairs: [...map.stairs, ...copia.stairs], lights: [...map.lights, ...copia.lights],
    tokens: [...map.tokens, ...copia.tokens], drawings: [...map.drawings, ...copia.drawings], concealZones: [...map.concealZones, ...copia.concealZones],
    ...comMais('carimbos', map.carimbos, copia.carimbos), ...comMais('aguas', map.aguas, copia.aguas), ...comMais('abismos', map.abismos, copia.abismos), ...comMais('trilhos', map.trilhos, copia.trilhos), ...comMais('trens', map.trens, copia.trens),
    ...comMais('plataformas', map.plataformas, copia.plataformas), ...comMais('gente', map.gente, copia.gente), ...comMais('texturas', map.texturas, copia.texturas), ...comMais('gatilhos', map.gatilhos, copia.gatilhos), ...comMais('conveyors', map.conveyors, copia.conveyors),
    ...(copia.barranco === undefined || copia.barranco.riscos.length === 0 ? {} : { barranco: { ...(map.barranco ?? copia.barranco), riscos: [...(map.barranco?.riscos ?? []), ...copia.barranco.riscos] } }),
    ...comMais('lugares', map.lugares, copia.lugares), ...comMais('basesDaMarinha', map.basesDaMarinha, copia.basesDaMarinha), ...comMais('megaestruturas', map.megaestruturas, copia.megaestruturas),
  }
}

/** Os morros da base copiada, com o número que cada um ganhou no andar dele. */
function comOsMorros(map: MapData, { pecas, piso }: Inteiro, passo: PassoDoLugar): { readonly map: MapData; readonly pecas: readonly (PecaDoInteiro & { readonly tipo: 'relevo' })[] } {
  const nasceram: (PecaDoInteiro & { readonly tipo: 'relevo' })[] = []
  let atual = map
  for (const andar of new Set(pecas.flatMap((p) => (p.tipo === 'relevo' ? [p.piso ?? piso] : [])))) {
    const grade = alturasDoAndar(atual, andar)?.grade ?? map.grid
    const ids = pecas.filter((p) => p.tipo === 'relevo' && (p.piso ?? piso) === andar).map((p) => p.id)
    const feito = copiar(atual, andar, ids, undefined, [(passo.dx * map.grid) / grade, (passo.dy * map.grid) / grade])
    atual = comOGestoNoRelevo(atual, andar, feito).map
    for (const id of feito.ids) nasceram.push({ tipo: 'relevo', id, ...(andar === piso ? {} : { piso: andar }) })
  }
  return { map: atual, pecas: nasceram }
}

/** O mapa com mais um igual `passo` casas adiante. `null` = ele não está mais no mapa, ou a cópia ficaria fora do maior mapa que existe. */
export function copiado(map: MapData, ref: RefDoInteiro, passo: PassoDoLugar, novoId: () => string): InteiroCopiado | null {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return null
  const recorte = recortado(map, inteiro, oQueEstaNele(map, inteiro).dentro, novoId)
  const copia = cloneSceneMap(recorte, map.id, map.name, new Set())
  const [no] = ref.qual === 'lugar' ? (copia.lugares ?? []) : ref.qual === 'base' ? (copia.basesDaMarinha ?? []) : (copia.megaestruturas ?? [])
  const foi = no === undefined ? null : levado(copia, { qual: ref.qual, id: no.id }, passo, false)
  if (no === undefined || foi === null) return null
  const nova: RefDoInteiro = { qual: ref.qual, id: no.id }
  const junto = juntos(map, foi)
  if (inteiro.qual === 'lugar') return { map: junto, ref: nova }
  // A marca diz se o mestre mexeu: a da cópia de uma que ele não mexeu confere com ela, no canto novo.
  if (inteiro.qual === 'mega') {
    if (megaMexida(map, inteiro.registro)) return { map: junto, ref: nova }
    return { map: { ...junto, megaestruturas: junto.megaestruturas?.map((m) => (m.id === no.id ? { ...m, marca: marcaDaMega(junto, m.pecas) } : m)) }, ref: nova }
  }
  const comMorros = comOsMorros(junto, inteiro, passo)
  const dePe = comAsMuralhasNoLugar(comMorros.map)
  const mexida = baseMexida(map, inteiro.registro)
  const basesDaMarinha = dePe.basesDaMarinha?.map((b) => {
    if (b.id !== no.id) return b
    // Na mesma ordem de antes: é por ela que a marca confere.
    const [morros, outras] = [[...comMorros.pecas], [...b.pecas]]
    const pecas = inteiro.registro.pecas.flatMap((p) => (p.tipo === 'relevo' ? morros.shift() : outras.shift()) ?? [])
    return { ...b, pecas, marca: mexida ? b.marca : marcaDaBase(dePe, pecas, inteiro.piso) }
  })
  return { map: { ...dePe, basesDaMarinha }, ref: nova }
}
