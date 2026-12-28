/** Os golpes candidatos do robô: o Atacar e as técnicas, o dano nos alvos (gastos, Só se, peso), o alcance no mapa e a ordem do mais forte, tirado de robo.ts na Fase 3 da arrumação. */
import { danoSugeridoDoAtaque, type SugestaoDoNpc } from '../../batalha/golpe'
import { motivoDoAtacar, type TecnicaNoMenu } from '../../batalha/acoes'
import { type PedidoDeAcao, type PedidoDeAlvo } from '../../batalha/combate'
import { type ContextoDaFormula } from '../../batalha/formula'
import { balaDaArma, balaDoPedido, type ArmaDaFicha } from '../../batalha/leituraDaFicha'
import { danoDaTecnica, danoDaTecnicaComAVida } from '../../batalha/leituraDaTecnica'
import { cartaoMontado, extrasNoAlvo, multiplicadoresDasPecas, pecasDoCartao } from '../../batalha/mecanica/leitura'
import type { MecanicaV1 } from '../../batalha/mecanica/modelo'
import { mudancaDasRespostas, respostasPadrao, somaDasRespostas } from '../../batalha/mecanicasAMao'
import { chaveDaResposta, type Referencia } from '../../batalha/requisitos/modelo'
import { acumuladoresDoPersonagem, bonusDoGasto, nivelDoAcumulador, type GastoDoAcumulador } from '../../batalha/acumuladorNaBatalha'
import type { TipoDoGolpe } from '../../condicoes/modelo'
import { contextoDosRequisitos, nomesDosSelos, retratoDoDono } from '../../batalha/requisitos/montar'
import { soSeVale } from '../../batalha/requisitos/soSe'
import { motivoDosRequisitosNoMenu } from '../../batalha/requisitos/portao'
import type { RespostasDoPedido } from '../../batalha/perguntaNaHora'
import { melhorBala, pedidoDoItem } from '../roboDosItens'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from '../../batalha/alcance/doGolpe'
import type { GrupoDoAlcance } from '../../batalha/alcance/condicoes'
import { type CandidatoNaForma } from '../../batalha/alcance/quemEntra'
import type { CartaoComAlcance } from '../../batalha/alcanceDoCartao'
import { type PegadaNaGrade } from '../../batalha/area'
import { idDoCartaoDoItem } from '../../batalha/itemNaBatalha'
import { alcancaOAlvo, formaDeArea, melhorColocacao, type AliadoNaArea } from '../movimentoDoRobo'
import { danoEsperado, quantoFaltaParaCair, tiposDoGolpeDoRobo } from '../roboEsperto'
import { type MapaDaVista, type Lutador, type VezDoRobo, type AlcanceDoCandidato, type GolpeCandidato } from './tipos'
import { podeSerAlvo } from './lutadores'
import { danoNoTeto, requisitosParaUsar, utilizavel, papelDaTecnica, mesmoNome } from './leituraDaTecnica'
import { comImbuir, comOnde, tokensDoPedido, pedidoDaTecnica, respostasDoGolpe, balaDaTecnica } from './pedidos'

/**
 * B7c (d): como a área das `pecas` trata o aliado dentro dela, pelo "em quem" de cada efeito (L4, EMQ; `AliadoNaArea`). A
 * que pega só inimigos: `fora`. A que pega todos: `evita` quando o dano não é só nos inimigos ou um efeito no alvo não tem
 * lado (o selo sem "Pega em", o empurrão, a zona); senão `ganha` quando algo bom é dos aliados (a cura, o tirar condições,
 * o selo com "Pega em: aliados"), ou `neutro`. O host aplica cada efeito no lado dele (`danoSoNoLado`, `ladoVale`).
 */
export function aliadoNaAreaDe(pecas: MecanicaV1 | null): AliadoNaArea {
  if (pecas?.alvo.quem !== 'todos') return 'fora'
  if (pecas.dano !== undefined && pecas.dano.lado !== 'inimigos') return 'evita'
  let ganha = false
  for (const efeito of pecas.efeitos) {
    if (efeito.tipo === 'cura') {
      if (efeito.em === undefined && efeito.lado !== 'inimigos') ganha = true
    } else if (efeito.tipo === 'tirarSelos') {
      if (efeito.lado === undefined && efeito.quais !== 'negativos') return 'evita'
      if (efeito.lado !== 'inimigos') ganha = true
    } else if (efeito.tipo === 'selo') {
      if (efeito.em !== undefined) continue
      if (efeito.lado === undefined) return 'evita'
      if (efeito.lado === 'aliados') ganha = true
    } else if (efeito.tipo === 'mover' || efeito.tipo === 'zona') return 'evita'
  }
  return ganha ? 'ganha' : 'neutro'
}

/** O Atacar com a arma (`null` = sem arma, a Força); `null` = a conta não lê o dano dela. */
function ataqueCom(vez: VezDoRobo, arma: ArmaDaFicha | null, alvo: string): GolpeCandidato | null {
  const { personagem, sistema, opcoes } = vez
  const montada = arma !== null && cartaoMontado(arma)
  // Construtor C8: a arma montada (efeito com usos, o Boomerang) fica fora sem a opção `armaMontada` (B5). Com ela, o dano
  // das peças, a mesma conta do host com os selos de quem age (os usos e o custo, a regra confere); sem dano lido, fora.
  // A só de efeito ("Nada" no Soma no ataque) já sai pela conta: `danoSugeridoDoAtaque` dá `null` (sem dano).
  if (montada && !opcoes.armaMontada) return null
  const lido = arma !== null && montada ? danoDaTecnica(arma, { personagem, sistema, arma, bonusDaBatalha: vez.bonus }) : null
  const semBala = lido === null ? danoSugeridoDoAtaque(personagem, sistema, arma) : lido.tipo === 'valor' ? lido.valor : null
  // B5 (`consumiveis`): a bala de mais dano que a mochila tem, quando ela passa o tiro sem bala.
  const bala = opcoes.consumiveis && arma !== null && !montada ? melhorBala(personagem, sistema, arma, semBala) : null
  // B07: sem escolha, a arma que exige munição atira a bala que sai (a do pente), e o dano é o do tiro com ela, como no host e na mira.
  const balaQueSai = arma === null || montada || bala !== null ? null : balaDoPedido(arma, undefined)
  const valor = bala?.dano ?? (balaQueSai === null ? semBala : danoSugeridoDoAtaque(personagem, sistema, arma, balaQueSai))
  if (valor === null) return null
  const dano = danoNoTeto(valor)
  const armaId = arma?.id ?? null
  const respostas = comImbuir(arma !== null && montada ? respostasPadrao(arma) : undefined, vez.imbuir)
  const extras = { ...(bala === null ? {} : { balaId: bala.balaId }), ...(respostas === undefined ? {} : { respostas }) }
  const alcance = alcanceDoCandidato(vez, arma, 'armas', alvo, 'fora')
  const perfurante = (bala === null || arma === null ? balaQueSai : balaDaArma(arma, bala.balaId))?.perfurante === true
  return { dano, cartaoId: null, armaId, alcance, pedido: { tipo: 'atacar', armaId, alvos: [{ tokenId: alvo, dano }], surpresa: false, perfurante, ...extras } }
}

/**
 * B7 (`mapa`): o alcance do golpe no mapa, a forma que vale agora com as condições de quem usa (a mesma leitura do host,
 * `alcanceDoGolpe`); `null` = sem mapa, ou o cartão sem alcance definido (o host não confere: sai de qualquer casa).
 */
export function alcanceDoCandidato(vez: VezDoRobo, cartao: CartaoComAlcance | null, grupo: GrupoDoAlcance, alvo: string, aliado: AliadoNaArea): AlcanceDoCandidato | null {
  if (vez.mapa === null) return null
  const alcance = alcanceDoGolpe(cartao, grupo, mudancasDoAlcanceDeQuemAge(vez.turnos.selos, vez.carta.tokenId, vez.personagem, vez.sistema))
  return alcance === null ? null : { forma: alcance.forma, alvo, aliado }
}

/** B7: o grupo do alcance do cartão (o item virado técnica conta como item), a mesma leitura do host (`grupoDoCartao`). */
export function grupoDoCartao(cartaoId: string): GrupoDoAlcance {
  return cartaoId.startsWith(idDoCartaoDoItem('')) ? 'itens' : 'habilidades'
}

/** B7: as fichas de pé que a área pode pegar (menos quem usa), com a casa e o lado, na ordem: os aliados, depois os inimigos. */
export function fichasDaVez(vez: VezDoRobo, mapa: MapaDaVista): CandidatoNaForma[] {
  const fichas: CandidatoNaForma[] = []
  const somar = (lutador: Lutador, inimigo: boolean): void => {
    const ficha = lutador === vez.eu ? null : mapa.pegada(lutador.vaga.tokenId)
    if (ficha !== null) fichas.push({ tokenId: lutador.vaga.tokenId, ficha, inimigo })
  }
  for (const aliado of vez.aliados) somar(aliado, false)
  for (const inimigo of vez.inimigos) somar(inimigo, true)
  return fichas
}

/** B7: o golpe sai de `quemUsa` e alcança? A área, se alguma colocação pega inimigo; o de alvo escolhido, se o alvo dele está no alcance. */
export function alcancaDe(mapa: MapaDaVista, golpe: GolpeCandidato, quemUsa: PegadaNaGrade, fichas: readonly CandidatoNaForma[]): boolean {
  const { alcance } = golpe
  if (alcance === undefined || alcance === null || alcance.forma.tipo === 'si') return true
  if (formaDeArea(alcance.forma) && golpe.naArea !== undefined) return melhorColocacao(alcance.forma, quemUsa, fichas, alcance.aliado, mapa.alcance, alcance.alvo) !== null
  const ficha = mapa.pegada(alcance.alvo)
  return ficha !== null && alcancaOAlvo(alcance.forma, quemUsa, { tokenId: alcance.alvo, ficha }, mapa.alcance)
}

/**
 * B7: o golpe como sai da casa de agora. A área cai na colocação que pega mais inimigos (`melhorColocacao`) e é refeita nos
 * alvos dela, com o centro e a direção; o de alvo escolhido sai só com o escolhido no alcance (e, na "vários", só com os
 * outros que também estão). `null` = não alcança daqui (o andar da vez cuida disso). Sem mapa ou sem alcance, o mesmo golpe.
 */
export function golpeDaqui(vez: VezDoRobo, golpe: GolpeCandidato, fichas: readonly CandidatoNaForma[]): GolpeCandidato | null {
  const { mapa } = vez
  const { alcance } = golpe
  if (mapa === null || alcance === undefined || alcance === null || alcance.forma.tipo === 'si') return golpe
  const quemUsa = mapa.pegada(vez.carta.tokenId)
  if (quemUsa === null) return golpe
  // B7c (d): na área de aliado de ganho, a colocação traz os aliados dentro (depois dos inimigos).
  const lutadoresDe = (tokenIds: readonly string[]): Lutador[] => tokenIds.flatMap((tokenId) => [...vez.inimigos, ...vez.aliados].filter((lutador) => lutador.vaga.tokenId === tokenId).slice(0, 1))
  if (formaDeArea(alcance.forma) && golpe.naArea !== undefined) {
    const colocacao = melhorColocacao(alcance.forma, quemUsa, fichas, alcance.aliado, mapa.alcance, alcance.alvo)
    if (colocacao === null) return null
    const { tokenIds, ...onde } = colocacao
    const refeito = golpe.naArea(lutadoresDe(tokenIds), onde)
    return refeito === null ? null : { ...golpe, ...refeito }
  }
  const marcados = tokensDoPedido(golpe.pedido)
  const noAlcance = marcados.filter((tokenId) => {
    const ficha = mapa.pegada(tokenId)
    return ficha !== null && alcancaOAlvo(alcance.forma, quemUsa, { tokenId, ficha }, mapa.alcance)
  })
  if (!noAlcance.includes(alcance.alvo)) return null
  if (noAlcance.length === marcados.length || golpe.naArea === undefined) return golpe
  const refeito = golpe.naArea(lutadoresDe(noAlcance), {})
  return refeito === null ? null : { ...golpe, ...refeito }
}

/**
 * Os Atacar possíveis: um por arma utilizável de dano legível; nenhuma (sem
 * arma, ou todas de dano que a conta não lê) = o Atacar sem arma, que o
 * `podeAgir` aceita sempre. Simples já gasta = nenhum.
 */
function ataques(vez: VezDoRobo, alvo: string): GolpeCandidato[] {
  if (vez.acoes !== null && motivoDoAtacar(vez.acoes) !== null) return []
  const lista: GolpeCandidato[] = []
  for (const { arma } of vez.menus) {
    const golpe = arma === null ? null : ataqueCom(vez, arma, alvo)
    if (golpe !== null) lista.push(golpe)
  }
  if (lista.length > 0) return lista
  const semArma = ataqueCom(vez, null, alvo)
  return semArma === null ? [] : [semArma]
}

/**
 * O dano da técnica no alvo: o lido; o "% da vida do alvo", com a vida dele (o motor refaz a conta na hora). `null` = a conta
 * não lê. B10f ("Ficou da B10e" (b)): na técnica da tabela à mão, a resposta que troca a fórmula (`respostas`) vale no número
 * do pedido, que é o que o host usa nela (ele não relê a tabela à mão). B10g ("Ficou da B10f" (a)): com a bala do pedido
 * (`formula.bala`), o "Dano da Bala" lê o número dela, como o host; o menu leu sem bala (0).
 */
function danoNoAlvo(tecnica: TecnicaNoMenu, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, alvo: Lutador, respostas: RespostasDoPedido | undefined): number | null {
  const comBala = formula.bala !== undefined && formula.bala !== null
  // Migração das habilidades (P1): também na técnica montada com a resposta que troca a fórmula (a peça Pergunta).
  if (comBala || mudancaDasRespostas(tecnica.cartao, respostas).dano !== null) {
    const comAResposta = danoDaTecnicaComAVida(tecnica.cartao, formula, alvo.vida, respostas)
    return comAResposta.tipo === 'valor' ? comAResposta.valor : null
  }
  if (tecnica.dano.tipo === 'valor') return tecnica.dano.valor
  if (tecnica.dano.tipo !== 'precisaAlvo' || alvo.vida === null) return null
  const comAVida = danoDaTecnicaComAVida(tecnica.cartao, formula, alvo.vida)
  return comAVida.tipo === 'valor' ? comAVida.valor : null
}

/** As técnicas de golpe possíveis, com o dano lido com cada arma utilizável (a que fala de "Dano da arma" muda com ela). */
function tecnicasDeGolpe(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  const { personagem, sistema } = vez
  const lista: GolpeCandidato[] = []
  const esperta = vez.opcoes.estrategia === 'esperta'
  for (const { arma, tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, esperta) !== 'golpe') continue
      const armaId = arma?.id ?? null
      const bala = balaDaTecnica(vez, tecnica, arma)
      const daVez = respostasDoGolpe(vez, tecnica, arma, bala)
      const pedidoCom = (alvos: readonly PedidoDeAlvo[]): PedidoDeAcao => pedidoDaTecnica(tecnica, sistema, armaId, alvos, tecnica.perfurante, vez.imbuir, daVez, bala?.id)
      const golpe = golpeNosAlvos(vez, tecnica, arma, alvo, pedidoCom)
      const barrado: { barrado?: true } = esperta && barradoNoMenu(vez, tecnica.cartao) ? { barrado: true } : {}
      if (golpe !== null) lista.push({ ...golpe, cartaoId: tecnica.cartao.id, armaId, ...noMapaDaTecnica(vez, tecnica, arma, alvo, pedidoCom), ...barrado })
    }
  }
  // B5 (`consumiveis`): o item de dano é golpe candidato como a técnica (sem arma: o host lê o dano das peças dele).
  for (const item of vez.itens) {
    if (!utilizavel(item.tecnica, personagem, sistema) || papelDaTecnica(item.tecnica) !== 'golpe') continue
    const pedidoCom = (alvos: readonly PedidoDeAlvo[]): PedidoDeAcao => pedidoDoItem(item, alvos)
    const golpe = golpeNosAlvos(vez, item.tecnica, null, alvo, pedidoCom)
    if (golpe !== null) lista.push({ ...golpe, cartaoId: item.tecnica.cartao.id, armaId: null, ...noMapaDaTecnica(vez, item.tecnica, null, alvo, pedidoCom) })
  }
  return lista
}

/** B7: o alcance da técnica (ou do item) no mapa e como refazê-la nos alvos que a área (ou o alcance) deixa. Sem mapa: nada. */
function noMapaDaTecnica(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'alcance' | 'naArea' | 'salta'> {
  const pecas = pecasDoCartao(tecnica.cartao)
  const alcance = alcanceDoCandidato(vez, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), alvo.vaga.tokenId, aliadoNaAreaDe(pecas))
  if (alcance === null) return {}
  const forma = pecas?.alvo.forma
  const divide = forma !== undefined && forma.tipo === 'varios' && forma.dividirDano === true
  const segundo = pecas?.dano?.segundoGolpe
  const escolhe: { escolhe?: true } = segundo?.salta?.escolhe === true ? { escolhe: true } : {}
  const salta = segundo?.salta === undefined ? {} : { salta: { fracao: segundo.fracao, casas: segundo.salta.casas, saltos: segundo.salta.saltos, ...escolhe } }
  return { alcance, ...salta, naArea: (alvos, onde) => golpeNosLutadores(vez, tecnica, arma, alvos, alvos[0] ?? null, divide, (pedidos) => comOnde(pedidoCom(pedidos), onde)) }
}

/**
 * B5 (`variosAlvos`): os alvos do golpe: o escolhido e, na técnica "vários (até N)", os inimigos seguintes do mais ferido
 * ao menos até N (com `trocarAlvo`, sem os que não podem ser alvo). `divide` = o dano se divide entre eles. Sem a opção,
 * ou de outra forma, só o escolhido, como antes.
 */
function alvosDoGolpe(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao'], alvo: Lutador): { alvos: Lutador[]; divide: boolean } {
  const forma = pecasDoCartao(cartao)?.alvo.forma
  if (!vez.opcoes.variosAlvos || forma === undefined || forma.tipo !== 'varios' || forma.max <= 1) return { alvos: [alvo], divide: false }
  const outros = vez.inimigos.filter((lutador) => lutador !== alvo && (!vez.opcoes.trocarAlvo || podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)))
  return { alvos: [alvo, ...outros].slice(0, forma.max), divide: forma.dividirDano === true }
}

/**
 * O golpe da técnica (ou do item) nos alvos dela, com o dano lido em cada um; `null` = a conta não lê o dano no escolhido.
 * Na ordem dos golpes conta a soma dos alvos (B5: a de vários alvos que acerta 3 vale o triplo); a que divide, um só.
 */
function golpeNosAlvos(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'dano' | 'pedido' | 'noPrincipal'> | null {
  const { alvos, divide } = alvosDoGolpe(vez, tecnica.cartao, alvo)
  return golpeNosLutadores(vez, tecnica, arma, alvos, alvo, divide, pedidoCom)
}

/**
 * B9b (f), B10g-2: o gasto "na hora" do acumulador (o requisito A4 com `gasta` e `ate`: quem usa escolhe de `nivel` até o
 * teto, no máximo o que tem; sem resposta, o host lê o teto). Só os que têm escolha (teto acima do mínimo).
 */
function gastosNaHora(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): { chave: string; minimo: number; teto: number; acumulador: Referencia }[] {
  const definicoes = acumuladoresDoPersonagem(vez.personagem)
  return requisitosParaUsar(cartao).flatMap((requisito) => {
    if (requisito.tipo !== 'contador' || requisito.gasta !== true || requisito.ate === undefined || requisito.nao === true) return []
    const { acumulador } = requisito
    const def = definicoes.find((candidato) => candidato.id === acumulador.id || mesmoNome(candidato.nome, acumulador.nome))
    const teto = def === undefined ? 0 : Math.min(requisito.ate, nivelDoAcumulador(vez.combate, def.id))
    return teto > requisito.nivel ? [{ chave: chaveDaResposta(requisito.id), minimo: requisito.nivel, teto, acumulador }] : []
  })
}

/** B9b (f): o que o pedido gasta dos acumuladores na hora, pela resposta dele (um número entre o mínimo e o teto), senão o teto. */
function gastosDoPedido(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao'], respostas: RespostasDoPedido | undefined): GastoDoAcumulador[] {
  return gastosNaHora(vez, cartao).map(({ chave, minimo, teto, acumulador }) => {
    const resposta = respostas?.[chave]
    return { acumulador, n: typeof resposta === 'number' && resposta >= minimo && resposta <= teto ? resposta : teto }
  })
}

/** B9b (f): o dano que o gasto soma no golpe (o acumulador "pelo que gastou", `bonusDoGasto`, a mesma conta do host). */
function danoDoGastoNaHora(vez: VezDoRobo, gastos: readonly GastoDoAcumulador[]): number {
  return gastos.length === 0 ? 0 : bonusDoGasto(acumuladoresDoPersonagem(vez.personagem), gastos).reduce((soma, parte) => soma + parte.delta, 0)
}

/**
 * B9b (f), B10g-2, a Esperta: o acumulador de gasto "na hora" vai inteiro (o teto, a resposta de partida) só quando o
 * golpe com ele derruba o principal (o dano cru contra o que falta para cair); senão, as respostas que gastam o mínimo e
 * guardam a carga para o abate. `null` = nada a guardar (sem gasto na hora, sem principal, ou derruba).
 */
function gastoGuardado(vez: VezDoRobo, tecnica: TecnicaNoMenu, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, principal: Lutador | null, respostas: RespostasDoPedido | undefined): Record<string, number> | null {
  const naHora = gastosNaHora(vez, tecnica.cartao)
  if (naHora.length === 0 || principal === null) return null
  const valor = danoNoAlvo(tecnica, formula, principal, respostas)
  const falta = quantoFaltaParaCair(principal.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
  if (valor !== null && falta !== null && danoNoTeto(valor + danoDoGastoNaHora(vez, gastosDoPedido(vez, tecnica.cartao, respostas))) >= falta) return null
  return Object.fromEntries(naHora.map((gasto) => [gasto.chave, gasto.minimo]))
}

/** O golpe nos `alvos`, com o dano lido em cada um; `null` = a conta não lê o dano no `principal` (ou não sobrou alvo). B7: a área usa este. */
function golpeNosLutadores(vez: VezDoRobo, tecnica: TecnicaNoMenu, arma: ArmaDaFicha | null, alvos: readonly Lutador[], principal: Lutador | null, divide: boolean, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): Pick<GolpeCandidato, 'dano' | 'pedido' | 'noPrincipal'> | null {
  // As respostas que vão no pedido (as mesmas com qualquer alvo): a da tabela à mão muda o dano lido (B10f).
  const semAlvos = pedidoCom([])
  const respostas = semAlvos.tipo === 'habilidade' ? semAlvos.respostas : undefined
  // B10g ("Ficou da B10f" (a)): a bala do pedido entra na conta, como o host a lê (`balaDaArma` pelo `balaId`).
  const bala = semAlvos.tipo === 'habilidade' && semAlvos.balaId !== undefined && arma !== null ? balaDaArma(arma, semAlvos.balaId) : null
  // B9b (f), B10g-2: o dano do acumulador "pelo que gastou" que o gasto na hora do pedido leva (sem resposta, o teto), como o
  // host; a Esperta guarda a carga (o mínimo) quando o teto não derruba o principal (`gastoGuardado`).
  const semGasto = { personagem: vez.personagem, sistema: vez.sistema, arma, bonusDaBatalha: vez.bonus, ...(bala === null ? {} : { bala }) }
  const guardado = vez.opcoes.estrategia === 'esperta' ? gastoGuardado(vez, tecnica, semGasto, principal, respostas) : null
  const respostasDoGasto = guardado === null ? respostas : { ...(respostas ?? {}), ...guardado }
  const formula = semGasto
  const doGasto = danoDoGastoNaHora(vez, gastosDoPedido(vez, tecnica.cartao, respostasDoGasto))
  const pedidos: PedidoDeAlvo[] = []
  const lidos: { lutador: Lutador; dano: number }[] = []
  for (const lutador of alvos) {
    const valor = danoNoAlvo(tecnica, formula, lutador, respostas)
    if (valor === null) {
      if (lutador === principal) return null
      continue
    }
    const dano = danoNoTeto(valor + doGasto)
    pedidos.push({ tokenId: lutador.vaga.tokenId, dano })
    lidos.push({ lutador, dano })
  }
  if (pedidos.length === 0) return null
  const feito = pedidoCom(pedidos)
  const pedido = guardado !== null && feito.tipo === 'habilidade' ? { ...feito, respostas: respostasDoGasto } : feito
  const esperta = vez.opcoes.estrategia === 'esperta'
  // B10b ("Ficou da L10" (e)), a Esperta: as respostas que vão no pedido (a paga de mais dano, o Imbuir) dão o tipo e somam
  // o "+N" delas em cada alvo, como o host (`somaDasRespostas` em `lancarGolpe`). A Simples segue pelo dano cru.
  const tipos = esperta ? tiposDoGolpeDoRobo(tecnica.cartao, respostas ?? (cartaoMontado(tecnica.cartao) ? respostasPadrao(tecnica.cartao) : undefined)) : []
  const daResposta = esperta ? somaDasRespostas(tecnica.cartao, respostas) : 0
  // B10h (B9b (j), a 2ª metade), a Esperta: o "Só se" (L4) de cada alvo multiplica e soma só no alvo que cumpre, como o host.
  const soSe = esperta ? soSeDoGolpe(vez, tecnica.cartao) : null
  // O peso de cada alvo na ordem dos golpes: o dano cru (Simples) ou o que chega nele (B9 (b), a Esperta).
  const pesos = lidos.map(({ lutador, dano }) => pesoNoAlvo(vez, lutador, tecnica.cartao.nome, tipos, comOSoSe(soSe, lutador, dano + daResposta)))
  const dano = divide ? (pesos[0] ?? 0) : pesos.reduce((soma, peso) => soma + peso, 0)
  // B9b (j): com mais de um alvo, o peso no principal vai à parte, para o abate (`abateDaVez`) não contar os outros.
  const doPrincipal = lidos.findIndex(({ lutador }) => lutador === principal)
  const noPrincipal = pesos[doPrincipal]
  return lidos.length > 1 && noPrincipal !== undefined ? { dano, pedido, noPrincipal } : { dano, pedido }
}

/** B10h: o que os extras com "Só se" dão num alvo (os que ele cumpre multiplicam e somam o "+N"). */
type SoSeNoAlvo = (alvo: Lutador) => { extras: number[]; soma: number }

/**
 * B10h ("Segue na 20c" da B10g-2 = B9b (j), a 2ª metade), a Esperta: os extras com "Só se" (L4) da técnica montada,
 * conferidos em cada alvo com o retrato dos requisitos daquele alvo só, como o host (`multiplicadoresNoGolpe` em
 * `lib/batalha/golpe.ts`). O robô vê tudo (é o mestre na luta de teste, `AUTOR_DO_ROBO`). O "pelas costas" fica "não sei"
 * (a vista do mapa não tem a frente das fichas): no robô não liga, no host sim. `null` = a técnica sem "Só se".
 */
function soSeDoGolpe(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): SoSeNoAlvo | null {
  const pecas = pecasDoCartao(cartao)
  const condicionais = pecas === null ? undefined : multiplicadoresDasPecas(pecas).soSe
  if (condicionais === undefined) return null
  const lutadores = [...vez.aliados, ...vez.inimigos, ...vez.caidos, ...vez.caidosInimigos]
  const fichaDoToken = new Map(lutadores.map((lutador) => [lutador.vaga.tokenId, lutador.copia.id]))
  const { mapa } = vez
  return (alvo) => {
    const retrato = contextoDosRequisitos({
      personagem: vez.personagem,
      sistema: vez.sistema,
      tokenId: vez.carta.tokenId,
      cartaId: vez.carta.id,
      turnos: vez.turnos,
      personagens: [vez.personagem, ...lutadores.map((lutador) => lutador.copia)],
      personagemDoToken: (tokenId) => fichaDoToken.get(tokenId),
      aliados: new Set(vez.aliados.map((lutador) => lutador.copia.id)),
      ...(mapa === null ? {} : { pegadaDoToken: (tokenId: string) => mapa.pegada(tokenId) }),
      visao: 'tudo',
      alvos: [alvo.vaga.tokenId],
      autorEhMestre: true,
      noTreino: true,
    })
    return extrasNoAlvo(condicionais, (extra) => soSeVale(extra.soSe, retrato))
  }
}

/** B10h: o dano cru no alvo com o "Só se" dele, na ordem do host (`danoQueChega`): o "+N" na base, depois os extras, para baixo. */
function comOSoSe(soSe: SoSeNoAlvo | null, alvo: Lutador, dano: number): number {
  if (soSe === null) return dano
  const { extras, soma } = soSe(alvo)
  return Math.floor(extras.reduce((produto, vezes) => produto * vezes, dano + soma))
}

/** O peso do golpe num alvo: o dano cru na Simples; na Esperta (B9 (b)), o que chega nele com os cortes e o "toma 0". */
export function pesoNoAlvo(vez: VezDoRobo, alvo: Lutador, nome: string, tipos: readonly TipoDoGolpe[], dano: number): number {
  if (vez.opcoes.estrategia !== 'esperta') return dano
  return danoEsperado({ turnos: vez.turnos, sistema: vez.sistema, atacante: vez.personagem, atacanteTokenId: vez.carta.tokenId, alvo: alvo.copia, alvoTokenId: alvo.vaga.tokenId, nome, tipos, dano, semPassivas: !vez.opcoes.passivas })
}

/** O golpe é o que o app sugere para o NPC: a mesma técnica (ou o Atacar, sem técnica) com a mesma arma. */
function ehOSugerido(golpe: GolpeCandidato, sugestao: SugestaoDoNpc): boolean {
  return golpe.cartaoId === sugestao.cartaoId && golpe.armaId === sugestao.armaId
}

/**
 * Os golpes no alvo, do mais forte ao mais fraco (empate: o que o app sugere
 * para o NPC, depois o Atacar, depois as técnicas na ordem da ficha; a mesma
 * técnica com outra arma só fica a mais forte).
 */
export function golpesNoAlvo(vez: VezDoRobo, alvo: Lutador, sugestao: SugestaoDoNpc, crus: GolpeCandidato[] = candidatosNoAlvo(vez, alvo)): GolpeCandidato[] {
  const { mapa } = vez
  // B7: com o mapa, só o que sai da casa de agora (a área já na colocação dela).
  const fichas = mapa === null ? null : fichasDaVez(vez, mapa)
  const ordem = fichas === null ? emOrdem(crus, sugestao) : emOrdem(crus.flatMap((golpe) => golpeDaqui(vez, golpe, fichas) ?? []), sugestao)
  // B10b ("Ficou da L9" (e)): o barrado por requisito (só a Esperta o marca) vai depois dos que saem, na mesma ordem.
  return [...ordem.filter((golpe) => golpe.barrado !== true), ...ordem.filter((golpe) => golpe.barrado === true)]
}

/**
 * B10b ("Ficou da L9" (e) do laboratório), a Esperta: o cartão tem um requisito para usar que falta agora, lido como o menu
 * do jogador o apaga (`motivoDosRequisitosNoMenu`: só o que FALTA; o que pergunta ou não se sabe segue), com os selos de
 * quem usa no retrato. O host confere tudo de novo ao lançar.
 */
export function barradoNoMenu(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  if (cartao.requisitos === undefined) return false
  // Bloco 18 (linhas 9 e 9b (e)): o retrato com a ordem (as ligadas), como o do motor.
  const quemUsa = { ...retratoDoDono(vez.personagem, vez.sistema, vez.combate, nomesDosSelos(vez.turnos.selos, vez.carta.tokenId), vez.turnos), tokenId: vez.carta.tokenId }
  return motivoDosRequisitosNoMenu(cartao.requisitos, 'usar', { quemUsa }) !== null
}

/** Os golpes possíveis no alvo, sem ordem e sem olhar o mapa (o Atacar com cada arma, as técnicas e os itens de dano). */
export function candidatosNoAlvo(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  return [...ataquesPesados(vez, alvo), ...tecnicasDeGolpe(vez, alvo)]
}

/** O Atacar no alvo com o peso da estratégia (B9 (b): na Esperta, o que chega nele; os tipos vêm da arma). */
function ataquesPesados(vez: VezDoRobo, alvo: Lutador): GolpeCandidato[] {
  const lista = ataques(vez, alvo.vaga.tokenId)
  if (vez.opcoes.estrategia !== 'esperta') return lista
  return lista.map((golpe) => {
    const arma = vez.menus.find((menu) => menu.arma !== null && menu.arma.id === golpe.armaId)?.arma ?? null
    const respostas = golpe.pedido.tipo === 'atacar' ? golpe.pedido.respostas : undefined
    return { ...golpe, dano: pesoNoAlvo(vez, alvo, arma?.nome ?? '', tiposDoGolpeDoRobo(arma, respostas), golpe.dano) }
  })
}

/** Do mais forte ao mais fraco, o sugerido no empate, a mesma técnica com outra arma só a mais forte (ver `golpesNoAlvo`). */
export function emOrdem(candidatos: GolpeCandidato[], sugestao: SugestaoDoNpc): GolpeCandidato[] {
  // `sort` é estável: no empate que sobra fica a ordem de cima (Atacar, depois a ficha).
  const ordenados = candidatos.sort((a, b) => b.dano - a.dano || Number(ehOSugerido(b, sugestao)) - Number(ehOSugerido(a, sugestao)))
  const vistas = new Set<string>()
  const golpes: GolpeCandidato[] = []
  for (const candidato of ordenados) {
    if (candidato.cartaoId !== null) {
      if (vistas.has(candidato.cartaoId)) continue
      vistas.add(candidato.cartaoId)
    }
    golpes.push(candidato)
  }
  return golpes
}
