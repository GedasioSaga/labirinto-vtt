import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { Colocada, PecaPosta } from './colocacao'
import { ALVO_DA_OFICINA, BOCA_DA_FORJA, DENSIDADE_DA_OFICINA, type FaixaDaOficina, FRENTE_DA_BANCA, GIRO_DA_BIGORNA, LADO_DA_BANCA_DO_MEIO, LADO_DO_CARRO, type OpcoesDaOficina } from './ganchosDaOficina'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDaOficina, VarianteDoInterior } from './modelos'
import { marcar, medidaDe, monteNoCanto, pontasDaParede, voltarA } from './pecasDaAdega'
import { COLA, colarAoLado, distanciaEntreRets, encostar, type Posta } from './pecasDoBanheiro'
import { sorteQueSeRepete } from './lote2DaAdega'
import { antesDoCompletar, bancaDaVez, juntoDoFogo, madeiraDaVez, naCarpintaria, naGaragem, pesoNaRegua, type PedidoDoLote, tornoNaBanca } from './lote2DaOficina'
import { bancaDoMeio, bancaNaParede, type BancaPosta, carroNaBaia, fogoNoFundo, linhaDeBancas, type Oficina, type PecaPedida, type PedidoDaBanca } from './pecasDaOficina'
import { alvoDaQuantidade } from './quantidade'
import type { PontoLocal } from './salao'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA OFICINA (20/12/2026; o dono: os móveis "horríveis, não parecem reais"; "quero que você tenha a
 * referência, veja a referência, e saiba o que está fazendo"). Na oficina retangular (a Ferraria, que é a Oficina no
 * moderno, e as variantes com `arrumacaoDaOficina`), a oficina sai por uma das 4 arrumações típicas de
 * `docs/design/referencias-casas/oficina.md` §2, com as regras O-1 a O-21 da §4 e a densidade da §6:
 *   - A `ferraria` (a ferraria de vila; A15, A03, A02, F03, F02): a forja de costas no fundo, longe da porta (O-1, O-2),
 *     o fole colado nela (O-3), a bigorna diante da boca a 1-1,5 casa com o giro livre (O-4, O-5), a água colada na
 *     forja (O-6), uma banca na parede perto do fogo (O-7) e o ferro, a sucata e o carvão em volta do fogo (O-11);
 *   - B `banca` (a carpintaria; F07, F08, A06, A01, D2): as bancas compridas de costas no fundo com o banquinho (O-7),
 *     outra numa lateral na sala média, a banca do meio na sala grande (O-8), a madeira encostada, a serra e a pedra de
 *     amolar na parede (O-11, O-12);
 *   - C `mestre` (dois ofícios; A14, F02, F06): o canto do fogo da A no fundo e a linha de 2 ou 3 bancas numa lateral,
 *     com os banquinhos (a banca de morsas do serralheiro), a pedra de amolar e o ferro na parede;
 *   - D `garagem` (G1, G3, G4): o carro no meio da baia com 1 casa livre dos lados compridos (O-20), a banca e a
 *     prateleira de peças no fundo, os tambores e a sucata nos cantos; na grande, mais carros lado a lado.
 * O foco (o fogo, as bancas, o carro) é FIRME: o que não fica de pé no mundo troca de lugar até 3 vezes
 * (`VOLTAS_DO_FOCO`); cada peça de completar é conferida NO MUNDO ao entrar. Nada de balcão dentro da oficina (O-16).
 * O que a referência pede e o catálogo não tem fica em `ganchosDaOficina.ts`. Sem lugar em nenhum fundo, `null`.
 */

/** A oficina em que a arrumação vale: lado menor, área máxima (a D2 de Dyson Logos tem ~174 casas no catálogo) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 180
const SALA_NA_CAIXA = 0.85
/** O bloco leve (a peça que entra menos que isto numa casa não a toma) e o quanto a 2ª rodada deixa a pegada entrar na faixa. */
const TOCA_DA_OFICINA = 0.4
const ENTRA_NA_FAIXA = 0.12
/** A 1ª tentativa e as 3 trocas de lugar do foco que não fica de pé no mundo. */
const VOLTAS_DO_FOCO = 4
/** A peça de estoque só entra com esta passagem livre na frente; a estante e o armário, com a frente de abrir. */
const FRENTE_SOLTA = 0.5
const FRENTE_DA_ESTANTE = 0.52
/** O-8: a banca do meio só na sala grande (D2: ~174 casas, ~13 de lado no catálogo). */
const CASAS_DA_BANCA_DO_MEIO = 160
const LADO_DA_SALA_DA_BANCA_DO_MEIO = 11
/** B: a linha de 2 bancas no fundo a partir desta sala; a 2ª banca numa lateral a partir da outra. */
const CASAS_DAS_2_BANCAS = 40
const CASAS_DA_BANCA_LATERAL = 60
/** C: a linha de morsas tem 2 bancas e 1 banquinho; na sala de 60 casas ou mais, 3 e 2 (A14: 2 oficiais sentados). */
const CASAS_DA_LINHA_DE_3 = 60
/** D: 1 carro a cada tantas casas, até 3 (G3: a fila de carros na garagem grande). */
const CASAS_POR_CARRO = 60
const CARROS_MAXIMOS = 3
/** A nota do fundo: o foco pesa mais que a régua; o fundo oposto à porta ganha do lateral quando fecha a régua. */
const NOTA_DO_FOCO = 15
const NOTA_DA_REGUA = 3
const NOTA_DO_OPOSTO = 1
/** A peça de completar perto do que já está posto (a oficina junta as coisas, não as espalha), por casa de distância. */
const PESO_DO_JUNTO = 1.2
/** As voltas da régua (cada uma põe 1 peça; a 14x12 cheia tem até 26). */
const VOLTAS_DA_REGUA = 30
/** As 2 ordens das pontas de uma linha (a sorte escolhe a primeira). */
const SENTIDOS: readonly (readonly (-1 | 1)[])[] = [
  [-1, 1],
  [1, -1],
]
/** O-2: a forja fica esta folga além da metade (o meio da porta no mundo e no quadro local diferem pela parede). */
const MARGEM_DA_METADE = 0.1
/** D: na garagem pequena, quantos lugares da banca se tentam antes do carro. */
const LUGARES_DA_BANCA_DA_GARAGEM = 16
/** O-2: o fogo perto de uma porta que não é a principal tira isto da nota (o fundo longe de todas ganha; fica abaixo do bom). */
const NOTA_DA_OUTRA_PORTA = 2
/** D: o fundo vale isto a mais para a banca diante do carro (ganha de qualquer outra parede). */
const NOTA_DO_FUNDO_DA_GARAGEM = 100
/** Os lugares ao longo da parede andam de quarto em quarto de casa. */
const PASSO_DA_PAREDE = 0.25
/** Os passos da busca da banca do meio em volta do centro. */
const PASSO_DO_MEIO = 0.5

const FORJA: TipoMobilia = 'fornalha'
const FOLE: TipoMobilia = 'fole'
const BIGORNA: TipoMobilia = 'bigorna'
const BANCA: TipoMobilia = 'bancadaDeFerramentas'
const BANQUETA: TipoMobilia = 'banqueta'
const PRATELEIRA: TipoMobilia = 'prateleiraDeDeposito'
/** O-6: a água de têmpera colada na forja (a tina de 1,5 do catálogo é grande demais para isso). */
const AGUAS: readonly TipoMobilia[] = ['balde', 'barril']
/** O-12: a máquina pede a frente de quem trabalha nela. */
const MAQUINAS: ReadonlySet<TipoMobilia> = new Set(['pedraDeAmolar', 'serra', 'gerador', 'tearDePedal', 'rocaDeFiar'])
/** O que se abre pela frente (a estante, o armário, o suporte de armas). */
const DE_ABRIR: ReadonlySet<TipoMobilia> = new Set([PRATELEIRA, 'armarioDeFerro', 'estanteDePocoes', 'suporteDeArmas', 'panoplia'])
/** O que nunca é peça de completar, mesmo na variante: o foco, o que é de outra sala (O-16) e o que pede lugar próprio. */
const FORA_DO_COMPLETAR: ReadonlySet<TipoMobilia> = new Set([
  FORJA, FOLE, BIGORNA, BANCA, BANQUETA, 'carroModerno', 'carroAntigo', 'balcao', 'cadeiraDePlastico', 'tinaDeMadeira', 'balde', 'cadinhoDeFundicao', 'rocaDeFiar', 'tearDePedal',
])
/** O que cada arrumação põe nas paredes até o alvo (§3), depois do que a variante pede. */
const DE_COMPLETAR: Readonly<Record<ArrumacaoDaOficina, readonly TipoMobilia[]>> = {
  ferraria: ['pilhaDeLingotes', 'troncos', 'sucataEngrenagens', 'barril', 'pedraDeAmolar', PRATELEIRA],
  banca: ['troncos', 'serra', PRATELEIRA, 'pedraDeAmolar', 'rodaDeCarroca', 'barril'],
  mestre: ['pedraDeAmolar', 'pilhaDeLingotes', PRATELEIRA, 'armarioDeFerro', 'barril', 'troncos'],
  garagem: [PRATELEIRA, 'tamborQuimico', 'gerador', 'armarioDeFerro', 'sucataEngrenagens'],
}
/** O miúdo que se amontoa junto de uma peça da parede quando a oficina fica abaixo do piso. */
const MIUDO: Readonly<Record<Epoca, readonly TipoMobilia[]>> = { medieval: ['barril', 'pilhaDeLingotes'], moderno: ['tamborQuimico', 'barril'] }

/** A peça conta na régua: barra o passo. */
const contaNaRegua = (tipo: TipoMobilia): boolean => !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)

/** A arrumação da época e da riqueza (oficina.md §2). */
function daCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDaOficina {
  if (epoca === 'moderno') return 'garagem'
  return padrao === 'rico' ? 'mestre' : 'ferraria'
}

/** As arrumações que a oficina tenta, na ordem: a da cena, se a variante a aceita; depois as outras que ela aceita. */
export function arrumacoesDaOficina(epoca: Epoca, padrao: PadraoDaZona, aceita: readonly ArrumacaoDaOficina[]): ArrumacaoDaOficina[] {
  const primeira = daCena(epoca, padrao)
  return [...(aceita.includes(primeira) ? [primeira] : []), ...aceita.filter((a) => a !== primeira)]
}

const naFaixa = (f: FaixaDaOficina, v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? f.padrao : Math.min(f.max, Math.max(f.min, v)))

export interface OpcoesDaArrumacaoDaOficina {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a oficina nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly oficina?: OpcoesDaOficina
}

/** O que não muda entre um fundo e outro. */
interface BaseDaOficina {
  readonly tocaNaReserva?: number
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDaOficina
  readonly reservada: Uint8Array
  /** Quantas casas além do arco a frente da porta guarda (1; na 2ª rodada, 0). */
  readonly alem: number
  readonly sorte: () => number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly casas: number
  readonly largura: number
  readonly altura: number
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly boca: number
  readonly giro: number
  readonly frente: number
  readonly ladoDaBanca: number
  readonly ladoDoCarro: number
  readonly op: OpcoesDaOficina
  /** A porta principal em `grade.portas` (a mesma ordem de `Oficina.portas`): O-2 mede a forja contra ela. */
  readonly principal: number
  /** Os objetos de imagem (3ª volta, `lote2DaOficina.ts`); `false` = a oficina de antes. */
  readonly imagem: boolean
}

/** A melhor tentativa até aqui (começa vazia; tipada para o `tsc` não a estreitar a `never`). */
type Melhor = { nota: number; arranjo: Arranjo } | null
const nenhumaAinda = (): Melhor => null

/**
 * A oficina na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDaOficina`). `null` = não vale aqui (desligada, a zona da Casa inteira, a variante sem
 * arrumação da oficina, a sala pequena, grande ou em L, nenhum fundo com o foco): o `arranjar` faz como sempre.
 */
export function arrumarOficina(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaOficina, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const op = o.oficina ?? {}
  const aceita = variante.arrumacaoDaOficina ?? []
  if (op.ligado === false || grade.divisa !== undefined || aceita.length === 0) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  if (porta === undefined) return null
  const daPorta = ladoDaPorta(grade, porta.ancora)
  const casas = t.largura * t.altura
  const d = DENSIDADE_DA_OFICINA[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_OFICINA, op.alvo)
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, Math.min(teto, Math.round((alvoPedido * casas) / 100))), teto }, o.quantidade)
  const pedido: PedidoDaOficina = { grade, variante, o, op, reservada, daPorta, largura: t.largura, altura: t.altura, casas, alvo, piso, teto, aceita, principal: grade.portas.indexOf(porta) }
  // A sorte do lote só corre com a imagem ligada: desligada, a oficina de antes sai igual byte a byte.
  if (op.objetosDeImagem === false) return pelasArrumacoes(pedido, sorte, false)?.arranjo ?? null
  // A PEÇA PRINCIPAL e a régua (3ª volta, como no banheiro e na adega): a oficina com a imagem que não fecha na 1ª
  // arrumação é refeita como antes dela, com a mesma sorte do começo; vale a que fecha na arrumação mais cedo (empate: a da
  // imagem).
  const sorteDeNovo = sorteQueSeRepete(sorte)
  const com = pelasArrumacoes(pedido, sorteDeNovo.gravar, true)
  if (com !== null && com.fechou && com.indice === 0) return com.arranjo
  const sem = pelasArrumacoes(pedido, sorteDeNovo.repetir, false)
  if (com === null) return sem?.arranjo ?? null
  if (sem === null) return com.arranjo
  if (com.fechou !== sem.fechou) return com.fechou ? com.arranjo : sem.arranjo
  return sem.indice < com.indice ? sem.arranjo : com.arranjo
}

/** O que não muda entre a oficina com a imagem e a de antes. */
interface PedidoDaOficina {
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly o: OpcoesDaArrumacaoDaOficina
  readonly op: OpcoesDaOficina
  readonly reservada: Uint8Array
  readonly daPorta: Lado | undefined
  readonly largura: number
  readonly altura: number
  readonly casas: number
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly aceita: readonly ArrumacaoDaOficina[]
  readonly principal: number
}

/** A oficina feita: o arranjo, a arrumação (o índice na ordem) e se fechou a nota boa (o foco e a régua). */
interface Feita {
  readonly arranjo: Arranjo
  readonly indice: number
  readonly fechou: boolean
}

/** As arrumações na ordem; a primeira que fecha ganha, senão a de melhor nota entre todas. */
function pelasArrumacoes(p: PedidoDaOficina, sorte: () => number, imagem: boolean): Feita | null {
  const { o, op } = p
  const bom = NOTA_DO_FOCO + NOTA_DA_REGUA
  const arrumacoes = arrumacoesDaOficina(o.epoca, o.padrao, p.aceita)
  // A arrumação que não fecha (abaixo do bom) não ganha logo: a seguinte que a variante aceita ainda pode fechar.
  let melhorDeTodas: { nota: number; arranjo: Arranjo; indice: number } | null = null
  for (let indice = 0; indice < arrumacoes.length; indice += 1) {
    const base: BaseDaOficina = {
      grade: p.grade, variante: p.variante, arrumacao: arrumacoes[indice], reservada: p.reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, casas: p.casas,
      largura: p.largura, altura: p.altura, alvo: p.alvo, piso: p.piso, teto: p.teto, op, imagem,
      boca: naFaixa(BOCA_DA_FORJA, op.boca), giro: naFaixa(GIRO_DA_BIGORNA, op.giro), frente: naFaixa(FRENTE_DA_BANCA, op.frente),
      ladoDaBanca: naFaixa(LADO_DA_BANCA_DO_MEIO, op.ladoDaBanca), ladoDoCarro: naFaixa(LADO_DO_CARRO, op.ladoDoCarro), principal: p.principal,
    }
    const fundos = fundosDa(base, p.daPorta, p.largura, p.altura)
    const oposto = p.daPorta === undefined ? undefined : OPOSTO[p.daPorta]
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
      if (melhor !== null && melhor.nota >= bom) return { arranjo: melhor.arranjo, indice, fechou: true }
    }
    if (melhor !== null && (melhorDeTodas === null || melhor.nota > melhorDeTodas.nota)) melhorDeTodas = { ...melhor, indice }
  }
  return melhorDeTodas === null ? null : { arranjo: melhorDeTodas.arranjo, indice: melhorDeTodas.indice, fechou: false }
}

/** Os fundos (o norte do quadro local): a parede oposta à porta primeiro (O-2: o fogo longe da porta), a mais funda depois. */
function fundosDa(b: BaseDaOficina, daPorta: Lado | undefined, largura: number, altura: number): Lado[] {
  const fundura = (l: Lado): number => (l === 'norte' || l === 'sul' ? altura : largura)
  return LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + fundura(l) * 0.1 + b.sorte() * 0.3 }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
}

/** A oficina com o norte local na parede `fundo`; o foco que não fica de pé no mundo troca de lugar. */
function noFundo(b: BaseDaOficina, fundo: Lado): { nota: number; arranjo: Arranjo } | null {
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
const idDo = (b: BaseDaOficina, tipo: TipoMobilia, senao: string): string => idDaPeca(b.variante, tipo, senao)
const pedida = (b: BaseDaOficina, tipo: TipoMobilia, senao: string): PecaPedida => ({ peca: idDo(b, tipo, senao), tipo })
const postas = (a: Oficina): number => a.s.e.colocadas.reduce((n, c) => n + pesoNaRegua(c.tipo), 0)
const cabeMais = (a: Oficina): boolean => postas(a) < Math.min(a.alvo, a.teto)
const sobraNoTeto = (a: Oficina): number => a.teto - postas(a)
/** O que o lote de imagem pede: o id da variante e se ainda cabe uma peça na régua. */
const loteDe = (a: Oficina, b: BaseDaOficina): PedidoDoLote => ({ id: (tipo, senao) => idDo(b, tipo, senao), cabe: () => cabeMais(a) })

function tentarNoFundo(b: BaseDaOficina, fundo: Lado, fora: ReadonlySet<string>): { nota: number; arranjo: Arranjo | null; lugares: readonly string[] } {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const a: Oficina = {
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
    toca: TOCA_DA_OFICINA,
    ...(b.tocaNaReserva === undefined ? {} : { tocaNaReserva: b.tocaNaReserva }),
    arrumacao: b.arrumacao,
    variante: b.variante,
    fogoPertoDeOutraPorta: false,
    portas: portasDoQuarto(s, b.alem),
    fora,
    lugaresFirmes: [],
    deEmPe: () => {
      const f = noMundo(s)
      return f.recusadas.length === 0 && semChegadaNoMundo(b.grade, f.pecas) === 0
    },
  }
  const foco = b.arrumacao === 'ferraria' ? ferraria(a, b) : b.arrumacao === 'banca' ? banca(a, b) : b.arrumacao === 'mestre' ? mestre(a, b) : garagem(a, b)
  if (foco === null) return { nota: -1, arranjo: null, lugares: [...a.lugaresFirmes] }
  // L-8, L-10, L-11: o escaninho (A e C) e a estante e a pilha de pneus (D), antes do resto da régua.
  if (b.imagem && b.arrumacao !== 'banca') antesDoCompletar(a, loteDe(a, b), b.arrumacao === 'garagem', juntoDoResto(a))
  completar(a, b)
  // O foco não sai (nem na conferência no mundo, nem para abrir a chegada): sem ele, troca de lugar.
  const firmes = new Set(foco.map(chave))
  const firme = (p: PecaPosta): boolean => firmes.has(chave(p))
  const final = noMundo(s)
  const falhou = { nota: -1, arranjo: null, lugares: [...a.lugaresFirmes] }
  if (final.recusadas.some(firme)) return falhou
  const pecas = chegaNoMundo(b.grade, final.pecas, firme)
  if (pecas === null || !pecas.some((p) => p.peca === b.variante.principal)) return falhou
  const n = pecas.reduce((soma, p) => soma + pesoNaRegua(p.tipo), 0)
  // Acima do teto, a oficina fica cheia demais (§6): este fundo não serve.
  if (n > b.teto) return { nota: -1, arranjo: null, lugares: [] }
  const nota = NOTA_DO_FOCO + (n >= b.piso ? 2 : 0) + 1 + n / 100 - (a.fogoPertoDeOutraPorta ? NOTA_DA_OUTRA_PORTA : 0)
  return { nota, arranjo: { pecas, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, lugares: [] }
}

/** A distância do ponto local à porta mais perto (à linha dela). */
function ateAPorta(a: Oficina, p: PontoLocal): number {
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
function naParede(a: Oficina, lado: Lado, ao: number): PontoLocal {
  const L = a.limite
  return lado === 'norte' ? { x: ao, y: L.y1 } : lado === 'sul' ? { x: ao, y: L.y2 } : lado === 'oeste' ? { x: L.x1, y: ao } : { x: L.x2, y: ao }
}

/** O-2: o ponto fica tão longe da porta `indice` quanto o meio da sala, ou mais (a forja na metade do fundo). */
function naMetadeDoFundo(a: Oficina, indice: number, p: PontoLocal): boolean {
  const porta = a.portas[indice]
  if (porta === undefined) return true
  const d = { x: (porta.de.x + porta.ate.x) / 2, y: (porta.de.y + porta.ate.y) / 2 }
  const meio = { x: (a.limite.x1 + a.limite.x2) / 2, y: (a.limite.y1 + a.limite.y2) / 2 }
  return Math.hypot(p.x - d.x, p.y - d.y) >= Math.hypot(meio.x - d.x, meio.y - d.y) + MARGEM_DA_METADE
}

/** A nota do lugar longe da porta (o fogo e o estoque ficam no fundo; a porta fica livre). */
const longeDaPorta =
  (a: Oficina) =>
  (lado: Lado, ao: number): number =>
    0.2 * ateAPorta(a, naParede(a, lado, ao))

/** A distância do lugar na parede às pegadas que servem. */
function ateAsPegadas(a: Oficina, lado: Lado, ao: number, serve: (c: Colocada) => boolean): number {
  const p = naParede(a, lado, ao)
  let menor = Number.POSITIVE_INFINITY
  for (const [c, r] of a.pegadas) if (serve(c) && a.s.e.colocadas.includes(c)) menor = Math.min(menor, distanciaEntreRets(r, { x1: p.x, y1: p.y, x2: p.x, y2: p.y }))
  return menor
}

/**
 * A nota de juntar: longe da porta e perto do que já está posto (O-11: a sucata e o ferro em volta da forja; a folha v1
 * mostrou o estoque da ferraria de 14x12 espalhado pelas 4 paredes quando só a forja e o fole atraíam: agora tudo atrai,
 * e a parede se enche a partir do canto do fogo).
 */
const juntoDoResto =
  (a: Oficina) =>
  (lado: Lado, ao: number): number => {
    const menor = ateAsPegadas(a, lado, ao, (c) => contaNaRegua(c.tipo))
    return longeDaPorta(a)(lado, ao) - (Number.isFinite(menor) ? PESO_DO_JUNTO * menor : 0)
  }

/** Os tipos da variante para um papel, na época e na riqueza. */
function tiposDaVariante(b: BaseDaOficina, papeis: readonly string[]): TipoMobilia[] {
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === b.epoca) && (c.padroes === undefined || c.padroes.includes(b.padrao))
  const out: TipoMobilia[] = []
  for (const p of b.variante.pecas) if (papeis.includes(p.papel) && serve(p)) for (const c of p.candidatos) if (serve(c) && !out.includes(c.tipo)) out.push(c.tipo)
  return out
}

/** As laterais em ordem sorteada. */
const laterais = (a: Oficina): Lado[] => (a.s.sorte() < 0.5 ? ['oeste', 'leste'] : ['leste', 'oeste'])

/** O canto do fogo no fundo (A e C): a forja, o fole e a bigorna, firmes; e a água colada na forja. */
function fogo(a: Oficina, b: BaseDaOficina): { foco: Colocada[]; forja: Posta; fole: Posta | null } | null {
  // O-2: a forja na metade longe de TODAS as portas; sem lugar, longe só da principal (a grade não sabe qual é a da rua).
  const todas = a.portas.map((_p, i) => i)
  const longe = fogoLongeDe(a, b, todas)
  if (longe !== null) return longe
  a.fogoPertoDeOutraPorta = true
  return fogoLongeDe(a, b, [b.principal])
}

function fogoLongeDe(a: Oficina, b: BaseDaOficina, portas: readonly number[]): { foco: Colocada[]; forja: Posta; fole: Posta | null } | null {
  const posto = fogoNoFundo(a, {
    forja: pedida(b, FORJA, 'forja'),
    fole: pedida(b, FOLE, 'fole'),
    bigorna: pedida(b, BIGORNA, 'bigorna'),
    boca: b.boca,
    giro: b.giro,
    nota: (ao) => longeDaPorta(a)('norte', ao),
    serve: (centro) => portas.every((i) => naMetadeDoFundo(a, i, centro)),
  })
  if (posto === null) return null
  return { foco: [posto.forja.col, posto.bigorna, ...(posto.fole === null ? [] : [posto.fole.col])], forja: posto.forja, fole: posto.fole }
}

/** O-6: a água de têmpera colada na forja, do lado oposto ao fole (o fole já tomou a esquerda); depois do foco, que pesa mais no teto. */
function aguaNaForja(a: Oficina, b: BaseDaOficina, forja: Posta): Posta | null {
  if (b.op.agua === false || !cabeMais(a)) return null
  for (const tipo of AGUAS) {
    const posta = colarAoLado(a, idDo(b, tipo, 'agua'), tipo, forja, COLA, FRENTE_SOLTA)
    if (posta !== null) return posta
  }
  return null
}

/** A: a ferraria de vila. */
function ferraria(a: Oficina, b: BaseDaOficina): Colocada[] | null {
  const posto = fogo(a, b)
  if (posto === null) return null
  const agua = aguaNaForja(a, b, posto.forja)
  // O-7: uma banca na parede, perto do fogo, com a frente livre (o ferreiro trabalha de pé).
  const posta = cabeMais(a) ? encostar(a, idDo(b, BANCA, 'bancada'), BANCA, { frente: b.frente, nota: juntoDoResto(a) }) : null
  // L-3 a L-5: as tenazes, a morsa e o painel do ferreiro junto do fogo e da banca.
  if (b.imagem) juntoDoFogo(a, loteDe(a, b), posto.forja, [posto.fole, agua], posta === null ? [] : [posta])
  return posto.foco
}

/** O banquinho da banca, se a opção deixa. */
const assentoDa = (b: BaseDaOficina): PecaPedida | null => (b.op.assentos === false ? null : pedida(b, BANQUETA, 'assentos'))

/** C: a oficina de mestre (o fogo no fundo e a linha de morsas numa lateral). */
function mestre(a: Oficina, b: BaseDaOficina): Colocada[] | null {
  const posto = fogo(a, b)
  if (posto === null) return null
  // A linha precisa de 2 bancas e de 1 banquinho: sem lugar no teto para isso, não é a oficina de mestre.
  const grande = b.casas >= CASAS_DA_LINHA_DE_3
  const quantas = Math.min(grande ? 3 : 2, sobraNoTeto(a) - 1)
  const assentos = Math.min(grande ? 2 : 1, sobraNoTeto(a) - quantas)
  if (quantas < 2 || (assentos < 1 && assentoDa(b) !== null)) return null
  const paredes: readonly Lado[] = [...laterais(a), 'sul']
  for (const lado of paredes) {
    for (const de of SENTIDOS[a.s.sorte() < 0.5 ? 0 : 1]) {
      const marca = marcar(a)
      const linha = linhaDeBancas(a, { banca: pedida(b, BANCA, 'bancada'), assento: assentoDa(b), frente: b.frente, firme: true, de, quantas, assentos, cabe: () => sobraNoTeto(a) > 0 }, lado)
      // O banquinho só é pedido se a opção o deixa (`OpcoesDaOficina.assentos`).
      if (linha.length >= 2 && (assentoDa(b) === null || linha.some((l) => l.assento !== null))) {
        const agua = aguaNaForja(a, b, posto.forja)
        // L-3 a L-6: as tenazes, a morsa e o painel do ferreiro junto do fogo e da linha; o torno numa ponta da linha.
        if (b.imagem) {
          const bancas = linha.map((l) => l.banca)
          tornoNaBanca(a, loteDe(a, b), bancas, b.frente)
          juntoDoFogo(a, loteDe(a, b), posto.forja, [posto.fole, agua], bancas)
        }
        return [...posto.foco, ...linha.map((l) => l.banca.col)]
      }
      voltarA(a, marca)
    }
  }
  return null
}

/** O-8: os centros da banca do meio, do centro da sala para fora, de meia em meia casa. */
function centrosDoMeio(a: Oficina): PontoLocal[] {
  const L = a.limite
  const c = { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }
  const out: { p: PontoLocal; d: number }[] = []
  for (let x = L.x1 + 1; x < L.x2 - 1; x += PASSO_DO_MEIO) for (let y = L.y1 + 1; y < L.y2 - 1; y += PASSO_DO_MEIO) out.push({ p: { x, y }, d: Math.hypot(x - c.x, y - c.y) })
  return out.sort((p, q) => p.d - q.d).map((o) => o.p)
}

/** B: a carpintaria. */
function banca(a: Oficina, b: BaseDaOficina): Colocada[] | null {
  const id = idDo(b, BANCA, 'bancas')
  const quantas = Math.min(b.casas >= CASAS_DAS_2_BANCAS ? 2 : 1, sobraNoTeto(a) - 1)
  // L-1: com a imagem, as bancas de carpinteiro (A-B-A) primeiro, com o id da banca de antes; sem lugar em nenhuma
  // parede, a de antes.
  const familias: readonly { readonly tipo: TipoMobilia; readonly tipoDa?: (k: number) => TipoMobilia }[] = b.imagem ? [{ tipo: bancaDaVez(0), tipoDa: bancaDaVez }, { tipo: BANCA }] : [{ tipo: BANCA }]
  // O-7: a linha de bancas no fundo (F07: a banca comprida sob a janela), com o banquinho; sem lugar, numa lateral.
  let foco: BancaPosta[] = []
  let familia = familias[0]
  for (const f of familias) {
    familia = f
    const pedido = { banca: { peca: id, tipo: f.tipo }, assento: assentoDa(b), frente: b.frente, firme: true, ...(f.tipoDa === undefined ? {} : { tipoDa: f.tipoDa }) }
    for (const lado of ['norte', ...laterais(a)] satisfies Lado[]) {
      const marca = marcar(a)
      foco = linhaDeBancas(a, { ...pedido, de: a.s.sorte() < 0.5 ? -1 : 1, quantas, assentos: 1, cabe: () => sobraNoTeto(a) > 1 }, lado)
      if (foco.length >= quantas && (pedido.assento === null || foco.some((l) => l.assento !== null))) break
      voltarA(a, marca)
      foco = []
    }
    if (foco.length > 0) break
  }
  if (foco.length === 0 || familia === undefined) return null
  const daLinha = familia
  const pedido = { banca: { peca: id, tipo: daLinha.tipo }, assento: assentoDa(b), frente: b.frente }
  const bancas = foco.map((l) => l.banca)
  // Na sala média, a 2ª banca numa lateral (D2: as bancas em L); na grande, a banca do meio (O-8).
  if (b.casas >= CASAS_DA_BANCA_LATERAL && sobraNoTeto(a) > 1) {
    const tipoDa = daLinha.tipoDa === undefined ? {} : { tipoDa: (k: number): TipoMobilia => bancaDaVez(foco.length + k) }
    for (const lado of laterais(a)) {
      const outra = linhaDeBancas(a, { ...pedido, ...tipoDa, firme: false, de: -1, quantas: 1, assentos: 1, cabe: () => sobraNoTeto(a) > 1 }, lado)
      bancas.push(...outra.map((l) => l.banca))
      if (outra.length > 0) break
    }
  }
  if (b.op.bancaDoMeio !== false && b.casas >= CASAS_DA_BANCA_DO_MEIO && Math.min(b.largura, b.altura) >= LADO_DA_SALA_DA_BANCA_DO_MEIO && sobraNoTeto(a) > 2) {
    const meio = daLinha.tipoDa === undefined ? null : bancaDoMeio(a, { ...pedido, banca: { peca: id, tipo: bancaDaVez(1) }, frente: b.ladoDaBanca }, centrosDoMeio(a))
    if (meio === null) bancaDoMeio(a, { banca: pedida(b, BANCA, 'bancas'), assento: assentoDa(b), frente: b.ladoDaBanca }, centrosDoMeio(a))
  }
  // L-2 e L-6: o painel do carpinteiro e o torno numa ponta de banca de parede.
  if (b.imagem) naCarpintaria(a, loteDe(a, b), bancas, b.frente)
  return foco.map((l) => l.banca.col)
}

/** D: a garagem. */
function garagem(a: Oficina, b: BaseDaOficina): Colocada[] | null {
  const tipos = tiposDaVariante(b, ['bancada']).filter((t) => t === 'carroModerno' || t === 'carroAntigo')
  const doCarro: readonly TipoMobilia[] = tipos.length === 0 ? ['carroModerno'] : tipos
  const tipo = doCarro[Math.floor(a.s.sorte() * doCarro.length)] ?? 'carroModerno'
  const carro = pedida(b, tipo, 'carro')
  const daBanca: PedidoDaBanca = { banca: pedida(b, BANCA, 'bancada'), assento: null, frente: b.frente }
  // O-20, G1 e G4: o carro parado antes da banca do fundo (a banca e a frente dela) e a banca diante dele; sem lugar, o
  // carro em qualquer ponto da baia e a banca em qualquer parede.
  const doFundo = 1 + b.frente
  const marca = marcar(a)
  const sozinho = (): Colocada | null => carroNaBaia(a, { carro, lado: b.ladoDoCarro, doFundo, firme: true }) ?? carroNaBaia(a, { carro, lado: b.ladoDoCarro, doFundo: 0, firme: true })
  let foco = sozinho()
  let banca = foco === null ? null : bancaDiante(a, daBanca, foco)
  if (foco === null || banca === null) {
    voltarA(a, marca)
    // A garagem pequena: a banca numa parede primeiro, o carro no que sobra (a folga dele pode ser a frente dela). Sem
    // nenhum, a baia de 1 carro sem a banca (G1 sem a parede do fundo): o carro é o que faz a garagem.
    const pequena = garagemPequena(a, b, carro, daBanca)
    if (pequena === null) {
      foco = sozinho()
      banca = null
    } else [foco, banca] = pequena
  }
  if (foco === null) return null
  // G3: na garagem grande, mais carros lado a lado, cada um com a folga dele.
  const mais = Math.min(CARROS_MAXIMOS, Math.floor(b.casas / CASAS_POR_CARRO)) - 1
  for (let k = 0; k < mais && sobraNoTeto(a) > 2; k += 1) {
    const outro = doCarro[(doCarro.indexOf(tipo) + k + 1) % doCarro.length] ?? tipo
    if (carroNaBaia(a, { carro: { peca: idDo(b, outro, 'carro'), tipo: outro }, lado: b.ladoDoCarro, doFundo, firme: false }, meioDe(a, foco)) === null) break
  }
  // A prateleira de peças colada na banca.
  const prateleira = banca !== null && cabeMais(a) ? colarAoLado(a, idDo(b, PRATELEIRA, 'pecas'), PRATELEIRA, banca.banca, COLA, FRENTE_DA_ESTANTE) : null
  // L-7, L-12 e L-13: a furadeira, o carrinho e o guincho junto da banca.
  if (b.imagem && banca !== null) naGaragem(a, loteDe(a, b), banca.banca, prateleira, b.frente)
  return [foco]
}

/** O meio da pegada da peça posta (o primeiro carro, para o seguinte ficar ao lado dele). */
function meioDe(a: Oficina, c: Colocada): PontoLocal | undefined {
  const r = a.pegadas.get(c)
  return r === undefined ? undefined : { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
}

/** A banca no fundo, o mais perto do eixo do carro; senão, em qualquer parede, longe da porta. */
function bancaDiante(a: Oficina, p: PedidoDaBanca, carro: Colocada): BancaPosta | null {
  const r = a.pegadas.get(carro)
  const eixo = r === undefined ? 0 : (r.x1 + r.x2) / 2
  const nota = longeDaPorta(a)
  for (const { lado, ao } of lugaresNasParedes(a, p.banca.tipo, (lado, ao) => (lado === 'norte' ? NOTA_DO_FUNDO_DA_GARAGEM - Math.abs(ao - eixo) : nota(lado, ao)))) {
    const posta = bancaNaParede(a, p, lado, ao)
    if (posta !== null) return posta
  }
  return null
}

/** A garagem pequena: cada lugar da banca (longe da porta primeiro) e o carro no que sobra; `null` = nenhum serviu. */
function garagemPequena(a: Oficina, b: BaseDaOficina, carro: PecaPedida, p: PedidoDaBanca): readonly [Colocada, BancaPosta] | null {
  let tentadas = 0
  for (const { lado, ao } of lugaresNasParedes(a, p.banca.tipo, longeDaPorta(a), true)) {
    if (tentadas >= LUGARES_DA_BANCA_DA_GARAGEM) break
    const marca = marcar(a)
    const banca = bancaNaParede(a, p, lado, ao)
    if (banca === null) continue
    tentadas += 1
    const foco = carroNaBaia(a, { carro, lado: b.ladoDoCarro, doFundo: 0, firme: true })
    if (foco !== null) return [foco, banca]
    voltarA(a, marca)
  }
  return null
}

/**
 * Os lugares de uma peça de costas nas paredes, na ordem da nota (maior primeiro): de quarto em quarto de casa, ou, com
 * `soPontas`, só as 2 pontas e o meio de cada parede (a garagem pequena tenta paredes diferentes, não 16 vezes a mesma).
 */
function lugaresNasParedes(a: Oficina, tipo: TipoMobilia, nota: (lado: Lado, ao: number) => number, soPontas = false): { lado: Lado; ao: number }[] {
  const out: { lado: Lado; ao: number; n: number }[] = []
  for (const lado of LADOS) {
    const { comprido } = medidaDe(a, tipo, lado)
    const [f0, f1] = pontasDaParede(a, lado)
    if (soPontas) for (const ao of [f0 + comprido / 2, (f0 + f1) / 2, f1 - comprido / 2]) out.push({ lado, ao, n: nota(lado, ao) })
    else for (let ao = f0 + comprido / 2; ao + comprido / 2 <= f1 + 1e-6; ao += PASSO_DA_PAREDE) out.push({ lado, ao, n: nota(lado, ao) })
  }
  return out.sort((p, q) => q.n - p.n)
}

/** A frente livre de cada peça de completar (a máquina e a estante pedem mais que o estoque). */
function frenteDo(b: BaseDaOficina, tipo: TipoMobilia): number {
  if (MAQUINAS.has(tipo)) return b.frente
  return DE_ABRIR.has(tipo) ? FRENTE_DA_ESTANTE : FRENTE_SOLTA
}

/** A régua: o que a variante pede e o que cada arrumação põe de costas nas paredes, juntos, longe da porta, até o alvo. */
function completar(a: Oficina, b: BaseDaOficina): void {
  const daVariante = tiposDaVariante(b, ['guarda', 'estante', 'armario', 'bancada', 'enfeite']).filter((t) => !FORA_DO_COMPLETAR.has(t))
  const deAntes = [...daVariante, ...DE_COMPLETAR[b.arrumacao].filter((t) => !daVariante.includes(t))]
  // L-9: na B, as tábuas no lugar dos troncos.
  const tipos = b.imagem && b.arrumacao === 'banca' ? madeiraDaVez(deAntes) : deAntes
  const nota = juntoDoResto(a)
  const naParede: Posta[] = []
  for (let volta = 0; volta < VOLTAS_DA_REGUA && cabeMais(a); volta += 1) {
    let pos: Posta | null = null
    for (let k = 0; k < tipos.length && pos === null; k += 1) {
      const tipo = tipos[(k + volta) % tipos.length]
      pos = encostar(a, idDo(b, tipo, 'estoque'), tipo, { frente: frenteDo(b, tipo), nota })
    }
    if (pos === null) break
    naParede.push(pos)
  }
  if (postas(a) >= a.piso) return
  // Abaixo do piso (a oficina de 2 portas, cuja faixa toma paredes inteiras): o miúdo amontoado num canto e junto do que
  // já está na parede (O-11), até o piso.
  monteNoCanto(a, { pecas: MIUDO[b.epoca].map((tipo) => ({ peca: idDo(b, tipo, 'estoque'), tipo })), frente: FRENTE_SOLTA, nota, cabe: () => postas(a) < a.piso })
  for (const ref of naParede) {
    for (const tipo of MIUDO[b.epoca]) {
      if (postas(a) >= a.piso) return
      colarAoLado(a, idDo(b, tipo, 'estoque'), tipo, ref, COLA, FRENTE_SOLTA)
    }
  }
}
