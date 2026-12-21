import type { TipoMobilia } from '../../types/map'
import { tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import type { PecaPosta } from './colocacao'
import { conferirNoMundo } from './naFace'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { QuantidadeDoInterior } from './arranjo'
import { aoLongoNorteSul, type Ret } from './baseDaSala'
import { type GradeDaSala, type Lado, LADOS } from './gradeDaSala'
import type { ArrumacaoDoBanheiro } from './modelos'
import { type Banheiro, COLA, colarAoLado, distanciaEntreRets, encostar, type Posta } from './pecasDoBanheiro'

/*
 * OS OBJETOS DE IMAGEM DO BANHEIRO (3ª volta, 20/12/2026; as regras L-1 a L-17, com os números, em
 * `docs/design/referencias-casas/banheiro.md`, "Lote 1 e 2: onde cada objeto vai"). Tudo desliga junto pela opção
 * `OpcoesDoBanheiro.objetosDeImagem` (ausente = ligado; `false` = o banheiro de antes, igual byte a byte: nada daqui
 * gasta a sorte com ela desligada). A época é a do catálogo: o `moderno` só na D e no coletivo moderno.
 *   L-1, L-2: a pia de coluna (D pobre e média) e a de 2 cubas (D rica) no lugar do gabinete (`tiposComImagem`);
 *   L-3: a banheira de pés no lugar da moderna (D média e rica);
 *   L-4: o aquecedor colado na cabeceira dela, logo depois do foco, e a toalha a 1 casa dele (`aquecedorNaCabeceira`,
 *     `longeDoAquecedor`);
 *   L-5: a caixa-sanitária (aberta na A pobre, fechada na A média e na C) no lugar da privada;
 *   L-6, L-7: a bacia de zinco (A) e a de louça (C) coladas no lavatório ou no banho (`extrasComImagem`);
 *   L-8: a tina com dossel, o banho da C de 12 casas ou mais;
 *   L-9, L-10: a latrina de banco (coletivo medieval) e as baias emendadas (coletivo moderno) no lugar da fila de vasos
 *     (`porBaia`, `filaDeBaias`);
 *   L-11: o mictório numa parede só dele, antes da fila das pias, que fica longe dele (`porMictorio`, `longeDoMictorio`);
 * Quando a imagem não fecha a régua nem põe o banho, `arrumacaoBanheiro.ts` refaz o banheiro como antes dela (`deAntes`).
 *   L-12: os bancos de sauna no lugar do banco corrido do coletivo medieval, o 2º lance emendado;
 *   L-13: a mesa de banho do bebê perto da pia (D média e rica, na chance).
 * Fora (L-14 a L-17): a banheira embutida, os 2 espelhos, a latrina de castelo e o fogão de sauna.
 */

/** Uma peça de completar do banheiro: o tipo e como ela entra. */
export interface ExtraDoBanheiro {
  readonly tipo: TipoMobilia
  /** Colada no vaso, na pia ou no banho (a ponta da mesma parede); `piaOuBanho`: na pia, senão no banho. */
  readonly colada?: 'vaso' | 'pia' | 'banho' | 'piaOuBanho'
  /** Junto (a até `ate`) do banho, do banho ou da pia, ou só da pia. */
  readonly junto?: 'banho' | 'banhoOuPia' | 'pia'
  readonly ate?: number
  readonly canto?: boolean
  readonly frente: number
  readonly repete?: boolean
  /** Só a partir desta riqueza. */
  readonly rico?: boolean
  /** Só sem a tina (o balde da tina fica nela, B-11). */
  readonly semBanho?: boolean
  /** Depois dela, este tipo emendado (0,03) na mesma parede, se cabe (o 2º lance do banco de sauna, L-12). */
  readonly emenda?: TipoMobilia
}

/** O que a arrumação precisa saber para trocar os tipos. */
export interface QualBanheiro {
  readonly arrumacao: ArrumacaoDoBanheiro
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly casas: number
}

/** Os tipos do foco na ordem de tentativa: o vaso, a pia e o banho (o de antes no fim, quando o de imagem não cabe). */
export interface TiposDoFoco {
  readonly vasos: readonly TipoMobilia[]
  readonly pias: readonly TipoMobilia[]
  readonly banhos: readonly TipoMobilia[]
}

/** L-8: a tina com dossel só a partir deste banheiro (PALPITE: 2 x 1,5 com a frente livre toma a metade do 3x3). */
const CASAS_DO_DOSSEL = 12
export const TINA_COM_DOSSEL: TipoMobilia = 'tinaComDossel'
export const BAIA: TipoMobilia = 'baiaDePrivada'
export const LATRINA_DE_BANCO: TipoMobilia = 'latrinaDeBanco'
const BANHEIRA_DE_PES: TipoMobilia = 'banheiraDePes'

/**
 * L-1 a L-3, L-5, L-8 a L-10: os tipos do foco com a imagem. `antes` são os de hoje (um vaso, uma pia, os banhos na
 * ordem); cada troca põe o de imagem na frente, e o de antes fica atrás, para quando ele não cabe.
 */
export function tiposComImagem(q: QualBanheiro, antes: { readonly vaso: TipoMobilia; readonly pia: TipoMobilia; readonly banhos: readonly TipoMobilia[] }): TiposDoFoco {
  const de = { vasos: [antes.vaso], pias: [antes.pia], banhos: antes.banhos }
  if (q.arrumacao === 'tinaELatrina') return { ...de, vasos: [q.padrao === 'pobre' ? 'caixaSanitariaAberta' : 'caixaSanitaria', antes.vaso] }
  if (q.arrumacao === 'quartoDeBanho') return { ...de, vasos: ['caixaSanitaria', antes.vaso], banhos: q.casas >= CASAS_DO_DOSSEL ? [TINA_COM_DOSSEL, ...antes.banhos] : antes.banhos }
  if (q.arrumacao === 'coletivo') return { ...de, vasos: [q.epoca === 'medieval' ? LATRINA_DE_BANCO : BAIA, antes.vaso] }
  if (q.padrao === 'pobre') return { ...de, pias: ['piaDeColuna', antes.pia] }
  return { vasos: [antes.vaso], pias: [q.padrao === 'rico' ? 'piaDupla' : 'piaDeColuna', antes.pia], banhos: [BANHEIRA_DE_PES, ...antes.banhos] }
}

/** L-10, L-11: a frente livre da baia e do mictório (B-10: 1 casa). */
const FRENTE_DA_BAIA = 1.02

/** L-10: a 1ª baia, de costas numa parede (a nota escolhe: no coletivo, a mais comprida), com 1 casa livre na frente. */
export function porBaia(k: Banheiro, peca: string, nota: (lado: Lado, ao: number) => number): Posta | null {
  return encostar(k, peca, BAIA, { frente: FRENTE_DA_BAIA, firme: true, nota })
}


/** L-10: as baias seguintes, cada uma emendada (0,03) na anterior e na mesma parede; sem lugar, a fila para. */
export function filaDeBaias(k: Banheiro, peca: string, primeira: Posta, quantas: number, cabe: () => boolean): void {
  let ultima = primeira
  for (let i = 1; i < quantas && cabe(); i += 1) {
    const ref = ultima
    const proxima = colarAoLado(k, peca, BAIA, ref, COLA, FRENTE_DA_BAIA, (lado) => lado === ref.lado)
    if (proxima === null) return
    ultima = proxima
  }
}

const MICTORIO: TipoMobilia = 'mictorioDeCalha'
/** L-11: o mictório a isto ou mais (beira a beira) de toda pia; a folga sobre a 1 casa da regra cobre o puxão até a face. */
const LONGE_DA_PIA = 1.05
/** L-11: o que toma a parede (o mictório fica numa parede sem nenhum deles). */
const FIXOS_DO_COLETIVO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([BAIA, LATRINA_DE_BANCO, 'vasoSanitarioModerno', 'privada', 'gabineteDeBanheiro', 'lavatorioComJarro'])
const PIAS_DO_COLETIVO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['gabineteDeBanheiro', 'lavatorioComJarro'])

/** As pegadas das peças postas destes tipos. */
function pegadasDe(k: Banheiro, tipos: ReadonlySet<TipoMobilia>): Ret[] {
  return k.s.e.colocadas.flatMap((c) => {
    const r = tipos.has(c.tipo) ? k.pegadas.get(c) : undefined
    return r === undefined ? [] : [r]
  })
}

/** L-11: o mictório de costas numa parede sem vaso, baia nem pia, a 1 casa ou mais das pias, com 1 casa livre na frente. */
export function porMictorio(k: Banheiro, peca: string): Posta | null {
  const tomadas = new Set(k.s.e.colocadas.flatMap((c) => (FIXOS_DO_COLETIVO.has(c.tipo) && c.costas !== undefined ? [c.costas] : [])))
  const lados = LADOS.filter((l) => !tomadas.has(l))
  if (lados.length === 0) return null
  return encostar(k, peca, MICTORIO, { frente: FRENTE_DA_BAIA, lados, longe: { de: pegadasDe(k, PIAS_DO_COLETIVO), ate: LONGE_DA_PIA } })
}

/** L-11: a pia da fila, posta depois do mictório, fica a `LONGE_DA_PIA` dele; sem ele, nada. */
export function longeDoMictorio(mictorio: Posta | null): { readonly longe?: { readonly de: readonly Ret[]; readonly ate: number } } {
  return mictorio === null ? {} : { longe: { de: [mictorio.ret], ate: LONGE_DA_PIA } }
}

const AQUECEDOR: TipoMobilia = 'aquecedorDeBanho'
/** L-4: quantos aquecedores pela quantidade (ausente = a Média). */
const AQUECEDOR_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
/** L-4: a beira a até isto da cabeceira e a isto ou mais de toda toalha (B-12: 0,3 e 1; a folga cobre o puxão até a face). */
const CABECEIRA_DO_AQUECEDOR = 0.25
const LONGE_DA_TOALHA = 1.05
const TOALHAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['toalheiro', 'prateleiraDeToalhas'])
/**
 * L-4: a cabeceira (a ponta oeste do desenho, a dos registros) ao longo da parede `lado`, no quadro local: com o norte do
 * desenho na parede, o oeste dele cai no `ao` menor nas paredes norte e leste, e no maior nas paredes sul e oeste.
 */
const LADO_DA_CABECEIRA: Readonly<Record<Lado, number>> = { norte: -1, leste: -1, sul: 1, oeste: 1 }

/**
 * L-4: o aquecedor colado (0,03) na banheira de pés, com a beira junto da cabeceira (na mesma parede, se a cabeceira
 * está livre; na parede do lado, se ela está no canto) e longe de toda toalha. Logo depois do foco; conta na régua, até o
 * teto (`cabe`).
 */
export function aquecedorNaCabeceira(k: Banheiro, peca: string, banho: Posta | null, quantidade: QuantidadeDoInterior | undefined, cabe: () => boolean): Posta | null {
  if (banho === null || banho.col.tipo !== BANHEIRA_DE_PES || AQUECEDOR_DA_QUANTIDADE[quantidade ?? 'media'] === 0 || !cabe()) return null
  const ponta = banho.ao + (LADO_DA_CABECEIRA[banho.lado] * banho.comprido) / 2
  const r = banho.ret
  const cabeceira: Ret = aoLongoNorteSul(banho.lado) ? { x1: ponta, x2: ponta, y1: r.y1, y2: r.y2 } : { x1: r.x1, x2: r.x2, y1: ponta, y2: ponta }
  const toalhas = pegadasDe(k, TOALHAS)
  return colarAoLado(k, peca, AQUECEDOR, banho, COLA, 0, (_lado, _ao, corpo) => distanciaEntreRets(corpo, cabeceira) <= CABECEIRA_DO_AQUECEDOR && toalhas.every((t) => distanciaEntreRets(corpo, t) >= LONGE_DA_TOALHA))
}

/** L-4: a toalha posta depois do aquecedor fica a `LONGE_DA_TOALHA` dele (o `longe` do `encostar`); sem ele, nada. */
export function longeDoAquecedor(tipo: TipoMobilia, aquecedor: Posta | null): { readonly longe?: { readonly de: readonly Ret[]; readonly ate: number } } {
  return aquecedor !== null && TOALHAS.has(tipo) ? { longe: { de: [aquecedor.ret], ate: LONGE_DA_TOALHA } } : {}
}

/** L-13: a chance da mesa de banho do bebê (a do berço do quarto e da cadeira de bebê da cozinha, PALPITE). */
const CHANCE_DA_MESA_DO_BEBE = 0.35
/** L-13: a mesa a até isto da pia (1 casa; a folga cobre o puxão até a face). */
const BEBE_DA_PIA = 0.95
const FRENTE_SOLTA = 0.5

/** A sorte do lote, tirada uma vez por banheiro e só com a imagem ligada: a mesa do bebê e qual lance de sauna tem a bétula. */
export interface SorteDoLote {
  readonly comBebe: boolean
  readonly betulaPrimeiro: boolean
}

/** L-12, L-13: a sorte do lote, só onde ela conta (a D média e rica fora da Pouca; o coletivo medieval). */
export function sorteDoLote(q: QualBanheiro, quantidade: QuantidadeDoInterior | undefined, sorte: () => number): SorteDoLote {
  const comBebe = q.arrumacao === 'moderno' && q.padrao !== 'pobre' && quantidade !== 'pouca' && sorte() < CHANCE_DA_MESA_DO_BEBE
  const betulaPrimeiro = q.arrumacao === 'coletivo' && q.epoca === 'medieval' && sorte() < CHANCE_DA_BETULA_PRIMEIRO
  return { comBebe, betulaPrimeiro }
}

/** L-12: a chance do 1º lance ser o da bétula (o estúdio pede 1 por fila, sem dizer qual). */
const CHANCE_DA_BETULA_PRIMEIRO = 0.5

/** Põe `nova` logo depois da primeira peça do tipo `depois` (sem ela, no fim). */
function depoisDe(extras: readonly ExtraDoBanheiro[], depois: TipoMobilia, nova: ExtraDoBanheiro): ExtraDoBanheiro[] {
  const i = extras.findIndex((e) => e.tipo === depois)
  return i < 0 ? [...extras, nova] : [...extras.slice(0, i + 1), nova, ...extras.slice(i + 1)]
}

/**
 * L-6, L-7, L-12, L-13: a lista de completar com a imagem. A A ganha a bacia de zinco logo depois do balde da tina; a C,
 * a de louça logo depois do toalheiro; o coletivo medieval troca o banco corrido pelo lance de sauna (o 2º emendado), à
 * frente da lista; a D média e rica, na chance, a mesa do bebê logo depois do papel.
 */
export function extrasComImagem(q: QualBanheiro, extras: readonly ExtraDoBanheiro[], s: SorteDoLote): readonly ExtraDoBanheiro[] {
  if (q.arrumacao === 'tinaELatrina') return depoisDe(extras, 'balde', { tipo: 'baciaDePesDeZinco', colada: 'piaOuBanho', frente: 0 })
  if (q.arrumacao === 'quartoDeBanho') return depoisDe(extras, 'toalheiro', { tipo: 'baciaDePes', colada: 'piaOuBanho', frente: 0 })
  if (q.arrumacao === 'coletivo' && q.epoca === 'medieval') {
    const [um, dois]: readonly [TipoMobilia, TipoMobilia] = s.betulaPrimeiro ? ['bancoDeSaunaComBetula', 'bancoDeSauna'] : ['bancoDeSauna', 'bancoDeSaunaComBetula']
    // O banco de sauna (1 casa de fundo, o dobro do corrido) vai primeiro: no lugar do corrido, depois do braseiro, não
    // achava a frente livre em nenhum dos 117 coletivos medievais.
    return [{ tipo: um, frente: FRENTE_SOLTA, emenda: dois }, ...extras.filter((e) => e.tipo !== 'bancoCorrido')]
  }
  // A mesa do bebê logo depois do papel (antes da lixeira, que toma o lado da pia): depois do armário, 16 de 1.520.
  if (q.arrumacao === 'moderno' && s.comBebe) return depoisDe(extras, 'portaPapel', { tipo: 'mesaDeBanhoDoBebe', junto: 'pia', ate: BEBE_DA_PIA, frente: FRENTE_SOLTA })
  return extras
}

/** L-12: o lance emendado (0,03) no anterior, na mesma parede, com a frente do anterior. */
export function emendar(k: Banheiro, peca: string, tipo: TipoMobilia, ref: Posta, frente: number): Posta | null {
  return colarAoLado(k, peca, tipo, ref, COLA, frente, (lado) => lado === ref.lado)
}

/** L-18, L-19 (polimento B): as pias que levam espelho e o espelho de cada arrumação (o redondo na D pobre e média). */
const PIAS_DO_ESPELHO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['gabineteDeBanheiro', 'lavatorioComJarro', 'piaDeColuna', 'piaDupla'])
const ESPELHO_REDONDO: TipoMobilia = 'espelhoRedondo'
const ESPELHO_DE_MOLDURA: TipoMobilia = 'espelhoRetangular'
const PECA_DO_ESPELHO = 'espelho'

/** L-18, L-19: o espelho da arrumação (a C e a D rica levam o de moldura entalhada; a A e o coletivo, nenhum). */
function espelhoDa(arrumacao: ArrumacaoDoBanheiro, padrao: PadraoDaZona): TipoMobilia | null {
  if (arrumacao === 'quartoDeBanho') return ESPELHO_DE_MOLDURA
  if (arrumacao !== 'moderno') return null
  return padrao === 'rico' ? ESPELHO_DE_MOLDURA : ESPELHO_REDONDO
}

/**
 * L-18, L-19 (polimento B): o espelho acima de cada pia, logo depois dela na lista: o giro dela, o meio no eixo dela, a
 * beira de trás na beira de trás dela (o norte do desenho, na parede). Só se a conferência no mundo (paredes, arco,
 * contorno; nada por baixo conta: é peça de cima) o deixa onde está. Quem chama põe isto depois da nota do fundo.
 */
export function comEspelhos(g: GradeDaSala, pecas: readonly PecaPosta[], arrumacao: ArrumacaoDoBanheiro, padrao: PadraoDaZona): PecaPosta[] {
  const tipo = espelhoDa(arrumacao, padrao)
  if (tipo === null) return [...pecas]
  const t = tamanhoPadrao(tipo, 'frente', g.lado)
  const out: PecaPosta[] = []
  for (const p of pecas) {
    out.push(p)
    if (!PIAS_DO_ESPELHO.has(p.tipo)) continue
    const a = (p.giro * Math.PI) / 180
    // Do meio da pia para o norte do desenho dela (as costas, na parede), até a beira de trás do espelho cair na dela.
    const passo = p.altura / 2 - t.height / 2
    const espelho: PecaPosta = { peca: PECA_DO_ESPELHO, tipo, x: p.x + Math.sin(a) * passo, y: p.y - Math.cos(a) * passo, giro: p.giro, largura: t.width, altura: t.height }
    const conferido = conferirNoMundo(g, [espelho], [false], []).pecas[0]
    if (conferido !== undefined && conferido.x === espelho.x && conferido.y === espelho.y) out.push(espelho)
  }
  return out
}
