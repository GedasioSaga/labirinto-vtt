import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import { medidaNaParede } from './baseDaSala'
import type { Colocada, PecaPosta } from './colocacao'
import { ALVO_DA_LOJA, COFRE_DA_PORTA, CORREDOR_DA_GONDOLA, DENSIDADE_DA_LOJA, type FaixaDaLoja, type OpcoesDaLoja, PASSAGEM_DO_CLIENTE } from './ganchosDaLoja'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDaLoja, VarianteDoInterior } from './modelos'
import { desfazerTodas, gondolas, type LinhaPosta, linhaDoBalcao, type Loja, lugarDaLinha, meiosDasPortas, naPonta, paraDentro, prateleiraAtrasDoModulo } from './pecasDaLoja'
import { encostar, type EncostoDoBanheiro } from './pecasDoBanheiro'
import {
  balcoesDaLinha, banquetaNaFrente, comBanquetaEEscrivaninha, comGaveteiro, comOsDeCimaDaLoja, ESCRIVANINHA, estoqueComImagem, EXPOSITOR, filaDoFundo, GAVETEIRO, GELADEIRAS_DE_VIDRO,
  gondolasDeImagem, lateraisComImagem, naPontaFechada, pontaDaVitrine, pontasDaFila, type QualLoja, REFRIGERADAS,
} from './lote2DaLoja'
import { alvoDaQuantidade } from './quantidade'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA LOJA (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da parede";
 * "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). Na loja retangular, a loja sai por
 * uma das 4 arrumações típicas de `docs/design/referencias-casas/loja.md` §2, com as regras L-1 a L-16 da §4 e a
 * densidade da §6:
 *   - A `janela` (medieval pobre, a loja de até 16 casas): o balcão é o peitoril da fachada, com a frente na parede da
 *     porta (L-13); o lojista atrás dele, dentro; as prateleiras e o estoque nas outras paredes;
 *   - B `armazem` (medieval médio e moderno pobre): o balcão comprido PARALELO à parede de trás, com a faixa do dono
 *     entre os dois e as prateleiras de costas nela (L-1, L-2, L-3); a passagem do cliente na frente (L-4); o barril ou
 *     os sacos colados na ponta fechada (L-11);
 *   - C `rica` (o rico): a mesma linha, a parede de trás vestida e as laterais de estante (L-16), o cofre longe da porta
 *     (L-8), o assento do cliente encostado (L-12);
 *   - D `autosservico` (moderno médio): o caixa numa lateral, com a porta na frente dele e o lojista atrás; as geladeiras
 *     em fila na parede do fundo; as gôndolas de 2 faces em colunas, com corredor e longe da frente do caixa (L-5).
 * O ACHADO do loja.md §6: o arranjo de antes (`modelos/comercio.ts`) põe o balcão na parede perto da porta, com o dono
 * do lado da porta; a referência pede o contrário. O `comercio.ts` fica como está (a Casa inteira e os mapas salvos o
 * usam); a arrumação nova roda antes dele no `arranjar`. O balcão e o lojista são FIRMES (o foco): a linha que não fica
 * de pé no mundo troca de lugar até 3 vezes (`VOLTAS_DO_FOCO`). O que a referência pede e o catálogo não tem fica em
 * `ganchosDaLoja.ts`. Sem lugar em nenhum fundo, `null`: o arranjo peça a peça de sempre.
 */

/** A loja em que a arrumação vale: lado menor, área máxima (a livraria ideal, 9x7, com folga) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 80
const SALA_NA_CAIXA = 0.85
/** O bloco leve (`Sala.toca`, a lição do quarto) e o quanto a 2ª rodada deixa a pegada entrar na faixa (a da cozinha). */
const TOCA_DA_LOJA = 0.4
const ENTRA_NA_FAIXA = 0.12
/** A 1ª tentativa e as 3 trocas de lugar da linha do balcão que não fica de pé no mundo. */
const VOLTAS_DO_FOCO = 4
/** A peça de parede só entra com esta passagem livre na frente (a lição do quarto). */
const FRENTE_SOLTA = 0.5
/** A loja de janela (A) só até este tamanho (loja.md §2: de 2x3 a 3x4; a 4x4 é a menor da §6). */
const CASAS_DA_JANELA = 16
/** Quantos módulos de balcão, no máximo (B: 2 a 4 casas de balcão na referência, H1 e L42 até 6). */
const MODULOS_MAXIMOS = 3
/** A fileira da prateleira, a da faixa e o balcão (0,05 + 0,6) somam isto antes da passagem do cliente. */
const ANTES_DA_PASSAGEM = 2.65
/** L-4 e L-5: a frente do caixa do autosserviço fica livre por isto (a gôndola a 2 casas ou mais, L-5). */
const FRENTE_DO_CAIXA = 2.05
/** O fundo da geladeira, que a faixa livre da frente dela soma até a fileira das gôndolas. */
const FUNDO_DA_GELADEIRA = 0.75
/** A nota: a linha (o balcão e o lojista) pesa mais que a prateleira de trás, e ela mais que a régua. */
const NOTA_DA_LINHA = 15
const NOTA_DA_PRATELEIRA = 3
const NOTA_DA_REGUA = 3

/** Volta curta (a): a linha da média tem 1 módulo a menos a partir deste tanto; o peso de ficar perto do lugar pedido. */
const MODULOS_DA_MEDIA = 3
const PESO_DO_MEIO_DA_LINHA = 0.6
/** Volta curta (b): a loja grande ganha peças na frente do balcão (a mostra), até tantas. */
const CASAS_DA_MOSTRA = 40
const PECAS_DA_MOSTRA = 2
/** Volta curta (c): as geladeiras do autosserviço deixam lugar para tantas gôndolas na régua. */
const LUGAR_DAS_GONDOLAS = 2

/** O lojista: a banqueta no medieval, a cadeira giratória no moderno (a volta 1 do conselho da V2). */
const LOJISTA: Readonly<Record<Epoca, TipoMobilia>> = { medieval: 'banqueta', moderno: 'cadeiraGiratoria' }
const BALCAO: TipoMobilia = 'balcao'
const COFRE: TipoMobilia = 'cofre'
const GELADEIRA: TipoMobilia = 'geladeira'
const GONDOLA: TipoMobilia = 'prateleiraDeDeposito'
/** A prateleira da parede de cada época, quando a variante não diz a dela (a do rico vem antes). */
const PRATELEIRAS: Readonly<Record<Epoca, readonly TipoMobilia[]>> = {
  medieval: ['prateleiraDeDeposito', 'prateleiraDePotes', 'prateleiraDeFrascos'],
  moderno: ['prateleiraDeDeposito', 'armarioDeFerro', 'prateleiraDeFrascos'],
}
const PRATELEIRA_RICA: Readonly<Record<Epoca, TipoMobilia>> = { medieval: 'estanteDePocoes', moderno: 'armarioDeFerro' }
/** O estoque de chão (L-9, L-11): colado na ponta do balcão ou numa parede. */
const ESTOQUE: Readonly<Record<Epoca, readonly TipoMobilia[]>> = {
  medieval: ['barril', 'sacosDeGrao', 'cestoDeVime', 'caixa'],
  moderno: ['caixa', 'pilhaDeCaixas'],
}
/** O assento do cliente (L-12), quando a variante não tem o dela. */
const ESPERA: Readonly<Record<Epoca, TipoMobilia>> = { medieval: 'bancoCorrido', moderno: 'cadeira' }
const LATERAIS: readonly Lado[] = ['oeste', 'leste']
const DO_LOJISTA: ReadonlySet<TipoMobilia> = new Set(['banqueta', 'cadeiraGiratoria'])

/** A peça conta na régua: barra o passo. */
const contaNaRegua = (tipo: TipoMobilia): boolean => !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)

/** A arrumação da época e da riqueza (loja.md §2). */
function daCena(epoca: Epoca, padrao: PadraoDaZona, casas: number, janela: boolean): ArrumacaoDaLoja {
  if (epoca === 'moderno') return padrao === 'pobre' ? 'armazem' : padrao === 'medio' ? 'autosservico' : 'rica'
  if (padrao === 'pobre') return janela && casas <= CASAS_DA_JANELA ? 'janela' : 'armazem'
  return padrao === 'medio' ? 'armazem' : 'rica'
}

/**
 * As arrumações que a loja tenta, na ordem: a da cena, se a variante a aceita; depois as outras que ela aceita (a
 * livraria só é `rica`, a conveniência só `autosservico`). A janela só na loja pequena medieval; o autosserviço só no moderno.
 */
export function arrumacoesDaLoja(epoca: Epoca, padrao: PadraoDaZona, aceita: readonly ArrumacaoDaLoja[], casas: number, janela = true): ArrumacaoDaLoja[] {
  const serve = (a: ArrumacaoDaLoja): boolean => (a !== 'janela' || (janela && epoca === 'medieval' && casas <= CASAS_DA_JANELA)) && (a !== 'autosservico' || epoca === 'moderno')
  const primeira = daCena(epoca, padrao, casas, janela)
  return [...(aceita.includes(primeira) ? [primeira] : []), ...aceita.filter((a) => a !== primeira)].filter(serve)
}

const naFaixa = (f: FaixaDaLoja, v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? f.padrao : Math.min(f.max, Math.max(f.min, v)))

export interface OpcoesDaArrumacaoDaLoja {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a loja nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly loja?: OpcoesDaLoja
}

/** O que não muda entre um fundo e outro. */
interface BaseDaLoja {
  readonly tocaNaReserva?: number
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDaLoja
  readonly reservada: Uint8Array
  /** Quantas casas além do arco a frente da porta guarda (1; na 2ª rodada, 0). */
  readonly alem: number
  readonly sorte: () => number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly passagem: number
  readonly corredor: number
  readonly op: OpcoesDaLoja
  /** Os objetos de imagem (3ª volta, `lote2DaLoja.ts`); `null` = desligados (a loja de antes, byte a byte). */
  readonly imagem: QualLoja | null
}

/** A melhor tentativa até aqui (começa vazia; tipada para o `tsc` não a estreitar a `never`). */
type Melhor = { nota: number; arranjo: Arranjo } | null
const nenhumaAinda = (): Melhor => null

/**
 * A loja na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita (`VarianteDoInterior.arrumacaoDaLoja`).
 * `null` = não vale aqui (desligada, a zona da Casa inteira, a variante sem balcão, a loja pequena demais, grande ou em
 * L, nenhum fundo com o balcão e o lojista): o `arranjar` faz como sempre.
 */
export function arrumarLoja(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaLoja, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const op = o.loja ?? {}
  if (op.ligado === false || grade.divisa !== undefined || !variante.pecas.some((p) => p.candidatos.some((c) => c.tipo === BALCAO))) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const casas = t.largura * t.altura
  const ordem = arrumacoesDaLoja(o.epoca, o.padrao, variante.arrumacaoDaLoja ?? [], casas, op.janela !== false)
  const porta = portaPrincipal(grade)
  if (ordem.length === 0 || porta === undefined) return null
  const daPorta = ladoDaPorta(grade, porta.ancora)
  const d = DENSIDADE_DA_LOJA[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_LOJA, op.alvo)
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, 2, Math.min(teto, Math.round((alvoPedido * casas) / 100))), teto }, o.quantidade)
  for (const arrumacao of ordem) {
    const base: BaseDaLoja = {
      grade, variante, arrumacao, reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, alvo, piso, teto, op,
      passagem: naFaixa(PASSAGEM_DO_CLIENTE, op.passagem), corredor: naFaixa(CORREDOR_DA_GONDOLA, op.corredor),
      imagem: op.objetosDeImagem === false ? null : { arrumacao, epoca: o.epoca, padrao: o.padrao, variante: variante.id },
    }
    const fundos = fundosDa(base, daPorta, t.largura, t.altura)
    const bom = NOTA_DA_LINHA + (arrumacao === 'armazem' || arrumacao === 'rica' ? NOTA_DA_PRATELEIRA : 0) + NOTA_DA_REGUA
    // L-20 a L-22 (polimento B): a balança, o fatiador e a vara entram depois da nota, no arranjo escolhido.
    const pronto = (a: Arranjo): Arranjo => (base.imagem === null ? a : { ...a, pecas: comOsDeCimaDaLoja(grade, a.pecas, arrumacao, o.epoca) })
    let melhor = nenhumaAinda()
    // A 2ª rodada, só quando nenhum fundo fechou: só o arco da porta, e a pegada pode passar da face para a casa da faixa.
    // A faixa das portas (a frente e o caminho entre elas) fica sempre guardada (o teste 1 de `arranjo.test.ts`): a loja
    // em que ela corta toda linha de balcão fica com o peça a peça (o LIMITE CONHECIDO 3 de `arrumacaoLoja.test.ts`).
    for (const b of [base, { ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA }]) {
      for (const fundo of fundos) {
        const feito = noFundo(b, fundo)
        if (feito !== null && (melhor === null || feito.nota > melhor.nota)) melhor = feito
      }
      if (melhor !== null && melhor.nota >= bom) return pronto(melhor.arranjo)
    }
    if (melhor !== null) return pronto(melhor.arranjo)
  }
  return null
}

/** Os fundos (o norte do quadro local): na janela, a fachada embaixo; nas outras, a parede oposta à porta e a mais funda primeiro. */
function fundosDa(b: BaseDaLoja, daPorta: Lado | undefined, largura: number, altura: number): Lado[] {
  if (b.arrumacao === 'janela') return daPorta === undefined ? [] : [OPOSTO[daPorta]]
  const fundura = (l: Lado): number => (l === 'norte' || l === 'sul' ? altura : largura)
  return LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + fundura(l) * 0.1 + b.sorte() * 0.3 }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
}

/** A loja com o norte local na parede `fundo`; a linha do balcão que não fica de pé no mundo troca de lugar. */
function noFundo(b: BaseDaLoja, fundo: Lado): { nota: number; arranjo: Arranjo } | null {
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
const idDo = (b: BaseDaLoja, tipo: TipoMobilia, senao: string): string => idDaPeca(b.variante, tipo, senao)

/** As peças postas que contam na régua. */
const postas = (l: Loja): number => l.s.e.colocadas.filter((c) => contaNaRegua(c.tipo)).length
const cabeMais = (l: Loja): boolean => postas(l) < Math.min(l.alvo, l.teto)

function tentarNoFundo(b: BaseDaLoja, fundo: Lado, fora: ReadonlySet<string>): { nota: number; arranjo: Arranjo | null; lugares: readonly string[] } {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const l: Loja = {
    s,
    epoca: b.epoca,
    padrao: b.padrao,
    nomes: { foco: 'balcao', assento: 'lojista', poltrona: () => 'espera', tapete: null },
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
    toca: TOCA_DA_LOJA,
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
  const foco = montar(l, b)
  if (foco === null) return { nota: -1, arranjo: null, lugares: [] }
  const atras = completar(l, b, foco.linha)
  // O balcão e o lojista não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, a linha troca de lugar.
  const firmes = new Set([...foco.linha.modulos.map((m) => m.col), foco.lojista].map(chave))
  const firme = (p: PecaPosta): boolean => firmes.has(chave(p))
  const final = noMundo(s)
  const falhou = { nota: -1, arranjo: null, lugares: [lugarDaLinha(foco.linha)] }
  if (final.recusadas.some(firme)) return falhou
  const pecas = chegaNoMundo(b.grade, final.pecas, firme)
  if (pecas === null) return falhou
  const n = pecas.filter((p) => contaNaRegua(p.tipo)).length
  const nota = NOTA_DA_LINHA + (atras ? NOTA_DA_PRATELEIRA : 0) + (n >= b.piso ? 2 : 0) + (n <= b.teto ? 1 : 0) + n / 100 + notaDoCaixa(l, b, foco.linha)
  return { nota, arranjo: { pecas, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, lugares: [] }
}

/**
 * O caixa da D a até `CAIXA_PERTO` da porta vale `NOTA_DO_CAIXA_PERTO` (só com os objetos de imagem: a gôndola de 1 peça
 * mudou a conta de peças de cada fundo, e o fundo com o caixa longe ganhava pelo `n / 100`; a loja de antes fica igual).
 */
const CAIXA_PERTO = 2
const NOTA_DO_CAIXA_PERTO = 0.05
function notaDoCaixa(l: Loja, b: BaseDaLoja, linha: LinhaPosta): number {
  if (b.imagem === null || b.arrumacao !== 'autosservico') return 0
  const perto = linha.modulos.some(({ ret: r }) =>
    [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y1 }, { x: r.x1, y: r.y2 }, { x: r.x2, y: r.y2 }].some((p) => ateAPorta(l, p) <= CAIXA_PERTO),
  )
  return perto ? NOTA_DO_CAIXA_PERTO : 0
}

/** O ponto local da parede `lado` em `ao` (na face). */
function naParede(l: Loja, lado: Lado, ao: number): { x: number; y: number } {
  const L = l.limite
  return lado === 'norte' ? { x: ao, y: L.y1 } : lado === 'sul' ? { x: ao, y: L.y2 } : lado === 'oeste' ? { x: L.x1, y: ao } : { x: L.x2, y: ao }
}

/** A distância do ponto local à porta mais perto (à linha dela). */
function ateAPorta(l: Loja, p: { readonly x: number; readonly y: number }): number {
  let menor = Number.POSITIVE_INFINITY
  for (const d of l.portas) {
    const dx = d.ate.x - d.de.x
    const dy = d.ate.y - d.de.y
    const t = Math.max(0, Math.min(1, ((p.x - d.de.x) * dx + (p.y - d.de.y) * dy) / (dx * dx + dy * dy || 1)))
    menor = Math.min(menor, Math.hypot(p.x - d.de.x - t * dx, p.y - d.de.y - t * dy))
  }
  return menor
}

/** A linha do balcão e o lojista de cada arrumação (o foco firme); `null` = sem lugar neste fundo. */
function montar(l: Loja, b: BaseDaLoja): { linha: LinhaPosta; lojista: Colocada } | null {
  const s = l.s
  const lojista = { peca: idDo(b, LOJISTA[b.epoca], 'lojista'), tipo: LOJISTA[b.epoca] }
  // L-1 e L-15 do lote: o balcão-vitrine na C moderna e a tábua na janela, com o id do balcão.
  const deImagem = b.imagem === null ? null : balcoesDaLinha(b.imagem)
  const balcao = { peca: idDo(b, BALCAO, 'balcao'), tipo: deImagem?.tipos[0] ?? BALCAO, ...(deImagem === null ? {} : { tipos: deImagem.tipos, naFachada: deImagem.naFachada }) }
  const fundura = s.v2 - s.v1 + 1
  const largura = s.u2 - s.u1 + 1
  // L-1 a L-4: a fileira da prateleira e a da faixa, se a passagem inteira ainda cabe; senão, só a da faixa (a loja rasa).
  const fileiras = fundura - 2 * s.face - ANTES_DA_PASSAGEM >= b.passagem ? 2 : 1
  const pertoDaPorta = (lado: Lado, meio: number): number => ateAPorta(l, naParede(l, lado, meio))
  const pedidos: { lado: Lado; janela: boolean; fileiras: number; modulos: number; portinhola: 'perto' | 'longe' }[] = []
  if (b.arrumacao === 'janela') pedidos.push({ lado: 'sul', janela: true, fileiras: 1, modulos: 1, portinhola: 'perto' })
  else if (b.arrumacao === 'autosservico') {
    // O caixa na lateral mais perto da porta que ainda a deixa na frente dele (`linhaDoBalcao` confere).
    const lados = LATERAIS.map((lado) => ({ lado, perto: Math.min(...meiosDasPortas(l).map((m) => paraDentro(l, lado, m))) })).sort((p, q) => p.perto - q.perto)
    for (const { lado } of lados) pedidos.push({ lado, janela: false, fileiras: 1, modulos: 1, portinhola: 'longe' })
  } else {
    // Volta curta (a): a linha muda com a riqueza (a A, a B e a C saíam iguais na mesma semente): a rica com todos os
    // módulos que cabem, no meio; a média com 1 a menos a partir de 3, a pobre com 1 só, as duas num terço da parede.
    const cabem = Math.max(1, Math.min(MODULOS_MAXIMOS, Math.floor((largura - 2) / 2)))
    const modulos = b.padrao === 'rico' ? cabem : b.padrao === 'medio' && cabem >= MODULOS_DA_MEDIA ? cabem - 1 : 1
    pedidos.push({ lado: 'norte', janela: false, fileiras, modulos, portinhola: 'perto' })
    if (modulos < cabem) pedidos.push({ lado: 'norte', janela: false, fileiras, modulos: cabem, portinhola: 'perto' })
  }
  // A pobre e a média num terço da parede (o lado pela semente); a rica no meio. Pôr a média do lado oposto ao da pobre
  // baixava as linhas iguais de 512 para 224, mas tirava a prateleira de trás de 1 balcão a mais na loja rasa (a catraca
  // `rasa` do 1º `it`); ficou de fora.
  const terco = (s.u2 + 1 - s.u1) / 6
  const alvoDaLinha = (s.u1 + s.u2 + 1) / 2 + (b.padrao === 'rico' ? 0 : (s.sorte() < 0.5 ? -1 : 1) * terco)
  for (const p of pedidos) {
    const feito = linhaDoBalcao(l, {
      lado: p.lado,
      fileiras: p.fileiras,
      modulos: p.modulos,
      janela: p.janela,
      // O caixa do autosserviço fica junto da porta; o balcão das outras, mais para o meio da parede.
      nota: (meio) => (b.arrumacao === 'autosservico' ? -pertoDaPorta(p.lado, meio) : -PESO_DO_MEIO_DA_LINHA * Math.abs(meio - alvoDaLinha)),
      // A portinhola do lado da porta (no caixa, do outro: o dono entra pela loja).
      aberta: (de, ate) => {
        const perto = pertoDaPorta(p.lado, de) <= pertoDaPorta(p.lado, ate) ? -1 : 1
        return p.portinhola === 'perto' ? perto : perto === -1 ? 1 : -1
      },
      passagem: b.arrumacao === 'autosservico' ? Math.max(b.passagem, FRENTE_DO_CAIXA) : b.passagem,
      balcao,
      lojista,
    })
    if (feito !== null) return feito
  }
  return null
}

/** Os tipos da variante para um papel (na época e na riqueza), fora do meio da loja. */
function tiposDaVariante(b: BaseDaLoja, papeis: readonly string[]): TipoMobilia[] {
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === b.epoca) && (c.padroes === undefined || c.padroes.includes(b.padrao))
  const out: TipoMobilia[] = []
  for (const p of b.variante.pecas)
    if (papeis.includes(p.papel) && p.onde.em !== 'meio' && serve(p)) for (const c of p.candidatos) if (serve(c) && !out.includes(c.tipo)) out.push(c.tipo)
  return out
}

/** As prateleiras de parede da loja: as da variante, depois as da época (a do rico primeiro). */
function prateleirasDa(b: BaseDaLoja): TipoMobilia[] {
  const da = tiposDaVariante(b, ['estante', 'armario']).filter((t) => t !== GELADEIRA && t !== 'guardaRoupa')
  const epoca = [...(b.padrao === 'rico' ? [PRATELEIRA_RICA[b.epoca]] : []), ...PRATELEIRAS[b.epoca]]
  return [...da, ...epoca.filter((t) => !da.includes(t))]
}

/** O estoque de chão: o da variante (fora o cofre), depois o da época. */
function estoqueDa(b: BaseDaLoja): TipoMobilia[] {
  const da = tiposDaVariante(b, ['guarda']).filter((t) => t !== COFRE && t !== 'aljavasEFlechas')
  const tipos = [...da, ...ESTOQUE[b.epoca].filter((t) => !da.includes(t))]
  // L-11 do lote: os engradados à frente na B moderna.
  return b.imagem === null ? tipos : estoqueComImagem(b.imagem, tipos)
}

/** As prateleiras das laterais da rica (L-3 do lote: o armário-vitrine à frente na moderna). */
const lateraisDa = (b: BaseDaLoja): TipoMobilia[] => (b.imagem === null ? prateleirasDa(b) : lateraisComImagem(b.imagem, prateleirasDa(b)))

/** Põe o primeiro tipo que cabe encostado numa parede; devolve se pôs. */
function umDe(l: Loja, b: BaseDaLoja, tipos: readonly TipoMobilia[], senao: string, o: EncostoDoBanheiro): boolean {
  for (const tipo of tipos) {
    if (!cabeMais(l)) return false
    if (encostar(l, idDo(b, tipo, senao), tipo, o) !== null) return true
  }
  return false
}

/** Como `umDe`, mas até o teto da régua (não o alvo). */
function umDeAteOTeto(l: Loja, b: BaseDaLoja, tipos: readonly TipoMobilia[], senao: string, o: EncostoDoBanheiro): boolean {
  for (const tipo of tipos) {
    if (postas(l) >= l.teto) return false
    if (encostar(l, idDo(b, tipo, senao), tipo, o) !== null) return true
  }
  return false
}

/**
 * Volta curta (b): a mostra da loja grande, até `PECAS_DA_MOSTRA` peças de estoque ou prateleira de costas nas laterais
 * e na fachada, do lado do cliente (além da passagem na frente do balcão), até o teto.
 */
function mostra(l: Loja, b: BaseDaLoja, linha: LinhaPosta): void {
  const alem = linha.doCliente + b.passagem
  const tipos = [...estoqueDa(b), ...prateleirasDa(b)]
  for (let k = 0; k < PECAS_DA_MOSTRA; k += 1) {
    const naFrente = (lado: Lado, ao: number): number => (lado === 'sul' || ao - l.limite.y1 > alem ? 1 : -1)
    if (!umDeAteOTeto(l, b, tipos, 'estoque', { frente: FRENTE_SOLTA, lados: [...LATERAIS, 'sul'], nota: (lado, ao) => 2 * naFrente(lado, ao) + 0.1 * ateAPorta(l, naParede(l, lado, ao)) })) return
  }
}

/** O que vem depois da linha, por arrumação, e a régua; devolve se a parede de trás ganhou prateleira (L-3). */
function completar(l: Loja, b: BaseDaLoja, linha: LinhaPosta): boolean {
  let atras = false
  const longeDaPorta = (lado: Lado, ao: number): number => 0.2 * ateAPorta(l, naParede(l, lado, ao))
  if (b.arrumacao === 'armazem' || b.arrumacao === 'rica') {
    // L-2 do lote: a ponta do balcão-vitrine na ponta fechada, antes do resto (ela é o fim do balcão), até o teto.
    // L-2 e L-13 do lote: a ponta do balcão-vitrine e o almofariz na ponta fechada, ANTES de tudo, até o teto (são o
    // fim do balcão). Medido em 21/12/2026: postos depois das laterais, a rica sem as 2 estantes caía só de 444 a 394, o
    // armário-vitrine subia de 302 a 765 de 891, mas a ponta caía de 891 a 59 e o almofariz de 871 a 35; ficaram antes.
    if (b.imagem !== null && postas(l) < l.teto) pontaDaVitrine(l, linha, 'pontaDoBalcao')
    if (b.imagem !== null) for (const tipo of naPontaFechada(b.imagem, [])) if (postas(l) < l.teto) naPonta(l, linha, idDo(b, tipo, 'estoque'), tipo)
    if (b.op.prateleiraAtras !== false && linha.faixa[0] > FRENTE_SOLTA) atras = prateleirasAtras(l, b, linha)
    // Volta curta (a): a rica veste as duas laterais com estante antes de tudo (o alvo da régua cortava na 1ª), até o teto.
    if (b.arrumacao === 'rica')
      for (const lado of LATERAIS) if (postas(l) < l.teto) umDeAteOTeto(l, b, lateraisDa(b), 'prateleiras', { frente: FRENTE_SOLTA, lados: [lado], nota: (_lado, ao) => -0.2 * ao })
    // Depois das laterais: antes delas, a escrivaninha tomava uma lateral e a rica sem as 2 estantes foi de 361 a 741.
    if (b.imagem !== null && comBanquetaEEscrivaninha(b.imagem)) noBalcaoDaRica(l, b, linha)
    // Volta curta (b): a loja grande ganha a mostra na frente do balcão, do lado do cliente, até o teto.
    if ((l.s.u2 - l.s.u1 + 1) * (l.s.v2 - l.s.v1 + 1) >= CASAS_DA_MOSTRA) mostra(l, b, linha)
    // L-11: o estoque colado na ponta fechada do balcão.
    for (const tipo of estoqueDa(b)) if (cabeMais(l) && naPonta(l, linha, idDo(b, tipo, 'estoque'), tipo) !== null) break
    // L-8: o cofre no rico (e na variante que o pede), longe da porta.
    if (b.op.cofre !== false && (b.padrao === 'rico' || tiposDaVariante(b, ['guarda']).includes(COFRE)) && cabeMais(l)) cofre(l, b)
    // L-16: as laterais vestidas de estante na rica, do fundo para a porta.
    if (b.arrumacao === 'rica') for (let k = 0; k < 4 && cabeMais(l); k += 1) if (!umDe(l, b, lateraisDa(b), 'prateleiras', { frente: FRENTE_SOLTA, lados: LATERAIS, nota: (_lado, ao) => -0.2 * ao })) break
    // L-12: o assento do cliente encostado, perto da porta, na rica e na variante que tem espera.
    const espera = tiposDaVariante(b, ['assento']).filter((t) => !DO_LOJISTA.has(t))
    if (b.arrumacao === 'rica' || espera.length > 0) umDe(l, b, [...espera, ESPERA[b.epoca]], 'espera', { frente: FRENTE_SOLTA, nota: (lado, ao) => -longeDaPorta(lado, ao) })
  } else if (b.arrumacao === 'autosservico') {
    if (b.imagem === null) autosservico(l, b, linha)
    else autosservicoComImagem(l, b, linha)
  }
  // A régua: prateleira e estoque de costas nas paredes, longe da porta, até o alvo.
  for (let volta = 0; volta < 16 && cabeMais(l); volta += 1) {
    const tipos = volta % 2 === 0 ? [...prateleirasDa(b), ...estoqueDa(b)] : [...estoqueDa(b), ...prateleirasDa(b)]
    if (!umDe(l, b, tipos, volta % 2 === 0 ? 'prateleiras' : 'estoque', { frente: FRENTE_SOLTA, nota: longeDaPorta })) break
  }
  return atras
}

/** L-3: as prateleiras de costas na parede de trás, atrás de cada módulo, do meio da linha para as pontas; devolve se alguma entrou. */
function prateleirasAtras(l: Loja, b: BaseDaLoja, linha: LinhaPosta): boolean {
  const meio = (linha.de + linha.ate) / 2
  // As mais compridas primeiro: a de 2 casas cobre o módulo inteiro.
  const pecas = prateleirasDa(b)
    .sort((p, q) => medidaNaParede(l, q, linha.lado).comprido - medidaNaParede(l, p, linha.lado).comprido)
    .map((tipo) => ({ peca: idDo(b, tipo, 'prateleiras'), tipo }))
  const modulos = [...linha.modulos].sort((p, q) => Math.abs(p.ao - meio) - Math.abs(q.ao - meio))
  // L-4 do lote: o gaveteiro de boticário atrás do módulo do meio (o 1º que ganha prateleira).
  const gaveteiro = b.imagem !== null && comGaveteiro(b.imagem) ? [{ peca: idDo(b, GAVETEIRO, 'prateleiras'), tipo: GAVETEIRO }] : []
  let alguma = false
  modulos.forEach((m, k) => {
    if (cabeMais(l) && prateleiraAtrasDoModulo(l, linha, m, k === 0 ? [...gaveteiro, ...pecas] : pecas, () => cabeMais(l)) > 0) alguma = true
  })
  return alguma
}

/** L-14 do lote: a escrivaninha precisa disto livre na frente (quem escreve fica ali). */
const FRENTE_DA_ESCRIVANINHA = 0.5

/** L-12 e L-14 do lote, na rica: a banqueta de palhinha na frente do balcão e a escrivaninha do caixeiro perto da porta. */
function noBalcaoDaRica(l: Loja, b: BaseDaLoja, linha: LinhaPosta): void {
  if (postas(l) < l.teto) banquetaNaFrente(l, linha, idDo(b, 'banquetaDeSodaMadeira', 'espera'), b.passagem)
  if (postas(l) < l.teto) encostar(l, idDo(b, ESCRIVANINHA, 'escrivaninha'), ESCRIVANINHA, { frente: FRENTE_DA_ESCRIVANINHA, lados: LATERAIS, nota: (lado, ao) => -ateAPorta(l, naParede(l, lado, ao)) })
}

/**
 * D com os objetos de imagem (L-5 a L-10 do lote): a fila refrigerada na parede do fundo (sem lugar, as geladeiras de
 * vidro), as gôndolas de imagem com a ponta, o expositor na ponta do caixa e as 2 pontas da fila; as pontas e o
 * expositor até o teto, o resto até o alvo, como as geladeiras e as gôndolas de antes.
 */
function autosservicoComImagem(l: Loja, b: BaseDaLoja, linha: LinhaPosta): void {
  const s = l.s
  const peca = idDo(b, GELADEIRA, 'geladeiras')
  const cabeNaFila = (k: number): boolean => cabeMais(l) && (k === 0 || Math.min(l.alvo, l.teto) - postas(l) > LUGAR_DAS_GONDOLAS)
  const refrigeradas = filaDoFundo(l, peca, REFRIGERADAS, cabeNaFila)
  if (refrigeradas.length === 0) filaDoFundo(l, peca, GELADEIRAS_DE_VIDRO, cabeNaFila)
  const ateOTeto = (): boolean => postas(l) < l.teto
  const quantas = Math.min(l.alvo, l.teto) - postas(l)
  if (quantas >= 1)
    gondolasDeImagem(l, idDo(b, GONDOLA, 'gondolas'), 'pontaDeGondola', { deV: s.v1 + 2, ateV: s.v2, corredor: b.corredor, quantas }, linha.modulos.map((m) => m.ret), FRENTE_DO_CAIXA, ateOTeto)
  if (ateOTeto()) naPonta(l, linha, idDo(b, EXPOSITOR, 'expositor'), EXPOSITOR)
  pontasDaFila(l, peca, refrigeradas, ateOTeto)
}

/** L-8: o cofre de costas numa parede, a `COFRE_DA_PORTA` ou mais de toda porta; senão, não entra. */
function cofre(l: Loja, b: BaseDaLoja): void {
  const posta = encostar(l, idDo(b, COFRE, 'cofre'), COFRE, { frente: FRENTE_SOLTA, nota: (lado, ao) => ateAPorta(l, naParede(l, lado, ao)) })
  if (posta === null) return
  const r = posta.ret
  if (ateAPorta(l, { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }) < COFRE_DA_PORTA) desfazerTodas(l, [posta.col])
}

/** D: as geladeiras em fila na parede do fundo, as gôndolas de 2 faces no meio, longe da frente do caixa. */
function autosservico(l: Loja, b: BaseDaLoja, linha: LinhaPosta): void {
  const s = l.s
  const frente = 2 - 2 * s.face - FUNDO_DA_GELADEIRA - 0.02
  const meio = (s.u1 + s.u2 + 1) / 2
  // Volta curta (c): a 2ª geladeira em diante só se ainda sobra lugar na régua para `LUGAR_DAS_GONDOLAS` gôndolas (na 6x5
  // as geladeiras tomavam o alvo e a gôndola não entrava).
  for (let k = 0; k < 4 && cabeMais(l) && (k === 0 || Math.min(l.alvo, l.teto) - postas(l) > LUGAR_DAS_GONDOLAS); k += 1) {
    if (encostar(l, idDo(b, GELADEIRA, 'geladeiras'), GELADEIRA, { frente, lados: ['norte'], nota: (_lado, ao) => -Math.abs(ao - meio) }) === null) break
  }
  const quantas = Math.min(l.alvo, l.teto) - postas(l)
  if (quantas >= 2)
    gondolas(
      l,
      idDo(b, GONDOLA, 'gondolas'),
      GONDOLA,
      { deV: s.v1 + 2, ateV: s.v2, corredor: b.corredor, quantas },
      linha.modulos.map((m) => m.ret),
      FRENTE_DO_CAIXA,
    )
}
