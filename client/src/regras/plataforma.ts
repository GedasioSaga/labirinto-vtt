/**
 * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b de `docs/planos/mecanicas-novas/PLANO.md`): a regra pura.
 * Quem vai junto (a ficha com o centro em cima, no piso em que a plataforma está), a parada seguinte em cada
 * sentido, a viagem e o vão que barra (no piso em que ela não está, a área é poço e barra a passagem, no molde
 * de `aguaQueBarra`). A plataforma sobe e desce no mesmo lugar: quem vai junto troca de piso e fica na mesma casa,
 * então nunca atravessa parede. A mesma conta serve o mestre (o desenho do editor e a store) e o recorte do
 * jogador (`vistaNoPiso`).
 */
import type { RegionPoint } from '../types/map'
import type { AparenciaDaPlataforma, Plataforma, PlataformaVista, SentidoDaPlataforma, ViagemDaPlataforma } from '../types/mapa/plataformas'
import { ehPiso, pisoDe } from '../lib/pisoDaEntidade'

/** O tempo de uma viagem (s): de 1 a 5, padrão 3 (o teto de 5 s da animação de ambiente). */
export const SEGUNDOS_DA_PLATAFORMA = { min: 1, max: 5, padrao: 3 } as const
/** O lado da plataforma em casas: a que o mestre põe nasce com 2 x 2; o painel vai de 1 a 8. */
export const LADO_DA_PLATAFORMA_CASAS = { min: 1, max: 8, padrao: 2 } as const
export const APARENCIAS_DA_PLATAFORMA: readonly AparenciaDaPlataforma[] = ['madeira', 'metal', 'gaiola']
/** Quantas plataformas uma cena guarda (a leitura do arquivo corta o resto). */
export const TETO_DE_PLATAFORMAS = 40
/** O passo da prova do vão, em fração da casa (o mesmo da água). */
const PASSO_DA_PROVA = 0.25

export function ehAparenciaDaPlataforma(v: unknown): v is AparenciaDaPlataforma {
  return typeof v === 'string' && (APARENCIAS_DA_PLATAFORMA as readonly string[]).includes(v)
}

export function segundosDaPlataforma(v: number): number {
  if (!Number.isFinite(v)) return SEGUNDOS_DA_PLATAFORMA.padrao
  return Math.min(SEGUNDOS_DA_PLATAFORMA.max, Math.max(SEGUNDOS_DA_PLATAFORMA.min, Math.round(v)))
}

/** As paradas que valem: pisos inteiros na faixa, sem repetir, em ordem. Menos de 2: `null` (não é elevador). */
export function paradasValidas(lista: readonly unknown[]): number[] | null {
  const pisos = [...new Set(lista.filter(ehPiso))].sort((a, b) => a - b)
  return pisos.length >= 2 ? pisos : null
}

/** O ponto cai em cima da plataforma? (a borda de cima e a da esquerda contam; a de baixo e a da direita, não). */
export function pontoNaPlataforma(p: Pick<Plataforma, 'x' | 'y' | 'largura' | 'altura'>, ponto: RegionPoint): boolean {
  return ponto.x >= p.x && ponto.x < p.x + p.largura && ponto.y >= p.y && ponto.y < p.y + p.altura
}

/** O mínimo de uma ficha para a regra: o centro e o piso. */
export interface FichaNoChao {
  id: string
  x: number
  y: number
  piso?: number
}

/** As fichas que vão junto: o centro em cima da plataforma, no piso em que ela está. */
export function quemVaiJunto(p: Plataforma, fichas: readonly FichaNoChao[]): string[] {
  return fichas.filter((f) => pisoDe(f) === p.atual && pontoNaPlataforma(p, f)).map((f) => f.id)
}

/** A parada seguinte no sentido (a de cima ou a de baixo do piso em que ela está); nenhuma: `null`. */
export function paradaNoSentido(p: Pick<Plataforma, 'paradas' | 'atual'>, sentido: SentidoDaPlataforma): number | null {
  const ordem = [...p.paradas].sort((a, b) => a - b)
  const achada = sentido === 'sobe' ? ordem.find((piso) => piso > p.atual) : [...ordem].reverse().find((piso) => piso < p.atual)
  return achada ?? null
}

/** A viagem ainda anda no instante `agora` (ms, relógio do mestre)? */
export function emViagem(p: Pick<Plataforma, 'viagem'>, agora: number): boolean {
  return p.viagem !== undefined && agora < p.viagem.inicio + p.viagem.ms
}

/** O quanto a viagem andou (0 a 1). */
export function progressoDaViagem(inicio: number, ms: number, agora: number): number {
  if (ms <= 0) return 1
  return Math.min(1, Math.max(0, (agora - inicio) / ms))
}

export interface PlanoDaViagem {
  para: number
  /** As fichas que trocam de piso com ela (ficam na mesma casa). */
  vaoJunto: string[]
  viagem: ViagemDaPlataforma
}

/**
 * A viagem direta até o piso `para`: quem vai junto e o relógio. Cada parada do caminho soma o tempo dela, até o teto. Piso fora das
 * paradas, o piso em que ela já está, ou uma viagem ainda andando: `null`.
 */
export function planejarIda(p: Plataforma, para: number, fichas: readonly FichaNoChao[], agora: number): PlanoDaViagem | null {
  if (emViagem(p, agora) || para === p.atual || !p.paradas.includes(para)) return null
  const [embaixo, emCima] = [Math.min(p.atual, para), Math.max(p.atual, para)]
  const trechos = p.paradas.filter((piso) => piso > embaixo && piso <= emCima).length
  const segundos = Math.min(SEGUNDOS_DA_PLATAFORMA.max, segundosDaPlataforma(p.segundos) * trechos)
  return { para, vaoJunto: quemVaiJunto(p, fichas), viagem: { de: p.atual, inicio: agora, ms: segundos * 1000 } }
}

/**
 * A viagem que o "Subir" ou o "Descer" começa: a parada seguinte, quem vai junto e o relógio. Sem parada no
 * sentido, ou com uma viagem ainda andando: `null` (o botão fica apagado).
 */
export function planejarViagem(p: Plataforma, sentido: SentidoDaPlataforma, fichas: readonly FichaNoChao[], agora: number): PlanoDaViagem | null {
  const para = paradaNoSentido(p, sentido)
  return para === null ? null : planejarIda(p, para, fichas, agora)
}

/**
 * As fichas que a viagem em curso leva do piso `piso`: já trocaram de piso (estão no de chegada, com o centro em cima
 * da plataforma), mas quem olha o piso de partida as vê ir embora junto com ela até a viagem acabar (o mestre; a
 * jogadora não recebe ficha de outro piso). Sem viagem saindo daqui: lista vazia.
 */
export function quemSaiDoPiso<T extends FichaNoChao>(plataformas: readonly Plataforma[] | undefined, fichas: readonly T[], piso: number, agora: number): T[] {
  const saindo = (plataformas ?? []).filter((p) => p.viagem !== undefined && p.viagem.de === piso && p.atual !== piso && emViagem(p, agora))
  if (saindo.length === 0) return []
  return fichas.filter((f) => saindo.some((p) => pisoDe(f) === p.atual && pontoNaPlataforma(p, f)))
}

/**
 * A plataforma cujo VÃO barra o trecho de `de` a `ate` no piso `piso`, ou `null`. O vão é a área dela num piso das
 * paradas em que ela não está: ali o chão é um poço. Quem já está no vão pode sair dele; a plataforma `secret` não
 * barra (a recusa contaria que ela existe).
 */
export function vaoQueBarra(plataformas: readonly Plataforma[] | undefined, piso: number, de: RegionPoint, ate: RegionPoint, grid: number): Plataforma | null {
  return primeiraNoTrecho(plataformas, (p) => p.secret !== true && p.atual !== piso && p.paradas.includes(piso), de, ate, grid)
}

/** O mesmo na tela da jogadora: o poço que ela recebeu (`plataformasVistas`, só do piso dela) e que barra o trecho. */
export function vaoVistoQueBarra(vistas: readonly PlataformaVista[] | undefined, de: RegionPoint, ate: RegionPoint, grid: number): PlataformaVista | null {
  return primeiraNoTrecho(vistas, (p) => p.estado === 'vao', de, ate, grid)
}

/** A primeira das que `barram` cuja área o trecho alcança; aquela em que ele começa não conta. */
function primeiraNoTrecho<P extends Pick<Plataforma, 'x' | 'y' | 'largura' | 'altura'>>(lista: readonly P[] | undefined, barra: (p: P) => boolean, de: RegionPoint, ate: RegionPoint, grid: number): P | null {
  if (lista === undefined || lista.length === 0) return null
  const comprimento = Math.hypot(ate.x - de.x, ate.y - de.y)
  const passos = Math.max(1, Math.ceil(comprimento / (Math.max(1, grid) * PASSO_DA_PROVA)))
  for (const p of lista) {
    if (!barra(p) || pontoNaPlataforma(p, de)) continue
    for (let i = 1; i <= passos; i += 1) {
      const t = i / passos
      if (pontoNaPlataforma(p, { x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t })) return p
    }
  }
  return null
}

/**
 * Como a plataforma se vê no piso `piso` (o do mestre em edição, ou o do grupo do jogador): ela mesma, o vão dela
 * ou nada (piso fora das paradas). A viagem vai só enquanto anda e só nos dois pisos dela: chegando no de chegada,
 * saindo no de partida. Sem as paradas, sem o piso em que ela está e sem o id do mestre (`id` é de quem chama).
 */
export function vistaNoPiso(p: Plataforma, piso: number, agora: number, id: string): PlataformaVista | null {
  const aqui = p.atual === piso
  if (!aqui && !p.paradas.includes(piso)) return null
  const vista: PlataformaVista = { id, x: p.x, y: p.y, largura: p.largura, altura: p.altura, aparencia: p.aparencia, estado: aqui ? 'aqui' : 'vao' }
  if (aqui && paradaNoSentido(p, 'sobe') !== null) vista.sobe = true
  if (aqui && paradaNoSentido(p, 'desce') !== null) vista.desce = true
  const v = p.viagem
  if (v !== undefined && emViagem(p, agora) && (aqui || v.de === piso)) {
    vista.viagem = { fase: aqui ? 'chega' : 'sai', sentido: p.atual > v.de ? 'sobe' : 'desce', inicio: v.inicio, ms: v.ms }
  }
  return vista
}
