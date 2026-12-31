import type { Agua, CorteDaAgua, Prop } from '../../types/map'
// Direto do módulo puro: `../pisos` reexporta o mesmo `pisoDe`, mas puxa `carry` e a validação do movimento, e com
// eles uma store (o catálogo da mobília importa esta regra; `lib/nuvem/pureza.test.ts`).
import { pisoDe } from '../pisoDaEntidade'
import { larguraDoRio } from './dados'
import { comACurvaDe, curvaGuardada, pedacoDoRio, pontoMaisPerto } from './forma'

/**
 * COMPORTA QUE CORTA A ÁGUA (pedido do dono de 14/12/2026, PEDIDOS.md "Comporta que corta a água"). Lógica pura,
 * igual no mestre e no jogador:
 *
 * - A comporta FECHADA (a versão do desenho: `mobiliaVersao` ausente; a aberta é `'aberta'`) com "Corta a água"
 *   ligado (`Prop.cortaAgua`), no mesmo piso, com o meio sobre um rio, seca o rio dela até a foz. Dá para andar no
 *   trecho seco, mesmo com "Barra a passagem" (`lib/agua/regra.ts`).
 * - Duas comportas no mesmo rio: vale a de mais acima que estiver fechada (o menor `s`).
 * - RIO EM ANEL: não tem foz, a água sai pela volta inteira. Fechou uma comporta, o anel inteiro seca, começando
 *   nela e dando a volta (decisão do Claude, 14/12/2026: parar a correnteza e deixar a água cheia mentiria que a
 *   comporta faz algo).
 * - Comporta fora de rio, no lago e no mar: nada muda.
 * - O RIO DE LAVA também (31/12/2026): o trecho cortado vira crosta fria, que não barra, não fere e não clareia.
 * - A comporta escondida no editor (`hidden`) não corta: o mestre nem a vê. A secreta, a da zona oculta e a da sala
 *   secreta cortam (é o mundo): o recorte do jogador leva só o rio seco, nunca a comporta.
 */

/** "Corta a água": quanto o canal leva para esvaziar ou encher, em segundos. */
export const SEGUNDOS_DA_COMPORTA = { min: 1, max: 5, padrao: 3 } as const

/** O valor que a comporta nova recebe (ligado, 3 s). */
export const CORTE_PADRAO: CorteDaAgua = { segundos: SEGUNDOS_DA_COMPORTA.padrao }

export function ehComporta(prop: Pick<Prop, 'mobilia'>): boolean {
  return prop.mobilia === 'comporta'
}

/** Fechada é o desenho de sempre da comporta; só a versão `'aberta'` deixa a água passar. */
export function comportaFechada(prop: Pick<Prop, 'mobiliaVersao'>): boolean {
  return prop.mobiliaVersao !== 'aberta'
}

/** Os segundos do corte, dentro de 1 a 5 (arquivo estragado cai no padrão). */
export function segundosDoCorte(corte: CorteDaAgua | undefined): number {
  const s = corte?.segundos
  if (typeof s !== 'number' || !Number.isFinite(s)) return SEGUNDOS_DA_COMPORTA.padrao
  return Math.min(SEGUNDOS_DA_COMPORTA.max, Math.max(SEGUNDOS_DA_COMPORTA.min, s))
}

/** A comporta com "Corta a água" ligado. */
export function cortaAAgua(prop: Pick<Prop, 'mobilia' | 'cortaAgua'>): boolean {
  return ehComporta(prop) && prop.cortaAgua !== undefined && prop.cortaAgua.desligado !== true
}

/** Onde a comporta corta o rio: o índice fracionário na curva (`curvaGuardada`), a distância ao longo dela (px) e os segundos. */
export interface CorteDoRio {
  indice: number
  s: number
  segundos: number
}

/**
 * O corte do rio pelas comportas fechadas (a de mais acima), ou `null`. Só no rio inteiro do mestre: o jogador lê
 * o rio seco do recorte (`RecorteDaAgua.seco`).
 */
export function corteDoRio(agua: Agua, props: readonly Prop[] | undefined, grid: number): CorteDoRio | null {
  if (agua.tipo !== 'rio' || agua.recorte !== undefined || props === undefined || !(grid > 0)) return null
  // O corte é do rio inteiro: a comporta rio acima do pedaço que ela recebe também o seca.
  const pedaco = pedacoDoRio(agua)
  if (pedaco !== undefined) {
    const corte = corteDoRio(pedaco.inteiro, props, grid)
    if (corte === null || corte.s >= pedaco.ate) return null
    return { ...corte, s: Math.max(0, corte.s - pedaco.de), indice: pedaco.tirados === 0 ? corte.indice : Math.max(0, corte.indice - pedaco.tirados + 1) }
  }
  const piso = pisoDe(agua)
  // O meio da comporta sobre a água, ou a meia casa dela (comporta de 2 casas num rio fino, posta um tico de lado).
  const alcance = Math.max((larguraDoRio(agua) * grid) / 2, grid / 2)
  let xy: readonly number[] | null = null
  let melhor: CorteDoRio | null = null
  for (const p of props) {
    if (!cortaAAgua(p) || !comportaFechada(p) || p.hidden === true || pisoDe(p) !== piso || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue
    xy ??= curvaGuardada(agua, grid)
    const perto = pontoMaisPerto(xy, p.x, p.y)
    if (perto === null || perto.distancia > alcance) continue
    if (melhor === null || perto.s < melhor.s) melhor = { indice: perto.indice, s: perto.s, segundos: segundosDoCorte(p.cortaAgua) }
  }
  return melhor
}

/** O rio com o corte das comportas junto: é a versão que a lembrança dela guarda (`lib/nevoa/aguaLembrada.ts`). Nunca no arquivo nem na mensagem. */
interface RioComCorte extends Agua {
  readonly corte: CorteDoRio
}
const comCorte = new WeakMap<Agua, RioComCorte>()

/** A água como está agora, com o corte dela. Sem corte, a própria; o mesmo corte volta no mesmo objeto. */
export function comOCorte(agua: Agua, props: readonly Prop[] | undefined, grid: number): Agua {
  const corte = corteDoRio(agua, props, grid)
  if (corte === null) return agua
  const antes = comCorte.get(agua)
  if (antes !== undefined && antes.corte.s === corte.s && antes.corte.segundos === corte.segundos) return antes
  const agora: RioComCorte = comACurvaDe({ ...agua, corte }, agua)
  comCorte.set(agua, agora)
  return agora
}

const temCorte = (agua: Agua): agua is RioComCorte => 'corte' in agua
/** O corte que o rio tinha quando ela o viu. */
export const corteGuardado = (agua: Agua): CorteDoRio | null => (temCorte(agua) ? agua.corte : null)

/** O ponto (px de mundo) cai no trecho seco do rio do mestre? (no anel, todo ponto) */
export function noTrechoSeco(agua: Agua, corte: CorteDoRio | null, grid: number, x: number, y: number): boolean {
  if (corte === null) return false
  if (agua.anel === true) return true
  const perto = pontoMaisPerto(curvaGuardada(agua, grid), x, y)
  return perto !== null && perto.s >= corte.s
}

/** O ponto (px de mundo) cai no trecho seco do rio que o JOGADOR recebeu (`RecorteDaAgua.seco`)? */
export function noTrechoSecoDoRecorte(agua: Agua, x: number, y: number): boolean {
  const seco = agua.recorte?.seco
  if (agua.tipo !== 'rio' || seco === undefined) return false
  if (agua.anel === true) return true
  const perto = medidaNoRecorte(agua, x, y)
  return perto !== null && perto.s >= seco.desde
}

/**
 * O ponto do rio que o JOGADOR recebeu (`Agua.recorte`, sem os pontos) mais perto de (x, y): a medida ao longo do rio
 * (px da curva do mestre, a mesma do `seco.desde`) e a distância até o traço. `null` sem trecho perto.
 */
export function medidaNoRecorte(agua: Agua, x: number, y: number): { s: number; distancia: number } | null {
  let melhor: { s: number; distancia: number } | null = null
  for (const t of agua.recorte?.trechos ?? []) {
    const perto = pontoMaisPerto(t.pontos, x, y)
    if (perto !== null && perto.distancia < (melhor?.distancia ?? Infinity)) melhor = { s: t.s0 + perto.s, distancia: perto.distancia }
  }
  return melhor
}

/** O seco de uma água para o desenho: de onde (px, na medida do traço que o desenho recebe) e em quantos segundos. */
export interface SecoParaODesenho {
  s: number
  segundos: number
}

/** O seco de cada rio para o desenho, por id: o do mestre sai das comportas; o do jogador, do recorte. */
export function secosDasAguas(aguas: readonly Agua[] | undefined, props: readonly Prop[] | undefined, grid: number): Map<string, SecoParaODesenho> {
  const saida = new Map<string, SecoParaODesenho>()
  for (const agua of aguas ?? []) {
    if (agua.tipo !== 'rio') continue
    if (agua.recorte !== undefined) {
      const seco = agua.recorte.seco
      if (seco !== undefined && Number.isFinite(seco.desde)) saida.set(agua.id, { s: seco.desde, segundos: segundosDoCorte({ segundos: seco.segundos }) })
      continue
    }
    const corte = corteDoRio(agua, props, grid)
    if (corte !== null) saida.set(agua.id, { s: corte.s, segundos: corte.segundos })
  }
  return saida
}

/**
 * A leitura do disco (`deserializeMap`): o "Corta a água" só vale na comporta, com os segundos de 1 a 5 e só o
 * `desligado: true`. Campo estragado ou em outro tipo sai; a comporta de antes (sem o campo) fica como está.
 */
export function lerCortaAguaDoArquivo(prop: Prop): Prop {
  const bruto: unknown = prop.cortaAgua
  if (bruto === undefined) return prop
  const { cortaAgua: _fora, ...sem } = prop
  if (!ehComporta(prop) || typeof bruto !== 'object' || bruto === null) return sem
  const lido: { segundos?: unknown; desligado?: unknown } = bruto
  if (typeof lido.segundos !== 'number' || !Number.isFinite(lido.segundos)) return sem
  const corte: CorteDaAgua = { segundos: segundosDoCorte({ segundos: lido.segundos }) }
  if (lido.desligado === true) corte.desligado = true
  return { ...sem, cortaAgua: corte }
}

/**
 * Abrir ou fechar pelo menu e pela ficha (volta 2 do conselho, 14/12/2026): a comporta de antes do "Corta a água"
 * (sem o campo) passa a cortar, com o padrão, no mesmo passo do desfazer. A carga do mapa antigo não liga nada.
 */
export function comComportaTrocada<M extends { props: Prop[] }>(map: M, id: string): M {
  const atual = map.props.find((p) => p.id === id)
  if (atual === undefined || !ehComporta(atual) || atual.cortaAgua !== undefined) return map
  return comCorteDaComporta(map, id, { ...CORTE_PADRAO })
}

/**
 * A medida ao longo do rio (px da curva) do ponto mais perto de (x, y): a da cachoeira, para secar junto.
 * O rio da jogadora chega sem `pontos` (só os trechos do recorte, com o `s0` na medida do mestre), então a
 * medida dela sai do recorte; sem isso a cachoeira nunca secava na tela dela.
 */
export function sNoRio(agua: Agua, grid: number, x: number, y: number): number | null {
  if (agua.recorte !== undefined) return medidaNoRecorte(agua, x, y)?.s ?? null
  return pontoMaisPerto(curvaGuardada(agua, grid), x, y)?.s ?? null
}

/** O mapa com o "Corta a água" do objeto trocado (`undefined` tira o campo). Nada muda: o mesmo mapa. */
export function comCorteDaComporta<M extends { props: Prop[] }>(map: M, id: string, corte: CorteDaAgua | undefined): M {
  const atual = map.props.find((p) => p.id === id)
  if (atual === undefined || !ehComporta(atual)) return map
  const novo: CorteDaAgua | undefined = corte === undefined ? undefined : { segundos: segundosDoCorte(corte), ...(corte.desligado === true ? { desligado: true as const } : {}) }
  if (JSON.stringify(atual.cortaAgua ?? null) === JSON.stringify(novo ?? null)) return map
  return {
    ...map,
    props: map.props.map((p) => {
      if (p.id !== id) return p
      if (novo !== undefined) return { ...p, cortaAgua: novo }
      const { cortaAgua: _fora, ...sem } = p
      return sem
    }),
  }
}
