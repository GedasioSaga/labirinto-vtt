/**
 * O CHÃO ABERTO (P78): onde o mestre cavou uma caverna, ou pintou terra, pedra, areia, água ou lava em cima do campo, a planta que nasceu
 * sozinha ali não se vê. A pintura que um Chão posto depois cobriu não conta: quem se vê é ele. É filtro na hora de ver, e nada se grava:
 * desfazer a caverna ou a pintura traz as plantas de volta. Só olha o que está no mapa que recebe: no recorte da jogadora, a caverna que ela
 * não conhece não abre clareira nenhuma. Pura.
 */
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData } from '../../../types/map'
import type { BlocoDaCaverna } from '../../../types/mapa/caverna'
import type { BlocoDoQuintal, CidadeDoMapa } from '../../../types/mapa/cidade'
import { chaoDaCaverna } from '../../caverna/chaoDaCaverna'
import { CELULAS, LADO_DO_BLOCO as LADO_NA_CAVERNA, lugarDoBloco as lugarNaCaverna } from '../../caverna/malha'
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../blocoDoQuintal'
import { caixaDosPontos, caixasSeTocam, type Caixa, type Ponto } from '../contas'
import { grupoDaPeca, PLANTAS_DO_LUGAR } from './grupos'
import { criarPilha, pecasDaPilha, tintasDoChao, type MapaDaPilha, type PecaDaPilha, type Tinta } from './pilhaDoChao'
import { chaveDaPeca, daMao } from './queSeVe'
import { tocou } from './tocou'

export type MapaDoChaoAberto = MapaDaPilha & Partial<Pick<MapData, 'cavernas' | 'cavernaVista' | 'caraDaCaverna'>>

interface BlocoGuardado {
  readonly tintas: readonly Tinta[]
  readonly pecas: readonly PecaDaPilha[]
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
const asMesmas = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((v, k) => v === b[k])
/** O quintal sem as plantas do chão aberto. O bloco que nada perdeu é o MESMO objeto, e sem caverna nem pintura a lista é a própria. */
export function semPlantasNoChaoAberto(blocos: readonly BlocoDoQuintal[], map: MapaDoChaoAberto, cidade: DaCidade): readonly BlocoDoQuintal[] {
  const de = [map.texturas, map.floor, map.regions, map.drawings, map.cavernas, map.cavernaVista, map.caraDaCaverna, cidade.grade, cidade.construtor]
  const antes = daLista.get(blocos)
  if (antes !== undefined && antes.de.every((v, k) => v === de[k])) return antes.saida
  const saida = filtrar(blocos, map, cidade)
  daLista.set(blocos, { de, saida })
  return saida
}
function filtrar(blocos: readonly BlocoDoQuintal[], map: MapaDoChaoAberto, { grade, construtor }: DaCidade): readonly BlocoDoQuintal[] {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === 0)
  const daCaverna = map.cavernaVista ?? caverna?.blocos ?? null
  const tintas = tintasDoChao(map, grade).filter((t) => t.abre !== null)
  if (blocos.length === 0 || ((daCaverna === null || daCaverna.length === 0) && !tintas.some((t) => t.abre))) return blocos
  const pecas = pecasDaPilha(map.floor ?? [], grade)
  const naCaverna = chaoDaCaverna({ cavernas: caverna === undefined ? undefined : [caverna], cavernaVista: map.cavernaVista, caraDaCaverna: map.caraDaCaverna })
  const daVolta = naCaverna === null || daCaverna === null ? null : caixaDaCaverna(daCaverna, (map.caraDaCaverna?.grade ?? caverna?.grade ?? grade) / grade)
  const dele = daMao({ construtor })
  let mudou = false
  const saida = blocos.flatMap((bloco) => {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const [x0, y0] = [coluna * LADO_DO_BLOCO - PASSA_DO_BLOCO, linha * LADO_DO_BLOCO - PASSA_DO_BLOCO]
    const daqui: Caixa = [x0, y0, x0 + LADO_DO_BLOCO + PASSA_DO_BLOCO * 2, y0 + LADO_DO_BLOCO + PASSA_DO_BLOCO * 2]
    const dali = <T extends { readonly caixa: Caixa }>(todos: readonly T[]): readonly T[] => todos.filter((t) => caixasSeTocam(t.caixa, daqui))
    const pintado = dali(tintas)
    const cavado = daVolta !== null && caixasSeTocam(daVolta, daqui) ? daCaverna : null
    if (cavado === null && !pintado.some((t) => t.abre)) return [bloco]
    const porCima = dali(pecas)
    const antes = doBloco.get(bloco)
    let depois = antes?.bloco
    if (antes === undefined || depois === undefined || antes.cavado !== cavado || antes.dele !== dele || !asMesmas(antes.tintas, pintado) || !asMesmas(antes.pecas, porCima)) {
      const pilha = criarPilha(pintado, porCima, cavado === null || naCaverna === null ? null : (x, y) => naCaverna({ x: x * grade, y: y * grade }))
      const aberto = (x: number, y: number): boolean => {
        const { tapa } = pilha(x, y)
        return tapa === 'caverna' || tapa?.abre === true
      }
      const novo = semAsDoAberto(bloco, aberto, dele)
      // A caverna cresceu longe dali, e aqui saem as mesmas: o bloco continua o de antes.
      depois = novo !== null && antes?.bloco?.p === novo.p ? antes.bloco : novo
      doBloco.set(bloco, { tintas: pintado, pecas: porCima, cavado, dele, bloco: depois })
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
