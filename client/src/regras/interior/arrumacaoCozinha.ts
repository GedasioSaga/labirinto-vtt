import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import { aoLongoNorteSul, naFaceDa, type Ret } from './baseDaSala'
import { type Colocada, desfazer, type PecaPosta } from './colocacao'
import { AGUA_DO_FOGO, ALVO_DA_COZINHA, BOCA_DO_FOGO, DENSIDADE_DA_COZINHA, type FaixaDaCozinha, FOGOES_DE_IMAGEM, FRENTE_DA_FILA, type OpcoesDaCozinha, VOLTA_DA_MESA } from './ganchosDaCozinha'
import {
  CASAS_DO_FORNO, cabeComCaixa, cadeirasComBebe, comOsDeCimaDaCozinha, DE_CIMA_DA_COZINHA, linhaComCaixa, type ExtraDaCozinha, extrasComImagem, fogoesDaD, fornoDePao, ILHA,
  PENDURADOS_DA_COZINHA, penduradosDaCozinha, planosComImagem,
} from './lote2DaCozinha'
import { chaveDaPeca, comMiudosQueChegam } from './lote2DoQuarto'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import {
  banquinhoNaBoca, bocaDo, cabeALinha, type Cozinha, encostar, paredesDasPortas, pecasNaParede, type FogoPosto, juntoDoFogo, type Mesa, mesaEncostada, mesaSolta, type Modulo, naPontaDaLinha, type PlanoDaFila, porFila, porFogo,
} from './linhaDaCozinha'
import type { ArrumacaoDaCozinha, VarianteDoInterior } from './modelos'
import { alvoDaQuantidade } from './quantidade'
import { pegadaLocal, type PontoLocal } from './salao'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA COZINHA (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). Na cozinha retangular,
 * a cozinha sai por uma das 4 arrumações típicas de `docs/design/referencias-casas/cozinha.md` §2, a da época e da
 * riqueza, com as regras C-1 a C-16 da §4 e a densidade da §6:
 *   - A `fogoDeCanto` (medieval pobre): o fogo no canto (a lareira; sem lugar, o fogão), o balde e a lenha colados nele,
 *     o banquinho perto da boca, a mesa de caixote encostada; potes, cesto, sacos e barril nas paredes; o meio livre;
 *   - B `lareiraEMesa` (medieval média): o fogo de costas numa parede, o balde (no lugar da pia de pedra que falta) e
 *     a lenha colados nele, a mesa de preparo encostada perto da boca, prateleira, armário e barris em fila na parede;
 *   - C `fogoLargo` (medieval rica, o castelo): a lareira de coifa no meio da parede do fundo, a mesa de preparo solta
 *     na frente dela a 1 casa da boca, o guarda-louça ao lado da lareira, a mesa de servir encostada na cozinha grande,
 *     o cobre e o gancho de carne nas paredes; sem barril (fica na despensa);
 *   - D `bancadaEmLinha` (moderna): na pobre, o fogão de costas na parede com a pia colada e o armário; na média e na
 *     rica, a fila de bancadas em linha ou em L presa num canto, com a pia perto do fogão (o triângulo) e a geladeira na
 *     ponta, e a mesa de refeição (na rica grande, a ilha com as banquetas do lado de fora).
 * A linha, o fogo e as mesas moram em `linhaDaCozinha.ts`. Tudo no quadro LOCAL de `salao.ts` e em posição de verdade,
 * pela pegada (`porExato`). O que a referência pede e o catálogo não tem fica em `ganchosDaCozinha.ts`. Sem lugar em
 * nenhuma parede, `null`: o arranjo peça a peça de sempre.
 */

/** A cozinha em que a arrumação vale: lado menor, área máxima (acima, é a sala grande) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 64
const SALA_NA_CAIXA = 0.85
/** O bloco leve (`Sala.toca`, a lição do quarto): a peça que entra menos que isto numa casa não a toma. */
const TOCA_DA_COZINHA = 0.4
/** A 2ª rodada: quanto a pegada pode entrar na casa da faixa (a face da parede de 12 px é 0,11; o caminho fica de pé). */
const ENTRA_NA_FAIXA = 0.12
/** Quantos lugares do fogo um fundo tenta quando ele não fica de pé no mundo (a lição do quarto). */
const VOLTAS_DO_FOGO = 4
/** A peça solta de parede só entra com esta passagem livre na frente (a lição do quarto). */
const FRENTE_SOLTA = 0.5
/** A lenha (os troncos, 2 x 1) e a mesa só a partir desta cozinha (na de 4x4 não cabem com a boca livre). */
const CASAS_DA_LENHA = 20
const CASAS_DA_MESA = 20
/** A ilha (C30, C31) e a mesa de servir do castelo, só a partir destas. */
const CASAS_DA_ILHA = 30
/** A lareira de coifa (3 x 1,2) só a partir desta; na de 6x5 ela tomava a parede e a cozinha ficava abaixo da régua. */
const CASAS_DA_COIFA = 40
const CASAS_DA_MESA_DE_SERVIR = 40
/** O que pende da parede não conta na régua (C-13); a 3ª volta soma os pendurados de imagem (L-9, L-10). */
const NAO_CONTAM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['ganchoComCarne', ...PENDURADOS_DA_COZINHA, ...DE_CIMA_DA_COZINHA])
/** A nota: o fogo e a água pesam mais que o piso e o teto da régua. */
const NOTA_DO_FOGO = 10
const NOTA_DA_AGUA = 5
/** A mesa da arrumação que ficou de pé no mundo (a folha v1: a C de 6x5 e de 8x6 saía sem a mesa de preparo). */
const NOTA_DA_MESA = 1

/** A arrumação pede a mesa: a cozinha tem 20 casas ou mais e a opção não a desligou. */
const querMesa = (b: { readonly casas: number; readonly op: OpcoesDaCozinha }): boolean => b.op.mesa !== false && b.casas >= CASAS_DA_MESA
/** A D rica de imagem que pede a ilha (L-8): a cozinha de `CASAS_DA_ILHA` para cima, com a ilha ligada. */
const comIlhaDeImagem = (b: BaseDaCozinha): boolean =>
  b.comImagem && b.arrumacao === 'bancadaEmLinha' && b.padrao === 'rico' && b.op.ilha !== false && b.casas >= CASAS_DA_ILHA
/** 3ª volta (e): o que a D pobre sem o armário na linha perde na nota (abaixo do "bom", maior que n/100). */
const MULTA_SEM_ARMARIO = 0.5
/** C-16 (3ª volta): o banquinho encostado com o centro a até isto do meio da boca do fogo. */
const BANQUINHO_DA_BOCA = 1.8
/** A mesa solta procura lugar até isto do ponto pedido. */
const BUSCA_DA_MESA = 1
const BUSCA_DA_MESA_DO_MEIO = 2

/** A arrumação da cozinha pela época e pela riqueza (cozinha.md §2). */
export function arrumacaoDaCozinhaDaCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDaCozinha {
  if (epoca === 'moderno') return 'bancadaEmLinha'
  return padrao === 'pobre' ? 'fogoDeCanto' : padrao === 'medio' ? 'lareiraEMesa' : 'fogoLargo'
}

/** A água da cozinha (C-6): a pia; no medieval, o balde, no lugar da pia de pedra que falta (CF5). */
const ehAgua = (epoca: Epoca, tipo: TipoMobilia): boolean => tipo === 'pia' || (epoca === 'medieval' && tipo === 'balde')
const ehFogoDoArranjo = (tipo: TipoMobilia): boolean => tipo === 'lareira' || tipo === 'lareiraDeCoifa' || tipo === 'fogao' || tipo === 'salamandra' || FOGOES_DE_IMAGEM.has(tipo)

const naFaixa = (f: FaixaDaCozinha, v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? f.padrao : Math.min(f.max, Math.max(f.min, v)))

export interface OpcoesDaArrumacaoDaCozinha {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a cozinha nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly cozinha?: OpcoesDaCozinha
}

/** O que não muda entre um fundo e outro. */
interface BaseDaCozinha {
  /** A 2ª rodada: o fogão da parede fina pode passar da face para a casa da faixa (`ENTRA_NA_FAIXA`). */
  readonly tocaNaReserva?: number
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDaCozinha
  readonly reservada: Uint8Array
  /** Quantas casas além do arco a frente da porta guarda (1; na última rodada, 0). */
  readonly alem: number
  readonly sorte: () => number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly casas: number
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly op: OpcoesDaCozinha
  /** 3ª volta: os objetos de imagem (`lote2DaCozinha.ts`), ligados salvo `objetosDeImagem: false`. */
  readonly comImagem: boolean
  readonly quantidade?: QuantidadeDoInterior
  /** L-13: a tentativa sem o forno de pão de parede (a C que, com ele, fica abaixo do piso). */
  readonly semForno?: boolean
  /** A C abaixo do piso: cada peça de completar é conferida no mundo ao entrar, como na A e na B. */
  readonly conferida?: true
}

/**
 * A cozinha na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDaCozinha`). `null` = não vale aqui (desligada, a zona da Casa inteira, a cozinha
 * pequena, grande ou em L, nenhum fundo serve): o `arranjar` faz como sempre.
 */
export function arrumarCozinha(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaCozinha, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const arrumacao = arrumacaoDaCozinhaDaCena(o.epoca, o.padrao)
  const op = o.cozinha ?? {}
  if (op.ligado === false || !(variante.arrumacaoDaCozinha ?? []).includes(arrumacao) || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  // O fundo (o norte do quadro local) nunca é a parede da porta principal; a oposta a ela primeiro, quase sempre.
  const fundos = LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + sorte() }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
  const d = DENSIDADE_DA_COZINHA[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_COZINHA, op.alvo)
  const casas = t.largura * t.altura
  // O teto escolhido pelo mestre manda sobre a régua (o piso desce junto, se preciso).
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, Math.min(teto, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100))), teto }, o.quantidade)
  const base = {
    grade, variante, arrumacao, reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, casas, alvo, piso, teto, op,
    comImagem: op.objetosDeImagem !== false, ...(o.quantidade === undefined ? {} : { quantidade: o.quantidade }),
  }
  // A 2ª rodada, só quando nenhum fundo fechou o fogo, a água, a régua e a mesa: só o arco da porta, e a pegada pode
  // passar da face para a casa da faixa até `ENTRA_NA_FAIXA` (o fogão de 1 casa na parede fina); a faixa segue guardada.
  // Na cozinha de 20 casas para cima, o fundo bom também tem a mesa da arrumação (a de preparo, a ilha, a de refeição).
  const bom = NOTA_DO_FOGO + NOTA_DA_AGUA + 3 + (querMesa(base) ? NOTA_DA_MESA : 0)
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  const rodadas: readonly BaseDaCozinha[] = [base, { ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA }]
  // L-17 (polimento A): a ilha de imagem que entra na grade e tira a chegada a pé no mundo derruba a tentativa com mesa
  // inteira, e o fundo ficava sem mesa nenhuma (o meio vazio). Quando nenhum fundo fechou com ela, as 2 rodadas de novo
  // com a ilha desligada: a mesa de refeição no meio (C-9). A cozinha que fechou com a ilha fica como antes.
  const semIlha = comIlhaDeImagem(base) ? rodadas.map((r): BaseDaCozinha => ({ ...r, op: { ...r.op, ilha: false } })) : []
  for (const b of [...rodadas, ...semIlha]) {
    for (const fundo of fundos) {
      const feito = noFundo(b, fundo)
      if (feito === null) continue
      if (feito.nota >= bom) return feito.arranjo
      if (melhor === null || feito.nota > melhor.nota) melhor = feito
    }
  }
  return melhor?.arranjo ?? null
}

/** As tentativas da C abaixo do piso com a conferência a cada peça: [sem o forno, com a mesa]; para na que chega ao piso. */
const CONFERIDAS_DA_C: readonly (readonly [boolean, boolean])[] = [[false, true], [true, true], [true, false]]

/** A cozinha com o norte local na parede `fundo`; o fogo que não fica de pé no mundo troca de lugar (`VOLTAS_DO_FOGO`). */
function noFundo(b: BaseDaCozinha, fundo: Lado): { nota: number; arranjo: Arranjo } | null {
  const fora = new Set<string>()
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  for (let v = 0; v < VOLTAS_DO_FOGO; v += 1) {
    // Com a mesa; se ela tapa a passagem no mundo (ela é firme), o mesmo lugar do fogo sem ela.
    let feito = tentarNoFundo(b, fundo, fora, true, false)
    if (feito.arranjo === null) feito = tentarNoFundo(b, fundo, fora, false, false)
    // A fila que não fica de pé (a cozinha pequena de 2 portas): o fogão e a pia emendados, a fila de 2 (C-4).
    if (feito.arranjo === null && b.arrumacao === 'bancadaEmLinha' && b.padrao !== 'pobre') feito = tentarNoFundo(b, fundo, fora, false, true)
    // L-13 (3ª volta): a C de imagem abaixo do piso tenta de novo sem o forno (ele tomava a parede de 1 peça e saía no mundo).
    if (b.comImagem && b.arrumacao === 'fogoLargo' && feito.arranjo !== null && feito.arranjo.pecas.filter((p) => !NAO_CONTAM.has(p.tipo)).length < b.piso) {
      const semForno = tentarNoFundo({ ...b, semForno: true }, fundo, fora, true, false)
      if (semForno.arranjo !== null && semForno.nota > feito.nota) feito = semForno
    }
    // A lareira toma mais parede que o fogão de ferro, que saiu do medieval: a C ainda abaixo do piso completa com a
    // conferência a cada peça, como a A e a B (o que entrava sem ela saía no fim, sem chegada a pé).
    const abaixo = (a: Arranjo | null): boolean => a !== null && a.pecas.filter((p) => !NAO_CONTAM.has(p.tipo)).length < b.piso
    for (const [semForno, comMesa] of CONFERIDAS_DA_C) {
      if (b.arrumacao !== 'fogoLargo' || !abaixo(feito.arranjo)) break
      const conferida = tentarNoFundo({ ...b, semForno, conferida: true }, fundo, fora, comMesa, false)
      if (conferida.arranjo !== null && conferida.nota > feito.nota) feito = conferida
    }
    if (feito.arranjo !== null && (melhor === null || feito.nota > melhor.nota)) melhor = { nota: feito.nota, arranjo: feito.arranjo }
    if (feito.fogoFalhou === null || (melhor !== null && melhor.nota >= NOTA_DO_FOGO + NOTA_DA_AGUA + 3)) break
    fora.add(feito.fogoFalhou)
  }
  return melhor
}

const chave = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`

function tentarNoFundo(b: BaseDaCozinha, fundo: Lado, fogoFora: ReadonlySet<string>, comMesa: boolean, soOPar: boolean): { nota: number; arranjo: Arranjo | null; fogoFalhou: string | null } {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const k: Cozinha = {
    s,
    epoca: b.epoca,
    padrao: b.padrao,
    // Os nomes da sala de estar não valem aqui (a cozinha não tem grupo de assentos).
    nomes: { foco: 'lareira', assento: 'assento', poltrona: () => 'poltronas', tapete: null },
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
    toca: TOCA_DA_COZINHA,
    ...(b.tocaNaReserva === undefined ? {} : { tocaNaReserva: b.tocaNaReserva }),
    arrumacao: b.arrumacao,
    variante: b.variante,
    portas: portasDoQuarto(s, b.alem),
    boca: naFaixa(BOCA_DO_FOGO, b.op.boca),
    frente: naFaixa(FRENTE_DA_FILA, b.op.frente),
    ateAAgua: naFaixa(AGUA_DO_FOGO, b.op.agua),
    volta: naFaixa(VOLTA_DA_MESA, b.op.voltaDaMesa),
    fogo: null,
    fogoEm: null,
    fogoFora,
    agua: null,
    fila: [],
    linha: null,
  }
  const mesas: Colocada[] = []
  if (!montar(k, { ...b, comMesa, soOPar }, mesas)) return { nota: -1, arranjo: null, fogoFalhou: k.fogoEm }
  // L-9, L-10 (3ª volta): os pendurados antes do completar (a peça da lista não entra na frente deles, onde os taparia),
  // nunca na parede de uma porta. No mundo, fora da conta da passagem e da nota.
  // Na C, depois do completar: antes dele, tomavam a parede da última peça da lista e 3 C ricas de 8x6 caíam abaixo do
  // piso (s45, s105, s165), mesmo com a tentativa `semForno`; os pratos da C ficam raros (LIMITE CONHECIDO no aceite).
  const depois = b.arrumacao === 'fogoLargo'
  const antesDaLista = b.comImagem && !depois ? penduradosDaCozinha(k, b.quantidade) : []
  completar(k, b)
  const depoisDaLista = b.comImagem && depois ? penduradosDaCozinha(k, b.quantidade) : []
  const miudos = new Set([...antesDaLista, ...depoisDaLista].map(chaveDaPeca))
  const ehMiudo = (p: PecaPosta): boolean => miudos.has(chaveDaPeca(p))
  // O fogo, a água, a fila e as mesas não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, o
  // fogo troca de lugar e, por fim, o próximo fundo.
  const firmes = [k.fogo?.col, k.agua, ...k.fila, ...mesas].filter((c): c is Colocada => c !== undefined && c !== null)
  const chaves = new Set(firmes.map(chave))
  const firme = (p: PecaPosta): boolean => chaves.has(chave(p))
  const noFim = noMundo(s)
  const final = { ...noFim, pecas: noFim.pecas.filter((p) => !ehMiudo(p)) }
  if (final.recusadas.some(firme)) return { nota: -1, arranjo: null, fogoFalhou: k.fogoEm }
  const pecas = chegaNoMundo(b.grade, final.pecas, firme)
  if (pecas === null) return { nota: -1, arranjo: null, fogoFalhou: k.fogoEm }
  const n = pecas.filter((p) => !NAO_CONTAM.has(p.tipo)).length
  const temFogo = pecas.some((p) => ehFogoDoArranjo(p.tipo))
  const temAgua = pecas.some((p) => ehAgua(b.epoca, p.tipo))
  // 3ª volta (e): a D pobre sem o armário na linha vale menos, e o fogão tenta outro lugar (`noFundo`).
  const semArmario = b.arrumacao === 'bancadaEmLinha' && b.padrao === 'pobre' && !pecas.some((p) => p.tipo === 'armario')
  const nota =
    (temFogo ? NOTA_DO_FOGO : 0) + (temAgua ? NOTA_DA_AGUA : 0) + (n >= b.piso ? 2 : 0) + (n <= b.teto ? 1 : 0) +
    (mesas.some((m) => pecas.some((p) => chave(p) === chave(m))) ? NOTA_DA_MESA : 0) + n / 100 - (semArmario ? MULTA_SEM_ARMARIO : 0)
  const comMiudos = miudos.size === 0 ? pecas : comMiudosQueChegam(b.grade, pecas, noFim.pecas.filter(ehMiudo))
  // L-18, L-19 (polimento A): o espeto na lareira da B e da C e o aro sobre a mesa de preparo solta da C, por cima,
  // depois da nota (não mudam o fundo escolhido nem a régua).
  const deCima = b.comImagem
    ? comOsDeCimaDaCozinha(b.grade, comMiudos, {
        espeto: b.arrumacao === 'lareiraEMesa' || b.arrumacao === 'fogoLargo',
        preparo: b.arrumacao === 'fogoLargo' ? mesas.find((m) => m.tipo === 'mesa' && m.costas === undefined) : undefined,
      })
    : comMiudos
  return { nota, arranjo: { pecas: deCima, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, fogoFalhou: temFogo && temAgua && !semArmario ? null : k.fogoEm }
}

/** As peças que contam na régua, postas até agora. */
const postas = (k: Cozinha): number => k.s.e.colocadas.filter((c) => !NAO_CONTAM.has(c.tipo)).length

/** O id da peça da variante com o tipo; senão, o tipo. */
const idDo = (b: BaseDaCozinha, tipo: TipoMobilia, senao: string = tipo): string => idDaPeca(b.variante, tipo, senao)

/** O vetor para dentro da cozinha a partir da parede `lado`, no quadro local (o norte é y menor). */
const PARA_DENTRO: Readonly<Record<Lado, PontoLocal>> = { norte: { x: 0, y: 1 }, sul: { x: 0, y: -1 }, oeste: { x: 1, y: 0 }, leste: { x: -1, y: 0 } }

/**
 * A base da tentativa: sem `comMesa`, nenhuma mesa (a que tapava a passagem no mundo); com `soOPar`, a fila moderna é só o
 * fogão e a pia emendados.
 */
type BaseDaTentativa = BaseDaCozinha & { readonly comMesa: boolean; readonly soOPar: boolean }

/** O fogo, a água e o grupo de cada arrumação; `false` = sem o fogo ou sem a água (o próximo lugar, o próximo fundo). */
function montar(k: Cozinha, b: BaseDaTentativa, mesas: Colocada[]): boolean {
  if (b.arrumacao === 'bancadaEmLinha') return b.padrao === 'pobre' ? montarModernaPobre(k, b, mesas) : b.soOPar ? montarOPar(k, b) : montarComFila(k, b, mesas)
  // A lareira de coifa (3 x 1,2) só na cozinha de castelo de verdade; na pequena, a lareira comum.
  // Aqui a cozinha é medieval: sem lugar para a lareira, a arrumação é outra, nunca o fogão de ferro (24/12/2026).
  const tipos: readonly TipoMobilia[] = b.arrumacao === 'fogoLargo' && b.casas >= CASAS_DA_COIFA ? ['lareiraDeCoifa', 'lareira'] : ['lareira']
  const idFogo = idDo(b, 'lareira', idDo(b, 'fogao', 'fogo'))
  const meio = (k.limite.x1 + k.limite.x2) / 2
  // A: o fogo no canto (C6, C7); C: a lareira larga no meio da parede do fundo (C1, C4); B: em qualquer parede.
  const fogo =
    (b.arrumacao === 'fogoDeCanto' ? porFogo(k, idFogo, tipos, { canto: true }) : null) ??
    (b.arrumacao === 'fogoLargo' ? porFogo(k, idFogo, tipos, { lados: ['norte'], nota: (_l, ao) => -2 * Math.abs(ao - meio) }) : null) ??
    porFogo(k, idFogo, tipos, { nota: (l) => (l === 'norte' ? 1 : 0) })
  if (fogo === null) return false
  // C-3 e C-6: o balde colado no fogo (no lugar da pia de pedra); sem lado livre, perto dele.
  k.agua = juntoDoFogo(k, idDo(b, 'balde'), 'balde') ?? encostar(k, idDo(b, 'balde'), 'balde', { frente: 0, ateDoFogo: k.ateAAgua })
  if (k.agua === null) return false
  if (b.op.lenha !== false && b.casas >= CASAS_DA_LENHA) juntoDoFogo(k, idDo(b, 'troncos'), 'troncos')
  const boca = bocaDo(k, fogo)
  if (b.arrumacao === 'fogoLargo') {
    // O guarda-louça ao lado da lareira (C1, C4), com a frente livre.
    juntoDoFogo(k, idDo(b, 'armario'), 'armario', k.frente)
    const preparo = b.comMesa ? (mesaDePreparo(k, b, fogo) ?? mesaEncostada(k, mesaSemCadeira(b, 'mesaDeCorte', fogo.lado), boca)) : null
    if (preparo !== null) mesas.push(preparo)
    if (b.comMesa && b.casas >= CASAS_DA_MESA_DE_SERVIR) {
      const servir = mesaEncostada(k, mesaSemCadeira(b, 'mesa', fogo.lado))
      if (servir !== null) mesas.push(servir)
    }
    // L-13 (3ª volta): o forno de pão de parede na parede do lado, perto da lareira, depois das mesas (que são firmes);
    // sem ele (`semForno`) quando a C com ele fica abaixo do piso (`noFundo`).
    if (b.comImagem && b.semForno !== true && b.casas >= CASAS_DO_FORNO) fornoDePao(k, idDo(b, 'fornoDePaoDeParede'))
    return true
  }
  // C-16: o banquinho perto da boca (3ª volta: encostado a até `BANQUINHO_DA_BOCA` dela; senão, dentro dela, de lado).
  banquinho(k, b, boca)
  if (b.comMesa && b.casas >= CASAS_DA_MESA && postas(k) < k.alvo) {
    const mesa =
      b.arrumacao === 'fogoDeCanto'
        ? mesaEncostada(k, { peca: idDo(b, 'mesaDeCaixote', 'mesa'), tipo: 'mesaDeCaixote', cadeiras: ['cadeiraRemendada'], minimo: 1, costas: 'norte', cadeira: idDo(b, 'cadeiraRemendada', 'cadeiras') })
        : (mesaEncostada(k, mesaSemCadeira(b, k.s.sorte() < 0.5 ? 'mesaDeCorte' : 'mesa', fogo.lado), boca) ?? mesaEncostada(k, mesaSemCadeira(b, 'mesaDeCorte', fogo.lado), boca))
    if (mesa !== null) mesas.push(mesa)
  }
  return true
}

/**
 * C-16: o banquinho encostado a até `BANQUINHO_DA_BOCA` do meio da boca; senão, dentro da boca, de lado, virado para o
 * fogo (3ª volta: na B a parede do fogo fica cheia com o balde e a lenha, e ele ia para perto da porta).
 */
function banquinho(k: Cozinha, b: BaseDaCozinha, boca: PontoLocal): Colocada | null {
  const id = idDo(b, 'banqueta')
  return encostar(k, id, 'banqueta', { frente: 0, perto: boca, ateDoPerto: BANQUINHO_DA_BOCA }) ?? banquinhoNaBoca(k, id, 'banqueta')
}

const mesaSemCadeira = (b: BaseDaCozinha, tipo: TipoMobilia, costas: Lado): Mesa => ({ peca: idDo(b, tipo, 'mesa'), tipo, cadeiras: [], minimo: 0, costas, cadeira: 'cadeiras' })

/** C (C1, C4): a mesa de preparo solta na frente da lareira, a 1 casa da boca, com a volta livre (C-9). */
function mesaDePreparo(k: Cozinha, b: BaseDaCozinha, fogo: FogoPosto): Colocada | null {
  const m = mesaSemCadeira(b, 'mesa', fogo.lado)
  const { w, h } = pegadaLocal(k.s, m.tipo, fogo.lado)
  const fundo = aoLongoNorteSul(fogo.lado) ? h : w
  const boca = bocaDo(k, fogo)
  const dir = PARA_DENTRO[fogo.lado]
  const passo = k.boca + fundo / 2 + 0.02
  return mesaSolta(k, m, { x: boca.x + dir.x * passo, y: boca.y + dir.y * passo }, BUSCA_DA_MESA)
}

/** D pobre (C20, C26, C32): o fogão de costas na parede, a pia colada nele, o armário perto e a mesa com 2 cadeiras. */
/** D médio e rico sem lugar para a fila: o fogão e a pia emendados na mesma parede, a fila de 2 (C-4, C-6). */
function montarOPar(k: Cozinha, b: BaseDaTentativa): boolean {
  const fogo = porFogo(k, idDo(b, 'fogao', 'fogo'), fogoesDaD(b.padrao, b.comImagem), { nota: (l) => (l === 'norte' ? 1 : 0) })
  if (fogo === null) return false
  k.agua = juntoDoFogo(k, idDo(b, 'pia'), 'pia', k.frente)
  if (k.agua === null) return false
  k.fila.push(fogo.col, k.agua)
  return true
}

function montarModernaPobre(k: Cozinha, b: BaseDaTentativa, mesas: Colocada[]): boolean {
  // 3ª volta (e): o fogão onde a pia e o armário cabem na mesma parede (na 4x4 de parede grossa, só no canto); senão, como antes.
  const pedido = { nota: (l: Lado): number => (l === 'norte' ? 1 : 0) }
  const fogoes = fogoesDaD(b.padrao, b.comImagem)
  // L-5 (3ª volta): com a imagem, primeiro onde cabe também a caixa de lenha; ela só entra nesse lugar (noutro, tomaria
  // o do armário da linha).
  const comCaixa = b.comImagem ? porFogo(k, idDo(b, 'fogao', 'fogo'), fogoes, pedido, cabeComCaixa(k)) : null
  const fogo = comCaixa ?? porFogo(k, idDo(b, 'fogao', 'fogo'), fogoes, pedido, cabeALinha(k, ['pia', 'armario'])) ?? porFogo(k, idDo(b, 'fogao', 'fogo'), fogoes, pedido)
  if (fogo === null) return false
  const pia = (): Colocada | null => juntoDoFogo(k, idDo(b, 'pia'), 'pia', k.frente) ?? encostar(k, idDo(b, 'pia'), 'pia', { frente: k.frente, ateDoFogo: k.ateAAgua })
  const armario = (): Colocada | null => naPontaDaLinha(k, idDo(b, 'armario', 'bancada'), 'armario', k.frente)
  if (comCaixa !== null) {
    // L-5: a pia e o armário do lado oposto ao da fornalha, a caixa de lenha do lado dela.
    linhaComCaixa(k, { pia: idDo(b, 'pia'), armario: idDo(b, 'armario', 'bancada'), caixa: idDo(b, 'caixaDeLenha') }, { pia, armario })
    if (k.agua === null) return false
  } else {
    k.agua = pia()
    if (k.agua === null) return false
    armario()
  }
  if (b.comMesa && b.op.mesa !== false && b.casas >= CASAS_DA_MESA) {
    const quantas = Math.min(2, k.alvo - postas(k) - 1)
    // L-14 (3ª volta): a última cadeira vira a de bebê, na chance.
    const cadeiras = cadeirasComBebe(k, Array.from({ length: Math.max(0, quantas) }, (): TipoMobilia => 'cadeira'), b)
    if (cadeiras.length > 0) {
      const m = (tipo: TipoMobilia): Mesa => ({ peca: idDo(b, tipo, 'mesa'), tipo, cadeiras, minimo: 1, costas: 'norte', cadeira: idDo(b, 'cadeira', 'cadeiras') })
      const mesa = mesaEncostada(k, m('mesaQuadrada')) ?? mesaEncostada(k, m('mesaDeCaixote'))
      if (mesa !== null) mesas.push(mesa)
    }
  }
  return true
}

/**
 * D média e rica (C19, C24, C25, C30, C31): a fila presa num canto, do plano mais completo ao mais curto; depois a ilha
 * (a rica grande) ou a mesa de refeição com as cadeiras.
 */
function montarComFila(k: Cozinha, b: BaseDaTentativa, mesas: Colocada[]): boolean {
  const mod = (tipo: TipoMobilia): Modulo => ({ peca: idDo(b, tipo, tipo === 'armario' ? 'bancada' : tipo), tipo })
  const A = mod('armario')
  const P = mod('pia')
  const F = mod('fogao')
  const resto = (n: number): Modulo[] => Array.from({ length: n }, () => A)
  const geladeira = mod('geladeira')
  // Os planos: a pia e o fogão com bancada entre eles; colados; a pia no canto; a pia na outra perna; a fila mínima.
  // O fogão nunca é a peça do canto (a outra perna taparia a boca dele).
  const deAntes: PlanoDaFila[] = [
    { a: [A, P, A, F, ...resto(6)], b: resto(6), nucleo: [4, 0], geladeira },
    { a: [A, P, F, ...resto(6)], b: resto(6), nucleo: [3, 0], geladeira },
    { a: [P, A, F, ...resto(6)], b: resto(6), nucleo: [3, 0], geladeira },
    { a: [A, F, ...resto(6)], b: [P, ...resto(6)], nucleo: [2, 1], geladeira },
    { a: [P, F, ...resto(6)], b: resto(6), nucleo: [2, 0], geladeira },
  ]
  // L-1, L-2, L-6, L-7 (3ª volta): as bancadas e os fogões de imagem (L-3, a de canto no L, ficou fora).
  const planos = b.comImagem ? planosComImagem(deAntes, fogoesDaD(b.padrao, true)) : deAntes
  const comMesa = b.comMesa && b.op.mesa !== false && b.casas >= CASAS_DA_MESA
  const comIlha = b.comMesa && b.padrao === 'rico' && b.op.ilha !== false && b.casas >= CASAS_DA_ILHA
  // A fila deixa o lugar da mesa (ou da ilha) e de 2 cadeiras na régua.
  const tetoDaFila = Math.max(3, k.alvo - (comMesa || comIlha ? 3 : 0))
  if (!planos.some((p) => porFila(k, p, tetoDaFila))) return false
  const fogo = k.fogo
  if (fogo === null) return false
  if (comIlha) {
    const ilha = ilhaNaFrente(k, b, fogo)
    if (ilha !== null) {
      mesas.push(ilha)
      return true
    }
  }
  if (comMesa) {
    const quantas = Math.min(4, k.alvo - postas(k) - 1)
    // L-14 (3ª volta): a última cadeira vira a de bebê, na chance (não na D rica).
    const cadeiras = cadeirasComBebe(k, Array.from({ length: Math.max(0, quantas) }, (): TipoMobilia => 'cadeira'), b)
    if (cadeiras.length >= 1) {
      const m = (tipo: TipoMobilia, minimo: number): Mesa => ({ peca: idDo(b, tipo, 'mesa'), tipo, cadeiras, minimo: Math.min(minimo, cadeiras.length), costas: fogo.lado, cadeira: idDo(b, 'cadeira', 'cadeiras') })
      const L = k.limite
      const meio = { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }
      const mesa = mesaSolta(k, m('mesa', 2), meio, BUSCA_DA_MESA_DO_MEIO) ?? mesaSolta(k, m('mesaQuadrada', 2), meio, BUSCA_DA_MESA_DO_MEIO) ?? mesaEncostada(k, m('mesaQuadrada', 1), meio)
      if (mesa !== null) mesas.push(mesa)
    }
  }
  return true
}

/** A ilha (C30, C31): o balcão paralelo à parede do fogão, a 1 casa da frente da fila, as banquetas do lado de fora. */
function ilhaNaFrente(k: Cozinha, b: BaseDaCozinha, fogo: FogoPosto): Colocada | null {
  const banquetas = Math.min(2, k.alvo - postas(k) - 1)
  // L-8 (3ª volta): a ilha de imagem já traz as 2 banquetas no desenho, do lado de fora (o sul dela, longe da fila).
  const m: Mesa = b.comImagem
    ? { peca: idDo(b, 'balcao', 'ilha'), tipo: ILHA, cadeiras: [], minimo: 0, costas: fogo.lado, cadeira: idDo(b, 'banqueta', 'banquetas') }
    : {
        peca: idDo(b, 'balcao', 'ilha'), tipo: 'balcao', cadeiras: Array.from({ length: Math.max(0, banquetas) }, (): TipoMobilia => 'banqueta'), minimo: 0,
        costas: fogo.lado, soDaFrente: true, cadeira: idDo(b, 'banqueta', 'banquetas'),
      }
  const { w, h } = pegadaLocal(k.s, m.tipo, fogo.lado)
  const fundo = aoLongoNorteSul(fogo.lado) ? h : w
  // A frente mais funda da fila é a do fogão (1 casa); a ilha começa 1 casa depois dela.
  const perto = naFaceDa(k, fogo.lado, fogo.ao, fogo.fundo + k.volta + fundo / 2 + 0.02)
  return mesaSolta(k, m, perto, BUSCA_DA_MESA)
}

/** Uma peça de completar (a forma mora em `lote2DaCozinha.ts`, que a usa na lista com a imagem). */
type Extra = ExtraDaCozinha

/**
 * O que completa cada arrumação até o alvo (cozinha.md §2): na A e na B, potes, armário, cesto, sacos e barris; na C,
 * o cobre, os potes, o gancho de carne e o armário, sem barril (§3: fica na despensa); na D, sem potes, sem barril e
 * sem armário fora da fila (C-4), a lixeira, as panelas, o cesto e a cadeira encostada.
 */
function extrasDa(b: BaseDaCozinha): readonly Extra[] {
  if (b.arrumacao === 'fogoDeCanto')
    return [
      { tipo: 'armario', frente: FRENTE_DA_FILA.padrao }, { tipo: 'prateleiraDePotes', frente: FRENTE_SOLTA }, { tipo: 'caldeirao', frente: 0, junto: true },
      { tipo: 'cestoDeVime', frente: FRENTE_SOLTA, canto: true, repete: true }, { tipo: 'sacosDeGrao', frente: FRENTE_SOLTA, canto: true, repete: true },
      { tipo: 'barril', frente: FRENTE_SOLTA, canto: true, repete: true }, { tipo: 'anforasDeBarro', frente: FRENTE_SOLTA }, { tipo: 'banqueta', frente: 0 },
    ]
  if (b.arrumacao === 'lareiraEMesa')
    return [
      { tipo: 'prateleiraDePotes', frente: FRENTE_SOLTA, repete: true }, { tipo: 'armario', frente: FRENTE_DA_FILA.padrao },
      { tipo: 'barril', frente: FRENTE_SOLTA, canto: true, repete: true }, { tipo: 'sacosDeGrao', frente: FRENTE_SOLTA, canto: true, repete: true },
      { tipo: 'cestoDeVime', frente: FRENTE_SOLTA, repete: true }, { tipo: 'panelasEBacias', frente: FRENTE_SOLTA }, { tipo: 'banqueta', frente: 0 },
    ]
  if (b.arrumacao === 'fogoLargo')
    return [
      { tipo: 'panelasEBacias', frente: FRENTE_SOLTA, repete: true }, { tipo: 'prateleiraDePotes', frente: FRENTE_SOLTA, repete: true },
      { tipo: 'ganchoComCarne', frente: FRENTE_SOLTA }, { tipo: 'armario', frente: FRENTE_DA_FILA.padrao, repete: true },
      { tipo: 'cestoDeVime', frente: FRENTE_SOLTA, repete: true }, { tipo: 'banqueta', frente: 0, repete: true },
    ]
  // 3ª volta (a): na D pobre o miúdo também vai emendado na ponta da linha (solto pelas paredes, a cozinha saía espalhada).
  // Os armários vêm todos antes do miúdo (até `ARMARIOS_DA_D_POBRE`, como as 3 voltas de antes): o armário que repetia
  // depois do cesto emendava do outro lado dele, e a linha de bancadas partia em 2 (o `arranjo.test`, 8x7 e 4x13).
  if (b.padrao === 'pobre') {
    const armario: Extra = { tipo: 'armario', frente: FRENTE_DA_FILA.padrao, naLinha: true }
    return [
      ...Array.from({ length: ARMARIOS_DA_D_POBRE }, () => armario), { tipo: 'cestoDeVime', frente: FRENTE_SOLTA, naLinha: true },
      { tipo: 'lixeiraDePedal', frente: FRENTE_SOLTA, naLinha: true }, { tipo: 'panelasEBacias', frente: FRENTE_SOLTA, naLinha: true },
    ]
  }
  return [
    { tipo: 'lixeiraDePedal', frente: FRENTE_SOLTA }, { tipo: 'panelasEBacias', frente: FRENTE_SOLTA }, { tipo: 'cestoDeVime', frente: FRENTE_SOLTA },
  ]
}

/** Quantas voltas na lista de completar (a 2ª e a 3ª só com o que repete). */
const VOLTAS_DO_EXTRA = 3
/** Os armários de completar da D pobre, um em cada volta antes da 3ª volta, agora todos antes do miúdo. */
const ARMARIOS_DA_D_POBRE = VOLTAS_DO_EXTRA
/** 3ª volta (d): as peças de completar na parede de uma porta, no máximo, e a distância da face que conta como nela. */
const NA_PAREDE_DA_PORTA = 2
const COSTAS_NA_PORTA = 0.3
/** 3ª volta (b): quantos lugares uma peça de completar tenta quando o anterior a derruba no mundo. */
const LUGARES_DO_EXTRA = 3

/** Completa até o alvo da régua, perto do fogo primeiro (C-11), uma peça de cada por volta. */
function completar(k: Cozinha, b: BaseDaCozinha): void {
  // L-11, L-12 (3ª volta): a trempe e o cepo na lista.
  const extras = b.comImagem ? extrasComImagem(b.arrumacao, extrasDa(b)) : extrasDa(b)
  const boca = k.fogo === null ? undefined : bocaDo(k, k.fogo)
  const dasPortas = paredesDasPortas(k)
  // 3ª volta (b): cada peça de completar fica de pé NO MUNDO ao entrar (a conta do `chegaNoMundo`); a que derruba sai
  // na hora e a lista segue (na A de 4x4 o armário entrava, saía no fim e a cozinha ficava com 3 peças).
  // A C (o castelo) segue como antes: com a conferência a cada peça, a de 8x6 de 1 semente em 200 caía abaixo do piso de 8.
  const comoAntes = b.arrumacao === 'fogoLargo' && b.conferida !== true
  const lista: Lista = { quebra: comoAntes ? 0 : quebraNoMundo(k, b), tabus: [] }
  // 3ª volta (d): a parede de uma porta leva no máximo `NA_PAREDE_DA_PORTA` peças (a B de 8x6 a enchia de peças soltas).
  const ladosLivres = (): Lado[] => LADOS.filter((l) => !dasPortas.includes(l) || pecasNaParede(k, l, COSTAS_NA_PORTA) < NA_PAREDE_DA_PORTA)
  // Com os objetos de imagem (o forno e o cepo tomam parede), a C também guarda a parede da porta (d), sem a conferência;
  // na nova tentativa da C abaixo do piso (`semForno`), como antes.
  if (comoAntes) passarALista(k, b, extras, boca, null, k.alvo, b.comImagem && b.semForno !== true ? ladosLivres : () => LADOS)
  else passarALista(k, b, extras, boca, lista, k.alvo, ladosLivres)
  // Abaixo do piso da régua, uma passada a mais até ele, como antes da 3ª volta: qualquer parede e sem a conferência a
  // cada peça (o `chegaNoMundo` do fim decide; a C rica de 8x6 de algumas sementes ficava com 7 peças, abaixo do piso de 8).
  if ((!comoAntes || b.comImagem) && postas(k) < k.piso) passarALista(k, b, extras, boca, null, k.piso, () => LADOS)
  // Os tabus saem das faixas livres (só valiam para a lista de completar).
  k.livres.splice(0, k.livres.length, ...k.livres.filter((r) => !lista.tabus.includes(r)))
}

/** A lista de completar: o que já não fica de pé no mundo e os lugares que derrubaram (tabus). */
interface Lista {
  quebra: number
  readonly tabus: Ret[]
}

/** As voltas na lista de completar até `ate` peças; com `lista`, cada peça é conferida no mundo ao entrar. */
function passarALista(k: Cozinha, b: BaseDaCozinha, extras: readonly Extra[], boca: PontoLocal | undefined, lista: Lista | null, ate: number, lados: () => readonly Lado[]): void {
  for (let v = 0; v < VOLTAS_DO_EXTRA; v += 1) {
    let pos = 0
    for (const e of extras) {
      if (postas(k) >= ate) return
      if (v > 0 && e.repete !== true) continue
      if (porExtra(k, b, e, boca, lados(), lista)) pos += 1
    }
    if (pos === 0) return
  }
}

/** Uma peça de completar; o lugar que derruba vira tabu e ela tenta o seguinte, até `LUGARES_DO_EXTRA` vezes. */
function porExtra(k: Cozinha, b: BaseDaCozinha, e: Extra, boca: PontoLocal | undefined, lados: readonly Lado[], lista: Lista | null): boolean {
  const id = idDo(b, e.tipo)
  // L-12 (3ª volta): o cepo fora da parede de porta cheia, também na C (que completa sem a regra (d)).
  const dasPortas = e.longeDaPortaCheia === true ? paredesDasPortas(k) : []
  const seus = dasPortas.length === 0 ? lados : lados.filter((l) => !dasPortas.includes(l) || pecasNaParede(k, l, COSTAS_NA_PORTA) < NA_PAREDE_DA_PORTA)
  // L-11: a trempe colada no fogo só se a parede dele ainda serve.
  if (e.junto === true && dasPortas.length > 0 && k.fogo !== null && !seus.includes(k.fogo.lado)) return false
  for (let t = 0; t < (lista === null ? 1 : LUGARES_DO_EXTRA); t += 1) {
    const antes = { livres: k.livres.length, linha: k.linha }
    const col =
      e.tipo === 'banqueta' && boca !== undefined && (b.arrumacao !== 'fogoLargo' || b.conferida === true)
        ? banquinho(k, b, boca)
        : e.junto === true
          ? juntoDoFogo(k, id, e.tipo, e.frente)
          : e.naLinha === true
            ? naPontaDaLinha(k, id, e.tipo, e.frente)
            : encostar(k, id, e.tipo, { frente: e.frente, lados: seus, ...(e.canto === true ? { canto: true } : {}), ...(boca === undefined ? {} : { perto: boca }) })
    if (col === null) return false
    if (lista === null) return true
    const agora = quebraNoMundo(k, b)
    if (agora <= lista.quebra) {
      lista.quebra = agora
      return true
    }
    const ret = k.pegadas.get(col)
    desfazer(k.s.e, col)
    k.pegadas.delete(col)
    k.livres.length = antes.livres
    k.linha = antes.linha
    if (ret !== undefined) {
      lista.tabus.push(ret)
      k.livres.push(ret)
    }
  }
  return false
}

/** O que está posto e não fica de pé no mundo: as peças recusadas mais as sem chegada a pé da porta. */
function quebraNoMundo(k: Cozinha, b: BaseDaCozinha): number {
  const f = noMundo(k.s)
  return f.recusadas.length + semChegadaNoMundo(b.grade, f.pecas)
}
