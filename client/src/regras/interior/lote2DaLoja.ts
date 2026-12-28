import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { conferirNoMundo } from './naFace'
import { medidaNaParede, naFaceDa, porExato, type Ret } from './baseDaSala'
import type { Colocada, PecaPosta } from './colocacao'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa } from './grupoDoQuarto'
import type { ArrumacaoDaLoja } from './modelos'
import { desfazerTodas, type LinhaPosta, type Loja } from './pecasDaLoja'
import { colarAoLado, distanciaEntreRets, encostar, type Posta } from './pecasDoBanheiro'
import { pegadaLocal } from './salao'

/*
 * OS OBJETOS DE IMAGEM DA LOJA (3ª volta, 21/12/2026; as regras L-1 a L-19, com os números, em
 * `docs/design/referencias-casas/loja.md`, "Lote 1 e 2: onde cada objeto vai"). Tudo desliga junto pela opção
 * `OpcoesDaLoja.objetosDeImagem` (ausente = ligado; `false` = a loja de antes, igual byte a byte: nada daqui gasta a
 * sorte com ela desligada). A época é a do catálogo: o `moderno` só nas arrumações modernas.
 *   L-1, L-15: o balcão-vitrine (A e B alternados) nos módulos da C moderna; a tábua de janela no lugar do balcão da A,
 *     de costas na fachada (`balcoesDaLinha`); os dois levam o id do balcão da variante. O caixa da D é o balcão com a
 *     registradora (28/12/2026, lote M2 da Cidade viva);
 *   L-2: a ponta do balcão-vitrine colada na ponta FECHADA da linha (`pontaDaVitrine`);
 *   L-3: o armário-vitrine nas laterais da C moderna (`lateraisComImagem`);
 *   L-4: o gaveteiro atrás do módulo do meio, no boticário e na C da base (`comGaveteiro`);
 *   L-5, L-6: as gôndolas de imagem em coluna, com a ponta de gôndola no fim do lado da frente (`gondolasDeImagem`);
 *   L-7: o expositor na ponta do caixa do lado da porta (quem chama usa o `naPonta`);
 *   L-8 a L-10: a fila refrigerada da parede do fundo com as 2 pontas; sem lugar, as geladeiras de vidro (`filaDoFundo`);
 *   L-11: os engradados à frente do estoque da B moderna (`estoqueComImagem`);
 *   L-12: a banqueta de palhinha colada na frente do módulo do meio (`banquetaNaFrente`);
 *   L-13: o almofariz na ponta fechada da C medieval (`naPontaFechada`);
 *   L-14: a escrivaninha do caixeiro na lateral mais perto da porta (quem chama usa o `umDe`).
 * Fora (L-16 a L-19): a balança de mostrador, o fatiador e a vara (dependem do catálogo), o balcão de soda e a escada.
 */

/** O que o lote precisa saber da loja. */
export interface QualLoja {
  readonly arrumacao: ArrumacaoDaLoja
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
}

const VITRINES: readonly TipoMobilia[] = ['balcaoVitrine', 'balcaoVitrineB']
const TABUA: TipoMobilia = 'tabuaDeJanela'
export const GAVETEIRO: TipoMobilia = 'gaveteiroDeBoticario'
const ARMARIO_VITRINE: TipoMobilia = 'armarioVitrine'
export const REFRIGERADAS: readonly TipoMobilia[] = ['vitrineRefrigerada', 'vitrineRefrigeradaB']
export const GELADEIRAS_DE_VIDRO: readonly TipoMobilia[] = ['geladeiraDePortaDeVidro']
const GONDOLAS: readonly TipoMobilia[] = ['gondola', 'gondolaB']
const PONTA_DE_GONDOLA: TipoMobilia = 'pontaDeGondola'
export const EXPOSITOR: TipoMobilia = 'expositorGiratorio'
export const ESCRIVANINHA: TipoMobilia = 'escrivaninhaAlta'
const BANQUETA: TipoMobilia = 'banquetaDeSodaMadeira'
/** O balcão com a registradora: a mesma pegada do balcão. */
const CAIXA: TipoMobilia = 'balcaoComCaixa'
/** As pontas de cada fila: a do leste e a do oeste do desenho. */
const PONTAS_DA_VITRINE: Readonly<Record<'leste' | 'oeste', TipoMobilia>> = { leste: 'pontaDeBalcaoVitrineLeste', oeste: 'pontaDeBalcaoVitrineOeste' }
const PONTAS_DA_REFRIGERADA: Readonly<Record<'leste' | 'oeste', TipoMobilia>> = { leste: 'pontaDeVitrineRefrigeradaLeste', oeste: 'pontaDeVitrineRefrigeradaOeste' }

const ehC = (q: QualLoja): boolean => q.arrumacao === 'rica'
const ehCModerna = (q: QualLoja): boolean => ehC(q) && q.epoca === 'moderno'

/** L-1, L-15 e o caixa do autosserviço: os tipos dos módulos da linha (alternados) e se as costas do desenho vão à fachada; `null` = o de antes. */
export function balcoesDaLinha(q: QualLoja): { readonly tipos: readonly TipoMobilia[]; readonly naFachada: boolean } | null {
  if (ehCModerna(q)) return { tipos: VITRINES, naFachada: false }
  if (q.arrumacao === 'janela') return { tipos: [TABUA], naFachada: true }
  if (q.arrumacao === 'autosservico') return { tipos: [CAIXA], naFachada: false }
  return null
}

/** L-4: o gaveteiro atrás do módulo do meio: no boticário (o armazém) e na C da base. */
export const comGaveteiro = (q: QualLoja): boolean => (q.variante === 'boticario' && q.arrumacao === 'armazem') || (ehC(q) && q.variante === 'base')

/** L-3: o armário-vitrine à frente das prateleiras das laterais da C moderna (fora a livraria, que veste as dela). */
export const lateraisComImagem = (q: QualLoja, tipos: readonly TipoMobilia[]): TipoMobilia[] =>
  ehCModerna(q) && q.variante !== 'livraria' ? [ARMARIO_VITRINE, ...tipos.filter((t) => t !== ARMARIO_VITRINE)] : [...tipos]

/** L-11: os engradados à frente do estoque da B moderna. */
export const estoqueComImagem = (q: QualLoja, tipos: readonly TipoMobilia[]): TipoMobilia[] => (q.arrumacao === 'armazem' && q.epoca === 'moderno' ? ['engradados', ...tipos] : [...tipos])

/** L-13: o almofariz à frente do que vai na ponta fechada da C medieval. */
export const naPontaFechada = (q: QualLoja, tipos: readonly TipoMobilia[]): TipoMobilia[] => (ehC(q) && q.epoca === 'medieval' ? ['almofarizDeChao', ...tipos] : [...tipos])

/** L-12, L-14: a C ganha a banqueta e a escrivaninha. */
export const comBanquetaEEscrivaninha = ehC

/**
 * O sinal do leste do desenho ao longo da parede `lado`, para a peça de costas nela (as costas são o norte do desenho):
 * nas paredes norte e leste o leste cresce com o `ao`; nas paredes sul e oeste, diminui.
 */
const LESTE_AO_LONGO: Readonly<Record<Lado, 1 | -1>> = { norte: 1, leste: 1, sul: -1, oeste: -1 }
const pontaDoLado = (pontas: Readonly<Record<'leste' | 'oeste', TipoMobilia>>, lado: Lado, sentido: number): TipoMobilia => (sentido * LESTE_AO_LONGO[lado] > 0 ? pontas.leste : pontas.oeste)

/** Põe e confere no mundo: a peça que derruba sai. */
function deEmPe(l: Loja, col: Colocada | null): Colocada | null {
  if (col === null) return null
  if (l.deEmPe()) return col
  desfazerTodas(l, [col])
  return null
}

/**
 * L-2: a ponta do balcão-vitrine colada (0) na ponta FECHADA da linha, na fileira dos módulos, de costas para o dono como
 * eles; a da portinhola fica sem (o dono passa ali). Só na linha de vitrine; `null` = não coube.
 */
export function pontaDaVitrine(l: Loja, linha: LinhaPosta, peca: string): Colocada | null {
  if (!linha.modulos.every((m) => VITRINES.includes(m.col.tipo))) return null
  const fechada = -linha.aberta
  const tipo = pontaDoLado(PONTAS_DA_VITRINE, linha.lado, fechada)
  const { comprido } = medidaNaParede(l, tipo, linha.lado)
  const ao = fechada === 1 ? linha.ate + comprido / 2 : linha.de - comprido / 2
  const centro = (linha.doDono + linha.doCliente) / 2
  return deEmPe(l, porExato(l, peca, tipo, naFaceDa(l, linha.lado, ao, centro), linha.lado, { chegada: [OPOSTO[linha.lado]] }))
}

/** O retângulo é o mesmo (a reserva da passagem tirada e devolvida). */
const mesmoRet = (a: Ret, b: Ret): boolean => Math.abs(a.x1 - b.x1) + Math.abs(a.x2 - b.x2) + Math.abs(a.y1 - b.y1) + Math.abs(a.y2 - b.y2) < 1e-9
/** L-12: a banqueta colada (0,03) na frente do balcão. */
const NA_FRENTE = 0.03

/**
 * L-12: a banqueta de palhinha colada na frente do módulo do meio, dentro da passagem do cliente (a §4 deixa o assento
 * ali): a reserva da passagem sai só enquanto ela entra, e volta no mesmo lugar. `null` = não coube ou derrubou.
 */
export function banquetaNaFrente(l: Loja, linha: LinhaPosta, peca: string, passagem: number): Colocada | null {
  if (linha.janela) return null
  const meio = (linha.de + linha.ate) / 2
  const modulo = [...linha.modulos].sort((p, q) => Math.abs(p.ao - meio) - Math.abs(q.ao - meio))[0]
  if (modulo === undefined) return null
  const reserva = naFaixaDa(l, linha.lado, linha.de, linha.ate, linha.doCliente, linha.doCliente + passagem)
  const i = l.livres.findIndex((r) => mesmoRet(r, reserva))
  if (i < 0) return null
  const [tirada] = l.livres.splice(i, 1)
  const { fundo } = medidaNaParede(l, BANQUETA, linha.lado)
  // De costas para o cliente: quem senta olha o balcão.
  const col = porExato(l, peca, BANQUETA, naFaceDa(l, linha.lado, modulo.ao, linha.doCliente + NA_FRENTE + fundo / 2), OPOSTO[linha.lado], { chegada: LADOS.filter((x) => x !== linha.lado) })
  l.livres.splice(i, 0, tirada)
  return deEmPe(l, col)
}

/** A peça de costas na parede do fundo (o norte local) com a frente livre até a fileira das gôndolas (a 2 casas da parede). */
const frenteAteAFileira = (l: Loja, tipo: TipoMobilia): number => 2 - 2 * l.s.face - medidaNaParede(l, tipo, 'norte').fundo - 0.02
/** Até tantos módulos na fila do fundo (as geladeiras de antes eram até 4). */
const MODULOS_DA_FILA = 4

/**
 * L-8, L-10: a fila da parede do fundo, os tipos alternados: o 1º perto do meio da parede, os seguintes emendados (0)
 * numa das pontas, na mesma parede; `cabe(k)` diz se o k-ésimo ainda entra (a régua). Devolve os módulos postos, na
 * ordem do `ao`.
 */
export function filaDoFundo(l: Loja, peca: string, tipos: readonly TipoMobilia[], cabe: (k: number) => boolean): Posta[] {
  const meio = (l.s.u1 + l.s.u2 + 1) / 2
  const fila: Posta[] = []
  for (let k = 0; k < MODULOS_DA_FILA && cabe(k); k += 1) {
    const tipo = tipos[k % tipos.length]
    const frente = frenteAteAFileira(l, tipo)
    const oeste = fila[0]
    const leste = fila[fila.length - 1]
    const posta =
      oeste === undefined || leste === undefined
        ? encostar(l, peca, tipo, { frente, lados: ['norte'], nota: (_lado, ao) => -Math.abs(ao - meio) })
        : (colarAoLado(l, peca, tipo, leste, 0, frente, (lado, ao) => lado === 'norte' && ao > leste.ao) ?? colarAoLado(l, peca, tipo, oeste, 0, frente, (lado, ao) => lado === 'norte' && ao < oeste.ao))
    if (posta === null) break
    fila.push(posta)
    fila.sort((p, q) => p.ao - q.ao)
  }
  return fila
}

/** L-9: as 2 pontas da fila refrigerada coladas (0) nas pontas dela, a do lado certo do desenho; `cabe()` a cada uma. */
export function pontasDaFila(l: Loja, peca: string, fila: readonly Posta[], cabe: () => boolean): number {
  const ladas: { ref: Posta | undefined; sentido: 1 | -1 }[] = [{ ref: fila[0], sentido: -1 }, { ref: fila[fila.length - 1], sentido: 1 }]
  let postas = 0
  for (const { ref, sentido } of ladas) {
    if (ref === undefined || !cabe()) continue
    const tipo = pontaDoLado(PONTAS_DA_REFRIGERADA, ref.lado, sentido)
    const frente = frenteAteAFileira(l, tipo)
    if (colarAoLado(l, peca, tipo, ref, 0, frente, (lado, ao) => lado === ref.lado && sentido * (ao - ref.ao) > 0) !== null) postas += 1
  }
  return postas
}

/** L-5: o espaço das colunas de gôndola (como o das `gondolas` de antes). */
export interface FaixaDasGondolas {
  readonly deV: number
  readonly ateV: number
  readonly corredor: number
  readonly quantas: number
}

/**
 * L-5, L-6: as GÔNDOLAS de imagem (2 faces numa peça só, A e B alternadas), em colunas perpendiculares à parede do fundo,
 * de 2 em 2 casas, com o corredor livre dos lados (como as `gondolas` de `pecasDaLoja.ts`, que punham o par de
 * prateleiras); longe (`longe`) de cada retângulo de `evitar` (a frente do caixa). No fim de cada coluna, do lado da frente
 * da loja, a ponta de gôndola de costas colada na última, se `cabePonta()` (as pontas vão até o teto, as gôndolas até
 * `quantas`). Cada peça entra só de pé no mundo. Devolve quantas gôndolas pôs (fora as pontas).
 */
export function gondolasDeImagem(l: Loja, peca: string, pecaDaPonta: string, faixa: FaixaDasGondolas, evitar: readonly Ret[], longe: number, cabePonta: () => boolean): number {
  const s = l.s
  const { w: largura, h: comprimento } = pegadaLocal(s, GONDOLAS[0], 'leste')
  const passo = Math.ceil(comprimento - 1e-6)
  const { h: fundoDaPonta } = pegadaLocal(s, PONTA_DE_GONDOLA, 'norte')
  let postas = 0
  let n = 0
  for (let u = s.u1 + 1; u + 2 <= s.u2 && postas < faixa.quantas; u += 1) {
    const meio = u + 1
    let fim = Number.NEGATIVE_INFINITY
    for (let v = faixa.deV; v + passo <= faixa.ateV && postas < faixa.quantas; v += passo) {
      const corpo: Ret = { x1: meio - largura / 2, y1: v, x2: meio + largura / 2, y2: v + passo }
      if (evitar.some((r) => distanciaEntreRets(r, corpo) < longe)) continue
      const col = deEmPe(l, porExato(l, peca, GONDOLAS[n % GONDOLAS.length], { x: meio, y: v + passo / 2 }, 'leste', { chegada: ['oeste', 'leste'] }))
      if (col === null) continue
      n += 1
      postas += 1
      fim = v + passo
    }
    if (fim === Number.NEGATIVE_INFINITY) continue
    // O corredor dos 2 lados da coluna fica livre para a coluna seguinte e para o resto.
    l.livres.push({ x1: meio - largura / 2 - faixa.corredor, y1: faixa.deV, x2: meio - largura / 2, y2: faixa.ateV }, { x1: meio + largura / 2, y1: faixa.deV, x2: meio + largura / 2 + faixa.corredor, y2: faixa.ateV })
    // L-6: a ponta de gôndola no fim do lado da frente (o sul local), de costas na última gôndola.
    if (cabePonta()) deEmPe(l, porExato(l, pecaDaPonta, PONTA_DE_GONDOLA, { x: meio, y: fim + fundoDaPonta / 2 }, 'norte', { chegada: ['sul', 'leste', 'oeste'] }))
    u += 2
  }
  return postas
}

/** L-20 a L-22 (polimento B): as peças por cima do balcão de madeira, do balcão com caixa e da tábua de janela. */
const BALANCA: TipoMobilia = 'balancaDeMostrador'
const FATIADOR: TipoMobilia = 'fatiador'
const VARA: TipoMobilia = 'varaDePendurar'
const BALCOES_DE_CIMA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['balcao', CAIXA, 'tabuaDeJanela'])
/** L-20, L-21: o meio da balança (leste) e o do fatiador (oeste) a isto (casas) do meio do módulo: o par fica centrado. */
const PAR_NO_MODULO = 0.275
/** No balcão com caixa o par vai para o tampo livre: a isto (casas) do meio dele, longe da registradora, na versão sem os doces. */
const PAR_NO_CAIXA = 0.4
const TAMPO_LIVRE = 'tampoLivre'
/** L-21: o fatiador gira isto (graus) a mais que o balcão (a lâmina para o dono, ao norte). */
const GIRO_DO_FATIADOR = 180
const VOLTA = 360

/** A peça de cima no balcão, `ao` casas do meio dele para o leste do desenho, se a conferência no mundo a deixa onde está. */
function sobreOBalcao(g: GradeDaSala, balcao: PecaPosta, tipo: TipoMobilia, ao: number, giroAMais: number): PecaPosta | null {
  const t = tamanhoPadrao(tipo, 'frente', g.lado)
  const a = (balcao.giro * Math.PI) / 180
  const p: PecaPosta = { peca: tipo, tipo, x: balcao.x + Math.cos(a) * ao * g.lado, y: balcao.y + Math.sin(a) * ao * g.lado, giro: (balcao.giro + giroAMais) % VOLTA, largura: t.width, altura: t.height }
  const conferida = conferirNoMundo(g, [p], [false], []).pecas[0]
  return conferida !== undefined && conferida.x === p.x && conferida.y === p.y ? p : null
}

/**
 * L-20 a L-22 (polimento B): no módulo do balcão mais perto do meio da linha (na D, o caixa; na A, a tábua), a balança e o
 * fatiador colados (a B moderna e a D) ou a vara pendurada (a A e a B medieval), logo depois dele na lista. Quem chama
 * põe isto depois da nota do fundo: não muda o fundo escolhido nem a régua.
 */
export function comOsDeCimaDaLoja(g: GradeDaSala, pecas: readonly PecaPosta[], arrumacao: ArrumacaoDaLoja, epoca: Epoca): PecaPosta[] {
  const comPar = arrumacao === 'autosservico' || (arrumacao === 'armazem' && epoca === 'moderno')
  const comVara = arrumacao === 'janela' || (arrumacao === 'armazem' && epoca === 'medieval')
  const balcoes = pecas.filter((p) => BALCOES_DE_CIMA.has(p.tipo))
  if ((!comPar && !comVara) || balcoes.length === 0) return [...pecas]
  const meio = { x: balcoes.reduce((s, p) => s + p.x, 0) / balcoes.length, y: balcoes.reduce((s, p) => s + p.y, 0) / balcoes.length }
  const doMeio = balcoes.reduce((m, p) => (Math.hypot(p.x - meio.x, p.y - meio.y) < Math.hypot(m.x - meio.x, m.y - meio.y) ? p : m))
  const noCaixa = doMeio.tipo === CAIXA
  const novas: PecaPosta[] = []
  if (comPar) {
    const meioDoPar = noCaixa ? PAR_NO_CAIXA : 0
    const balanca = sobreOBalcao(g, doMeio, BALANCA, meioDoPar + PAR_NO_MODULO, 0)
    const fatiador = balanca === null ? null : sobreOBalcao(g, doMeio, FATIADOR, meioDoPar - PAR_NO_MODULO, GIRO_DO_FATIADOR)
    for (const p of [balanca, fatiador]) if (p !== null) novas.push(p)
  } else {
    const vara = sobreOBalcao(g, doMeio, VARA, 0, 0)
    if (vara !== null) novas.push(vara)
  }
  const balcao: PecaPosta = noCaixa && novas.length > 0 ? { ...doMeio, versao: TAMPO_LIVRE } : doMeio
  return pecas.flatMap((p) => (p === doMeio ? [balcao, ...novas] : [p]))
}
