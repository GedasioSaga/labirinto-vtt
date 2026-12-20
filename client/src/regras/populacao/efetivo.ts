/**
 * O QUE VALE AGORA NUMA ÁREA DE GENTE (Cidade viva, parte 2, B4; plano
 * `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`, decisões 2, 3 e 10; o `efetivo` do protótipo
 * aprovado, `docs/design/imersao/populacao/cidade.js`).
 *
 * As camadas, na ordem em que se aplicam (a de baixo é a base; cada uma de cima troca o que ela dá):
 * 1. a ÁREA (`AreaDeGente`): sem zona, tudo é dela (a quantidade, o liga, o que fazem, a % por hora, o senta, o susto, o
 *    balanço e a roupa), com os padrões de `gente/area.ts`;
 * 2. a ZONA (`AreaDeGente.zona`, o id de uma `Zona` de `Adventure.populacao`): troca o que fazem, a % por hora, o lugar
 *    da roupa (pelo uso) e dá o padrão (a paleta da roupa, `aparencia.ts`). Desde a parte 6, fatia b, a zona que tem a
 *    lotação, o liga, o senta, o susto ou o balanço troca também esses; a que não tem deixa os da área (a zona de antes
 *    abre igual). A sala só aponta: nada da zona é copiado;
 * 3. o ESTABELECIMENTO (V5, ainda não existe): o horário dele trocará a % por hora e os móveis lidos, o que fazem.
 *    O ponto de encaixe é `comEstabelecimento`, hoje a identidade;
 * 4. os EVENTOS da cidade (B8, ainda não existem): calculados na hora de ler, nunca gravados; desligar devolve tudo.
 *    O ponto de encaixe é `comEventos`, hoje a identidade.
 *
 * Cada valor diz de onde veio (`porque`), para a tela dizer "vem da zona Porto" ou "só esta área". Área sem zona (ou
 * com o id de uma zona que não existe mais) fica exatamente como hoje: os mesmos padrões de `gente/area.ts`.
 *
 * Pura: entra a área e as zonas da campanha, sai a resposta. Quem chama: `lib/vida/gente/area.ts` e `gente/lugar.ts`
 * (o passo, o desenho e o recorte da jogadora) e o cartão da gente (`components/gente/ZonaDaArea.tsx`).
 */

import type { PadraoDaZona } from '../../types/mapa/epoca'
import {
  FAZER_DA_GENTE_PADRAO,
  type FazerDaGente,
  GENTE_NA_HORA_PADRAO,
  type GenteNaHora,
  SENTA_DA_GENTE_PADRAO,
  type SentaDaGente,
  SUSTO_DA_GENTE_PADRAO,
  type SustoDaGente,
} from '../../types/mapa/genteDeFundo'
import { AREA_DE_GENTE_LIGADA_PADRAO, type AreaDeGente, BALANCO_PADRAO, type BalancoDaGente, type LugarDaGente } from '../../types/mapa/vida'
import type { Cidade, PopulacaoDaCampanha, Zona } from '../../types/populacao'
import { valoresDaZona } from './zonas'

/** De onde veio um valor. A V5 soma `estabelecimento` e a B8 soma `evento`. */
export type FonteDoEfetivo = 'area' | 'zona'

/** Uma zona achada na campanha, com o nome da cidade dela (para a tela). */
export interface ZonaDaCampanha {
  readonly zona: Zona
  readonly cidadeId: string
  readonly cidadeNome: string
}

/** As zonas da campanha por id (o id da zona é único na campanha: o censo depende dele). */
export type ZonasDaCampanha = ReadonlyMap<string, ZonaDaCampanha>

export const SEM_ZONAS: ZonasDaCampanha = new Map()

/** Os valores que o efetivo dá, cada um com o seu porquê. */
export type CampoDoEfetivo = 'quantidade' | 'ligada' | 'fazer' | 'porHora' | 'senta' | 'susto' | 'balanco' | 'lugar' | 'padrao'

export interface EfetivoDaArea {
  /** Quantos figurantes a área quer: a lotação da zona (parte 6, fatia b) ou a quantidade da área. */
  readonly quantidade: number
  /** Se a gente anda: o liga da zona (fatia b) ou o da área (ausente = ligada). */
  readonly ligada: boolean
  readonly fazer: FazerDaGente
  readonly porHora: Readonly<GenteNaHora>
  /** O Senta, o susto e o balanço: os da zona (fatia b) ou os da área, com os padrões de `gente/area.ts`. */
  readonly senta: Readonly<SentaDaGente>
  readonly susto: Readonly<SustoDaGente>
  readonly balanco: Readonly<BalancoDaGente>
  /** O lugar da roupa que a zona dá; `undefined` = o da área (a escolha do mestre, os objetos, o nome da sala). */
  readonly lugar: LugarDaGente | undefined
  /** O padrão da zona (a paleta da roupa); `undefined` = sem zona, a roupa de hoje. */
  readonly padrao: PadraoDaZona | undefined
  /** A zona que vale; `null` = "Só esta área". */
  readonly zona: ZonaDaCampanha | null
  readonly porque: Readonly<Record<CampoDoEfetivo, FonteDoEfetivo>>
}

const SO_DA_AREA: EfetivoDaArea['porque'] = { quantidade: 'area', ligada: 'area', fazer: 'area', porHora: 'area', senta: 'area', susto: 'area', balanco: 'area', lugar: 'area', padrao: 'area' }

/** O campo opcional da zona: presente = vem da zona; ausente = fica o da área. */
const fonte = (valorDaZona: unknown): FonteDoEfetivo => (valorDaZona === undefined ? 'area' : 'zona')

const guardadas = new WeakMap<PopulacaoDaCampanha, ZonasDaCampanha>()

/** As zonas de todas as cidades da campanha, por id; a primeira ganha se um id se repetir. Guardado por população. */
export function zonasDaCampanha(populacao: PopulacaoDaCampanha | undefined): ZonasDaCampanha {
  if (populacao === undefined) return SEM_ZONAS
  const antes = guardadas.get(populacao)
  if (antes !== undefined) return antes
  const zonas = new Map<string, ZonaDaCampanha>()
  for (const cidade of populacao.cidades) {
    for (const zona of cidade.zonas) if (!zonas.has(zona.id)) zonas.set(zona.id, { zona, cidadeId: cidade.id, cidadeNome: cidade.nome })
  }
  guardadas.set(populacao, zonas)
  return zonas
}

/** A zona que vale para a área; `null` = sem zona, ou a zona apontada não existe mais. */
export function zonaDaArea(area: Pick<AreaDeGente, 'zona'>, zonas: ZonasDaCampanha): ZonaDaCampanha | null {
  return area.zona === undefined ? null : (zonas.get(area.zona) ?? null)
}

/** A camada 1: só a área, com os padrões de hoje (os mesmos de `lib/vida/gente/area.ts`). */
function daArea(area: AreaDeGente): EfetivoDaArea {
  return {
    quantidade: area.quantidade,
    ligada: area.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO,
    fazer: area.fazer ?? FAZER_DA_GENTE_PADRAO,
    porHora: area.porHora ?? GENTE_NA_HORA_PADRAO,
    senta: area.senta ?? SENTA_DA_GENTE_PADRAO,
    susto: area.susto ?? SUSTO_DA_GENTE_PADRAO,
    balanco: area.balanco ?? BALANCO_PADRAO,
    lugar: undefined,
    padrao: undefined,
    zona: null,
    porque: SO_DA_AREA,
  }
}

/**
 * A camada 2: a zona troca o que fazem, a % por hora, o lugar da roupa e dá o padrão. A gente da zona (parte 6, fatia
 * b: lotação, liga, senta, susto, balanço) troca o da área só quando a zona tem o campo; sem ele, fica o da área.
 */
function comZona(base: EfetivoDaArea, achada: ZonaDaCampanha | null): EfetivoDaArea {
  if (achada === null) return base
  const v = valoresDaZona(achada.zona)
  return {
    quantidade: v.lotacao ?? base.quantidade,
    ligada: v.ligada ?? base.ligada,
    fazer: v.fazer,
    porHora: v.porHora,
    senta: v.senta ?? base.senta,
    susto: v.susto ?? base.susto,
    balanco: v.balanco ?? base.balanco,
    lugar: v.lugar,
    padrao: achada.zona.padrao,
    zona: achada,
    porque: { quantidade: fonte(v.lotacao), ligada: fonte(v.ligada), fazer: 'zona', porHora: 'zona', senta: fonte(v.senta), susto: fonte(v.susto), balanco: fonte(v.balanco), lugar: 'zona', padrao: 'zona' },
  }
}

/** A camada 3 (V5): o estabelecimento da sala. Ponto de encaixe; hoje não muda nada. */
function comEstabelecimento(base: EfetivoDaArea): EfetivoDaArea {
  return base
}

/** A camada 4 (B8): os eventos ligados da cidade, calculados na hora. Ponto de encaixe; hoje não muda nada. */
function comEventos(base: EfetivoDaArea, _cidade?: Pick<Cidade, 'eventos'>): EfetivoDaArea {
  return base
}

/** O que vale agora numa área: a área, depois a zona, depois o estabelecimento, depois os eventos. */
export function efetivoDaArea(area: AreaDeGente, zonas: ZonasDaCampanha = SEM_ZONAS): EfetivoDaArea {
  return comEventos(comEstabelecimento(comZona(daArea(area), zonaDaArea(area, zonas))))
}

/** Quantas áreas de um mapa apontam para a zona (o "muda N áreas" do cartão). */
export function areasNaZona(gente: readonly Pick<AreaDeGente, 'zona'>[] | undefined, zonaId: string): number {
  let n = 0
  for (const area of gente ?? []) if (area.zona === zonaId) n += 1
  return n
}
