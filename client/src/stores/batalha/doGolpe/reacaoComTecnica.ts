/**
 * A reação do alvo ao golpe, da batalha One Piece (saiu de `batalha/golpe.ts`, Fase 3): a porta da reação com técnica (o
 * portão dos requisitos, as saídas tiradas), a reação com técnica gravada (o custo, o dano, o rebate, a volta, o selo em
 * quem atacou) e o "passar sem dano".
 */
import { bonusDaBatalhaNaCena } from '../../../lib/batalha/passivaEnquanto'
import { combateVazio, CONTRAS_MAX, DANO_MAX, type AlvoDoGolpe, type CombateDoPersonagem, type ContraAtaque, type GolpeDaBatalha, type PedidoDeAcao, type SaidaDaReacao, type SaidaDaTecnica, type TesteNaTela, type TrechoDaFicha } from '../../../lib/batalha/combate'
import { efeitosDoLote, efeitosDosTestes } from '../../../lib/batalha/efeitoDoTeste'
import { NOME_DA_MARCA, criarMarca, golpeComOAlvo, marcaDoToken, type AcertoNaMarca } from '../../../lib/batalha/marca'
import { comODePeNaVez, tiraOCansaco } from '../../../lib/batalha/queda'
import { comSeloNovo, selosDoToken } from '../../../lib/batalha/selos'
import { motivoDeQuemReage, saidasTiradasDeQuemReage } from '../../../regras/batalha/reacao'
import { comOBonusDosAcumuladores } from '../../../lib/batalha/acumuladorNaBatalha'
import { valorDaParte, type Ajuste } from '../../../lib/ajusteDaFicha'
import { curaComOsSelos, criticoDaReacao, esquivaComDesvantagem, notaDosSelosNaCura, vantagemDaReacao } from '../../../lib/batalha/condicoes'
import { passarSemDano, textosComOsTrechos, textoDaReacaoComTecnica, textosDoGolpe } from '../../../lib/batalha/golpe'
import { lerDano } from '../../../lib/batalha/formula'
import { chavesDoDono, itemQueATecnicaGasta, mecanicaDoCartao, reacaoAMaoDe, rebatePertoDe, saidasTiradasPeloAtacante } from '../../../lib/batalha/mecanicasAMao'
import { contaDaVolta, motivoDaReacaoComTecnica, motivoDasSaidasTiradas, MOTIVO_FICHA_SEM_PERSONAGEM, quantoVolta, reagirComTecnica, type PedidoDeTecnica } from '../../../lib/batalha/reacaoComTecnica'
import { pegadaDaFicha } from '../../../lib/batalha/area'
import { tecnicaPorId } from '../../../lib/batalha/leituraDaFicha'
import { ajustesDaCura, curaQueCabe, rolarComVantagem, rolarODadoDaEsquiva } from '../../../lib/batalha/reacao'
import { comAsNotas, novoIdDeLinha, type Reversao } from '../../../lib/batalha/registro'
import { contraGanhoAgora, type AutorDaAcao, type TurnosDaCena } from '../../../lib/batalha/turnos'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { VezEsperada } from '../../../lib/batalha/ponte'
import { contextoDosRequisitos, nomesDosSelos, retratoDoDono } from '../../../lib/batalha/requisitos/montar'
import { motivoDoPortao, notaPublicaDoPortao, portaoDosRequisitos, type ResultadoDoPortao } from '../../../lib/batalha/requisitos/portao'
import type { Personagem } from '../../../lib/personagem'
import { saidasNoToken } from '../saidasNoToken'
import type { BatalhaDaCena } from '../tipos'
import { MESTRE, type LinhaNova, comMudanca, type EfeitoNovo, comEfeitos, quemNaFicha, personagemDoTokenNa, nomeDoTokenNa, linhaAtualizada, partesDosLembretes } from '../cena'
import { mexerNaFicha, gastarConsumivelNaMesa, reversaoDaFicha } from '../naMesa'
import { gastarOsRequisitos, notaDaLinha, trechosDaNota } from '../gastosDosRequisitos'
import { comOSelado } from '../selos'
import { acertoComMarca, acertoComOsCortes, danoNoAlvo, efeitosDaCura, notaDosCortes, novoIdDaMarca, saidasDoDano } from './acertoNoAlvo'
import { comGolpe, comOsSaltosParados, comOsSaltosQueParam } from './listaDeGolpes'
import type { BaseDoGolpe } from './base'

/** W1c (d): o "perto" do Aplauso (F2, fatia B): no lugar de um alvo, só um dos `porPerto` dele, com a técnica que rebate de perto, rebatendo. */
const MOTIVO_DO_REBATE_DE_PERTO = 'No lugar de outro alvo, só quem está perto dele, com a técnica que rebate de perto, rebatendo'
/** W1c (d): a saída tirada que não tem verbo no motivo das tiradas. */
const MOTIVO_DA_SAIDA_TIRADA = 'A batalha tira esta saída de quem reage agora'
/** W1c (d): as saídas que têm verbo no motivo das tiradas (`motivoDasSaidasTiradas`); o 'rolar' fica de fora, como no host. */
const SAIDAS_COM_VERBO: readonly Exclude<SaidaDaTecnica, 'rolar'>[] = ['esquiva', 'contra', 'metade', 'cheio']

/** W1c (d): a porta da reação com técnica: o motivo da recusa, ou o que o host já leu para seguir (`portaDaReacaoComTecnica`). */
type PortaDaReacao =
  | { tipo: 'recusa'; motivo: string }
  | {
      tipo: 'passa'
      reageTokenId: string
      personagemId: string
      personagem: Personagem
      sistema: SistemaDeRpg
      combateAntes: CombateDoPersonagem | undefined
      doPortao: ResultadoDoPortao
    }

/**
 * L5i (b), achado da L5g: a linha da reação que devolve "com a reação de quem atacou" avisa que o golpe da volta vem em
 * outra linha. Vale nos dois sentidos do registro (a Arena mostra a mais nova em cima). O caso do robô conta as voltas
 * por este texto (`lib/treino/roboDaReacao.test.ts`).
 */
export const TEXTO_DA_VOLTA_COM_REACAO = 'e ele reage: o golpe da volta sai em linha própria'

/** O que a reação pede de `criarGolpe`: a base do golpe e o `agir` da cena (o golpe da volta "com a reação de quem atacou"). */
export interface ContextoDaReacao extends BaseDoGolpe {
  agirNaCena: (sceneKey: string, autor: AutorDaAcao, vez: VezEsperada | null, pedido: PedidoDeAcao) => boolean
}

/** A reação do alvo presa ao núcleo da store, às formas e aos selos. */
export function criarReacaoComTecnica(ctx: ContextoDaReacao) {
  const { nucleo, fatiaDasFormas, fatiaDosSelos, paraAnular, agirNaCena } = ctx
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, recusarAcao, revelarAoUsar, lembrarDepoisDoDano, rastrear, anotarAcao } = nucleo
  const { cansarNoOverload } = fatiaDasFormas
  const { seloNoAcerto, seloPostoNaFicha, aliadosNaLutaDe } = fatiaDosSelos

  /**
   * REQUISITOS D: o portão dos requisitos da técnica de REAÇÃO de `personagemId` (a ficha do token
   * `reageTokenId`), com o retrato do host "na reação" e o alvo = quem atacou. Sem ficha, sem sistema ou
   * técnica fora da ficha = `livre` (a regra da reação recusa por conta própria). O teste (H1, H2) na
   * reação não é rolado: recusa com o motivo de sempre.
   */
  const portaoDaReacao = (sceneKey: string, turnos: TurnosDaCena, autor: AutorDaAcao, personagem: Personagem | null, personagemId: string, reageTokenId: string, atacanteTokenId: string, cartaoId: string): ResultadoDoPortao => {
    const { personagens, sistema } = mesaDoRpg()
    const cartao = personagem === null || sistema === null ? null : (tecnicaPorId(personagem, sistema, cartaoId)?.cartao ?? null)
    if (personagem === null || sistema === null || cartao === null || cartao.requisitos === undefined) return { tipo: 'livre' }
    const { posicaoDoToken } = mesa
    const retrato = contextoDosRequisitos({
      personagem,
      sistema,
      tokenId: reageTokenId,
      cartaId: turnos.cartas.find((carta) => carta.tokenId === reageTokenId)?.id ?? '',
      turnos,
      personagens,
      personagemDoToken: personagemDoTokenNa(turnos),
      aliados: aliadosNaLutaDe(personagemId, turnos, personagens),
      ...(posicaoDoToken === undefined
        ? {}
        : {
            pegadaDoToken: (tokenId: string) => {
              const posicao = posicaoDoToken(sceneKey, tokenId)
              return posicao === null ? null : (posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, tokenId)?.size))
            },
          }),
      visao: 'tudo',
      alvos: [atacanteTokenId],
      naReacao: true,
      autorEhMestre: autor.tipo === 'mestre',
      ...(mesa.naLuz === undefined ? {} : { naLuz: (tokenId: string) => mesa.naLuz?.(sceneKey, tokenId) ?? null }),
    })
    return portaoDosRequisitos(cartao.requisitos, 'usar', retrato, {}, autor.tipo === 'mestre')
  }

  /**
   * W1c (d) (linha 20d da fila do laboratório): as conferências SÓ DE LEITURA da reação com técnica, na ordem do host.
   * `reagirComTecnicaNaCena` segue só com `passa`; o `motivoDoReagir` devolve o motivo da `recusa` (o duelo do site, que
   * não monta o portão dos requisitos sozinho, lê dele). O que só se sabe gravando (o custo, os gastos dos requisitos, o
   * item e o dano que a mesa recusa) fica fora daqui.
   */
  const portaDaReacaoComTecnica = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, autor: AutorDaAcao, pedido: PedidoDeTecnica): PortaDaReacao => {
    // F2 (fatia B, o "perto" do Aplauso): quem reage no lugar do alvo é um dos `porPerto` dele, só com a técnica que rebate e só rebatendo.
    const { por } = pedido
    if (por !== undefined && (!(alvo.porPerto ?? []).includes(por) || pedido.saida !== 'contra')) return { tipo: 'recusa', motivo: MOTIVO_DO_REBATE_DE_PERTO }
    const reageTokenId = por ?? alvo.tokenId
    const personagemId = por === undefined ? alvo.personagemId : (personagemDoTokenNa(turnos)(por) ?? null)
    if (personagemId === null) return { tipo: 'recusa', motivo: MOTIVO_FICHA_SEM_PERSONAGEM }
    const { personagens, sistema } = mesaDoRpg()
    const personagem = personagens.find((candidato) => candidato.id === personagemId) ?? null
    // P10 (migração das habilidades, R2): o "perto" pelo CARTÃO da ficha de quem rebate (a técnica montada não está na
    // tabela à mão); sem a ficha, pelo id, como antes.
    const cartaoDoPerto = (personagem === null || sistema === null ? undefined : tecnicaPorId(personagem, sistema, pedido.cartaoId)?.cartao) ?? pedido.cartaoId
    if (por !== undefined && rebatePertoDe(cartaoDoPerto) === null) return { tipo: 'recusa', motivo: MOTIVO_DO_REBATE_DE_PERTO }
    const combateAntes = turnos.combate?.[personagemId]
    // REQUISITOS D: a técnica na reação passa pelo mesmo portão do golpe, com o retrato "na reação" (o pedido ao aliado e o
    // "o mestre decide" não valem nela) e o alvo dela = quem atacou. O pedido da reação não leva respostas: a caixa recusa.
    const doPortao = portaoDaReacao(sceneKey, turnos, autor, personagem, personagemId, reageTokenId, golpe.atacanteTokenId, pedido.cartaoId)
    // Conserto das fichas F1: contra golpe Overload, só técnica Overload. F2 (revisão da fatia E): contra Surpresa, só a que vale contra
    // ela; a técnica que o mestre confirma (Recuperação de forças) só ele usa.
    const daRegra = motivoDaReacaoComTecnica({ personagem, sistema, combate: combateAntes, quemPede: autor.tipo, requisitos: motivoDoPortao(doPortao) }, alvo, pedido, golpe.overload, golpe.surpresa)
    if (daRegra !== null) return { tipo: 'recusa', motivo: daRegra }
    // Sem personagem ou sistema a regra acima já recusou com o motivo dela; aqui é só para o tipo.
    if (personagem === null || sistema === null) return { tipo: 'recusa', motivo: MOTIVO_FICHA_SEM_PERSONAGEM }
    // S4 e rework das condições (D3, D10): "Não pode reagir" (Atordoado, Paralisado) e "Não pode usar técnica" (Silenciado), na
    // mesma leitura da caixa REAÇÃO do jogador, a do alvo e a de quem rebate (`motivoDeQuemReage`, regras/batalha/reacao.ts).
    const deQuemReage = motivoDeQuemReage(selosDoToken(turnos.selos, reageTokenId))
    if (deQuemReage !== null) return { tipo: 'recusa', motivo: deQuemReage }
    return { tipo: 'passa', reageTokenId, personagemId, personagem, sistema, combateAntes, doPortao }
  }

  /**
   * L5f (linha 50 do rework, caso 2) e L5g (achado 2 da L5f), lidos num lugar só desde a W1c (d): a saída em que a técnica
   * resolve (`saida`, a do alvo depois dela) está tirada de quem reage agora? A raça de quem atacou que não deixa desviar
   * (com o retrato dele) e o "Não pode desviar" das condições de quem reage (o Aéreo, o Caído), como o d20 já lia
   * (`saidasComOsSelos`); o menu tira as mesmas (`reacoesSemAsSaidasTiradas`). O motivo ("Não pode desviar agora"), ou `null`.
   */
  const motivoDaSaidaTiradaNaReacao = (turnos: TurnosDaCena, golpe: GolpeDaBatalha, reageTokenId: string, saida: SaidaDaReacao | undefined): string | null => {
    if (saida === undefined) return null
    const doAtacante = mesaDoRpg().personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
    const tiradasPorQuemAtacou = doAtacante === undefined ? [] : saidasTiradasPeloAtacante(chavesDoDono(doAtacante), retratoDoDono(doAtacante, mesa.sistema(), turnos.combate?.[doAtacante.id], nomesDosSelos(turnos.selos, golpe.atacanteTokenId), turnos))
    const tiradas = saidasTiradasDeQuemReage(selosDoToken(turnos.selos, reageTokenId), tiradasPorQuemAtacou)
    if (!tiradas.includes(saida)) return null
    const comVerbo = SAIDAS_COM_VERBO.filter((candidata) => candidata === saida)
    return comVerbo.length === 0 ? MOTIVO_DA_SAIDA_TIRADA : motivoDasSaidasTiradas(comVerbo)
  }

  /**
   * Tipos de habilidade F1: a reação COM TÉCNICA (sem d20, ou "rolar" com o
   * d20 do host). Confere a regra (`motivoDaReacaoComTecnica`), cobra o custo
   * pela aventura, marca recarga, usos e Overload, resolve o alvo (dano,
   * selo do golpe, contra-ataque da Q6), põe o selo em quem atacou se pedido
   * e escreve a linha "reacao" própria, com Desfazer que volta tudo e devolve
   * o alvo à espera. Não gasta ação da vez. A linha do golpe ganha o texto
   * novo ("esquivou com Passo de Valsa").
   */
  const reagirComTecnicaNaCena = (sceneKey: string, cena: BatalhaDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, autor: AutorDaAcao, pedido: PedidoDeTecnica): boolean => {
    const { turnos } = cena
    const { por } = pedido
    // W1c (d): as conferências só de leitura moram na porta, que o `motivoDoReagir` também lê (uma regra, um lugar).
    const porta = portaDaReacaoComTecnica(sceneKey, turnos, golpe, alvo, autor, pedido)
    if (porta.tipo === 'recusa') return false
    const { reageTokenId, personagemId, personagem, sistema, combateAntes, doPortao } = porta
    const { personagens } = mesaDoRpg()
    // F2 (revisão da fatia D): quem está preso no Campo de Contenção rola com desvantagem, sem marcar.
    const selosDeQuemReage = selosDoToken(turnos.selos, reageTokenId)
    const rolado = pedido.saida === 'rolar' ? rolarComVantagem(deps.rolarD20, vantagemDaReacao(pedido.vantagem, selosDeQuemReage, golpe, selosDoToken(turnos.selos, golpe.atacanteTokenId), personagemDoTokenNa(turnos)(reageTokenId) ?? null)) : null
    // F2 (revisão da fatia E): o Marcado esquiva com desvantagem também depois da técnica que rola (o Giro da Lança tem a rolagem dele).
    // Fase 4: pelo cartão (não pelo id), para a reação montada que rola o dado (o Aparar) contar como rolagem própria.
    const cartaoNaFicha = tecnicaPorId(personagem, sistema, pedido.cartaoId)?.cartao ?? null
    const cartaoDaReacao = cartaoNaFicha ?? pedido.cartaoId
    const esquiva = rolado !== null && reacaoAMaoDe(cartaoDaReacao)?.rolagem === undefined && esquivaComDesvantagem(selosDeQuemReage, rolado.vantagem?.modo) ? rolarODadoDaEsquiva(deps.rolarD20, rolado.d20) : undefined
    const combateBase = combateAntes ?? combateVazio()
    // L10 (CRI, "Ficou da L10" (d)): a técnica que rola lê o crítico da Marca de quem reage e do Ataca com de quem bate, como o d20 puro.
    const critico = rolado === null ? null : criticoDaReacao(selosDeQuemReage, golpe, selosDoToken(turnos.selos, golpe.atacanteTokenId), personagemDoTokenNa(turnos)(reageTokenId) ?? null)
    const lida = reagirComTecnica(golpe, alvo.tokenId, pedido, personagem, sistema, combateBase, rolado?.d20 ?? null, rolado?.vantagem, esquiva, critico)
    if (lida === null) return false
    // L5f (linha 50 do rework, caso 2) e L5g: a saída tirada de quem reage (`motivoDaSaidaTiradaNaReacao`). A técnica que rola o
    // dado dela (o Giro bloqueia, não esquiva) fica como está.
    if (pedido.saida !== 'rolar' && motivoDaSaidaTiradaNaReacao(turnos, golpe, reageTokenId, lida.alvo.saida) !== null) return false
    // R1: resolvido na reação, o alvo passa pela marca antes do dano (o golpe da reversão já leva o dobro).
    const acerto = lida.alvo.danoFinal === undefined ? null : acertoComMarca(mesa, turnos, lida.golpe, lida.alvo, paraAnular(autor, turnos, sceneKey))
    const feita = acerto === null ? lida : { ...lida, alvo: acerto.alvo, golpe: golpeComOAlvo(lida.golpe, acerto.alvo) }
    const quem = quemNaFicha(autor)
    // L8c (b): o Desfazer desta linha devolve os saltos que a reação parou (o alvo não foi acertado).
    const partes: Reversao[] = [{ tipo: 'reacaoComTecnica', golpe: feita.golpe, tokenId: alvo.tokenId, alvoAntes: alvo, ...comOsSaltosQueParam(turnos.golpes, feita.golpe) }, ...(acerto?.partes ?? [])]
    const efeitos: EfeitoNovo[] = [...(acerto?.efeitos ?? [])]
    let novos: TurnosDaCena = { ...(acerto?.turnos ?? turnos), golpes: comGolpe(turnos.golpes, feita.golpe) }
    // `depoisDaTecnica` devolve o MESMO combate quando a técnica não marca nada (sem recarga, usos nem Overload).
    if (feita.combate !== combateBase) {
      // Pedido de 27/11/2026: o "Anula o dano" de quem reage já contou o uso nas lembradas dele; a técnica vem por cima sem perder a conta.
      const doAnula = acerto?.turnos.combate?.[personagemId]
      const combateFeito: CombateDoPersonagem =
        doAnula === undefined || doAnula === combateAntes ? feita.combate : { ...feita.combate, lembradas: [...new Set([...(feita.combate.lembradas ?? []), ...(doAnula.lembradas ?? [])])] }
      partes.push({ tipo: 'combate', personagemId, antes: combateAntes ?? null, depois: combateFeito })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: combateFeito } }
    }
    if (feita.custo.length > 0) {
      // Bug G1-10 (28/11/2026): o custo veio da ficha de antes do acerto, e o "Anula o dano" de quem reage pode já ter cobrado
      // SP dela. Com o `de` (o número de que partiu), vale a diferença sobre a ficha de agora, sem apagar o SP já pago.
      const custo = feita.custo.map((ajuste): Ajuste => ({ ...ajuste, de: valorDaParte(personagem, ajuste.parte, ajuste.chave) }))
      const doCusto = mexerNaFicha(mesa, personagemId, () => custo, quem)
      // Bug 11: custo recusado = a reação não sai (o alvo segue esperando).
      if (doCusto === 'recusada') return false
      partes.push(...reversaoDaFicha(personagemId, doCusto))
    }
    // REQUISITOS D: os gastos dos requisitos que valem, depois do custo e nesta linha (o Desfazer devolve; o rastro conta o SP).
    let notaDosRequisitos = doPortao.tipo === 'passa' ? doPortao.nota : null
    const segredosDaNota: TrechoDaFicha[] = doPortao.tipo === 'passa' ? trechosDaNota(personagem, [{ texto: doPortao.nota, publico: notaPublicaDoPortao(doPortao) }]) : []
    if (doPortao.tipo === 'passa') {
      const gastos = gastarOsRequisitos(mesa, sceneKey, personagemId, reageTokenId, novos, doPortao.gastos, autor)
      if (gastos === 'recusada') {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      partes.push(...gastos.partes)
      novos = gastos.turnos
      notaDosRequisitos = notaDaLinha(gastos.texto, notaDosRequisitos)
      segredosDaNota.push(...trechosDaNota(personagem, [gastos]))
    }
    // FRENTE A (25/11/2026): a técnica que gasta item (o Kit Médico) tira da mochila de quem reage, como no golpe
    // (`gastarConsumivelNaMesa`): o registro diz o mesmo que a mochila, e o Desfazer da linha devolve. O
    // `motivoDaReacaoComTecnica` já recusou sem item bastante; a mesa que recusa agora leva tudo de volta.
    const gastoDaTecnica = itemQueATecnicaGasta(cartaoDaReacao)
    let textoDoItem = ''
    if (gastoDaTecnica !== null) {
      const gastou = gastarConsumivelNaMesa(mesa, sceneKey, reageTokenId, personagemId, gastoDaTecnica)
      partes.push(...gastou.partes)
      if (!gastou.ok) {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      textoDoItem = ` · gastou ${gastoDaTecnica.porUso} ${gastoDaTecnica.nome}`
    }
    // Conserto das fichas F1 (Overload, resposta da May "nos 2 modos"): reagir com Overload também cansa.
    if (feita.combate.overload && !combateBase.overload && !tiraOCansaco(cartaoDaReacao)) {
      const cansado = cansarNoOverload(personagemId, reageTokenId, novos)
      if (cansado !== null) {
        partes.push(...cansado.partes)
        novos = cansado.turnos
      }
    }
    // A peça "De pé" na técnica que reage: o selo entra antes do dano e segura a queda que este mesmo golpe trouxer.
    const dePe = cartaoNaFicha === null ? null : comODePeNaVez(novos, { tokenId: reageTokenId, personagemId }, cartaoNaFicha, feita.alvo.tecnica?.nome ?? cartaoNaFicha.nome)
    if (dePe !== null) {
      partes.push({ tipo: 'selo', seloId: dePe.seloId, antes: null })
      novos = dePe.turnos
    }
    const { alvo: depois } = feita
    let golpeFeito = feita.golpe
    let textoDoRebate = ''
    // B34: os trechos da ficha de quem atacou que o texto do rebate leva.
    let trechosDoRebate: readonly TrechoDaFicha[] = []
    // L5f (DEV (a)): o golpe da volta "com a reação de quem atacou", lançado depois que a linha da reação grava.
    let voltaComReacao: { contraDe: string; tokenId: string; dano: number } | null = null
    if (depois.rolagem !== undefined && depois.danoFinal === undefined) {
      efeitos.push({ tipo: 'reacao', golpeId: golpe.id, tokenId: depois.tokenId, d20: depois.rolagem.d20, modificador: depois.rolagem.modificador, total: depois.rolagem.total })
    } else {
      const dano = danoNoAlvo(mesa, depois, golpe, autor, novos.selos)
      // Bug 11: o dano recusado leva o custo junto de volta; a reação não sai.
      if (dano === 'recusada') {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      partes.push(...dano.partes)
      if (dano.efeito !== null) efeitos.push(dano.efeito)
      // Rework das condições (E3): o que sai com o dano (o Confuso, o Molhado com Fogo), antes do selo novo do golpe.
      const saiuComODano = saidasDoDano(novos, golpe, depois, nomeDoTokenNa(novos, personagens))
      novos = saiuComODano.turnos
      partes.push(...saiuComODano.partes)
      // F3 (Q6): o selo do golpe só pega se o golpe acertou este alvo (Metade, Receber). F2 (fatia B): com a disputa da mecânica à mão.
      const noAcerto = seloNoAcerto(sceneKey, novos, golpe, saiuComODano.alvo)
      efeitos.push(...efeitosDoLote(noAcerto.testes))
      if (noAcerto.alvo !== depois) {
        golpeFeito = golpeComOAlvo(golpeFeito, noAcerto.alvo)
        novos = { ...novos, golpes: comGolpe(turnos.golpes, golpeFeito) }
      }
      const selado = noAcerto.selado
      if (selado !== null) {
        partes.push(selado.parte)
        novos = comOSelado(novos, selado)
      }
      // F2 (fatia B, Aplauso da May): a técnica que REBATE devolve o dano que chegou + a Força dela em quem atacou, na hora (no lugar do contra-ataque).
      // P10 (migração das habilidades, R2): pelo cartão da ficha de quem reage (`cartaoDaReacao`), a técnica montada também rebate.
      const rebate = depois.saida === 'contra' && depois.tecnica !== undefined ? mecanicaDoCartao(depois.tecnica.cartaoId === pedido.cartaoId ? cartaoDaReacao : depois.tecnica.cartaoId)?.rebate : undefined
      // F2 (fatia D, Armadura Humana "Atacar"): toma o golpe inteiro e devolve o que tomou ÷ 7 (para baixo) em quem atacou, sem reação.
      const dividido = feita.devolveDividido === undefined || feita.devolveDividido <= 0 ? 0 : Math.floor((depois.danoFinal ?? 0) / feita.devolveDividido)
      // L3 (o Devolve combinável): a volta da peça nova (o golpe inteiro, o que tomou ou o que a defesa segurou), só quando o
      // "quando" deixa; o "desviou" é a defesa que anulou (o d20 que passou, ou o "Anula").
      const golpeDaVolta = { chegava: depois.dano ?? 0, ficou: depois.danoFinal ?? 0, desviou: depois.saida === 'esquiva' }
      const daVolta = feita.volta === undefined ? null : quantoVolta(feita.volta, golpeDaVolta)
      // Rework das habilidades (D3, a peça Devolve o golpe): mais o atributo de quem reagiu, lido como a soma do rebate (antes do cansaço),
      // só quando o golpe ficou nele (a defesa que zerou o dano não devolve). Na peça nova (L3), só quando algo volta.
      // Bug G1-06 (28/11/2026): com o atributo dos marcos do acumulador, como no golpe (`bonusDeQuemAge`).
      const bonusDeQuemReage = comOBonusDosAcumuladores(bonusDaBatalhaNaCena(turnos, reageTokenId, personagem, sistema), personagem, combateAntes)
      const somaQueVale = feita.volta === undefined ? ((depois.danoFinal ?? 0) <= 0 ? undefined : feita.devolveSoma) : typeof daVolta === 'number' && daVolta > 0 ? feita.volta.soma : undefined
      const lidaDoDevolve = somaQueVale === undefined ? null : lerDano(somaQueVale, { personagem, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonusDeQuemReage })
      const somaDoDevolve = lidaDoDevolve?.tipo === 'valor' ? Math.max(0, Math.floor(lidaDoDevolve.valor)) : 0
      const devolve = Math.min(DANO_MAX, (typeof daVolta === 'number' ? daVolta : dividido) + somaDoDevolve)
      // Bug G1-05 (28/11/2026): o dano que volta em quem atacou passa pelo "toma 0" e pelos cortes dele, como um acerto (sem a marca).
      const quemReage = depois.tecnica?.nome ?? golpe.nome
      const cortarNoAtacante = (total: number): AcertoNaMarca => {
        const noAtacante: AlvoDoGolpe = { tokenId: golpe.atacanteTokenId, personagemId: golpe.atacantePersonagemId, dano: total, podeReagir: false, saida: 'semReacao', danoFinal: total }
        // Dados 3D, E3: o teste do "Anula o dano" de quem atacou sai antes do dano que volta nele.
        const anotarTeste = (teste: TesteNaTela): void => { efeitos.push(...efeitosDosTestes('anular', [teste])) }
        return acertoComOsCortes(mesa, { alvo: noAtacante, turnos: novos, partes: [] }, { nome: quemReage, atacanteTokenId: reageTokenId }, personagem, { ...paraAnular(autor, novos, sceneKey), anotarTeste })
      }
      // L5f (DEV (a)): "com a reação de quem atacou" = a volta vira um golpe de quem reagiu em quem atacou, fora da vez, que
      // espera a reação dele (como o do contra-ataque). O golpe que já é um contra-ataque não gera outro (o revide não gera revide).
      const comAReacao = feita.volta?.comReacao === true && typeof daVolta === 'number' && devolve > 0
      if (comAReacao && golpe.contraDe === undefined && (novos.contras?.length ?? 0) < CONTRAS_MAX) {
        const ganho: ContraAtaque = contraGanhoAgora(turnos, { golpeId: golpe.id, tokenId: depois.tokenId, personagemId: depois.personagemId, atacanteTokenId: golpe.atacanteTokenId })
        novos = { ...novos, contras: [...(novos.contras ?? []), ganho] }
        voltaComReacao = { contraDe: golpe.id, tokenId: golpe.atacanteTokenId, dano: devolve }
        const comASoma = somaDoDevolve > 0 ? ` + ${somaDoDevolve}` : ''
        const conta = feita.volta === undefined ? '' : contaDaVolta(feita.volta, golpeDaVolta)
        textoDoRebate = ` · devolve ${devolve} em ${nomeDoTokenNa(turnos, personagens)(golpe.atacanteTokenId)} (${conta}${comASoma}), ${TEXTO_DA_VOLTA_COM_REACAO}`
      } else if (devolve > 0) {
        if (comAReacao) textoDoRebate = golpe.contraDe === undefined ? ' · (contra-ataques guardados demais: volta sem a reação)' : ' · (o golpe de volta não gera outro: volta sem a reação)'
        const cortado = cortarNoAtacante(devolve)
        partes.push(...cortado.partes)
        novos = cortado.turnos
        const devolvido = danoNoAlvo(mesa, cortado.alvo, { perfurante: false }, autor)
        if (devolvido === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        partes.push(...devolvido.partes)
        if (devolvido.efeito !== null) efeitos.push(devolvido.efeito)
        const comASoma = somaDoDevolve > 0 ? ` + ${somaDoDevolve}` : ''
        const conta = feita.volta === undefined ? `${depois.danoFinal ?? 0} ÷ ${feita.devolveDividido ?? 1}` : contaDaVolta(feita.volta, golpeDaVolta)
        textoDoRebate = `${textoDoRebate} · devolveu ${cortado.alvo.danoFinal ?? devolve} em ${nomeDoTokenNa(turnos, personagens)(golpe.atacanteTokenId)} (${conta}${comASoma}${notaDosCortes(cortado.alvo)})`
        trechosDoRebate = cortado.alvo.segredos ?? []
      } else if (daVolta === 'revida') {
        // L3: "revida com um golpe" = o contra-ataque de hoje (uma ação a mais na hora, e quem atacou reage a ela). O revide
        // não gera revide: o golpe que já é um contra-ataque não dá outro.
        const atacante = nomeDoTokenNa(turnos, personagens)(golpe.atacanteTokenId)
        if (golpe.contraDe === undefined && (novos.contras?.length ?? 0) < CONTRAS_MAX) {
          const ganho: ContraAtaque = contraGanhoAgora(turnos, { golpeId: golpe.id, tokenId: depois.tokenId, personagemId: depois.personagemId, atacanteTokenId: golpe.atacanteTokenId })
          novos = { ...novos, contras: [...(novos.contras ?? []), ganho] }
          textoDoRebate = ` · revida: ganha um golpe fora da vez em ${atacante}`
        } else {
          textoDoRebate = golpe.contraDe === undefined ? ' · não revida (contra-ataques guardados demais)' : ' · não revida (o revide não gera revide)'
        }
      } else if (rebate !== undefined) {
        // A Força de antes da reação: o cansaço do Overload dela vem DEPOIS de rebater.
        const lida = lerDano(rebate.soma, { personagem, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonusDeQuemReage })
        const soma = lida.tipo === 'valor' ? lida.valor : 0
        const total = Math.min(DANO_MAX, (depois.dano ?? 0) + soma)
        const cortado = cortarNoAtacante(total)
        partes.push(...cortado.partes)
        novos = cortado.turnos
        const rebatido = danoNoAlvo(mesa, cortado.alvo, { perfurante: false }, autor)
        if (rebatido === 'recusada') {
          recusarAcao(sceneKey, cena, partes, autor)
          return false
        }
        partes.push(...rebatido.partes)
        if (rebatido.efeito !== null) efeitos.push(rebatido.efeito)
        textoDoRebate = ` · rebateu ${cortado.alvo.danoFinal ?? total} em ${nomeDoTokenNa(turnos, personagens)(golpe.atacanteTokenId)} (${depois.dano ?? 0} + ${soma}${notaDosCortes(cortado.alvo)})`
        trechosDoRebate = cortado.alvo.segredos ?? []
      } else if (depois.saida === 'contra' && (novos.contras?.length ?? 0) < CONTRAS_MAX) {
        // Q6: Contra = sem dano e uma ação a mais na hora (sai no Desfazer pela parte "reacaoComTecnica").
        const ganho: ContraAtaque = contraGanhoAgora(turnos, { golpeId: golpe.id, tokenId: depois.tokenId, personagemId: depois.personagemId, atacanteTokenId: golpe.atacanteTokenId })
        novos = { ...novos, contras: [...(novos.contras ?? []), ganho] }
      }
      // F2 (fatia E, Recuperação de forças): 20% do dano que chegava volta em vida (até o máximo); só o mestre usa (ele confirmou o fogo ou a explosão).
      // CURA REDUZIDA (25/11/2026): cortada pelos selos de quem reage, e a linha diz o corte.
      const cura = curaComOsSelos(feita.cura ?? 0, novos.selos, reageTokenId)
      // O que cabe na vida de quem reage AGORA (depois do dano deste golpe), lido antes de gravar.
      const quemReageAgora = mesa.personagens().find((candidato) => candidato.id === personagemId)
      const coube = quemReageAgora === undefined ? 0 : curaQueCabe(quemReageAgora, sistema, cura)
      const curou = cura <= 0 ? null : mexerNaFicha(mesa, personagemId, (atual, sistemaDaMesa) => ajustesDaCura(atual, sistemaDaMesa, cura), quem)
      if (curou === 'recusada') {
        recusarAcao(sceneKey, cena, partes, autor)
        return false
      }
      if (curou !== null) {
        partes.push(...reversaoDaFicha(personagemId, curou))
        efeitos.push(...efeitosDaCura(reageTokenId, coube))
        textoDoRebate += ` · come o golpe e cura ${cura}${notaDosSelosNaCura(novos.selos, reageTokenId)} (o mestre confirmou: fogo ou explosão)`
        // Rework das condições (E3, sair ao receber cura): a vida que voltou tira o que sai com cura.
        const saiuComACura = saidasNoToken(novos, reageTokenId, { tipo: 'cura' }, nomeDoTokenNa(novos, personagens))
        novos = saiuComACura.turnos
        partes.push(...saiuComACura.partes)
        if (saiuComACura.texto !== '') textoDoRebate += ` · ${saiuComACura.texto}`
      }
    }
    // O selo da técnica em QUEM ATACOU ("Marcado"), se marcado na caixa e o atacante segue na ordem.
    // "Marcado" é a MARCA de verdade (Passo de Valsa, decisão do usuário 01/11): o próximo golpe que acertar dá o dobro; uma por alvo.
    const linhaId = novoIdDeLinha()
    const marcaNoAtacante = feita.seloNoAtacante?.nome === NOME_DA_MARCA && depois.tecnica !== undefined
    const atacanteJaMarcado = marcaNoAtacante && marcaDoToken(novos.selos, golpe.atacanteTokenId) !== undefined
    if (feita.seloNoAtacante !== null && !atacanteJaMarcado && turnos.cartas.some((carta) => carta.tokenId === golpe.atacanteTokenId)) {
      if (marcaNoAtacante && depois.tecnica !== undefined) {
        const marca = criarMarca(novos, golpe.atacanteTokenId, { selo: novoIdDaMarca(), linha: linhaId }, { id: depois.tecnica.cartaoId, nome: depois.tecnica.nome })
        const selos = comSeloNovo(novos.selos, marca)
        if (selos !== null) {
          partes.push({ tipo: 'selo', seloId: marca.id, antes: null })
          novos = { ...novos, selos }
        }
      } else {
        // Rework das condições (D2): o selo da reação em quem atacou congela a condição do nome, como o do golpe.
        const posto = seloPostoNaFicha(novos, { tokenId: golpe.atacanteTokenId, personagemId: golpe.atacantePersonagemId }, feita.seloNoAtacante, {
          autor,
          quemPos: personagemId,
          ...(depois.tecnica === undefined ? {} : { origem: depois.tecnica.nome }),
        })
        if (posto !== null) {
          partes.push(posto.parte)
          novos = { ...novos, selos: posto.selos }
        }
      }
    }
    // REQUISITOS B3: a técnica da reação entra nas usadas de quem reagiu; o golpe resolvido e o dano, no rastro.
    const reagiu = anotarAcao(novos, personagemId, { tipo: 'reacao', cartaoId: pedido.cartaoId, nome: depois.tecnica?.nome ?? personagem.nome }, null)
    const rastreado = rastrear(sceneKey, reagiu.turnos, efeitos, partes, [{ antes: golpe, depois: golpeFeito }])
    partes.push(...reagiu.partes, ...rastreado.partes)
    novos = rastreado.turnos
    // Tipos de habilidade F3: o dano (ou o custo de HP da técnica) pode levar alguém abaixo do gatilho de vida.
    const lembrados = lembrarDepoisDoDano(novos)
    partes.push(...partesDosLembretes(lembrados))
    novos = lembrados.turnos
    const nomeDoToken = nomeDoTokenNa(turnos, personagens)
    // A ficha passa pela aventura no meio: grava sobre a cena de agora, com a ordem calculada daqui.
    const atual = cenaDe(sceneKey) ?? cena
    const comOGolpe = { ...atual, registro: comOsSaltosParados(linhaAtualizada(atual.registro, golpe.linhaId, textosDoGolpe(golpeFeito, nomeDoToken), []), turnos.golpes, golpeFeito, nomeDoToken) }
    const quemReage = por === undefined ? textoDaReacaoComTecnica(depois, nomeDoToken) : `${nomeDoToken(por)} reage com ${depois.tecnica?.nome ?? 'técnica'} por ${nomeDoToken(depois.tokenId)}: o golpe não pega`
    const doFim = textoDoItem + (notaDosRequisitos === null ? '' : ` ${notaDosRequisitos}`)
    const textos = comAsNotas(textosComOsTrechos(quemReage + textoDoRebate + doFim, [...trechosDoRebate, ...segredosDaNota]), rastreado.notas)
    gravarCena(sceneKey, {
      ...comMudanca(comOGolpe, novos, { id: linhaId, tipo: 'reacao', ...textos, autor, tokenIds: [...new Set([reageTokenId, depois.tokenId, golpe.atacanteTokenId])], reversao: { tipo: 'composta', partes } }),
      efeitos: comEfeitos(atual.efeitos, efeitos),
    })
    revelarAoUsar(personagemId, pedido.cartaoId)
    avisarQuemCaiu(sceneKey, autor)
    // L5f (DEV (a)): o golpe da volta sai pela ação guardada, na linha dele (o Desfazer dela devolve a ação; o desta linha a
    // tira), pelo mestre (o host age pela regra). Recusado, a ação fica guardada no menu de quem reagiu.
    if (voltaComReacao !== null) {
      agirNaCena(sceneKey, MESTRE, null, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: voltaComReacao.tokenId, dano: voltaComReacao.dano }], surpresa: false, perfurante: false, contraDe: voltaComReacao.contraDe })
    }
    return true
  }

  /**
   * R3 (lote de 01/11): o alvo passa sem tomar dano, antes ou depois do dado.
   * Nada de ficha, selo, marca nem contra: só o golpe resolvido e a linha
   * "reacao" própria ("Siegfried passou sem dano"), cujo Desfazer devolve o
   * alvo à espera pela mesma parte da reação com técnica.
   */
  const passarSemDanoNaCena = (sceneKey: string, cena: BatalhaDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, autor: AutorDaAcao): boolean => {
    const novo = passarSemDano(golpe, alvo.tokenId)
    if (novo === golpe) return false
    const nomeDoToken = nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)
    const atual = cenaDe(sceneKey) ?? cena
    const novos: TurnosDaCena = { ...atual.turnos, golpes: comGolpe(atual.turnos.golpes, novo) }
    const comOGolpe = { ...atual, registro: comOsSaltosParados(linhaAtualizada(atual.registro, golpe.linhaId, textosDoGolpe(novo, nomeDoToken), []), atual.turnos.golpes, novo, nomeDoToken) }
    const texto = `${nomeDoToken(alvo.tokenId)} passou sem dano`
    const linha: LinhaNova = { tipo: 'reacao', texto, autor, tokenIds: [...new Set([alvo.tokenId, golpe.atacanteTokenId])], reversao: { tipo: 'reacaoComTecnica', golpe: novo, tokenId: alvo.tokenId, alvoAntes: alvo, ...comOsSaltosQueParam(atual.turnos.golpes, novo) } }
    if (alvo.personagemId !== null) linha.personagemIds = [alvo.personagemId]
    gravarCena(sceneKey, comMudanca(comOGolpe, novos, linha))
    return true
  }

  return { portaDaReacaoComTecnica, motivoDaSaidaTiradaNaReacao, reagirComTecnicaNaCena, passarSemDanoNaCena }
}
