/**
 * O golpe lançado pela carta, da batalha One Piece (saiu de `batalha/golpe.ts`, Fase 3): os testes dos requisitos, a
 * pergunta ao aliado e ao mestre, o gasto, o custo, a munição e o item, o golpe com a marca e o dano em cada alvo, a
 * limpeza e a cura, o reviver, as partes seguintes, o rastro e a linha do registro.
 */
import { bonusDaBatalhaNaCena } from '../../../lib/batalha/passivaEnquanto'
import { BLOCOS_DO_INVOCADO_MAX, chaveDaVez, GOLPES_PENDENTES_MAX, type AcaoDaAjuda, type GolpeDaBatalha, type PedidoDeAcao, type TesteNaTela, type TrechoDaFicha, type UltimaAcaoDoRastro } from '../../../lib/batalha/combate'
import { efeitosDoLote, efeitosDosTestes, testeDaDisputa, type TesteDaOrigem } from '../../../lib/batalha/efeitoDoTeste'
import { comBandosEmDia } from '../../../lib/batalha/invocacao'
import { golpeComOAlvo } from '../../../lib/batalha/marca'
import { comODePeNaVez, tiraOCansaco } from '../../../lib/batalha/queda'
import { naOrdemDoMover } from '../../../lib/batalha/deslocamento'
import { curaComOsSelos, notaDosSelosNaCura, seloComBloqueio, selosQueSaemNoGolpe } from '../../../lib/batalha/condicoes'
import { debuffsDobrados, selosQueALimpezaTira } from '../../../lib/batalha/debuffs'
import { ajustesDoRecursoDaCura, curaPelaParteDoMaximo, notaDoRecursoDaCura, quantoCabeNoRecurso } from '../../../lib/batalha/curaDoRecurso'
import { acoesDaCarta, ctxDoItem, lancarGolpe, PARTES_SEGUINTES_MAX, partesSeguintes, podeAgir, portaoDoPedido, textosDoGolpe, type ContextoDoGolpe } from '../../../lib/batalha/golpe'
import { estouroDoItem, linhaComOGasto, linhaDoItemQueNarra, sobraDoUso, textoDoGasto, vagaQueNarra } from '../../../lib/batalha/itemNaBatalha'
import { alvoDaFormula, lerCura } from '../../../lib/batalha/formula'
import { disputaNoUso, formulaDaCura, itemQueATecnicaGasta, ladoVale, limpezaDe, mecanicaDoCartao, tecnicaSemRegraPropria, type ReviverAMao } from '../../../lib/batalha/mecanicasAMao'
import { comADisputaNoUso } from '../../../lib/batalha/disputaNoUso'
import { resistenciaDaFicha } from '../../../lib/batalha/resisteNaFicha'
import { recursoDeVida, vidaDoPersonagem } from '../../../lib/vidaDaFicha'
import { tecnicaPorId, tecnicasDe } from '../../../lib/batalha/leituraDaFicha'
import { ajustesDaCura, curaQueCabe, notaDaCura } from '../../../lib/batalha/reacao'
import { comAsNotas, novoIdDeLinha, type Reversao, type TextosDaLinha, type TipoDaLinha } from '../../../lib/batalha/registro'
import type { AutorDaAcao, CartaDaOrdem, TurnosDaCena } from '../../../lib/batalha/turnos'
import { foraDaVezDoGolpe } from '../../../lib/batalha/foraDaVez'
import { revelacaoAoUsar } from '../../../lib/habilidadeOculta'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { tirarCondicaoDaFicha } from '../../../lib/prazoDaCondicao'
import type { TelaDoPedido } from '../../../lib/batalha/ponte'
import { CONDICOES_QUE_A_CURA_TIRA, condicoesQueACuraTirou, curarPeloItem } from '../../../lib/curaPeloItem'
import { comCondicoes, condicoesDaFicha } from '../../../lib/turnoForaDaBatalha'
import type { AceitesDoPedido } from '../../../lib/batalha/requisitos/ajuda'
import { basesQueVoltamAoUsar, semEvoluida } from '../../../lib/batalha/escolhaEEvolucao'
import { nomesDosSelos } from '../../../lib/batalha/requisitos/montar'
import { notaPublicaDoPortao, testesQuePassam, type RequisitoDeTeste } from '../../../lib/batalha/requisitos/portao'
import { perdeAAcaoNosTestes, rolarOsTestes, testesDoPortao, textoDosTestes, type TesteRolado } from '../../../lib/batalha/requisitos/testes'
import type { Personagem } from '../../../lib/personagem'
import { chamarInvocadoPeloAtaque, primeiroGolpeDoInvocado } from '../formaPeloGatilho'
import { saidasNoToken } from '../saidasNoToken'
import type { BatalhaDaCena } from '../tipos'
import { comMudanca, type EfeitoNovo, comEfeitos, quemNaFicha, nomeDoTokenNa, nomeDoBandoNa, partesDosLembretes } from '../cena'
import { mexerNaFicha, type CuraDoItemNoAlvo, gastarMunicaoNaMesa, gastarItemNaMesa, gastarConsumivelNaMesa, quemSaiuSemAsBatidas, semOsCaidos, textoDosQueSairam, reversaoDaFicha } from '../naMesa'
import { armaNaMesa, gastarDoPenteNaMesa, recargaDepoisDoTiro } from '../recargaDoPente'
import { arremessoDepoisDoAtaque } from '../arremessoNaMesa'
import { gastarOsRequisitos, notaDaLinha, trechosDaNota } from '../gastosDosRequisitos'
import { nomeDaAcaoDaAjuda, pedirAjuda, pedirAoMestre } from '../ajuda'
import { comOSelado } from '../selos'
import { tirarDaFichaPeloEspelho } from '../condicoesNaFicha'
import { acertoComMarca, danoNoAlvo, efeitosDaCura, saidasDoDano } from './acertoNoAlvo'
import { comGolpe } from './listaDeGolpes'
import type { BaseDoGolpe } from './base'
import { motivoDaCasaDela } from './casaNaTelaDela'
import type { criarContextoDaCarta } from './contextoDaCarta'
import type { criarGolpesSemResposta } from './golpesSemResposta'

/**
 * L6f (LAD, o Erguer): o reviver que pôs o "Luta por quem pôs" no caído que levantou marca esse selo (`erguido`), com o
 * movimento da carta dele por vez; `comBandosEmDia` o põe no bando de quem pôs. Sem o selo dessa técnica, nada muda.
 */
function comOErguidoMarcado(
  turnos: TurnosDaCena,
  de: { tokenId: string; quemPos: string | null; cartaoId: string | null; ficha: Personagem | null; sistema: SistemaDeRpg; regras: ContextoDoGolpe['regras']; bando: ReviverAMao['bando'] },
): TurnosDaCena {
  const { quemPos, cartaoId } = de
  // L6g: com o "Entra no bando de quem ergueu" desligado na peça, não marca (luta pela carta própria, do lado de quem pôs).
  if (de.bando === false) return turnos
  const selo = (turnos.selos ?? []).find((candidato) => candidato.tokenId === de.tokenId && candidato.posPor === quemPos && candidato.cartaoId === cartaoId && seloComBloqueio(candidato, 'lutaPorQuemPos'))
  const carta = turnos.cartas.find((candidata) => candidata.tokenId === de.tokenId && candidata.bando === undefined)
  if (quemPos === null || selo === undefined || carta === undefined) return turnos
  // O movimento de uma vez inteira dela (sem o gasto da última vez): o limite que a carta própria teria. Sem limite (a ficha
  // sem rank de Agilidade) = o teto do invocado, o maior movimento fixo que o bando aceita. L6g: as casas da peça vencem.
  const limite = de.bando === undefined ? acoesDaCarta({ turnos: { ...turnos, gastos: {}, extras: {} }, carta, personagem: de.ficha, sistema: de.sistema, regras: de.regras }).blocos.limite : de.bando.casas
  const blocos = limite ?? BLOCOS_DO_INVOCADO_MAX
  const selos = (turnos.selos ?? []).map((candidato) => (candidato.id === selo.id ? { ...candidato, erguido: { blocos } } : candidato))
  return { ...turnos, selos }
}

function novoIdDeGolpe(): string {
  return `golpe_${crypto.randomUUID()}`
}

/** O que o golpe lançado pede de `criarGolpe`: a base do golpe, a leitura da carta e os golpes sem resposta (o teto dos que esperam). */
export interface ContextoDoAgir extends BaseDoGolpe {
  contextoDaCarta: ReturnType<typeof criarContextoDaCarta>['contextoDaCarta']
  fecharGolpesSemResposta: ReturnType<typeof criarGolpesSemResposta>['fecharGolpesSemResposta']
}

/** O golpe lançado preso ao núcleo da store, às formas e aos selos. */
export function criarAgirComACarta(ctx: ContextoDoAgir) {
  const { nucleo, fatiaDasFormas, fatiaDosSelos, paraAnular, contextoDaCarta, fecharGolpesSemResposta } = ctx
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, recusarAcao, lembrarDepoisDoDano, rastrear, anotarAcao, comAZonaDoGolpe } = nucleo
  const { cansarNoOverload } = fatiaDasFormas
  const { seloNoAcerto, seloPostoNaFicha, aliadosNaLutaDe, saltoDoGolpe } = fatiaDosSelos

  /**
   * O que sai da ficha `tokenId` no mapa, só lido (nada gravado): as pastilhas
   * (e o prazo) de `nomes`, os selos que a limpeza tirou (Nº 3 do levantamento:
   * a limpeza tira os dois, dentro e fora da batalha) e, com `curaPeloItem`, o
   * veneno (`lib/curaPeloItem.ts`; o selo dele já saiu da cena, então a pastilha
   * sai também). `null` = nada a tirar, ou a mesa sem mapa (arena).
   */
  const condicoesQueSaemNoAlvo = (sceneKey: string, tokenId: string, nomes: readonly string[], curaPeloItem: boolean): CuraDoItemNoAlvo | null => {
    const antes = mesa.fichaDaCena?.(sceneKey, tokenId) ?? null
    if (antes === null || mesa.mudarFichaDaCena === undefined) return null
    const semOsTirados = nomes.reduce(tirarCondicaoDaFicha, antes)
    const depois = curaPeloItem ? curarPeloItem(semOsTirados) : semOsTirados
    if (depois === antes) return null
    return { tokenId, antes, depois, curou: condicoesQueACuraTirou(antes, depois) }
  }

  /** Grava as curas pelo item (depois de todo alvo aceito) e devolve as partes do Desfazer: as condições voltam como estavam. */
  const gravarCurasDoItem = (sceneKey: string, curas: readonly CuraDoItemNoAlvo[]): Reversao[] => {
    const { mudarFichaDaCena } = mesa
    if (mudarFichaDaCena === undefined) return []
    return curas.map(({ tokenId, antes, depois }): Reversao => {
      const campos = condicoesDaFicha(depois)
      mudarFichaDaCena(sceneKey, tokenId, (token) => comCondicoes(token, campos))
      return { tipo: 'prazo', tokenId, antes: condicoesDaFicha(antes) }
    })
  }

  /**
   * REQUISITOS D (H1, H2): rola os testes do pedido com o d20 do host: quem usa (a ficha com o cartão
   * do item, no item) com os selos dele, contra a CD ou contra o primeiro alvo do pedido.
   */
  const rolarOsTestesDoPedido = (ctx: ContextoDoGolpe, pedido: PedidoDeAcao, testes: readonly RequisitoDeTeste[]): TesteRolado[] => {
    const { sistema } = ctx
    const doItem = pedido.tipo === 'item' ? ctxDoItem(ctx, pedido) : null
    const quemUsa = doItem === null || typeof doItem === 'string' ? ctx.personagem : doItem.ctx.personagem
    const primeiro = 'alvos' in pedido ? pedido.alvos[0]?.tokenId : undefined
    const doAlvo = primeiro === undefined ? undefined : ctx.personagemDoToken(primeiro)
    const alvo = doAlvo === null || doAlvo === undefined ? undefined : ctx.personagens.find((candidato) => candidato.id === doAlvo)
    // Sem ficha ou sem sistema não há o que rolar: os testes falham (o mestre força, se quiser).
    if (quemUsa === null || sistema === null) return testes.map((teste) => ({ requisitoId: teste.id, passou: false, seFalhar: teste.seFalhar, texto: `${teste.atributo.nome}: sem ficha para rolar, falhou` }))
    return rolarOsTestes(testes, {
      quemUsa: { personagem: quemUsa, bonus: bonusDaBatalhaNaCena(ctx.turnos, ctx.carta.tokenId, quemUsa, ctx.sistema) },
      alvo: alvo === undefined || primeiro === undefined ? null : { personagem: alvo, bonus: bonusDaBatalhaNaCena(ctx.turnos, primeiro, alvo, ctx.sistema) },
      sistema,
      rolarD20: deps.rolarD20,
    })
  }

  /**
   * Dados 3D, E3: os testes dos requisitos que rolaram, como o efeito 'teste' de origem 'requisito' (quem usa rola, contra a
   * CD ou contra o primeiro alvo do pedido), com o MESMO d20 do texto. Sem sistema ou sem rolagem: nada.
   */
  const efeitosDosRequisitos = (ctx: ContextoDoGolpe, pedido: PedidoDeAcao, rolados: readonly TesteRolado[]): EfeitoNovo[] => {
    const { sistema } = ctx
    if (sistema === null) return []
    // O pedido sem alvo (concentrar, a técnica em si) não tem contra quem rolar: só a CD.
    const primeiro = 'alvos' in pedido ? (pedido.alvos[0]?.tokenId ?? null) : null
    const testes = rolados.flatMap((rolado): TesteNaTela[] => {
      const teste = rolado.rolado === undefined ? null : testeDaDisputa(rolado.rolado.resultado, rolado.rolado.disputa, { tokenId: ctx.carta.tokenId, lado: 'quemUsa', contraTokenId: primeiro }, sistema)
      return teste === null ? [] : [teste]
    })
    return efeitosDosTestes('requisito', testes)
  }

  /**
   * REQUISITOS D (H1, H2): o teste do requisito falhou. A linha diz o dado; com "perde a ação" a ação
   * e o custo normal vão (o golpe não sai; recarga e usos não contam), com "não gasta" nada muda. O
   * Desfazer da linha devolve a ação e o custo. `ctx` = o contexto supondo os testes passando (só
   * para ler a ação, o custo e o nome do que seria usado).
   */
  const falhouNoTeste = (sceneKey: string, cena: BatalhaDaCena, autor: AutorDaAcao, carta: CartaDaOrdem, chaveDoGasto: string, ctx: ContextoDoGolpe, pedidoDeQuemAge: PedidoDeAcao, rolados: readonly TesteRolado[]): boolean => {
    const { turnos } = cena
    const doItem = pedidoDeQuemAge.tipo === 'item' ? ctxDoItem(ctx, pedidoDeQuemAge) : null
    if (typeof doItem === 'string') return false
    const linhaId = novoIdDeLinha()
    const lido = lancarGolpe(doItem === null ? ctx : doItem.ctx, doItem === null ? pedidoDeQuemAge : doItem.uso.pedido, {
      golpe: novoIdDeGolpe(),
      linha: linhaId,
      segundo: { golpe: novoIdDeGolpe(), linha: novoIdDeLinha() },
      seguintes: [],
    })
    const perde = perdeAAcaoNosTestes(rolados)
    const partes: Reversao[] = []
    let novos: TurnosDaCena = turnos
    if (perde && lido.gasto !== null) {
      partes.push({ tipo: 'gasto', cartaId: chaveDoGasto, antes: turnos.gastos[chaveDoGasto] ?? null })
      novos = { ...novos, gastos: { ...novos.gastos, [chaveDoGasto]: lido.gasto } }
    }
    if (perde && lido.custo.length > 0 && carta.personagemId !== null) {
      const custo = lido.custo
      const doCusto = mexerNaFicha(mesa, carta.personagemId, () => custo, quemNaFicha(autor))
      if (doCusto === 'recusada') return false
      partes.push(...reversaoDaFicha(carta.personagemId, doCusto))
      // O SP perdido conta como gasto para o acumulador "a cada N SP gastos".
      const rastreado = rastrear(sceneKey, novos, [], partes)
      partes.push(...rastreado.partes)
      novos = rastreado.turnos
    }
    const nomeDoToken = nomeDoTokenNa(turnos, mesaDoRpg().personagens)
    const texto = `${nomeDoToken(carta.tokenId)} tentou ${lido.golpe?.nome ?? 'agir'}: ${rolados.map((rolado) => rolado.texto).join('; ')} · ${perde ? 'perdeu a ação' : 'não usou e não gastou nada'}`
    const atual = cenaDe(sceneKey) ?? cena
    const linha = comMudanca(atual, novos, { id: linhaId, tipo: 'acao', texto, autor, tokenIds: [carta.tokenId], reversao: { tipo: 'composta', partes } })
    // Dados 3D, E3: o teste que falhou aparece na mesa (o golpe não sai, então ele vai sozinho).
    const efeitosDoTeste = efeitosDosRequisitos(ctx, pedidoDeQuemAge, rolados)
    gravarCena(sceneKey, efeitosDoTeste.length === 0 ? linha : { ...linha, efeitos: comEfeitos(atual.efeitos, efeitosDoTeste) })
    return true
  }

  /**
   * O corpo do `agir`: lança o golpe (ou concentra, ou move pelo contra) pela
   * carta `carta`. `turnosDoCtx` são os turnos que a regra lê (para o
   * invocado, com o gasto DELE no lugar do da carta do bando); `chaveDoGasto`
   * é onde o gasto novo é gravado (`carta.id`, ou a chave do membro do
   * bando). A base do que muda é sempre `cena.turnos`.
   */
  const agirComACarta = (sceneKey: string, cena: BatalhaDaCena, autor: AutorDaAcao, carta: CartaDaOrdem, turnosDoCtx: TurnosDaCena, chaveDoGasto: string, pedidoDeQuemAge: PedidoDeAcao, tela?: TelaDoPedido, aceite?: AceitesDoPedido): boolean => {
    const { turnos } = cena
    const { personagens } = mesaDoRpg()
    // REQUISITOS E e J2: `aceite` = o pedido congelado rodando de novo porque o aliado aceitou (o G1, o G2 valem) ou o mestre aprovou (o J2 vale).
    const ctxSemTestes: ContextoDoGolpe = { ...contextoDaCarta(sceneKey, cena, autor, carta, turnosDoCtx, tela), ...(aceite?.ajuda === true ? { ajudaAceita: true } : {}), ...(aceite?.mestre === true ? { mestreDeixou: true } : {}) }
    // ITENS REFEITOS, E6b (decisão 12): o consumível sem efeito não se gasta e não gasta ação: a linha diz que o mestre narra.
    const queNarra = pedidoDeQuemAge.tipo === 'item' && ctxSemTestes.personagem !== null ? vagaQueNarra(ctxSemTestes.personagem.mochila, pedidoDeQuemAge.vagaId) : null
    if (queNarra !== null) {
      const texto = linhaDoItemQueNarra(nomeDoTokenNa(turnos, personagens)(carta.tokenId), queNarra)
      gravarCena(sceneKey, comMudanca(cena, turnos, { tipo: 'acao', texto, autor, tokenIds: [carta.tokenId], reversao: { tipo: 'composta', partes: [] } }))
      return true
    }
    // A CASA PELA TELA DELA: antes do dado, do custo e da linha, para nada ser gasto.
    if (motivoDaCasaDela(mesa, sceneKey, ctxSemTestes, pedidoDeQuemAge, tela) !== null) return false
    // REQUISITOS D (H1, H2): o teste do requisito é rolado AQUI, no host, e só depois de o resto do pedido valer (supondo que
    // passe): pedido torto não gasta dado. Falhou: a linha diz o dado e, com "perde a ação", a ação e o custo vão.
    const antesDosTestes = portaoDoPedido(ctxSemTestes, pedidoDeQuemAge)
    // REQUISITOS E (§7) e J2: só falta o aliado aceitar (ou o mestre aprovar). Se o resto do pedido vale supondo o sim, nasce a
    // pendência e nada é gasto. Supõe os dois sins: o J2 que vem depois do aliado não barra o pedido ao aliado.
    if (antesDosTestes.tipo === 'perguntaAoAliado' || antesDosTestes.tipo === 'perguntaAoMestre') {
      const supondo: ContextoDoGolpe = { ...ctxSemTestes, ajudaAceita: true, mestreDeixou: true }
      const comOSim = portaoDoPedido(supondo, pedidoDeQuemAge)
      const supondoTudo: ContextoDoGolpe = comOSim.tipo === 'teste' ? { ...supondo, testesDosRequisitos: testesQuePassam(comOSim.testes) } : supondo
      if (podeAgir(supondoTudo, pedidoDeQuemAge) !== null) return false
      const vez = turnos.vez === null ? null : { cartaId: turnos.vez, rodada: turnos.rodada }
      const acao: AcaoDaAjuda = { tipo: 'agir', vez, pedido: pedidoDeQuemAge }
      const tecnica = nomeDaAcaoDaAjuda(ctxSemTestes, pedidoDeQuemAge)
      if (antesDosTestes.tipo === 'perguntaAoMestre') return pedirAoMestre(nucleo, sceneKey, cena, autor, carta, acao, antesDosTestes.pergunta, tecnica, aceite?.ajuda === true)
      return pedirAjuda(nucleo, sceneKey, cena, autor, carta, acao, antesDosTestes.pergunta, tecnica)
    }
    let ctxDaCarta = ctxSemTestes
    let rolados: TesteRolado[] = []
    if (antesDosTestes.tipo === 'teste') {
      const supondo: ContextoDoGolpe = { ...ctxSemTestes, testesDosRequisitos: testesQuePassam(antesDosTestes.testes) }
      if (podeAgir(supondo, pedidoDeQuemAge) !== null) return false
      rolados = rolarOsTestesDoPedido(ctxSemTestes, pedidoDeQuemAge, antesDosTestes.testes)
      if (rolados.some((rolado) => !rolado.passou)) return falhouNoTeste(sceneKey, cena, autor, carta, chaveDoGasto, supondo, pedidoDeQuemAge, rolados)
      ctxDaCarta = { ...ctxSemTestes, testesDosRequisitos: testesDoPortao(rolados) }
    }
    if (podeAgir(ctxDaCarta, pedidoDeQuemAge) !== null) return false
    // REQUISITOS C (§6): o mesmo portão do `podeAgir`, lido ANTES de a linha mexer em nada: os gastos e a nota.
    const doPortao = portaoDoPedido(ctxDaCarta, pedidoDeQuemAge)
    // Fase 8: o item vira a técnica dele (a ficha com o cartão do item só nesta conta, nunca gravada); a pilha desce mais abaixo.
    const doItem = pedidoDeQuemAge.tipo === 'item' ? ctxDoItem(ctxDaCarta, pedidoDeQuemAge) : null
    if (typeof doItem === 'string') return false
    const ctx = doItem === null ? ctxDaCarta : doItem.ctx
    const pedido = doItem === null ? pedidoDeQuemAge : doItem.uso.pedido
    const linhaId = novoIdDeLinha()
    // F2 (fatias B e C): os ids das partes seguintes vão sempre; só a técnica com `segundoGolpe` e o Atacar melhorado (Aira com a Bênção) os usam.
    const bruto = lancarGolpe(ctx, pedido, {
      golpe: novoIdDeGolpe(),
      linha: linhaId,
      segundo: { golpe: novoIdDeGolpe(), linha: novoIdDeLinha() },
      seguintes: Array.from({ length: PARTES_SEGUINTES_MAX }, () => ({ golpe: novoIdDeGolpe(), linha: novoIdDeLinha() })),
    })
    // F2 (fatia D, Explosão): a disputa da mecânica à mão rolada LOGO AO USAR (o alvo testa; passou = nada; se ninguém falhou, não gasta).
    // Construtor C1/C4: procura pelo cartão (o teste e a disputa da técnica montada vêm das peças; a cura e a limpeza também, mais abaixo).
    const cartaoDoPedido = pedido.tipo !== 'habilidade' ? null : ctx.personagem !== null && ctx.sistema !== null ? (tecnicaPorId(ctx.personagem, ctx.sistema, pedido.cartaoId)?.cartao ?? pedido.cartaoId) : pedido.cartaoId
    const noUso = cartaoDoPedido === null ? null : disputaNoUso(cartaoDoPedido)
    const fichaNaDisputa = (personagemId: string | null, tokenId: string) => {
      const dele = personagemId === null ? undefined : personagens.find((candidato) => candidato.id === personagemId)
      // L4 (FOR, nº 9b): a CD por fórmula lê o acumulador de quem usa pelo nome.
      return dele === undefined ? null : { personagem: dele, bonus: bonusDaBatalhaNaCena(turnos, tokenId, dele, ctx.sistema), acumuladores: turnos.combate?.[dele.id]?.acumuladores }
    }
    const deQuemUsa = fichaNaDisputa(carta.personagemId, carta.tokenId)
    const usado =
      noUso === null || deQuemUsa === null || ctx.sistema === null
        ? null
        : comADisputaNoUso(bruto, noUso, {
            usa: deQuemUsa,
            fichaDoAlvo: (alvo) => fichaNaDisputa(alvo.personagemId, alvo.tokenId),
            combateAntes: carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId],
            sistema: ctx.sistema,
            carga: bruto.cargaUsada,
            rolarD20: deps.rolarD20,
            // Kit magnético (E3): a Resiste do alvo (a Âncora) no teste com categoria, pelo nível de agora dos acumuladores dele.
            resistenciaDoAlvo: (alvo, categoria) => {
              const dele = alvo.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === alvo.personagemId)
              return resistenciaDaFicha(dele, dele === undefined ? undefined : turnos.combate?.[dele.id], categoria, ctx.sistema, nomesDosSelos(turnos.selos, alvo.tokenId), turnos)
            },
          })
    const lancado = usado?.lancado ?? bruto
    const quem = quemNaFicha(autor)
    // A ordem da reversão é a da seção 3.6: gasto, combate, custo, contra-ataque, golpe, fichas dos alvos.
    const partes: Reversao[] = []
    let novos: TurnosDaCena = turnos
    if (lancado.gasto !== null) {
      partes.push({ tipo: 'gasto', cartaId: chaveDoGasto, antes: turnos.gastos[chaveDoGasto] ?? null })
      novos = { ...novos, gastos: { ...novos.gastos, [chaveDoGasto]: lancado.gasto } }
    }
    if (lancado.combate !== null && carta.personagemId !== null) {
      partes.push({ tipo: 'combate', personagemId: carta.personagemId, antes: turnos.combate?.[carta.personagemId] ?? null, depois: lancado.combate })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [carta.personagemId]: lancado.combate } }
    }
    if (lancado.custo.length > 0 && carta.personagemId !== null) {
      const custo = lancado.custo
      const doCusto = mexerNaFicha(mesa, carta.personagemId, () => custo, quem)
      // Bug 11: custo recusado = a técnica não sai (sem recarga, sem golpe, sem linha).
      if (doCusto === 'recusada') return false
      partes.push(...reversaoDaFicha(carta.personagemId, doCusto))
    }
    // REQUISITOS C: os gastos dos requisitos que valem, depois do custo normal e nesta linha (o Desfazer devolve tudo).
    // REQUISITOS D: o dado dos testes que passaram vai junto ("(Percepção: teste d20 14+2 = 16 contra CD 15, passou)").
    let notaDosRequisitos = doPortao.tipo === 'passa' ? notaDaLinha(rolados.length === 0 ? null : textoDosTestes(rolados), doPortao.nota) : null
    const segredosDaNota: TrechoDaFicha[] = doPortao.tipo === 'passa' ? trechosDaNota(ctx.personagem, [{ texto: doPortao.nota, publico: notaPublicaDoPortao(doPortao) }]) : []
    if (doPortao.tipo === 'passa' && carta.personagemId !== null) {
      const gastos = gastarOsRequisitos(mesa, sceneKey, carta.personagemId, carta.tokenId, novos, doPortao.gastos, autor)
      if (gastos === 'recusada') {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      partes.push(...gastos.partes)
      novos = gastos.turnos
      notaDosRequisitos = notaDaLinha(gastos.texto, notaDosRequisitos)
      segredosDaNota.push(...trechosDaNota(ctx.personagem, [gastos]))
    }
    // REQUISITOS E (G2 aceito): a ajuda sem pagamento também fica na linha.
    const ajudouSemPagar = aceite?.ajuda === true && doPortao.tipo === 'passa' && 'ajudaDe' in pedidoDeQuemAge && pedidoDeQuemAge.ajudaDe !== undefined && !doPortao.gastos.some((gasto) => gasto.recurso === 'doAliado')
    if (ajudouSemPagar && 'ajudaDe' in pedidoDeQuemAge && pedidoDeQuemAge.ajudaDe !== undefined) notaDosRequisitos = notaDaLinha(notaDosRequisitos, `(com a ajuda de ${nomeDoTokenNa(turnos, personagens)(pedidoDeQuemAge.ajudaDe)})`)
    // REQUISITOS C (I3, "dura um uso"): a versão super usada uma vez volta a base a comum (só a base com "Para evoluir").
    const cartaoUsado = pedido.tipo === 'habilidade' && ctx.personagem !== null && ctx.sistema !== null ? tecnicaPorId(ctx.personagem, ctx.sistema, pedido.cartaoId) : null
    const combateDeQuemUsa = carta.personagemId === null ? undefined : novos.combate?.[carta.personagemId]
    if (cartaoUsado !== null && combateDeQuemUsa !== undefined && carta.personagemId !== null && ctx.personagem !== null && ctx.sistema !== null) {
      const voltam = basesQueVoltamAoUsar(cartaoUsado.cartao, tecnicasDe(ctx.personagem, ctx.sistema), combateDeQuemUsa.evoluidas)
      const semAsSuper = voltam.reduce(semEvoluida, combateDeQuemUsa)
      if (semAsSuper !== combateDeQuemUsa) {
        partes.push({ tipo: 'combate', personagemId: carta.personagemId, antes: combateDeQuemUsa, depois: semAsSuper })
        novos = { ...novos, combate: { ...(novos.combate ?? {}), [carta.personagemId]: semAsSuper } }
      }
    }
    // MUNIÇÃO (pedido de 16/11/2026): o tiro com a bala ligada tira 1 da mochila da ficha (o boneco espelha). No host, o
    // tiro do jogador chega aqui pelo mesmo `agir`: o `podeAgir` acima já recusou a bala com 0.
    if (lancado.municao !== undefined && carta.personagemId !== null) {
      const { armaId, balaId } = lancado.municao
      // ITENS REFEITOS, E6a: a bala do pente sai do pente (nunca da vaga da munição); a de antes, da mochila.
      const doPente = armaNaMesa(mesa, sceneKey, carta.tokenId, carta.personagemId, armaId)?.pente !== undefined
      // L10e (PCU): a resposta que custa balas tira as dela junto com a do tiro (`n`), cada uma com a parte no Desfazer.
      for (let tiro = 0; tiro < (lancado.municao.n ?? 1); tiro += 1) {
        const parte = doPente ? gastarDoPenteNaMesa(mesa, sceneKey, carta.tokenId, carta.personagemId, armaId) : gastarMunicaoNaMesa(mesa, sceneKey, carta.tokenId, carta.personagemId, armaId, balaId)
        if (parte === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        if (parte !== null) partes.push(parte)
      }
      // Decisão 3: o pente zerou? A mesa recarrega da mochila, agora se a ação da recarga cabe, senão no começo da próxima vez.
      if (doPente) {
        const recarga = recargaDepoisDoTiro(mesa, sceneKey, { carta, chaveDoGasto, regras: ctx.regras }, novos, armaId)
        if (recarga === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        partes.push(...recarga.partes)
        novos = recarga.turnos
        if (recarga.texto !== null) notaDosRequisitos = notaDaLinha(notaDosRequisitos, `(${recarga.texto})`)
      }
    }
    // ITENS REFEITOS, E6b (decisão 7): o Arremesso jogado sai da mochila (o boomerang não) e espera o "Tempo de recarga".
    if (pedido.tipo === 'atacar' && pedido.armaId !== null && carta.personagemId !== null) {
      const jogado = arremessoDepoisDoAtaque(mesa, sceneKey, { carta, chaveDoGasto, regras: ctx.regras }, novos, pedido.armaId)
      if (jogado === 'recusada') {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      partes.push(...jogado.partes)
      novos = jogado.turnos
      if (jogado.texto !== null) notaDosRequisitos = notaDaLinha(notaDosRequisitos, `(${jogado.texto})`)
    }
    // Fase 8: o item que gasta tira 1 da vaga de quem usa (a ficha, ou o boneco na aventura não migrada); o Desfazer devolve.
    if (doItem !== null && doItem.uso.vaga.efeito.gasta === 'um' && carta.personagemId !== null) {
      const parte = gastarItemNaMesa(mesa, sceneKey, carta.tokenId, carta.personagemId, doItem.uso.vaga.id)
      if (parte === 'recusada' || parte === null) {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      partes.push(parte)
    }
    // Frente A (25/11/2026): a técnica que gasta item (o Kit Médico da Medicina) tira da mochila de quem usa, como o "Usar";
    // o registro diz o mesmo que a mochila, e o Desfazer da linha devolve. O `podeAgir` já recusou sem item bastante.
    const gastoDaTecnica = cartaoDoPedido === null ? null : itemQueATecnicaGasta(cartaoDoPedido)
    if (gastoDaTecnica !== null && carta.personagemId !== null) {
      const gastou = gastarConsumivelNaMesa(mesa, sceneKey, carta.tokenId, carta.personagemId, gastoDaTecnica)
      partes.push(...gastou.partes)
      if (!gastou.ok) {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
    }
    // Conserto das fichas F1 (Overload): quem usou fica com os atributos base pela metade até o fim da batalha.
    // F2b (revisão): só a técnica Overload cansa aqui; o golpe Overload pela forma (A Caçada Começa) cansa no fim dela.
    if (lancado.gastaOOverload === true && carta.personagemId !== null && !tiraOCansaco(cartaoDoPedido)) {
      const cansado = cansarNoOverload(carta.personagemId, carta.tokenId, novos)
      if (cansado !== null) {
        partes.push(...cansado.partes)
        novos = cansado.turnos
      }
    }
    if (lancado.contraUsado !== null) {
      const usado = lancado.contraUsado
      partes.push({ tipo: 'contra', contra: usado })
      novos = { ...novos, contras: (novos.contras ?? []).filter((candidato) => !(candidato.golpeId === usado.golpeId && candidato.tokenId === usado.tokenId)) }
    }
    // Dados 3D, E3: os testes dos requisitos rolaram ANTES de agir (o portão): saem antes do golpe.
    const efeitos: EfeitoNovo[] = efeitosDosRequisitos(ctxDaCarta, pedidoDeQuemAge, rolados)
    // Dados 3D, E3: a disputa rolada ao usar e os testes da zona que nasceu com o golpe saem logo depois dele (antes do dano).
    const testesDoGolpe: TesteDaOrigem[] = (usado?.testes ?? []).map((teste) => ({ origem: 'disputa', teste }))
    // Fase 8: o golpe do item guarda quantos sobram, para a linha fechar com o gasto também ao ser reescrita alvo a alvo.
    const sobraDoItem = doItem === null ? undefined : sobraDoUso(doItem.uso.vaga)
    let golpe = lancado.golpe === null || sobraDoItem === undefined ? lancado.golpe : { ...lancado.golpe, sobraDoItem }
    // ITENS REFEITOS, E6b (decisão 13): a técnica sem regra própria gasta o que pede (os requisitos, acima) e o mestre narra o efeito.
    if (golpe !== null && golpe.selo === undefined && doItem === null && cartaoUsado !== null && tecnicaSemRegraPropria(cartaoUsado.cartao)) notaDosRequisitos = notaDaLinha(notaDosRequisitos, '(sem regra própria: o mestre narra)')
    // REQUISITOS C: a nota fica no golpe (a linha reescrita alvo a alvo a mantém).
    if (golpe !== null && notaDosRequisitos !== null) golpe = { ...golpe, notaDosRequisitos, ...(segredosDaNota.length === 0 ? {} : { segredosDaNota }) }
    if (golpe !== null) {
      // F2 (fatia F, redoma da Orquídea): o selo que dura "até o próximo golpe" sai dos alvos deste golpe (antes do selo novo dele).
      // Construtor C5 (revisão): o montado não sai com a técnica de ajuda (a cura de um aliado, a técnica "em si").
      for (const saiu of selosQueSaemNoGolpe(novos.selos, golpe.alvos.map((alvo) => alvo.tokenId), lancado.ajuda === true)) {
        partes.push({ tipo: 'selo', seloId: saiu.id, antes: saiu })
        novos = { ...novos, selos: (novos.selos ?? []).filter((selo) => selo.id !== saiu.id) }
      }
      // Rework das condições (E3, sair ao agir): quem age perde o que sai quando ele age (o Invisível), com nota na linha do golpe.
      const agiu = saidasNoToken(novos, carta.tokenId, { tipo: 'agir' }, nomeDoTokenNa(novos, mesa.personagens()))
      if (agiu.partes.length > 0) {
        novos = agiu.turnos
        partes.push(...agiu.partes)
        const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, agiu.texto)
        if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
      }
      // F2 (fatia F, Golpe Baixo): quem usa ganha o selo da técnica ("+8 em reação" por 2 turnos dele).
      // Rework das condições (D2): pelo mesmo caminho do selo do golpe (a condição do nome congelada, o "ao entrar").
      if (golpe.seloEmQuemUsa !== undefined) {
        const proprio = seloPostoNaFicha(novos, carta, golpe.seloEmQuemUsa, { autor: golpe.autor, quemPos: carta.personagemId, origem: golpe.nome })
        if (proprio !== null) {
          partes.push(proprio.parte)
          novos = { ...novos, selos: proprio.selos }
          const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, proprio.notas.length === 0 ? null : proprio.notas.join('; '))
          if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
        }
      }
      // A peça "De pé" usada na vez (a técnica que abre por derrubados): o selo entra agora e segura a queda quando ela vier.
      const dePe = cartaoUsado === null || carta.personagemId === null ? null : comODePeNaVez(novos, { tokenId: carta.tokenId, personagemId: carta.personagemId }, cartaoUsado.cartao, golpe.nome)
      if (dePe !== null) {
        novos = dePe.turnos
        partes.push({ tipo: 'selo', seloId: dePe.seloId, antes: null })
      }
      // Kit magnético (E4): a Zona no chão nasce agora (quem já está dentro testa), com o Desfazer na linha do golpe.
      const daZona = comAZonaDoGolpe(sceneKey, novos, golpe)
      if (daZona !== null) {
        partes.push(...daZona.partes)
        novos = daZona.turnos
        testesDoGolpe.push(...daZona.testes.map((teste): TesteDaOrigem => ({ origem: 'zona', teste })))
        const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, daZona.nota)
        if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
        if (daZona.segredos.length > 0) golpe = { ...golpe, segredosDaNota: [...(golpe.segredosDaNota ?? []), ...daZona.segredos] }
      }
      // L7 (MOV): a casa escolhida (o salto, o teleporte): quem usa vai até ela agora, com o Desfazer na linha do golpe.
      const doSalto = saltoDoGolpe(sceneKey, novos, golpe)
      if (doSalto !== null) {
        partes.push(...doSalto.partes)
        const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, doSalto.nota)
        if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
      }
      partes.push({ tipo: 'golpe', golpeId: golpe.id })
      efeitos.push({ tipo: 'golpe', golpeId: golpe.id, atacanteTokenId: golpe.atacanteTokenId, nome: golpe.nome, alvos: golpe.alvos.map((alvo) => alvo.tokenId), surpresa: golpe.surpresa, overload: golpe.overload })
      efeitos.push(...efeitosDoLote(testesDoGolpe))
      // L3 (FORA): o "Age fora da vez" dá a ação agora, com o id deste golpe: o Desfazer da linha a tira (a parte `golpe`).
      const foraDaVez = foraDaVezDoGolpe(novos, golpe, lancado.resolvidos, nomeDoTokenNa(novos, mesa.personagens()))
      if (foraDaVez !== null) {
        if (foraDaVez.tipo === 'ganhou') novos = { ...novos, contras: [...(novos.contras ?? []), foraDaVez.contra] }
        const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, foraDaVez.nota)
        if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
      }
      // Kit magnético (PLANO.md E3): no Mover em área, o mais perto anda antes no puxão e o mais longe no empurrão.
      const casaDoToken = (tokenId: string) => mesa.posicaoDoToken?.(sceneKey, tokenId)?.casa ?? null
      // L7 (MOV): no Vórtice, a ordem mede a distância do centro da área (a casa ou a ficha do centro).
      const doCentro = golpe.mover?.de === 'centro' ? (golpe.mover.ponto ?? (golpe.mover.centroId === undefined ? null : casaDoToken(golpe.mover.centroId))) : null
      // Dados 3D, E3: os testes do selo, do Mover e da disputa no acerto de todos os alvos: um efeito por origem, depois dos danos.
      const testesDoAcerto: TesteDaOrigem[] = []
      for (const resolvido of naOrdemDoMover(lancado.resolvidos, golpe.mover, doCentro ?? casaDoToken(golpe.atacanteTokenId), casaDoToken)) {
        // R1: a marca antes do dano (o dobro, a marca da técnica, o lembrete da passiva).
        const acerto = acertoComMarca(mesa, novos, golpe, resolvido, paraAnular(autor, novos, sceneKey))
        novos = acerto.turnos
        golpe = golpeComOAlvo(golpe, acerto.alvo)
        const alvo = acerto.alvo
        const feito = danoNoAlvo(mesa, alvo, golpe, autor, novos.selos)
        // Bug 11: o dano recusado leva de volta o custo e o dano dos alvos anteriores; o golpe não sai.
        if (feito === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        partes.push(...feito.partes, ...acerto.partes)
        efeitos.push(...acerto.efeitos)
        // Dados 3D, correções (achado da C3): quem resistiu à disputa ao usar ("não pegou") já tem a caixa "Resistiu";
        // o 'dano' 0 com a saída 'esquiva' do motor desenhava "ESQUIVOU" sobre ele. Só a tela: o motor e a linha não mudam.
        const resistiuADisputa = usado !== null && alvo.semDano === true && !usado.venceuEm.includes(alvo.tokenId)
        if (feito.efeito !== null && !resistiuADisputa) efeitos.push(feito.efeito)
        // Rework das condições (E3): o que sai com o dano, antes do selo novo do golpe.
        const saiuComODano = saidasDoDano(novos, golpe, alvo, nomeDoTokenNa(novos, mesa.personagens()))
        novos = saiuComODano.turnos
        partes.push(...saiuComODano.partes)
        // F3 (Q6): o selo do golpe pega no alvo que ele acertou (F2, fatia B: com a disputa da mecânica à mão).
        const noAcerto = seloNoAcerto(sceneKey, novos, golpe, saiuComODano.alvo)
        testesDoAcerto.push(...noAcerto.testes)
        golpe = golpeComOAlvo(golpe, noAcerto.alvo)
        const selado = noAcerto.selado
        if (selado !== null) {
          partes.push(selado.parte)
          novos = comOSelado(novos, selado)
        }
      }
      efeitos.push(...efeitosDoLote(testesDoAcerto))
      // F2 (fatia D, Explosão): em quem falhou, os selos negativos dobram os turnos que faltam (Atordoado 2 vira 4).
      if (usado !== null && noUso?.seQuemUsaVence?.dobraOsDebuffs === true) {
        for (const tokenId of usado.venceuEm) {
          for (const { antes, depois } of debuffsDobrados(novos.selos, tokenId)) {
            partes.push({ tipo: 'selo', seloId: antes.id, antes, editado: true })
            novos = { ...novos, selos: (novos.selos ?? []).map((selo) => (selo.id === antes.id ? depois : selo)) }
          }
        }
      }
      // F2 (fatia D, Revigorar): tira os selos negativos (o cansaço do Overload junto) e cura, em cada alvo (ele ou um aliado).
      const limpeza = cartaoDoPedido === null ? null : limpezaDe(cartaoDoPedido)
      // L4 (FOR, nº 9b): o nível de agora dos acumuladores de quem usa, que as fórmulas da cura e do reviver leem pelo nome.
      const acumuladoresDeQuemUsa = carta.personagemId === null ? undefined : novos.combate?.[carta.personagemId]?.acumuladores
      if (limpeza !== null && ctx.personagem !== null && ctx.sistema !== null) {
        const curasDoItem: CuraDoItemNoAlvo[] = []
        // L4 (EMQ): a montada que não é de ajuda pega o lado de cada efeito (quem usa conta como aliado).
        const aliadosDoLado = limpeza.ladoDaCura === undefined && limpeza.ladoDoTira === undefined ? null : aliadosNaLutaDe(carta.personagemId, novos, mesa.personagens())
        for (const alvo of golpe.alvos) {
          const aliado = alvo.personagemId !== null && (alvo.personagemId === carta.personagemId || aliadosDoLado?.has(alvo.personagemId) === true)
          const tiraAqui = aliadosDoLado === null || ladoVale(limpeza.ladoDoTira, aliado)
          const curaAqui = aliadosDoLado === null || ladoVale(limpeza.ladoDaCura, aliado)
          // L4 (EMQ, nº 9b, bloco 18): o alvo fora do lado da cura e do tirar não passa pela limpeza (a linha do inimigo da
          // Luz Sagrada dizia "curou 0"). Sem lado nos dois (`aliadosDoLado` nulo), os dois valem: a técnica de antes segue igual.
          if (!curaAqui && (limpeza.soCura === true || !tiraAqui)) continue
          // F2 (fatia F, Medicina): a que só cura deixa os debuffs.
          // Fase 5: a montada tira pelo nome (o antídoto), as positivas ou todas; ausente = os negativos.
          const tirados = limpeza.soCura === true || !tiraAqui ? [] : selosQueALimpezaTira(novos.selos, alvo.tokenId, limpeza.tira)
          for (const selo of tirados) partes.push({ tipo: 'selo', seloId: selo.id, antes: selo })
          const fora = new Set(tirados.map((selo) => selo.id))
          novos = { ...novos, selos: (novos.selos ?? []).filter((selo) => !fora.has(selo.id)) }
          // Pedido de 09/11 (a Bolha): o que cabe na vida do alvo AGORA (lido antes de gravar), para a nota dizer o que entrou.
          const sistemaDaCura = ctx.sistema
          const fichaDoAlvo = alvo.personagemId === null ? undefined : mesa.personagens().find((candidato) => candidato.id === alvo.personagemId)
          // A cura lê o Espírito de quem usa DEPOIS da limpeza (sem o cansaço, se ele limpou a si mesmo); com 3 cargas, a fórmula do X3 da ficha.
          // L4 (FOR, nº 9b): o acumulador de quem usa pelo nome e o "do alvo" deste alvo (a conta fecha alvo a alvo, como o dano).
          const formulaDoAlvo = { personagem: ctx.personagem, sistema: ctx.sistema, arma: null, vidaDoAlvo: fichaDoAlvo === undefined ? null : alvoDaFormula(fichaDoAlvo, sistemaDaCura), bonusDaBatalha: bonusDaBatalhaNaCena(novos, carta.tokenId, ctx.personagem, ctx.sistema), acumuladores: acumuladoresDeQuemUsa }
          const lida = lerCura(formulaDaCura(limpeza, lancado.cargaUsada), formulaDoAlvo)
          // Fase 5: o SP e o Escudo (a Barreira) pela mesma porta da ficha; a nota diz o recurso.
          const recursoDaCura = limpeza.recurso ?? 'hp'
          // Fase 7 (itens): a parte do máximo DO ALVO (a Poção Suprema), lida na ficha dele; sem ficha, nada.
          const pelaParte = limpeza.porcentoDoMaximo === undefined || recursoDaCura === 'escudo' ? null : fichaDoAlvo === undefined ? 0 : curaPelaParteDoMaximo(fichaDoAlvo, sistemaDaCura, recursoDaCura, limpeza.porcentoDoMaximo)
          // U6: a fórmula que não fecha a conta já foi recusada antes de cobrar (`podeAgir`); aqui só chega número ou "sem cura" (0).
          // Fase 5: a cura cortada (ou aumentada) pela regra do selo de quem recebe (`curaRecebida`).
          const cura = !curaAqui ? 0 : pelaParte !== null ? curaComOsSelos(pelaParte, novos.selos, alvo.tokenId) : lida.tipo === 'valor' ? curaComOsSelos(lida.valor, novos.selos, alvo.tokenId) : 0
          const coube = fichaDoAlvo === undefined ? 0 : recursoDaCura === 'hp' ? curaQueCabe(fichaDoAlvo, sistemaDaCura, cura) : quantoCabeNoRecurso(fichaDoAlvo, sistemaDaCura, recursoDaCura, cura)
          const curou = alvo.personagemId === null || cura <= 0 ? null : mexerNaFicha(mesa, alvo.personagemId, (atual, sistema) => (recursoDaCura === 'hp' ? ajustesDaCura(atual, sistema, cura) : ajustesDoRecursoDaCura(atual, sistema, recursoDaCura, cura)), quem)
          if (curou === 'recusada') {
            recusarAcao(sceneKey, cena, partes, autor)
            return false
          }
          if (curou !== null && alvo.personagemId !== null) partes.push(...reversaoDaFicha(alvo.personagemId, curou))
          // A vida que entrou nas duas curas do alvo sai num número só na tela.
          let vidaQueEntrou = curou !== null && recursoDaCura === 'hp' ? coube : 0
          // Rework das condições (E3, sair ao receber cura): a vida curada tira o que sai com cura (o Sangrando).
          const saiuComACura = curou !== null && recursoDaCura === 'hp' && cura > 0 ? saidasNoToken(novos, alvo.tokenId, { tipo: 'cura' }, nomeDoTokenNa(novos, mesa.personagens())) : null
          if (saiuComACura !== null) {
            novos = saiuComACura.turnos
            partes.push(...saiuComACura.partes)
          }
          // Fase 7 (o Elixir): a segunda cura no mesmo alvo, de outro recurso, lida na ficha já curada; recusada, nada sai.
          const tambem = limpeza.tambem
          let daOutra = ''
          if (tambem !== undefined && alvo.personagemId !== null && curaAqui) {
            const fichaAgora = mesa.personagens().find((candidato) => candidato.id === alvo.personagemId)
            const lidaOutra = tambem.porcentoDoMaximo !== undefined ? null : lerCura(tambem.formula, { ...formulaDoAlvo, vidaDoAlvo: fichaAgora === undefined ? null : alvoDaFormula(fichaAgora, sistemaDaCura) })
            const parte = tambem.porcentoDoMaximo === undefined || tambem.recurso === 'escudo' || fichaAgora === undefined ? 0 : curaPelaParteDoMaximo(fichaAgora, sistemaDaCura, tambem.recurso, tambem.porcentoDoMaximo)
            const base = lidaOutra === null ? parte : lidaOutra.tipo === 'valor' ? lidaOutra.valor : 0
            const outra = tambem.recurso === 'hp' ? curaComOsSelos(base, novos.selos, alvo.tokenId) : base
            const recursoDaOutra = tambem.recurso
            const coubeOutra = fichaAgora === undefined ? 0 : recursoDaOutra === 'hp' ? curaQueCabe(fichaAgora, sistemaDaCura, outra) : quantoCabeNoRecurso(fichaAgora, sistemaDaCura, recursoDaOutra, outra)
            const curouOutra = outra <= 0 ? null : mexerNaFicha(mesa, alvo.personagemId, (atual, sistema) => (recursoDaOutra === 'hp' ? ajustesDaCura(atual, sistema, outra) : ajustesDoRecursoDaCura(atual, sistema, recursoDaOutra, outra)), quem)
            if (curouOutra === 'recusada') {
              recusarAcao(sceneKey, cena, partes, autor)
              return false
            }
            if (curouOutra !== null) partes.push(...reversaoDaFicha(alvo.personagemId, curouOutra))
            if (curouOutra !== null && recursoDaOutra === 'hp') vidaQueEntrou += coubeOutra
            daOutra = `, ${recursoDaOutra === 'hp' ? `${notaDaCura(outra, coubeOutra)}${notaDosSelosNaCura(novos.selos, alvo.tokenId)}` : notaDoRecursoDaCura(recursoDaOutra, outra, coubeOutra)}`
          }
          efeitos.push(...efeitosDaCura(alvo.tokenId, vidaQueEntrou))
          // F2 (fatia F, Medicina): a nota diz o item gasto ("curou 100, gastou 1 Kit Médico").
          // Fase 5: pelo cartão (a montada tem o item nas peças, não na tabela pelo id).
          const item = gastoDaTecnica?.nome
          // A CURA TIRA O VENENO (`lib/curaPeloItem.ts`): o item gasto para curar tira o Envenenado do alvo ("..., tirou Envenenado").
          // Nº 3 do levantamento: o selo de mesmo nome sai junto com a pastilha (antes ficava, e o veneno seguia pedindo "Aplicar").
          const venenos = item === undefined ? [] : selosQueALimpezaTira(novos.selos, alvo.tokenId, { nomes: CONDICOES_QUE_A_CURA_TIRA })
          for (const selo of venenos) partes.push({ tipo: 'selo', seloId: selo.id, antes: selo })
          const semVeneno = new Set(venenos.map((selo) => selo.id))
          if (semVeneno.size > 0) novos = { ...novos, selos: (novos.selos ?? []).filter((selo) => !semVeneno.has(selo.id)) }
          // Nº 3: a limpeza tira os dois, como fora da batalha: as pastilhas (e o prazo) dos selos tirados saem da ficha do mapa.
          const curaDoItem = condicoesQueSaemNoAlvo(sceneKey, alvo.tokenId, [...tirados, ...venenos].map((selo) => selo.nome), item !== undefined)
          // ITENS REFEITOS, E6c: o espelho tirado de uma condição da FICHA de personagem: ela sai da ficha também (o antídoto, o "Tirar condição").
          if (alvo.personagemId !== null) {
            for (const selo of [...tirados, ...venenos]) {
              if (selo.daPastilha !== true) continue
              const saiu = tirarDaFichaPeloEspelho(mesa, alvo.personagemId, selo.nome)
              if (saiu !== null) partes.push(saiu.parte)
            }
          }
          if (curaDoItem !== null) curasDoItem.push(curaDoItem)
          const doVeneno = item === undefined || curaDoItem === null || curaDoItem.curou.length === 0 ? '' : `, tirou ${curaDoItem.curou.join(', ')}`
          const doItem = item === undefined ? '' : `, gastou ${gastoDaTecnica?.porUso ?? 1} ${item}${doVeneno}`
          // CURA REDUZIDA (25/11/2026): a linha diz por que a cura veio cortada ("curou 25 (Cura reduzida −50%)").
          const daCura = `${recursoDaCura === 'hp' ? `${notaDaCura(cura, coube)}${cura > 0 ? notaDosSelosNaCura(novos.selos, alvo.tokenId) : ''}` : notaDoRecursoDaCura(recursoDaCura, cura, coube)}${daOutra}${doItem}`
          const nomesTirados = limpeza.tira === undefined ? '' : tirados.length === 0 ? 'não tinha o que tirar' : `tirou ${tirados.map((selo) => selo.nome).join(', ')}`
          // Fase 8 (a Panaceia): a limpeza sem cura não diz "curou 0"; o pedaço da cura só entra com cura, como na que tira pelo nome.
          const tirouDebuffs = `tirou ${tirados.length} ${tirados.length === 1 ? 'debuff' : 'debuffs'}`
          const notaDaLimpeza = limpeza.soCura === true ? daCura : limpeza.tira !== undefined ? (cura > 0 ? `${nomesTirados}, ${daCura}` : nomesTirados) : cura > 0 ? `${tirouDebuffs}, ${daCura}` : tirouDebuffs
          const nota = saiuComACura === null || saiuComACura.texto === '' ? notaDaLimpeza : `${notaDaLimpeza}; ${saiuComACura.texto}`
          golpe = golpeComOAlvo(golpe, { ...alvo, nota })
        }
        // Só depois de todo alvo aceito: o pedido recusado no meio (acima) não deixa o veneno tirado de ninguém.
        partes.push(...gravarCurasDoItem(sceneKey, curasDoItem))
      }
      // Fase 6 (H14): o caído volta com a parte do HP máximo dele (ou a fórmula de quem usa). O `podeAgir` já conferiu que todos estão a 0.
      const reviver = cartaoDoPedido === null ? undefined : mecanicaDoCartao(cartaoDoPedido)?.reviver
      if (reviver !== undefined && ctx.personagem !== null && ctx.sistema !== null) {
        const vida = recursoDeVida(ctx.sistema)
        for (const alvo of golpe.alvos) {
          const fichaDoAlvo = alvo.personagemId === null ? undefined : mesa.personagens().find((candidato) => candidato.id === alvo.personagemId)
          const vidaDoAlvo = fichaDoAlvo === undefined || vida === null ? null : vidaDoPersonagem(fichaDoAlvo, vida)
          if (vidaDoAlvo === null || alvo.personagemId === null) continue
          const lida = 'porcento' in reviver ? null : lerCura(reviver.formula, { personagem: ctx.personagem, sistema: ctx.sistema, arma: null, vidaDoAlvo: fichaDoAlvo === undefined ? null : alvoDaFormula(fichaDoAlvo, ctx.sistema), bonusDaBatalha: bonusDaBatalhaNaCena(novos, carta.tokenId, ctx.personagem, ctx.sistema), acumuladores: acumuladoresDeQuemUsa })
          // Volta com pelo menos 1: reviver que deixa a ficha a 0 não reviveria.
          const volta = Math.max(1, 'porcento' in reviver ? Math.floor((vidaDoAlvo.maximo * reviver.porcento) / 100) : lida?.tipo === 'valor' ? lida.valor : 1)
          const voltou = mexerNaFicha(mesa, alvo.personagemId, (atual, sistema) => ajustesDaCura(atual, sistema, volta), quem)
          if (voltou === 'recusada') {
            recusarAcao(sceneKey, cena, partes, autor)
            return false
          }
          if (voltou !== null) partes.push(...reversaoDaFicha(alvo.personagemId, voltou))
          const coube = Math.min(volta, vidaDoAlvo.maximo - vidaDoAlvo.atual)
          efeitos.push(...efeitosDaCura(alvo.tokenId, coube))
          golpe = golpeComOAlvo(golpe, { ...alvo, nota: `levantou com ${coube} de vida` })
          novos = comOErguidoMarcado(novos, { tokenId: alvo.tokenId, quemPos: carta.personagemId, cartaoId: pedido.tipo === 'habilidade' ? pedido.cartaoId : null, ficha: fichaDoAlvo ?? null, sistema: ctx.sistema, regras: ctx.regras, bando: reviver.bando })
        }
      }
      // Fase 5: a cura em quem usa (o golpe que cura quem bate), depois dos alvos; recusada, nada sai.
      const emQuemUsa = cartaoDoPedido === null ? undefined : mecanicaDoCartao(cartaoDoPedido)?.curaEmQuemUsa
      if (emQuemUsa !== undefined && ctx.personagem !== null && ctx.sistema !== null && carta.personagemId !== null) {
        const lida = lerCura(emQuemUsa.formula, { personagem: ctx.personagem, sistema: ctx.sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonusDaBatalhaNaCena(novos, carta.tokenId, ctx.personagem, ctx.sistema), acumuladores: acumuladoresDeQuemUsa })
        const base = lida.tipo === 'valor' ? lida.valor : 0
        const cura = emQuemUsa.recurso === 'hp' ? curaComOsSelos(base, novos.selos, carta.tokenId) : base
        // O que cabe na vida de quem usa AGORA (os alvos já foram resolvidos), lido antes de gravar.
        const quemUsaAgora = mesa.personagens().find((candidato) => candidato.id === carta.personagemId)
        const coube = emQuemUsa.recurso !== 'hp' || quemUsaAgora === undefined ? 0 : curaQueCabe(quemUsaAgora, ctx.sistema, cura)
        const curou = cura <= 0 ? null : mexerNaFicha(mesa, carta.personagemId, (atual, sistema) => (emQuemUsa.recurso === 'hp' ? ajustesDaCura(atual, sistema, cura) : ajustesDoRecursoDaCura(atual, sistema, emQuemUsa.recurso, cura)), quem)
        if (curou === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        if (curou !== null) partes.push(...reversaoDaFicha(carta.personagemId, curou))
        if (curou !== null) efeitos.push(...efeitosDaCura(carta.tokenId, coube))
        // Rework das condições (E3, sair ao receber cura): a vida curada em quem usa tira o que sai com cura, com nota na linha.
        const saiuComACura = curou !== null && emQuemUsa.recurso === 'hp' ? saidasNoToken(novos, carta.tokenId, { tipo: 'cura' }, nomeDoTokenNa(novos, mesa.personagens())) : null
        if (saiuComACura !== null && saiuComACura.partes.length > 0) {
          novos = saiuComACura.turnos
          partes.push(...saiuComACura.partes)
          const nota = notaDaLinha(golpe.notaDosRequisitos ?? null, saiuComACura.texto)
          if (nota !== null) golpe = { ...golpe, notaDosRequisitos: nota }
        }
      }
      novos = { ...novos, golpes: comGolpe(novos.golpes, golpe) }
    }
    // F2 (fatia B, Rapid Dash; fatia C, o Atacar da Aira com a Bênção): as partes seguintes entram juntas, cada uma com a linha dela
    // (gravada logo depois); o dano de quem não reage cai já, com o selo da parte.
    const seguintes: { golpe: GolpeDaBatalha; partes: Reversao[] }[] = []
    const testesDasPartes: TesteDaOrigem[] = []
    for (const parte of partesSeguintes(lancado)) {
      // O Desfazer da linha do 1º golpe desfaz junto a das outras partes (e as reações a elas).
      partes.push({ tipo: 'linhaJunto', linhaId: parte.golpe.linhaId })
      const daParte: Reversao[] = [{ tipo: 'golpe', golpeId: parte.golpe.id }]
      let golpeDaParte = parte.golpe
      for (const resolvido of parte.resolvidos) {
        const feito = danoNoAlvo(mesa, resolvido, golpeDaParte, autor, novos.selos)
        if (feito === 'recusada') {
          recusarAcao(sceneKey, cena, [...partes, ...seguintes.flatMap((anterior) => anterior.partes), ...daParte], autor)
          return false
        }
        daParte.push(...feito.partes)
        if (feito.efeito !== null) efeitos.push(feito.efeito)
        // Rework das condições (E3): o que sai com o dano da parte, antes do selo dela.
        const saiuComODano = saidasDoDano(novos, golpeDaParte, resolvido, nomeDoTokenNa(novos, mesa.personagens()))
        novos = saiuComODano.turnos
        daParte.push(...saiuComODano.partes)
        const noAcerto = seloNoAcerto(sceneKey, novos, golpeDaParte, saiuComODano.alvo)
        testesDasPartes.push(...noAcerto.testes)
        golpeDaParte = golpeComOAlvo(golpeDaParte, noAcerto.alvo)
        if (noAcerto.selado !== null) {
          daParte.push(noAcerto.selado.parte)
          novos = comOSelado(novos, noAcerto.selado)
        }
      }
      novos = { ...novos, golpes: comGolpe(novos.golpes, golpeDaParte) }
      seguintes.push({ golpe: golpeDaParte, partes: daParte })
    }
    efeitos.push(...efeitosDoLote(testesDasPartes))
    // REQUISITOS B3: a ação dele (técnica, Atacar ou item; concentrar e mover não trocam a de antes) e o que os golpes
    // e o dano deixaram no rastro (antes de o invocado caído sair: a queda dele também conta).
    const acaoDoRastro: UltimaAcaoDoRastro | null =
      pedidoDeQuemAge.tipo === 'atacar' ? { tipo: 'atacar' } : pedidoDeQuemAge.tipo === 'item' ? { tipo: 'item' } : pedidoDeQuemAge.tipo === 'habilidade' ? { tipo: 'cartao', cartaoId: pedidoDeQuemAge.cartaoId, nome: typeof cartaoDoPedido === 'object' && cartaoDoPedido !== null ? cartaoDoPedido.nome : (golpe?.nome ?? '') } : null
    if (acaoDoRastro !== null && carta.personagemId !== null) {
      const agiu = anotarAcao(novos, carta.personagemId, acaoDoRastro, turnos.vez === carta.id ? chaveDaVez(turnos.rodada, carta.id) : null)
      partes.push(...agiu.partes)
      novos = agiu.turnos
    }
    const golpesDaLinha = [...(golpe === null ? [] : [{ antes: null, depois: golpe }]), ...seguintes.map((parte) => ({ antes: null, depois: parte.golpe }))]
    const rastreado = rastrear(sceneKey, novos, efeitos, [...partes, ...seguintes.flatMap((parte) => parte.partes)], golpesDaLinha)
    partes.push(...rastreado.partes)
    novos = rastreado.turnos
    // Invocação (decisão 9): o invocado que o dano levou a 0 sai do mapa e do bando. L6f: sempre em dia (o Erguer marca o
    // selo e o erguido entra no bando na mesma linha; a limpeza que tira o selo o devolve às cartas dele); nada a mudar = o mesmo.
    const caidos = semOsCaidos(mesa, sceneKey, novos)
    partes.push(...caidos.partes)
    novos = comBandosEmDia(caidos.turnos, nomeDoBandoNa(caidos.turnos, mesa.personagens()))
    // Tipos de habilidade F3: o dano dos alvos sem reação (e o custo de HP) pode levar alguém abaixo do gatilho de vida.
    const lembrados = lembrarDepoisDoDano(novos)
    partes.push(...partesDosLembretes(lembrados))
    novos = lembrados.turnos
    // Transformações (M3, D4): o ataque do dono com a forma ligada chama um invocado dela (até o máximo), nesta linha. O texto
    // não leva nota: a reação reescreve o texto do golpe; a pendência do Colocar é o que o mestre vê.
    const fichaDeQuemAtaca = golpe === null || carta.personagemId === null ? undefined : mesa.personagens().find((candidato) => candidato.id === carta.personagemId)
    const doAtaque = fichaDeQuemAtaca === undefined ? null : chamarInvocadoPeloAtaque(mesa, novos, { personagem: fichaDeQuemAtaca, tokenId: carta.tokenId }, { autor, linhaId })
    if (doAtaque !== null) {
      partes.push(...doAtaque.partes)
      novos = doAtaque.turnos
    }
    // M3b (D4): o 1º golpe do invocado com o "1º dano": o Golpe dele passa ao dano de depois, nesta linha.
    const doPrimeiro = golpe === null ? null : primeiroGolpeDoInvocado(mesa, novos, carta.tokenId)
    if (doPrimeiro !== null) {
      partes.push(...doPrimeiro.partes)
      novos = doPrimeiro.turnos
    }
    const nomeDoToken = nomeDoTokenNa(turnos, personagens)
    const quemAge = nomeDoToken(carta.tokenId)
    let textos: TextosDaLinha
    let tipo: TipoDaLinha
    const quemSaiu = textoDosQueSairam(caidos.nomes)
    if (golpe !== null) {
      // Fase 8: o gasto do item (`sobraDoItem`) vem por último, depois de quem saiu: o teto do registro não o come.
      textos = textosDoGolpe(golpe, nomeDoToken, quemSaiu, quemSaiuSemAsBatidas(caidos.partes, golpe))
      tipo = pedido.tipo === 'habilidade' ? 'habilidade' : 'golpe'
    } else {
      let texto = pedido.tipo === 'concentrar' ? `${quemAge} concentrou (carga ${lancado.combate?.carga ?? 0}${lancado.acao === 'livre' ? ', sem gastar ação' : ''})` : `${quemAge} usou o contra-ataque para se mover`
      texto += quemSaiu
      if (doItem !== null) texto = linhaComOGasto(texto, textoDoGasto(doItem.uso.vaga))
      textos = { texto }
      tipo = 'acao'
    }
    // B34: a linha também diz quem ficou fora da área: quem não vê uma dessas fichas não a recebe, como com os alvos.
    const tokenIds = [...new Set([carta.tokenId, ...(golpe?.alvos.map((alvo) => alvo.tokenId) ?? []), ...(golpe?.foraDaArea ?? [])])]
    // Kit magnético (E2): o que os acumuladores com "só em" ou teto fizeram no golpe ("Carga Magnética não sobe: já subiu 1 nesta rodada").
    textos = comAsNotas(textos, rastreado.notas)
    // A ficha passa pela aventura no meio: grava sobre a cena de agora, com a ordem calculada daqui.
    const atual = cenaDe(sceneKey) ?? cena
    gravarCena(sceneKey, {
      ...comMudanca(atual, novos, { id: linhaId, tipo, ...textos, autor, tokenIds, reversao: { tipo: 'composta', partes } }),
      efeitos: comEfeitos(atual.efeitos, efeitos),
    })
    for (const parte of seguintes) {
      const comALinha = cenaDe(sceneKey)
      if (comALinha !== undefined) gravarCena(sceneKey, comMudanca(comALinha, comALinha.turnos, { id: parte.golpe.linhaId, tipo, ...textosDoGolpe(parte.golpe, nomeDoToken), autor, tokenIds, reversao: { tipo: 'composta', partes: parte.partes } }))
    }
    // A alquimia (25/12/2026): o frasco de gás deixa a nuvem no mapa, onde estourou.
    const estouro = doItem === null || golpe === null ? null : estouroDoItem(doItem.uso)
    if (estouro !== null) mesa.nuvemDoFrasco?.(sceneKey, { ...estouro, quemTokenId: carta.tokenId })
    // Fatia C7: a técnica oculta que revela ao usar sai revelada depois do golpe (o Desfazer da linha não a esconde de novo).
    if (pedido.tipo === 'habilidade' && doItem === null && carta.personagemId !== null) {
      const { cartaoId } = pedido
      mesa.ajustarPersonagem(carta.personagemId, (atual) => revelacaoAoUsar(atual, cartaoId) ?? atual)
    }
    avisarQuemCaiu(sceneKey, autor)
    // Conserto das fichas F1 (bug 2): acima do teto, o golpe mais velho vira "Não reagiu"; o ataque novo nunca é recusado por isso.
    const esperando = cenaDe(sceneKey)?.turnos.golpes ?? []
    if (esperando.length > GOLPES_PENDENTES_MAX) {
      const ficam = new Set(esperando.slice(-GOLPES_PENDENTES_MAX).map((pendente) => pendente.id))
      fecharGolpesSemResposta(sceneKey, (pendente) => !ficam.has(pendente.id), 'a tempo (golpes demais esperando)')
    }
    return true
  }

  return { agirComACarta }
}
