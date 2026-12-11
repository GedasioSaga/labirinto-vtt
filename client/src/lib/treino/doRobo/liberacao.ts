/** O preparo que libera o golpe: o que a técnica pede antes (gasto, reação, postura, condição) e os golpes que sobem na frente, tirado de robo.ts na Fase 3 da arrumação. */
import { type TecnicaNoMenu } from '../../batalha/acoes'
import { type PedidoDeAcao } from '../../batalha/combate'
import { pecasDoCartao } from '../../batalha/mecanica/leitura'
import type { MecanicaV1 } from '../../batalha/mecanica/modelo'
import { type Referencia } from '../../batalha/requisitos/modelo'
import { acumuladoresDoPersonagem, nivelDoAcumulador } from '../../batalha/acumuladorNaBatalha'
import { nomesDosSelos } from '../../batalha/requisitos/montar'
import { type TecnicaDoRobo } from '../roboDosItens'
import { type VezDoRobo, type GolpeCandidato } from './tipos'
import { requisitosParaUsar, utilizavel, papelDaTecnica, custaOGolpe, preparoDaVez, tecnicasDeApoio, mesmoNome } from './leituraDaTecnica'
import { pedidoForaDoGolpe, spDaTecnicaDoRobo } from './pedidos'
import { barradoNoMenu } from './golpes'

/** A técnica em recarga vale a espera concentrando quando dá pelo menos isto vezes o melhor golpe de agora. */
export const VANTAGEM_PARA_ESPERAR = 2

/**
 * L9 (ROB): o que libera o golpe barrado: a condição em si (pelo nome), a carga do Concentrar, ou a técnica que sobe o
 * acumulador. B10e (L9 (a)): ou o acumulador que sobe "a cada `cada` SP gastos" (`sp` = o SP que falta gastar para o nível),
 * ou o que sobe ao gastar a reação.
 */
type Liberacao =
  | { tipo: 'selo'; nome: string }
  | { tipo: 'carga' }
  | { tipo: 'acumulador'; tecnica: Referencia }
  | { tipo: 'gastaSp'; sp: number; cada: number }
  | { tipo: 'gastaReacao' }

/**
 * L9 (ROB): o primeiro requisito em si que falta para o cartão e que o robô sabe preparar: a condição em si que ele não
 * tem, a carga abaixo da pedida, o acumulador abaixo do nível que sobe ao usar uma técnica. `null` = nenhum (o resto
 * dos requisitos, a regra confere).
 */
function oQueLibera(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): Liberacao | null {
  const meus = nomesDosSelos(vez.turnos.selos, vez.carta.tokenId)
  for (const requisito of requisitosParaUsar(cartao)) {
    if (requisito.tipo === 'selo' && requisito.nao !== true && !meus.some((nome) => mesmoNome(nome, requisito.nome))) return { tipo: 'selo', nome: requisito.nome }
    if (requisito.tipo === 'concentracao' && requisito.nao !== true && (vez.combate?.carga ?? 0) < requisito.n) return { tipo: 'carga' }
    if (requisito.tipo !== 'contador' || requisito.nao === true) continue
    const { acumulador } = requisito
    const def = acumuladoresDoPersonagem(vez.personagem).find((candidato) => candidato.id === acumulador.id || mesmoNome(candidato.nome, acumulador.nome))
    const nivel = def === undefined ? 0 : nivelDoAcumulador(vez.combate, def.id)
    if (def === undefined || nivel >= requisito.nivel) continue
    for (const subida of def.sobe) if (subida.quando === 'usaTecnica') return { tipo: 'acumulador', tecnica: subida.tecnica }
    // B10e (L9 (a)): só depois do "ao usar a técnica X" (a ficha que tinha os dois segue igual). As subidas de golpe já sobem
    // batendo e as do inimigo não dependem de quem usa: só o SP e a reação gastos valem um preparo.
    for (const subida of def.sobe) {
      if (subida.quando === 'gastaSp' && subida.cada > 0 && subida.quanto > 0) return { tipo: 'gastaSp', sp: Math.ceil((requisito.nivel - nivel) / subida.quanto) * subida.cada, cada: subida.cada }
      if (subida.quando === 'gastaReacao' && subida.quanto > 0 && vez.combate?.semReacao !== true) return { tipo: 'gastaReacao' }
    }
  }
  return null
}

/** L9 (ROB): o cartão é o da técnica que a referência aponta (pelo id; sem id, pelo nome). */
function ehATecnica(cartao: TecnicaNoMenu['cartao'], referencia: Referencia): boolean {
  return referencia.id !== undefined ? cartao.id === referencia.id : mesmoNome(cartao.nome, referencia.nome)
}

/**
 * L9 (ROB), a Esperta: o preparo pela regra do Concentrar (`VANTAGEM_PARA_ESPERAR`). O golpe de mais dano que só um
 * requisito em si segura agora (`oQueLibera`) vale pelo menos 2x o melhor golpe que sai agora (o primeiro dos `golpes`, em
 * ordem, que não é barrado): o que o libera vem antes. `null` = nada a preparar.
 */
export function liberacaoDaVez(vez: VezDoRobo, golpes: readonly GolpeCandidato[]): Liberacao | null {
  const liberacoes = new Map<string, Liberacao>()
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) !== 'golpe') continue
      const liberacao = oQueLibera(vez, tecnica.cartao)
      if (liberacao !== null) liberacoes.set(tecnica.cartao.id, liberacao)
    }
  }
  // O robô não confere os requisitos no menu: o golpe barrado está entre os `golpes`, com o mesmo peso dos outros.
  const barrado = golpes.find((golpe) => golpe.cartaoId !== null && liberacoes.has(golpe.cartaoId))
  if (barrado?.cartaoId === undefined || barrado.cartaoId === null) return null
  const agora = golpes.find((golpe) => golpe.cartaoId === null || !liberacoes.has(golpe.cartaoId))?.dano ?? 0
  return barrado.dano >= VANTAGEM_PARA_ESPERAR * agora ? (liberacoes.get(barrado.cartaoId) ?? null) : null
}

/**
 * L9 (ROB): a técnica de apoio que libera (a montada "em si" que põe a condição pedida, ou a que sobe o acumulador), no
 * próprio robô. A que custa o golpe, só na vez de preparo e, a da condição, só se a condição dura até a próxima vez (a de 1
 * turno em si acaba no fim da própria vez: o robô prepararia para sempre sem bater).
 */
export function pedidosQueLiberam(vez: VezDoRobo, liberacao: Liberacao): PedidoDeAcao[] {
  // B10e (L9 (a)): o SP e a reação gastos sobem batendo (o golpe vai na frente, `comOPreparoNaFrente`); B10h: sem golpe que
  // os gaste, a técnica de apoio "em si" que os gasta prepara (`gastoEmSiQuePrepara`).
  if (liberacao.tipo === 'gastaSp' || liberacao.tipo === 'gastaReacao') return gastoEmSiQuePrepara(vez, liberacao)
  if (liberacao.tipo !== 'acumulador' && liberacao.tipo !== 'selo') return []
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) === 'golpe') continue
    const pecas = pecasDoCartao(tecnica.cartao)
    if (pecas === null || pecas.alvo.quem !== 'si') continue
    const pesa = custaOGolpe(tecnica.acao)
    if (pesa && !preparo) continue
    if (liberacao.tipo === 'acumulador' ? !ehATecnica(tecnica.cartao, liberacao.tecnica) : !poeACondicaoQueDura(pecas, liberacao.nome, pesa)) continue
    lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: vez.carta.tokenId, dano: null }]))
  }
  return lista
}

/**
 * B10h ("Ficou da B10f" (e) = "Ficou da B10e" (g), a 1ª metade): o acumulador que sobe ao gastar SP (pelo menos `cada`) ou
 * a reação, sem golpe que o gaste (o golpe que gasta vai na frente e prepara batendo): a técnica de apoio "em si" que gasta
 * o SP (o custo dela) ou a reação (pede a reação livre) prepara, a mais barata em SP. A que custa o golpe, só na vez de
 * preparo (`preparoDaVez`), como as outras. `[]` = há golpe que gasta, ou nenhuma técnica em si gasta.
 */
function gastoEmSiQuePrepara(vez: VezDoRobo, liberacao: Extract<Liberacao, { tipo: 'gastaSp' | 'gastaReacao' }>): PedidoDeAcao[] {
  const gasta = (tecnica: TecnicaDoRobo): boolean =>
    liberacao.tipo === 'gastaSp' ? spDaTecnicaDoRobo(tecnica) >= liberacao.cada : requisitosParaUsar(tecnica.cartao).some((requisito) => requisito.tipo === 'reacaoLivre')
  const golpeQueGasta = vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => utilizavel(tecnica, vez.personagem, vez.sistema) && papelDaTecnica(tecnica, true) === 'golpe' && !barradoNoMenu(vez, tecnica.cartao) && gasta(tecnica)))
  if (golpeQueGasta) return []
  const preparo = preparoDaVez(vez)
  const emSi = tecnicasDeApoio(vez).filter((tecnica) => {
    if (!utilizavel(tecnica, vez.personagem, vez.sistema) || papelDaTecnica(tecnica, true) === 'golpe' || pecasDoCartao(tecnica.cartao)?.alvo.quem !== 'si') return false
    return (preparo || !custaOGolpe(tecnica.acao)) && gasta(tecnica)
  })
  const [maisBarata] = [...emSi].sort((a, b) => spDaTecnicaDoRobo(a) - spDaTecnicaDoRobo(b))
  return maisBarata === undefined ? [] : [pedidoForaDoGolpe(vez, maisBarata, [{ tokenId: vez.carta.tokenId, dano: null }])]
}

/** L9 (ROB): as peças põem a condição `nome`; `pesa` = a técnica custa o golpe, e então a condição tem de durar 2 turnos ou mais. */
function poeACondicaoQueDura(pecas: MecanicaV1, nome: string, pesa: boolean): boolean {
  return pecas.efeitos.some((efeito) => efeito.tipo === 'selo' && mesmoNome(efeito.nome, nome) && (!pesa || typeof efeito.duracao !== 'number' || efeito.duracao >= 2))
}

/** L9 (ROB): o golpe que sobe o acumulador do golpe barrado vai na frente dos outros (a ordem do resto não muda). */
function comOQueSobeNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], referencia: Referencia): GolpeCandidato[] {
  const sobe = (golpe: GolpeCandidato): boolean => vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => tecnica.cartao.id === golpe.cartaoId && ehATecnica(tecnica.cartao, referencia)))
  return [...golpes.filter(sobe), ...golpes.filter((golpe) => !sobe(golpe))]
}

/**
 * B10c (L9 (b)), a Esperta: a postura que libera o golpe barrado pela condição em si. O golpe no inimigo cujo selo vai em quem
 * usa (`em: 'quemUsa'`) com o nome pedido vai na frente dos outros, como o que sobe o acumulador: ele bate e deixa a condição
 * para o golpe barrado (na mesma vez, ou na próxima). A ordem do resto não muda.
 */
function comAPosturaNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], nome: string): GolpeCandidato[] {
  const poeEmSi = (cartao: TecnicaNoMenu['cartao']): boolean =>
    (pecasDoCartao(cartao)?.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.em === 'quemUsa' && mesmoNome(efeito.nome, nome))
  const postura = (golpe: GolpeCandidato): boolean => vez.menus.some(({ tecnicas }) => tecnicas.some((tecnica) => tecnica.cartao.id === golpe.cartaoId && poeEmSi(tecnica.cartao)))
  return [...golpes.filter(postura), ...golpes.filter((golpe) => !postura(golpe))]
}

/** B10e: a técnica do menu do golpe candidato (o Atacar e o item: `undefined`). */
function tecnicaDoGolpe(vez: VezDoRobo, golpe: GolpeCandidato): TecnicaDoRobo | undefined {
  return golpe.cartaoId === null ? undefined : vez.menus.flatMap((menu) => menu.tecnicas).find((tecnica) => tecnica.cartao.id === golpe.cartaoId)
}

/**
 * B10e (L9 (a)), a Esperta: o acumulador sobe "a cada `cada` SP gastos". Vai na frente o golpe que sai (não barrado) mais
 * barato que gasta o SP que falta de uma vez; nenhum gasta tudo: o que mais gasta (sobe o que dá agora). O golpe que custa
 * menos que `cada` não sobe nada (o resto não guarda, `quantoARegraSobe`). A ordem do resto não muda.
 */
function comOGastoNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[], sp: number, cada: number): GolpeCandidato[] {
  const custoDe = (golpe: GolpeCandidato): number => {
    const tecnica = tecnicaDoGolpe(vez, golpe)
    return tecnica === undefined ? 0 : spDaTecnicaDoRobo(tecnica)
  }
  const sobem = golpes.filter((golpe) => golpe.barrado !== true && custoDe(golpe) >= cada)
  const alcancam = sobem.filter((golpe) => custoDe(golpe) >= sp)
  const escolhido = alcancam.length > 0 ? alcancam.reduce((melhor, golpe) => (custoDe(golpe) < custoDe(melhor) ? golpe : melhor)) : sobem.reduce<GolpeCandidato | undefined>((melhor, golpe) => (melhor === undefined || custoDe(golpe) > custoDe(melhor) ? golpe : melhor), undefined)
  return escolhido === undefined ? [...golpes] : [escolhido, ...golpes.filter((golpe) => golpe !== escolhido)]
}

/** B10e (L9 (a)), a Esperta: o acumulador sobe ao gastar a reação: o golpe que sai e pede a reação livre (e a gasta) vai na frente. */
function comAReacaoGastaNaFrente(vez: VezDoRobo, golpes: readonly GolpeCandidato[]): GolpeCandidato[] {
  const gasta = (golpe: GolpeCandidato): boolean => {
    const tecnica = tecnicaDoGolpe(vez, golpe)
    return golpe.barrado !== true && tecnica !== undefined && requisitosParaUsar(tecnica.cartao).some((requisito) => requisito.tipo === 'reacaoLivre')
  }
  return [...golpes.filter(gasta), ...golpes.filter((golpe) => !gasta(golpe))]
}

/** L9 (ROB) e B10e: os golpes com o que prepara o golpe barrado na frente (a condição e a carga saem antes, como apoio). */
export function comOPreparoNaFrente(vez: VezDoRobo, golpes: GolpeCandidato[], liberacao: Liberacao | null): GolpeCandidato[] {
  switch (liberacao?.tipo) {
    case 'acumulador':
      return comOQueSobeNaFrente(vez, golpes, liberacao.tecnica)
    case 'selo':
      return comAPosturaNaFrente(vez, golpes, liberacao.nome)
    case 'gastaSp':
      return comOGastoNaFrente(vez, golpes, liberacao.sp, liberacao.cada)
    case 'gastaReacao':
      return comAReacaoGastaNaFrente(vez, golpes)
    default:
      return golpes
  }
}
