/**
 * O MAR DA CIDADE QUE NASCE (P46): a planta desenha o mar em formas; aqui ele vira os anéis que o mapa guarda, com o cais, os píeres e
 * o penhasco. Os anéis são a primeira coisa a ficar pronta: tudo o que vem depois mede a beira neles. Pura.
 */
import { corProntaDaAgua } from '../../../lib/agua/dados'
import type { Agua, FloorPiece, Light, MapData, Prop } from '../../../types/map'
import type { FeitioDaBeira, MarDaCidade, ObraDaRua } from '../../../types/mapa/cidadeDoMar'
import { curto, medirLinha, numeroDoTexto, type Ponto } from '../contas'
import { aneisDoCampo, trechosDePenhasco, type MarEmCasas } from '../mar/aneisDoMar'
import { CAIS, FALESIA, aguaEm, fazerCampo, ladoDaAgua, type CampoDoMar, type FormaDoMar } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { obraNoMar } from '../mar/travessias'
import { pecaDaRua, ruaDoMestre } from '../ruas'
import type { CenaDaCidade, RuaDaCena } from '../terreno'
import type { MarcoDaPlanta, PlantaDaCidade } from './plano'

/** Onde o mar não chega à borda do mapa, o contorno da água fica por baixo da praia, a isto do fim do terreno, em casas. */
const TERRA_NA_EMENDA = 2
/** A praia dessa emenda: a largura dela (a areia inteira e um pouco de grama, senão a areia é cortada reta), quanto ela ondula e de quanto em quanto se mede, em casas. */
const PRAIA_DA_EMENDA = { largura: 7.4, ondula: 1, passo: 5 }
/** Só para a peça existir como Caminho: quem pinta o penhasco é o pintor das obras. */
const LARGURA_DO_PENHASCO = 2
const CHAO_DO_PENHASCO = 'cascalho'

/** O mar da primeira leva, em casas da grade da cidade. */
export interface MarDaLeva extends MarEmCasas {
  /** De que é a água. Ausente = o mar. */
  readonly agua?: 'rio' | 'abismo'
  readonly penhascos: readonly FloorPiece[]
  readonly marcos: readonly MarcoDaPlanta[]
}

/** O id sai do lugar na planta, para a mesma semente dar as mesmas ruas: um número em fila contaria à mesa quantas a cidade tem. */
export function idDaRua(traco: readonly Ponto[], [ox, oy]: Ponto, ocupados: Set<string>): string {
  const lugar = traco.map(([x, y]) => `${Math.round((x - ox) * 10)}|${Math.round((y - oy) * 10)}`).join()
  for (let vez = 0; ; vez += 1) {
    const id = `cidade-rua-${numeroDoTexto(`${lugar}|${vez}`).toString(36)}`
    if (ocupados.has(id)) continue
    ocupados.add(id)
    return id
  }
}

const comAObra = (peca: FloorPiece, obra: ObraDaRua | undefined): FloorPiece => (obra === undefined ? peca : { ...peca, obra })

/** As pedras de cada trecho da margem que não tem areia nem calçamento. */
export const pedrasDoPenhasco = (campo: CampoDoMar, aneis: MarEmCasas['ilhas'], grade: number, origem: Ponto, ocupados: Set<string>, feitio: FeitioDaBeira = 'costao'): FloorPiece[] => pedrasNaMargem(campo, trechosDePenhasco(campo, aneis, feitio === 'canal' ? CAIS : FALESIA), grade, origem, ocupados, feitio)

const pedrasNaMargem = (campo: CampoDoMar, linhas: readonly (readonly Ponto[])[], grade: number, origem: Ponto, ocupados: Set<string>, feitio: FeitioDaBeira): FloorPiece[] => linhas.flatMap((linha): FloorPiece[] => {
  const peca = pecaDaRua(idDaRua(linha, origem, ocupados), linha, LARGURA_DO_PENHASCO, CHAO_DO_PENHASCO, grade, true)
  return peca === null ? [] : [{ ...peca, obra: { feitio, trechos: [[feitio, 0, Math.round(medirLinha(linha).total * grade * 10) / 10]], mar: ladoDaAgua((x, y) => aguaEm(campo, x, y) > 0, linha, LARGURA_DO_PENHASCO) } }]
})

/**
 * Do lado em que o terreno acaba antes da borda do mapa, porque ali há coisa do mestre, o mar acaba em praia, e não no corte reto do
 * contorno dele. A onda sai do lugar da cidade: o mesmo lugar dá sempre a mesma praia.
 */
function praiasDaEmenda({ largura, altura }: Pick<PlantaDaCidade, 'largura' | 'altura'>, [ox, oy]: Ponto, [fimX, fimY]: Ponto): FormaDoMar[] {
  const { largura: larga, ondula, passo } = PRAIA_DA_EMENDA
  const fora = larga * 3
  const praia = (comprida: number, noLugar: (u: number, v: number) => Ponto): FormaDoMar => {
    const passos = Array.from({ length: Math.ceil((comprida + 2 * fora) / passo) + 1 }, (_, k) => k * passo - fora)
    return { faz: 'terra', beira: 'praia', p: [noLugar(-fora, -fora), ...passos.map((u) => noLugar(u, larga + ondula * (Math.sin((u + ox) / 7) + Math.sin((u + oy) / 3.1) * 0.6))), noLugar(comprida + fora, -fora)] }
  }
  return [
    ...(ox > 0 ? [praia(altura, (u, v) => [v, u])] : []),
    ...(oy > 0 ? [praia(largura, (u, v) => [u, v])] : []),
    ...(ox + largura < Math.floor(fimX) ? [praia(altura, (u, v) => [largura - v, u])] : []),
    ...(oy + altura < Math.floor(fimY) ? [praia(largura, (u, v) => [u, altura - v])] : []),
  ]
}

export interface MarErguido {
  readonly cena: CenaDaCidade
  readonly doCais: readonly FloorPiece[]
  readonly mar: MarDaLeva
}

/** Põe na cena o mar da planta e as obras que o mestre chama de cais: cais, píer e quebra-mar. */
export function erguerOMar(antes: CenaDaCidade, planta: PlantaDaCidade, desenho: NonNullable<PlantaDaCidade['mar']>, enfeites: Omit<MarDaCidade, 'agua'>, origem: Ponto, ocupados: Set<string>): MarErguido {
  const [ox, oy] = origem
  const levar = (xy: readonly number[]): number[] => xy.map((v, i) => curto(v + (i % 2 === 0 ? ox : oy)))
  const [fimX, fimY] = [antes.terreno?.largura ?? ox + planta.largura, antes.terreno?.altura ?? oy + planta.altura]
  const deCais = desenho.deCais === true ? { deCais: true } as const : {} // as const: o campo é `true`, e não um boolean qualquer
  const formas = desenho.deCais === true ? desenho.formas : [...desenho.formas, ...praiasDaEmenda(planta, origem, [fimX, fimY])]
  const doDesenho = fazerCampo({ ...desenho, formas }, planta.largura, planta.altura, [], desenho.deCais === true ? { beiraEm: () => CAIS, exata: true } : {})
  const { ilhas, bancos } = aneisDoCampo(doDesenho)
  const noFim = (fim: number, doMapa: number): number => (fim < Math.floor(doMapa) ? fim - TERRA_NA_EMENDA : fim)
  const [x0, y0, x1, y1] = [ox > 0 ? ox + TERRA_NA_EMENDA : 0, oy > 0 ? oy + TERRA_NA_EMENDA : 0, noFim(ox + planta.largura, fimX), noFim(oy + planta.altura, fimY)]
  const aneis: MarEmCasas = { contorno: [x0, y0, x1, y0, x1, y1, x0, y1], ilhas: ilhas.map(levar), bancos: bancos.map(levar), ...deCais }
  let cena: CenaDaCidade = {
    ...antes,
    mar: { ...aneis, largura: fimX, altura: fimY, enfeites, ...(desenho.armazens === undefined ? {} : { armazens: desenho.armazens }) },
  }
  const feitas = planta.ruas.flatMap(({ traco, largura, chao, feitio }) => {
    if (feitio === undefined) return []
    const noLugar = traco.map(([x, y]): Ponto => [curto(x + ox), curto(y + oy)])
    const peca = pecaDaRua(idDaRua(noLugar, origem, ocupados), noLugar, largura, chao, cena.grade, feitio === 'cais')
    const rua = peca === null ? null : ruaDoMestre(peca, cena.grade)
    return peca === null || rua === null ? [] : [{ peca, rua, feitio }]
  })
  // Primeiro todos entram, e só então cada um se mede: o cais muda a margem dos píeres.
  cena = { ...cena, ruas: [...cena.ruas, ...feitas.map(({ rua, feitio }): RuaDaCena => ({ ...rua, obra: { feitio, trechos: [] } }))] }
  const campo = campoDaCena(cena)
  if (campo === null) return { cena, doCais: [], mar: { ...aneis, penhascos: [], marcos: [] } }
  const obras = new Map(feitas.map(({ rua, feitio }) => [rua.id, obraNoMar(campo, { linha: rua.linha, largura: rua.largura, feitio }, cena.grade)]))
  cena = { ...cena, ruas: cena.ruas.map((r) => (obras.has(r.id) ? { ...r, obra: obras.get(r.id) } : r)) }
  // Depois de pronta a margem só diz se tem areia: qual pedaço dela é cais e qual é penhasco, só o desenho sabe.
  const comCais = desenho.formas.some((f) => f.beira === 'cais')
  const levados = (linhas: readonly (readonly Ponto[])[]): Ponto[][] => linhas.map((l) => l.map(([x, y]): Ponto => [curto(x + ox), curto(y + oy)]))
  const penhascos = comCais
    ? [...pedrasNaMargem(campo, levados(trechosDePenhasco(doDesenho, ilhas, CAIS)), cena.grade, origem, ocupados, 'canal'), ...pedrasNaMargem(campo, levados(trechosDePenhasco(doDesenho, ilhas)), cena.grade, origem, ocupados, 'costao')]
    : pedrasDoPenhasco(campo, aneis.ilhas, cena.grade, origem, ocupados, desenho.deCais === true ? 'canal' : 'costao')
  return {
    cena, doCais: feitas.map(({ peca, rua }) => comAObra(peca, obras.get(rua.id))),
    mar: { ...aneis, ...(desenho.agua === undefined ? {} : { agua: desenho.agua }), penhascos, marcos: desenho.marcos.map((m) => ({ ...m, x: curto(m.x + ox), y: curto(m.y + oy) })) },
  }
}

/** O objeto que o programa já tem para cada marco, e o tamanho dele, em casas. */
const OBJETO_DO_MARCO: Readonly<Record<MarcoDaPlanta['tipo'], Pick<Prop, 'mobilia' | 'tapaVisao'> & { readonly largura: number; readonly altura: number }>> = {
  // A lanterna fica no alto: a torre não esconde a própria luz de quem olha de longe.
  farol: { mobilia: 'farol', largura: 3.2, altura: 3.2, tapaVisao: false },
  ruina: { mobilia: 'muroEmRuina', largura: 4, altura: 4 },
  naufragio: { mobilia: 'barcoNaufragado', largura: 6, altura: 3.6 },
}
/** Até onde a luz do farol clareia, em casas, e a cor dela: a do objeto (`LUZ_DOS_OBJETOS`). */
const LUZ_DO_FAROL = { alcance: 11, cor: '#ffe6b0', forca: 0.7 }

const COMECO_DO_MARCO = 'cidade-marco-'
/** O id do marco sai do lugar dele: não conta à mesa quantos há. */
const idDoMarco = ({ tipo, x, y }: MarcoDaPlanta): string => `${COMECO_DO_MARCO}${numeroDoTexto(`${tipo}|${x}|${y}`).toString(36)}`
export const idDaLuz = (marco: string): string => `${marco}-luz`

/** Os faróis e as ruínas que a cidade pôs, com o objeto de cada um. O barco naufragado é do mar, não de uma ilha. */
export const marcosDoMapa = ({ props }: Pick<MapData, 'props'>, grade: number): { readonly id: string; readonly marco: MarcoDaPlanta }[] => props.flatMap(({ id, mobilia, x, y }) => {
  const tipo = !id.startsWith(COMECO_DO_MARCO) ? undefined : mobilia === OBJETO_DO_MARCO.farol.mobilia ? 'farol' : mobilia === OBJETO_DO_MARCO.ruina.mobilia ? 'ruina' : undefined
  return tipo === undefined ? [] : [{ id, marco: { tipo, x: curto(x / grade), y: curto(y / grade) } }]
})

/** Os ids de tudo o que os marcos puseram no mapa. */
export const idsDosMarcos = (marcos: readonly MarcoDaPlanta[]): string[] => marcos.flatMap((m) => (m.tipo === 'farol' ? [idDoMarco(m), idDaLuz(idDoMarco(m))] : [idDoMarco(m)]))

/** Um farol no mapa: o objeto, e a luz que se vê de longe à tarde e à noite. */
export function comOsMarcos(map: Pick<MapData, 'props' | 'lights'>, marcos: readonly MarcoDaPlanta[], grade: number): Pick<MapData, 'props' | 'lights'> {
  const props = marcos.map((m): Prop => {
    const { largura, altura, ...objeto } = OBJETO_DO_MARCO[m.tipo]
    return { id: idDoMarco(m), src: '', x: m.x * grade, y: m.y * grade, width: largura * grade, height: altura * grade, linkedMapPath: null, ...objeto }
  })
  const lights = marcos.filter((m) => m.tipo === 'farol').map((m): Light => (
    { id: idDaLuz(idDoMarco(m)), x: m.x * grade, y: m.y * grade, radius: LUZ_DO_FAROL.alcance * grade, color: LUZ_DO_FAROL.cor, intensity: LUZ_DO_FAROL.forca, vistaDeLonge: true, acesaEm: ['tarde', 'noite'] }
  ))
  return { props: [...map.props, ...props], lights: [...map.lights, ...lights] }
}

type CorDoMar = Pick<Agua, 'cor' | 'corPronta' | 'ondas' | 'espuma'>
const MAR_FUNDO: CorDoMar = { cor: corProntaDaAgua('mar'), corPronta: 'mar' }
/** O mar da cidade branca e azul: puxado para o azul do protótipo aprovado, porque a Turquesa pronta sai esverdeada no mar fundo. */
export const MAR_DO_SUL: CorDoMar = { cor: '#40aac6' }

/** A água do canal da capital: verde de rio, quase parada. */
export const AGUA_DO_CANAL: CorDoMar = { cor: corProntaDaAgua('rio'), corPronta: 'rio' }
/** O abismo em volta dos degraus: a água da cidade, quase preta e parada, com a beira de penhasco. */
const ABISMO: CorDoMar = { cor: '#191e27', ondas: 0, espuma: 0 }
/** A cor da água que a cidade traz: a do desenho dela manda. */
export const corDaAguaDaCidade = ({ agua }: Pick<MarDaLeva, 'agua'>, ehImperio: boolean, ehBranca: boolean): CorDoMar | undefined => (agua === 'rio' ? AGUA_DO_CANAL : agua === 'abismo' ? ABISMO : ehImperio ? AGUA_DO_CANAL : ehBranca ? MAR_DO_SUL : undefined)

/** O mapa com a água, o penhasco e os marcos. A água é um mar comum do programa, que barra quem anda a pé. */
export function comOMar(map: MapData, { contorno, ilhas, bancos, penhascos, marcos }: MarDaLeva, grade: number, { agua: id }: Pick<MarDaCidade, 'agua'>, cor = MAR_FUNDO): MapData {
  const emPx = (xy: readonly number[]): number[] => xy.map((v) => Math.round(v * grade * 10) / 10)
  const cantos = emPx(contorno)
  const agua: Agua = {
    id, tipo: 'mar', ...cor, reto: true, barra: true, ilhas: ilhas.map(emPx), bancos: bancos.map(emPx),
    pontos: cantos.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: cantos[i + 1] }] : [])),
  }
  return { ...map, ...comOsMarcos(map, marcos, grade), aguas: [...(map.aguas ?? []), agua], floor: [...map.floor, ...penhascos] }
}
