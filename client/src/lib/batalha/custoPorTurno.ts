import { cartoesQueLigam } from '../ajusteDaFicha'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { CARGA_MAX, type CombateDoPersonagem, type CondicaoDaMantida, type LembreteDaPassiva, type PedidoDePassiva, type SeloDaBatalha } from './combate'
import { normalizar } from './formula'
import { CAMPO_DO_CUSTO, CAMPO_DO_TEMPO, lerCusto, lerTempo, recursoDoCusto, tecnicaPorId, tecnicasComForma, type LeituraDoCusto } from './leituraDaFicha'
import { pecasDoCartao } from './mecanica/leitura'
import { mantidaDe, type ChaveDaMecanica } from './mecanicasAMao'
import { CAMPO_DO_REQUISITO, descerUmaParte, formaMontada, parteAnterior } from './transformacao'
import type { TurnosDaCena } from './turnos'

/**
 * CUSTO POR TURNO, conserto das fichas F1 (bug 10, P6 de
 * docs/auditoria-fichas/respostas-do-grilling.md): o custo "20 SP (por turno)"
 * de uma forma ligada (ou de uma passiva ligada, a técnica mantida) vira um
 * lembrete "Aplicar / pular" no começo de cada vez do dono. Sem SP, a forma
 * desce uma Parte (resposta da Ryoko: da Parte 1, volta para a base).
 *
 * F2 (revisão da fatia D): a técnica MANTIDA da tabela à mão (Giro da Lança,
 * Campo de Contenção; `mantidaDe`) usa o mesmo lembrete, com a mesma chave:
 * Aplicar paga e mantém (o Campo ganha +1 de Concentração); pular, ou não ter
 * o recurso, para, e a recarga começa.
 *
 * Puro: sem store, sem rede.
 */

/** O custo que repete a cada vez. */
export type CustoPorTurno = Extract<LeituraDoCusto, { tipo: 'valor' }>

/**
 * F2 (fatia A, sobra da F1): o Requisito das formas que diz o gasto por vez
 * ("Gasta 5 SP por turno", "Gasta 10 SP por turno para manter a forma": as
 * formas do Jimboy e da Ryoko). Já sem acento e em minúsculas.
 */
const GASTO_POR_TURNO_NO_REQUISITO = /\bgasta (\d+) ?(?:de )?(sp|hp) \(? ?por turno\b/

/**
 * O custo que repete a cada vez: o do campo Custo quando é "por turno"; senão
 * o gasto por turno escrito no Requisito. Acima de 0; `null` = não repete.
 */
export function custoPorTurno(cartao: Pick<CartaoDaFicha, 'campos'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>, personagem: Personagem): CustoPorTurno | null {
  // Transformações (M1, D10): a forma montada (Overload ou "Ligar e manter" com a peça Transformação) com o custo "por vez"
  // na mecânica: o lugar certo vence o texto (o campo Custo guarda só o "ao usar" quando há os dois).
  const daMecanica = custoPorTurnoDaFormaMontada(cartao)
  if (daMecanica !== null) return daMecanica
  const lido = lerCusto(cartao.campos[CAMPO_DO_CUSTO] ?? '', personagem)
  if (lido.tipo === 'valor' && lido.porTurno) return lido.valor > 0 ? lido : null
  const noRequisito = GASTO_POR_TURNO_NO_REQUISITO.exec(normalizar(cartao.campos[CAMPO_DO_REQUISITO] ?? ''))
  const numero = noRequisito?.[1]
  if (noRequisito === null || numero === undefined) return null
  const valor = Number.parseInt(numero, 10)
  return valor > 0 ? { tipo: 'valor', recurso: noRequisito[2] === 'hp' ? 'hp' : 'sp', valor, porTurno: true } : null
}

/** M1 (D10): o custo "por vez" (fixo, acima de 0) da mecânica de uma forma montada; `null` = não é forma montada, ou não tem. */
function custoPorTurnoDaFormaMontada(cartao: Partial<Pick<CartaoDaFicha, 'mecanica'>>): CustoPorTurno | null {
  if (cartao.mecanica === undefined) return null
  const pecas = pecasDoCartao({ mecanica: cartao.mecanica })
  if (pecas === null || !(pecas.pecas ?? []).some((peca) => peca.tipo === 'transformacao')) return null
  const porTurno = pecas.custos.find((custo) => custo.quando === 'porTurno')
  if (porTurno === undefined || !('fixo' in porTurno.quanto) || porTurno.quanto.fixo <= 0) return null
  return { tipo: 'valor', recurso: porTurno.recurso, valor: porTurno.quanto.fixo, porTurno: true }
}

/** A chave do lembrete do custo da forma, ou da técnica mantida (a do "a cada turno" da passiva é `cartaoId:turno`). */
export function chaveDoCustoDaForma(cartaoId: string): string {
  return `${cartaoId}:custo`
}

/** O lembrete é o do custo por turno de uma forma ou de uma técnica mantida (e não o de uma passiva). */
export function ehLembreteDoCustoDaForma(lembrete: Pick<LembreteDaPassiva, 'cartaoId' | 'chave'>): boolean {
  return lembrete.chave === chaveDoCustoDaForma(lembrete.cartaoId)
}

/**
 * Bug de 28/11/2026: a forma montada "Ligar e manter" com custo (o Salvar grava "20 SP", sem "por turno"): o custo que
 * ela cobra ao ligar e a cada vez de manter, como a técnica mantida (PLANO D7). `null` = não é dessas, ou não custa.
 */
export function custoDaFormaMantida(cartao: Pick<CartaoDaFicha, 'id' | 'campos' | 'mecanica'>, personagem: Personagem): CustoPorTurno | null {
  if (pecasDoCartao(cartao)?.uso !== 'manter') return null
  const lido = lerCusto(cartao.campos[CAMPO_DO_CUSTO] ?? '', personagem)
  return lido.tipo === 'valor' && lido.valor > 0 ? { ...lido, porTurno: true } : null
}

/** As formas LIGADAS do personagem com custo por turno, na ordem da ficha. */
export function formasComCustoPorTurno(personagem: Personagem, sistema: SistemaDeRpg): { cartao: CartaoDaFicha; custo: CustoPorTurno }[] {
  return cartoesQueLigam(personagem, sistema).flatMap((cartao) => {
    if (!personagem.cartoesAtivos.includes(cartao.id)) return []
    const custo = custoPorTurno(cartao, personagem) ?? custoDaFormaMantida(cartao, personagem)
    return custo === null ? [] : [{ cartao, custo }]
  })
}

/** F2 (revisão da fatia D): o custo de cada vez da técnica mantida: o da tabela, ou o "por turno" do campo Custo. `null` = não é mantida (ou não custa). */
export function custoDaMantida(cartao: Pick<CartaoDaFicha, 'id' | 'campos' | 'mecanica'>, personagem: Personagem): CustoPorTurno | null {
  // Construtor C1: pelo cartão (o montado traz o custo por vez da peça, sempre na tabela da linha).
  const mantida = mantidaDe(cartao)
  if (mantida === null) return null
  const daTabela = mantida.custoPorVez
  if (daTabela !== undefined && daTabela.valor > 0) return { tipo: 'valor', recurso: daTabela.recurso, valor: daTabela.valor, porTurno: true }
  // Rework das habilidades (D7): o "Ligar e manter" montado sem custo também ganha o lembrete (Manter / Parar), custando 0;
  // sem ele, a técnica e o selo "ligada" só saíam pelo Desfazer ou pela mão do mestre.
  if (pecasDoCartao(cartao)?.uso === 'manter') return { ...CUSTO_ZERO_DA_MANTIDA }
  return daTabela === undefined ? custoPorTurno(cartao, personagem) : null
}

/** O custo da mantida montada que não custa nada a cada vez: o lembrete aparece, e "Manter" não cobra. */
const CUSTO_ZERO_DA_MANTIDA: CustoPorTurno = { tipo: 'valor', recurso: 'sp', valor: 0, porTurno: true }

/** F2 (revisão da fatia D): as técnicas mantidas agora, com o custo de cada vez, na ordem em que ligaram. A que saiu da ficha fica de fora. */
export function mantidasComCusto(personagem: Personagem, sistema: SistemaDeRpg, combate: Pick<CombateDoPersonagem, 'mantidas'> | undefined): { cartao: CartaoDaFicha; custo: CustoPorTurno }[] {
  return (combate?.mantidas ?? []).flatMap((cartaoId) => {
    const tecnica = tecnicaPorId(personagem, sistema, cartaoId)
    const custo = tecnica === null ? null : custoDaMantida(tecnica.cartao, personagem)
    return tecnica === null || custo === null ? [] : [{ cartao: tecnica.cartao, custo }]
  })
}

/** F2 (revisão da fatia D): liga a técnica mantida (usar de novo enquanto ela está ligada não repete). */
export function comAMantida(combate: CombateDoPersonagem, cartaoId: string): CombateDoPersonagem {
  const mantidas = combate.mantidas ?? []
  return mantidas.includes(cartaoId) ? combate : { ...combate, mantidas: [...mantidas, cartaoId] }
}

/**
 * F2 (revisão da fatia D): mais uma vez mantida. A técnica que dá carga por vez (Campo) soma +1 de Concentração, até 3.
 * P8 (migração das habilidades): pelo cartão (a técnica montada acha a carga nas peças dela; o id acha só a tabela à mão).
 */
export function manterNaVez(combate: CombateDoPersonagem, cartao: ChaveDaMecanica): CombateDoPersonagem {
  if (mantidaDe(cartao)?.cargaPorVez !== true || combate.carga >= CARGA_MAX) return combate
  const carga: CombateDoPersonagem['carga'] = combate.carga === 0 ? 1 : combate.carga === 1 ? 2 : 3
  return { ...combate, carga }
}

/**
 * F2 (revisão da fatia D): para a técnica mantida. Ela sai da lista e a
 * recarga do Tempo começa agora. Para no começo da vez do dono (o lembrete),
 * então guarda N e não N + 1: Tempo 3 trava esta vez e as 2 seguintes. Pedido do dono (30/11/2026): com "a espera começa
 * ao usar" a recarga já corre desde o uso (`depoisDaTecnica`), e parar não a recomeça.
 */
export function pararAMantida(combate: CombateDoPersonagem, cartao: Pick<CartaoDaFicha, 'id' | 'campos' | 'mecanica'>): CombateDoPersonagem {
  const { mantidas = [], ...semAsMantidas } = combate
  const resto = mantidas.filter((cartaoId) => cartaoId !== cartao.id)
  // Bug do dono (30/11/2026): as condições que ela pôs saem do registro dela junto.
  const parado: CombateDoPersonagem = semCondicoesDaMantida(resto.length === 0 ? semAsMantidas : { ...semAsMantidas, mantidas: resto }, cartao.id)
  const tempo = lerTempo(cartao.campos[CAMPO_DO_TEMPO] ?? '')
  if (mantidaDe(cartao)?.esperaAoUsar === true) return parado
  return tempo.tipo === 'recarga' ? { ...parado, recargas: { ...parado.recargas, [cartao.id]: tempo.turnos } } : parado
}

/** Bug do dono (30/11/2026): o combate sem o registro das condições da mantida `cartaoId` (o campo some vazio). */
function semCondicoesDaMantida(combate: CombateDoPersonagem, cartaoId: string): CombateDoPersonagem {
  const { condicoesDaMantida, ...sem } = combate
  if (condicoesDaMantida?.[cartaoId] === undefined) return combate
  const { [cartaoId]: _parada, ...resto } = condicoesDaMantida
  return Object.keys(resto).length === 0 ? sem : { ...sem, condicoesDaMantida: resto }
}

/** Bug do dono (30/11/2026): a condição que a técnica mantida `cartaoId` pôs entra no registro dela (o mesmo selo, renovado, não repete). */
export function comCondicaoDaMantida(combate: CombateDoPersonagem, cartaoId: string, condicao: CondicaoDaMantida): CombateDoPersonagem {
  const atuais = combate.condicoesDaMantida?.[cartaoId] ?? []
  if (atuais.some((atual) => atual.seloId === condicao.seloId)) return combate
  return { ...combate, condicoesDaMantida: { ...combate.condicoesDaMantida, [cartaoId]: [...atuais, condicao] } }
}

/**
 * Bug do dono (30/11/2026): as condições que a mantida `cartaoId` pôs, quando TODAS já saíram da cena (pagou, passou no
 * teste, o mestre tirou, o prazo acabou): a lista, para a linha. Alguma ainda está, ou ela não pôs nenhuma: `null`.
 */
export function condicoesQueSairamDaMantida(combate: Pick<CombateDoPersonagem, 'condicoesDaMantida'> | undefined, cartaoId: string, selos: readonly Pick<SeloDaBatalha, 'id'>[] | undefined): readonly CondicaoDaMantida[] | null {
  const postas = combate?.condicoesDaMantida?.[cartaoId] ?? []
  if (postas.length === 0) return null
  const naCena = new Set((selos ?? []).map((selo) => selo.id))
  return postas.some((posta) => naCena.has(posta.seloId)) ? null : postas
}

/** Bug do dono (30/11/2026): "Goblin saiu do Agarrado" (uma vez por ficha e nome, na ordem em que entraram). */
export function textoDasCondicoesQueSairam(condicoes: readonly Pick<CondicaoDaMantida, 'tokenId' | 'nome'>[], nomeDe: (tokenId: string) => string): string {
  const vistas = new Set<string>()
  const partes: string[] = []
  for (const { tokenId, nome } of condicoes) {
    const chave = `${tokenId}\u0000${nome}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    partes.push(`${nomeDe(tokenId)} saiu do ${nome}`)
  }
  return partes.join('; ')
}

/** M2 (D5): para onde a forma sem recurso para a vez desce, e o que paga lá. */
export interface DescidaSemRecurso {
  /** A ficha depois da descida, SEM o `custo` cobrado (quem grava cobra, como no Aplicar). */
  personagem: Personagem
  /** A Parte que ficou ligada; `null` = voltou para a base (saiu da forma). */
  parte: CartaoDaFicha | null
  /** O custo da vez que a Parte de baixo paga; `null` = nenhum (ela não custa, ou a forma não tem o "desce e cobra"). */
  custo: CustoPorTurno | null
}

/**
 * Transformações (M2, D5): a forma ligada `cartao` sem recurso para pagar a vez. Sem a opção (`semRecurso` ausente, ou forma
 * de texto): desce UMA Parte e não cobra (`descerUmaParte`, o de antes). Com "desce e cobra" (lido da forma que não pagou):
 * desce uma Parte de cada vez, com a ficha de depois de cada descida, até a Parte cujo custo dá para pagar (ou que não custa);
 * sem Parte abaixo, sai da forma. `null` = a forma não estava ligada. Um lugar só: a store e a faixa do lembrete leem daqui.
 */
export function parteQuePaga(personagem: Personagem, sistema: SistemaDeRpg, cartao: CartaoDaFicha, quem = '', quando = 0): DescidaSemRecurso | null {
  const cobra = formaMontada(cartao)?.forma.semRecurso === 'desceECobra'
  let descida = descerUmaParte(personagem, sistema, cartao.id, quem, quando)
  while (descida !== null) {
    const { personagem: depois, anterior } = descida
    if (!cobra || anterior === null) return { personagem: depois, parte: anterior, custo: null }
    const custo = custoPorTurno(anterior, depois) ?? custoDaFormaMantida(anterior, depois)
    if (custo === null || motivoDoCustoPorTurno(depois, sistema, custo) === null) return { personagem: depois, parte: anterior, custo }
    descida = descerUmaParte(depois, sistema, anterior.id, quem, quando)
  }
  return null
}

/** "SP insuficiente: custa 20, você tem 5"; `null` = dá para pagar (ou o sistema não tem o recurso). */
export function motivoDoCustoPorTurno(personagem: Personagem, sistema: SistemaDeRpg, custo: CustoPorTurno): string | null {
  const recurso = recursoDoCusto(sistema, custo.recurso)
  if (recurso === null) return null
  const tem = numeroDaFicha(personagem.recursos, recurso.id)
  return tem < custo.valor ? `${recurso.nome} insuficiente: custa ${custo.valor}, você tem ${tem}` : null
}

/** "20 SP" (o nome do recurso no sistema); o custo 0 da mantida sem custo = vazio. */
export function textoDoCustoPorTurno(custo: CustoPorTurno, sistema: SistemaDeRpg | null): string {
  if (custo.valor === 0) return ''
  const recurso = sistema === null ? null : recursoDoCusto(sistema, custo.recurso)
  return `${custo.valor} ${recurso?.nome ?? custo.recurso.toUpperCase()}`
}

/** O lembrete do custo de uma forma como a tela mostra. */
export interface CustoDaFormaNaTela {
  cartaoId: string
  nome: string
  /** "20 SP". */
  custo: string
  /** O nome do recurso que paga ("SP"). */
  recurso: string
  /** Sem recurso para pagar: a Parte para onde a forma volta; `null` = sai da forma (a técnica mantida para). Ausente = dá para pagar. */
  semRecurso?: { voltaPara: string | null }
  /** F2 (revisão da fatia D): é uma técnica mantida (Giro, Campo): pular, ou não ter o recurso, para a técnica. Ausente = forma. */
  mantida?: true
}

/**
 * As formas ligadas com custo por turno, prontas para a faixa de lembretes.
 * F2 (revisão da fatia D): e todas as técnicas mantidas da ficha (a faixa só
 * mostra a que tem o lembrete esperando, então não precisa saber quais estão
 * ligadas; o jogador não recebe o `mantidas` do combate).
 */
export function custosDasFormasNaTela(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null): CustoDaFormaNaTela[] {
  if (personagem === null || personagem === undefined || sistema === null) return []
  const noTexto = (cartao: CartaoDaFicha, custo: CustoPorTurno, nomeVazio: string): CustoDaFormaNaTela => ({
    cartaoId: cartao.id,
    nome: cartao.nome.trim() || nomeVazio,
    custo: textoDoCustoPorTurno(custo, sistema),
    recurso: recursoDoCusto(sistema, custo.recurso)?.nome ?? custo.recurso.toUpperCase(),
  })
  const formas = formasComCustoPorTurno(personagem, sistema).map(({ cartao, custo }) => {
    const item = noTexto(cartao, custo, 'a forma')
    if (motivoDoCustoPorTurno(personagem, sistema, custo) !== null) {
      // M2 (D5): com "desce e cobra", a Parte que paga (`parteQuePaga`, a mesma conta da store); sem, a de baixo, como antes.
      const anterior = formaMontada(cartao)?.forma.semRecurso === 'desceECobra' ? (parteQuePaga(personagem, sistema, cartao)?.parte ?? null) : parteAnterior(personagem, sistema, cartao)
      item.semRecurso = { voltaPara: anterior === null ? null : anterior.nome.trim() || 'a Parte anterior' }
    }
    return item
  })
  const mantidas = tecnicasComForma(personagem, sistema).flatMap(({ cartao }) => {
    const custo = custoDaMantida(cartao, personagem)
    if (custo === null) return []
    const item: CustoDaFormaNaTela = { ...noTexto(cartao, custo, 'a técnica'), mantida: true }
    if (motivoDoCustoPorTurno(personagem, sistema, custo) !== null) item.semRecurso = { voltaPara: null }
    return [item]
  })
  return [...formas, ...mantidas]
}

/** O que a regra do pedido precisa da batalha. */
export interface ContextoDoCusto {
  personagem: Personagem | null
  sistema: SistemaDeRpg | null
  turnos: TurnosDaCena
  /** Jogador: Aplicar só com o lembrete esperando (o mestre aplica quando quiser). */
  aplicarSoComLembrete: boolean
}

/**
 * Por que o pedido sobre o custo da forma (ou da técnica mantida) não vale,
 * ou `null` (pode). A forma é da ficha do token, está ligada e custa por
 * turno (a técnica, mantida agora); "pular" precisa do lembrete esperando; o
 * jogador só aplica com ele.
 */
export function motivoDoPedidoDoCusto(ctx: ContextoDoCusto, pedido: Extract<PedidoDePassiva, { tipo: 'lembrete' }>): string | null {
  const { personagem, sistema, turnos } = ctx
  if (personagem === null || sistema === null) return 'Ficha sem personagem não tem forma'
  const carta = turnos.cartas.find((candidata) => candidata.tokenId === pedido.tokenId)
  if (carta === undefined || carta.personagemId !== personagem.id) return 'A ficha não está na luta'
  const ehOPedido = ({ cartao }: { cartao: CartaoDaFicha }): boolean => cartao.id === pedido.cartaoId
  const ligada = formasComCustoPorTurno(personagem, sistema).some(ehOPedido) || mantidasComCusto(personagem, sistema, turnos.combate?.[personagem.id]).some(ehOPedido)
  if (!ligada) return 'A forma não está ligada ou não custa a cada turno'
  const esperando = (turnos.combate?.[personagem.id]?.lembretes ?? []).some((lembrete) => lembrete.cartaoId === pedido.cartaoId && ehLembreteDoCustoDaForma(lembrete))
  if (!pedido.aplicar) return esperando ? null : 'Nenhum lembrete desta forma'
  return ctx.aplicarSoComLembrete && !esperando ? 'Aplicar só no começo da sua vez' : null
}
