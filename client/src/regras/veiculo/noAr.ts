/**
 * O VEÍCULO NO AR (29/12/2026): o dirigível, o balão e o planador têm três paradas, pousado, baixo e alto. No ar nada do chão os segura
 * (parede, água, abismo, casa, muralha), só a borda do mapa; e quem vai neles não pisa em nada nem alcança nada do chão. A altura é a da
 * ficha (`Token.movimento`), a mesma da sombra. Pura, igual no mestre e na jogadora, e sem importar o veículo (`lib/vehicle.ts` importa daqui).
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Token } from '../../types/map'
import { alturaDaFicha } from '../movimento/altura'
import { estaCaido } from './caido'
import { pecaQueAnda, pontoNoCorpo, temCorpo } from './corpo'

export type NivelDoVoo = 'pousado' | 'baixo' | 'alto'

/** As paradas, em casas acima do chão. Baixo ainda alcança a escada de corda; alto passa por cima de tudo. */
export const NIVEIS: Record<NivelDoVoo, number> = { pousado: 0, baixo: 3, alto: 8 }
export const NOMES_DOS_NIVEIS: readonly NivelDoVoo[] = ['pousado', 'baixo', 'alto']
/** O nome de cada altura: o mesmo no cartão do mestre, na alça sobre o mapa e na tela de quem joga. */
export const ROTULO_DO_NIVEL: Record<NivelDoVoo, string> = { pousado: 'Pousado', baixo: 'Baixo', alto: 'Alto' }
export const ehNivelDoVoo = (valor: unknown): valor is NivelDoVoo => NOMES_DOS_NIVEIS.some((nivel) => nivel === valor)

/** A peça de que o veículo nasceu voa: é ela que decide, não o jeito de andar que o mestre deu à ficha. */
export const podeVoar = (token: Pick<Token, 'corpo'>): boolean => pecaQueAnda(token.corpo?.objeto.mobilia)?.voa === true

/** Está no ar agora: nada do chão o segura. O destruído nunca está, ainda que a ficha guarde uma altura. */
export const estaNoAr = (token: Pick<Token, 'corpo' | 'movimento'>): boolean => podeVoar(token) && !estaCaido(token) && alturaDaFicha(token) > 0

/** A parada mais perto da altura gravada: o mestre pode ter posto 5 casas na mão pelo cartão da ficha. */
export function nivelDe(token: Pick<Token, 'corpo' | 'movimento'>): NivelDoVoo {
  const altura = estaNoAr(token) ? alturaDaFicha(token) : 0
  if (altura === 0) return 'pousado'
  return altura < (NIVEIS.baixo + NIVEIS.alto) / 2 ? 'baixo' : 'alto'
}

/** O veículo na parada pedida. Quem não voa, já está nela, ou caiu e quer subir: o MESMO mapa. */
export function comNivel(map: MapData, vehicleId: string, nivel: NivelDoVoo): MapData {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  if (veiculo === undefined || !podeVoar(veiculo) || alturaDaFicha(veiculo) === NIVEIS[nivel]) return map
  if (nivel !== 'pousado' && estaCaido(veiculo)) return map
  const { movimento: antes, ...resto } = veiculo
  const doDono = antes?.doDono === undefined ? {} : { doDono: antes.doDono }
  const movimento = nivel === 'pousado' ? doDono : { jeito: 'voar' as const, altura: NIVEIS[nivel], ...doDono }
  const novo: Token = Object.keys(movimento).length === 0 ? resto : { ...resto, movimento }
  return { ...map, tokens: map.tokens.map((t) => (t === veiculo ? novo : t)) }
}

/** Cada ficha que está no casco e o veículo que a leva; o próprio veículo leva a si mesmo. */
type NoAr = ReadonlyMap<string, Token>
const NINGUEM: ReadonlySet<string> = new Set()
type Guardadas = WeakMap<readonly Token[], { quem: NoAr; ids: ReadonlySet<string> }>
const guardadas: Guardadas = new WeakMap()
const guardadasDoCasco: Guardadas = new WeakMap()

/**
 * Cada veículo que voa, quem vai nele e quem essas fichas levam no colo (`Token.levadoPor`, um nível só). No mapa do mestre quem vai é a lista de
 * quem embarcou; na tela da jogadora, que não a recebe, é quem está em cima do corpo na mesma altura. Pergunta-se a cada ficha: fica guardado.
 */
const quemEstaNoAr = (map: Pick<MapData, 'tokens' | 'grid'>): { quem: NoAr; ids: ReadonlySet<string> } => quemVaiNoCasco(map, guardadas, estaNoAr)

function quemVaiNoCasco(map: Pick<MapData, 'tokens' | 'grid'>, prontas: Guardadas, conta: (veiculo: Token) => boolean): { quem: NoAr; ids: ReadonlySet<string> } {
  const pronta = prontas.get(map.tokens)
  if (pronta !== undefined) return pronta
  const noAr = new Map<string, Token>()
  for (const veiculo of map.tokens) {
    if (!temCorpo(veiculo) || !conta(veiculo)) continue
    noAr.set(veiculo.id, veiculo)
    const altura = alturaDaFicha(veiculo)
    const vaiNele =
      veiculo.veiculo !== undefined
        ? (t: Token): boolean => t.veiculo === undefined && veiculo.veiculo?.passageiros?.includes(t.id) === true
        : (t: Token): boolean => !temCorpo(t) && pisoDe(t) === pisoDe(veiculo) && alturaDaFicha(t) === altura && pontoNoCorpo(veiculo, map.grid, t)
    for (const t of map.tokens) if (vaiNele(t) && !noAr.has(t.id)) noAr.set(t.id, veiculo)
  }
  const levadas = noAr.size === 0 ? [] : map.tokens.flatMap((t): [string, Token][] => {
    const veiculo = temCorpo(t) || noAr.has(t.id) || typeof t.levadoPor !== 'string' ? undefined : noAr.get(t.levadoPor)
    return veiculo === undefined ? [] : [[t.id, veiculo]]
  })
  for (const [id, veiculo] of levadas) noAr.set(id, veiculo)
  const resposta = { quem: noAr, ids: noAr.size === 0 ? NINGUEM : new Set(noAr.keys()) }
  prontas.set(map.tokens, resposta)
  return resposta
}

/** As fichas que estão no ar: os veículos que voam, quem vai neles e quem elas levam. */
export const fichasNoAr = (map: Pick<MapData, 'tokens' | 'grid'>): ReadonlySet<string> => quemEstaNoAr(map).ids

/**
 * O mesmo com o casco em qualquer altura (30/12/2026): quem está a bordo do que voa está em cima do lugar, e não dentro dele, também depois de
 * pousar. Só o mestre sabe quem embarcou; na tela da jogadora, vale quem está em cima do corpo na altura dele.
 */
export const fichasNoCasco = (map: Pick<MapData, 'tokens' | 'grid'>): ReadonlySet<string> => quemVaiNoCasco(map, guardadasDoCasco, podeVoar).ids

/** O que voa e leva esta ficha, pousado ou no ar; ele mesmo leva a si. `null` = ela não está em casco nenhum. */
export const cascoDe = (map: Pick<MapData, 'tokens' | 'grid'>, fichaId: string): Token | null => quemVaiNoCasco(map, guardadasDoCasco, podeVoar).quem.get(fichaId) ?? null

/** O veículo no ar que leva esta ficha, pelo que o mapa de quem pergunta mostra; `null` = ela está no chão, ou no próprio veículo. */
export function veiculoNoArDe(map: Pick<MapData, 'tokens' | 'grid'>, ficha: Pick<Token, 'id'>): Token | null {
  const veiculo = quemEstaNoAr(map).quem.get(ficha.id)
  return veiculo === undefined || veiculo.id === ficha.id ? null : veiculo
}

/** O lugar dela na pilha de quem está no ar: o casco mais alto por cima, e quem vai nele logo acima dele. 0 = está no chão. */
export function ordemNoAr(map: Pick<MapData, 'tokens' | 'grid'>, ficha: Pick<Token, 'id'>): number {
  const veiculo = quemEstaNoAr(map).quem.get(ficha.id)
  return veiculo === undefined ? 0 : alturaDaFicha(veiculo) / 100 + (veiculo.id === ficha.id ? 0 : 0.001)
}

/** A ficha na altura em que está: quem vai no que voa, na do veículo. É a que o relevo soma ao chão embaixo dela (`regras/relevo/altura.ts`). */
export function comOVoo<T extends Pick<Token, 'id' | 'movimento'>>(map: Pick<MapData, 'tokens' | 'grid'>, ficha: T): T {
  const veiculo = veiculoNoArDe(map, ficha)
  return veiculo === null ? ficha : { ...ficha, movimento: veiculo.movimento }
}

/** Tudo o que segura ou atrasa quem anda no chão. */
const SO_NO_CHAO = [
  'aguas', 'areiaDoFundo', 'abismos', 'abismoPintado', 'barranco', 'carimbos', 'plataformas', 'plataformasVistas', 'ladoDeFora', 'cidade', 'casasVistas', 'cavernas', 'cavernaVista', 'alturas', 'alturasVistas', 'caraDasAlturas', 'gas', 'pocas',
] as const satisfies readonly (keyof MapData)[]

const ceus = new WeakMap<MapData, MapData>()

/**
 * O MAPA COMO QUEM VOA O SENTE: sem parede, objeto, água, buraco, casa, rocha nem relevo. As fichas e o tamanho são os do mapa, então a borda
 * ainda segura e a vez, a posse e o passo da batalha seguem valendo. Só para medir: quem grava grava no mapa de verdade.
 */
export function ceuAberto(map: MapData): MapData {
  const pronto = ceus.get(map)
  if (pronto !== undefined) return pronto
  const ceu: MapData = { ...map, walls: [], props: [], floor: [], regions: [], drawings: [], offFloor: 'free' }
  for (const campo of SO_NO_CHAO) delete ceu[campo]
  ceus.set(map, ceu)
  // O céu do céu é ele mesmo: quem planeja o caminho passa por aqui duas vezes, e guarda conta pelo mapa.
  ceus.set(ceu, ceu)
  return ceu
}

/** O mapa em que o passo desta ficha se mede: o céu para o veículo no ar, o chão de sempre para o resto. */
export const mapaDoPassoDoVeiculo = (map: MapData, veiculo: Pick<Token, 'corpo' | 'movimento'> | null | undefined): MapData => (veiculo !== null && veiculo !== undefined && estaNoAr(veiculo) ? ceuAberto(map) : map)

/** O mesmo para uma ficha qualquer: o céu para quem está no ar (o veículo, quem vai nele e quem elas levam). */
export const mapaEmQueElaAnda = (map: MapData, ficha: Pick<Token, 'id'>): MapData => (fichasNoAr(map).has(ficha.id) ? ceuAberto(map) : map)
