import { acabarNoMundo } from './acabamento/indice'
import { vestirDeHoje } from './acabamento/vestirDeHoje'
import type { MapData, Prop, Region } from '../../types/map'
import { criarMovel, ehMovelDoChao, normalizarFormaDosPratos } from '../../lib/doMobilia/catalogo'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { EPOCA_PADRAO, PADRAO_PADRAO, type FaltaDoArranjo, type ZonaDoArranjo } from './arranjo'
import { temParedeDeDentro } from './casaInteira'
import { tirarOsSoltos, trocarOsMoveis, type CitadoQueFicou, type ListasDeFora } from './citados'
import type { PecaPosta } from './colocacao'
import { gradeDaSala, noPoligono, objetosDaSala } from './gradeDaSala'
import { comOMeioDaSala } from './meioDaSala'
import { comQuemEstaDePe, emPeNaSala } from './emPeNaSala'
import { conferirNoMundo } from './naFace'
import { frentesDasJanelas } from './janelasLivres'
import { modeloDeInterior, type ModeloDeInterior } from './modelos'
import { casaDividida } from './planta/casaDividida'
import { comAQuantidade } from './quantidadeNaSala'
import { ehModeloDaRegua } from './regua/comodos'
import { conferirSala } from './regua/faltas'
import { saidaCheia } from './outroCaminho'
import { outraSala, type SalaPronta } from './outraSala'
import type { OpcoesDaSaida } from './saidaDaVez'

/*
 * MOBILIAR UMA SALA (interiores prontos, I3): o mapa com o modelo posto na sala. Puro: a fatia
 * (`stores/mapa/fatiaDoInterior.ts`) chama e põe o resultado no Ctrl+Z. Os móveis viram `Prop` com `mobilia`, iguais
 * aos postos à mão, no piso da sala, fora de grupo (Ctrl+G fica com o mestre).
 */

/** Sala já mobiliada: tira os soltos ("Trocar os móveis") ou põe por cima ("Somar aos que estão"). */
export type ModoDoInterior = 'trocar' | 'somar'

export interface PedidoDoInterior {
  readonly salaId: string
  readonly modeloId: string
  readonly modo: ModoDoInterior
  /** A vez da escolha (`saidaDaVez`). No "Outro", a vez em que a procura começa. */
  readonly vez: number
  /** O "Outro": a primeira vez, de `vez` em diante, cuja sala pronta difere da que o clique anterior pôs (`outraSala.ts`). */
  readonly outro?: boolean
  /**
   * Os móveis que o clique anterior desta escolha pôs: saem antes (o Outro e a troca de modelo não somam), pelo filtro
   * do Trocar (`tirarOsSoltos`): o que ganhou uso no meio fica e vai a `ficaram`.
   */
  readonly tirarAntes?: readonly string[]
  readonly opcoes?: OpcoesDaSaida
  readonly fora?: ListasDeFora
  /** Nenhum móvel na frente das janelas (`janelasLivres.ts`). Ausente = o Mobiliar de sempre, que encosta móvel embaixo delas. */
  readonly janelasLivres?: boolean
}

/** Por que a sala não foi mobiliada. */
export type RecusaDoInterior = 'sem-sala' | 'sem-modelo' | 'sem-casa' | 'parede-de-dentro' | 'dividida'

export interface ResultadoDoInterior<M extends MapData = MapData> {
  readonly map: M
  readonly salaId: string
  /** O piso da sala: é onde os móveis nascem. */
  readonly piso: number
  readonly vez: number
  /** Os ids dos móveis postos agora. */
  readonly postos: readonly string[]
  /** Os soltos que o "Trocar" tirou (os do clique anterior desta escolha não contam). */
  readonly tirados: readonly string[]
  /**
   * O que ficou e vai ao aviso: os citados que o "Trocar" deixou, com quem os cita, e os do clique anterior que ganharam
   * uso no meio (o citado com quem o cita; o que guarda algo, sem citação). Cada um uma vez só.
   */
  readonly ficaram: readonly CitadoQueFicou[]
  readonly faltou: readonly FaltaDoArranjo[]
  /** A variante que o arranjo usou (`Arranjo.variante`; `base` = as peças do modelo). As peças de `faltou` são as dela. */
  readonly variante?: string
  /** Só da Casa inteira: as zonas (o modelo, a variante e os cantos no mundo), para a miniatura e o status. */
  readonly zonas?: readonly ZonaDoArranjo[]
  readonly recusa?: RecusaDoInterior
}

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

/** A peça do arranjo como objeto do mapa: o móvel do catálogo, no centro, giro e pegada que o arranjo deu. */
export function movelDaPeca(peca: PecaPosta, grade: number, id: string, piso: number): Prop {
  const movel = criarMovel(peca.tipo, { x: peca.x, y: peca.y }, grade, id)
  const forma = normalizarFormaDosPratos(peca.tipo, peca.forma)
  const versao = normalizarVersaoDoMovel(peca.tipo, peca.versao)
  return {
    ...movel,
    width: peca.largura,
    height: peca.altura,
    ...(peca.giro === 0 ? {} : { rotation: peca.giro }),
    ...(piso === 0 ? {} : { piso }),
    ...(peca.emCima === true ? { emCima: true } : {}),
    ...(forma === undefined ? {} : { mobiliaForma: forma }),
    ...(versao === undefined ? {} : { mobiliaVersao: versao }),
  }
}

/** A principal e as obrigatórias da variante: a Pouca não as tira. */
function pecasQueFicam(modelo: ModeloDeInterior, variante: string | undefined): { readonly principal: string; readonly ficam: ReadonlySet<string> } {
  const v = modelo.variantes?.find((q) => q.id === variante) ?? modelo
  return { principal: v.principal, ficam: new Set([v.principal, ...v.pecas.filter((p) => p.obrigatoria).map((p) => p.id)]) }
}

/** Mobilia a sala: tira os do clique anterior, troca (ou soma), arranja na vez e põe os móveis. Recusa = o mapa igual. */
export function mobiliarSala<M extends MapData>(map: M, pedido: PedidoDoInterior, novoId: () => string): ResultadoDoInterior<M> {
  const sala = map.regions.find((r) => r.id === pedido.salaId)
  const piso = sala === undefined ? 0 : pisoDe(sala)
  const vazio = { map, salaId: pedido.salaId, piso, vez: pedido.vez, postos: [], tirados: [], ficaram: [], faltou: [] }
  if (sala === undefined || sala.room === undefined) return { ...vazio, recusa: 'sem-sala' }
  // A casa dividida ainda é uma sala só: o Trocar tirava os móveis de todos os cômodos (24/12/2026).
  if (casaDividida(map, sala.id)) return { ...vazio, recusa: 'dividida' }
  const modelo = modeloDeInterior(pedido.modeloId)
  if (modelo === undefined) return { ...vazio, recusa: 'sem-modelo' }
  // Os do clique anterior saem pelo filtro do Trocar: o que ganhou uso no meio (citado, ou com algo dentro) fica.
  const doCliqueAnterior = tirarOsSoltos(map, pedido.tirarAntes ?? [], pedido.fora)
  const base = doCliqueAnterior.map
  const troca = pedido.modo === 'trocar' ? trocarOsMoveis(base, sala.id, pedido.fora) : { map: base, tirados: [], ficaram: [] }
  // O citado do clique anterior que ficou também passa pelo Trocar: entra no aviso uma vez só.
  const jaAvisados = new Set(doCliqueAnterior.ficaram.map((f) => f.propId))
  const ficaram = [...doCliqueAnterior.ficaram, ...troca.ficaram.filter((f) => !jaAvisados.has(f.propId))]
  const semGente = gradeDaSala(troca.map, sala.id)
  if (semGente === null) return { ...vazio, recusa: 'sem-casa' }
  // Nada cai em cima do pino do mestre nem da ficha que está na sala.
  // Nem do objeto de chão que o Trocar deixou (o ralo com automação, o tapete citado): ele tem uso, e embaixo da mesa some.
  const queFicaram = new Set(ficaram.map((f) => f.propId))
  const noChao = troca.map.props.filter((p) => ehMovelDoChao(p.mobilia) && queFicaram.has(p.id))
  const emPe = [...emPeNaSala(map, sala), ...noChao.map((p) => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 })), ...(pedido.janelasLivres === true ? frentesDasJanelas(map, sala) : [])]
  const grade = comQuemEstaDePe(troca.map, semGente, emPe)
  // A Casa inteira não corta zonas por cima de parede de dentro (20/12/2026): recusa com o motivo, o mapa fica igual.
  if (modelo.casaInteira === true && temParedeDeDentro(grade)) return { ...vazio, recusa: 'parede-de-dentro' }
  const opcoes = pedido.opcoes ?? {}
  // A QUANTIDADE (24/12/2026, `quantidadeNaSala.ts`): a sala é sempre a da Média, e a Pouca e a Muita saem dela no fim. A
  // Casa inteira fica com o arranjo dela por quantidade.
  const daRegua = ehModeloDaRegua(modelo.id) ? modelo.id : undefined
  const doArranjo = daRegua === undefined ? opcoes : { ...opcoes, quantidade: undefined }
  // A conferência final no mundo (19/12/2026): com os objetos que ficam na sala e, na Casa inteira, entre as zonas.
  const fixos = [...objetosDaSala(troca.map, sala).map((p) => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 })), ...emPe]
  /** A sala inteira na vez `vez`: o arranjo, a conferência, o meio, a quantidade e as coisas em cima. */
  const naVez = (vez: number): SalaPronta => {
    const arranjo = saidaCheia(grade, modelo, doArranjo, vez)
    const conferidas = conferirNoMundo(grade, arranjo.pecas, arranjo.pecas.map((p) => ehMovelDoChao(p.tipo)), fixos).pecas
    // O MEIO DA SALA (24/12/2026, `meioDaSala.ts`): o pedaço vazio grande demais ganha um grupo que faz sentido ali.
    const comMeio = comOMeioDaSala(grade, conferidas, { modeloId: modelo.id, variante: arranjo.variante, epoca: opcoes.epoca, padrao: opcoes.padrao, enfeites: opcoes.enfeites, teto: opcoes.teto, semente: vez, fixos })
    // A Pouca e a Muita são julgadas já com os móveis de hoje: o baú da sala vira cômoda, e a cômoda pede a frente livre.
    const deHoje = { modeloId: modelo.id, variante: arranjo.variante, epoca: opcoes.epoca ?? EPOCA_PADRAO, padrao: opcoes.padrao ?? PADRAO_PADRAO, lado: grade.lado }
    const naQuantidade = (moveis: readonly PecaPosta[]): PecaPosta[] => daRegua === undefined ? [...moveis] : comAQuantidade(grade, moveis, {
      modeloId: daRegua, variante: arranjo.variante, epoca: opcoes.epoca, padrao: opcoes.padrao, quantidade: opcoes.quantidade, enfeites: opcoes.enfeites, teto: opcoes.teto, semente: vez, fixos,
      ...pecasQueFicam(modelo, arranjo.variante),
      faltas: (pecas) => conferirSala({ mapa: { ...troca.map, props: [...troca.map.props, ...vestirDeHoje(pecas, deHoje).map((p, n) => movelDaPeca(p, map.grid, `conta-${n}`, piso))] }, salaId: sala.id, modelo: daRegua, epoca: deHoje.epoca })?.length ?? 0,
    })
    // O ACABAMENTO (22/12/2026, `acabamento/indice.ts`): o que fica em cima dos móveis, já postos e conferidos.
    const pecas = acabarNoMundo(grade, comMeio, { modeloId: modelo.id, variante: arranjo.variante, epoca: opcoes.epoca, padrao: opcoes.padrao, quantidade: opcoes.quantidade, ajustes: opcoes.acabamento, semente: vez, fixos, naQuantidade })
    return { vez, arranjo, pecas }
  }
  const { vez, arranjo, pecas } = pedido.outro === true ? outraSala(naVez, pedido.vez, map.props.filter((p) => doCliqueAnterior.tirados.includes(p.id))) : naVez(pedido.vez)
  const moveis = pecas.map((peca) => movelDaPeca(peca, map.grid, novoId(), piso))
  return {
    map: { ...troca.map, props: [...troca.map.props, ...moveis] },
    salaId: sala.id,
    piso,
    vez,
    postos: moveis.map((m) => m.id),
    tirados: troca.tirados,
    ficaram,
    faltou: arranjo.faltou,
    ...(arranjo.variante === undefined ? {} : { variante: arranjo.variante }),
    ...(arranjo.zonas === undefined ? {} : { zonas: arranjo.zonas }),
  }
}

/** "Mobiliar a casa": a sala e as sub-salas dela (toda a descendência, no mesmo piso), na ordem de cima para baixo. */
export function comodosDaCasa(map: Pick<MapData, 'regions'>, salaId: string): Region[] {
  const sala = map.regions.find((r) => r.id === salaId && r.room !== undefined)
  if (sala === undefined) return []
  const piso = pisoDe(sala)
  const fila: Region[] = [sala]
  for (let i = 0; i < fila.length; i += 1) {
    const pai = fila[i]
    for (const r of map.regions) if (r.parentId === pai.id && r.room !== undefined && pisoDe(r) === piso && !fila.includes(r)) fila.push(r)
  }
  return fila
}

/** O ponto do meio de um polígono (média dos vértices): basta para dizer se uma sala fica sobre a outra. */
function meio(pontos: readonly { x: number; y: number }[]): { x: number; y: number } {
  let x = 0
  let y = 0
  for (const p of pontos) {
    x += p.x
    y += p.y
  }
  return { x: x / Math.max(1, pontos.length), y: y / Math.max(1, pontos.length) }
}

/**
 * "Mobiliar todos os pisos do prédio": a sala clicada e, em cada outro piso, as salas que ficam sobre ela (o meio de
 * uma cai dentro da outra), cada uma com as sub-salas. Ordem: por piso, do térreo para cima.
 */
export function comodosDosPisos(map: Pick<MapData, 'regions'>, salaId: string): Region[] {
  const sala = map.regions.find((r) => r.id === salaId && r.room !== undefined)
  if (sala === undefined) return []
  const piso = pisoDe(sala)
  const meioDaSala = meio(sala.points)
  const sobre = map.regions.filter((r) => {
    if (r.room === undefined || pisoDe(r) === piso || r.points.length < 3) return false
    // A sala de outro piso que é sub-sala de outra que também fica sobre esta entra pela casa dela.
    const pai = r.parentId === undefined ? undefined : map.regions.find((p) => p.id === r.parentId)
    if (pai !== undefined && pai.room !== undefined && pisoDe(pai) === pisoDe(r)) return false
    return noPoligono(meio(r.points), sala.points) || noPoligono(meioDaSala, r.points)
  })
  const raizes = [sala, ...sobre].sort((a, b) => pisoDe(a) - pisoDe(b))
  return raizes.flatMap((r) => comodosDaCasa(map, r.id))
}
