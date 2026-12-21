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
import {
  aquecedorNaCabeceira, BAIA, comEspelhos, emendar, type ExtraDoBanheiro, extrasComImagem, filaDeBaias, LATRINA_DE_BANCO, longeDoAquecedor, longeDoMictorio, porBaia, porMictorio, type SorteDoLote, sorteDoLote,
  TINA_COM_DOSSEL, tiposComImagem, type TiposDoFoco,
} from './lote2DoBanheiro'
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

// Com os objetos de imagem (3ª volta, `lote2DoBanheiro.ts`): a caixa-sanitária, a latrina de banco e a baia são o vaso; a
// pia de coluna e a de 2 cubas, a pia; a banheira de pés e a tina com dossel, o banho.
const VASOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['privada', 'vasoSanitarioModerno', 'caixaSanitaria', 'caixaSanitariaAberta', LATRINA_DE_BANCO, BAIA])
const PIAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['lavatorioComJarro', 'gabineteDeBanheiro', 'piaDeColuna', 'piaDupla'])
const BANHOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['tinaDeMadeira', 'banheira', 'banheiraModerna', 'boxDeChuveiro', 'chuveiroColetivo', 'banheiraDePes', TINA_COM_DOSSEL])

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
  readonly quantidade?: QuantidadeDoInterior
  /** Os objetos de imagem (`OpcoesDoBanheiro.objetosDeImagem`) e a sorte deles, tirada uma vez (`lote2DoBanheiro.ts`). */
  readonly comImagem: boolean
  readonly lote: SorteDoLote
  /** A rodada refeita como antes da imagem (a peça principal e a régua): só ganha quando fecha ou traz o banho. */
  readonly focoDeAntes?: boolean
}

/** A sorte do lote com a imagem desligada: nada sorteado. */
const SEM_LOTE: SorteDoLote = { comBebe: false, betulaPrimeiro: false }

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
  // A sorte do lote só corre com a imagem ligada: desligada, o banheiro de antes sai igual byte a byte.
  const comImagem = op.objetosDeImagem !== false
  // As rodadas de antes da imagem (a peça principal e a régua, abaixo) repetem os sorteios do começo, o do lote inclusive:
  // saem iguais ao banheiro de antes (com outra sorte, o s144 3x3 da A ficava sem a tina que tinha).
  const sorteDeNovo = repetidora(sorte)
  const lote = comImagem ? sorteDoLote({ arrumacao, epoca: o.epoca, padrao: o.padrao, casas }, o.quantidade, sorteDeNovo.gravar) : SEM_LOTE
  const base: BaseDoBanheiro = {
    ...(o.quantidade === undefined ? {} : { quantidade: o.quantidade }),
    comImagem,
    lote,
    grade, variante, arrumacao, reservada, alem: 1, sorte, epoca: o.epoca, padrao: o.padrao, casas, alvo, piso, teto, querBanho, op,
    frenteDoVaso: naFaixa(FRENTE_DO_VASO, op.frenteDoVaso), ladoDoVaso: naFaixa(LADO_DO_VASO, op.ladoDoVaso), frenteDaPia: naFaixa(FRENTE_DA_PIA, op.frenteDaPia),
    ladoDaPia: naFaixa(LADO_DA_PIA, op.ladoDaPia), acesso: naFaixa(ACESSO_DO_BANHO, op.acessoDoBanho), entrada: naFaixa(ENTRADA_DO_BOX, op.entradaDoBox),
  }
  const bom = NOTA_DO_VASO + NOTA_DA_PIA + (querBanho ? NOTA_DO_BANHO : 0) + NOTA_DA_REGUA
  // L-18, L-19 (polimento B): os espelhos entram depois da nota, no arranjo escolhido.
  const pronto = (a: Arranjo): Arranjo => (comImagem ? { ...a, pecas: comEspelhos(grade, a.pecas, arrumacao, o.padrao) } : a)
  let melhor: { nota: number; arranjo: Arranjo } | null = nenhumAinda()
  // A 2ª rodada, só quando nenhum fundo fechou: só o arco da porta, e a pegada pode passar da face para a casa da faixa.
  // A 3ª, só no banheiro de 6 casas (o 2x3 de parede grossa ou de 2 portas, em que a pia não tem 1 casa livre na frente sem
  // tapar a porta): só os arcos ficam guardados (o caminho entre as portas, não), e a frente da pia cai a `FRENTE_DA_PIA_NO_APERTO`.
  const segunda: BaseDoBanheiro = { ...base, alem: 0, tocaNaReserva: ENTRA_NA_FAIXA }
  // A PEÇA PRINCIPAL e a régua (3ª volta): as 2 rodadas com a imagem que não fecham (sem o banho, sem a régua) vão de novo
  // com o vaso, a pia e o banho de antes (a privada é menor que a caixa-sanitária e a banheira que a tina com dossel: o
  // banho faltava em 34 banheiros e 7 ficavam abaixo do piso); vale o de nota maior.
  // Com a imagem: as 2 rodadas dela gravam a sorte; as de antes (`deAntes`: sem imagem nenhuma) a repetem do começo.
  const comSorte = (b: BaseDoBanheiro, de: () => number): BaseDoBanheiro => (comImagem ? { ...b, sorte: de } : b)
  const deAntes = (b: BaseDoBanheiro): BaseDoBanheiro => ({ ...b, comImagem: false, lote: SEM_LOTE, focoDeAntes: true, sorte: sorteDeNovo.repetir })
  const rodadas: BaseDoBanheiro[] = [comSorte(base, sorteDeNovo.gravar), comSorte(segunda, sorteDeNovo.gravar), ...(comImagem ? [deAntes(base), deAntes(segunda)] : [])]
  // O aperto vai como antes da imagem: a caixa-sanitária (0,6 de largura) com a pia de 0,62 deixava sem frente o vaso e a
  // pia de 8 banheiros 3x2 de parede grossa.
  const semFaixa: BaseDoBanheiro = { ...segunda, reservada: soOsArcos(grade), frenteDaPia: Math.min(base.frenteDaPia, FRENTE_DA_PIA_NO_APERTO) }
  const aperto: BaseDoBanheiro = comImagem ? deAntes(semFaixa) : semFaixa
  if (casas <= CASAS_DO_APERTO) rodadas.push(aperto)
  for (const b of rodadas) {
    // O aperto só quando as outras não deram nada: ele nunca troca um banheiro que fechou com a pia de frente livre.
    if (b === aperto && melhor !== null) break
    for (const fundo of fundos) {
      const feito = noFundo(b, fundo)
      if (feito === null) continue
      // O foco de antes só ganha quando fecha a régua ou traz o banho que faltava: na conta de peças pura, a privada menor
      // ganhava sempre (a caixa-sanitária caía de 1.457 para 1.283 na A).
      if (b.focoDeAntes === true && b !== aperto && melhor !== null && feito.nota < bom && !(comOBanho(feito) && !comOBanho(melhor))) continue
      if (melhor === null || feito.nota > melhor.nota) melhor = feito
    }
    // O melhor dos fundos da rodada (mais peças no empate), não o primeiro que fecha: o banheiro pequeno tem pouca parede.
    if (melhor !== null && melhor.nota >= bom) return pronto(melhor.arranjo)
  }
  return melhor === null ? null : pronto(melhor.arranjo)
}

/**
 * A sorte que se repete: `gravar` sorteia e guarda; `repetir` devolve os guardados do começo, na ordem, e depois sorteia
 * (e guarda) os que faltam.
 */
function repetidora(sorte: () => number): { readonly gravar: () => number; readonly repetir: () => number } {
  const gravados: number[] = []
  let lidos = 0
  const gravar = (): number => {
    const v = sorte()
    gravados.push(v)
    return v
  }
  const repetir = (): number => {
    const v = gravados[lidos]
    lidos += 1
    return v ?? gravar()
  }
  return { gravar, repetir }
}

/** O arranjo tem o banho. */
const comOBanho = (f: { readonly arranjo: Arranjo } | null): boolean => f !== null && f.arranjo.pecas.some((p) => BANHOS.has(p.tipo))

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
  // L-4: o aquecedor na cabeceira da banheira de pés, logo depois do foco (depois do completar, a casa ao lado da banheira
  // já estava tomada: 14 de 1.074); a toalha que vem depois fica a 1 casa dele.
  const aquecedor = b.comImagem ? aquecedorNaCabeceira(k, idDo(b, 'aquecedorDeBanho', 'aquecedor'), foco.banho, b.quantidade, () => postas(k) < k.teto) : null
  completar(k, b, foco, aquecedor)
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

/** Os tipos do vaso, da pia e do banho de cada arrumação, na ordem de preferência (o de antes da imagem). */
function tiposDeAntes(b: BaseDoBanheiro): { vaso: TipoMobilia; pia: TipoMobilia; banhos: readonly TipoMobilia[] } {
  if (b.epoca === 'medieval') {
    const banhos: readonly TipoMobilia[] = b.arrumacao === 'quartoDeBanho' ? ['banheira', 'tinaDeMadeira'] : ['tinaDeMadeira']
    return { vaso: 'privada', pia: 'lavatorioComJarro', banhos }
  }
  if (b.arrumacao === 'coletivo') return { vaso: 'vasoSanitarioModerno', pia: 'gabineteDeBanheiro', banhos: ['chuveiroColetivo'] }
  return { vaso: 'vasoSanitarioModerno', pia: 'gabineteDeBanheiro', banhos: b.padrao === 'pobre' ? ['boxDeChuveiro'] : ['banheiraModerna', 'boxDeChuveiro'] }
}

/** Os tipos do foco na ordem de tentativa; com a imagem, os de `lote2DoBanheiro.ts` na frente. O 1º vaso e a 1ª pia de antes dão o id. */
function tiposDa(b: BaseDoBanheiro): TiposDoFoco & { readonly antes: ReturnType<typeof tiposDeAntes> } {
  const antes = tiposDeAntes(b)
  const t = b.comImagem ? tiposComImagem(b, antes) : { vasos: [antes.vaso], pias: [antes.pia], banhos: antes.banhos }
  return { ...t, antes }
}

/** O banho: no canto (a banheira, a tina, o box) com o lado aberto livre; o chuveiro coletivo de costas numa parede. */
function porBanho(k: Banheiro, b: BaseDoBanheiro, tipos: readonly TipoMobilia[]): Posta | null {
  const deAntes = tiposDeAntes(b).banhos
  for (const tipo of tipos) {
    // O banho de imagem leva o id do banho de antes da variante (a principal da B4 é a banheira).
    const peca = idDo(b, deAntes.includes(tipo) ? tipo : (deAntes[0] ?? tipo), 'banho')
    // L-8: a tina com dossel serve pela frente inteira (sem a faixa só na ponta).
    const p =
      tipo === 'chuveiroColetivo'
        ? encostar(k, peca, tipo, { frente: b.entrada, firme: true, nota: (lado) => -comprimentoDa(k, lado) })
        : tipo === 'boxDeChuveiro'
          ? encostar(k, peca, tipo, { frente: b.entrada, canto: true, firme: true })
          : tipo === TINA_COM_DOSSEL
            ? encostar(k, peca, tipo, { frente: b.acesso, canto: true, firme: true })
            : encostar(k, peca, tipo, { frente: b.acesso, canto: true, firme: true, frenteNaPonta: ACESSO_NA_PONTA })
    if (p !== null) return p
  }
  return null
}

/** O vaso (B-1): costas na parede, a folga dos lados, a frente livre (1 casa; sem lugar, os 2 pés da USDA), nunca de frente para a porta. */
function porVaso(k: Banheiro, b: BaseDoBanheiro, tipo: TipoMobilia, nota?: (lado: Lado, ao: number) => number, lados?: readonly Lado[], peca = idDo(b, tipo, 'privada')): Posta | null {
  const perto = nota ?? ((lado: Lado, ao: number): number => -0.5 * aoCanto(k, lado, ao))
  for (const frente of [b.frenteDoVaso, FRENTE_MINIMA_DO_VASO]) {
    const p = encostar(k, peca, tipo, { frente, lado: b.ladoDoVaso, naoOlhaAPorta: true, firme: true, nota: perto, ...(lados === undefined ? {} : { lados }) })
    if (p !== null) return p
  }
  return null
}

/** A pia (B-2): costas na parede, longe da parede do lado, 1 casa livre na frente. */
function porPia(k: Banheiro, b: BaseDoBanheiro, tipo: TipoMobilia, nota?: (lado: Lado, ao: number) => number, lados?: readonly Lado[], peca = idDo(b, tipo, 'pia'), longe: ReturnType<typeof longeDoMictorio> = {}): Posta | null {
  return encostar(k, peca, tipo, {
    ...longe,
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
  const notaDoVaso = b.arrumacao === 'coletivo' ? (lado: Lado): number => comprimentoDa(k, lado) : undefined
  // O de imagem leva o id da peça de antes (o vaso e a pia da variante); a baia tem as divisórias dela (L-10).
  const idDoVaso = idDo(b, t.antes.vaso, 'privada')
  const vaso = primeiroQueCabe(t.vasos, (tipo) => (tipo === BAIA ? porBaia(k, idDoVaso, notaDoVaso ?? semNota) : porVaso(k, b, tipo, notaDoVaso, undefined, idDoVaso)))
  if (vaso === null) return null
  // A pia noutra parede que a do vaso, de preferência (C: B30, B33; o pequeno também os põe frente a frente, B2).
  const idDaPia = idDo(b, t.antes.pia, 'pia')
  const pia = primeiroQueCabe(t.pias, (tipo) => porPia(k, b, tipo, (lado) => (lado === vaso.lado ? -0.5 : 0), undefined, idDaPia))
  if (pia === null) return null
  if (ordem === 'depois') banho = porBanho(k, b, t.banhos)
  if (b.arrumacao === 'coletivo') emFila(k, b, vaso, pia, banho)
  return { vaso, pia, banho }
}

const semNota = (): number => 0

/** O primeiro tipo, na ordem, que `por` consegue pôr. */
function primeiroQueCabe(tipos: readonly TipoMobilia[], por: (tipo: TipoMobilia) => Posta | null): Posta | null {
  for (const tipo of tipos) {
    const p = por(tipo)
    if (p !== null) return p
  }
  return null
}

/** Quantos de cada fila no coletivo (B12: 6 baias e 6 lavatórios em 46 casas). */
const naFila = (casas: number, porCasas: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(casas / porCasas)))

/**
 * B-10: as privadas em fila na parede da primeira, as pias na parede delas e os chuveiros na deles: cada fila só na
 * parede da primeira peça, a seguinte o mais perto da anterior (sem lugar, a fila para; nada de fila partida em 2 paredes).
 */
function emFila(k: Banheiro, b: BaseDoBanheiro, vaso: Posta, pia: Posta, banho: Posta | null): void {
  const cabe = (): boolean => postas(k) < k.alvo
  const fila = (primeira: Posta, quantas: number, por: (nota: (lado: Lado, ao: number) => number, lados: readonly Lado[]) => Posta | null): void => {
    let ultima = primeira
    for (let i = 1; i < quantas && cabe(); i += 1) {
      const ref = ultima
      const proxima = por((_lado, ao) => -Math.abs(ao - ref.ao), [ref.lado])
      if (proxima === null) return
      ultima = proxima
    }
  }
  const tipoDoVaso = vaso.col.tipo
  // L-9: o banco de 4 furos já é a fila; L-10: as baias emendadas.
  if (tipoDoVaso === BAIA) filaDeBaias(k, vaso.col.peca, vaso, naFila(b.casas, 8, 2, 4), cabe)
  else if (tipoDoVaso !== LATRINA_DE_BANCO) fila(vaso, naFila(b.casas, 8, 2, 4), (nota, lados) => porVaso(k, b, tipoDoVaso, nota, lados, vaso.col.peca))
  // L-11: o mictório numa parede só dele, antes da fila das pias (depois dela, 2 de 134), que fica a 1 casa dele.
  const mictorio = b.comImagem && b.epoca === 'moderno' && cabe() ? porMictorio(k, idDo(b, 'mictorioDeCalha', 'mictorio')) : null
  fila(pia, naFila(b.casas, 12, 1, 3), (nota, lados) => porPia(k, b, pia.col.tipo, nota, lados, pia.col.peca, longeDoMictorio(mictorio)))
  if (banho !== null && banho.col.tipo === 'chuveiroColetivo')
    fila(banho, naFila(b.casas, 8, 2, 4), (nota, lados) => encostar(k, idDo(b, 'chuveiroColetivo', 'banho'), 'chuveiroColetivo', { frente: b.entrada, nota, lados }))
}

/** Uma peça de completar: o tipo e como ela entra (desde a 3ª volta, em `lote2DoBanheiro.ts`, com a bacia e o lance). */
type Extra = ExtraDoBanheiro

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
function completar(k: Banheiro, b: BaseDoBanheiro, foco: Foco, aquecedor: Posta | null): void {
  const { vaso, pia, banho } = foco
  if (banho !== null && b.op.tapete !== false && b.arrumacao !== 'coletivo' && b.arrumacao !== 'tinaELatrina') tapeteNaFrente(k, idDo(b, 'tapeteDeBanheiro', 'tapete'), 'tapeteDeBanheiro', banho)
  const segundo =
    b.epoca === 'moderno' && b.padrao === 'rico' && b.arrumacao === 'moderno' && b.op.boxDaSuite !== false && b.casas >= CASAS_DO_BOX_DA_SUITE && banho?.col.tipo === 'banheiraModerna'
      ? encostar(k, idDo(b, 'boxDeChuveiro', 'box'), 'boxDeChuveiro', { frente: b.entrada, canto: true })
      : null
  const banhos = [banho, segundo].filter((p): p is Posta => p !== null)
  const ref = (qual: 'vaso' | 'pia' | 'banho'): Posta | null => (qual === 'vaso' ? vaso : qual === 'pia' ? pia : (banhos[0] ?? null))
  const extras = b.comImagem ? extrasComImagem(b, extrasDa(b), b.lote) : extrasDa(b)
  for (let v = 0; v < VOLTAS_DO_EXTRA; v += 1) {
    let pos = 0
    for (const e of extras) {
      if (postas(k) >= k.alvo) return
      if ((v > 0 && e.repete !== true) || (e.rico === true && b.padrao !== 'rico') || (e.semBanho === true && banhos.length > 0)) continue
      const id = idDo(b, e.tipo)
      let feita: Posta | null = null
      if (e.colada !== undefined) {
        // L-6, L-7: a bacia na pia, senão no banho.
        const refs = e.colada === 'piaOuBanho' ? [pia, banhos[0] ?? null] : [ref(e.colada)]
        // O papel e o bidê ficam além da folga do lado do vaso (B-1); o resto colado.
        for (const r of refs) if (r !== null && feita === null) feita = colarAoLado(k, id, e.tipo, r, e.colada === 'vaso' ? b.ladoDoVaso + COLA : COLA, e.frente)
      } else {
        const de = e.junto === 'banho' ? banhos : e.junto === 'banhoOuPia' ? [...banhos, pia] : e.junto === 'pia' ? [pia] : []
        if (e.junto !== undefined && de.length === 0) continue
        feita = encostar(k, id, e.tipo, {
          frente: e.frente,
          ...(e.canto === true ? { canto: true } : {}),
          ...(e.junto === undefined ? {} : { junto: { de: de.map((p) => p.ret), ate: e.ate ?? TOALHA_DO_BANHO } }),
          ...longeDoAquecedor(e.tipo, aquecedor),
        })
      }
      if (feita !== null) pos += 1
      // L-12: o 2º lance de sauna emendado no 1º, na mesma parede.
      if (feita !== null && e.emenda !== undefined && postas(k) < k.alvo && emendar(k, idDo(b, e.emenda), e.emenda, feita, e.frente) !== null) pos += 1
    }
    if (pos === 0) return
  }
}
