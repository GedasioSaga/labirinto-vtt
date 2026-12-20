import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { Ret } from './baseDaSala'
import type { Colocada, PecaPosta } from './colocacao'
import { ALVO_DA_ADEGA, BOCA_DO_BARRIL, CORREDOR_DA_FILEIRA, DENSIDADE_DA_ADEGA, type FaixaDaAdega, type OpcoesDaAdega, PE_DA_ESCADA, VOLTA_DA_MESA } from './ganchosDaAdega'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDaAdega, VarianteDoInterior } from './modelos'
import { type Adega, ateAlguma, desfazerTodas, fileira, marcar, mesaDeProvar, monteNoCanto, naParedeEm, PARES_DOS_ASSENTOS, pontasDaParede, voltarA } from './pecasDaAdega'
import { COLA, colarAoLado, encostar, type Posta } from './pecasDoBanheiro'
import { alvoDaQuantidade } from './quantidade'
import type { PontoLocal } from './salao'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA ADEGA (20/12/2026; o dono: os móveis "horríveis, não parecem reais"; "quero que você tenha a
 * referência, veja a referência, e saiba o que está fazendo"). Na adega retangular (as variantes do Depósito com
 * `arrumacaoDaAdega`: a D1 Adega de barris, a D2 Despensa e a D3 Porão de raízes), a adega sai por uma das 4 arrumações
 * típicas de `docs/design/referencias-casas/adega.md` §2, com as regras A-1 a A-16 da §4 e a densidade da §6:
 *   - A `porao` (o pobre; A04, A01, F02, D4): 2 ou 3 barris deitados no cavalete, colados numa parede longe da porta,
 *     com a cabeça de trás na parede (A-1); a prateleira de potes noutra (a principal da despensa e do porão de raízes);
 *     os potes, os sacos e o cesto amontoados num canto (A-15); a escada de mão num canto, com o pé livre (A-8);
 *   - B `fileiras` (o médio; D3, A05, A07, F07): no fundo, o tonel ou a estante (A-9); uma fileira de barris deitados
 *     colados em cada lateral, do fundo para a porta (A-2), com o corredor de 1 casa livre na frente (A-3);
 *   - C `caveRica` (o medieval rico; A06, A13, A16): o tonel grande de costas no meio do fundo (A-6), a mesa de provar
 *     com 2 bancos diante dele, a até 1,5 (A-7), as fileiras dos lados e a tina com o cesto num canto do fundo (A-14);
 *   - D `garrafas` (o moderno rico; D1, D2, F04): as garrafeiras de costas no fundo e nas laterais (A-11), a mesa de
 *     provar no centro com as cadeiras (A-7), os barris de enfeite, o aparador e o monte do canto (A-12).
 * O foco (os barris do porão, as fileiras, o tonel e a mesa, as garrafeiras e a mesa) é FIRME: o que não fica de pé no
 * mundo troca de lugar até 3 vezes (`VOLTAS_DO_FOCO`); cada peça de completar é conferida NO MUNDO ao entrar. O que a
 * referência pede e o catálogo não tem fica em `ganchosDaAdega.ts`. Sem lugar em nenhum fundo, `null`: o peça a peça.
 */

/** A adega em que a arrumação vale: lado menor, área máxima (a D1 de Metivier tem ~59 casas no catálogo) e quanto da caixa é sala. */
const LADO_MINIMO = 3
const AREA_MAXIMA = 64
const SALA_NA_CAIXA = 0.85
/** O bloco leve (a peça que entra menos que isto numa casa não a toma) e o quanto a 2ª rodada deixa a pegada entrar na faixa. */
const TOCA_DA_ADEGA = 0.4
const ENTRA_NA_FAIXA = 0.12
/** A 1ª tentativa e as 3 trocas de lugar do foco que não fica de pé no mundo. */
const VOLTAS_DO_FOCO = 4
/** A peça de completar só entra com esta passagem livre na frente. */
const FRENTE_SOLTA = 0.5
/** A: 3 barris no cavalete a partir desta adega (casas); senão 2 (a §3: de 2 a 3). */
const CASAS_DOS_3_BARRIS = 20
const BARRIS_DO_PORAO = 2
/** A-7: a mesa a até 1,5 do tonel ou de um barril (a margem das contas fica dentro). */
const MESA_DO_BARRIL = 1.45
/** A beira da mesa da cave além da volta livre do lado do tonel (a volta mais isto fica até `MESA_DO_BARRIL`). */
const BEIRAS_DIANTE_DO_TONEL: readonly number[] = [0.08, 0.2, 0.4]
/** O meio da mesa da cave em volta do eixo do tonel. */
const DESVIOS_DIANTE_DO_TONEL: readonly number[] = [0, -0.25, 0.25, -0.5, 0.5]
/** A mesa e os 2 assentos dela na régua. */
const PECAS_DA_MESA = 3
/** A-7 na sala de provar (D): o centro da mesa a até 0,5 do centro da adega, de quarto em quarto de casa. */
const MESA_NO_CENTRO = 0.5
const PASSO_DA_MESA = 0.25
/** C: a tina do canto só na adega grande (casas). */
const CASAS_DA_TINA = 40
/**
 * D: a mesa redonda com as cadeiras primeiro (a §2 D: "a mesa redonda no centro com as cadeiras"); a de seis, que traz os
 * lugares no desenho e na folha parecia mesa sem cadeira, só se a redonda não couber.
 */
const MESAS_DA_SALA_DE_PROVAR: readonly TipoMobilia[] = ['mesaRedonda', 'mesaRedondaDeSeis']
/** D: as garrafeiras que são o foco (a §2: de 2 a 3 paredes). */
const GARRAFEIRAS_DO_FOCO = 2
/** B e C: a fileira vai até o alvo da régua. */
const SEM_LIMITE = Number.MAX_SAFE_INTEGER
/** A nota do fundo: o foco pesa mais que a régua. */
const NOTA_DO_FOCO = 15
const NOTA_DA_REGUA = 3
/**
 * A-9: o fundo oposto à porta, quando fecha a régua, ganha do lateral mesmo com menos peças (o lateral tinha até 0,14 a
 * mais pela conta de peças e punha as fileiras na parede do fundo e na da porta).
 */
const NOTA_DO_OPOSTO = 1
/**
 * A (o porão): a peça de completar e a escada perto do que já está posto (o porão junta as coisas, não as espalha pelas
 * paredes). Por casa de distância; maior que o sorteio de até 1 do `encostar`, senão 1 casa a mais não pesa.
 */
const PESO_DO_JUNTO = 1.2

const CAVALETE: TipoMobilia = 'barrilNoCavalete'
const FILEIRA: TipoMobilia = 'barrisDeitados'
const TONEL: TipoMobilia = 'tonelDeAdega'
const GARRAFEIRA: TipoMobilia = 'prateleiraDeGarrafas'
const ESCADA: TipoMobilia = 'escadaDeMao'
const TINA: TipoMobilia = 'tinaDeMadeira'
const CESTO: TipoMobilia = 'cestoDeVime'
const APARADOR: TipoMobilia = 'aparador'
const BARRIL: TipoMobilia = 'barril'
const DEITADOS: ReadonlySet<TipoMobilia> = new Set([CAVALETE, FILEIRA, TONEL])
/** A-1 e A-11: o que se usa pela frente (a torneira, a garrafa, o pote, a carne) pede a boca livre. */
const DE_BOCA_LIVRE: ReadonlySet<TipoMobilia> = new Set([FILEIRA, GARRAFEIRA, APARADOR, 'prateleiraDePotes', 'prateleiraDeDeposito', 'ganchoComCarne'])
/** A prateleira de potes de cada época, quando a variante não diz a dela. */
const PRATELEIRAS: Readonly<Record<Epoca, readonly TipoMobilia[]>> = {
  medieval: ['prateleiraDePotes', 'prateleiraDeDeposito'],
  moderno: ['prateleiraDeDeposito', 'prateleiraDePotes'],
}
/** A-15: o monte do canto (potes, sacos e o cesto; no moderno, as caixas). */
const MONTE: Readonly<Record<Epoca, readonly TipoMobilia[]>> = {
  medieval: ['anforasDeBarro', 'sacosDeGrao', CESTO],
  moderno: ['caixa', 'sacosDeGrao', CESTO],
}
/** A-12: o estoque de chão de completar, de costas numa parede. */
const ESTOQUE: Readonly<Record<Epoca, readonly TipoMobilia[]>> = {
  medieval: [BARRIL, 'sacosDeGrao', 'anforasDeBarro', 'caixa'],
  moderno: ['caixa', BARRIL, 'pilhaDeCaixas'],
}
/** A-7: o assento da mesa de provar e as mesas (a da cave e a da sala de provar). */
const ASSENTO: Readonly<Record<Epoca, TipoMobilia>> = { medieval: 'banqueta', moderno: 'cadeira' }
const MESAS_DA_CAVE: readonly TipoMobilia[] = ['mesaRedonda', 'mesa']
const MESA_DA_FILEIRA: TipoMobilia = 'mesaDeCaixote'
/** A-12: o miúdo que se amontoa junto de uma peça da parede quando a adega fica abaixo do piso. */
const MIUDO: readonly TipoMobilia[] = [CESTO, BARRIL, 'caixa']
/** As voltas da régua (cada uma põe 1 peça; a 8x7 cheia tem 14). */
const VOLTAS_DA_REGUA = 16
/** O que nunca é estoque de completar, mesmo na variante (o foco das outras arrumações e o que não é de adega). */
const FORA_DO_ESTOQUE: ReadonlySet<TipoMobilia> = new Set([FILEIRA, TONEL, 'cofre', 'mesaRedonda', 'escrivaninha', 'balancaDeMercador'])

/** A peça conta na régua: barra o passo. */
const contaNaRegua = (tipo: TipoMobilia): boolean => !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)

/** A arrumação da época e da riqueza (adega.md §2). */
function daCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDaAdega {
  if (padrao === 'pobre') return 'porao'
  if (padrao === 'medio') return 'fileiras'
  return epoca === 'medieval' ? 'caveRica' : 'garrafas'
}

/** As arrumações que a adega tenta, na ordem: a da cena, se a variante a aceita; depois as outras que ela aceita. */
export function arrumacoesDaAdega(epoca: Epoca, padrao: PadraoDaZona, aceita: readonly ArrumacaoDaAdega[]): ArrumacaoDaAdega[] {
  const primeira = daCena(epoca, padrao)
  return [...(aceita.includes(primeira) ? [primeira] : []), ...aceita.filter((a) => a !== primeira)]
}

const naFaixa = (f: FaixaDaAdega, v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? f.padrao : Math.min(f.max, Math.max(f.min, v)))

export interface OpcoesDaArrumacaoDaAdega {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a adega nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly adega?: OpcoesDaAdega
}

/** O que não muda entre um fundo e outro. */
interface BaseDaAdega {
  readonly tocaNaReserva?: number
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDaAdega
  readonly reservada: Uint8Array
  /** Quantas casas além do arco a frente da porta guarda (1; na 2ª rodada, 0). */
  readonly alem: number
  readonly sorte: () => number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly casas: number
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly boca: number
  readonly corredor: number
  readonly pe: number
  readonly volta: number
  readonly op: OpcoesDaAdega
}

/** A melhor tentativa até aqui (começa vazia; tipada para o `tsc` não a estreitar a `never`). */
type Melhor = { nota: number; arranjo: Arranjo } | null
const nenhumaAinda = (): Melhor => null

/**
 * A adega na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDaAdega`). `null` = não vale aqui (desligada, a zona da Casa inteira, a variante sem
 * arrumação da adega, a sala pequena, grande ou em L, nenhum fundo com o foco): o `arranjar` faz como sempre.
 */
export function arrumarAdega(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaAdega, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const op = o.adega ?? {}
  const aceita = variante.arrumacaoDaAdega ?? []
  if (op.ligado === false || grade.divisa !== undefined || aceita.length === 0) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  if (porta === undefined) return null
  const daPorta = ladoDaPorta(grade, porta.ancora)
  const casas = t.largura * t.altura
  const d = DENSIDADE_DA_ADEGA[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_ADEGA, op.alvo)
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, Math.min(teto, Math.round((alvoPedido * casas) / 100))), teto }, o.quantidade)
  for (const arrumacao of arrumacoesDaAdega(o.epoca, o.padrao, aceita)) {
    const base: BaseDaAdega = {
      grade, variante, arrumacao, reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, casas, alvo, piso, teto, op,
      boca: naFaixa(BOCA_DO_BARRIL, op.boca), corredor: naFaixa(CORREDOR_DA_FILEIRA, op.corredor), pe: naFaixa(PE_DA_ESCADA, op.pe), volta: naFaixa(VOLTA_DA_MESA, op.volta),
    }
    const fundos = fundosDa(base, daPorta, t.largura, t.altura)
    const oposto = daPorta === undefined ? undefined : OPOSTO[daPorta]
    const bom = NOTA_DO_FOCO + NOTA_DA_REGUA
    let melhor = nenhumaAinda()
    // A 2ª rodada, só quando nenhum fundo fechou: só o arco da porta, e a pegada pode passar da face para a casa da faixa.
    // A faixa das portas (a frente e o caminho entre elas) fica sempre guardada (o teste 1 de `arranjo.test.ts`).
    for (const b of [base, { ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA }]) {
      for (const fundo of fundos) {
        const feito = noFundo(b, fundo)
        if (feito === null) continue
        const nota = feito.nota + (fundo === oposto && feito.nota >= bom ? NOTA_DO_OPOSTO : 0)
        if (melhor === null || nota > melhor.nota) melhor = { nota, arranjo: feito.arranjo }
      }
      if (melhor !== null && melhor.nota >= bom) return melhor.arranjo
    }
    if (melhor !== null) return melhor.arranjo
  }
  return null
}

/** Os fundos (o norte do quadro local): a parede oposta à porta primeiro (A-9: o corredor da porta ao fundo), a mais funda depois. */
function fundosDa(b: BaseDaAdega, daPorta: Lado | undefined, largura: number, altura: number): Lado[] {
  const fundura = (l: Lado): number => (l === 'norte' || l === 'sul' ? altura : largura)
  return LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + fundura(l) * 0.1 + b.sorte() * 0.3 }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
}

/** A adega com o norte local na parede `fundo`; o foco que não fica de pé no mundo troca de lugar. */
function noFundo(b: BaseDaAdega, fundo: Lado): { nota: number; arranjo: Arranjo } | null {
  const fora = new Set<string>()
  for (let v = 0; v < VOLTAS_DO_FOCO; v += 1) {
    const feito = tentarNoFundo(b, fundo, fora)
    if (feito.arranjo !== null) return { nota: feito.nota, arranjo: feito.arranjo }
    if (feito.lugares.length === 0) break
    for (const f of feito.lugares) fora.add(f)
  }
  return null
}

const chave = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`
/** O id da peça da variante com o tipo; senão, `senao`. */
const idDo = (b: BaseDaAdega, tipo: TipoMobilia, senao: string): string => idDaPeca(b.variante, tipo, senao)
const postas = (a: Adega): number => a.s.e.colocadas.filter((c) => contaNaRegua(c.tipo)).length
const cabeMais = (a: Adega): boolean => postas(a) < Math.min(a.alvo, a.teto)

function tentarNoFundo(b: BaseDaAdega, fundo: Lado, fora: ReadonlySet<string>): { nota: number; arranjo: Arranjo | null; lugares: readonly string[] } {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const a: Adega = {
    s,
    epoca: b.epoca,
    padrao: b.padrao,
    nomes: { foco: b.variante.principal, assento: 'assentos', poltrona: () => 'assentos', tapete: null },
    limite: { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face },
    livres: [],
    pegadas: new Map(),
    grupo: new Set(),
    firmes: new Set(),
    foco: null,
    passagem: 0,
    meio: 0,
    alvo: b.alvo,
    piso: b.piso,
    teto: b.teto,
    lugares: [0, Number.MAX_SAFE_INTEGER],
    vez: 0,
    toca: TOCA_DA_ADEGA,
    ...(b.tocaNaReserva === undefined ? {} : { tocaNaReserva: b.tocaNaReserva }),
    arrumacao: b.arrumacao,
    variante: b.variante,
    portas: portasDoQuarto(s, b.alem),
    fora,
    lugaresFirmes: [],
    deEmPe: () => {
      const f = noMundo(s)
      return f.recusadas.length === 0 && semChegadaNoMundo(b.grade, f.pecas) === 0
    },
  }
  const foco = b.arrumacao === 'porao' ? porao(a, b) : b.arrumacao === 'fileiras' ? fileiras(a, b) : b.arrumacao === 'caveRica' ? caveRica(a, b) : garrafas(a, b)
  if (foco === null) return { nota: -1, arranjo: null, lugares: [...a.lugaresFirmes] }
  completar(a, b)
  if (b.arrumacao === 'fileiras') mesaDaFileira(a, b)
  // O foco não sai (nem na conferência no mundo, nem para abrir a chegada): sem ele, troca de lugar.
  const firmes = new Set(foco.map(chave))
  const firme = (p: PecaPosta): boolean => firmes.has(chave(p))
  const final = noMundo(s)
  const falhou = { nota: -1, arranjo: null, lugares: [...a.lugaresFirmes] }
  if (final.recusadas.some(firme)) return falhou
  const pecas = chegaNoMundo(b.grade, final.pecas, firme)
  if (pecas === null || !pecas.some((p) => p.peca === b.variante.principal)) return falhou
  const n = pecas.filter((p) => contaNaRegua(p.tipo)).length
  // Acima do teto, a adega fica cheia demais (§6): este fundo não serve.
  if (n > b.teto) return { nota: -1, arranjo: null, lugares: [] }
  const nota = NOTA_DO_FOCO + (n >= b.piso ? 2 : 0) + (n <= b.teto ? 1 : 0) + n / 100
  return { nota, arranjo: { pecas, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, lugares: [] }
}

/** A distância do ponto local à porta mais perto (à linha dela). */
function ateAPorta(a: Adega, p: PontoLocal): number {
  let menor = Number.POSITIVE_INFINITY
  for (const d of a.portas) {
    const dx = d.ate.x - d.de.x
    const dy = d.ate.y - d.de.y
    const t = Math.max(0, Math.min(1, ((p.x - d.de.x) * dx + (p.y - d.de.y) * dy) / (dx * dx + dy * dy || 1)))
    menor = Math.min(menor, Math.hypot(p.x - d.de.x - t * dx, p.y - d.de.y - t * dy))
  }
  return menor
}

/** O ponto local da parede `lado` em `ao` (na face). */
function naParede(a: Adega, lado: Lado, ao: number): PontoLocal {
  const L = a.limite
  return lado === 'norte' ? { x: ao, y: L.y1 } : lado === 'sul' ? { x: ao, y: L.y2 } : lado === 'oeste' ? { x: L.x1, y: ao } : { x: L.x2, y: ao }
}

/** A nota do lugar longe da porta (o estoque e os barris ficam no fundo; a porta fica livre). */
const longeDaPorta =
  (a: Adega) =>
  (lado: Lado, ao: number): number =>
    0.2 * ateAPorta(a, naParede(a, lado, ao))

/** A nota do porão: longe da porta e perto da peça já posta mais próxima (a distância do lugar na parede à pegada dela). */
const juntoDoResto =
  (a: Adega) =>
  (lado: Lado, ao: number): number => {
    const p = naParede(a, lado, ao)
    let menor = Number.POSITIVE_INFINITY
    for (const [c, r] of a.pegadas)
      if (contaNaRegua(c.tipo) && a.s.e.colocadas.includes(c)) menor = Math.min(menor, Math.hypot(Math.max(r.x1 - p.x, 0, p.x - r.x2), Math.max(r.y1 - p.y, 0, p.y - r.y2)))
    return longeDaPorta(a)(lado, ao) - (Number.isFinite(menor) ? PESO_DO_JUNTO * menor : 0)
  }

/** Os tipos da variante para um papel, na época e na riqueza. */
function tiposDaVariante(b: BaseDaAdega, papeis: readonly string[]): TipoMobilia[] {
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === b.epoca) && (c.padroes === undefined || c.padroes.includes(b.padrao))
  const out: TipoMobilia[] = []
  for (const p of b.variante.pecas) if (papeis.includes(p.papel) && serve(p)) for (const c of p.candidatos) if (serve(c) && !out.includes(c.tipo)) out.push(c.tipo)
  return out
}

/** A prateleira de parede: a da variante, depois a da época. */
function prateleirasDa(b: BaseDaAdega): TipoMobilia[] {
  const da = tiposDaVariante(b, ['estante'])
  return [...da, ...PRATELEIRAS[b.epoca].filter((t) => !da.includes(t))]
}

/** O estoque de chão: o da variante (a carne, o peixe, a geladeira da despensa), depois o da época. */
function estoqueDa(b: BaseDaAdega): TipoMobilia[] {
  const da = tiposDaVariante(b, ['guarda']).filter((t) => !FORA_DO_ESTOQUE.has(t))
  return [...da, ...ESTOQUE[b.epoca].filter((t) => !da.includes(t))]
}

/** As laterais em ordem sorteada. */
const laterais = (a: Adega): Lado[] => (a.s.sorte() < 0.5 ? ['oeste', 'leste'] : ['leste', 'oeste'])

/** As paredes do barril e do monte: o fundo, as laterais, por último a da porta (a nota de longe da porta decide). */
const PAREDES_DO_FOCO: readonly Lado[] = ['norte', 'oeste', 'leste', 'sul']

/**
 * A: os barris deitados no cavalete, 2 ou 3, colados numa parede, a cabeça de trás nela (A-1: o do catálogo está de lado
 * no desenho e vai girado); na variante cuja principal é a fileira (a D1), os `barrisDeitados`. Firmes.
 */
function barrisDoPorao(a: Adega, b: BaseDaAdega): Colocada[] | null {
  const principal = b.variante.pecas.find((p) => p.id === b.variante.principal)
  const deFileira = principal?.candidatos.some((c) => c.tipo === FILEIRA) === true
  // Sem lugar para os barris no cavalete (o porão de 4x3 com 2 portas: a faixa delas corta as paredes compridas), a peça
  // de 3 barris deitados num calço só, que tem 1 casa de fundo em vez de 1,2. Na adega de barris (D1), o contrário: a
  // fileira de 2 casas é a principal, e onde ela não cabe fora do arco das portas (a mesma 4x3) os barris da adega vêm
  // em 2 cavaletes de 0,8, com o id dela (decisão do Claude, 20/12/2026: o papel é o mesmo, os barris deitados).
  // Por último, 1 cavalete só (o canto que sobra quando a faixa das 2 portas toma 2 paredes da 4x3).
  const jeitos: readonly { tipo: TipoMobilia; quantas: number; minimo: number }[] = deFileira
    ? [
        { tipo: FILEIRA, quantas: 1, minimo: 1 },
        { tipo: CAVALETE, quantas: BARRIS_DO_PORAO, minimo: BARRIS_DO_PORAO },
        { tipo: CAVALETE, quantas: 1, minimo: 1 },
      ]
    : [
        { tipo: CAVALETE, quantas: b.casas >= CASAS_DOS_3_BARRIS ? 3 : BARRIS_DO_PORAO, minimo: BARRIS_DO_PORAO },
        { tipo: FILEIRA, quantas: 1, minimo: 1 },
        { tipo: CAVALETE, quantas: 1, minimo: 1 },
      ]
  const lugares = PAREDES_DO_FOCO.flatMap((lado) => [-1, 1].map((de) => ({ lado, de: de === -1 ? -1 : 1, nota: longeDaPorta(a)(lado, pontasDaParede(a, lado)[de === -1 ? 0 : 1]) + a.s.sorte() * 0.3 })))
  lugares.sort((p, q) => q.nota - p.nota)
  for (const { tipo, quantas, minimo } of jeitos) {
    const id = deFileira ? b.variante.principal : idDo(b, tipo, 'barris')
    for (const { lado, de } of lugares) {
      // O eixo do barril perpendicular à parede: as costas do desenho a um quarto de volta dela (uma cabeça na parede, a
      // outra, a da torneira, para a adega; o teste confere as duas pontas).
      const costas = tipo === CAVALETE ? LADOS[(LADOS.indexOf(OPOSTO[lado]) + 3) % 4] : lado
      const linha = fileira(a, id, tipo, lado, { de: de === -1 ? -1 : 1, quantas, frente: b.boca, costas, cabe: () => true })
      if (linha.length >= minimo) return linha.map((p) => p.col)
      desfazerTodas(
        a,
        linha.map((p) => p.col),
      )
    }
  }
  return null
}

/** A: o porão pobre. */
function porao(a: Adega, b: BaseDaAdega): Colocada[] | null {
  const foco: Colocada[] = []
  // A-15: a prateleira de potes (a principal da despensa e do porão de raízes é firme).
  const prateleira = (): boolean => {
    for (const tipo of prateleirasDa(b)) {
      const id = idDo(b, tipo, 'prateleiras')
      const posta = encostar(a, id, tipo, { frente: b.boca, firme: id === b.variante.principal, nota: longeDaPorta(a) })
      if (posta === null) continue
      if (id === b.variante.principal) foco.push(posta.col)
      return true
    }
    return false
  }
  // Os barris primeiro; se a prateleira principal (a da despensa e do porão de raízes) fica sem parede, ela primeiro:
  // no porão de 4x3 com 2 portas, cada ordem serve a umas portas e tranca as outras.
  const daPrincipal = prateleirasDa(b).some((t) => idDo(b, t, 'prateleiras') === b.variante.principal)
  const marca = marcar(a)
  let feito = false
  for (const prateleiraPrimeiro of daPrincipal ? [false, true] : [false]) {
    voltarA(a, marca)
    foco.length = 0
    if (prateleiraPrimeiro && !prateleira()) continue
    const barris = barrisDoPorao(a, b)
    if (barris === null) continue
    foco.push(...barris)
    if (prateleiraPrimeiro || prateleira() || !daPrincipal) {
      feito = true
      break
    }
  }
  if (!feito) return null
  // A-12 e A-15: o monte do canto.
  monteNoCanto(a, { pecas: MONTE[b.epoca].map((tipo) => ({ peca: idDo(b, tipo, 'monte'), tipo })), frente: FRENTE_SOLTA, nota: longeDaPorta(a), cabe: () => cabeMais(a) })
  // A-8: a escada de mão num canto, com o pé livre.
  if (b.op.escada !== false && cabeMais(a)) encostar(a, idDo(b, ESCADA, 'escada'), ESCADA, { frente: b.pe, canto: true, nota: juntoDoResto(a) })
  return foco
}

/** O meio da parede `lado` e os lugares em volta dele, de quarto em quarto de casa (o mais perto do meio primeiro). */
function aosDoMeio(a: Adega, lado: Lado): number[] {
  const [f0, f1] = pontasDaParede(a, lado)
  const meio = (f0 + f1) / 2
  const out: number[] = []
  for (let k = 0; k <= 8; k += 1) out.push(...(k === 0 ? [meio] : [meio - k * 0.25, meio + k * 0.25]))
  return out
}

/** A peça de costas no meio da parede do fundo (o tonel do eixo, A-6; a estante que fecha o fundo, A-9). */
function noMeioDoFundo(a: Adega, peca: string, tipo: TipoMobilia, frente: number, firme: boolean): Colocada | null {
  for (const ao of aosDoMeio(a, 'norte')) {
    const posta = naParedeEm(a, peca, tipo, 'norte', ao, { frente, firme })
    if (posta !== null) return posta.col
  }
  return null
}

/** B: a adega de fileiras. */
function fileiras(a: Adega, b: BaseDaAdega): Colocada[] | null {
  // A-9: no fundo, uma estante ou o tonel; a estante rasa primeiro. O tonel, com 3 casas de fundo no meio do fundo,
  // tranca a frente do primeiro barril de cada fileira na conta a pé (a de 8x7 com 2 portas ficava 1 peça abaixo do
  // piso); ele é a cara da cave rica (C).
  const doFundo = [...prateleirasDa(b), ...tiposDaVariante(b, ['guarda']).filter((t) => t === TONEL)]
  for (const tipo of doFundo) if (noMeioDoFundo(a, idDo(b, tipo, 'fundo'), tipo, tipo === TONEL ? b.boca : b.corredor, false) !== null) break
  // A-1 a A-3: uma fileira em cada lateral, do fundo para a porta, com o corredor livre na frente.
  const id = idDo(b, FILEIRA, 'barris')
  const barris: Colocada[] = []
  for (const lado of laterais(a)) barris.push(...fileira(a, id, FILEIRA, lado, { de: -1, quantas: SEM_LIMITE, frente: b.corredor, cabe: () => cabeMais(a) }).map((p) => p.col))
  return barris.length >= 2 ? barris : null
}

/**
 * B: a mesa pequena (adega.md §2, "opcional"), só quando as paredes acabam abaixo do piso da régua (a de 8x7 com 2
 * portas, cuja faixa toma parede e meia): a mesa de caixote no corredor, a até 1,5 de uma fileira, com 1 casa livre em
 * volta e sem assento (é o apoio da jarra de quem prova do barril).
 */
function mesaDaFileira(a: Adega, b: BaseDaAdega): void {
  if (b.op.mesa === false || postas(a) >= a.piso) return
  const L = a.limite
  const meio = { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }
  const assento = ASSENTO[b.epoca]
  // Com os 2 bancos se ainda faltam peças para o piso e eles cabem; senão, só a mesa.
  const comBancos = postas(a) + PECAS_DA_MESA <= a.teto && postas(a) + 1 < a.piso
  for (const comAssentos of comBancos ? [true, false] : [false]) {
    const posta = mesaDeProvar(a, {
      peca: idDo(b, MESA_DA_FILEIRA, 'mesa'),
      tipos: [MESA_DA_FILEIRA],
      assento: { peca: idDo(b, assento, 'assentos'), tipo: assento },
      comAssentos,
      pares: PARES_DOS_ASSENTOS,
      centros: () => centrosDaMesa(a, [], meio),
      volta: b.volta,
      serve: (m) => ateAlguma(a, m, DEITADOS) <= MESA_DO_BARRIL,
    })
    if (posta !== null) return
  }
}

/** Os centros da mesa de provar: os da lista primeiro, depois a adega inteira de quarto em quarto de casa (o mais perto de `perto`). */
function centrosDaMesa(a: Adega, primeiros: readonly PontoLocal[], perto: PontoLocal): PontoLocal[] {
  const L = a.limite
  const resto: { p: PontoLocal; d: number }[] = []
  for (let x = L.x1 + PASSO_DA_MESA; x < L.x2; x += PASSO_DA_MESA) for (let y = L.y1 + PASSO_DA_MESA; y < L.y2; y += PASSO_DA_MESA) resto.push({ p: { x, y }, d: Math.hypot(x - perto.x, y - perto.y) })
  resto.sort((p, q) => p.d - q.d)
  return [...primeiros, ...resto.map((r) => r.p)]
}

/** C: a cave abobadada rica. */
function caveRica(a: Adega, b: BaseDaAdega): Colocada[] | null {
  // A-6: o tonel grande de costas no meio do fundo, de frente para quem entra.
  const tonel = noMeioDoFundo(a, idDo(b, TONEL, 'tonel'), TONEL, b.boca, false)
  if (tonel === null) return null
  const foco: Colocada[] = [tonel]
  // A-7: a mesa de provar diante do tonel, a até 1,5 dele, com os 2 bancos dos lados e a volta livre (a do lado do tonel
  // também: a beira da mesa a mais de 1 casa dele).
  if (b.op.mesa !== false) {
    const r = a.pegadas.get(tonel)
    if (r === undefined) return null
    const meio = (r.x1 + r.x2) / 2
    const diante = (_w: number, h: number): PontoLocal[] => {
      const out: PontoLocal[] = []
      for (const beira of BEIRAS_DIANTE_DO_TONEL) for (const dx of DESVIOS_DIANTE_DO_TONEL) out.push({ x: meio + dx, y: r.y2 + b.volta + beira + h / 2 })
      return out
    }
    const centros = (w: number, h: number): PontoLocal[] => centrosDaMesa(a, diante(w, h), { x: meio, y: r.y2 + MESA_DO_BARRIL + h / 2 })
    const mesa = mesaDaAdega(a, b, MESAS_DA_CAVE, centros, [...PARES_DOS_ASSENTOS].reverse(), (m) => ateAlguma(a, m, DEITADOS) <= MESA_DO_BARRIL)
    if (mesa === null) return null
    foco.push(...mesa)
  }
  // As fileiras dos lados (A-6, A07, F07), com a boca livre.
  const id = idDo(b, FILEIRA, 'barris')
  for (const lado of laterais(a)) fileira(a, id, FILEIRA, lado, { de: -1, quantas: SEM_LIMITE, frente: b.boca, cabe: () => cabeMais(a) })
  // A-14: a casa de fazer: a tina com o cesto num canto, na cave grande.
  if (b.op.tina !== false && b.casas >= CASAS_DA_TINA)
    monteNoCanto(a, { pecas: [TINA, CESTO].map((tipo) => ({ peca: idDo(b, tipo, 'tina'), tipo })), frente: FRENTE_SOLTA, nota: longeDaPorta(a), cabe: () => cabeMais(a) })
  return foco
}

/** A mesa de provar da variante (a mesa e os assentos dela, A-7); os assentos só se a mesa e eles cabem na régua. */
function mesaDaAdega(a: Adega, b: BaseDaAdega, tipos: readonly TipoMobilia[], centros: (w: number, h: number) => readonly PontoLocal[], pares: readonly (readonly [Lado, Lado])[], serve: (r: Ret) => boolean): Colocada[] | null {
  const assento = ASSENTO[b.epoca]
  return mesaDeProvar(a, {
    peca: idDo(b, tipos[0], 'prova'),
    tipos,
    assento: { peca: idDo(b, assento, 'assentos'), tipo: assento },
    comAssentos: postas(a) + PECAS_DA_MESA <= a.teto,
    pares,
    centros,
    volta: b.volta,
    serve,
  })
}

/** D: a adega de garrafas e a sala de provar. */
function garrafas(a: Adega, b: BaseDaAdega): Colocada[] | null {
  // A-11: as garrafeiras de costas no fundo e numa lateral (o foco), uma por parede.
  const id = idDo(b, GARRAFEIRA, 'garrafeiras')
  const foco: Colocada[] = []
  for (const lado of ['norte', ...laterais(a)] satisfies Lado[]) {
    if (foco.length >= GARRAFEIRAS_DO_FOCO) break
    const de = a.s.sorte() < 0.5 ? -1 : 1
    foco.push(...fileira(a, id, GARRAFEIRA, lado, { de, quantas: 1, frente: b.boca, cabe: () => true }).map((p) => p.col))
  }
  if (foco.length < GARRAFEIRAS_DO_FOCO) return null
  // A-7: a mesa de provar no centro (F04), a de seis na sala grande; o centro a até 0,5 do da adega.
  if (b.op.mesa !== false) {
    const L = a.limite
    const centro = { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }
    const perto: PontoLocal[] = []
    for (let dx = -MESA_NO_CENTRO; dx <= MESA_NO_CENTRO + 1e-9; dx += PASSO_DA_MESA)
      for (let dy = -MESA_NO_CENTRO; dy <= MESA_NO_CENTRO + 1e-9; dy += PASSO_DA_MESA) if (Math.hypot(dx, dy) <= MESA_NO_CENTRO + 1e-9) perto.push({ x: centro.x + dx, y: centro.y + dy })
    perto.sort((p, q) => Math.hypot(p.x - centro.x, p.y - centro.y) - Math.hypot(q.x - centro.x, q.y - centro.y))
    const mesa = mesaDaAdega(a, b, MESAS_DA_SALA_DE_PROVAR, () => perto, PARES_DOS_ASSENTOS, () => true)
    if (mesa === null) return null
    foco.push(...mesa)
  }
  // Os barris de enfeite de costas numa parede (F09, F04; na D1 são a principal: firmes).
  const barris = idDo(b, FILEIRA, 'barris')
  const firme = barris === b.variante.principal
  const posta = encostar(a, barris, FILEIRA, { frente: b.boca, firme, nota: longeDaPorta(a) })
  if (posta !== null && firme) foco.push(posta.col)
  if (posta === null && firme) return null
  // O aparador-balcão de costas numa parede (F04) e o monte do canto: o barril em pé e as caixas (A-12).
  if (cabeMais(a)) encostar(a, idDo(b, APARADOR, 'aparador'), APARADOR, { frente: b.boca, nota: longeDaPorta(a) })
  const doMonte: readonly TipoMobilia[] = [BARRIL, 'caixa']
  monteNoCanto(a, { pecas: doMonte.map((tipo) => ({ peca: idDo(b, tipo, 'monte'), tipo })), frente: FRENTE_SOLTA, nota: longeDaPorta(a), cabe: () => cabeMais(a) })
  return foco
}

/** A régua: o que cada arrumação põe de costas nas paredes, longe da porta, até o alvo. */
function completar(a: Adega, b: BaseDaAdega): void {
  const daArrumacao: Readonly<Record<ArrumacaoDaAdega, readonly TipoMobilia[]>> = {
    porao: [...prateleirasDa(b), ...estoqueDa(b)],
    fileiras: [FILEIRA, BARRIL, ...prateleirasDa(b), 'caixa', CESTO],
    caveRica: [FILEIRA, BARRIL, 'caixa'],
    garrafas: [GARRAFEIRA, 'caixa', BARRIL],
  }
  const tipos = daArrumacao[b.arrumacao]
  // B: o barril deitado a mais também deixa o corredor; o barril, a garrafeira, a prateleira e o gancho, a boca.
  const frenteDo = (tipo: TipoMobilia): number => (tipo === FILEIRA && b.arrumacao === 'fileiras' ? b.corredor : DE_BOCA_LIVRE.has(tipo) || prateleirasDa(b).includes(tipo) ? b.boca : FRENTE_SOLTA)
  const naParede: Posta[] = []
  const nota = b.arrumacao === 'porao' ? juntoDoResto(a) : longeDaPorta(a)
  for (let volta = 0; volta < VOLTAS_DA_REGUA && cabeMais(a); volta += 1) {
    let pos: Posta | null = null
    for (let k = 0; k < tipos.length && pos === null; k += 1) {
      const tipo = tipos[(k + volta) % tipos.length]
      pos = encostar(a, idDo(b, tipo, tipo === FILEIRA ? 'barris' : 'estoque'), tipo, { frente: frenteDo(tipo), nota })
    }
    if (pos === null) break
    naParede.push(pos)
  }
  if (postas(a) >= a.piso) return
  // Abaixo do piso (a adega de 2 portas, cuja faixa toma paredes inteiras): a escada de mão num canto, com o pé livre
  // (A-8), e o miúdo amontoado junto do que já está na parede (A-12), até o piso.
  if (b.op.escada !== false && !a.s.e.colocadas.some((c) => c.tipo === ESCADA)) encostar(a, idDo(b, ESCADA, 'escada'), ESCADA, { frente: b.pe, canto: true })
  for (const ref of naParede) {
    for (const tipo of MIUDO) {
      if (postas(a) >= a.piso) return
      colarAoLado(a, idDo(b, tipo, 'estoque'), tipo, ref, COLA, FRENTE_SOLTA)
    }
  }
}
