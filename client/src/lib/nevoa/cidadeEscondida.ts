/**
 * A CIDADE SEM O QUE O MESTRE ESCONDE (P30): a mesma conta para a tela da jogadora e para o que a segura, senão a recusa do
 * passo contaria uma casa que ela não recebeu. A casa mora no lugar escondido pela maioria do meio e dos quatro cantos; a que
 * só encosta nele vai inteira, como a parede e a água. O CAMPO EM VOLTA (P45) é chão, e a zona oculta é chão para ela: a roça
 * aparada na beira da zona desenharia o lugar escondido. Pura, sem o recorte: o juiz do passo também a usa.
 */
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { dentroDaBorda, type BordaDoMapa } from '../../regras/bordaDoMapa'
import { dentroDoContorno, pontoMaisPerto, type Cantos } from '../../regras/cidade/contas'
import { MEIO_AQUEDUTO, cantosDoMonumento } from '../../regras/cidade/imperio/obstaculos'
import { pilhaPrincipal } from '../../regras/cidade/imperio/pilhasDaCidade'
import { ehPortaDeObra, portasSemPredio } from '../../regras/cidade/imperio/portasDasObras'
import { TORRE, cantosDoLugar, lugarDaCasa, lugarDaPeca, type LugarDaCasa } from '../../regras/cidade/modelos'
import { pecasSemOsPortoes } from '../../regras/cidade/muralha'
import type { MapData, Region, RegionPoint, Wall } from '../../types/map'
import type { BlocoDoQuintal, CidadeDoMapa, MuralhaDoMapa, ObraDaCapital, PecaDoMuro } from '../../types/mapa/cidade'
import { pointInRing } from '../floorContour'
import { mostly } from './amostras'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import type { ReguaDaZona } from './moraNaZona'

export type Escondido = (p: RegionPoint) => boolean
/** Mora no lugar escondido? As amostras e, para a zona aberta com o pincel, o contorno. */
type Mora = ReguaDaZona['mora']

const noMundo = (cantos: readonly (readonly [number, number])[], grade: number): RegionPoint[] => cantos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

export function casaMora(lugar: LugarDaCasa, grade: number, mora: Mora): boolean {
  const cantos = noMundo(cantosDoLugar(lugar), grade)
  return mora([{ x: lugar.x * grade, y: lugar.y * grade }, ...cantos], () => ({ points: cantos, closed: true }))
}

export const pontoDaPeca = (p: PecaDoQuintal, grade: number): RegionPoint => ({ x: p.x * grade, y: p.y * grade })

/** A roça só nasce no campo; a copa é dele quando está fora de todo bairro. */
const doCampo = (p: PecaDoQuintal, bairros: CidadeDoMapa['bairros']): boolean => p.tipo === 'roca' || !bairros.some((b) => dentroDoContorno(b.contorno, p.x, p.y))

/**
 * O bloco sem as peças do lugar escondido; `null` = não sobrou nenhuma. Nada saiu: o próprio bloco. `bairros`: o escondido é a
 * zona oculta, e o campo em volta deles fica; ausente = a sala secreta, onde ela não vê nem o chão. `lotes`: os dos monumentos que
 * saíram (`lotesQueSairam`), com o jardim e o piso deles.
 */
export function blocoSemOEscondido(bloco: BlocoDoQuintal, grade: number, escondido: Escondido, bairros?: CidadeDoMapa['bairros'], lotes: readonly Cantos[] = []): BlocoDoQuintal | null {
  const pecas = lerBlocoDoQuintal(bloco)
  const restam = pecas.filter((p) => !lotes.some((lote) => dentroDoContorno(lote, p.x, p.y)) && (!escondido(pontoDaPeca(p, grade)) || (bairros !== undefined && doCampo(p, bairros))))
  if (restam.length === pecas.length) return bloco
  return restam.length === 0 ? null : blocoCom(bloco.id, restam)
}

const comprimentoDoMuro = (pecas: readonly PecaDoMuro[]): number => pecas.reduce((soma, [tipo, , , , ate]) => soma + (tipo === TORRE ? 0 : ate), 0)

/** Mais da metade do comprimento dela está no lugar escondido? Contar peças não serve: perto do portão elas são muitas e curtas. */
const muralhaMoraLa = (m: MuralhaDoMapa, grade: number, mora: Mora): boolean => comprimentoDoMuro(m.pecas.filter((p) => casaMora(lugarDaPeca(p), grade, mora))) * 2 > comprimentoDoMuro(m.pecas)

/** O portão é da zona pelo meio dele, como toda porta; a peça e a parede com a porta perguntam igual, e saem juntas. */
const meioDoPortao = (x: number, y: number, grade: number): RegionPoint => ({ x: x * grade, y: y * grade })

/** A muralha refeita sem estes portões, como a que nunca teve rua ali: nem o tamanho dos pedaços conta que houve passagem. */
const semOsPortoes = (m: MuralhaDoMapa, sairam: ReadonlySet<string>): MuralhaDoMapa =>
  m.portoes.some(([id]) => sairam.has(id)) ? { ...m, pecas: pecasSemOsPortoes(m, sairam), portoes: m.portoes.filter(([id]) => !sairam.has(id)) } : m

/**
 * A MURALHA (P32) na zona oculta segue a regra da parede: a que mora lá sai inteira, e a que só passa fica inteira, senão o
 * buraco no muro desenharia a zona. Dela, o portão de lá some, e o muro é refeito sem ele, até a borda do mapa.
 */
function muralhaComAZona(m: MuralhaDoMapa, grade: number, mora: Mora, escondido: Escondido, borda: BordaDoMapa): MuralhaDoMapa | null {
  if (muralhaMoraLa(m, grade, mora)) return null
  const lisa = semOsPortoes(m, new Set(m.portoes.filter(([, x, y]) => escondido(meioDoPortao(x, y, grade))).map(([id]) => id)))
  return lisa === m ? m : muralhaSemAsDeLa(lisa, grade, moraPelaMaioria((p) => !dentroDaBorda(borda, p)))
}

const MAX_CORTES = 8

/** Uma conta sobre a cidade, guardada por ela e pela `chave`: a ficha andando não muda nenhuma das duas, e a resposta volta a MESMA. */
function guardadoNaCidade<T>(): (cidade: CidadeDoMapa, chave: string, fazer: () => T) => T {
  const guardados = new WeakMap<CidadeDoMapa, Map<string, T>>()
  return (cidade, chave, fazer) => {
    const cortes = guardados.get(cidade) ?? new Map<string, T>()
    guardados.set(cidade, cortes)
    const pronta = cortes.get(chave)
    if (pronta !== undefined) return pronta
    const feita = fazer()
    if (cortes.size >= MAX_CORTES) cortes.clear()
    cortes.set(chave, feita)
    return feita
  }
}

const lugarDaPilha = ([[, x, y, giro, w, d]]: ObraDaCapital): LugarDaCasa => ({ x, y, giro, modelo: 0, medida: [w, d] })
const areaDas = (pilhas: readonly ObraDaCapital[]): number => pilhas.reduce((soma, [[, , , , w, d]]) => soma + w * d, 0)

type ObrasDaCidade = Pick<CidadeDoMapa, 'obras' | 'monumentos'>
const obrasGuardadas = guardadoNaCidade<ObrasDaCidade>()

/**
 * OS MONUMENTOS (P57) sem o que mora no lugar escondido, parte por parte, como a casa. Na zona oculta o que tem mais da metade lá sai
 * inteiro: as colunas que sobrassem em volta diriam que ali há um. O aqueduto segue a regra da muralha: o que só passa fica inteiro, senão
 * o buraco nele desenharia a zona. O nome é da parte principal, e sai com ela.
 */
function obrasForaDeLa(cidade: CidadeDoMapa, chave: string, mora: Mora, naZona: boolean): ObrasDaCidade {
  const { grade, obras, monumentos } = cidade
  if (obras === undefined) return { obras, monumentos }
  return obrasGuardadas(cidade, `${chave}|${String(naZona)}`, () => {
    const saem = new Set(obras.filter((o) => casaMora(lugarDaPilha(o), grade, mora)))
    if (saem.size === 0) return { obras, monumentos }
    const tudoOuNada = (dele: readonly ObraDaCapital[], ouNada: boolean): void => {
      const sai = areaDas(dele.filter((o) => saem.has(o))) * 2 > areaDas(dele)
      for (const o of dele) if (sai) saem.add(o)
      else if (ouNada) saem.delete(o)
    }
    if (naZona) {
      for (const m of monumentos ?? []) {
        const P = cantosDoMonumento(m)
        tudoOuNada(obras.filter(([[, x, y]]) => dentroDoContorno(P, x, y)), false)
      }
      for (const { p } of cidade.aquedutos ?? []) tudoOuNada(obras.filter(([[, x, y]]) => pontoMaisPerto(p, x, y).d <= MEIO_AQUEDUTO), true)
    }
    if (saem.size === 0) return { obras, monumentos }
    return {
      obras: obras.filter((o) => !saem.has(o)),
      monumentos: monumentos?.map((m) => {
        const principal = m.nome === undefined ? null : pilhaPrincipal(m, obras)
        if (principal === null || !saem.has(principal)) return m
        const { nome: _nome, ...semNome } = m
        return semNome
      }),
    }
  })
}

/** O terreno de cada monumento de que não ficou parte nenhuma em `obras`. */
export function lotesQueSairam({ obras: antes = [], monumentos = [] }: ObrasDaCidade, { obras = [] }: Pick<CidadeDoMapa, 'obras'>): readonly Cantos[] {
  if (obras.length === antes.length) return []
  const ficaram = new Set(obras)
  return monumentos.map((m) => cantosDoMonumento(m)).filter((lote) => {
    const dele = antes.filter(([[, x, y]]) => dentroDoContorno(lote, x, y))
    return dele.length > 0 && !dele.some((o) => ficaram.has(o))
  })
}

const NENHUM: ReadonlySet<string> = new Set()

/**
 * Os portões que a zona oculta esconde: os da muralha que mora lá, e os de lá da que só passa. Saem da tela e não seguram: no lugar está o
 * muro liso, ou nada. As portas dos monumentos que saíram com ela vão junto. `chave` diz qual é a zona.
 */
export function portoesNaZona(cidade: CidadeDoMapa | undefined, walls: Wall[], chave: string, mora: Mora, escondido: Escondido): ReadonlySet<string> {
  if (cidade === undefined || (cidade.muralhas === undefined && cidade.obras === undefined)) return NENHUM
  const { grade, muralhas = [] } = cidade
  const { obras } = obrasForaDeLa(cidade, chave, mora, true)
  return new Set([
    ...muralhas.flatMap((m) => {
      const todos = muralhaMoraLa(m, grade, mora)
      return m.portoes.filter(([, x, y]) => todos || escondido(meioDoPortao(x, y, grade))).map(([id]) => id)
    }),
    ...(obras === cidade.obras ? [] : portasSemPredio(walls, obras ?? [], grade)),
  ])
}

const semPortoes = cortesPorLista<Wall>()
const semEstes = (walls: Wall[], ids: ReadonlySet<string>): Wall[] => (ids.size === 0 ? walls : semPortoes(walls, [...ids].join(), (lista) => lista.filter((w) => !ids.has(w.id))))

/**
 * As paredes sem as passagens do que saiu da cidade. `depois` ausente = saiu tudo, com a camada dos telhados: vão os portões da muralha e
 * as portas dos monumentos. Senão, as portas dos monumentos que `depois` não tem mais. Nada saiu: a própria lista.
 */
export function paredesSemPortoes(walls: Wall[], cidade: CidadeDoMapa | undefined, depois?: CidadeDoMapa): Wall[] {
  if (cidade === undefined) return walls
  if (depois !== undefined) return depois.obras === cidade.obras ? walls : semEstes(walls, new Set(portasSemPredio(walls, depois.obras ?? [], depois.grade)))
  return semEstes(walls, new Set([...(cidade.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)), ...walls.flatMap((w) => (ehPortaDeObra(w.id) ? [w.id] : []))]))
}

/** Na borda do mapa e na sala secreta, peça por peça: do que está lá ela não vê nem o chão. */
function muralhaSemAsDeLa(m: MuralhaDoMapa, grade: number, mora: Mora): MuralhaDoMapa | null {
  const pecas = m.pecas.filter((p) => !casaMora(lugarDaPeca(p), grade, mora))
  if (pecas.length === m.pecas.length) return m
  return pecas.length === 0 ? null : { ...m, pecas }
}

const cortarCidade = guardadoNaCidade<CidadeDoMapa>()

/** `chave` diz qual é o escondido. `bordaNaZona`: o escondido é a zona oculta, que deixa o campo e refaz o muro até a borda do mapa. */
export function cidadeSemOQueMora(cidade: CidadeDoMapa, chave: string, mora: Mora, escondido: Escondido, bordaNaZona?: BordaDoMapa): CidadeDoMapa {
  return cortarCidade(cidade, bordaNaZona === undefined ? chave : `${chave}|${bordaNaZona.largura}x${bordaNaZona.altura}`, () => semOQueMoraLa(cidade, chave, mora, escondido, bordaNaZona))
}

function semOQueMoraLa(cidade: CidadeDoMapa, chave: string, mora: Mora, escondido: Escondido, bordaNaZona: BordaDoMapa | undefined): CidadeDoMapa {
  const { grade } = cidade
  const { obras, monumentos } = obrasForaDeLa(cidade, chave, mora, bordaNaZona !== undefined)
  const casas = cidade.casas.filter((c) => !casaMora(lugarDaCasa(c), grade, mora))
  const lotes = bordaNaZona === undefined ? [] : lotesQueSairam(cidade, { obras })
  const quintal = cidade.quintal.flatMap((b) => blocoSemOEscondido(b, grade, escondido, bordaNaZona === undefined ? undefined : cidade.bairros, lotes) ?? [])
  const { muralhas } = cidade
  const muros = muralhas?.flatMap((m) => (bordaNaZona === undefined ? muralhaSemAsDeLa(m, grade, mora) : muralhaComAZona(m, grade, mora, escondido, bordaNaZona)) ?? [])
  const mesmosMuros = muros === undefined || muralhas === undefined || (muros.length === muralhas.length && muros.every((m, i) => m === muralhas[i]))
  const mesmasObras = obras === cidade.obras
  const nadaSaiu = mesmosMuros && mesmasObras && casas.length === cidade.casas.length && quintal.length === cidade.quintal.length && quintal.every((b, i) => b === cidade.quintal[i])
  return nadaSaiu ? cidade : { ...cidade, casas, quintal, ...(mesmosMuros ? {} : { muralhas: muros }), ...(mesmasObras ? {} : { obras, monumentos }) }
}

const semSecretos = new WeakMap<MapData, MapData>()

/**
 * O PORTÃO SECRETO (P32): a porta comum marcada "Secreta" vira parede na tela dela; a da muralha está numa passagem, entre duas
 * torres. Por isso ele sai ANTES de tudo, a parede e a passagem, e o muro é refeito inteiro: a visão, o passo e a imagem dos
 * jogadores rodam como se ali só houvesse muro. Desmarcado, ele volta. Sem nenhum, o mesmo mapa.
 */
export function semPortoesSecretos(map: MapData): MapData {
  const { cidade, walls } = map
  if (cidade?.muralhas === undefined) return map
  const pronto = semSecretos.get(map)
  if (pronto !== undefined) return pronto
  const secretas = new Set(walls.filter((w) => w.door?.secret === true).map((w) => w.id))
  const portoes = new Set(secretas.size === 0 ? [] : cidade.muralhas.flatMap((m) => m.portoes.map(([id]) => id)).filter((id) => secretas.has(id)))
  const saida = portoes.size === 0 ? map : semEstesPortoes(map, cidade, portoes)
  semSecretos.set(map, saida)
  return saida
}

function semEstesPortoes(map: MapData, cidade: CidadeDoMapa, portoes: ReadonlySet<string>): MapData {
  const chave = [...portoes].join()
  return {
    ...map,
    walls: semPortoes(map.walls, chave, (lista) => lista.filter((w) => !portoes.has(w.id))),
    cidade: cortarCidade(cidade, `secretos:${chave}`, () => ({ ...cidade, muralhas: cidade.muralhas?.map((m) => semOsPortoes(m, portoes)) })),
  }
}

export const dentroDasSalas = (salas: readonly Pick<Region, 'points'>[]): Escondido => (p) => salas.some((s) => s.points.length >= 3 && pointInRing(p, s.points))
export const moraPelaMaioria = (escondido: Escondido): Mora => (amostras) => mostly(amostras, escondido)

/** Sem as casas da sala secreta que continua fechada. */
export function cidadeSemAsDaSecreta(cidade: CidadeDoMapa, fechadas: readonly Region[]): CidadeDoMapa {
  if (fechadas.length === 0) return cidade
  const dentro = dentroDasSalas(fechadas)
  return cidadeSemOQueMora(cidade, `secreta:${chaveDosObjetos(fechadas)}`, moraPelaMaioria(dentro), dentro)
}

/** A caixa do bloco, em px do mundo; `null` = o id não é de bloco. */
export function caixaDoBloco(id: string, grade: number): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  const lugar = lugarDoBloco(id)
  if (lugar === null) return null
  const lado = LADO_DO_BLOCO * grade
  return { minX: lugar[0] * lado, minY: lugar[1] * lado, maxX: (lugar[0] + 1) * lado, maxY: (lugar[1] + 1) * lado }
}
