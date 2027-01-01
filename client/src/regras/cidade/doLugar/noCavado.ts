/**
 * O CHÃO ABERTO (P78): onde o mestre cavou uma caverna, ou pintou terra, pedra, areia, água ou lava em cima do campo, a planta que nasceu
 * sozinha ali não se vê. É filtro na hora de ver, e nada se grava: desfazer a caverna ou a pintura traz as plantas de volta. Só olha o que
 * está no mapa que recebe: no recorte da jogadora, a caverna que ela não conhece não abre clareira nenhuma. Pura.
 */
import { formaDoBalde } from '../../../lib/baldeDeTextura'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData, PinceladaDeTextura } from '../../../types/map'
import type { BlocoDaCaverna } from '../../../types/mapa/caverna'
import type { BlocoDoQuintal, CidadeDoMapa } from '../../../types/mapa/cidade'
import { classeDoChao, ehTintaDeLuz, type ClasseDoChao } from '../../bordas/tabelas'
import { chaoDaCaverna } from '../../caverna/chaoDaCaverna'
import { CELULAS, LADO_DO_BLOCO as LADO_NA_CAVERNA, lugarDoBloco as lugarNaCaverna } from '../../caverna/malha'
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../blocoDoQuintal'
import { areaDoContorno, caixaDosPontos, caixasSeTocam, dentroDoContorno, distanciaAoTrecho, type Caixa, type Ponto } from '../contas'
import { grupoDaPeca, PLANTAS_DO_LUGAR } from './grupos'
import { chaveDaPeca, daMao } from './queSeVe'
import { tocou } from './tocou'

export type MapaDoChaoAberto = Pick<MapData, 'grid' | 'width' | 'height'> & Partial<Pick<MapData, 'regions' | 'drawings' | 'texturas' | 'cavernas' | 'cavernaVista' | 'caraDaCaverna'>>

/** Uma pintura no chão, em casas da cidade. `abre` falso = ali a planta fica: é mato pintado, ou a borracha passou. */
interface Passo {
  readonly caixa: Caixa
  readonly abre: boolean
  readonly dentro: (x: number, y: number) => boolean
}

/** Mais fraca que isto, a pintura é um véu: quem se vê é o chão de baixo. */
const FORCA_QUE_COBRE = 0.5
/** O balde que forra mais que isto do mapa é o fundo da cena, e não um pedaço de terra. */
const PARTE_DO_FUNDO = 0.5
const COM_MATO: ReadonlySet<ClasseDoChao> = new Set<ClasseDoChao>(['grama', 'mata', 'seca', 'neve', 'pantano'])
/** `null` = não se sabe o que ela é (a imagem do mestre, a luz pintada): vale o que está embaixo. */
function abreOChao(textura: string, forca: number): boolean | null {
  if (forca < FORCA_QUE_COBRE || ehTintaDeLuz(textura) || textura.startsWith('importada:')) return null
  const classe = classeDoChao(textura)
  return !(textura.endsWith('-em-volta') || (classe !== null && COM_MATO.has(classe)))
}

function criarPasso(p: PinceladaDeTextura, map: MapaDoChaoAberto, grade: number): Passo | null {
  if (p.tipo === 'sala') return null
  if (p.tipo === 'pincel' || p.tipo === 'borracha') {
    const abre = p.tipo === 'borracha' ? (p.forca < FORCA_QUE_COBRE ? null : false) : abreOChao(p.textura, p.forca)
    if (abre === null || p.pontos.length === 0) return null
    const linha = p.pontos.map(({ x, y }): Ponto => [x / grade, y / grade])
    const raio = p.raio / grade
    return { caixa: caixaDosPontos(linha, raio), abre, dentro: (x, y) => linha.some(([bx, by], i) => distanciaAoTrecho(x, y, ...linha[Math.max(0, i - 1)], bx, by) <= raio) }
  }
  const abre = p.tipo === 'esvaziar' ? false : abreOChao(p.textura, p.forca)
  const forma = abre === null ? null : formaDoBalde(p.alvo, map.regions ?? [], map.drawings ?? [])
  if (abre === null || forma === null) return null
  const contorno = forma.contorno.map(({ x, y }): Ponto => [x / grade, y / grade])
  if (areaDoContorno(contorno) > (map.width * map.height * map.grid * map.grid * PARTE_DO_FUNDO) / (grade * grade)) return null
  return { caixa: caixaDosPontos(contorno), abre, dentro: (x, y) => dentroDoContorno(contorno, x, y) }
}
interface PassoGuardado {
  readonly grade: number
  readonly regions: MapaDoChaoAberto['regions']
  readonly drawings: MapaDoChaoAberto['drawings']
  readonly passo: Passo | null
}
const doPasso = new WeakMap<PinceladaDeTextura, PassoGuardado>()
/** O MESMO passo enquanto a pincelada for a mesma: pintar num canto não refaz as plantas do outro. */
function passoDe(p: PinceladaDeTextura, map: MapaDoChaoAberto, grade: number): Passo | null {
  const porForma = (p.tipo === 'balde' || p.tipo === 'esvaziar') && p.alvo.tipo !== 'area'
  const [regions, drawings] = [porForma ? map.regions : undefined, porForma ? map.drawings : undefined]
  const antes = doPasso.get(p)
  if (antes !== undefined && antes.grade === grade && antes.regions === regions && antes.drawings === drawings) return antes.passo
  const passo = criarPasso(p, map, grade)
  doPasso.set(p, { grade, regions, drawings, passo })
  return passo
}

interface BlocoGuardado {
  readonly passos: readonly Passo[]
  readonly cavado: readonly unknown[] | null
  readonly dele: ReadonlyMap<string, number>
  /** `null` = não sobrou peça nenhuma. */
  readonly bloco: BlocoDoQuintal | null
}
const doBloco = new WeakMap<BlocoDoQuintal, BlocoGuardado>()
/** Até onde a planta passa da beira do bloco dela. */
const PASSA_DO_BLOCO = 3
/** Que parte da copa pode ficar por cima da beira. */
const DA_COPA = 0.6
const PLANTAS = new Set(PLANTAS_DO_LUGAR)

/** A volta da caverna inteira, em casas da cidade: cavar num canto não refaz as plantas do outro lado do mapa. */
function caixaDaCaverna(blocos: readonly BlocoDaCaverna[], casas: number): Caixa {
  const lado = (LADO_NA_CAVERNA / CELULAS) * casas
  return caixaDosPontos(blocos.flatMap(({ id }): readonly Ponto[] => {
    const [coluna, linha] = lugarNaCaverna(id) ?? [0, 0]
    return [[coluna * lado, linha * lado], [(coluna + 1) * lado, (linha + 1) * lado]]
  }))
}

type DaCidade = Pick<CidadeDoMapa, 'grade' | 'construtor'>
const daLista = new WeakMap<readonly BlocoDoQuintal[], { readonly de: readonly unknown[]; readonly saida: readonly BlocoDoQuintal[] }>()
/** O quintal sem as plantas do chão aberto. O bloco que nada perdeu é o MESMO objeto, e sem caverna nem pintura a lista é a própria. */
export function semPlantasNoChaoAberto(blocos: readonly BlocoDoQuintal[], map: MapaDoChaoAberto, cidade: DaCidade): readonly BlocoDoQuintal[] {
  const de = [map.texturas, map.regions, map.drawings, map.cavernas, map.cavernaVista, map.caraDaCaverna, cidade.grade, cidade.construtor]
  const antes = daLista.get(blocos)
  if (antes !== undefined && antes.de.every((v, k) => v === de[k])) return antes.saida
  const saida = filtrar(blocos, map, cidade)
  daLista.set(blocos, { de, saida })
  return saida
}
function filtrar(blocos: readonly BlocoDoQuintal[], map: MapaDoChaoAberto, { grade, construtor }: DaCidade): readonly BlocoDoQuintal[] {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === 0)
  const daCaverna = map.cavernaVista ?? caverna?.blocos ?? null
  const passos = (map.texturas ?? []).flatMap((p): readonly Passo[] => {
    const passo = pisoDe(p) === 0 ? passoDe(p, map, grade) : null
    return passo === null ? [] : [passo]
  }).reverse()
  if (blocos.length === 0 || ((daCaverna === null || daCaverna.length === 0) && !passos.some((p) => p.abre))) return blocos
  const naCaverna = chaoDaCaverna({ cavernas: caverna === undefined ? undefined : [caverna], cavernaVista: map.cavernaVista, caraDaCaverna: map.caraDaCaverna })
  const daVolta = naCaverna === null || daCaverna === null ? null : caixaDaCaverna(daCaverna, (map.caraDaCaverna?.grade ?? caverna?.grade ?? grade) / grade)
  const dele = daMao({ construtor })
  let mudou = false
  const saida = blocos.flatMap((bloco) => {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const [x0, y0] = [coluna * LADO_DO_BLOCO - PASSA_DO_BLOCO, linha * LADO_DO_BLOCO - PASSA_DO_BLOCO]
    const daqui: Caixa = [x0, y0, x0 + LADO_DO_BLOCO + PASSA_DO_BLOCO * 2, y0 + LADO_DO_BLOCO + PASSA_DO_BLOCO * 2]
    const deles = passos.filter((p) => caixasSeTocam(p.caixa, daqui))
    const cavado = daVolta !== null && caixasSeTocam(daVolta, daqui) ? daCaverna : null
    if (cavado === null && !deles.some((p) => p.abre)) return [bloco]
    const antes = doBloco.get(bloco)
    let depois = antes?.bloco
    if (antes === undefined || depois === undefined || antes.cavado !== cavado || antes.dele !== dele || antes.passos.length !== deles.length || antes.passos.some((p, k) => p !== deles[k])) {
      const aberto = (x: number, y: number): boolean => (cavado !== null && naCaverna?.({ x: x * grade, y: y * grade }) === true) || deles.find(({ caixa: c, dentro }) => x >= c[0] && y >= c[1] && x <= c[2] && y <= c[3] && dentro(x, y))?.abre === true
      const novo = semAsDoAberto(bloco, aberto, dele)
      // A caverna cresceu longe dali, e aqui saem as mesmas: o bloco continua o de antes.
      depois = novo !== null && antes?.bloco?.p === novo.p ? antes.bloco : novo
      doBloco.set(bloco, { passos: deles, cavado, dele, bloco: depois })
    }
    if (depois !== bloco) mudou = true
    return depois === null ? [] : [depois]
  })
  return mudou ? saida : blocos
}

/** A planta que ele pôs à mão fica: se está ali, foi ele que quis. */
function semAsDoAberto(bloco: BlocoDoQuintal, aberto: (x: number, y: number) => boolean, dele: ReadonlyMap<string, number>): BlocoDoQuintal | null {
  const pecas = lerBlocoDoQuintal(bloco)
  const sai = (p: PecaDoQuintal): boolean => {
    const grupo = grupoDaPeca(p)
    return grupo !== null && PLANTAS.has(grupo) && tocou(p, aberto, DA_COPA) && !(p.tipo === 'objeto' && dele.has(chaveDaPeca(p.peca, p)))
  }
  const ficam = pecas.filter((p) => !sai(p))
  return ficam.length === pecas.length ? bloco : ficam.length === 0 ? null : blocoCom(bloco.id, ficam)
}

/** O recorte da jogadora: só com a caverna e a pintura que ela tem nele. */
export function recorteSemAsDoChaoAberto(recorte: MapData, { cidade }: Pick<MapData, 'cidade'>): MapData {
  const { quintalVisto } = recorte
  if (cidade === undefined || quintalVisto === undefined) return recorte
  const ficam = semPlantasNoChaoAberto(quintalVisto, recorte, cidade)
  return ficam === quintalVisto ? recorte : { ...recorte, quintalVisto: ficam.length === 0 ? undefined : [...ficam] }
}
