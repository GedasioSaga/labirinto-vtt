/**
 * LEVAR DE VERDADE (01/01/2027): o lugar pronto, a cena, a base da Marinha ou a megaestrutura anda inteiro, em casas inteiras, com o que o mestre mudou,
 * pôs ou apagou nele. Nada é montado de novo: são as mesmas peças, com os mesmos números, noutro canto. O passo é o do arrasto de um conjunto
 * (`moveAreaSelection`); aqui entra o que ele não leva (a gente, o elevador, a pintura, o morro da base) e o registro do lugar. Puro.
 */
import { moveAreaSelection } from '../../lib/areaSelection'
import { doEditor, levarSemSelecao } from '../../lib/foraDoMapa/semSelecao'
import { MAP_SIDE_MAX } from '../../lib/mapFactory'
import { selectionToAreaSelection, type SelectionItem } from '../../lib/selectionModel'
import { comCadaTipo } from '../../lib/tiposDoEditor'
import { comRamaisDosMovidos } from '../../lib/trilhosNaSelecao'
import { comPedacosSeguidos } from '../../lib/vida/gente/pedaco'
import type { Agua, MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import type { BaseNoMapa, CrescimentoDoMapa } from '../../types/mapa/marinha'
import type { ManchaDeGente } from '../../types/mapa/manchaDeGente'
import type { MegaNoMapa } from '../../types/mapa/megaestruturas'
import type { FormaDoRelevo } from '../../types/mapa/relevo'
import { ehUmaCena } from '../cenaPronta/cenas'
import { aindaEComoNasceu } from '../cidade/pronta/lugar'
import { baseMexida, marcaDaBase } from '../marinha/marca'
import { marcaDaMega, megaMexida } from '../megaestruturas/marca'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { mover } from '../relevo/aMao/editar'
import { cenaDoRelevo, comOGestoNoRelevo } from '../relevo/noMapa'
import { acharInteiro, oQueEstaNele, pecasNoEditor, pontosDaPintura, type CoisasNele, type ExtraNele, type Inteiro, type RefDoInteiro } from './inteiro'
import { soltoDaCena } from './montar'
import { chaoComOLugar } from './ordemDoChao'
import { comMarca, devolverOsQuarteiroes } from './quarteirao'

/** Em casas inteiras: o lugar nasceu encaixado no quadriculado, e continua nele. */
export interface PassoDoLugar {
  readonly dx: number
  readonly dy: number
}
interface EmPx {
  readonly dx: number
  readonly dy: number
}
type Tamanho = CrescimentoDoMapa['de']

// ---------------------------------------------------------------- o cadeado das peças

const trancada = (p: object): boolean => 'locked' in p && p.locked === true

/** A peça trancada dentro do lugar vai junto: ela só não sai do lugar DENTRO dele. Solta, anda e volta a ficar trancada. */
function semTrancas(map: MapData, ids: ReadonlySet<string>): { readonly map: MapData; readonly trancadas: ReadonlySet<string> } {
  const trancadas = new Set<string>()
  const solto = comCadaTipo(map, (lista) => {
    if (!lista.some((p) => ids.has(p.id) && trancada(p))) return lista
    return lista.map((p) => {
      if (!ids.has(p.id) || !trancada(p)) return p
      trancadas.add(p.id)
      return { ...p, locked: undefined }
    })
  })
  return { map: { ...solto, lockedLayers: [], hiddenLayers: [] }, trancadas }
}

const comAsTrancas = (map: MapData, antes: MapData, trancadas: ReadonlySet<string>): MapData => ({
  ...(trancadas.size === 0 ? map : comCadaTipo(map, (lista) => (lista.some((p) => trancadas.has(p.id)) ? lista.map((p) => (trancadas.has(p.id) ? { ...p, locked: true } : p)) : lista))),
  lockedLayers: antes.lockedLayers, hiddenLayers: antes.hiddenLayers,
})

// ---------------------------------------------------------------- o que o arrasto de um conjunto não leva

const andou = ({ dx, dy }: EmPx) => (p: RegionPoint): RegionPoint => ({ x: p.x + dx, y: p.y + dy })
const manchaLevada = (m: ManchaDeGente, { dx, dy }: EmPx): ManchaDeGente => ({ ...m, coluna: m.coluna + Math.round(dx / m.casa), linha: m.linha + Math.round(dy / m.casa) })

/** O arrasto de um conjunto arredonda a água e o barranco; aqui eles andam exatos, senão o lugar só levado já contaria como mexido. */
function aguaLevada(agora: Agua, era: Agua, px: EmPx): Agua {
  if (agora.pontos === era.pontos) return agora
  const anda = andou(px)
  const anel = (pares: number[]): number[] => pares.map((v, i) => v + (i % 2 === 0 ? px.dx : px.dy))
  return {
    ...agora, pontos: era.pontos.map(anda), ...(era.areia === undefined ? {} : { areia: era.areia.map((t) => ({ ...t, pontos: t.pontos.map(anda) })) }),
    ...(era.bancos === undefined ? {} : { bancos: era.bancos.map(anel) }), ...(era.ilhas === undefined ? {} : { ilhas: era.ilhas.map(anel) }),
  }
}

/** A água e o barranco de `ids`, no lugar exato. */
function terrenoExato(antes: MapData, map: MapData, ids: ReadonlySet<string>, px: EmPx): MapData {
  const [aguas, riscos] = [new Map((antes.aguas ?? []).map((a) => [a.id, a])), new Map((antes.barranco?.riscos ?? []).map((r) => [r.id, r]))]
  return {
    ...map,
    ...(map.aguas === undefined ? {} : { aguas: map.aguas.map((a) => { const era = ids.has(a.id) ? aguas.get(a.id) : undefined; return era === undefined ? a : aguaLevada(a, era, px) }) }),
    ...(map.barranco === undefined ? {} : { barranco: { ...map.barranco, riscos: map.barranco.riscos.map((r) => { const era = ids.has(r.id) ? riscos.get(r.id) : undefined; return era === undefined || era.pontos === r.pontos ? r : { ...r, pontos: era.pontos.map(andou(px)) } }) } }),
  }
}

function pinturaLevada(passo: PinceladaDeTextura, px: EmPx): PinceladaDeTextura {
  const pontos = pontosDaPintura(passo)
  if (pontos === null) return passo
  if ('pontos' in passo) return { ...passo, pontos: pontos.map(andou(px)) }
  return 'alvo' in passo ? { ...passo, alvo: { tipo: 'area', pontos: pontos.map(andou(px)) } } : passo
}

/** A gente na rua, o elevador e a pintura. O pedaço de gente numa sala segue a sala. */
function comOsExtras(antes: MapData, map: MapData, inteiro: Inteiro, extras: readonly ExtraNele[], px: EmPx): MapData {
  const doTipo = (tipo: ExtraNele['tipo']): ReadonlySet<string> => new Set([...extras.filter((e) => e.tipo === tipo).map((e) => e.id), ...inteiro.pecas.filter((p) => p.tipo === tipo).map((p) => p.id)])
  const [gente, plataformas, pinturas] = [doTipo('gente'), doTipo('plataforma'), doTipo('pintura')]
  const comElas = comPedacosSeguidos(antes, map)
  return {
    ...comElas,
    ...(comElas.gente === undefined ? {} : { gente: comElas.gente.map((a) => (gente.has(a.id) && a.mancha !== undefined ? { ...a, mancha: manchaLevada(a.mancha, px) } : a)) }),
    ...(map.plataformas === undefined ? {} : { plataformas: map.plataformas.map((p) => (plataformas.has(p.id) ? { ...p, x: p.x + px.dx, y: p.y + px.dy } : p)) }),
    ...(map.texturas === undefined || pinturas.size === 0 ? {} : { texturas: map.texturas.map((t) => (pinturas.has(t.id) ? pinturaLevada(t, px) : t)) }),
  }
}

/** O mar que ia até a borda do mapa continua indo: só a costa e as ilhas andam. Levado inteiro, ele deixaria uma tira seca na beira. */
function marAteABorda(antes: Agua, agora: Agua, { caixa }: Inteiro, [eraX, eraY]: Tamanho, [ficouX, ficouY]: Tamanho): Agua {
  const xs = antes.pontos.map((p) => p.x)
  if (antes.reto !== true || Math.max(...xs) - Math.min(...xs) <= caixa.maxX - caixa.minX + 1) return agora
  const naBorda = (era: number, ficou: number, lado: number, novo: number): number => (era <= 1 ? era : era >= lado - 1 ? novo : ficou)
  return { ...agora, pontos: agora.pontos.map((p, i) => ({ x: naBorda(antes.pontos[i].x, p.x, eraX, ficouX), y: naBorda(antes.pontos[i].y, p.y, eraY, ficouY) })) }
}

/** As formas do relevo que a base pôs, no canto novo, com as plantas que o mestre pintou nelas. */
function comOsMorros(map: MapData, { pecas, piso }: Inteiro, { dx, dy }: EmPx): MapData {
  const porAndar = new Map<number, string[]>()
  for (const p of pecas) if (p.tipo === 'relevo') porAndar.set(p.piso ?? piso, [...(porAndar.get(p.piso ?? piso) ?? []), p.id])
  return [...porAndar].reduce((atual, [andar, ids]) => {
    const { piso: era, medida } = cenaDoRelevo(atual, andar)
    const presas = new Set(era.formas.filter((f) => ids.includes(f.id) && f.trancada === true).map((f) => f.id))
    const feito = mover({ piso: { ...era, formas: era.formas.map((f): FormaDoRelevo => (presas.has(f.id) ? { ...f, trancada: undefined } : f)) }, medida }, ids, dx / era.grade, dy / era.grade)
    return comOGestoNoRelevo(atual, andar, { ...feito, piso: { ...feito.piso, formas: feito.piso.formas.map((f): FormaDoRelevo => (presas.has(f.id) ? { ...f, trancada: true } : f)) } }).map
  }, map)
}

// ---------------------------------------------------------------- a ordem do que se vê

/** Quem chega fica por cima do que já estava no canto novo, como um lugar recém-posto. A ordem entre as peças dele é a mesma. */
function porCima<T extends { readonly id: string }>(lista: T[], ids: ReadonlySet<string>): T[] {
  const dele = lista.filter((p) => ids.has(p.id))
  return dele.length === 0 || dele.length === lista.length ? lista : [...lista.filter((p) => !ids.has(p.id)), ...dele]
}

function naOrdem(antes: MapData, map: MapData, doLugar: ReadonlySet<string>, doMestre: ReadonlySet<string>): MapData {
  const todos = new Set([...doLugar, ...doMestre])
  const [resto, dele, dela] = [map.floor.filter((p) => !todos.has(p.id)), map.floor.filter((p) => doLugar.has(p.id)), map.floor.filter((p) => doMestre.has(p.id))]
  return {
    ...map,
    // O chão que o mestre pintou dentro do lugar continua por cima do dele.
    floor: [...chaoComOLugar(resto, dele, map.grid, antes.floor, true), ...dela],
    regions: porCima(map.regions, todos), props: porCima(map.props, todos), drawings: porCima(map.drawings, todos),
    ...(map.carimbos === undefined ? {} : { carimbos: porCima(map.carimbos, todos) }), ...(map.aguas === undefined ? {} : { aguas: porCima(map.aguas, todos) }),
  }
}

// ---------------------------------------------------------------- o registro

const iguais = (a: Tamanho, b: Tamanho): boolean => a[0] === b[0] && a[1] === b[1]

/** O mapa cresceu de novo por ele: tirado, volta até o começo. Se o mestre mudou o tamanho no meio, o tamanho é dele. */
function comOCrescimento<T extends { readonly cresceu?: CrescimentoDoMapa }>(registro: T, era: Tamanho, ficou: Tamanho): T {
  if (iguais(era, ficou) || (registro.cresceu !== undefined && !iguais(registro.cresceu.para, era))) return registro
  return { ...registro, cresceu: { de: registro.cresceu?.de ?? era, para: ficou } }
}

function comORegistro(antes: MapData, map: MapData, inteiro: Inteiro, { dx, dy }: EmPx, fechaOQuarteirao: boolean): MapData {
  const [era, ficou]: [Tamanho, Tamanho] = [[antes.width, antes.height], [map.width, map.height]]
  if (inteiro.qual === 'lugar') {
    const { registro, dentro } = inteiro
    const quais = new Set([registro, ...dentro].map((l) => l.id))
    const levar = ({ abriu, ...l }: LugarNoMapa): LugarNoMapa => {
      const novo: LugarNoMapa = { ...l, ...(abriu === undefined || fechaOQuarteirao ? {} : { abriu }), x: l.x + dx, y: l.y + dy }
      return ehUmaCena(novo) ? comOCrescimento(novo, era, ficou) : novo
    }
    const lugares = (map.lugares ?? []).map((l) => (quais.has(l.id) ? levar(l) : l))
    const novo = lugares.find((l) => l.id === registro.id)
    return { ...map, lugares: novo === undefined ? lugares : soltoDaCena(lugares, novo) }
  }
  // O mestre não mexeu nas peças: ela só mudou de canto, e Refazer continua sem perguntar.
  if (inteiro.qual === 'base') {
    const nova = ({ marca, pecas, x, y, ...b }: BaseNoMapa): BaseNoMapa => comOCrescimento({ ...b, pecas, x: x + dx, y: y + dy, marca: baseMexida(antes, inteiro.registro) ? marca : marcaDaBase(map, pecas, inteiro.piso) }, era, ficou)
    return { ...map, basesDaMarinha: map.basesDaMarinha?.map((b) => (b.id === inteiro.registro.id ? nova(b) : b)) }
  }
  const nova = ({ marca, pecas, x, y, ...m }: MegaNoMapa): MegaNoMapa => comOCrescimento({ ...m, pecas, x: x + dx, y: y + dy, marca: megaMexida(antes, inteiro.registro) ? marca : marcaDaMega(map, pecas) }, era, ficou)
  return { ...map, megaestruturas: map.megaestruturas?.map((m) => (m.id === inteiro.registro.id ? nova(m) : m)) }
}

// ---------------------------------------------------------------- levar

const NADA: CoisasNele = { itens: [], extras: [] }

/**
 * O mapa com ele `passo` casas adiante. `comAsSoltas` = a ficha, o pino e o que o mestre pôs no terreno, fora das salas, também vão. `null` = ele não
 * está mais no mapa, ou o passo o poria fora do maior mapa que existe.
 */
export function levado(map: MapData, ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean): MapData | null {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return null
  const { grid } = map
  const px: EmPx = { dx: Math.round(passo.dx) * grid, dy: Math.round(passo.dy) * grid }
  if (px.dx === 0 && px.dy === 0) return map
  const { caixa } = inteiro
  const [largura, altura] = [Math.max(map.width, Math.ceil((caixa.maxX + px.dx) / grid)), Math.max(map.height, Math.ceil((caixa.maxY + px.dy) / grid))]
  if (caixa.minX + px.dx < 0 || caixa.minY + px.dy < 0 || largura > Math.max(MAP_SIDE_MAX, map.width) || altura > Math.max(MAP_SIDE_MAX, map.height)) return null

  const { dentro, soltas } = oQueEstaNele(map, inteiro)
  const suas = comAsSoltas ? soltas : NADA
  const itens = [...dentro.itens, ...suas.itens]
  const dele: readonly SelectionItem[] = pecasNoEditor(inteiro)
  const daMao: readonly SelectionItem[] = doEditor(itens)
  const [idsDele, idsDaMao] = [new Set(dele.map((i) => i.id)), new Set(daMao.map((i) => i.id))]
  const { map: solto, trancadas } = semTrancas(map, new Set([...idsDele, ...idsDaMao]))
  const selecao = selectionToAreaSelection([...dele, ...daMao])
  const movido = comRamaisDosMovidos(solto, terrenoExato(solto, moveAreaSelection(solto, selecao, px.dx, px.dy), new Set([...idsDele, ...idsDaMao]), px), selecao.trilhos)
  const comTudo = comOsExtras(solto, levarSemSelecao(movido, itens, px).map, inteiro, [...dentro.extras, ...suas.extras], px)
  const eram = new Map((map.aguas ?? []).filter((a) => idsDele.has(a.id)).map((a) => [a.id, a]))
  const noTamanho: MapData = {
    ...comTudo, width: largura, height: altura,
    ...(comTudo.aguas === undefined || eram.size === 0 ? {} : {
      aguas: comTudo.aguas.map((a) => {
        const era = eram.get(a.id)
        return era === undefined ? a : marAteABorda(era, a, inteiro, [map.width * grid, map.height * grid], [largura * grid, altura * grid])
      }),
    }),
  }
  const ordenado = comAsTrancas(naOrdem(map, noTamanho, idsDele, idsDaMao), map, trancadas)
  const dePe = inteiro.qual === 'lugar' ? ordenado : comAsMuralhasNoLugar(comOsMorros(ordenado, inteiro, px))
  // O quarteirão que tinha aberto para ele fecha de novo, com as casas e os becos de antes. Se ele só chegou para o lado, o quarteirão continua dele.
  const aindaNele = Math.abs(px.dx) < caixa.maxX - caixa.minX && Math.abs(px.dy) < caixa.maxY - caixa.minY
  const abriram = inteiro.qual === 'lugar' && !aindaNele ? [inteiro.registro, ...inteiro.dentro].filter((l) => l.abriu !== undefined) : []
  const pronto = comORegistro(map, dePe, inteiro, px, !aindaNele)
  return abriram.length === 0 ? pronto : comMarca(devolverOsQuarteiroes(pronto, abriram), aindaEComoNasceu(map))
}
