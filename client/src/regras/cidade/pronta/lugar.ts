/**
 * ONDE A CIDADE PRONTA NASCE (P35), e o mapa pronto para ela: do tamanho certo, com a grama embaixo de tudo. O mapa só cresce para a
 * direita e para baixo, e nada do mestre sai do lugar nem some. A cidade do botão em que ele não mexeu dá lugar à outra; a dele nunca
 * sai sozinha: a nova nasce ao lado, e, se não couber, o cartão pergunta. Pura.
 */
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import { foraDoChaoLivre } from '../../../lib/offFloor'
import { isRecord } from '../../../lib/fio/validar'
import { comTerreno } from '../../../lib/terrenoDoChao'
import type { FloorPiece, MapData, Wall } from '../../../types/map'
import type { CidadeDoMapa, EscolhasDaCidade } from '../../../types/mapa/cidade'
import { aguaNoFormato, formatoDe } from '../formatos/qualFormato'
import { casasAbertas, semAsCasasAbertas } from '../abertas'
import { LARGURA_DO_CAMPO, temCampo } from '../campo'
import { GRUPOS_DO_LUGAR } from '../doLugar/grupos'
import { CHAOS_EM_VOLTA, type ChaoEmVolta } from '../emVolta/chaoEmVolta'
import { tempestadeSoNoFerro } from '../emVolta/tempestade'
import { caixaDosPontos, caixasSeTocam, entre, numeroDoTexto, type Caixa, type Ponto } from '../contas'
import { TETO_DE_CASAS } from '../encher'
import { ehPortaDeObra, semAsPortasDasObras } from '../imperio/portasDasObras'
import { assinaturaDaRua, ruasDosBairros } from '../ruas'
import { marComTerra } from '../obstaculos'
import { caixasDoMestre, vaoLivre } from './coisasDoMestre'
import { type Terreno } from './plano'
import { semOsLugares } from '../../lugares/tirar'
import { casasDaComum, casasNaCidade, ehDaComum, maiorQueCabe, terrenoDaPlanta } from './planta'

/** Entre a cidade do mestre e a que nasce ao lado, em casas. */
const ENTRE_AS_CIDADES = 8
/** Com menos vagas que isto não vale erguer outra ao lado. */
const MENOS_QUE_ISTO_NAO_VALE = 200
/** Ao lado de uma imagem a cidade encolhe de tanto em tanto, até caber. */
const PASSO_DO_ENCOLHER = 100
/** Mais perto que isto da borda do mapa, em casas, as ruas que saem da cidade chegam até ela. */
const PERTO_DA_BORDA = 100
/** O mapa cresce de tanto em tanto, e o que passa de 300 quadrados, de 100 em 100. */
const PASSO_DO_MAPA = 50
const MAPA_PEQUENO = 300

/** A cidade traz água com terra dentro: o mar, ou o canal da capital. */
export const temMar = ({ tipo, imperio, formato }: Pick<EscolhasDaCidade, 'tipo' | 'imperio' | 'formato'>): boolean => {
  const noFormato = formatoDe({ tipo, formato })
  return noFormato === undefined ? tipo !== undefined && (tipo !== 'imperio' || imperio?.canal === true) : aguaNoFormato(noFormato)
}

export interface CidadeQueSai {
  /** Com as abertas. */
  readonly casas: number
  readonly bairros: number
  /** As que o mestre abriu: elas saem com o que há dentro. */
  readonly abertas: number
  /** As ruas que ele puxou à mão. */
  readonly ruasDele: number
  /** Os pontos turísticos que vieram com ela. */
  readonly pontos: number
}

/** O que dá lugar à cidade nova: nada, só a que nasceu do botão, ou toda a cidade, com as ruas que o mestre puxou. */
type OQueSai = 'nada' | 'aDoBotao' | 'tudo'

export type LugarDaCidade =
  | {
      readonly tipo: 'nasce'
      readonly origem: Ponto
      readonly lados: Terreno
      /** O tamanho do mapa depois, nos quadros dele. */
      readonly largura: number
      readonly altura: number
      readonly sai: OQueSai
      readonly casas: number
      /** Onde a grama entra, em quadros do mapa: ele todo, ou só o lado novo do mapa que tem imagem de fundo. */
      readonly grama: Caixa
    }
  /** `umaCapital` = haveria lugar ao lado, mas o mapa já tem a capital dele. */
  | { readonly tipo: 'perguntar'; readonly sai: CidadeQueSai; readonly umaCapital?: true }
  /** O que o mestre já tem enche o maior mapa: a imagem de fundo dele ou, para a cidade com mar, o que ele pôs. */
  | { readonly tipo: 'semLugar'; readonly porCausaDe: 'imagem' | 'coisas' }

/** A nova fica onde estava a que sai? Só não fica quando, maior que ela, cobriria o que é do mestre. */
export function ficaNoLugarDela({ cidade, grid }: MapData, { origem: [x, y], lados: [w, h] }: Pick<Extract<LugarDaCidade, { tipo: 'nasce' }>, 'origem' | 'lados'>): boolean {
  if (cidade?.pronta === undefined) return true
  const quadros = (cidade.grade ?? grid) / grid
  const { origem: [ex, ey], lados: [ew, eh] } = cidade.pronta
  return caixasSeTocam([x, y, x + w, y + h], [ex * quadros, ey * quadros, (ex + ew) * quadros, (ey + eh) * quadros])
}

/** O que a cidade do mapa tem. */
export function contarACidade({ cidade, floor, lugares = [] }: Pick<MapData, 'cidade' | 'floor' | 'lugares'>): CidadeQueSai {
  const abertas = cidade?.abertas?.length ?? 0
  return { casas: (cidade?.casas.length ?? 0) + abertas, bairros: cidade?.bairros.length ?? 0, abertas, ruasDele: ruasDaObra({ cidade, floor }, new Set(cidade?.pronta?.ruas)).length, pontos: lugares.filter((l) => l.daCidade === true).length }
}

type MapaComCidade = Pick<MapData, 'cidade' | 'floor' | 'walls'> & Partial<Pick<MapData, 'aguas' | 'props'>>

const resumo = (partes: readonly unknown[]): string => numeroDoTexto(partes.join()).toString(36)
const resumos = new WeakMap<CidadeDoMapa, string>()

/** O que da cidade não depende do chão nem das paredes. Guardado: numa cidade de 10.000 casas a conta pesa, e a porta que abre não a muda. */
function resumoDaCidade(cidade: CidadeDoMapa): string {
  const guardado = resumos.get(cidade)
  if (guardado !== undefined) return guardado
  const { bairros, casas, muralhas = [], abertas = [], monumentos = [], aquedutos = [], tirado, moinhos } = cidade
  const daMao = moinhos?.lugares.filter((m) => m.length > 4) ?? []
  const novo = [
    resumo(bairros.flatMap(({ id, nome, contorno, semente, escolhas: e, paleta, vazios, ruasDele, praca, quemMora }) =>
      [id, nome, contorno, semente, e.aperto, e.torto, e.tamanho, e.becos, e.patio, e.campo === true, e.praca === true, paleta, vazios, ruasDele, praca?.x, praca?.y, praca?.raio, ...(praca?.pecas?.flatMap((p) => [p.peca, p.x, p.y]) ?? []), quemMora?.zona, quemMora?.porCasa])),
    resumo(casas),
    resumo(muralhas.flatMap((m) => [m.id, m.p, m.fechada, m.largura, m.cadaTorre, m.quina, m.portoes])),
    resumo(abertas.map((a) => a.sala)),
    ...(monumentos.length + aquedutos.length === 0 ? [] : [resumo([...monumentos.flatMap((m) => [m.id, m.tipo, m.x, m.y, m.giro, m.w, m.d, m.nome, m.nomeEscondido === true]), ...aquedutos.flatMap((a) => [a.id, a.p])])]),
    // A planta que ele tirou e o moinho que ele virou: só quando há, e a marca das outras cidades é a de sempre.
    ...(tirado === undefined ? [] : [resumo([tirado.emVolta, ...GRUPOS_DO_LUGAR.map((g) => (tirado[g] ?? []).map((b) => `${b.id}:${b.p}`).sort())])]),
    ...(daMao.length === 0 ? [] : [resumo(daMao)]),
  ].join('.')
  resumos.set(cidade, novo)
  return novo
}

const idsDosPortoes = (cidade: CidadeDoMapa): string[] => [...(cidade.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)), ...(cidade.monumentos ?? []).flatMap((m) => (m.portas ?? []).map(([id]) => id))]

/** A parede por inteiro, com os campos sempre na mesma ordem: salvar e reabrir pode trocar a deles. */
const paredeEmTexto = (parede: Wall | undefined): string => JSON.stringify(parede, (_campo, valor: unknown) => (isRecord(valor) ? Object.fromEntries(Object.entries(valor).sort()) : valor)) ?? ''

/** O mar da cidade e os objetos que vieram com ela. Cidade sem mar: nada, e a marca dela é a de sempre. */
function resumoDoMar({ cidade, aguas = [], props = [] }: Partial<MapaComCidade>, objetos: readonly string[]): string[] {
  const agua = cidade?.mar === undefined ? undefined : aguas.find((a) => a.id === cidade.mar?.agua)
  if (cidade?.mar === undefined) return []
  const dela = new Set(objetos)
  return [resumo([agua?.ilhas, agua?.bancos, agua?.pontos.map((p) => [p.x, p.y]), ...props.filter((p) => dela.has(p.id)).map((p) => `${p.id}|${Math.round(p.x)}|${Math.round(p.y)}`).sort()])]
}

/** O resumo da cidade que está no mapa: mudou um bairro, uma casa, uma rua, um muro, um portão ou o mar, ele é outro. Igual antes e depois de salvar. */
export function marcaDaCidade(map: MapaComCidade, objetos: readonly string[] = map.cidade?.pronta?.objetos ?? []): string {
  const { cidade, floor, walls } = map
  if (cidade === undefined) return ''
  const portoes = idsDosPortoes(cidade)
  const paredes = new Map(portoes.length === 0 ? [] : walls.map((w) => [w.id, w]))
  return [
    resumoDaCidade(cidade),
    // A ordem das ruas no chão depende de quantos bairros vieram em cada leva, e não do que elas são.
    resumo(floor.filter((p) => p.rua === true).map((p) => `${p.id}${assinaturaDaRua(p)}`).sort()),
    resumo([...portoes.map((id) => paredeEmTexto(paredes.get(id))), ...walls.filter((w) => ehPortaDeObra(w.id)).map(paredeEmTexto).sort()]),
    ...resumoDoMar(map, objetos),
  ].join('.')
}

const conferidas = new WeakMap<CidadeDoMapa, MapaComCidade & { readonly igual: boolean }>()

/** A cidade do mapa nasceu do botão, sozinha nele, e o mestre não mexeu nela? Guardado: o cartão pergunta a cada mudança do mapa. */
export function aindaEComoNasceu(map: MapaComCidade): boolean {
  const { cidade, floor, walls, aguas, props } = map
  if (cidade?.pronta === undefined || cidade.pronta.marca === '') return false
  let feita = conferidas.get(cidade)
  if (feita === undefined || feita.floor !== floor || feita.walls !== walls || feita.aguas !== aguas || feita.props !== props) {
    feita = { floor, walls, aguas, props, igual: cidade.pronta.marca === marcaDaCidade(map) }
    conferidas.set(cidade, feita)
  }
  return feita.igual
}

/** O mestre já pôs alguma coisa neste mapa, além da cidade e da grama? A ficha e o pino não contam: eles saem andando. */
export function temCoisaDoMestre(map: MapData): boolean {
  const listas = [map.walls, map.regions, map.props, map.drawings, map.aguas, map.cavernas, map.texturas, map.trilhos, map.stairs, map.abismos, map.lines]
  return listas.some((l) => l !== undefined && l.length > 0) || map.floor.some((p) => p.noFundo !== true)
}

/** Até onde vai a cidade do mestre, com o campo dela. */
function caixaDaCidade({ bairros, muralhas = [] }: CidadeDoMapa): Caixa {
  return caixaDosPontos([...bairros.flatMap((b) => cantos(caixaDosPontos(b.contorno, temCampo(b) ? LARGURA_DO_CAMPO : 0))), ...muralhas.flatMap((m) => m.p)])
}
const cantos = ([x0, y0, x1, y1]: Caixa): Ponto[] => [[x0, y0], [x1, y1]]

/** O lado do mapa em que `precisa` quadros cabem: o de agora, ou o próximo tamanho redondo. */
function ladoDoMapa(agora: number, precisa: number): number {
  const passo = precisa > MAPA_PEQUENO ? PASSO_DO_MAPA * 2 : PASSO_DO_MAPA
  return precisa <= agora ? agora : Math.min(MAP_SIDE_MAX, Math.ceil(precisa / passo) * passo)
}

/** Da borda do mapa até perto dela, o terreno vai até o fim. `doComeco` = não há nada do mestre desse lado. */
function esticado(comeco: number, lado: number, fim: number, doComeco: boolean): readonly [comeco: number, lado: number] {
  const de = doComeco && comeco < PERTO_DA_BORDA ? 0 : comeco
  return [de, fim - comeco - lado < PERTO_DA_BORDA ? Math.floor(fim - de) : comeco + lado - de]
}

/** `trocar` = o mestre já respondeu que sim: a cidade daqui sai. A cidade com mar tem o tamanho que a `semente` dá. */
export function lugarDaCidade(map: MapData, casasPedidas: number, escolhas: EscolhasDaCidade, trocar = false, semente = 1): LugarDaCidade {
  const { cidade } = map
  const sai: OQueSai = cidade === undefined ? 'nada' : trocar ? 'tudo' : aindaEComoNasceu(map) ? 'aDoBotao' : 'nada'
  /** Quantos quadros do mapa mede uma casa da grade da cidade de agora; a que sai leva a grade dela junto. */
  const daCidade = (cidade?.grade ?? map.grid) / map.grid
  const quadros = sai === 'nada' ? daCidade : 1
  const [W, H] = [map.width / quadros, map.height / quadros]
  const teto = MAP_SIDE_MAX / quadros
  const pedidas = casasNaCidade(escolhas, casasPedidas, semente)
  const comImagem = map.background.type === 'image'
  /** A cidade comum com mar tem um tamanho só, o da costa ou o das ilhas: ela nasce desse tamanho ou não nasce, por pequena que seja. */
  const comum = (escolhas.tipo !== undefined || escolhas.formato !== undefined) && ehDaComum(pedidas, escolhas)
  /** O rio da murada também cobriria o que é do mestre: com água por dentro ela passa ao lado, como a que tem mar. */
  const comAgua = escolhas.tipo !== undefined || temMar(escolhas)
  // O mar cobriria o que o mestre fez: a cidade com mar nasce ao lado, como a que encontra uma imagem de fundo.
  const semEla = !comAgua || sai === 'nada' ? map : semACidade(map, sai)
  const aoLadoDeTudo = comImagem || (comAgua && temCoisaDoMestre(semEla))
  const velha = sai === 'nada' ? undefined : cidade?.pronta
  const pronta = velha === undefined ? undefined : { origem: velha.origem.map((v) => v * daCidade), lados: velha.lados.map((v) => v * daCidade) }
  const vao = !comAgua ? undefined : vaoLivre(
    [...caixasDoMestre(semEla, map.grid * quadros), ...(sai === 'nada' && cidade !== undefined ? [caixaDaCidade(cidade)] : [])],
    pronta === undefined ? undefined : [pronta.origem[0], pronta.origem[1], pronta.origem[0] + pronta.lados[0], pronta.origem[1] + pronta.lados[1]],
  )
  const nasce = ([x, y]: Ponto, [w, h]: Terreno, casas: number, [livreX, livreY]: readonly [boolean, boolean]): LugarDaCidade => {
    const [largura, altura] = [ladoDoMapa(map.width, Math.ceil((x + w) * quadros)), ladoDoMapa(map.height, Math.ceil((y + h) * quadros))]
    const grama: Caixa = comImagem ? [x * quadros, x > 0 ? 0 : y * quadros, largura, altura] : [0, 0, largura, altura]
    if (vao !== undefined) {
      const [x0, y0, x1, y1] = vao.ateAsBordas([x, y, x + w, y + h], [Math.floor(largura / quadros), Math.floor(altura / quadros)], comImagem)
      return { tipo: 'nasce', origem: [x0, y0], lados: [x1 - x0, y1 - y0], sai, casas, largura, altura, grama }
    }
    const [[ox, lx], [oy, ly]] = [esticado(x, w, largura / quadros, livreX), esticado(y, h, altura / quadros, livreY)]
    return { tipo: 'nasce', origem: [ox, oy], lados: [lx, ly], sai, casas, largura, altura, grama }
  }
  const cabe = ([x, y]: Ponto, [largura, altura]: Terreno): boolean => x + largura <= teto && y + altura <= teto

  if (cidade === undefined || sai !== 'nada') {
    if (aoLadoDeTudo) {
      // A imagem do mestre continua à vista: a cidade nasce ao lado dela, do tamanho que couber.
      const doLado: readonly Ponto[] = [[Math.ceil(W), 0], [0, Math.ceil(H)]]
      // A outra toma o lugar da que sai, maior que ela ou não. Se assim cobriria o que é do mestre, passa só dele: a largura do mapa ainda conta a que saiu.
      const cantosLivres = ([largura, altura]: Terreno): readonly Ponto[] => {
        if (pronta === undefined) return doLado
        const [x, y] = pronta.origem
        if (vao === undefined || comImagem || vao.cabeEm([x, y, x + largura, y + altura])) return [[x, y]]
        return [[Math.ceil(Math.min(W, vao.fimDele[0] + ENTRE_AS_CIDADES)), 0], [0, Math.ceil(Math.min(H, vao.fimDele[1] + ENTRE_AS_CIDADES))]]
      }
      const comEstas = (casas: number): LugarDaCidade | undefined => {
        const lados = terrenoDaPlanta(casas, escolhas, semente)
        const lugar = cantosLivres(lados).find((canto) => cabe(canto, lados))
        return lugar === undefined ? undefined : nasce(lugar, lados, casas, [false, false])
      }
      const semLugar: LugarDaCidade = { tipo: 'semLugar', porCausaDe: comImagem ? 'imagem' : 'coisas' }
      if (escolhas.tipo !== undefined && escolhas.formato === undefined) {
        const sobra = (casas: number): number => {
          const lados = terrenoDaPlanta(casas, escolhas, semente)
          return Math.max(...cantosLivres(lados).map(([x, y]) => Math.min((teto - x) / lados[0], (teto - y) / lados[1])))
        }
        // Nem a menor das grandes coube: sobra a comum, do tamanho dela.
        return comEstas(comum ? pedidas : maiorQueCabe(escolhas, pedidas, sobra) ?? casasDaComum(escolhas)) ?? semLugar
      }
      // A conta do chão de um formato é mais cara: ele encolhe em passos maiores.
      const passo = (casas: number): number => (escolhas.formato === undefined ? PASSO_DO_ENCOLHER : Math.max(PASSO_DO_ENCOLHER, Math.round(casas * 0.08)))
      for (let casas = pedidas; casas >= MENOS_QUE_ISTO_NAO_VALE; casas -= passo(casas)) {
        const lugar = comEstas(casas)
        if (lugar !== undefined) return lugar
      }
      return semLugar
    }
    const lados = terrenoDaPlanta(pedidas, escolhas, semente)
    // A outra nasce em volta do mesmo meio; sem cidade nenhuma, no meio do mapa. No mapa menor que ela, no canto de cima.
    const [cx, cy] = pronta === undefined ? [W / 2, H / 2] : [pronta.origem[0] + pronta.lados[0] / 2, pronta.origem[1] + pronta.lados[1] / 2]
    return nasce([Math.floor(entre(cx - lados[0] / 2, 0, Math.max(0, W - lados[0]))), Math.floor(entre(cy - lados[1] / 2, 0, Math.max(0, H - lados[1])))], lados, pedidas, [true, true])
  }

  const deAgora = contarACidade(map)
  const casas = Math.min(pedidas, TETO_DE_CASAS - deAgora.casas)
  // Um mapa tem um mar com terra só, e uma capital só, com um estilo e uma riqueza: a segunda toma o lugar da primeira.
  if (escolhas.tipo === 'imperio' && cidade.imperio !== undefined) return { tipo: 'perguntar', sai: deAgora, umaCapital: true }
  if (casas < (comum ? pedidas : MENOS_QUE_ISTO_NAO_VALE) || (temMar(escolhas) && marComTerra(map) !== undefined)) return { tipo: 'perguntar', sai: deAgora }
  const lados = terrenoDaPlanta(casas, escolhas, semente)
  const [x0, y0, x1, y1] = caixaDaCidade(cidade)
  // Além da cidade dele, o mapa tem parede, objeto ou rua à mão? O mar passa ao lado disso também.
  const longeDeTudo = comImagem || (comAgua && temCoisaDoMestre(semACidade(map, 'aDoBotao')))
  const [direita, embaixo] = longeDeTudo ? [W, H] : [entre(x1 + ENTRE_AS_CIDADES, 0, teto), entre(y1 + ENTRE_AS_CIDADES, 0, teto)]
  const aoLado: Ponto = [Math.ceil(direita), Math.floor(entre((y0 + y1 - lados[1]) / 2, 0, Math.max(0, H - lados[1])))]
  const abaixo: Ponto = [Math.floor(entre((x0 + x1 - lados[0]) / 2, 0, Math.max(0, W - lados[0]))), Math.ceil(embaixo)]
  if (cabe(aoLado, lados)) return nasce(aoLado, lados, casas, [false, true])
  return cabe(abaixo, lados) ? nasce(abaixo, lados, casas, [true, false]) : { tipo: 'perguntar', sai: deAgora }
}

/**
 * O mapa sem a cidade: bairros, casas, muralhas com os portões, as ruas, o mar e os faróis. `aDoBotao` deixa a rua que o mestre puxou antes dela; `tudo`,
 * que só sai com a palavra dele, leva essa também. Sala, ficha, objeto e Caminho comum ficam.
 */
export const semACidade = (antes: MapData, qual: Exclude<OQueSai, 'nada'>): MapData => tempestadeSoNoFerro(tirarACidade(antes, qual))

function tirarACidade(antes: MapData, qual: Exclude<OQueSai, 'nada'>): MapData {
  const comPontos = semAsCasasAbertas(antes, casasAbertas(antes))
  const map = semOsLugares(comPontos, (comPontos.lugares ?? []).filter((l) => l.daCidade === true))
  const { cidade, ...resto } = map
  if (cidade === undefined) return map
  const portoes = new Set(idsDosPortoes(cidade))
  const [dosBairros, daObra] = [ruasDosBairros(cidade), new Set(cidade.pronta?.ruas)]
  const fica = (p: FloorPiece): boolean => !dosBairros.has(p.id) && (p.rua !== true || (qual === 'aDoBotao' && !daObra.has(p.id)))
  const limpo: MapData = { ...resto, walls: semAsPortasDasObras(map.walls.filter((w) => !portoes.has(w.id))), floor: map.floor.filter(fica) }
  if (cidade.mar === undefined) return limpo
  const { aguas = [], ...semAgua } = limpo
  const [ficam, dosMarcos] = [aguas.filter((a) => a.id !== cidade.mar?.agua), new Set(cidade.pronta?.objetos)]
  return { ...semAgua, ...(ficam.length === 0 ? {} : { aguas: ficam }), props: limpo.props.filter((p) => !dosMarcos.has(p.id)), lights: limpo.lights.filter((l) => !dosMarcos.has(l.id)) }
}

/** As ruas da cidade, sem as de `jaEstavam` e as que os bairros criam e tiram sozinhos. */
export function ruasDaObra({ cidade, floor }: Pick<MapData, 'cidade' | 'floor'>, jaEstavam: ReadonlySet<string>): string[] {
  const dosBairros = cidade === undefined ? new Set<string>() : ruasDosBairros(cidade)
  return floor.flatMap((p) => (p.rua === true && !jaEstavam.has(p.id) && !dosBairros.has(p.id) ? [p.id] : []))
}

/** A grama que outra cidade pôs neste mapa: a desta cresce no lugar dela. */
function gramaDeAntes({ cidade, floor, width, height, grid }: MapData): FloorPiece | undefined {
  const tapaOMapa = ({ shape: s, rotation = 0 }: FloorPiece): boolean =>
    s.kind === 'rect' && rotation === 0 && s.cx - s.w / 2 <= 0 && s.cy - s.h / 2 <= 0 && s.cx + s.w / 2 >= width * grid && s.cy + s.h / 2 >= height * grid
  return floor.find((p) => p.noFundo === true && CHAOS_EM_VOLTA.some((g) => g === p.material) && (p.id === cidade?.pronta?.grama || tapaOMapa(p)))
}

/** O mapa em que a obra começa. `novoId` = o da grama, quando ainda não há uma. A grama vai até a borda do mapa, embaixo de tudo o que o mestre fez. */
export function terrenoDaObra(map: MapData, { largura, altura, sai, grama: [x0, y0, x1, y1] }: Extract<LugarDaCidade, { tipo: 'nasce' }>, novoId: string, material: ChaoEmVolta = 'grama-calma'): { readonly map: MapData; readonly grama: string } {
  const { grid } = map
  const id = gramaDeAntes(map)?.id ?? novoId
  const limpo = sai === 'nada' ? map : semACidade(map, sai)
  const shape = { kind: 'rect', cx: ((x0 + x1) / 2) * grid, cy: ((y0 + y1) / 2) * grid, w: (x1 - x0) * grid, h: (y1 - y0) * grid } as const // as const: o tipo da forma
  const peca: FloorPiece = { ...comTerreno({ id, shape, op: 'add', modifiers: {} }, { material, larguraEmCasas: 1, borda: 0, contaComoChao: !foraDoChaoLivre(map) }), noFundo: true }
  return { grama: id, map: { ...limpo, width: largura, height: altura, floor: [peca, ...limpo.floor.filter((p) => p.id !== id)] } }
}
