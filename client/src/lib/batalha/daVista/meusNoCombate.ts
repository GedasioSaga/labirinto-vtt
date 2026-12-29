import { type AcoesParaJogador, type AjudaParaJogador, AJUDAS_PARA_JOGADOR_MAX, CARTOES_NO_COMBATE_MAX, type CombateParaJogador, type ContextoDoJogador, type FormaEsperandoOMestre, type InvocacaoDoDono, INVOCACOES_DO_DONO_MAX, MEUS_NO_COMBATE_MAX, type SaidaParaJogador, TECNICAS_DA_QUEDA_MAX, TEXTO_DA_AJUDA_MAX } from './tipos'
import type { BatalhaEmTurnos } from '../ponte'
import { contarDerrubados } from '../derrubados'
import { type CartaDaOrdem, cartaDaVez, jaCaiuNaBatalha, type TurnosDaCena } from '../turnos'
import { acoesDaVez, rankDeAgilidade } from '../acoes'
import { formaNaVez } from '../transformacao'
import { acoesDosSelos, porcentoDoDeslocamento } from '../condicoes'
import { etiquetasDaFicha } from '../etiquetas'
import { BLOCOS_POR_RANK_PADRAO } from '../regrasDoCampo'
import { CHAVE_DA_LEMBRADA_MAX, chaveDaVez, type CombateDoPersonagem, combateVazio, EVOLUIDAS_MAX, FORMAS_PENDENTES_MAX, ID_DO_CARTAO_MAX, LEMBRADAS_MAX, type LembreteDaPassiva, LEMBRETES_MAX, NOME_DA_FORMA_MAX, NOME_DO_GOLPE_MAX, NOME_DO_INVOCADO_MAX, PASSIVAS_ATIVAS_MAX } from '../combate'
import { limiteDeArmas } from '../leituraDaFicha'
import { idsOcultos } from '../../habilidadeOculta'
import { LEMBRETES_DA_MARCA_MAX } from '../marca'
import { itensParaJogador } from '../itemNaBatalha'
import { bonusDeQuemAge } from '../golpe'
import { golpeDoBonus } from '../bonusDoGolpe'
import { passivasLigadas } from '../passivas'
import { NIVEL_DO_ACUMULADOR_MAX, SUBIDAS_POR_RODADA_MAX } from '../requisitos/modelo'
import { ehLembreteDaSaida, ehSaidaSemOSelo, saidasPagandoDe } from '../condicoesNaVez'
import { ehNomeDeSelo } from '../selos'
import type { TrocaDeNomes } from '../nomesParaOJogador'
import { tokensDosCompanionsDe } from '../../caracteristicas/naBatalha'

/**
 * O combate das fichas DELE no recorte (corte de `vistaDoJogador.ts`, Fase 3): as ações da vez, as
 * recargas, usos e armas, as passivas e os acumuladores, as saídas pagando, as formas esperando o
 * mestre e as invocações do dono. Quem usa: a fachada (`vistaParaJogador`).
 */

/** A ficha é DELE: o token é dele, ou o personagem ligado é dele. */
export function fichaMinha(tokenId: string, personagemId: string | null, ctx: ContextoDoJogador): boolean {
  return ctx.meusTokens.has(tokenId) || (personagemId !== null && ctx.meusPersonagens.has(personagemId))
}

/** Um mapa cartaoId → número no teto do fio. */
function mapaNoTeto(mapa: Readonly<Record<string, number>>): Record<string, number> {
  const saida: Record<string, number> = {}
  for (const [chave, valor] of Object.entries(mapa).slice(0, CARTOES_NO_COMBATE_MAX)) saida[chave] = valor
  return saida
}

/** As ações da carta da vez, quando ela é dele. */
export function acoesParaJogador(cena: BatalhaEmTurnos, daVez: CartaDaOrdem, ctx: ContextoDoJogador): AcoesParaJogador {
  const { turnos } = cena
  const personagem = daVez.personagemId === null ? undefined : ctx.personagens.find((candidato) => candidato.id === daVez.personagemId)
  const rank = personagem === undefined || ctx.sistema === null ? null : rankDeAgilidade(personagem, ctx.sistema)
  // R6: o mesmo deslocamento e o mesmo ataque adicional das formas que a store usa (`acoesDaCarta`).
  const combate = daVez.personagemId === null ? undefined : turnos.combate?.[daVez.personagemId]
  const forma = personagem === undefined || ctx.sistema === null ? undefined : formaNaVez(personagem, ctx.sistema, combate, turnos.rodada)
  // Kit magnético (E4): o mesmo Deslocamento em % das condições que a store usa (`acoesDaCarta`).
  const porcento = porcentoDoDeslocamento(turnos.selos, daVez.tokenId, () => etiquetasDaFicha(personagem ?? null))
  // L6 (ACO): as mesmas Ações na vez das condições que a store usa.
  return acoesDaVez(turnos.gastos[daVez.id], turnos.extras[daVez.id], rank, cena.regras?.blocosPorRank ?? BLOCOS_POR_RANK_PADRAO, forma, porcento, acoesDosSelos(turnos.selos, daVez.tokenId))
}

/** Ficha que o host não achou: nada oculto a tirar. */
const SEM_OCULTOS: ReadonlySet<string> = new Set()

/** O combate dos personagens DELE com carta na ordem, na ordem das cartas. */
export function meusNoCombate(cena: BatalhaEmTurnos, ctx: ContextoDoJogador, nomes: TrocaDeNomes): CombateParaJogador[] {
  const { turnos } = cena
  const daVez = cartaDaVez(turnos)
  // A dona responde a queda do companion dela (só ela: a ficha emprestada segue com o mestre).
  const companions = new Set(tokensDosCompanionsDe(turnos, ctx.meusPersonagens))
  const vistos = new Set<string>()
  const meus: CombateParaJogador[] = []
  for (const carta of turnos.cartas) {
    if (meus.length >= MEUS_NO_COMBATE_MAX) break
    const { personagemId } = carta
    if (personagemId === null || vistos.has(personagemId) || !fichaMinha(carta.tokenId, personagemId, ctx)) continue
    vistos.add(personagemId)
    const combate = turnos.combate?.[personagemId] ?? combateVazio()
    const personagem = ctx.personagens.find((candidato) => candidato.id === personagemId)
    const meu: CombateParaJogador = {
      personagemId,
      recargas: mapaNoTeto(combate.recargas),
      usos: mapaNoTeto(combate.usos),
      overload: combate.overload,
      carga: combate.carga,
      concentrouNestaVez: daVez !== null && combate.concentrouEm === chaveDaVez(turnos.rodada, daVez.id),
      armas: combate.armas === null ? null : [...combate.armas],
      limiteDeArmas: personagem === undefined ? null : limiteDeArmas(personagem),
    }
    // Passivas e evoluções só do personagem DELE: o token de NPC que ele controla entra em `meus`, mas o lembrete
    // "vida abaixo de 50%" contaria a vida do NPC.
    if (combate.semReacao === true) meu.semReacao = true
    // Fatia C7 (revisão): o cartão oculto é só do mestre; o id dele não vai ao jogador em lembrete, passiva ligada,
    // evolução nem marca (com o id, o "Aplicar" do lembrete viraria um pedido que o host executaria).
    const ocultos = personagem === undefined ? SEM_OCULTOS : idsOcultos(personagem)
    const visivel = (cartaoId: string): boolean => !ocultos.has(cartaoId)
    // R1: os lembretes da marca do personagem DELE, de token dele (o SP e o teste são do personagem dele).
    const marcas = (turnos.lembretesDaMarca ?? [])
      .filter((lembrete) => lembrete.personagemId === personagemId && ctx.meusPersonagens.has(personagemId) && ctx.meusTokens.has(lembrete.tokenId) && visivel(lembrete.cartaoId))
      .slice(-LEMBRETES_DA_MARCA_MAX)
      .map((lembrete) => ({ id: lembrete.id, tokenId: lembrete.tokenId, alvoTokenId: lembrete.alvoTokenId, cartaoId: lembrete.cartaoId }))
    if (marcas.length > 0) meu.marcas = marcas
    // REQUISITOS E: os pedidos de ajuda que ele fez por esta ficha, e os que pediram ao personagem DELE de verdade (só esperando).
    const ajudas: AjudaParaJogador[] = []
    for (const ajuda of turnos.pedidosDeAjuda ?? []) {
      const pede = ajuda.dePersonagemId === personagemId && ctx.meusTokens.has(ajuda.deTokenId)
      const responde = !pede && ajuda.estado === 'esperando' && ajuda.paraPersonagemId === personagemId && ctx.meusPersonagens.has(personagemId)
      if (!pede && !responde) continue
      // O aliado pode ser NPC: o nome dele e o do motivo ("Capataz traidor recusou") são os de trabalho.
      const daAjuda = ajuda.paraTokenId === null ? [ajuda.deTokenId] : [ajuda.deTokenId, ajuda.paraTokenId]
      const corte = (texto: string): string => nomes(texto, daAjuda).slice(0, TEXTO_DA_AJUDA_MAX)
      const paraOFio: AjudaParaJogador = { id: ajuda.id, papel: pede ? 'pede' : 'responde', frase: corte(ajuda.frase), nomeDe: corte(ajuda.nomeDe), nomePara: corte(ajuda.nomePara), tecnica: corte(ajuda.tecnica), estado: ajuda.estado, prazoS: ajuda.venceEm === null ? null : Math.max(1, Math.round((ajuda.venceEm - ajuda.criadoEm) / 1000)) }
      if (ajuda.paga !== undefined) paraOFio.paga = ajuda.paga
      if (ajuda.motivo !== undefined) paraOFio.motivo = corte(ajuda.motivo)
      ajudas.push(paraOFio)
    }
    if (ajudas.length > 0) meu.ajudas = ajudas.slice(-AJUDAS_PARA_JOGADOR_MAX)
    // Fase 8: os itens da mochila da cópia do host (a ficha que ele opera na vez): só a frase e a mira.
    // L8g: com o dano que o host lê das peças (a mira do jogador dizia "Sem dano: o alvo não reage." no item que bate).
    // Bloco 19 (linha 9): e com o bônus de quem usa que o pedido do host lê (`bonusDeQuemAge`: as passivas com "Enquanto",
    // com a ordem, e os acumuladores), não só os selos.
    const sistemaDoItem = ctx.sistema
    const itens =
      personagem === undefined
        ? []
        : itensParaJogador(personagem.mochila, sistemaDoItem === null ? undefined : { quemUsa: personagem, sistema: sistemaDoItem, bonus: (quemUsa, cartao) => bonusDeQuemAge({ turnos, carta, personagem: quemUsa, sistema: sistemaDoItem }, golpeDoBonus(cartao, null, null)) })
    if (itens.length > 0) meu.itens = itens
    if (ctx.meusPersonagens.has(personagemId)) comAQuedaDoDono(meu, combate, turnos, carta.tokenId, visivel)
    else if (companions.has(carta.tokenId)) comAPerguntaDaQueda(meu, turnos, visivel)
    meus.push(ctx.meusPersonagens.has(personagemId) ? comSaidasDoDono(comFormasEsperando(comInvocacoesDoDono(comPassivasDoDono(meu, combate, [...passivasLigadas(turnos.selos, personagemId)], visivel), turnos, personagemId), turnos, personagemId), turnos) : meu)
  }
  return meus
}

/** A pergunta da queda no recorte: só os ids à vista (a técnica oculta quem responde é o mestre). */
function comAPerguntaDaQueda(meu: CombateParaJogador, turnos: TurnosDaCena, visivel: (cartaoId: string) => boolean): void {
  const queda = turnos.quedas?.[meu.personagemId]
  if (queda?.fase !== 'pergunta') return
  const tecnicas = (queda.tecnicas ?? []).filter((cartaoId) => cartaoId.length >= 1 && cartaoId.length <= ID_DO_CARTAO_MAX && visivel(cartaoId))
  if (tecnicas.length > 0) meu.queda = { tokenId: queda.tokenId, tecnicas: tecnicas.slice(0, TECNICAS_DA_QUEDA_MAX) }
}

/** A peça "De pé" no recorte do dono: a pergunta, se ele já caiu e quantos derrubou (só números). Só do personagem DELE. Campo vazio não sai. */
function comAQuedaDoDono(meu: CombateParaJogador, combate: CombateDoPersonagem, turnos: TurnosDaCena, tokenId: string, visivel: (cartaoId: string) => boolean): void {
  comAPerguntaDaQueda(meu, turnos, visivel)
  if (jaCaiuNaBatalha(turnos, tokenId, meu.personagemId)) meu.jaCaiu = true
  const derrubados = contarDerrubados(combate)
  if (derrubados.tudo > 0) meu.derrubados = derrubados
}

/**
 * Tipos de habilidade F3: os lembretes, as chaves lembradas e as passivas
 * ligadas do personagem DELE (nunca as do NPC cujo token ele controla). F4:
 * e as técnicas evoluídas. Nos tetos do fio; campo vazio não sai (o JSON de
 * quem não tem passiva nem evolução fica igual byte a byte).
 */
/** REQUISITOS C: teto de acumuladores do dono no recorte (a ficha costuma ter um ou dois). */
export const ACUMULADORES_DO_DONO_MAX = 16

function comPassivasDoDono(meu: CombateParaJogador, combate: CombateDoPersonagem, ativas: readonly string[], visivel: (cartaoId: string) => boolean): CombateParaJogador {
  // `visivel` (fatia C7): o cartão oculto não sai, nem só o id.
  const cabe = (cartaoId: string): boolean => cartaoId.length >= 1 && cartaoId.length <= ID_DO_CARTAO_MAX && visivel(cartaoId)
  const lembretes = (combate.lembretes ?? [])
    .filter((lembrete) => cabe(lembrete.cartaoId) && lembrete.chave.length >= 1 && lembrete.chave.length <= CHAVE_DA_LEMBRADA_MAX && lembrete.rodada >= 1)
    .slice(0, LEMBRETES_MAX)
    .map((lembrete): LembreteDaPassiva => ({ cartaoId: lembrete.cartaoId, tokenId: lembrete.tokenId, tipo: lembrete.tipo, chave: lembrete.chave, rodada: lembrete.rodada }))
  const lembradas = (combate.lembradas ?? []).filter((chave) => chave.length >= 1 && chave.length <= CHAVE_DA_LEMBRADA_MAX).slice(-LEMBRADAS_MAX)
  const passivasAtivas = ativas.filter(cabe).slice(0, PASSIVAS_ATIVAS_MAX)
  // Tipos de habilidade F4: as técnicas evoluídas nesta batalha (só ids; o menu apaga e libera por elas).
  const evoluidas = (combate.evoluidas ?? []).filter(cabe).slice(-EVOLUIDAS_MAX)
  if (lembretes.length > 0) meu.lembretes = lembretes
  if (lembradas.length > 0) meu.lembradas = lembradas
  if (passivasAtivas.length > 0) meu.passivasAtivas = passivasAtivas
  if (evoluidas.length > 0) meu.evoluidas = evoluidas
  // REQUISITOS C: os níveis dos acumuladores dele (só id e número; o nome vem da ficha dele).
  const acumuladores = Object.entries(combate.acumuladores ?? {}).filter(([id, nivel]) => id.length >= 1 && id.length <= ID_DO_CARTAO_MAX && Number.isInteger(nivel) && nivel > 0 && nivel <= NIVEL_DO_ACUMULADOR_MAX)
  if (acumuladores.length > 0) meu.acumuladores = Object.fromEntries(acumuladores.slice(0, ACUMULADORES_DO_DONO_MAX))
  // L4 (ACU): as contas do teto por rodada (só id da regra e números), para o chip "1/1 nesta rodada".
  const subidas = Object.entries(combate.subidasNaRodada ?? {}).filter(([chave, conta]) => chave.length >= 1 && chave.length <= CHAVE_DA_SUBIDA_MAX && Number.isInteger(conta.rodada) && conta.rodada >= 1 && Number.isInteger(conta.n) && conta.n >= 1 && conta.n <= SUBIDAS_POR_RODADA_MAX)
  if (subidas.length > 0) meu.subidasNaRodada = Object.fromEntries(subidas.slice(0, ACUMULADORES_DO_DONO_MAX).map(([chave, conta]) => [chave, { rodada: conta.rodada, n: conta.n }]))
  return meu
}

/** L4 (ACU): o tamanho da chave de uma regra com teto no recorte ("<id do acumulador>#<índice>"). */
export const CHAVE_DA_SUBIDA_MAX = 40

/**
 * Rework das condições (E9): para cada lembrete "Tentar sair" que já saiu em `meu.lembretes` (o filtro do dono), o
 * nome do selo e a 1ª saída pagando dele, a mesma que o host executa no pedido. O selo que perdeu a saída fica de
 * fora: o lembrete diz o texto geral e o host só o tira. Nenhum = campo ausente. O lembrete do selo que já saiu sai
 * de `meu.lembretes` (`ehSaidaSemOSelo`): o "Tentar sair" dele some da tela dela.
 */
function comSaidasDoDono(meu: CombateParaJogador, turnos: TurnosDaCena): CombateParaJogador {
  // Bug da 0.6.20 (print AGR-01): o "Tentar sair" do selo que já saiu não vai à tela dela (o botão sobrava até o fim da vez).
  const ficam = (meu.lembretes ?? []).filter((lembrete) => !ehSaidaSemOSelo(lembrete, turnos.selos ?? []))
  if (ficam.length > 0) meu.lembretes = ficam
  else delete meu.lembretes
  const saidas: SaidaParaJogador[] = []
  for (const lembrete of meu.lembretes ?? []) {
    if (!ehLembreteDaSaida(lembrete)) continue
    const selo = (turnos.selos ?? []).find((candidato) => candidato.id === lembrete.cartaoId && candidato.tokenId === lembrete.tokenId)
    const saida = selo === undefined ? undefined : saidasPagandoDe(selo)[0]
    if (selo === undefined || saida === undefined || !ehNomeDeSelo(selo.nome)) continue
    // Só os campos da saída (o leitor do fio recusa chave a mais). AGR nº 8 (L6f): o `contra` vai junto (o "Rolar Força" do
    // teste resistido diz "contra Força de quem pôs" na tela dela; o leitor do fio, `pagarLido`, já o aceitava).
    const { como, paga, v, atr, cd, contra } = saida
    saidas.push({ seloId: selo.id, nome: selo.nome, saida: { tipo: 'pagar', como, paga, ...(v === undefined ? {} : { v }), ...(atr === undefined ? {} : { atr }), ...(cd === undefined ? {} : { cd }), ...(contra === undefined ? {} : { contra }) } })
  }
  if (saidas.length > 0) meu.saidas = saidas.slice(0, LEMBRETES_MAX)
  return meu
}

/**
 * Construtor C6: as formas DESTE dono esperando o mestre decidir os números
 * (só o nome; os números chegam quando ela liga). Nenhuma = campo ausente.
 */
function comFormasEsperando(meu: CombateParaJogador, turnos: TurnosDaCena, personagemId: string): CombateParaJogador {
  const lista = (turnos.formasPendentes ?? [])
    .filter((pendente) => pendente.personagemId === personagemId && pendente.cartaoId.length >= 1 && pendente.cartaoId.length <= ID_DO_CARTAO_MAX)
    .map((pendente): FormaEsperandoOMestre => ({ id: pendente.id, cartaoId: pendente.cartaoId, nome: pendente.nome.slice(0, NOME_DA_FORMA_MAX) }))
  if (lista.length > 0) meu.formasEsperando = lista.slice(0, FORMAS_PENDENTES_MAX)
  return meu
}

/**
 * Invocação F3: as pendências e os invocados postos do personagem DELE (nome,
 * rótulo e a opção; nada de números). No teto do fio; nenhum = campo ausente.
 */
function comInvocacoesDoDono(meu: CombateParaJogador, turnos: TurnosDaCena, personagemId: string): CombateParaJogador {
  const cabe = (de: { cartaoId: string; opcao: string; rotulo: string }): boolean =>
    de.cartaoId.length >= 1 && de.cartaoId.length <= ID_DO_CARTAO_MAX && de.opcao.length >= 1 && de.opcao.length <= NOME_DO_GOLPE_MAX && de.rotulo.length <= NOME_DO_GOLPE_MAX
  const nomeNoTeto = (nome: string): string => nome.slice(0, NOME_DO_INVOCADO_MAX)
  const lista: InvocacaoDoDono[] = []
  for (const pendente of turnos.invocacoes ?? []) {
    if (pendente.donoPersonagemId !== personagemId || !cabe(pendente)) continue
    lista.push({ id: pendente.id, cartaoId: pendente.cartaoId, opcao: pendente.opcao, nome: nomeNoTeto(pendente.nome), rotulo: pendente.rotulo, posto: false })
  }
  for (const invocado of turnos.invocados ?? []) {
    if (invocado.donoPersonagemId !== personagemId || !cabe({ ...invocado, rotulo: '' })) continue
    lista.push({ id: invocado.tokenId, cartaoId: invocado.cartaoId, opcao: invocado.opcao, nome: nomeNoTeto(invocado.nome), rotulo: '', posto: true })
  }
  if (lista.length > 0) meu.invocacoes = lista.slice(0, INVOCACOES_DO_DONO_MAX)
  return meu
}
