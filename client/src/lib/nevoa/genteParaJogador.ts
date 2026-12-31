/**
 * GENTE DE FUNDO PARA A JOGADORA (R0.2a de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): os figurantes da
 * cena dela, como ela os recebe. O figurante anda só no mestre (`stores/vidaStore.ts`); aqui sai a lista
 * compacta, já recortada pela vista dela, com um número sorteado no lugar do id verdadeiro.
 *
 * Nunca sai: o figurante em sala secreta fechada para ela, em zona oculta ativa (fora o que o pincel de
 * revelar mostra), embaixo de teto fechado, fora da visão dela agora, numa sala que a camada esconde dos
 * jogadores ou em outro piso (o da rua pintada também); o de outra cena nem chega aqui (quem chama passa só a gente da cena dela).
 * Nem o id verdadeiro, nem quantos figurantes a cena tem: a lista é a inteira já filtrada, em ordem de
 * número (que é sorteado), e a ordem do mestre não conta nada.
 *
 * Puro: o número de cada figurante à vista entra e sai (`NumerosDaGente`), e quem guarda é a sessão.
 */
import { debaixoDaPonte } from '../../regras/relevo/genteNaPonte'
import { debaixoDaPlaca } from '../vida/gente/debaixoDaPlaca'
import type { MapData, RegionPoint } from '../../types/map'
import type { AreaDeGente } from '../../types/mapa/vida'
import { pisoDe } from '../pisoDaEntidade'
import type { Figurante } from '../vida/tipos'
import { aparenciaNoFio, CARAS_DO_FIGURANTE, DESENHO_PADRAO, type DesenhoDaArea } from '../vida/gente/aparencia'
import { desenhoDasAreas, desenhoSemArea } from '../vida/gente/lugar'
import { contextoDeCamadas } from '../camadas/consulta'
import { cellKeyAt, unveiledCellsOf } from '../concealBrush'
import { dentroDoAnel } from '../faixasDoPoligono'
import { comCamadaApagadaOcultaDoJogador, objetoEscondidoDosJogadores } from './escondidoDosJogadores'
import { idOpaco } from './idOpaco'
import { ponteQueConhece } from './relevoParaJogador'
import { activeConcealZones } from './salaSecreta'
import type { PlayerMapView } from './tiposDaVista'
import type { ZonasDaCampanha } from '../../regras/populacao/efetivo'

/** Um figurante no fio: `[número, x, y, ângulo, aparência]`, com x e y em `1/POSICAO_POR_CASA` de casa. */
export type FiguranteNoFio = [n: number, x: number, y: number, ang: number, aparencia: number]

/** A posição vai em 1/16 de casa (inteiro): quem desenha divide por isto e multiplica pela grade do mapa. */
export const POSICAO_POR_CASA = 16
/** O ângulo vai em passos de 1/64 de volta (0 a 63), 0 = olhando para +x. */
export const PASSOS_DO_ANGULO = 64
/** O número sorteado fica de 0 a 4095: curto no fio e folgado para o teto de 80 por cena. */
export const NUMEROS_DO_FIGURANTE = 4096
/**
 * Quantas caras o boneco tem (8 roupas e 5 peles). A cara sai do id verdadeiro por um sal do processo (`idOpaco`):
 * a mesma pessoa tem sempre a mesma cara, e a cara não diz o id. O lugar e o passo entram por cima dela (R1.3).
 */
export const APARENCIAS_DO_FIGURANTE = CARAS_DO_FIGURANTE
/** Quantos à vista cabem numa tela (o leitor da página recusa lista maior): na praça com a cidade inteira, os primeiros. */
export const GENTE_A_VISTA_MAX = 200
/** Quantos números mortos a sessão lembra por jogadora: o número novo nunca repete um deles. */
const APOSENTADOS_GUARDADOS = 256
/** Tentativas de sorteio antes de procurar a próxima vaga em ordem. */
const TENTATIVAS_DO_SORTEIO = 16

/** O que a sessão guarda por jogadora entre um recorte e o outro. */
export interface NumerosDaGente {
  /** Id verdadeiro do figurante à vista dela → o número que ela recebeu. */
  readonly porFigurante: ReadonlyMap<number, number>
  /** Os números que morreram há pouco (o mais novo no fim). */
  readonly aposentados: readonly number[]
}

export const SEM_NUMEROS: NumerosDaGente = { porFigurante: new Map(), aposentados: [] }

export interface EntradaDaGenteParaJogador {
  /** Os figurantes da cena DELA (os das outras cenas não entram). */
  gente: readonly Figurante[]
  /** O mapa do piso dela nesta cena: a grade, as salas e as zonas ocultas. */
  mapa: MapData
  /** O piso em que ela está: o morador de outro andar não aparece. Ausente = o térreo. */
  piso?: number
  /** O recorte dela agora: a visão, os tetos fechados, as salas secretas fechadas para ela e, em `map`, as pontes que ela conhece (ausente = nenhuma). */
  vista: Pick<PlayerMapView, 'vision' | 'roofs' | 'closedSecretRooms'> & Partial<Pick<PlayerMapView, 'map'>>
  /** A zona oculta que o mestre revelou só a ela ("Revelar para…") não esconde nada dela. */
  zonaReveladaAEla: (zoneId: string) => boolean
  numeros: NumerosDaGente
  /** De 0 (incluso) a 1 (excluso): `Math.random` no app, uma semente no teste. */
  sortear: () => number
  /** Cidade viva, B4: as zonas da campanha, só para a roupa da área com zona (`desenhoDasAreas`). Ausente = sem zona. */
  zonas?: ZonasDaCampanha
}

export interface GenteDaJogadora {
  /** A lista inteira à vista dela, em ordem de número. Vazia = ninguém à vista. */
  lista: FiguranteNoFio[]
  /**
   * Cidade viva, C4: os números (da `lista`) de quem está sentado, em ordem. Só sai de quem já passou pelo recorte: é
   * sempre parte da lista à vista. Nunca o assento, a reserva, o tempo sentado nem quem vai sentar.
   */
  sentados: number[]
  /** Os números (da `lista`) de quem dorme numa cama. Nunca a casa, a cama, o nome da loja nem o motivo de quem não chegou. */
  deitados: number[]
  numeros: NumerosDaGente
}

export function genteParaJogador(e: EntradaDaGenteParaJogador): GenteDaJogadora {
  const { mapa } = e
  const aVista = mapa.grid > 0 ? e.gente.filter(figuranteAVista(e)).slice(0, GENTE_A_VISTA_MAX) : []
  const porFigurante = new Map<number, number>()
  for (const f of aVista) {
    const antes = e.numeros.porFigurante.get(f.id)
    if (antes !== undefined) porFigurante.set(f.id, antes)
  }
  // Saiu da vista: o número morre, e nenhum número novo o repete por um bom tempo.
  const mortos = [...e.numeros.porFigurante].filter(([id]) => !porFigurante.has(id)).map(([, n]) => n)
  const aposentados = [...e.numeros.aposentados, ...mortos].slice(-APOSENTADOS_GUARDADOS)
  const ocupados = new Set([...porFigurante.values(), ...aposentados])
  // Só quem é novo à vista sorteia: o figurante escondido nunca gasta sorteio nem muda o número de quem ela vê.
  for (const f of aVista) {
    if (porFigurante.has(f.id)) continue
    const n = sortearNumero(ocupados, e.sortear)
    ocupados.add(n)
    porFigurante.set(f.id, n)
  }
  const desenhos = desenhoDasAreas(mapa, e.zonas)
  const lista = aVista.map((f): FiguranteNoFio => [porFigurante.get(f.id) ?? 0, noFio(f.x, mapa.grid), noFio(f.y, mapa.grid), anguloNoFio(f.ang), aparenciaDoFigurante(f.id, desenhos.get(f.area) ?? desenhoSemArea(mapa))])
  lista.sort((a, b) => a[0] - b[0])
  // Sentado de fato (o `sentado` de `lib/vida/gente/senta.ts`, sem puxar a regra do assento para o recorte).
  const sentados = aVista.filter((f) => f.sentadoEm?.fase === 'sentado').map((f) => porFigurante.get(f.id) ?? 0)
  sentados.sort((a, b) => a - b)
  const deitados = aVista.filter((f) => f.morador?.fase === 'dorme').map((f) => porFigurante.get(f.id) ?? 0)
  deitados.sort((a, b) => a - b)
  return { lista, sentados, deitados, numeros: { porFigurante, aposentados } }
}

/** O teste de "ela vê este figurante agora", com as contas do mapa feitas uma vez. */
function figuranteAVista(e: EntradaDaGenteParaJogador): (f: Figurante) => boolean {
  const { mapa, vista } = e
  const areas = new Map((mapa.gente ?? []).map((area) => [area.id, area]))
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(mapa))
  // A sala da área tem de estar no piso dela e numa camada que os jogadores veem.
  const salasVistas = new Set(mapa.regions.filter((r) => r.room !== undefined && camadas.jogadorVeItem('regiao', r)).map((r) => r.id))
  // O morador não tem área: anda de casa em casa e pela rua. Vale o piso dele, e a Sala que a camada esconde o esconde.
  const piso = e.piso ?? 0
  const salasEscondidas = mapa.regions.filter((r) => r.room !== undefined && !salasVistas.has(r.id) && r.points.length >= 3)
  const moradorNoLugar = (f: Figurante): boolean => f.morador !== undefined && f.morador.piso === piso && !salasEscondidas.some((r) => dentroDoAnel(f, r.points))
  const zonas = activeConcealZones(mapa)
    .filter((zona) => !e.zonaReveladaAEla(zona.id))
    .map((zona) => ({ points: zona.points, reveladas: unveiledCellsOf(zona) }))
  // A rua pintada não tem Sala nem camada: vale o piso dela, e o resto (visão, teto, sala secreta, zona oculta) é igual.
  const areaNoLugar = (area: AreaDeGente | undefined): boolean => area !== undefined && (area.mancha === undefined ? salasVistas.has(area.sala) : pisoDe(area.mancha) === piso)
  // Debaixo do piso da ponte ninguém é visto de cima; quem atravessa por ela aparece. Só a ponte que ela conhece tapa: gente sumindo num chão
  // vazio contaria que ali há uma.
  const embaixo = debaixoDaPonte(mapa, piso, (grade) => {
    const conhece = ponteQueConhece(grade, vista.map ?? {})
    return (ponte, x, y) => conhece(ponte, x, y) !== undefined
  })
  // O portal que ela não vê não esconde ninguém: o buraco no meio da gente contaria que ele está ali.
  const naPlaca = debaixoDaPlaca(mapa, piso, (portal) => portal.hidden !== true && portal.secret !== true && !objetoEscondidoDosJogadores(mapa)(portal))
  return (f) => {
    if (embaixo?.(f) === true || naPlaca?.(f) === true) return false
    if (f.morador !== undefined ? !moradorNoLugar(f) : !areaNoLugar(areas.get(f.area))) return false
    const p: RegionPoint = { x: f.x, y: f.y }
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
    if (!vista.vision.some((anel) => anel.length >= 3 && dentroDoAnel(p, anel))) return false
    if (vista.roofs.some((teto) => dentroDoAnel(p, teto))) return false
    if (vista.closedSecretRooms.some((s) => dentroDoAnel(p, s.points))) return false
    return !zonas.some((zona) => dentroDoAnel(p, zona.points) && !zona.reveladas.has(cellKeyAt(p)))
  }
}

/** Um número livre: sorteado, e se o sorteio insistir em cair em ocupado, a próxima vaga a partir dele. */
function sortearNumero(ocupados: ReadonlySet<number>, sortear: () => number): number {
  let n = 0
  for (let i = 0; i < TENTATIVAS_DO_SORTEIO; i += 1) {
    n = Math.floor(sortear() * NUMEROS_DO_FIGURANTE) % NUMEROS_DO_FIGURANTE
    if (n >= 0 && !ocupados.has(n)) return n
  }
  for (let passo = 1; passo < NUMEROS_DO_FIGURANTE; passo += 1) {
    const vaga = (Math.max(n, 0) + passo) % NUMEROS_DO_FIGURANTE
    if (!ocupados.has(vaga)) return vaga
  }
  return Math.max(n, 0)
}

function noFio(px: number, grid: number): number {
  return Math.round((px * POSICAO_POR_CASA) / grid)
}

function anguloNoFio(ang: number): number {
  const passos = Math.round((ang / (Math.PI * 2)) * PASSOS_DO_ANGULO) % PASSOS_DO_ANGULO
  return Number.isFinite(passos) ? (passos + PASSOS_DO_ANGULO) % PASSOS_DO_ANGULO : 0
}

/**
 * A aparência no fio (`lib/vida/gente/aparencia.ts`): a cara sai do id verdadeiro com o sal do processo (estável para a
 * mesma pessoa, sem volta ao id), e o lugar da roupa e o balanço saem da área dela (`desenhoDasAreas`). Sem a área,
 * a cara na roupa da cidade, a do protótipo. O mestre (`pixi/canvas/desenho/genteNoMapa.ts`) usa a mesma conta.
 */
export function aparenciaDoFigurante(id: number, desenho: DesenhoDaArea = DESENHO_PADRAO): number {
  return aparenciaNoFio(parseInt(idOpaco(`figurante|${id}`).slice(0, 8), 16) % APARENCIAS_DO_FIGURANTE, desenho)
}
