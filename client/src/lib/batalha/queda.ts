import type { CartaoDaFicha, Personagem } from '../personagem'
import { cartoesQueLigam, valorDoRank } from '../ajusteDaFicha'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { motivoDaTecnica } from './acoes'
import { partesDoBonus, valorComAsPartes, type BonusDaBatalha, type CombateDoPersonagem, type DePeNoSelo, type SeloDaBatalha, type TesteNaTela } from './combate'
import { derrubadosNaBatalha } from './derrubados'
import { nomeDoAtributoNoTeste } from './efeitoDoTeste'
import { leituraDaTecnica, type LeituraDaTecnica } from './leituraDaTecnica'
import { tecnicasDe, type LeituraDoCusto } from './leituraDaFicha'
import { modificadorDoTeste } from './marca'
import { mecanicaDoCartao, type ChaveDaMecanica } from './mecanicasAMao'
import type { CondicoesDoDePe, PecaDePe } from './mecanica/pecas'
import { comSeloNovo, criarSelo, novoIdDeSelo, ondeNaVez } from './selos'
import { formaDaFicha } from './transformacao'
import type { CartaDaOrdem, QuedaNaBatalha, TurnosDaCena } from './turnos'

/**
 * A QUEDA COM A PEÇA "DE PÉ" (pedido de 28/12/2026: "um overload que só se ativa quando o jogador morre ou mata um certo
 * número de inimigos"). Quem tem uma técnica com a peça e chega a 0 de vida não cai na hora: a batalha pergunta se
 * ativa. Enquanto a pergunta espera, ou enquanto o selo "De pé" dura, ninguém o conta como caído (`seguraDePe`, em
 * turnos.ts). As condições da peça (SP, dado, atributo, derrubar alguém) são cobradas no começo de cada vez dele.
 *
 * Puro: sem store, sem rede. O dado entra por parâmetro.
 */

/** O nome do selo de quem está de pé, na ficha e na carta. */
export const NOME_DO_DE_PE = 'De pé'
/** O nome do selo do atributo que ele perdeu para continuar de pé. */
export const NOME_DO_ESGOTADO = 'Esgotado'
export const MOTIVO_DA_PERGUNTA_DA_QUEDA = 'Caiu a 0 de vida: responda a pergunta da queda antes'
export const MOTIVO_DE_QUEM_CAIU = 'Caiu de verdade: agora só dá para encerrar a vez'

// ─── O que a ficha tem ───

interface OQueAFichaTem {
  dePe: boolean
  conta: boolean
}

/** Lido uma vez por versão da ficha (ela é trocada, nunca mudada no lugar): a conferência roda a cada gravação da cena. */
const LIDAS = new WeakMap<Personagem, OQueAFichaTem>()

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

/** O bloco de requisitos do cartão cita o tipo, em qualquer grupo dele (usar, evoluir, "Um destes"). */
function citaORequisito(cru: unknown, tipo: string): boolean {
  if (Array.isArray(cru)) return cru.some((item) => citaORequisito(item, tipo))
  if (!ehRegistro(cru)) return false
  return cru.tipo === tipo || Object.values(cru).some((valor) => citaORequisito(valor, tipo))
}

/** O cartão tem o "Só abre quando" (a queda de quem usa, os inimigos derrubados)? Fechado, a lista o mostra cinza, com o motivo. */
export function soAbreNaHora(cartao: Pick<CartaoDaFicha, 'requisitos'>): boolean {
  return citaORequisito(cartao.requisitos, 'caiu') || citaORequisito(cartao.requisitos, 'derrubou')
}

function lerAFicha(personagem: Personagem): OQueAFichaTem {
  const lida = LIDAS.get(personagem)
  if (lida !== undefined) return lida
  const tem: OQueAFichaTem = { dePe: false, conta: false }
  const olhar = (cartao: CartaoDaFicha): void => {
    const peca = cartao.mecanica === undefined ? undefined : mecanicaDoCartao(cartao)?.dePe
    if (peca !== undefined) tem.dePe = true
    if (peca?.cadaTurno.derrubar === true || citaORequisito(cartao.requisitos, 'derrubou')) tem.conta = true
    cartao.subcartoes.forEach(olhar)
  }
  for (const cartoes of Object.values(personagem.abas)) cartoes.forEach(olhar)
  LIDAS.set(personagem, tem)
  return tem
}

/** A ficha tem alguma técnica com a peça "De pé": só ela ganha entrada em `TurnosDaCena.quedas`. */
export function podeFicarDePe(personagem: Personagem): boolean {
  return lerAFicha(personagem).dePe
}

/** A ficha tem técnica que conta quem ela derruba: só ela guarda a lista. */
export function contaQuemDerruba(personagem: Personagem): boolean {
  return lerAFicha(personagem).conta
}

// ─── As técnicas da queda ───

/** Uma técnica (ou forma) com a peça "De pé", lida como o menu a lê. */
export interface TecnicaDaQueda {
  cartao: CartaoDaFicha
  peca: PecaDePe
  leitura: LeituraDaTecnica
}

/** As técnicas da ficha com a peça, da aba de técnicas e da de transformações, na ordem da ficha. */
export function tecnicasDaQueda(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): TecnicaDaQueda[] {
  if (!podeFicarDePe(personagem)) return []
  const todas = tecnicasDe(personagem, sistema)
  const vistas = new Set<string>()
  const lista: TecnicaDaQueda[] = []
  for (const cartao of [...todas, ...cartoesQueLigam(personagem, sistema)]) {
    const peca = cartao.mecanica === undefined ? undefined : mecanicaDoCartao(cartao)?.dePe
    if (peca === undefined || vistas.has(cartao.id)) continue
    vistas.add(cartao.id)
    lista.push({ cartao, peca, leitura: leituraDaTecnica(cartao, { personagem, sistema, evoluidas: combate?.evoluidas, todas, acumuladores: combate?.acumuladores }) })
  }
  return lista
}

function motivoDoUso(tecnica: TecnicaDaQueda, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, requisitos: string | null, comOCusto: boolean): string | null {
  const { cartao, leitura } = tecnica
  // A ação da vez não conta (`acoes` null): a queda acontece na vez de qualquer um. A forma e a reação também entram por aqui.
  return motivoDaTecnica({ cartao, custo: comOCusto ? leitura.custo : { tipo: 'nada' }, acao: leitura.acaoDaFicha.acao, tempo: leitura.tempo, overload: leitura.overload, transformacao: false }, personagem, sistema, combate, null, true, false, requisitos)
}

/** Por que a técnica nem aparece na pergunta (o Overload já usado, a recarga, o requisito que falta), ou `null` = aberta. */
export function motivoDaQuedaFechada(tecnica: TecnicaDaQueda, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, requisitos: string | null): string | null {
  return motivoDoUso(tecnica, personagem, sistema, combate, requisitos, false)
}

/** O custo como sai na queda: o que o app não soube ler vale a sugestão, porque não há tela para digitar o número. */
export function custoNaQueda(custo: LeituraDoCusto): LeituraDoCusto {
  if (custo.tipo !== 'pergunta') return custo
  return custo.sugestao === null ? { tipo: 'nada' } : { tipo: 'valor', recurso: custo.recurso, valor: custo.sugestao, porTurno: false }
}

/** Por que o botão "Ativar" está apagado: falta SP para o custo, ou falta o atributo que a entrada cobra. `null` = pode. */
export function motivoDeNaoPagarAQueda(tecnica: TecnicaDaQueda, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, atributos: AtributosDaQueda): string | null {
  const doCusto = motivoDoUso(tecnica, personagem, sistema, combate, null, true)
  if (doCusto !== null) return doCusto
  const { entrada } = tecnica.peca
  const { perde } = entrada
  // Com "qualquer uma", o dado ainda pode salvar: só "todas" fecha a porta por causa do atributo.
  if (perde === undefined || (entrada.jeito === 'uma' && entrada.dado !== undefined)) return null
  const tem = atributos.valorDe(perde.atributo)
  return tem >= perde.n ? null : `${atributos.nomeDe(perde.atributo)} insuficiente: perde ${perde.n}, você tem ${tem}`
}

/** Ativada na queda, a Overload cansa como na vez e na reação. Com Transformação junto quem cansa é o fim da forma, uma vez só. */
export function cansaNaQueda({ cartao, leitura }: TecnicaDaQueda, personagem: Personagem, sistema: SistemaDeRpg): boolean {
  return leitura.overload && !tiraOCansaco(cartao) && formaDaFicha(personagem, sistema, cartao.id) === null
}

/** A técnica com o "Cansa como todo Overload" desligado não cansa, por onde for usada (a queda, a vez, a reação). */
export function tiraOCansaco(cartao: ChaveDaMecanica | null): boolean {
  return cartao !== null && mecanicaDoCartao(cartao)?.dePe?.cansa === false
}

// ─── As condições ───

/** Os atributos de quem está na queda, como a batalha os lê agora (com os selos). */
export interface AtributosDaQueda {
  nomeDe: (atributoId: string) => string
  valorDe: (atributoId: string) => number
  /** O que o atributo soma no dado. */
  modificadorDe: (atributoId: string) => number
}

/** Os atributos da ficha com o que os selos e as passivas somam agora (`bonus`), para a conta do host e a prévia da tela. */
export function atributosDaQueda(personagem: Personagem, sistema: SistemaDeRpg, bonus?: BonusDaBatalha): AtributosDaQueda {
  return {
    nomeDe: (atributoId) => nomeDoAtributoNoTeste(sistema, atributoId),
    valorDe: (atributoId) => valorComAsPartes(valorDoRank(personagem, atributoId), partesDoBonus(bonus, atributoId)),
    modificadorDe: (atributoId) => modificadorDoTeste(personagem, sistema, atributoId, bonus),
  }
}

/** O dado de uma condição, já rolado. */
export interface DadoDaQueda {
  lados: number
  valor: number
  modificador: number
  total: number
  cd: number
  passou: boolean
  /** O atributo somado; '' = dado puro. */
  atributo: string
}

/** O que uma cobrança deu: o que sai da ficha, o dado, e se ele segue de pé. */
export interface CobrancaDaQueda {
  passou: boolean
  sp: number
  perde: { atributo: string; n: number } | null
  dado: DadoDaQueda | null
  /** Só falta derrubar alguém: julgado no fim da vez. */
  deve: boolean
  textos: string[]
}

/** O dado de `lados` feito de d20 (o único que a mesa e o treino com semente sorteiam): dois d20 dão 400 casos iguais. */
export function rolarLados(rolarD20: () => number, lados: number): number {
  if (lados === 20) return rolarD20()
  const casos = 400
  const inteiros = casos - (casos % lados)
  const sorteio = (): number => (rolarD20() - 1) * 20 + rolarD20() - 1
  const primeiro = sorteio()
  // O caso que sobra da divisão rola mais uma vez só: um d20 preso numa prova não pode prender o laço.
  return ((primeiro < inteiros ? primeiro : sorteio()) % lados) + 1
}

function rolarADaCondicao(dado: NonNullable<CondicoesDoDePe['dado']>, rolagens: number, atributos: AtributosDaQueda, rolarD20: () => number): DadoDaQueda {
  const valor = rolarLados(rolarD20, dado.lados)
  const modificador = dado.soma === undefined ? 0 : atributos.modificadorDe(dado.soma)
  const total = valor + modificador
  const cd = dado.passa + (dado.sobe ?? 0) * rolagens
  return { lados: dado.lados, valor, modificador, total, cd, passou: total >= cd, atributo: dado.soma === undefined ? '' : atributos.nomeDe(dado.soma) }
}

/** "d20 10 contra 8: passou": o mesmo número que o dado mostra na tela de todos. */
export function textoDoDado(dado: DadoDaQueda): string {
  const soma = dado.modificador === 0 ? '' : ` ${dado.modificador > 0 ? '+' : '−'} ${Math.abs(dado.modificador)} = ${dado.total}`
  return `d${dado.lados} ${dado.valor}${soma} contra ${dado.cd}: ${dado.passou ? 'passou' : 'falhou'}`
}

/**
 * Cobra as condições. "Todas": o que já se sabe que falta (SP, atributo) derruba sem rolar nem cobrar o resto; depois o
 * dado. "Qualquer uma": tenta na ordem SP, dado, atributo, e para na primeira que der. Derrubar alguém fica para o fim da vez.
 */
export function cobrarAQueda(condicoes: CondicoesDoDePe, tem: { sp: number; rolagens: number; atributos: AtributosDaQueda; rolarD20: () => number }): CobrancaDaQueda {
  const { sp, dado, perde, derrubar } = condicoes
  const { atributos } = tem
  const temSp = sp === undefined || tem.sp >= sp
  const temAtributo = perde === undefined || atributos.valorDe(perde.atributo) >= perde.n
  const faltaSp = sp === undefined || temSp ? [] : [`SP insuficiente (${tem.sp} de ${sp})`]
  const faltaAtributo = perde === undefined || temAtributo ? [] : [`${atributos.nomeDe(perde.atributo)} insuficiente`]
  const pagou = (n: number): string => `pagou ${n} SP`
  const perdeu = (qual: { atributo: string; n: number }): string => `perdeu ${qual.n} de ${atributos.nomeDe(qual.atributo)}`
  const nada: CobrancaDaQueda = { passou: false, sp: 0, perde: null, dado: null, deve: false, textos: [] }
  if (condicoes.jeito === 'todas') {
    if (!temSp || !temAtributo) return { ...nada, textos: [...faltaSp, ...faltaAtributo] }
    const rolado = dado === undefined ? null : rolarADaCondicao(dado, tem.rolagens, atributos, tem.rolarD20)
    const textos = [...(sp === undefined ? [] : [pagou(sp)]), ...(perde === undefined ? [] : [perdeu(perde)]), ...(rolado === null ? [] : [textoDoDado(rolado)])]
    return { passou: rolado === null || rolado.passou, sp: sp ?? 0, perde: perde ?? null, dado: rolado, deve: derrubar === true && (rolado === null || rolado.passou), textos }
  }
  if (sp !== undefined && temSp) return { ...nada, passou: true, sp, textos: [pagou(sp)] }
  const rolado = dado === undefined ? null : rolarADaCondicao(dado, tem.rolagens, atributos, tem.rolarD20)
  const ateAqui = [...faltaSp, ...(rolado === null ? [] : [textoDoDado(rolado)])]
  if (rolado?.passou === true) return { ...nada, passou: true, dado: rolado, textos: ateAqui }
  if (perde !== undefined && temAtributo) return { ...nada, passou: true, dado: rolado, perde, textos: [...ateAqui, perdeu(perde)] }
  const nenhuma = sp === undefined && dado === undefined && perde === undefined
  return { ...nada, passou: derrubar === true || nenhuma, dado: rolado, deve: derrubar === true, textos: [...ateAqui, ...faltaAtributo] }
}

/** O dado na tela de todos: o MESMO número da conta, com os lados do dado quando não é d20. */
export function testeDaQueda(dado: DadoDaQueda, tokenId: string): TesteNaTela {
  const { lados, valor, modificador, total, cd, passou, atributo } = dado
  return { tokenId, lado: 'quemUsa', atributo, contra: { tipo: 'cd', cd }, passou, d20: valor, modificador, total, ...(lados === 20 ? {} : { lados }) }
}

// ─── O selo e a conferência ───

/** O que o selo "De pé" precisa saber de quem o ganha. */
export interface QuemFicaDePe {
  tokenId: string
  cartaoId: string
  /** O nome da técnica, como a batalha o mostra. */
  origem: string
  /** Quantos ele já derrubou na batalha. */
  derrubados: number
  /** `DePeNoSelo.livreAcimaDe`: ausente = paga sempre. */
  livreAcimaDe?: number
}

/** O selo "De pé" da técnica: conta os turnos dele como todo selo, e só ele segura a ficha com 0 de vida. */
export function seloDePeNovo(peca: PecaDePe, quem: QuemFicaDePe, turnos: Pick<TurnosDaCena, 'cartas' | 'vez' | 'rodada'>, id: string): SeloDaBatalha {
  const selo = criarSelo(quem.tokenId, { nome: NOME_DO_DE_PE, turnos: peca.turnos, natureza: 'buff', cartaoId: quem.cartaoId, semRegra: true }, { id, rodada: turnos.rodada, ...ondeNaVez(turnos), origem: quem.origem })
  return { ...selo, dePe: { peca, rolagens: 0, derrubadosAntes: quem.derrubados, ...(quem.livreAcimaDe === undefined ? {} : { livreAcimaDe: quem.livreAcimaDe }) } }
}

/**
 * A técnica com a peça usada na vez, antes de cair (a que abre por derrubados): o selo entra agora e só cobra se a vida
 * chegar a 0. As condições da entrada são da queda: na vez, o preço é só o Custo. `null` = sem a peça, já de pé, ou sem lugar.
 */
export function comODePeNaVez(turnos: TurnosDaCena, quem: { tokenId: string; personagemId: string }, cartao: CartaoDaFicha, origem: string): { turnos: TurnosDaCena; seloId: string } | null {
  const peca = cartao.mecanica === undefined ? undefined : mecanicaDoCartao(cartao)?.dePe
  if (peca === undefined || seloDePeDe(turnos.selos, quem.tokenId) !== null) return null
  const selo = seloDePeNovo(peca, { tokenId: quem.tokenId, cartaoId: cartao.id, origem, derrubados: derrubadosNaBatalha(turnos.combate?.[quem.personagemId]), livreAcimaDe: 0 }, turnos, novoIdDeSelo())
  const selos = comSeloNovo(turnos.selos, selo)
  return selos === null ? null : { turnos: { ...turnos, selos }, seloId: selo.id }
}

/** O selo "Esgotado" com o que ele perdeu a mais: um selo por técnica, que soma e fica até o fim da batalha. */
export function esgotadoCom(antes: SeloDaBatalha | undefined, perde: { atributo: string; n: number }, quem: Pick<QuemFicaDePe, 'tokenId' | 'cartaoId' | 'origem'>, turnos: Pick<TurnosDaCena, 'cartas' | 'vez' | 'rodada'>, id: string): SeloDaBatalha {
  if (antes === undefined) {
    return criarSelo(quem.tokenId, { nome: NOME_DO_ESGOTADO, turnos: null, natureza: 'debuff', cartaoId: quem.cartaoId, semRegra: true, mods: [{ alvo: perde.atributo, delta: -perde.n }] }, { id, rodada: turnos.rodada, ...ondeNaVez(turnos), origem: quem.origem })
  }
  const mods = antes.mods ?? []
  const jaTem = mods.some((mod) => mod.alvo === perde.atributo)
  return { ...antes, mods: jaTem ? mods.map((mod) => (mod.alvo === perde.atributo ? { ...mod, delta: mod.delta - perde.n } : mod)) : [...mods, { alvo: perde.atributo, delta: -perde.n }] }
}

/** O selo "De pé" do token, se ele está de pé por uma técnica. */
export function seloDePeDe(selos: readonly SeloDaBatalha[] | undefined, tokenId: string): (SeloDaBatalha & { dePe: DePeNoSelo }) | null {
  for (const selo of selos ?? []) {
    if (selo.tokenId === tokenId && selo.dePe !== undefined) return { ...selo, dePe: selo.dePe }
  }
  return null
}

/**
 * As perguntas que alguém ainda pode responder: só as de quem segue na ordem. A ficha que saiu da luta deixa a entrada
 * guardada (o Desfazer da saída a devolve), mas ninguém espera por ela.
 */
export function perguntasDaQueda({ quedas, cartas }: Pick<TurnosDaCena, 'quedas' | 'cartas'>): { personagemId: string; queda: QuedaNaBatalha }[] {
  return Object.entries(quedas ?? {}).flatMap(([personagemId, queda]) => (queda.fase === 'pergunta' && cartas.some((carta) => carta.tokenId === queda.tokenId) ? [{ personagemId, queda }] : []))
}

/**
 * Por que a ficha com a peça não age agora: responde a pergunta antes, ou já caiu de verdade (o dado que falha no começo da
 * vez a derruba com a vez na mão). `null` = livre. Quem não tem a peça não tem entrada em `quedas`: segue como sempre foi.
 */
export function travaDaQueda(quedas: TurnosDaCena['quedas'], personagemId: string | null): string | null {
  const fase = personagemId === null ? undefined : quedas?.[personagemId]?.fase
  return fase === 'pergunta' ? MOTIVO_DA_PERGUNTA_DA_QUEDA : fase === 'caiu' ? MOTIVO_DE_QUEM_CAIU : null
}

/** Está livre da cobrança e do fim: foi curado acima da vida com que ficou (ou nem chegou a 0, na usada antes da queda). */
export function escapouDaQueda(dePe: DePeNoSelo, vida: number): boolean {
  return dePe.livreAcimaDe !== undefined && vida > dePe.livreAcimaDe
}

/** A queda de verdade, sobre a de antes: a pergunta e quem bateu saem, e a conta de quedas sobe uma. */
export function quedaDeVerdade(antes: QuedaNaBatalha): QuedaNaBatalha {
  const { tecnicas: _tecnicas, porQuem: _porQuem, ...resto } = antes
  return { ...resto, fase: 'caiu', caiuVezes: (antes.caiuVezes ?? 0) + 1 }
}

/** De pé e fora de perigo: a mesma conta de quedas, sem a pergunta nem quem bateu. */
export function quedaResolvida(antes: QuedaNaBatalha): QuedaNaBatalha {
  const { tecnicas: _tecnicas, porQuem: _porQuem, ...resto } = antes
  return { ...resto, fase: 'inteiro' }
}

/** As cartas de quem pode ficar de pé: a original de cada ficha, fora do bando. */
function cartasDaQueda(turnos: TurnosDaCena, personagens: readonly Personagem[]): { carta: CartaDaOrdem; personagem: Personagem }[] {
  const vistos = new Set<string>()
  const lista: { carta: CartaDaOrdem; personagem: Personagem }[] = []
  for (const carta of turnos.cartas) {
    if (carta.personagemId === null || carta.bando !== undefined || vistos.has(carta.personagemId)) continue
    vistos.add(carta.personagemId)
    const personagem = personagens.find((candidato) => candidato.id === carta.personagemId)
    if (personagem !== undefined && podeFicarDePe(personagem)) lista.push({ carta, personagem })
  }
  return lista
}

/**
 * A vida chegou a 0 agora: o selo "De pé" segura, a pergunta abre com as técnicas DESTA hora, ou caiu. Uma queda, uma
 * decisão: a linha que a causou chama aqui (`stores/batalha/doNucleo/quedasDaCena.ts`), e a conferência da gravação só
 * decide a que não passou por linha nenhuma (o ajuste da ficha). Quem já tinha caído e levantou cai de novo, na mesma conta.
 */
export function quedaNaHora(antes: QuedaNaBatalha | undefined, tokenId: string, temSelo: boolean, abertas: () => string[]): QuedaNaBatalha {
  const base: QuedaNaBatalha = antes === undefined ? { tokenId, fase: 'inteiro' } : antes.fase === 'caiu' ? quedaResolvida(antes) : antes
  if (temSelo) return base.fase === 'dePe' ? base : { ...quedaResolvida(base), fase: 'dePe' }
  const tecnicas = abertas()
  return tecnicas.length === 0 ? quedaDeVerdade(base) : { ...base, fase: 'pergunta', tecnicas }
}

/**
 * Põe `TurnosDaCena.quedas` em dia com a vida de cada ficha que tem a peça. Roda a cada gravação da cena: a queda que uma
 * linha já decidiu passa igual, e a que veio de fora (o perigo do mapa, o ajuste do mestre) é decidida aqui. A pergunta
 * aberta não é julgada de novo: só a resposta, a vez que acaba ou a cura a fecham. O selo tirado com a vida em 0 vira
 * "caiu", nunca outra pergunta. Nada muda = o MESMO objeto.
 */
export function comQuedasEmDia(turnos: TurnosDaCena, personagens: readonly Personagem[], sistema: SistemaDeRpg | null, abertas: (personagem: Personagem, carta: CartaDaOrdem) => string[]): TurnosDaCena {
  const recurso = recursoDeVida(sistema)
  const fichas = recurso === null ? [] : cartasDaQueda(turnos, personagens)
  if (recurso === null || fichas.length === 0) return turnos
  let quedas = turnos.quedas
  for (const { carta, personagem } of fichas) {
    const vida = vidaDoPersonagem(personagem, recurso)
    if (vida === null) continue
    const antes = quedas?.[personagem.id]
    const depois = quedaDeAgora(antes, carta.tokenId, vida.atual, seloDePeDe(turnos.selos, carta.tokenId) !== null, () => abertas(personagem, carta))
    if (depois !== antes) quedas = { ...(quedas ?? {}), [personagem.id]: depois }
  }
  return quedas === turnos.quedas ? turnos : { ...turnos, quedas }
}

function quedaDeAgora(antes: QuedaNaBatalha | undefined, tokenId: string, vida: number, temSelo: boolean, abertas: () => string[]): QuedaNaBatalha {
  // A ficha que a batalha vê pela primeira vez já a 0 entrou caída: não é hora de perguntar.
  const base: QuedaNaBatalha = antes ?? { tokenId, fase: vida > 0 || temSelo ? 'inteiro' : 'caiu' }
  if (temSelo) {
    if (base.fase === 'dePe') return base
    const { tecnicas: _tecnicas, ...semTecnicas } = base
    return { ...semTecnicas, fase: 'dePe' }
  }
  if (vida > 0) return base.fase === 'inteiro' && base.porQuem === undefined ? base : quedaResolvida(base)
  if (base.fase === 'caiu' || base.fase === 'pergunta') return base
  return base.fase === 'dePe' ? quedaDeVerdade(base) : quedaNaHora(base, tokenId, false, abertas)
}

/**
 * O Desfazer da linha que o derrubou: quem estava caído e voltou a ter vida por ela não caiu, e a conta de quedas desce
 * uma. Só o Desfazer chama: na cura, quem levanta continua tendo caído. Nada muda = o MESMO objeto.
 */
export function comAQuedaDesfeita(turnos: TurnosDaCena, personagens: readonly Personagem[], sistema: SistemaDeRpg | null): TurnosDaCena {
  const recurso = recursoDeVida(sistema)
  if (recurso === null || turnos.quedas === undefined) return turnos
  let quedas = turnos.quedas
  for (const [personagemId, queda] of Object.entries(turnos.quedas)) {
    const personagem = queda.fase === 'caiu' ? personagens.find((candidato) => candidato.id === personagemId) : undefined
    const vida = personagem === undefined ? null : vidaDoPersonagem(personagem, recurso)
    if (vida === null || vida.atual <= 0) continue
    const { caiuVezes = 0, ...resto } = quedaResolvida(queda)
    quedas = { ...quedas, [personagemId]: caiuVezes <= 1 ? resto : { ...resto, caiuVezes: caiuVezes - 1 } }
  }
  return quedas === turnos.quedas ? turnos : { ...turnos, quedas }
}
