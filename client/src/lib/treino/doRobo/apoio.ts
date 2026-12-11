/** O apoio do robô na vez: a cura, o reviver, a forma, a ajuda (Buff e Debuff), o dissipar e o comando, com os selos que ele confere, tirado de robo.ts na Fase 3 da arrumação. */
import { tecnicasNoMenu, type TecnicaNoMenu } from '../../batalha/acoes'
import { type CombateDoPersonagem, type DecisaoDaForma, type PedidoDeAcao, type PedidoDeAlvo, type SeloDoGolpe } from '../../batalha/combate'
import { comportamentoDoSelo, danoPorVezDoSelo, provocacaoDe } from '../../batalha/condicoes'
import { lerCura } from '../../batalha/formula'
import { cartaoPorId, formaDecididaPeloMestre } from '../../batalha/mecanica/formaDoMestre'
import { cartaoMontado, pecasDoCartao, seloDasPecas } from '../../batalha/mecanica/leitura'
import type { MecanicaV1 } from '../../batalha/mecanica/modelo'
import { formulaDaCura, limpezaDe, mecanicaDoCartao, seloDaMecanica, type LimpezaAMao } from '../../batalha/mecanicasAMao'
import { seloNegativo, selosQueALimpezaTira } from '../../batalha/debuffs'
import { selosDoToken } from '../../batalha/selos'
import { formasNoMenu, motivoDaFormaTravada, type FormaNoMenu } from '../../batalha/transformacao'
import { ehLembreteDoCustoDaForma, formasComCustoPorTurno } from '../../batalha/custoPorTurno'
import { type TurnosDaCena } from '../../batalha/turnos'
import { ABA_DAS_TECNICAS } from '../../batalha/leituraDaFicha'
import { type CartaoDaFicha, type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { pedidoComACondicao } from '../../condicoes/seloResultante'
import { recursoDoCusto, vidaDoPersonagem } from '../../vidaDaFicha'
import { pedidoDoItem, temReviver } from '../roboDosItens'
import { type OndeDaArea } from '../movimentoDoRobo'
import { escudoDeAgora } from '../roboEsperto'
import { type Lutador, type PapelDaTecnica, type VezDoRobo, type GolpeCandidato } from './tipos'
import { danoNoTeto, legivel, utilizavel, semNumero, papelDaTecnica, custaOGolpe, preparoDaVez, tecnicasDeApoio } from './leituraDaTecnica'
import { comOnde, seloDaMira, pedidoForaDoGolpe } from './pedidos'
import { aliadoNaAreaDe, alcanceDoCandidato, grupoDoCartao, fichasDaVez, golpeDaqui } from './golpes'

/** Abaixo desta parte da vida (60%), alguém do lado pede cura. */
export const VIDA_QUE_PEDE_CURA = 0.6
/** Abaixo desta (30%), a cura sai mesmo custando o golpe numa rodada de bater. */
const VIDA_CRITICA = 0.3
/** Quantos feridos cada cura tenta, do mais ferido ao menos (o segundo, se a regra recusar o primeiro). */
const ALVOS_DA_CURA_MAX = 2
/** A cura que custa o golpe da vez tem de devolver pelo menos esta parte (5%) da vida máxima do ferido: abaixo disso, bater vale mais. */
const CURA_QUE_VALE_O_GOLPE = 0.05

/**
 * Quanto a técnica cura agora, pela conta da regra (`formulaDaCura` com a
 * carga de agora, lida por `lerCura` como a store lê). `null` = a conta não
 * fecha (a regra recusa o pedido sem cobrar) ou a técnica não diz.
 */
export function quantoCura(tecnica: TecnicaNoMenu, vez: Pick<VezDoRobo, 'personagem' | 'sistema' | 'combate' | 'bonus'>): number | null {
  const limpeza = limpezaDe(tecnica.cartao)
  if (limpeza === null) return null
  // L4 (FOR, nº 9b): o acumulador de quem usa pelo nome, como a store; o "do alvo" fica `null` (fecha alvo a alvo na store).
  const lida = lerCura(formulaDaCura(limpeza, vez.combate?.carga ?? 0), { personagem: vez.personagem, sistema: vez.sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: vez.bonus, acumuladores: vez.combate?.acumuladores })
  return lida.tipo === 'valor' ? lida.valor : lida.tipo === 'semDano' ? 0 : null
}

/**
 * A cura paga o golpe que ela custa? Só quando devolve pelo menos
 * `CURA_QUE_VALE_O_GOLPE` da vida máxima do ferido. Sem isso, o robô com uma
 * cura pequena e sem limite gastava todas as vezes num colega que não saía do
 * vermelho e nunca batia (fase final, risco 1: de 73% para 6% de vitória).
 * Sem número lido, decide a regra (ela recusa a conta que não fecha).
 */
function curaValeOGolpe(quanto: number | null, ferido: Lutador): boolean {
  return quanto === null || ferido.vida === null || quanto >= ferido.vida.maximo * CURA_QUE_VALE_O_GOLPE
}

/** L9 (ROB): a cura que a Esperta mira pelo recurso (`alvosPeloRecurso`): a de SP, a de Escudo e a que só tira condições. */
function curaPeloRecurso(limpeza: LimpezaAMao): boolean {
  return limpeza.recurso !== undefined || soTiraCondicoes(limpeza)
}

/**
 * L9 (ROB), a Esperta: os aliados de pé (do mais ferido ao menos) em quem a cura pelo recurso dela (`curaPeloRecurso`)
 * vale. SP: em quem o SP não paga o golpe de mais dano da ficha. Escudo: em quem está sem Escudo (o inimigo do robô mira o
 * mais ferido, a regra da sugestão do NPC: é quem vai apanhar). Só tirar condições (cura 0, sem o "só cura"): em quem tem
 * condição negativa que ela tira. A de SP ou Escudo que a conta diz que não devolve nada não sai.
 */
function alvosPeloRecurso(vez: VezDoRobo, limpeza: LimpezaAMao, quanto: number | null): Lutador[] {
  const naoDevolve = quanto !== null && quanto <= 0
  if (limpeza.recurso === 'sp') return naoDevolve ? [] : vez.aliados.filter((aliado) => spNaoPagaOMelhor(vez, aliado))
  if (limpeza.recurso === 'escudo') return naoDevolve ? [] : primeiroOsMirados(vez, vez.aliados.filter((aliado) => semEscudo(vez, aliado.copia, quanto)))
  return vez.aliados.filter((aliado) => selosQueALimpezaTira(vez.turnos.selos, aliado.vaga.tokenId, limpeza.tira).some((selo) => seloNegativo(selo)))
}

/**
 * B10e (L9 (f), a outra metade), a Esperta: o Escudo vai primeiro em quem o inimigo mira de fato. O alvo que o app sugere a
 * cada inimigo (`sugestaoParaNpc`) é o mais ferido, a mesma ordem de `aliados`, a não ser que ele esteja provocado ("Só mira
 * quem pôs", `provocacaoDe`): então mira quem o provocou, que passa à frente. O empate de vida segue a ordem das vagas
 * (a sugestão segue a das cartas): mudar isso trocaria lutas que o guarda já fixou, sem ganho que se meça.
 */
function primeiroOsMirados(vez: VezDoRobo, aliados: readonly Lutador[]): Lutador[] {
  const provocadores = new Set(vez.inimigos.flatMap((inimigo) => provocacaoDe(vez.turnos.selos, inimigo.vaga.tokenId)?.personagemId ?? []))
  const mirado = (aliado: Lutador): boolean => provocadores.has(aliado.vaga.personagemId)
  return [...aliados.filter(mirado), ...aliados.filter((aliado) => !mirado(aliado))]
}

/** L9 (ROB): o SP de agora (abaixo do máximo) não paga o golpe de mais dano da ficha: o robô pelo menu dele, o colega pelas peças. */
function spNaoPagaOMelhor(vez: VezDoRobo, aliado: Lutador): boolean {
  const recurso = recursoDoCusto(vez.sistema, 'sp')
  const sp = recurso === null ? null : vidaDoPersonagem(aliado.copia, recurso)
  if (sp === null || sp.atual >= sp.maximo) return false
  return (aliado.vaga.tokenId === vez.carta.tokenId ? spDoMelhorGolpeDoMenu(vez) : spDoMelhorGolpeDasPecas(aliado.copia)) > sp.atual
}

/** L9 (ROB): o SP do golpe de mais dano do menu, pago ou não agora (o motivo do SP curto não conta: é ele que se mede). */
function spDoMelhorGolpeDoMenu(vez: VezDoRobo): number {
  let maior = Number.NEGATIVE_INFINITY
  let custo = 0
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if (!legivel(tecnica) || papelDaTecnica(tecnica, true) !== 'golpe' || tecnica.dano.tipo !== 'valor' || tecnica.dano.valor <= maior) continue
      maior = tecnica.dano.valor
      custo = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
    }
  }
  return custo
}

/** L9 (ROB): o SP "ao usar" fixo da técnica de maior dano fixo da ficha do colega (como `golpeMaisForteDaFicha` lê). */
function spDoMelhorGolpeDasPecas(personagem: Personagem): number {
  let maior = 0
  let custo = 0
  for (const cartao of personagem.abas[ABA_DAS_TECNICAS] ?? []) {
    const pecas = pecasDoCartao(cartao)
    const dano = danoFixoDasPecas(pecas)
    if (pecas === null || dano <= maior) continue
    maior = dano
    custo = pecas.custos.reduce((soma, parte) => soma + (parte.recurso === 'sp' && parte.quando === 'aoUsar' && 'fixo' in parte.quanto ? parte.quanto.fixo : 0), 0)
  }
  return custo
}

/**
 * L9 (ROB): a ficha está sem Escudo de pé (o sistema sem Escudo: não). B10b ("Ficou da L9" (f)): o que sobra conta, então
 * o Escudo abaixo do que a técnica dá (`quanto`) também é "sem Escudo" (1 de Escudo não segura o golpe); sem `quanto`, só o 0.
 * B10f ("Ficou da B10e" (a)): o Escudo como o motor o guarda (`escudoDeAgora`): o que a Barreira pôs acima do máximo conta.
 * R1 (bloco 15): só com a opção `escudoAcimaDoMaximo`; desligada, o Escudo até o máximo, como antes da B10f.
 */
function semEscudo(vez: VezDoRobo, personagem: Personagem, quanto: number | null): boolean {
  const escudo = escudoDeAgora(personagem, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
  return escudo !== null && (escudo <= 0 || (quanto !== null && escudo < quanto))
}

/**
 * As curas: cada técnica que cura, nos feridos do lado dele (abaixo de
 * `VIDA_QUE_PEDE_CURA`), do mais ferido ao menos. A que só vale "em si" (a
 * montada), só nele. A que custa o golpe da vez: nas rodadas de preparo, ou
 * com o ferido abaixo de `VIDA_CRITICA`, e só se devolve vida que pague o
 * golpe (`curaValeOGolpe`).
 */
export function curas(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, carta } = vez
  const esperta = vez.opcoes.estrategia === 'esperta'
  const feridos = vez.aliados.filter((aliado) => aliado.proporcao < VIDA_QUE_PEDE_CURA)
  // L9 (ROB): a Esperta também cura sem ferido (o SP, o Escudo, o tirar condições têm alvo próprio).
  if (feridos.length === 0 && !esperta) return []
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  // B5 (`consumiveis`): o item que cura vem depois das técnicas, com a mesma regra: entra no lugar da cura que falta.
  const candidatas = [
    ...tecnicasDeApoio(vez).map((tecnica) => ({ tecnica, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoForaDoGolpe(vez, tecnica, alvos) })),
    ...vez.itens.map((item) => ({ tecnica: item.tecnica, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoDoItem(item, alvos) })),
  ]
  for (const { tecnica, pedidoCom } of candidatas) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica) !== 'cura') continue
    const soEmMim = pecasDoCartao(tecnica.cartao)?.alvo.quem === 'si'
    const pesa = custaOGolpe(tecnica.acao)
    const semPerderOGolpe = preparo || !pesa
    // L9 (ROB), a Esperta: a cura pelo recurso dela (o SP, o Escudo, o só tirar condições) vai em quem precisa daquilo.
    const limpeza = limpezaDe(tecnica.cartao)
    if (esperta && limpeza !== null && curaPeloRecurso(limpeza)) {
      if (!semPerderOGolpe) continue
      const alvos = alvosPeloRecurso(vez, limpeza, quantoCura(tecnica, vez)).filter((aliado) => !soEmMim || aliado.vaga.tokenId === carta.tokenId)
      for (const alvo of alvos.slice(0, ALVOS_DA_CURA_MAX)) lista.push(pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }]))
      continue
    }
    // A conta da cura só com ferido (a Esperta chega aqui sem ferido também): ela é a parte cara da cura.
    if (feridos.length === 0) continue
    const quanto = quantoCura(tecnica, vez)
    // A cura que a conta diz que não devolve nada não vale nem a ação livre.
    if (quanto !== null && quanto <= 0) continue
    const alvos = feridos.filter(
      (ferido) => (!soEmMim || ferido.vaga.tokenId === carta.tokenId) && (semPerderOGolpe || ferido.proporcao < VIDA_CRITICA) && (!pesa || curaValeOGolpe(quanto, ferido)),
    )
    for (const alvo of alvos.slice(0, ALVOS_DA_CURA_MAX)) lista.push(pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }]))
  }
  return lista
}

/**
 * B5 (`reviver`): a técnica de reviver (e, com `consumiveis`, o item) no primeiro aliado caído, na ordem das vagas. Vem
 * antes de tudo na vez: um aliado de volta vale mais que a cura de quem está de pé. O custo e a ação, a regra confere.
 */
export function revives(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema } = vez
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || !temReviver(tecnica.cartao)) continue
    // L6 (LAD): o Erguer (o reviver com o "Luta por quem pôs") vai no inimigo caído; o reviver de sempre, no aliado.
    const caido = seloQueEncanta(vez, tecnica.cartao) ? vez.caidosInimigos[0] : vez.caidos[0]
    if (caido !== undefined) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: caido.vaga.tokenId, dano: null }]))
  }
  const caido = vez.caidos[0]
  if (caido === undefined) return lista
  const alvos: readonly PedidoDeAlvo[] = [{ tokenId: caido.vaga.tokenId, dano: null }]
  for (const item of vez.itens) {
    if (utilizavel(item.tecnica, personagem, sistema) && temReviver(item.tecnica.cartao)) lista.push(pedidoDoItem(item, alvos))
  }
  return lista
}

/**
 * B9b (e), B10g-2: o quanto a forma muda a ficha, pela prévia que a tira Transformação mostra ("FOR 160 → 190"): a soma
 * de `para - de` de cada número. Na troca, a prévia já desliga a do mesmo grupo, então a soma é o que a nova dá A MAIS
 * que a ligada (decisão do Claude 20: a mesma conta da tela, sem peso por atributo).
 */
function quantoAFormaDa(forma: Pick<FormaNoMenu, 'numeros'>): number {
  return forma.numeros.reduce((soma, numero) => soma + numero.para - numero.de, 0)
}

/**
 * B9b (e), B10g-2, a Esperta: a forma ligada cujo custo por turno em SP (com o lembrete dele esperando) deixaria a ficha
 * sem SP para o golpe: hoje algum golpe de SP que não é da forma cabe, e depois de pagar nenhum cabe. Aí o robô não paga o
 * lembrete (`respostasDoLembrete`) e desfaz a forma na vez (`formas`), que é ação livre. `null` = nenhuma.
 */
export function formaQueTiraOSpDoGolpe(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): string | null {
  const recursoSp = sistema.recursos.find((recurso) => recurso.tom === 'energia' && recurso.atualEMaximo === true)
  const sp = recursoSp === undefined ? null : vidaDoPersonagem(personagem, recursoSp)
  if (sp === null) return null
  const custos = tecnicasNoMenu(personagem, sistema, combate, null, null).flatMap((tecnica) =>
    tecnica.forma === undefined && tecnica.dano.tipo !== 'semDano' && tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' && tecnica.custo.valor > 0 ? [tecnica.custo.valor] : [],
  )
  const maisBarato = Math.min(...custos)
  if (!Number.isFinite(maisBarato) || sp.atual < maisBarato) return null
  for (const { cartao, custo } of formasComCustoPorTurno(personagem, sistema)) {
    // Transformações (M1, D12): a forma que não deixa desligar antes do fim da batalha não se desfaz (o motor recusaria).
    if (custo.recurso !== 'sp' || motivoDaFormaTravada(cartao, cartao.nome) !== null) continue
    const esperando = (combate?.lembretes ?? []).some((lembrete) => lembrete.cartaoId === cartao.id && ehLembreteDoCustoDaForma(lembrete))
    if (esperando && sp.atual - custo.valor < maisBarato) return cartao.id
  }
  return null
}

/**
 * B9b (e), B10g-2: a forma do mestre ("o mestre decide os números") com os números de partida: os modificadores que o
 * cartão guarda (a última decisão, ou os que a ficha escreveu). Sem eles, o robô não a pede (decisão 9: pula com motivo).
 */
function temOsNumerosDePartida(cartao: Pick<CartaoDaFicha, 'modificadores'>): boolean {
  return cartao.modificadores.length > 0
}

/**
 * As formas que ele ativa: desligada, sem motivo que a apague (ação, usos,
 * custo, ordem das partes). A que troca outra forma ligada do grupo, só na
 * Esperta e só quando a nova dá mais (B9b (e)); a do mestre, só com os
 * números de partida (quem decide é a luta de teste, `decisoesDasFormasDoMestre`,
 * ou o mestre da Arena). A que custa o golpe, só na rodada de preparo.
 */
export function formas(vez: VezDoRobo): PedidoDeAcao[] {
  if (vez.acoes === null) return []
  const preparo = preparoDaVez(vez)
  const esperta = vez.opcoes.estrategia === 'esperta'
  const lista: PedidoDeAcao[] = []
  // B9b (e), a Esperta: desfaz (ação livre) a forma cujo custo desta vez tiraria o SP do golpe; o lembrete dela esperou.
  const desfazer = esperta ? formaQueTiraOSpDoGolpe(vez.personagem, vez.sistema, vez.combate) : null
  if (desfazer !== null) lista.push({ tipo: 'destransformar', cartaoId: desfazer })
  for (const forma of formasNoMenu(vez.personagem, vez.sistema, vez.acoes, vez.combate)) {
    if (forma.ligada || forma.motivo !== null) continue
    if (forma.troca.length > 0 && !(esperta && quantoAFormaDa(forma) > 0)) continue
    if (formaDecididaPeloMestre(forma.cartao) && !temOsNumerosDePartida(forma.cartao)) continue
    if (custaOGolpe(forma.acaoDaFicha) && !preparo) continue
    lista.push({ tipo: 'transformar', cartaoId: forma.cartao.id, acao: forma.acaoDaFicha, trocarImagem: false })
  }
  // Migração das habilidades (P4): a técnica montada que sobe a Parte da forma ligada (o efeito "sobe a Parte"). O menu já
  // apaga a que não sobe (`motivo`: forma desligada, última Parte); a store a troca pelo Ativar da Parte seguinte.
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (pecasDoCartao(tecnica.cartao)?.efeitos.some((efeito) => efeito.tipo === 'sobeDeParte') !== true || !utilizavel(tecnica, vez.personagem, vez.sistema)) continue
    lista.push(pedidoForaDoGolpe(vez, tecnica, []))
  }
  return lista
}

/**
 * B9b (e), B10g-2: na luta sem mestre (a de teste e a do site), a forma do mestre que o robô pediu liga com os números de
 * partida: a decisão é a que o cartão já guarda (os modificadores, sem habilidade nova). Só as pendências das fichas do
 * robô (`doRobo`, pelo token); a forma sem os números nunca chega aqui (o robô não a pede).
 */
export function decisoesDasFormasDoMestre(turnos: Pick<TurnosDaCena, 'formasPendentes'>, personagens: readonly Personagem[], doRobo: (tokenId: string) => boolean): { pendenteId: string; decisao: DecisaoDaForma }[] {
  return (turnos.formasPendentes ?? []).flatMap((pendente) => {
    if (!doRobo(pendente.tokenId)) return []
    const personagem = personagens.find((candidato) => candidato.id === pendente.personagemId)
    const cartao = personagem === undefined ? null : cartaoPorId(personagem, pendente.cartaoId)
    if (cartao === null || !temOsNumerosDePartida(cartao)) return []
    return [{ pendenteId: pendente.id, decisao: { mods: cartao.modificadores.map((mod) => ({ atributo: mod.atributo, delta: mod.delta })), habilidade: null } }]
  })
}

/** O nome do selo que a técnica deixa em quem acerta (o da mira, ou o das peças); `null` = nenhum que o robô consiga conferir. */
function seloQueFica(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): string | null {
  const daMira = seloDaMira(cartao, sistema)
  if (daMira !== null) return daMira.nome
  const pecas = pecasDoCartao(cartao)
  // Migração das habilidades (P5): o selo pelas respostas tem nome fixo (as respostas mudam só os turnos e o atributo).
  return pecas === null ? null : (seloDasPecas(pecas)?.nome ?? mecanicaDoCartao(cartao)?.seloDasRespostas?.nome ?? null)
}

/** A ficha já tem o selo desta técnica (pelo cartão que o pôs, ou pelo nome). */
function temOSelo(turnos: TurnosDaCena, tokenId: string, cartaoId: string, nome: string | null): boolean {
  return selosDoToken(turnos.selos, tokenId).some((selo) => selo.cartaoId === cartaoId || (nome !== null && selo.nome === nome))
}

/**
 * O selo que a técnica deixa de verdade, como o golpe o monta (`lancarGolpe`
 * em `lib/batalha/golpe.ts`): o da mecânica (as peças, ou a tabela à mão)
 * vence o da mira, e a montada sem peça de selo sai sem selo.
 */
function seloQueOGolpePoe(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): SeloDoGolpe | null {
  const daMecanica = seloDaMecanica(cartao)
  if (daMecanica !== null) return daMecanica
  return cartaoMontado(cartao) ? null : seloDaMira(cartao, sistema)
}

/**
 * A ajuda muda alguma conta da batalha? Só pelo selo dela: o que soma em
 * atributo, no dano ou na reação (`mods`), o que tira vida por vez e o que tem
 * regra pelo nome (`condicoes.ts`: Atordoado trava a vez, Cego zera a
 * Percepção). O selo só de rótulo (o "Fortalecido" de uma peça, sem número) e
 * a ajuda sem selo não mudam nada: são um nome na ficha.
 */
function ajudaComEfeito(cartao: TecnicaNoMenu['cartao'], sistema: SistemaDeRpg): boolean {
  // Migração das habilidades (P5): o selo das respostas sai sem o número aqui (a resposta e a ficha só no golpe), mas soma
  // no atributo perguntado e reforça o Atacar do dono: muda conta.
  const linha = mecanicaDoCartao(cartao)
  if (linha?.seloDasRespostas?.mod !== undefined || linha?.ataqueBasico !== undefined) return true
  const selo = seloQueOGolpePoe(cartao, sistema)
  if (selo === null) return false
  return (selo.mods ?? []).length > 0 || danoPorVezDoSelo(selo) !== null || comportamentoDoSelo(selo.nome) !== null
}

/**
 * As ajudas: o Buff (nele; a montada "nos aliados", nele e depois nos colegas)
 * e o Debuff sem dano (nos inimigos, do mais ferido ao menos), na primeira
 * ficha que ainda não tem o selo da técnica. Sem selo para conferir, o robô
 * não sabe se a ajuda já vale: só abre a luta com ela (rodada 1, antes de
 * tudo, e nunca a de uso livre). A que custa o golpe, só na rodada de preparo.
 * A que não muda conta nenhuma (`ajudaComEfeito`) fica de fora enquanto há
 * golpe para dar (`haGolpe`): ela gastava o golpe da vez e o SP da técnica, e
 * o lado dele caía de 96 para 81 vitórias em 100 lutas (semente 7).
 */
/**
 * L3 do laboratório (GUA): a técnica põe a condição com a guarda (a parte do dano de quem tem vai para quem pôs), lida
 * como a store a lê (`pedidoComACondicao`: a criada na técnica, o catálogo, a de fábrica). O robô a põe num colega, nunca
 * nele: guardar a si mesmo não muda nada.
 */
function seloQueGuarda(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  return selo !== null && pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.guarda !== undefined
}

/**
 * L6 do laboratório (ACO): a técnica põe a condição que dá ações na vez (a Pressa: +1 Simples), lida como a store a lê. O
 * robô a põe num colega (a vez dele vem depois; em si, a de 1 turno acabaria no fim da própria vez), como a guarda.
 */
function seloQueApressa(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  const acoes = selo === null ? undefined : pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.acoes
  return acoes !== undefined && ((acoes.simples ?? 0) > 0 || (acoes.bonus ?? 0) > 0 || (acoes.mov ?? 0) > 0)
}

/** L6 do laboratório (LAD): a técnica põe a condição com o "Luta por quem pôs" (o Encantar, o Erguer), lida como a store a lê. */
function seloQueEncanta(vez: VezDoRobo, cartao: TecnicaNoMenu['cartao']): boolean {
  const selo = seloQueOGolpePoe(cartao, vez.sistema)
  return selo !== null && pedidoComACondicao(selo, vez.catalogo, vez.personagem.id).regras?.bloqueios?.includes('lutaPorQuemPos') === true
}

/** L6 (LAD): o maior dano fixo entre as técnicas da ficha (o "que mais bate" do Encantar); fórmula com atributo conta 0. */
export function golpeMaisForteDaFicha(personagem: Personagem): number {
  let maior = 0
  for (const cartao of personagem.abas[ABA_DAS_TECNICAS] ?? []) maior = Math.max(maior, danoFixoDasPecas(pecasDoCartao(cartao)))
  return maior
}

/** O dano fixo das peças (o número, ou a fórmula que é só um número); fórmula com atributo, sem dano ou sem peças: 0. */
function danoFixoDasPecas(pecas: MecanicaV1 | null): number {
  const base = pecas?.dano?.base
  const valor = base === undefined ? 0 : 'fixo' in base ? base.fixo : 'formula' in base ? Number(base.formula) : 0
  return Number.isFinite(valor) ? valor : 0
}

export function ajudas(vez: VezDoRobo, haGolpe: boolean): PedidoDeAcao[] {
  const { personagem, sistema, turnos, eu } = vez
  const preparo = preparoDaVez(vez)
  const abrindo = turnos.rodada === 1 && vez.golpesNaVez === 0
  const meus = eu === undefined ? [] : [eu]
  const colegas = vez.aliados.filter((aliado) => aliado !== eu)
  const lista: PedidoDeAcao[] = []
  // B5 (`consumiveis`): o item de condição sem dano (a Granada de Clarão) sai como o Debuff sem dano, o de reforço (o Tônico
  // de Guerra) como o Buff, depois das técnicas.
  const candidatas = [
    // L9 (ROB): a Esperta lê o papel pelas peças (`papelDaTecnica` com a estratégia).
    ...tecnicasDeApoio(vez).map((tecnica) => ({ tecnica, papel: papelDaTecnica(tecnica, vez.opcoes.estrategia === 'esperta'), pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoForaDoGolpe(vez, tecnica, alvos) })),
    ...vez.itens.map((item) => ({ tecnica: item.tecnica, papel: papelDoItem(item.tecnica, sistema), pedidoCom: (alvos: readonly PedidoDeAlvo[]) => pedidoDoItem(item, alvos) })),
  ]
  for (const { tecnica, papel, pedidoCom } of candidatas) {
    if (!utilizavel(tecnica, personagem, sistema)) continue
    if (papel !== 'ajuda' && papel !== 'debuff') continue
    if (custaOGolpe(tecnica.acao) && !preparo) continue
    const guarda = papel === 'ajuda' && seloQueGuarda(vez, tecnica.cartao)
    const apressa = papel === 'ajuda' && seloQueApressa(vez, tecnica.cartao)
    // L6 (LAD): o Encantar vale a vez (um inimigo a menos e um colega a mais), com 2 ou mais inimigos de pé: o último não teria em quem bater.
    const encanta = papel === 'debuff' && vez.inimigos.length >= 2 && seloQueEncanta(vez, tecnica.cartao)
    if (haGolpe && !guarda && !apressa && !encanta && !ajudaComEfeito(tecnica.cartao, sistema)) continue
    const nomeDoSelo = seloQueFica(tecnica.cartao, sistema)
    if (nomeDoSelo === null && (!abrindo || tecnica.tempo.tipo === 'livre')) continue
    const nosAliados = pecasDoCartao(tecnica.cartao)?.alvo.quem === 'aliados'
    // L6 (LAD): o Encantar vai no inimigo de pé que mais bate.
    const queMaisBate = encanta ? [...vez.inimigos].sort((a, b) => golpeMaisForteDaFicha(b.copia) - golpeMaisForteDaFicha(a.copia)) : vez.inimigos
    const candidatos = papel === 'debuff' ? queMaisBate : guarda || apressa ? colegas : nosAliados ? [...meus, ...colegas] : meus
    const alvo = candidatos.find((lutador) => !temOSelo(turnos, lutador.vaga.tokenId, tecnica.cartao.id, nomeDoSelo))
    if (alvo === undefined) continue
    const pedido = papel === 'debuff' ? debuffNoMapa(vez, tecnica, alvo, pedidoCom) : pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }])
    if (pedido !== null) lista.push(pedido)
  }
  return lista
}

/**
 * B9b (EMQ, L4 do laboratório), a Esperta: o dissipar puro (sem dano, só tira condições do inimigo) no inimigo de quem ele
 * tira mais condições positivas (empate: o que mais bate), e nunca em quem perderia uma negativa. A que custa o golpe sai
 * só quando a vez pode trocar o golpe por preparo (sem abate). Com o mapa, pelo mesmo caminho do Debuff sem dano.
 */
export function dissipares(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, turnos } = vez
  const preparo = preparoDaVez(vez)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, true) !== 'dissipa') continue
    if (custaOGolpe(tecnica.acao) && !preparo) continue
    const tira = limpezaDe(tecnica.cartao)?.tira
    const positivasQueSaem = (lutador: Lutador): number => {
      const saem = selosQueALimpezaTira(turnos.selos, lutador.vaga.tokenId, tira)
      return saem.some(seloNegativo) ? 0 : saem.length
    }
    const comoAlvo = vez.inimigos.map((lutador) => ({ lutador, saem: positivasQueSaem(lutador), bate: golpeMaisForteDaFicha(lutador.copia) })).filter((visto) => visto.saem > 0)
    const alvo = comoAlvo.sort((a, b) => b.saem - a.saem || b.bate - a.bate)[0]?.lutador
    if (alvo === undefined) continue
    const pedido = debuffNoMapa(vez, tecnica, alvo, (alvos) => pedidoForaDoGolpe(vez, tecnica, alvos))
    if (pedido !== null) lista.push(pedido)
  }
  return lista
}

/**
 * B7 (`mapa`; vem da B5b): o Debuff sem dano no mapa. A área (a Granada de Clarão, "raio 2 num ponto") cai na colocação que
 * pega mais inimigos, com o centro (o `ponto` na casa de um inimigo) e a direção, pelo mesmo `golpeDaqui` dos golpes; o de
 * alvo escolhido sai só com o alvo no alcance. Sem mapa, no alvo, como antes. `null` = não alcança da casa de agora.
 */
function debuffNoMapa(vez: VezDoRobo, tecnica: TecnicaNoMenu, alvo: Lutador, pedidoCom: (alvos: readonly PedidoDeAlvo[]) => PedidoDeAcao): PedidoDeAcao | null {
  const noAlvo = pedidoCom([{ tokenId: alvo.vaga.tokenId, dano: null }])
  const { mapa } = vez
  const alcance = alcanceDoCandidato(vez, tecnica.cartao, grupoDoCartao(tecnica.cartao.id), alvo.vaga.tokenId, aliadoNaAreaDe(pecasDoCartao(tecnica.cartao)))
  if (mapa === null || alcance === null) return noAlvo
  const naArea = (alvos: readonly Lutador[], onde: OndeDaArea): Pick<GolpeCandidato, 'dano' | 'pedido'> | null =>
    alvos.length === 0 ? null : { dano: 0, pedido: comOnde(pedidoCom(alvos.map((lutador) => ({ tokenId: lutador.vaga.tokenId, dano: null }))), onde) }
  return golpeDaqui(vez, { dano: 0, pedido: noAlvo, cartaoId: tecnica.cartao.id, armaId: null, alcance, naArea }, fichasDaVez(vez, mapa))?.pedido ?? null
}

/**
 * B5: o papel do item na vez: o da técnica que ele vira (cura, Buff, golpe) e, sem papel, o de condição sem dano que põe
 * selo no inimigo (a Granada de Clarão, que não tem o Tipo Debuff escrito) como o Debuff sem dano.
 */
export function papelDoItem(tecnica: TecnicaNoMenu, sistema: SistemaDeRpg): PapelDaTecnica | null {
  const papel = papelDaTecnica(tecnica)
  if (papel !== null) return papel
  return semNumero(tecnica) && limpezaDe(tecnica.cartao) === null && seloQueFica(tecnica.cartao, sistema) !== null ? 'debuff' : null
}

/**
 * L3 do laboratório (FORA, opção `contraAtaque`): a técnica que dá a ação fora da vez (o "Comando: Ataque!" da Mira na
 * Presa): no primeiro colega de pé ("do alvo") ou nele ("de quem usa"). A recarga e o custo seguram a repetição (a regra
 * recusa, e o robô segue para o golpe). A ação guardada sai em `contraDoRobo`, como o contra-ataque.
 */
export function comandos(vez: VezDoRobo): PedidoDeAcao[] {
  const { personagem, sistema, eu } = vez
  const colega = vez.aliados.find((aliado) => aliado !== eu)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema)) continue
    const fora = pecasDoCartao(tecnica.cartao)?.efeitos.find((efeito) => efeito.tipo === 'foraDaVez')
    if (fora === undefined || fora.tipo !== 'foraDaVez') continue
    const alvo = fora.de === 'alvo' ? colega : eu
    if (alvo !== undefined) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: alvo.vaga.tokenId, dano: null }]))
  }
  return lista
}

/** O maior dano entre as técnicas de golpe que só a recarga segura agora (0 = nenhuma). */
export function maiorEmRecarga(vez: VezDoRobo): number {
  const recargas = vez.combate?.recargas
  if (recargas === undefined) return 0
  let maior = 0
  for (const { tecnicas } of vez.menus) {
    for (const tecnica of tecnicas) {
      if ((recargas[tecnica.cartao.id] ?? 0) <= 0 || !legivel(tecnica) || tecnica.dano.tipo !== 'valor' || papelDaTecnica(tecnica) !== 'golpe') continue
      maior = Math.max(maior, danoNoTeto(tecnica.dano.valor))
    }
  }
  return maior
}

/** L9 (ROB): a limpeza que não devolve recurso e só tira condições (a cura "0", sem o "só cura"). */
export function soTiraCondicoes(limpeza: LimpezaAMao): boolean {
  return limpeza.recurso === undefined && limpeza.soCura !== true && limpeza.cura.trim() === '0'
}
