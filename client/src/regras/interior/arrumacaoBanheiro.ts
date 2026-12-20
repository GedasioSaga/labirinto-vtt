import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { PecaPosta } from './colocacao'
import {
  ACESSO_DO_BANHO, ALVO_DO_BANHEIRO, DENSIDADE_DO_BANHEIRO, ENTRADA_DO_BOX, type FaixaDoBanheiro, FOGO_DA_TINA, FRENTE_DA_PIA, FRENTE_DO_VASO, FRENTE_MINIMA_DO_VASO,
  LADO_DA_PIA, LADO_DO_VASO, type OpcoesDoBanheiro, TOALHA_DO_BANHO,
} from './ganchosDoBanheiro'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDoBanheiro, VarianteDoInterior } from './modelos'
import { type Banheiro, COLA, colarAoLado, encostar, type Posta, tapeteNaFrente } from './pecasDoBanheiro'
import { alvoDaQuantidade } from './quantidade'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DO BANHEIRO (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). No banheiro retangular,
 * o banheiro sai por uma das 4 arrumações típicas de `docs/design/referencias-casas/banheiro.md` §2, com as regras B-1
 * a B-16 da §4 e a densidade da §6:
 *   - A `tinaELatrina` (medieval pobre e médio): a tina de aduelas no canto (B25, B26 a põem na parede) com o lado
 *     aberto livre, o balde colado nela, o banquinho e o braseiro junto (B-11); a privada (≈ a caixa-sanitária, BF4)
 *     de costas perto de um canto e o lavatório com jarro (a bacia e o jarro) noutra parede;
 *   - B `coletivo` (só a variante B5): as privadas em fila numa parede, 1 por casa (B-10), os lavatórios em fila
 *     noutra, os chuveiros (no medieval, as tinas) na terceira, o banco e o armário; o centro livre;
 *   - C `quartoDeBanho` (medieval rico, o quarto de banho de época): a banheira com o lado maior de costas e a cabeceira
 *     num canto (B-3), o lavatório noutra parede, a privada no canto, a toalha perto do banho (B-7), o tapete na frente
 *     (B-8), a cadeira encostada (B-16);
 *   - D `moderno`: o box no canto no pobre (B-4), a banheira no médio e no rico (e o box à parte na suíte grande, B39),
 *     o vaso e a pia em linha ou frente a frente, o papel ao lado do vaso, a lixeira colada na pia, a toalha perto do
 *     banho, o armário e o cesto.
 * O vaso e a pia são FIRMES (o foco): sem os dois o fundo não serve; o lugar que falha no mundo troca até 3 vezes
 * (`VOLTAS_DO_FOCO`). O banho é firme quando entra. As peças moram em `pecasDoBanheiro.ts`; o que a referência pede e o
 * catálogo não tem fica em `ganchosDoBanheiro.ts`. Sem lugar em nenhum fundo, `null`: o arranjo peça a peça de sempre.
 */

/** O banheiro em que a arrumação vale: lado menor, área máxima (o coletivo ideal, 6x5) e quanto da caixa é sala. */
const LADO_MINIMO = 2
const AREA_MAXIMA = 30
const SALA_NA_CAIXA = 0.85
/** O bloco leve (`Sala.toca`, a lição do quarto): a peça que entra menos que isto numa casa não a toma. */
const TOCA_DO_BANHEIRO = 0.4
/** A 2ª rodada: quanto a pegada pode entrar na casa da faixa (`Sala.tocaNaReserva`, a lição da cozinha). */
const ENTRA_NA_FAIXA = 0.12
/** A 1ª tentativa e as 3 trocas de lugar do vaso, da pia e do banho que não ficam de pé no mundo. */
const VOLTAS_DO_FOCO = 4
/** A peça solta de parede só entra com esta passagem livre na frente (a lição do quarto). */
const FRENTE_SOLTA = 0.5
/** O banheiro apertado (a 3ª rodada) e a frente da pia nele: o cotovelo de quem se lava (a B5 da USDA, 2 pés). */
const CASAS_DO_APERTO = 6
const FRENTE_DA_PIA_NO_APERTO = 0.62
/** A tina (1,5 x 1,5) só a partir deste banheiro; o box da suíte rica (B39), só a partir deste. */
const CASAS_DA_TINA = 9
const CASAS_DO_BOX_DA_SUITE = 16
/** B-3: a faixa livre do lado aberto da banheira e da tina, na ponta longe do canto (0,8 de comprido). */
const ACESSO_NA_PONTA = 0.82
/** O banquinho junto da tina (B22). */
const BANCO_DA_TINA = 0.45
/** A nota: o vaso e a pia pesam mais que o banho, e o banho mais que a régua. */
const NOTA_DO_VASO = 10
const NOTA_DA_PIA = 5
const NOTA_DO_BANHO = 3
const NOTA_DA_REGUA = 3

const VASOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['privada', 'vasoSanitarioModerno'])
const PIAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['lavatorioComJarro', 'gabineteDeBanheiro'])
const BANHOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['tinaDeMadeira', 'banheira', 'banheiraModerna', 'boxDeChuveiro', 'chuveiroColetivo'])

/** A peça conta na régua: barra o passo (o tapete não). */
const contaNaRegua = (tipo: TipoMobilia): boolean => !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)

/** A arrumação do banheiro: o `coletivo` quando a variante o pede; senão, a da época e da riqueza (banheiro.md §2). */
export function arrumacaoDoBanheiroDaCena(epoca: Epoca, padrao: PadraoDaZona, aceita: readonly ArrumacaoDoBanheiro[]): ArrumacaoDoBanheiro | null {
  if (aceita.includes('coletivo')) return 'coletivo'
  const daCena: ArrumacaoDoBanheiro = epoca === 'moderno' ? 'moderno' : padrao === 'rico' ? 'quartoDeBanho' : 'tinaELatrina'
  return aceita.includes(daCena) ? daCena : null
}

const naFaixa = (f: FaixaDoBanheiro, v: number | undefined): number => (v === undefined || !Number.isFinite(v) ? f.padrao : Math.min(f.max, Math.max(f.min, v)))

export interface OpcoesDaArrumacaoDoBanheiro {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): o banheiro nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly banheiro?: OpcoesDoBanheiro
}

/** O que não muda entre um fundo e outro. */
interface BaseDoBanheiro {
  readonly tocaNaReserva?: number
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDoBanheiro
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
  readonly querBanho: boolean
  /** As medidas das opções (B-1 a B-4). */
  readonly frenteDoVaso: number
  readonly ladoDoVaso: number
  readonly frenteDaPia: number
  readonly ladoDaPia: number
  readonly acesso: number
  readonly entrada: number
  readonly op: OpcoesDoBanheiro
}

/**
 * O banheiro na sala retangular, pela arrumação da época e da riqueza (ou o coletivo), se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDoBanheiro`). `null` = não vale aqui (desligada, a zona da Casa inteira, o banheiro
 * pequeno demais, grande ou em L, nenhum fundo com o vaso e a pia): o `arranjar` faz como sempre.
 */
export function arrumarBanheiro(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDoBanheiro, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const op = o.banheiro ?? {}
  const arrumacao = arrumacaoDoBanheiroDaCena(o.epoca, o.padrao, variante.arrumacaoDoBanheiro ?? [])
  if (op.ligado === false || arrumacao === null || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  // O fundo (o norte do quadro local) só ordena a sorte: a oposta à porta primeiro, quase sempre.
  const fundos = LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + sorte() }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
  const d = DENSIDADE_DO_BANHEIRO[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DO_BANHEIRO, op.alvo)
  const casas = t.largura * t.altura
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  // A Pouca não baixa o alvo abaixo do foco (o vaso, a pia e o banho): no 3x2 pobre, com o alvo de 2, a pia saía.
  const pisoDaQuantidade = Math.max(piso, Math.min(teto, PECAS_DO_FOCO))
  const alvo = alvoDaQuantidade({ piso: pisoDaQuantidade, alvo: Math.max(piso, Math.min(teto, Math.max(PECAS_DO_FOCO, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100)))), teto }, o.quantidade)
  const temBanho = variante.pecas.some((p) => p.candidatos.some((c) => BANHOS.has(c.tipo)))
  const querBanho = op.banho !== false && temBanho && (arrumacao !== 'tinaELatrina' || casas >= CASAS_DA_TINA)
  const base: BaseDoBanheiro = {
    grade, variante, arrumacao, reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, casas, alvo, piso, teto, querBanho, op,
    frenteDoVaso: naFaixa(FRENTE_DO_VASO, op.frenteDoVaso), ladoDoVaso: naFaixa(LADO_DO_VASO, op.ladoDoVaso), frenteDaPia: naFaixa(FRENTE_DA_PIA, op.frenteDaPia),
    ladoDaPia: naFaixa(LADO_DA_PIA, op.ladoDaPia), acesso: naFaixa(ACESSO_DO_BANHO, op.acessoDoBanho), entrada: naFaixa(ENTRADA_DO_BOX, op.entradaDoBox),
  }
  const bom = NOTA_DO_VASO + NOTA_DA_PIA + (querBanho ? NOTA_DO_BANHO : 0) + NOTA_DA_REGUA
  let melhor: { nota: number; arranjo: Arranjo } | null = nenhumAinda()
  // A 2ª rodada, só quando nenhum fundo fechou: só o arco da porta, e a pegada pode passar da face para a casa da faixa.
  // A 3ª, só no banheiro de 6 casas (o 2x3 de parede grossa ou de 2 portas, em que a pia não tem 1 casa livre na frente sem
  // tapar a porta): só os arcos ficam guardados (o caminho entre as portas, não), e a frente da pia cai a `FRENTE_DA_PIA_NO_APERTO`.
  const rodadas: BaseDoBanheiro[] = [base, { ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA }]
  if (casas <= CASAS_DO_APERTO) rodadas.push({ ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA, reservada: soOsArcos(grade), frenteDaPia: Math.min(base.frenteDaPia, FRENTE_DA_PIA_NO_APERTO) })
  for (const b of rodadas) {
    // A 3ª só quando as outras não deram nada: o aperto nunca troca um banheiro que fechou com a pia de frente livre.
    if (b !== rodadas[0] && b !== rodadas[1] && melhor !== null) break
    for (const fundo of fundos) {
      const feito = noFundo(b, fundo)
      if (feito === null) continue
      if (melhor === null || feito.nota > melhor.nota) melhor = feito
    }
    // O melhor dos fundos da rodada (mais peças no empate), não o primeiro que fecha: o banheiro pequeno tem pouca parede.
    if (melhor !== null && melhor.nota >= bom) return melhor.arranjo
  }
  return melhor?.arranjo ?? null
}

/** O ponto de partida da busca do melhor fundo; vem de função para o tipo não estreitar a `null` antes dos laços. */
function nenhumAinda(): { nota: number; arranjo: Arranjo } | null {
  return null
}

/** A reserva só com o arco de cada porta (a 3ª rodada). */
function soOsArcos(grade: GradeDaSala): Uint8Array {
  const r = new Uint8Array(grade.dentro.length)
  for (const p of grade.portas) for (const i of p.frente[0] ?? [p.ancora]) r[i] = 1
  return r
}

/** A ordem do banho: antes do vaso e da pia (ele é o maior), depois deles, ou sem ele. */
type OrdemDoBanho = 'antes' | 'depois' | 'sem'

/** O banheiro com o norte local na parede `fundo`; o foco que não fica de pé no mundo troca de lugar (`VOLTAS_DO_FOCO`). */
function noFundo(b: BaseDoBanheiro, fundo: Lado): { nota: number; arranjo: Arranjo } | null {
  const fora = new Set<string>()
  const ordens: readonly OrdemDoBanho[] = b.querBanho ? ['antes', 'depois', 'sem'] : ['sem']
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  for (let v = 0; v < VOLTAS_DO_FOCO; v += 1) {
    const falhas: string[] = []
    for (const ordem of ordens) {
      const feito = tentarNoFundo(b, fundo, fora, ordem)
      if (feito.arranjo === null) {
        falhas.push(...feito.lugares)
        continue
      }
      if (melhor === null || feito.nota > melhor.nota) melhor = { nota: feito.nota, arranjo: feito.arranjo }
      break
    }
    if (melhor !== null && melhor.nota >= NOTA_DO_VASO + NOTA_DA_PIA + (b.querBanho ? NOTA_DO_BANHO : 0)) break
    if (falhas.length === 0) break
    for (const f of falhas) fora.add(f)
  }
  return melhor
}

const chave = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`

/** O id da peça da variante com o tipo; senão, `senao`. */
const idDo = (b: BaseDoBanheiro, tipo: TipoMobilia, senao: string = tipo): string => idDaPeca(b.variante, tipo, senao)

/** O foco posto: o vaso, a pia e o banho (os firmes), e os outros de fila (o coletivo). */
interface Foco {
  readonly vaso: Posta
  readonly pia: Posta
  readonly banho: Posta | null
}

function tentarNoFundo(b: BaseDoBanheiro, fundo: Lado, fora: ReadonlySet<string>, ordem: OrdemDoBanho): { nota: number; arranjo: Arranjo | null; lugares: readonly string[] } {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const k: Banheiro = {
    s,
    epoca: b.epoca,
    padrao: b.padrao,
    // Os nomes da sala de estar não valem aqui (o banheiro não tem grupo de assentos).
    nomes: { foco: 'vaso', assento: 'assento', poltrona: () => 'poltronas', tapete: null },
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
    toca: TOCA_DO_BANHEIRO,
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
  const foco = montar(k, b, ordem)
  if (foco === null) return { nota: -1, arranjo: null, lugares: k.lugaresFirmes }
  completar(k, b, foco)
  // O vaso, a pia e o banho não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, trocam de lugar.
  const firmes = new Set([foco.vaso, foco.pia, ...(foco.banho === null ? [] : [foco.banho])].map((p) => chave(p.col)))
  const firme = (p: PecaPosta): boolean => firmes.has(chave(p))
  const final = noMundo(s)
  if (final.recusadas.some(firme)) return { nota: -1, arranjo: null, lugares: k.lugaresFirmes }
  const pecas = chegaNoMundo(b.grade, final.pecas, firme)
  if (pecas === null) return { nota: -1, arranjo: null, lugares: k.lugaresFirmes }
  const n = pecas.filter((p) => contaNaRegua(p.tipo)).length
  const tem = (tipos: ReadonlySet<TipoMobilia>): boolean => pecas.some((p) => tipos.has(p.tipo))
  const nota = (tem(VASOS) ? NOTA_DO_VASO : 0) + (tem(PIAS) ? NOTA_DA_PIA : 0) + (tem(BANHOS) ? NOTA_DO_BANHO : 0) + (n >= b.piso ? 2 : 0) + (n <= b.teto ? 1 : 0) + n / 100
  return { nota, arranjo: { pecas, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, lugares: k.lugaresFirmes }
}

/** As peças que contam na régua, postas até agora. */
const postas = (k: Banheiro): number => k.s.e.colocadas.filter((c) => contaNaRegua(c.tipo)).length

/** A distância de `ao` ao canto mais perto da parede `lado` (o vaso perto de um canto: B30, B33, B43). */
function aoCanto(k: Banheiro, lado: Lado, ao: number): number {
  const [f0, f1] = lado === 'norte' || lado === 'sul' ? [k.limite.x1, k.limite.x2] : [k.limite.y1, k.limite.y2]
  return Math.min(ao - f0, f1 - ao)
}

/** O comprimento da parede `lado` por dentro (de face a face). */
const comprimentoDa = (k: Banheiro, lado: Lado): number => (lado === 'norte' || lado === 'sul' ? k.limite.x2 - k.limite.x1 : k.limite.y2 - k.limite.y1)

/** Os tipos do vaso, da pia e do banho de cada arrumação, na ordem de preferência. */
function tiposDa(b: BaseDoBanheiro): { vaso: TipoMobilia; pia: TipoMobilia; banhos: readonly TipoMobilia[] } {
  if (b.epoca === 'medieval') {
    const banhos: readonly TipoMobilia[] = b.arrumacao === 'quartoDeBanho' ? ['banheira', 'tinaDeMadeira'] : ['tinaDeMadeira']
    return { vaso: 'privada', pia: 'lavatorioComJarro', banhos }
  }
  if (b.arrumacao === 'coletivo') return { vaso: 'vasoSanitarioModerno', pia: 'gabineteDeBanheiro', banhos: ['chuveiroColetivo'] }
  return { vaso: 'vasoSanitarioModerno', pia: 'gabineteDeBanheiro', banhos: b.padrao === 'pobre' ? ['boxDeChuveiro'] : ['banheiraModerna', 'boxDeChuveiro'] }
}

/** O banho: no canto (a banheira, a tina, o box) com o lado aberto livre; o chuveiro coletivo de costas numa parede. */
function porBanho(k: Banheiro, b: BaseDoBanheiro, tipos: readonly TipoMobilia[]): Posta | null {
  for (const tipo of tipos) {
    const peca = idDo(b, tipo, 'banho')
    const p =
      tipo === 'chuveiroColetivo'
        ? encostar(k, peca, tipo, { frente: b.entrada, firme: true, nota: (lado) => -comprimentoDa(k, lado) })
        : tipo === 'boxDeChuveiro'
          ? encostar(k, peca, tipo, { frente: b.entrada, canto: true, firme: true })
          : encostar(k, peca, tipo, { frente: b.acesso, canto: true, firme: true, frenteNaPonta: ACESSO_NA_PONTA })
    if (p !== null) return p
  }
  return null
}

/** O vaso (B-1): costas na parede, a folga dos lados, a frente livre (1 casa; sem lugar, os 2 pés da USDA), nunca de frente para a porta. */
function porVaso(k: Banheiro, b: BaseDoBanheiro, tipo: TipoMobilia, nota?: (lado: Lado, ao: number) => number, lados?: readonly Lado[]): Posta | null {
  const peca = idDo(b, tipo, 'privada')
  const perto = nota ?? ((lado: Lado, ao: number): number => -0.5 * aoCanto(k, lado, ao))
  for (const frente of [b.frenteDoVaso, FRENTE_MINIMA_DO_VASO]) {
    const p = encostar(k, peca, tipo, { frente, lado: b.ladoDoVaso, naoOlhaAPorta: true, firme: true, nota: perto, ...(lados === undefined ? {} : { lados }) })
    if (p !== null) return p
  }
  return null
}

/** A pia (B-2): costas na parede, longe da parede do lado, 1 casa livre na frente. */
function porPia(k: Banheiro, b: BaseDoBanheiro, tipo: TipoMobilia, nota?: (lado: Lado, ao: number) => number, lados?: readonly Lado[]): Posta | null {
  return encostar(k, idDo(b, tipo, 'pia'), tipo, {
    frente: b.frenteDaPia,
    ladoDaParede: b.ladoDaPia,
    firme: true,
    ...(nota === undefined ? {} : { nota }),
    ...(lados === undefined ? {} : { lados }),
  })
}

/** O vaso, a pia e o banho de cada arrumação; `null` = sem o vaso ou sem a pia (o próximo lugar, o próximo fundo). */
function montar(k: Banheiro, b: BaseDoBanheiro, ordem: OrdemDoBanho): Foco | null {
  const t = tiposDa(b)
  let banho = ordem === 'antes' ? porBanho(k, b, t.banhos) : null
  if (ordem === 'antes' && banho === null) return null
  // No coletivo, a 1ª privada vai à parede mais comprida: a fila (B-10) cabe nela.
  const vaso = porVaso(k, b, t.vaso, b.arrumacao === 'coletivo' ? (lado) => comprimentoDa(k, lado) : undefined)
  if (vaso === null) return null
  // A pia noutra parede que a do vaso, de preferência (C: B30, B33; o pequeno também os põe frente a frente, B2).
  const pia = porPia(k, b, t.pia, (lado) => (lado === vaso.lado ? -0.5 : 0))
  if (pia === null) return null
  if (ordem === 'depois') banho = porBanho(k, b, t.banhos)
  if (b.arrumacao === 'coletivo') emFila(k, b, t, vaso, pia, banho)
  return { vaso, pia, banho }
}

/** Quantos de cada fila no coletivo (B12: 6 baias e 6 lavatórios em 46 casas). */
const naFila = (casas: number, porCasas: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(casas / porCasas)))

/**
 * B-10: as privadas em fila na parede da primeira, as pias na parede delas e os chuveiros na deles: cada fila só na
 * parede da primeira peça, a seguinte o mais perto da anterior (sem lugar, a fila para; nada de fila partida em 2 paredes).
 */
function emFila(k: Banheiro, b: BaseDoBanheiro, t: ReturnType<typeof tiposDa>, vaso: Posta, pia: Posta, banho: Posta | null): void {
  const fila = (primeira: Posta, quantas: number, por: (nota: (lado: Lado, ao: number) => number, lados: readonly Lado[]) => Posta | null): void => {
    let ultima = primeira
    for (let i = 1; i < quantas && postas(k) < k.alvo; i += 1) {
      const ref = ultima
      const proxima = por((_lado, ao) => -Math.abs(ao - ref.ao), [ref.lado])
      if (proxima === null) return
      ultima = proxima
    }
  }
  fila(vaso, naFila(b.casas, 8, 2, 4), (nota, lados) => porVaso(k, b, t.vaso, nota, lados))
  fila(pia, naFila(b.casas, 12, 1, 3), (nota, lados) => porPia(k, b, t.pia, nota, lados))
  if (banho !== null && t.banhos[0] === 'chuveiroColetivo')
    fila(banho, naFila(b.casas, 8, 2, 4), (nota, lados) => encostar(k, idDo(b, 'chuveiroColetivo', 'banho'), 'chuveiroColetivo', { frente: b.entrada, nota, lados }))
}

/** Uma peça de completar: o tipo e como ela entra. */
interface Extra {
  readonly tipo: TipoMobilia
  /** Colada no vaso, na pia ou no banho (a ponta da mesma parede). */
  readonly colada?: 'vaso' | 'pia' | 'banho'
  /** Junto (a até `JUNTO`) do banho, ou do banho e da pia. */
  readonly junto?: 'banho' | 'banhoOuPia'
  readonly ate?: number
  readonly canto?: boolean
  readonly frente: number
  readonly repete?: boolean
  /** Só a partir desta riqueza. */
  readonly rico?: boolean
  /** Só sem a tina (o balde da tina fica nela, B-11). */
  readonly semBanho?: boolean
}

/**
 * O que completa cada arrumação até o alvo (banheiro.md §3): na A, o balde colado na tina, o banquinho e o braseiro
 * junto dela; na C, a toalha perto do banho, a cadeira encostada e o cesto; na D, o papel ao lado do vaso, a lixeira
 * colada na pia, a toalha perto do banho, o armário, o cesto, o bidê e os frascos no rico; no coletivo, o armário de
 * vestiário e o banco (no medieval, o braseiro de canto e o balde).
 */
function extrasDa(b: BaseDoBanheiro): readonly Extra[] {
  if (b.arrumacao === 'tinaELatrina')
    return [
      { tipo: 'balde', colada: 'banho', frente: 0 }, { tipo: 'banqueta', junto: 'banho', ate: BANCO_DA_TINA, frente: 0 },
      { tipo: 'braseiro', junto: 'banho', ate: FOGO_DA_TINA, frente: 0 }, { tipo: 'cestoDeVime', colada: 'vaso', frente: 0 },
      { tipo: 'balde', colada: 'pia', frente: 0, semBanho: true }, { tipo: 'prateleiraDeToalhas', junto: 'banhoOuPia', ate: TOALHA_DO_BANHO, frente: FRENTE_SOLTA },
      { tipo: 'banqueta', frente: 0 }, { tipo: 'caldeirao', junto: 'banho', ate: FOGO_DA_TINA, frente: 0 },
    ]
  if (b.arrumacao === 'quartoDeBanho')
    return [
      { tipo: 'toalheiro', junto: 'banhoOuPia', ate: TOALHA_DO_BANHO, frente: FRENTE_SOLTA }, { tipo: 'cadeira', frente: FRENTE_SOLTA },
      { tipo: 'prateleiraDeToalhas', junto: 'banhoOuPia', ate: TOALHA_DO_BANHO, frente: FRENTE_SOLTA }, { tipo: 'cestoDeVime', canto: true, frente: 0 },
      { tipo: 'balde', colada: 'banho', frente: 0 }, { tipo: 'banqueta', junto: 'banho', ate: BANCO_DA_TINA, frente: 0 }, { tipo: 'banqueta', frente: 0 },
    ]
  if (b.arrumacao === 'coletivo')
    return b.epoca === 'medieval'
      ? [{ tipo: 'braseiro', junto: 'banho', ate: FOGO_DA_TINA, frente: 0 }, { tipo: 'bancoCorrido', frente: FRENTE_SOLTA }, { tipo: 'balde', colada: 'banho', frente: 0 }, { tipo: 'banqueta', frente: 0, repete: true }]
      : [{ tipo: 'armarioDeVestiario', frente: FRENTE_SOLTA, repete: true }, { tipo: 'bancoCorrido', frente: FRENTE_SOLTA }, { tipo: 'lixeiraDePedal', colada: 'pia', frente: 0 }]
  return [
    { tipo: 'portaPapel', colada: 'vaso', frente: 0 }, { tipo: 'lixeiraDePedal', colada: 'pia', frente: 0 },
    { tipo: 'toalheiro', junto: 'banhoOuPia', ate: TOALHA_DO_BANHO, frente: FRENTE_SOLTA }, { tipo: 'bide', colada: 'vaso', frente: FRENTE_MINIMA_DO_VASO, rico: true },
    { tipo: 'armarioDeBanheiro', frente: FRENTE_SOLTA }, { tipo: 'cestoDeRoupa', canto: true, frente: 0 }, { tipo: 'prateleiraDeFrascos', frente: FRENTE_SOLTA, rico: true },
    { tipo: 'prateleiraDeToalhas', junto: 'banhoOuPia', ate: TOALHA_DO_BANHO, frente: FRENTE_SOLTA }, { tipo: 'banqueta', junto: 'banho', ate: BANCO_DA_TINA, frente: 0 },
  ]
}

/** As peças do foco (o vaso, a pia e o banho): o alvo nunca fica abaixo delas, nem na quantidade Pouca. */
const PECAS_DO_FOCO = 3

/** Quantas voltas na lista de completar (a 2ª e a 3ª só com o que repete). */
const VOLTAS_DO_EXTRA = 3

/** O tapete e o box da suíte (B39), depois as peças de completar até o alvo da régua, uma de cada por volta. */
function completar(k: Banheiro, b: BaseDoBanheiro, foco: Foco): void {
  const { vaso, pia, banho } = foco
  if (banho !== null && b.op.tapete !== false && b.arrumacao !== 'coletivo' && b.arrumacao !== 'tinaELatrina') tapeteNaFrente(k, idDo(b, 'tapeteDeBanheiro', 'tapete'), 'tapeteDeBanheiro', banho)
  const segundo =
    b.epoca === 'moderno' && b.padrao === 'rico' && b.arrumacao === 'moderno' && b.op.boxDaSuite !== false && b.casas >= CASAS_DO_BOX_DA_SUITE && banho?.col.tipo === 'banheiraModerna'
      ? encostar(k, idDo(b, 'boxDeChuveiro', 'box'), 'boxDeChuveiro', { frente: b.entrada, canto: true })
      : null
  const banhos = [banho, segundo].filter((p): p is Posta => p !== null)
  const ref = (qual: 'vaso' | 'pia' | 'banho'): Posta | null => (qual === 'vaso' ? vaso : qual === 'pia' ? pia : (banhos[0] ?? null))
  const extras = extrasDa(b)
  for (let v = 0; v < VOLTAS_DO_EXTRA; v += 1) {
    let pos = 0
    for (const e of extras) {
      if (postas(k) >= k.alvo) return
      if ((v > 0 && e.repete !== true) || (e.rico === true && b.padrao !== 'rico') || (e.semBanho === true && banhos.length > 0)) continue
      const id = idDo(b, e.tipo)
      let feita: Posta | null = null
      if (e.colada !== undefined) {
        const r = ref(e.colada)
        // O papel e o bidê ficam além da folga do lado do vaso (B-1); o resto colado.
        if (r !== null) feita = colarAoLado(k, id, e.tipo, r, e.colada === 'vaso' ? b.ladoDoVaso + COLA : COLA, e.frente)
      } else {
        const de = e.junto === 'banho' ? banhos : e.junto === 'banhoOuPia' ? [...banhos, pia] : []
        if (e.junto !== undefined && de.length === 0) continue
        feita = encostar(k, id, e.tipo, {
          frente: e.frente,
          ...(e.canto === true ? { canto: true } : {}),
          ...(e.junto === undefined ? {} : { junto: { de: de.map((p) => p.ret), ate: e.ate ?? TOALHA_DO_BANHO } }),
        })
      }
      if (feita !== null) pos += 1
    }
    if (pos === 0) return
  }
}
