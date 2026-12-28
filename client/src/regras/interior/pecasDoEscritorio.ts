import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import { aoLongoNorteSul, medidaNaParede, porExato, type Ret, sobrepoe } from './baseDaSala'
import { type Colocada, pecaNoMundo, type PecaPosta } from './colocacao'
import { cantosDoObjeto, doMundoAoQuadro, type GradeDaSala, type Lado, LADOS, noPoligono, OPOSTO } from './gradeDaSala'
import { idDaPeca, naFaixaDa, portasDoQuarto } from './grupoDoQuarto'
import type { CandidatoDaPeca, PecaDoModelo, VarianteDoInterior } from './modelos'
import { marcar, voltarA } from './pecasDaAdega'
import { type ComPortas, distanciaEntreRets, encostar, type EncostoDoBanheiro, naFrenteDaPorta, type Posta } from './pecasDoBanheiro'
import { alvoDaQuantidade } from './quantidade'
import { PENDURADAS } from './regua/moveis'
import { casasNoMundo } from './lote2DaTaverna'
import { deDentro, pegadaLocal, type PontoLocal } from './salao'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * AS PEÇAS DO ESCRITÓRIO, DO POSTO E DA CELA (22/12/2026, item 17): o que as três arrumações têm em comum
 * (`arrumacaoEscritorio.ts`, `arrumacaoDelegacia.ts`, `arrumacaoCela.ts`), no quadro LOCAL de `salao.ts` (o norte é a
 * parede do fundo) e pela pegada de verdade:
 *   - a TENTATIVA por fundo (`arrumarPelosFundos`): monta o foco e o resto em cada parede que não é a da porta, confere no
 *     mundo e fica com a melhor;
 *   - a CONTA DO CHÃO (`medirOChao`): quanto do chão tem móvel e qual é o maior pedaço vazio. É ela que diz se falta
 *     peça e ONDE: o grupo solto vai para o meio do vazio, e a peça de parede, para a parede que dá nele;
 *   - os GRUPOS: a mesa de quem manda com a cadeira entre ela e o fundo (`mesaDeQuemManda`, EC-1), a mesa com os
 *     assentos em volta (`rodaDeMesa`), a mesa encostada com a cadeira na frente (`mesaNaParede`, EC-7) e o tapete
 *     debaixo do grupo (`tapeteDoGrupo`, EC-9).
 */

/** O passo da malha da conta do chão, em casas. */
const PASSO_DA_MALHA = 0.25
/** O maior vazio que ainda parece passagem e não sala vazia, em parte do chão (a régua reprova acima de 0,35). */
export const VAZIO_BOM = 0.32
/** Abaixo disto de chão, em casas², a sala é pequena: o vazio dela é a passagem. */
const VAZIO_QUE_CONTA = 11.5
/** Da mesa ao assento dela (0 a 0,25 em `medidas-e-folgas.md`). */
const DA_MESA = 0.08
/** O giro solto da cadeira, em graus: puxada, não largada. */
const GIRO_SOLTO = 9
/** A 1ª tentativa e as trocas de lugar do foco que não fica de pé no mundo. */
const VOLTAS_DO_FOCO = 4
/** O bloco leve: a peça que entra menos que isto numa casa não a toma. */
const TOCA_LEVE = 0.4
/** Na 2ª rodada, o quanto a pegada pode entrar na casa da faixa guardada da porta. */
const ENTRA_NA_FAIXA = 0.12
/** Quanto a peça de parede que dá no maior vazio ganha das outras (a sorte do `encostar` vai até 1). */
const PESO_DO_VAZIO = 1.5
/** Os lugares ao longo de uma parede andam de meia em meia casa. */
const PASSO_DO_MEIO = 0.5
/** O quanto o grupo sai do meio das casas que ele toma, em parte da sobra: a sala não fica no esquadro. */
const FORA_DO_ESQUADRO = 0.5
/** Quantos centros do grupo solto se tentam: os melhores já bastam, e cada um custa uma conferência no mundo. */
const CENTROS_TENTADOS = 40
/** Entre um grupo e outro, pelo menos isto de passagem (medidas-e-folgas.md: 1 casa entre grupos). */
const ENTRE_GRUPOS = 0.9

/** A nota de uma tentativa: o chão coberto e o vazio valem o mesmo, e o fundo oposto à porta desempata. */
const NOTA_DO_CHAO = 4
const NOTA_DO_VAZIO = 4
const NOTA_DO_OPOSTO = 0.8
const NOTA_DA_SORTE = 0.9

/** A peça e o tipo dela. */
export interface Pedida {
  readonly peca: string
  readonly tipo: TipoMobilia
}

/** A ocupação do chão, em centésimos: o piso, o alvo da Média e o teto (o da Muita). */
export interface OcupacaoDoComodo {
  readonly piso: number
  readonly alvo: number
  readonly teto: number
}

/** O estado de uma tentativa: o das peças de parede (`ComPortas`), mais a variante, a cena e a conta do chão. */
export interface Comodo extends ComPortas {
  readonly variante: VarianteDoInterior
  readonly opcoes: OpcoesDaArrumacaoNova
  /** As casas de chão da sala. */
  readonly casas: number
  /** Largura (ao longo do fundo) e fundura da caixa, em casas. */
  readonly largura: number
  readonly fundura: number
  /** O lado local da porta principal. */
  readonly daPorta: Lado
  /** O chão na malha fina: 1 = chão. */
  readonly malha: Malha
  /** A ocupação que se quer, em centésimos do chão, já pela quantidade; e a mínima. */
  readonly quer: number
  readonly minimo: number
  /** Os grupos soltos já postos: outro grupo fica a `ENTRE_GRUPOS` deles. */
  readonly grupos: Ret[]
  /** Cada tapete posto e o grupo que fica em cima dele. */
  readonly tapetes: Map<Colocada, ReadonlySet<Colocada>>
}

interface Malha {
  readonly colunas: number
  readonly linhas: number
  readonly chao: Uint8Array
  readonly pontos: number
}

function malhaDa(a: Pick<Comodo, 's' | 'limite'>): Malha {
  const L = a.limite
  const colunas = Math.max(1, Math.round((L.x2 - L.x1) / PASSO_DA_MALHA))
  const linhas = Math.max(1, Math.round((L.y2 - L.y1) / PASSO_DA_MALHA))
  const chao = new Uint8Array(colunas * linhas)
  let pontos = 0
  for (let l = 0; l < linhas; l += 1)
    for (let c = 0; c < colunas; c += 1) {
      const u = Math.floor(L.x1 + (c + 0.5) * PASSO_DA_MALHA)
      const v = Math.floor(L.y1 + (l + 0.5) * PASSO_DA_MALHA)
      if (!deDentro(a.s, u, v)) continue
      chao[l * colunas + c] = 1
      pontos += 1
    }
  return { colunas, linhas, chao, pontos }
}

/** O chão de uma tentativa: a parte com móvel (0 a 1), a parte do maior retângulo vazio e onde ele está. */
export interface ChaoMedido {
  readonly ocupado: number
  readonly vazio: number
  readonly onde: Ret
}

/** Mede o chão com o que está posto (e com `mais`, o que se pensa em pôr). O tapete tira o vazio, mas não ocupa. */
export function medirOChao(a: Comodo, mais: readonly Ret[] = []): ChaoMedido {
  const { colunas, linhas, chao, pontos } = a.malha
  const L = a.limite
  const cheio = new Uint8Array(chao.length)
  const pinta = (r: Ret, valor: 1 | 2): void => {
    const c1 = Math.max(0, Math.round((r.x1 - L.x1) / PASSO_DA_MALHA))
    const c2 = Math.min(colunas, Math.round((r.x2 - L.x1) / PASSO_DA_MALHA))
    const l1 = Math.max(0, Math.round((r.y1 - L.y1) / PASSO_DA_MALHA))
    const l2 = Math.min(linhas, Math.round((r.y2 - L.y1) / PASSO_DA_MALHA))
    for (let l = l1; l < l2; l += 1) for (let c = c1; c < c2; c += 1) cheio[l * colunas + c] = Math.max(cheio[l * colunas + c], valor)
  }
  let area = 0
  for (const col of a.s.e.colocadas) {
    const r = a.pegadas.get(col)
    if (r === undefined || PENDURADAS.has(col.tipo)) continue
    pinta(r, 1)
    if (!TAPETES.has(col.tipo)) area += (r.x2 - r.x1) * (r.y2 - r.y1)
  }
  for (const r of mais) pinta(r, 1)
  const altura = new Uint16Array(colunas)
  let [maior, onde]: [number, Ret] = [0, { x1: 0, y1: 0, x2: 0, y2: 0 }]
  for (let l = 0; l < linhas; l += 1) {
    const pilha: number[] = []
    for (let c = 0; c <= colunas; c += 1) {
      const h = c === colunas || chao[l * colunas + c] === 0 || cheio[l * colunas + c] !== 0 ? 0 : altura[c] + 1
      while (pilha.length > 0 && altura[pilha[pilha.length - 1]] >= h) {
        const topo = altura[pilha[pilha.length - 1]]
        pilha.pop()
        const de = pilha.length === 0 ? 0 : pilha[pilha.length - 1] + 1
        if (topo * (c - de) > maior) {
          maior = topo * (c - de)
          onde = { x1: L.x1 + de * PASSO_DA_MALHA, x2: L.x1 + c * PASSO_DA_MALHA, y1: L.y1 + (l + 1 - topo) * PASSO_DA_MALHA, y2: L.y1 + (l + 1) * PASSO_DA_MALHA }
        }
      }
      if (c === colunas) continue
      altura[c] = h
      pilha.push(c)
    }
  }
  const casa = PASSO_DA_MALHA * PASSO_DA_MALHA
  // O chão pequeno: o vazio é a passagem.
  const vazio = maior * casa <= VAZIO_QUE_CONTA ? Math.min(VAZIO_BOM, maior / pontos) : maior / pontos
  return { ocupado: area / (pontos * casa), vazio, onde }
}

const TAPETES: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['tapete', 'tapeteLongo', 'tapeteLiso', 'tapeteRedondo', 'tapeteRasgado', 'peleDeAnimal', 'esteiraDePalha'])

// --- as peças da variante na cena -------------------------------------------------------------------------------------

const serveNaCena = (a: Comodo, c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
  (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === a.epoca) && (c.padroes === undefined || c.padroes.includes(a.padrao))

const candidatosNaCena = (a: Comodo, lista: readonly CandidatoDaPeca[]): TipoMobilia[] => lista.filter((c) => serveNaCena(a, c)).map((c) => c.tipo)

/** Os tipos da peça `id` da variante que servem na época e na riqueza, numa ordem sorteada (a semente muda a sala). */
export function tiposDa(a: Comodo, id: string): TipoMobilia[] {
  const p = a.variante.pecas.find((x) => x.id === id)
  if (p === undefined || !serveNaCena(a, p)) return []
  return embaralhar(a, candidatosNaCena(a, p.candidatos))
}

/** Os assentos que a variante pede para a mesa `id`; sem eles, `senao`. */
export function assentosDaMesa(a: Comodo, id: string, senao: TipoMobilia): TipoMobilia {
  const p: PecaDoModelo | undefined = a.variante.pecas.find((x) => x.id === id)
  return umDe(a, candidatosNaCena(a, p?.cadeiras?.candidatos ?? [])) ?? senao
}

export function embaralhar<T>(a: Pick<Comodo, 's'>, lista: readonly T[]): T[] {
  return lista
    .map((x) => ({ x, n: a.s.sorte() }))
    .sort((p, q) => p.n - q.n)
    .map((p) => p.x)
}

export const umDe = <T>(a: Pick<Comodo, 's'>, lista: readonly T[]): T | undefined => lista[Math.floor(a.s.sorte() * lista.length)]

/** Sorteia uma chance de 0 a 1. */
export const chance = (a: Pick<Comodo, 's'>, p: number): boolean => a.s.sorte() < p

/** A peça do tipo `tipo` com o id que a variante dá a ela (senão, o próprio tipo). */
export const pecaDe = (a: Comodo, tipo: TipoMobilia): Pedida => ({ peca: idDaPeca(a.variante, tipo), tipo })
export const medieval = (a: Comodo): boolean => a.epoca === 'medieval'

/** A mesa principal da variante e a cadeira de quem senta nela. */
export function mesaPrincipal(a: Comodo): { readonly mesa: Pedida; readonly cadeira: Pedida } | null {
  const id = a.variante.principal
  const tipo = tiposDa(a, id)[0]
  if (tipo === undefined) return null
  return { mesa: { peca: id, tipo }, cadeira: { peca: 'assentos', tipo: assentosDaMesa(a, id, medieval(a) ? 'cadeira' : 'cadeiraGiratoria') } }
}

/**
 * As peças da variante que dizem de quem é a sala (o cofre, a balança, o quadro de chaves), uma de cada, fora a principal
 * e as `postas`. A luz de leitura é da `mesa`: longe dela, no canto, não alumia nada.
 */
export function daVariante(a: Comodo, postas: ReadonlySet<string>, mesa?: Ret): PedidaDeCompletar[] {
  return a.variante.pecas.flatMap((p): PedidaDeCompletar[] => {
    if (p.id === a.variante.principal || postas.has(p.id)) return []
    const tipo = tiposDa(a, p.id)[0]
    if (tipo === undefined || FORA_DA_PAREDE.has(tipo) || ehMovelDoChao(tipo) || ehMovelDeCimaDaMesa(tipo) || (!a.opcoes.enfeites && p.papel === 'enfeite')) return []
    if (tipo === 'luminariaArticulada') return mesa === undefined ? [] : [{ peca: p.id, tipo, junto: { de: [mesa], ate: 1.2 } }]
    return [{ peca: p.id, tipo, precisa: a.casas > SALA_PEQUENA, ...(p.onde.em === 'canto' ? { canto: true } : {}) }]
  })
}
/** O círculo mágico é de culto: não vai no gabinete de estudo. */
const FORA_DA_PAREDE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['circuloMagico'])
/** Até isto a peça da variante só entra se o chão ainda pede. */
const SALA_PEQUENA = 16

// --- a peça de parede ---------------------------------------------------------------------------------------------------

/** A frente que cada móvel pede para se abrir ou usar; o resto fica com `FRENTE_SOLTA`. */
const FRENTE_DE_USO: Partial<Record<TipoMobilia, number>> = {
  lareira: 1, lareiraDeCoifa: 1, salamandra: 0.6, braseiro: 0.4, estanteDeLivros: 0.55, estanteDePocoes: 0.55, armarioDeFerro: 0.55, armario: 0.55, armarioDeVestiario: 0.55, gaveteiroDeArquivo: 0.55,
  gaveteiroDeBoticario: 0.55, suporteDeArmas: 0.55, cofre: 0.55, bau: 0.4, bauDeFerro: 0.4, sofa: 0.6, bancoCorrido: 0.5, bancoDePedra: 0.5, bancoDeEspera: 0.5, bebedouro: 0.5,
}
const FRENTE_SOLTA = 0.35

export interface NaParede extends Partial<EncostoDoBanheiro> {
  /** O peso de ficar na parede que dá no maior vazio (ausente = o de sempre; 0 = tanto faz). */
  readonly noVazio?: number
}

/** A peça de costas numa parede, com a frente de uso livre; primeiro a parede que dá no maior vazio da sala. */
export function naParede(a: Comodo, p: Pedida, o: NaParede = {}): Posta | null {
  const { noVazio = PESO_DO_VAZIO, nota, ...resto } = o
  const { onde } = medirOChao(a)
  const peso = (lado: Lado, ao: number): number => {
    const { comprido, fundo } = medidaNaParede(a, p.tipo, lado)
    const r = naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo + 0.3)
    return (sobrepoe(r, onde) ? noVazio : 0) + (nota?.(lado, ao) ?? 0)
  }
  // Na sala redonda ou torta a beira da caixa fica longe da parede: o lugar em que as costas não chegam nela não vale.
  const semParede = new Set<string>()
  for (;;) {
    const antes = marcar(a)
    const posta = encostar(a, p.peca, p.tipo, { frente: FRENTE_DE_USO[p.tipo] ?? FRENTE_SOLTA, ...resto, nota: (lado, ao) => (semParede.has(`${lado}@${ao.toFixed(2)}`) ? LUGAR_SEM_PAREDE : peso(lado, ao)) })
    if (posta === null || encostaDeVerdade(a, posta.col)) return posta
    voltarA(a, antes)
    const lugar = `${posta.lado}@${posta.ao.toFixed(2)}`
    if (semParede.has(lugar)) return null
    semParede.add(lugar)
  }
}
const LUGAR_SEM_PAREDE = -1e6
/** Das costas à face da parede, no mundo, em casas: até isto a peça está encostada (a régua reprova acima de 0,25). */
const COSTAS_NA_PAREDE = 0.22

/** As costas da peça chegam numa parede de verdade (e não só na beira da caixa da sala). */
function encostaDeVerdade(a: Comodo, col: Colocada): boolean {
  const { paredes, lado } = a.s.g
  if (paredes === undefined) return true
  const p = pecaNoMundo(a.s.g, col, { dx: 0, dy: 0, graus: 0 })
  const giro = (p.giro * Math.PI) / 180
  const costas = { x: p.x + (Math.sin(giro) * p.altura) / 2, y: p.y - (Math.cos(giro) * p.altura) / 2 }
  return paredes.some((w) => {
    const [dx, dy] = [w.x2 - w.x1, w.y2 - w.y1]
    const t = Math.max(0, Math.min(1, ((costas.x - w.x1) * dx + (costas.y - w.y1) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(costas.x - w.x1 - t * dx, costas.y - w.y1 - t * dy) - w.meia <= COSTAS_NA_PAREDE * lado
  })
}

/** As iguais em linha numa parede só, uma colada na outra (PG-3: as armas); devolve quantas entraram. */
export function emLinha(a: Comodo, p: Pedida, quantas: number, o: NaParede = {}): number {
  const primeira = quantas > 0 ? naParede(a, p, o) : null
  if (primeira === null) return 0
  let postas = 1
  while (postas < quantas && naParede(a, p, { ...o, lados: [primeira.lado], junto: { de: [primeira.ret], ate: (postas - 1) * primeira.comprido + 0.3 } }) !== null) postas += 1
  return postas
}

/** Quanto do teto de peças falta (o mestre escolhe o teto; o assento conta). */
const sobraDePecas = (a: Comodo): number => a.teto - a.s.e.colocadas.length

/** A sala já tem o que se quer: o chão coberto pela quantidade e nenhum pedaço grande vazio. */
export function bastaDeMoveis(a: Comodo): boolean {
  const m = medirOChao(a)
  return m.ocupado * 100 >= a.quer && m.vazio <= VAZIO_BOM
}

/** Quantas do mesmo tipo a lista de completar põe na sala: o que não está aqui vai uma vez só. */
const QUANTAS_IGUAIS: Partial<Record<TipoMobilia, number>> = {
  estanteDeLivros: 4, armarioDeFerro: 3, bau: 2, bauDeFerro: 2, vaso: 2, candelabroDeChao: 2, barril: 3, caixa: 2, bancoCorrido: 2, cadeiraDePlastico: 5, suporteDeArmas: 3, bancoDePedra: 2, braseiro: 1, esteiraDePalha: 3, armarioDeVestiario: 3, poltrona: 2, armario: 2, gaveteiroDeArquivo: 3, bancoDeEspera: 2,
}

export type PedidaDeCompletar = Pedida & NaParede & { readonly precisa?: boolean }

/**
 * Completa a sala com a lista, uma peça por vez, até ter o que se quer; a lista que acaba antes volta do começo, sem passar
 * de `QUANTAS_IGUAIS`. A `precisa` entra mesmo com o chão já coberto: é o que diz o que a sala é (o quadro de chaves).
 */
export function completar(a: Comodo, lista: readonly PedidaDeCompletar[]): void {
  // Sem lugar uma vez, sem lugar depois: cada peça posta só tira espaço, e procurar de novo é o que mais custa.
  const semLugar = new Set<PedidaDeCompletar>()
  const aMais = a.opcoes.quantidade === 'cheia' ? 1 : 0
  for (let volta = 0; volta < VOLTAS_DA_LISTA; volta += 1) {
    let postas = 0
    for (const pedida of lista) {
      if (sobraDePecas(a) <= 0) return
      const { peca, tipo, precisa, ...o } = pedida
      if (semLugar.has(pedida) || (!a.opcoes.enfeites && SO_ENFEITE.has(tipo))) continue
      if ((precisa !== true || volta > 0) && medirOChao(a).ocupado * 100 >= a.quer) continue
      if (a.s.e.colocadas.filter((c) => c.tipo === tipo).length >= (QUANTAS_IGUAIS[tipo] ?? 1) + aMais) continue
      if (naParede(a, { peca, tipo }, o) === null) semLugar.add(pedida)
      else postas += 1
    }
    if (postas === 0) return
  }
}
const VOLTAS_DA_LISTA = 3
/** O que a lista de completar põe só pela beleza: sai quando o mestre desliga os Enfeites. */
const SO_ENFEITE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['vaso', 'quadroDeAvisos', 'candelabroDeChao'])

// --- os grupos soltos ---------------------------------------------------------------------------------------------------

const alarga = (r: Ret, por: number): Ret => ({ x1: r.x1 - por, y1: r.y1 - por, x2: r.x2 + por, y2: r.y2 + por })
const uniao = (rs: readonly Ret[]): Ret => ({ x1: Math.min(...rs.map((r) => r.x1)), y1: Math.min(...rs.map((r) => r.y1)), x2: Math.max(...rs.map((r) => r.x2)), y2: Math.max(...rs.map((r) => r.y2)) })
const naVolta = (c: PontoLocal, w: number, h: number): Ret => ({ x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 })

/** Um assento da mesa: de que lado fica e quanto anda ao longo dele, do meio. */
export interface AssentoPedido extends Pedida {
  readonly lado: Lado
  readonly ao?: number
  readonly folga?: number
  /** Um pouco torto, como quem levantou agora. */
  readonly solto?: boolean
}

/** Um assento colado na mesa `r`, virado para ela. */
function assentoDa(a: Comodo, r: Ret, p: AssentoPedido): Colocada | null {
  const { w, h } = pegadaLocal(a.s, p.tipo, p.lado)
  const solto = p.solto === true && Math.max(w, h) <= 0.7
  // A quina da cadeira torta avança para a mesa: ela fica um pouco mais longe.
  const fora = (p.folga ?? DA_MESA) + (solto ? 0.05 : 0)
  const [cx, cy, ao] = [(r.x1 + r.x2) / 2, (r.y1 + r.y2) / 2, p.ao ?? 0]
  const centro: PontoLocal =
    p.lado === 'norte' ? { x: cx + ao, y: r.y1 - fora - h / 2 } : p.lado === 'sul' ? { x: cx + ao, y: r.y2 + fora + h / 2 } : p.lado === 'oeste' ? { x: r.x1 - fora - w / 2, y: cy + ao } : { x: r.x2 + fora + w / 2, y: cy + ao }
  const col = porExato(a, p.peca, p.tipo, centro, p.lado, { chegada: LADOS.filter((l) => l !== OPOSTO[p.lado]) })
  if (col !== null && solto) a.s.giros.set(col, (a.s.sorte() * 2 - 1) * GIRO_SOLTO)
  return col
}

/** Um grupo solto posto: as peças dele e a caixa que elas tomam. */
export interface GrupoPosto {
  readonly cols: readonly Colocada[]
  readonly mesa: Ret
  readonly caixa: Ret
}

/** Monta um grupo inteiro de pé no mundo, ou nada. `chave` é o lugar dele: o que falhou no mundo não volta. */
function emGrupoFirme(a: Comodo, chave: string, montar: () => Ret | null): GrupoPosto | null {
  if (a.fora.has(chave)) return null
  const antes = marcar(a)
  const mesa = montar()
  if (mesa === null || !a.deEmPe()) {
    voltarA(a, antes)
    return null
  }
  const cols = a.s.e.colocadas.slice(antes.pecas)
  const caixa = uniao(cols.map((c) => a.pegadas.get(c) ?? mesa))
  a.lugaresFirmes.push(chave)
  for (const c of cols) a.firmes.add(c)
  a.grupos.push(caixa)
  return { cols, mesa, caixa }
}

/**
 * Os meios de um comprimento de `w` casas que tomam o menor número de casas inteiras (quem anda a pé precisa da casa
 * livre): o meio do vão de `ceil(w)` casas, um pouco fora do esquadro.
 */
export function meiosNasCasas(a: Pick<Comodo, 's'>, w: number, primeira: number, ultima: number): number[] {
  const n = Math.ceil(w - 0.02)
  const sobra = Math.max(0, n - w)
  return Array.from({ length: Math.max(0, ultima - primeira + 2 - n) }, (_, k) => primeira + k + n / 2 + (a.s.sorte() - 0.5) * sobra * FORA_DO_ESQUADRO)
}

/**
 * Os centros para um bloco de `w` x `h` solto na sala, os que mais quebram o maior vazio primeiro, longe dos outros
 * grupos, das portas e a `daParede` das paredes. A sorte mexe na ordem dos parecidos.
 */
function centrosNoVazio(a: Comodo, w: number, h: number, daParede = 0.6, sorteio = 0.05): PontoLocal[] {
  const L = a.limite
  const out: { p: PontoLocal; nota: number }[] = []
  for (const y of meiosNasCasas(a, h, a.s.v1, a.s.v2))
    for (const x of meiosNasCasas(a, w, a.s.u1, a.s.u2)) {
      const p = { x, y }
      if (y - h / 2 < L.y1 + daParede || y + h / 2 > L.y2 - daParede || x - w / 2 < L.x1 + daParede || x + w / 2 > L.x2 - daParede) continue
      const r = naVolta(p, w, h)
      if (naFrenteDaPorta(a, r) || a.grupos.some((g) => distanciaEntreRets(g, r) < ENTRE_GRUPOS)) continue
      if (a.s.e.colocadas.some((c) => !c.chao && distanciaEntreRets(a.pegadas.get(c) ?? r, r) < 0.35 && a.pegadas.has(c))) continue
      out.push({ p, nota: medirOChao(a, [r]).vazio + a.s.sorte() * sorteio })
    }
  return out
    .sort((p, q) => p.nota - q.nota)
    .slice(0, CENTROS_TENTADOS)
    .map((x) => x.p)
}

/**
 * Os centros das mesas em FILEIRA para um bloco de `w` x `h` (a mesa e a cadeira dela): colunas e linhas com 1 casa de
 * passagem entre elas, dentro de `onde`, a linha do fundo primeiro. A sorte escolhe de que ponta a fileira começa.
 */
function centrosEmFileira(a: Comodo, w: number, h: number, onde: Ret): PontoLocal[] {
  const eixo = (de: number, ate: number, tamanho: number): number[] => {
    const n = Math.ceil(tamanho - 0.02)
    const [ini, fim] = [Math.ceil(de - 0.3), Math.floor(ate + 0.3)]
    const cabem = Math.floor((fim - ini + 1) / (n + 1))
    if (cabem < 1) return []
    const sobra = fim - ini - (cabem * (n + 1) - 1)
    const comeco = ini + Math.floor(a.s.sorte() * (sobra + 1))
    return Array.from({ length: cabem }, (_, k) => comeco + k * (n + 1) + n / 2)
  }
  const xs = eixo(onde.x1, onde.x2, w)
  return eixo(onde.y1, onde.y2, h).flatMap((y) => embaralhar(a, xs).map((x) => ({ x, y })))
}

export interface PedidoDaRoda {
  readonly mesa: Pedida
  readonly costas?: Lado
  /** Os assentos para a mesa com o comprido em pé (`true`) ou deitado. */
  readonly assentos: (emPe: boolean) => readonly AssentoPedido[]
  /** Os jeitos da mesa: deitada (o comprido ao longo do fundo) ou em pé. */
  readonly jeitos?: readonly boolean[]
  readonly centros?: (w: number, h: number) => readonly PontoLocal[]
  readonly folga?: number
}

/** Uma mesa solta com os assentos em volta, no meio do vazio da sala. */
export function rodaDeMesa(a: Comodo, p: PedidoDaRoda): GrupoPosto | null {
  for (const emPe of p.jeitos ?? embaralhar(a, [false, true])) {
    const costas: Lado = p.costas ?? (emPe ? 'oeste' : 'norte')
    const { w, h } = pegadaLocal(a.s, p.mesa.tipo, costas)
    const assentos = p.assentos(emPe)
    // O bloco inteiro, com os assentos: é ele que fica no vazio.
    const fundoDe = (lado: Lado): number => Math.max(0, ...assentos.filter((x) => x.lado === lado).map((x) => DA_MESA + (aoLongoNorteSul(lado) ? pegadaLocal(a.s, x.tipo, lado).h : pegadaLocal(a.s, x.tipo, lado).w)))
    const [n, s, o, l] = [fundoDe('norte'), fundoDe('sul'), fundoDe('oeste'), fundoDe('leste')]
    const centros = p.centros?.(w, h) ?? centrosNoVazio(a, w + o + l, h + n + s, p.folga).map((c) => ({ x: c.x + (o - l) / 2, y: c.y + (n - s) / 2 }))
    for (const c of centros) {
      const feito = emGrupoFirme(a, `${p.mesa.tipo}@${c.x.toFixed(2)}@${c.y.toFixed(2)}@${costas}`, () => {
        if (porExato(a, p.mesa.peca, p.mesa.tipo, c, costas, { chegada: [] }) === null) return null
        const r = naVolta(c, w, h)
        return assentos.every((x) => assentoDa(a, r, x) !== null) ? r : null
      })
      if (feito !== null) return feito
    }
  }
  return null
}

/** As mesas em fileira, cada uma com a cadeira do lado `lado`; devolve quantas entraram. */
export function emFileira(a: Comodo, mesa: Pedida, cadeira: Pedida, lado: 'norte' | 'sul', quantas: number, onde: Ret): number {
  const costas: Lado = lado === 'norte' ? 'sul' : 'norte'
  const [m, c] = [pegadaLocal(a.s, mesa.tipo, costas), pegadaLocal(a.s, cadeira.tipo, lado)]
  const h = m.h + DA_MESA + c.h
  let postas = 0
  for (const p of centrosEmFileira(a, m.w, h, onde)) {
    if (postas >= quantas) break
    const y = lado === 'norte' ? p.y + (h - m.h) / 2 : p.y - (h - m.h) / 2
    if (rodaDeMesa(a, { mesa, costas, jeitos: [false], centros: () => [{ x: p.x, y }], assentos: () => [{ ...cadeira, lado, solto: true }] }) !== null) postas += 1
  }
  return postas
}

/** Do fundo do bloco de duas mesas de frente uma para a outra, com as cadeiras: as duas, as cadeiras e as folgas. */
const paresDe = (mesa: number, cadeira: number): number => 2 * (mesa + cadeira + DA_MESA)

/**
 * As mesas aos pares, frente a frente, com a cadeira do lado de fora, em ilhas de `colunas` pares colados; devolve quantas
 * mesas entraram. As ilhas ficam em fileira, com 1 casa de passagem entre elas.
 */
export function ilhasDeMesas(a: Comodo, mesa: Pedida, cadeira: Pedida, colunas: number, ilhas: number, onde: Ret): number {
  const [m, c] = [pegadaLocal(a.s, mesa.tipo, 'norte'), pegadaLocal(a.s, cadeira.tipo, 'norte')]
  const w = colunas * m.w
  let postas = 0
  for (const p of centrosEmFileira(a, w, paresDe(m.h, c.h), onde)) {
    if (postas >= ilhas) break
    const feito = emGrupoFirme(a, `ilha${colunas}@${p.x.toFixed(2)}@${p.y.toFixed(2)}`, () => {
      const rs: Ret[] = []
      for (let k = 0; k < colunas; k += 1)
        for (const lado of ['norte', 'sul'] as const) {
          // As duas mesas se encostam na divisa entre duas casas: cada uma na sua fila.
          const centro = { x: p.x - w / 2 + (k + 0.5) * m.w, y: Math.floor(p.y) + ((lado === 'norte' ? -1 : 1) * m.h) / 2 }
          if (porExato(a, mesa.peca, mesa.tipo, centro, OPOSTO[lado], { chegada: [] }) === null) return null
          rs.push(naVolta(centro, m.w, m.h))
          if (assentoDa(a, rs[rs.length - 1], { ...cadeira, lado, folga: 0.1, solto: true }) === null) return null
        }
      return uniao(rs)
    })
    if (feito !== null) postas += 1
  }
  return postas * colunas * 2
}

/** Os assentos em volta da mesa: na comprida, dos dois lados compridos; na redonda, um de cada lado. */
export function emVolta(p: Pedida, quantos: number, emPe: boolean, comprida: boolean): AssentoPedido[] {
  const [a, b]: readonly [Lado, Lado] = emPe ? ['oeste', 'leste'] : ['norte', 'sul']
  if (!comprida) return ([a, b, emPe ? 'norte' : 'oeste', emPe ? 'sul' : 'leste'] as const).slice(0, quantos).map((lado) => ({ ...p, lado, solto: true }))
  const lugares: { lado: Lado; ao: number }[] = [{ lado: a, ao: -0.5 }, { lado: b, ao: 0.5 }, { lado: b, ao: -0.5 }, { lado: a, ao: 0.5 }]
  return lugares.slice(0, quantos).map((x) => ({ ...p, ...x, solto: true }))
}

export interface PedidoDeQuemManda {
  readonly mesa: Pedida
  readonly cadeira: Pedida
  /** Os assentos do outro lado da mesa (0 a 2). */
  readonly visitas: readonly Pedida[]
  /** Da face do fundo às costas da cadeira, na ordem da preferência (EC-1). */
  readonly recuos: readonly number[]
  /** Os meios da mesa ao longo do fundo, na ordem da preferência. */
  readonly aos: readonly number[]
}

/**
 * EC-1 a EC-3: a mesa de quem manda, solta, de frente para a sala, com a cadeira ENTRE ela e a parede do fundo, e as
 * visitas do outro lado. Sem lugar para as duas visitas, uma; por fim, nenhuma.
 */
export function mesaDeQuemManda(a: Comodo, p: PedidoDeQuemManda): GrupoPosto | null {
  const cadeira = pegadaLocal(a.s, p.cadeira.tipo, 'norte')
  const mesa = pegadaLocal(a.s, p.mesa.tipo, 'sul')
  for (let n = p.visitas.length; n >= 0; n -= 1)
    for (const recuo of p.recuos)
      for (const ao of p.aos) {
        const y = a.limite.y1 + recuo + cadeira.h + DA_MESA + mesa.h / 2
        const feito = emGrupoFirme(a, `${p.mesa.tipo}@${ao.toFixed(2)}@${y.toFixed(2)}@sul`, () => {
          // As costas do desenho para a sala: a frente da escrivaninha (a gaveta, o teclado) é a da cadeira.
          if (porExato(a, p.mesa.peca, p.mesa.tipo, { x: ao, y }, 'sul', { chegada: [] }) === null) return null
          const r = naVolta({ x: ao, y }, mesa.w, mesa.h)
          if (assentoDa(a, r, { ...p.cadeira, lado: 'norte', solto: true }) === null) return null
          const largo = p.visitas[0] === undefined ? 0 : pegadaLocal(a.s, p.visitas[0].tipo, 'sul').w
          const vao = n === 2 ? Math.max(largo / 2 + 0.08, 0.42) : 0
          for (let k = 0; k < n; k += 1) if (assentoDa(a, r, { ...p.visitas[k], lado: 'sul', ao: n === 2 ? (k === 0 ? -vao : vao) : 0, folga: 0.18, solto: true }) === null) return null
          return r
        })
        if (feito !== null) return feito
      }
  return null
}

/** EC-7: a mesa encostada numa parede, com a cadeira na frente dela, virada para a parede (o copista, o escrivão). */
export function mesaNaParede(a: Comodo, mesa: Pedida, cadeira: Pedida, o: { readonly lados?: readonly Lado[]; readonly nota?: (lado: Lado, ao: number) => number; readonly longe?: number } = {}): GrupoPosto | null {
  const lados = o.lados ?? LADOS
  const lugares: { lado: Lado; ao: number; nota: number }[] = []
  const { onde } = medirOChao(a)
  for (const lado of lados) {
    const { comprido, fundo } = medidaNaParede(a, mesa.tipo, lado)
    const [f0, f1] = aoLongoNorteSul(lado) ? [a.limite.x1, a.limite.x2] : [a.limite.y1, a.limite.y2]
    for (let ao = f0 + comprido / 2 + 0.03; ao <= f1 - comprido / 2 - 0.03 + 1e-6; ao += PASSO_DO_MEIO) {
      const r = naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo + 0.7)
      if (a.grupos.some((g) => distanciaEntreRets(g, r) < (o.longe ?? ENTRE_GRUPOS))) continue
      lugares.push({ lado, ao, nota: (sobrepoe(r, onde) ? PESO_DO_VAZIO : 0) + (o.nota?.(lado, ao) ?? 0) + a.s.sorte() })
    }
  }
  for (const { lado, ao } of lugares.sort((p, q) => q.nota - p.nota).slice(0, CENTROS_TENTADOS)) {
    const { comprido, fundo } = medidaNaParede(a, mesa.tipo, lado)
    const feito = emGrupoFirme(a, `${mesa.tipo}@${lado}@${ao.toFixed(2)}`, () => {
      const r = naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
      if (naFrenteDaPorta(a, r)) return null
      if (encostar(a, mesa.peca, mesa.tipo, { frente: 0, lados: [lado], firme: true, nota: (_, x) => -Math.abs(x - ao) * 100 }) === null) return null
      const posta = a.s.e.colocadas[a.s.e.colocadas.length - 1]
      if (!encostaDeVerdade(a, posta)) return null
      const real = a.pegadas.get(posta) ?? r
      return assentoDa(a, real, { ...cadeira, lado: OPOSTO[lado], solto: true }) === null ? null : real
    })
    if (feito !== null) return feito
  }
  return null
}

/** EC-9: o tapete debaixo do grupo, no meio dele; a maior sobra que cabe. Só o grupo fica em cima. */
export function tapeteDoGrupo(a: Comodo, tapete: Pedida, g: GrupoPosto): Colocada | null {
  const [cx, cy] = [(g.caixa.x1 + g.caixa.x2) / 2, (g.caixa.y1 + g.caixa.y2) / 2]
  const L = a.limite
  const grupo = new Set(g.cols)
  const jeitos: Lado[] = g.caixa.x2 - g.caixa.x1 > g.caixa.y2 - g.caixa.y1 ? ['norte', 'oeste'] : ['oeste', 'norte']
  for (const costas of jeitos) {
    const { w, h } = pegadaLocal(a.s, tapete.tipo, costas)
    for (const [dx, dy] of [[0, 0], [0, 0.4], [0.3, 0], [-0.3, 0], [0, -0.3], [0, 0.8]] as const) {
      const r = naVolta({ x: cx + dx, y: cy + dy }, w, h)
      if (r.x1 < L.x1 + 0.1 || r.y1 < L.y1 + 0.1 || r.x2 > L.x2 - 0.1 || r.y2 > L.y2 - 0.1) continue
      if (a.s.e.colocadas.some((c) => !c.chao && !grupo.has(c) && sobrepoe(alarga(r, BEIRA_DO_TAPETE), a.pegadas.get(c) ?? NENHUM_CHAO))) continue
      const col = porExato(a, tapete.peca, tapete.tipo, { x: cx + dx, y: cy + dy }, costas, { sob: (c) => grupo.has(c) })
      if (col === null) continue
      a.tapetes.set(col, grupo)
      return col
    }
  }
  return null
}

// --- as tentativas ------------------------------------------------------------------------------------------------------

export interface PedidoDosFundos {
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly o: OpcoesDaArrumacaoNova
  readonly reservada: Uint8Array
  readonly sorte: () => number
  readonly ocupacao: OcupacaoDoComodo
  /** Só fundos em que a porta principal fica do lado oposto (a sala com balcão). */
  readonly soOposto?: boolean
  /** Monta o foco e completa a sala; `false` = o foco não coube neste fundo. */
  readonly montar: (a: Comodo) => boolean
}

const chave = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`

/** O lado local da porta principal, no fundo `fundo` da grade. */
const localDaPorta = (daPorta: Lado, fundo: Lado): Lado => LADOS[(LADOS.indexOf(daPorta) - LADOS.indexOf(fundo) + 4) % 4]

/**
 * A sala arrumada no primeiro fundo (nunca a parede da porta principal) que fecha a conta do chão; sem nenhum, nas 4
 * rodadas, a que chegou mais perto. `null` = o foco não coube em fundo nenhum, e a sala fica com o sorteio de sempre.
 */
export function arrumarPelosFundos(p: PedidoDosFundos): Arranjo | null {
  const porta = portaPrincipal(p.grade)
  if (porta === undefined || quaseSemParedeReta(p.grade)) return null
  const daPorta = ladoDaPorta(p.grade, porta.ancora)
  if (daPorta === undefined) return null
  // A ordem é a preferência: o fundo diante da porta costuma vir primeiro, mas nem sempre (duas salas iguais não saem iguais).
  const fundos = LADOS.filter((l) => l !== daPorta && (p.soOposto !== true || l === OPOSTO[daPorta]))
    .map((l) => ({ l, vez: (l === OPOSTO[daPorta] ? NOTA_DO_OPOSTO : 0) + p.sorte() * NOTA_DA_SORTE }))
    .sort((x, y) => y.vez - x.vez)
  let melhor: Tentativa | null = null
  const gasto: Gasto = { conferencias: 0, naFaixa: new Map() }
  for (const rodada of RODADAS)
    for (const { l: fundo } of fundos) {
      if (melhor !== null && gasto.conferencias > CONFERENCIAS_POR_CLIQUE) return melhor.arranjo
      const feito = noFundo(p, fundo, localDaPorta(daPorta, fundo), rodada, gasto)
      if (feito?.fecha === true) return feito.arranjo
      if (feito !== null && (melhor === null || feito.nota > melhor.nota)) melhor = feito
    }
  return melhor === null ? null : melhor.arranjo
}

/** Acima desta parte de parede fora do esquadro, a sala é redonda: não há onde encostar um móvel. */
const PARTE_TORTA_MAXIMA = 0.5

/** A sala redonda: quase nenhuma parede corre ao longo da grade. A de uma parede torta só não encosta nada nela. */
function quaseSemParedeReta(g: GradeDaSala): boolean {
  let [torta, toda] = [0, 0]
  for (const w of g.paredes ?? []) {
    const [a, b] = [doMundoAoQuadro(g.quadro, { x: w.x1, y: w.y1 }), doMundoAoQuadro(g.quadro, { x: w.x2, y: w.y2 })]
    const [dx, dy] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)]
    toda += Math.hypot(dx, dy)
    if (Math.min(dx, dy) > 0.05 * Math.max(dx, dy)) torta += Math.hypot(dx, dy)
  }
  return torta > toda * PARTE_TORTA_MAXIMA
}

/** Uma sala montada: a nota dela, e se fecha a conta do chão (coberto pelo menos no piso, sem vazio grande). */
interface Tentativa {
  readonly nota: number
  readonly fecha: boolean
  readonly arranjo: Arranjo
}

interface Rodada {
  /** Quantas casas além do arco a frente da porta guarda. */
  readonly alem: number
  readonly tocaNaReserva?: number
  /** O número do lugar do foco (`Comodo.vez`): a rodada seguinte começa por outro. */
  readonly vez: number
}

/** Só se passa à rodada seguinte quando nenhum fundo fechou a conta do chão. */
const RODADAS: readonly Rodada[] = [
  { alem: 1, vez: 0 },
  { alem: 1, vez: 1 },
  { alem: 0, tocaNaReserva: ENTRA_NA_FAIXA, vez: 0 },
  { alem: 0, tocaNaReserva: ENTRA_NA_FAIXA, vez: 2 },
]

/** O que o clique já gastou, somando os fundos: as conferências no mundo (é nelas que o tempo vai) e a resposta da faixa por lugar. */
interface Gasto {
  conferencias: number
  readonly naFaixa: Map<string, boolean>
}
/** Passou disto e já há uma sala montada, fica com a melhor até aqui: o clique na sala grande responde sem engasgar. */
const CONFERENCIAS_POR_CLIQUE = 400

function noFundo(p: PedidoDosFundos, fundo: Lado, daPorta: Lado, rodada: Rodada, gasto: Gasto): Tentativa | null {
  const fora = new Set<string>()
  for (let v = 0; v < VOLTAS_DO_FOCO; v += 1) {
    const feito = tentar(p, fundo, daPorta, rodada, fora, gasto)
    if (!Array.isArray(feito)) return feito
    if (feito.length === 0) return null
    for (const f of feito) fora.add(f)
  }
  return null
}

/** Um canto da peça fora do contorno: na quina de dentro do L ela atravessava a parede. */
function saiDaSala(g: GradeDaSala, x: PecaPosta): boolean {
  const contorno = g.poligono
  return contorno !== undefined && cantosDoObjeto({ x: x.x, y: x.y, width: x.largura, height: x.altura, rotation: x.giro }, 1).some((c) => !noPoligono(doMundoAoQuadro(g.quadro, c), contorno))
}

/** A peça, já no mundo, entra na frente guardada de uma porta ou no caminho entre elas (o que se pisa pode), ou sai da sala. `ja` guarda a resposta: só a peça nova muda de lugar. */
function pisaAFaixa(p: PedidoDosFundos, x: PecaPosta, ja: Map<string, boolean>): boolean {
  const onde = `${x.x},${x.y},${x.giro},${x.largura},${x.altura}`
  const sabida = ja.get(onde)
  if (sabida !== undefined) return sabida
  const pisa = saiDaSala(p.grade, x) || (!ehMovelDoChao(x.tipo) && casasNoMundo(p.grade, x).some((i) => p.reservada[i] === 1))
  ja.set(onde, pisa)
  return pisa
}

/** Um móvel em cima de um tapete que não é do grupo dele (o tapete que saiu na volta atrás sai da conta). */
function pisaTapeteAlheio(a: Pick<Comodo, 's' | 'pegadas' | 'tapetes'>): boolean {
  const postas = a.s.e.colocadas
  for (const [tapete, grupo] of a.tapetes) {
    const debaixo = a.pegadas.get(tapete)
    if (debaixo === undefined || !postas.includes(tapete)) a.tapetes.delete(tapete)
    else if (postas.some((c) => !c.chao && !grupo.has(c) && sobrepoe(alarga(debaixo, BEIRA_DO_TAPETE), a.pegadas.get(c) ?? NENHUM_CHAO))) return true
  }
  return false
}
const BEIRA_DO_TAPETE = 0.05
const NENHUM_CHAO: Ret = { x1: 0, y1: 0, x2: 0, y2: 0 }

function comodoNovo(p: PedidoDosFundos, fundo: Lado, daPorta: Lado, rodada: Rodada, fora: ReadonlySet<string>, gasto: Gasto): Comodo {
  const s = salaoDoFundo(p.grade, fundo, p.reservada, p.sorte)
  const limite: Ret = { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face }
  const { piso, alvo, teto } = p.ocupacao
  const pegadas: Comodo['pegadas'] = new Map()
  const tapetes: Comodo['tapetes'] = new Map()
  return {
    s,
    epoca: p.o.epoca,
    padrao: p.o.padrao,
    nomes: { foco: p.variante.principal, assento: 'assentos', poltrona: () => 'assentos', tapete: null },
    limite,
    livres: [],
    pegadas,
    grupo: new Set(),
    firmes: new Set(),
    foco: null,
    passagem: 0,
    meio: 0,
    alvo: p.o.teto,
    piso: 0,
    teto: p.o.teto,
    lugares: [0, Number.MAX_SAFE_INTEGER],
    vez: rodada.vez,
    toca: TOCA_LEVE,
    ...(rodada.tocaNaReserva === undefined ? {} : { tocaNaReserva: rodada.tocaNaReserva }),
    portas: portasDoQuarto(s, rodada.alem),
    fora,
    lugaresFirmes: [],
    deEmPe: () => {
      if (pisaTapeteAlheio({ s, pegadas, tapetes })) return false
      gasto.conferencias += 1
      const f = noMundo(s)
      return f.recusadas.length === 0 && !f.pecas.some((x) => pisaAFaixa(p, x, gasto.naFaixa)) && semChegadaNoMundo(p.grade, f.pecas) === 0
    },
    tapetes,
    variante: p.variante,
    opcoes: p.o,
    casas: tamanhoDaSala(p.grade).casas,
    largura: s.u2 - s.u1 + 1,
    fundura: s.v2 - s.v1 + 1,
    daPorta,
    malha: malhaDa({ s, limite }),
    quer: alvoDaQuantidade({ piso, alvo, teto }, p.o.quantidade),
    minimo: piso,
    grupos: [],
  }
}

/** Monta a sala uma vez; quando ela não fica de pé, os lugares do foco que falharam (vazio = o foco não coube). */
function tentar(p: PedidoDosFundos, fundo: Lado, daPorta: Lado, rodada: Rodada, fora: ReadonlySet<string>, gasto: Gasto): Tentativa | string[] {
  const a = comodoNovo(p, fundo, daPorta, rodada, fora, gasto)
  if (!p.montar(a)) return []
  const firmes = new Set([...a.firmes].filter((c) => a.s.e.colocadas.includes(c)).map(chave))
  const firme = (x: PecaPosta): boolean => firmes.has(chave(x))
  const final = noMundo(a.s)
  if (final.recusadas.some(firme)) return [...a.lugaresFirmes]
  // O tapete entra por último, sem conferência: na quina do L o que passa para o outro cômodo sai.
  const pecas = chegaNoMundo(p.grade, final.pecas.filter((x) => !ehMovelDoChao(x.tipo) || !saiDaSala(p.grade, x)), firme)
  if (pecas === null || !pecas.some((x) => x.peca === p.variante.principal)) return [...a.lugaresFirmes]
  if (pecas.length > p.o.teto) return []
  const m = medirOChao(a)
  const chao = (m.ocupado * 100) / Math.max(1, a.minimo)
  const vazio = VAZIO_BOM / Math.max(0.01, m.vazio)
  return { nota: NOTA_DO_CHAO * Math.min(1, chao) + NOTA_DO_VAZIO * Math.min(1, vazio), fecha: chao >= 1 && vazio >= 1, arranjo: { pecas, faltou: [], variante: p.variante.id } }
}

/** O balcão a isto da parede da porta (2 a 3 casas de quem espera) e a passagem numa ponta dele (EC da D, PG da D). */
const DO_BALCAO_A_PORTA: readonly number[] = [2.1, 1.6, 2.6, 1.2]
const PASSAGEM_DO_BALCAO = 1.05

/**
 * A linha de balcões paralela à parede da porta (o sul local), de uma lateral até a passagem da outra ponta; quem atende
 * fica do lado do fundo. `null` = não cabe nenhum. Devolve a caixa da linha.
 */
function linhaDeBalcao(a: Comodo, p: Pedida): Ret | null {
  const { w, h } = pegadaLocal(a.s, p.tipo, 'norte')
  const L = a.limite
  const cabem = Math.max(1, Math.floor((L.x2 - L.x1 - PASSAGEM_DO_BALCAO) / w))
  const pontas = embaralhar(a, [-1, 1] as const)
  for (let n = cabem; n >= 1; n -= 1)
    for (const daParedeDaPorta of DO_BALCAO_A_PORTA)
      for (const ponta of pontas) {
        const y = L.y2 - daParedeDaPorta - h / 2
        if (y - h / 2 - L.y1 < 1.6) continue
        const g = emGrupoFirme(a, `balcao${n}@${ponta}@${y.toFixed(2)}`, () => {
          const rs: Ret[] = []
          for (let k = 0; k < n; k += 1) {
            const x = ponta < 0 ? L.x1 + 0.02 + w / 2 + k * (w + 0.01) : L.x2 - 0.02 - w / 2 - k * (w + 0.01)
            const c = { x, y }
            if (porExato(a, p.peca, p.tipo, c, 'norte', { chegada: [] }) === null) return null
            rs.push(naVolta(c, w, h))
          }
          return uniao(rs)
        })
        if (g !== null) return g.caixa
      }
  return null
}

/** A sala com balcão: a repartição do escritório e a recepção da delegacia. */
export interface SalaDeBalcao {
  readonly balcao: Pedida
  readonly mesa: Pedida
  readonly cadeira: Pedida
  readonly quantasMesas: number
  readonly espera: Pedida
  /** O móvel de guardar que fica no fundo, atrás de quem trabalha. */
  readonly arquivo: Pedida
  readonly resto: readonly PedidaDeCompletar[]
}

/** Um banco só já senta quem espera; a cadeira solta vem de três. */
const BANCOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['bancoCorrido', 'bancoDeEspera'])

/** O balcão com a passagem numa ponta; quem espera, do lado da porta; quem trabalha, em fileira do outro, com o armário no fundo. */
export function salaDeBalcao(a: Comodo, p: SalaDeBalcao): boolean {
  const linha = linhaDeBalcao(a, p.balcao)
  if (linha === null) return false
  naParede(a, p.arquivo, { lados: ['norte'], noVazio: 0 })
  emFileira(a, p.mesa, p.cadeira, 'norte', p.quantasMesas, { ...a.limite, y1: a.limite.y1 + 0.9, y2: linha.y1 - 0.9 })
  const doPublico: NaParede = { lados: ['sul', 'oeste', 'leste'], nota: (lado, ao) => (lado === 'sul' || ao > linha.y2 ? 3 : -5) }
  completar(a, [...Array.from({ length: BANCOS.has(p.espera.tipo) ? 1 : 3 }, () => ({ ...p.espera, precisa: true, ...doPublico })), ...p.resto])
  return true
}

/** A peça de parede que a sala não perde na conferência a pé do mundo (o foco que não é um grupo: a cama, os grilhões). */
export function fixar(a: Comodo, p: Posta): void {
  a.firmes.add(p.col)
}
