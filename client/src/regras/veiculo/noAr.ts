/**
 * O VEÍCULO NO AR (29/12/2026): o dirigível, o balão e o planador têm três paradas, pousado, baixo e alto. No ar nada do chão os segura
 * (parede, água, abismo, casa, muralha), só a borda do mapa; e quem vai neles não pisa em nada nem alcança nada do chão. A altura é a da
 * ficha (`Token.movimento`), a mesma da sombra. Pura, igual no mestre e na jogadora, e sem importar o veículo (`lib/vehicle.ts` importa daqui).
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Token } from '../../types/map'
import { alturaDaFicha } from '../movimento/altura'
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

/** Está no ar agora: nada do chão o segura. */
export const estaNoAr = (token: Pick<Token, 'corpo' | 'movimento'>): boolean => podeVoar(token) && alturaDaFicha(token) > 0

/** A parada mais perto da altura gravada: o mestre pode ter posto 5 casas na mão pelo cartão da ficha. */
export function nivelDe(token: Pick<Token, 'corpo' | 'movimento'>): NivelDoVoo {
  const altura = podeVoar(token) ? alturaDaFicha(token) : 0
  if (altura === 0) return 'pousado'
  return altura < (NIVEIS.baixo + NIVEIS.alto) / 2 ? 'baixo' : 'alto'
}

/** O veículo na parada pedida. Quem não voa, ou já está nela: o MESMO mapa. */
export function comNivel(map: MapData, vehicleId: string, nivel: NivelDoVoo): MapData {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  if (veiculo === undefined || !podeVoar(veiculo) || alturaDaFicha(veiculo) === NIVEIS[nivel]) return map
  const { movimento: antes, ...resto } = veiculo
  const doDono = antes?.doDono === undefined ? {} : { doDono: antes.doDono }
  const movimento = nivel === 'pousado' ? doDono : { jeito: 'voar' as const, altura: NIVEIS[nivel], ...doDono }
  const novo: Token = Object.keys(movimento).length === 0 ? resto : { ...resto, movimento }
  return { ...map, tokens: map.tokens.map((t) => (t === veiculo ? novo : t)) }
}

const NINGUEM: ReadonlySet<string> = new Set()
const guardadas = new WeakMap<readonly Token[], ReadonlySet<string>>()

/**
 * As fichas que estão no ar: cada veículo que voa e quem vai nele. No mapa do mestre quem vai é a lista de quem embarcou; na tela da
 * jogadora, que não a recebe, é quem está em cima do corpo na mesma altura. Pergunta-se a cada ficha: fica guardado por lista.
 */
export function fichasNoAr(map: Pick<MapData, 'tokens' | 'grid'>): ReadonlySet<string> {
  const pronta = guardadas.get(map.tokens)
  if (pronta !== undefined) return pronta
  const noAr = new Set<string>()
  for (const veiculo of map.tokens) {
    if (!temCorpo(veiculo) || !estaNoAr(veiculo)) continue
    noAr.add(veiculo.id)
    const altura = alturaDaFicha(veiculo)
    const vaiNele =
      veiculo.veiculo !== undefined
        ? (t: Token): boolean => t.veiculo === undefined && veiculo.veiculo?.passageiros?.includes(t.id) === true
        : (t: Token): boolean => !temCorpo(t) && pisoDe(t) === pisoDe(veiculo) && alturaDaFicha(t) === altura && pontoNoCorpo(veiculo, map.grid, t)
    for (const t of map.tokens) if (vaiNele(t)) noAr.add(t.id)
  }
  const resposta = noAr.size === 0 ? NINGUEM : noAr
  guardadas.set(map.tokens, resposta)
  return resposta
}

/** O veículo no ar que leva esta ficha, pelo que o mapa de quem pergunta mostra; `null` = ela está no chão, ou no próprio veículo. */
export function veiculoNoArDe(map: Pick<MapData, 'tokens' | 'grid'>, ficha: Token): Token | null {
  if (temCorpo(ficha) || !fichasNoAr(map).has(ficha.id)) return null
  const deCima = map.tokens.filter((v) => temCorpo(v) && estaNoAr(v) && pisoDe(v) === pisoDe(ficha))
  return deCima.find((v) => v.veiculo?.passageiros?.includes(ficha.id) === true) ?? deCima.find((v) => temCorpo(v) && alturaDaFicha(v) === alturaDaFicha(ficha) && pontoNoCorpo(v, map.grid, ficha)) ?? null
}

/** Tudo o que segura ou atrasa quem anda no chão. */
const SO_NO_CHAO = [
  'aguas', 'areiaDoFundo', 'abismos', 'abismoPintado', 'barranco', 'carimbos', 'plataformas', 'plataformasVistas', 'ladoDeFora', 'cidade', 'cavernas', 'cavernaVista', 'gas', 'pocas',
] as const satisfies readonly (keyof MapData)[]

const ceus = new WeakMap<MapData, MapData>()

/**
 * O MAPA COMO QUEM VOA O SENTE: sem parede, objeto, água, buraco, casa nem rocha. As fichas e o tamanho são os do mapa, então a borda
 * ainda segura e a vez, a posse e o passo da batalha seguem valendo. Só para medir: quem grava grava no mapa de verdade.
 */
export function ceuAberto(map: MapData): MapData {
  const pronto = ceus.get(map)
  if (pronto !== undefined) return pronto
  const ceu: MapData = { ...map, walls: [], props: [], floor: [], regions: [], drawings: [], offFloor: 'free' }
  for (const campo of SO_NO_CHAO) delete ceu[campo]
  ceus.set(map, ceu)
  return ceu
}

/** O mapa em que o passo desta ficha se mede: o céu para o veículo no ar, o chão de sempre para o resto. */
export const mapaDoPassoDoVeiculo = (map: MapData, veiculo: Pick<Token, 'corpo' | 'movimento'> | null | undefined): MapData => (veiculo !== null && veiculo !== undefined && estaNoAr(veiculo) ? ceuAberto(map) : map)
