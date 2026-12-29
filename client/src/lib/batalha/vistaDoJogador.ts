import { recursosDaVida, type LeitorDasVidas } from '../../regras/batalha/vidasNoRegistro'
import { comandadaPeloMestre } from './condicoes'
import type { MuralhaDaZona } from './combate'
import type { Casa } from './area'
import { armadilhasVistas, muralhasDasZonas, ZONAS_MAX } from './zona'
import type { BatalhaEmTurnos } from './ponte'
import { registroParaJogador } from './registro'
import { regrasParaOFio } from './regrasDoCampo'
import { cartaDaVez, contrasQueSeguramAVez, proximaCarta, tokensCaidos, turnoNoM, type CartaDaOrdem, type TurnosDaCena } from './turnos'
import { type CartaParaJogador, CARTAS_PARA_JOGADOR_MAX, type ContextoDoJogador, type EstadoParaJogador } from './daVista/tipos'
import { aparenciasParaJogador, bandoParaJogador, cartaParaJogador, comandoDoBando, criadasDoRecorte, ehDisfarce, formaNoControleDeOutro, ladosNoRecorte, PREFIXO_DO_BANDO_FORA_DA_VISTA, retratosParaJogador } from './daVista/cartas'
import { acoesParaJogador, fichaMinha, meusNoCombate } from './daVista/meusNoCombate'
import { contrasParaJogador, golpesParaJogador, reacoesParaJogador } from './daVista/golpes'
import { cartasDaLuta, nomesDeTrabalho } from './daVista/nomesDeTrabalho'
import { trocaDeNomes } from './nomesParaOJogador'
export { TEXTO_DA_AJUDA_MAX, AJUDAS_PARA_JOGADOR_MAX, INVOCACOES_DO_DONO_MAX, CARTAS_PARA_JOGADOR_MAX, NOME_NA_CARTA_MAX, MEUS_NO_COMBATE_MAX, CARTOES_NO_COMBATE_MAX, TECNICAS_DA_QUEDA_MAX, ATACANTE_FORA_DA_VISTA, ATACANTE_SEM_NOME, APARENCIAS_MAX } from './daVista/tipos'
export type { LadoNaCarta, CartaParaJogador, EscolhaDeCompanionsParaJogador, VidaNaCarta, MembroNoComando, ComandoDoBando, BandoParaJogador, MembroDoBandoParaJogador, SeloParaJogador, SaidaParaJogador, EstadoParaJogador, AcoesParaJogador, AjudaParaJogador, CombateParaJogador, MarcaParaJogador, FormaEsperandoOMestre, InvocacaoDoDono, ReacaoParaJogador, AlvoParaJogador, GolpeParaJogador, ContraParaJogador, EfeitoParaJogador, ContextoDoJogador } from './daVista/tipos'
export { cartasComAsCriadas, selosParaOBonus, NOME_DO_BANDO_FORA_DA_VISTA } from './daVista/cartas'
export { ACUMULADORES_DO_DONO_MAX, CHAVE_DA_SUBIDA_MAX } from './daVista/meusNoCombate'
export { efeitosParaJogador } from './daVista/efeitos'

/**
 * O RECORTE DA BATALHA PARA UM JOGADOR (F1, seções 2.1 e 3.2 do plano): o que
 * vai no `batalha.estado` de uma conexão. Quem chama é o host, por conexão.
 *
 * Regras (decisões 1 e 4; Q1 e Q3):
 *  - carta de token fora do recorte dele NÃO sai; "Turno N/M" e a próxima
 *    contam só as que saem, e a vez escondida vira `vezForaDaVista`;
 *  - nunca sai Agilidade, d20 nem marca de empate;
 *  - o texto do registro leva o nome que a tela dele mostra, nunca o de
 *    trabalho (`trocaDeNomes`); o do mestre e o do replay seguem como foram
 *    escritos;
 *  - a ficha disfarçada (`ehFichaDisfarcada`: vulto, ou colega com outro nome)
 *    sai como "outro", sem equipe, forma, retrato nem imagem da forma;
 *  - o lado da carta: "eu" (ficha dele), "aliado" (personagem de `aliados`) ou
 *    "outro" (NPC e jogador de outra equipe). Só "eu" e "aliado" levam o
 *    `personagemId` (abre o perfil) e o "caiu";
 *  - o estado não leva número de vida: HP/SP o jogador lê do personagem que
 *    já tem (o dele em `personagens`, o do aliado em `batalha.aliados`). Duas
 *    exceções, as duas só do lado dele: o invocado do bando e, desde a
 *    unificação do combate (10/11/2026), o NPC que luta do lado de um
 *    personagem dele (`vida` na carta). De quem luta contra ele, nunca;
 *  - `ladoNaLuta` (10/11/2026): o lado de cada ficha na luta, a regra que o
 *    host confere, como um número que só vale dentro do estado. O "lado" acima
 *    diz de quem é a ficha; este diz com quem ela luta (o NPC emprestado é
 *    "eu" e pode lutar do outro lado).
 *
 * F2 (seção 2.3 de docs/planos/batalha-one-piece-f2-plano.md), todos
 * opcionais (ausente = nada):
 *  - `acoes`: só com `minhaVez`, as ações da carta da vez ("Simples 0/1 ·
 *    Mov 2/4");
 *  - `meus`: recargas, usos, Overload, carga e armas SÓ dos personagens
 *    dele com carta na ordem — nunca de aliado, NPC ou outra equipe;
 *  - `reacoes`: os golpes esperando a reação de ficha DELE, com o dano que
 *    chega nela (ele precisa ver "quanto");
 *  - `golpes`: os golpes esperando reação cujo atacante e alvos estão TODOS
 *    na tela dele ("Esperando a reação de Ilo");
 *  - `contras` (Q6): os contra-ataques ganhos por ficha dele e não usados.
 *
 * Puro: sem store, sem rede.
 *
 * Fachada (Fase 3): os tipos, as cartas, o combate dele, os golpes e os
 * efeitos moram em `daVista/` e saem daqui. Importe de `vistaDoJogador.ts`,
 * como sempre.
 */

export function vistaParaJogador(cena: BatalhaEmTurnos, ctx: ContextoDoJogador): EstadoParaJogador {
  const { turnos } = cena
  const caidos = tokensCaidos(turnos, ctx.personagens, ctx.sistema)
  const cartas: CartaParaJogador[] = []
  // O id real de cada carta que sai → o id com que ela sai (o do bando com o dono fora da vista é outro).
  const idNoFio = new Map<string, string>()
  let bandosForaDaVista = 0
  const idForaDaVista = (): string => {
    bandosForaDaVista += 1
    return `${PREFIXO_DO_BANDO_FORA_DA_VISTA}${bandosForaDaVista}`
  }
  const lados = ladosNoRecorte(turnos, ctx)
  for (const carta of turnos.cartas) {
    if (cartas.length >= CARTAS_PARA_JOGADOR_MAX) break
    if (carta.bando !== undefined) {
      const doBando = bandoParaJogador(carta, turnos, ctx, idForaDaVista, lados)
      if (doBando !== null) {
        cartas.push(doBando)
        idNoFio.set(carta.id, doBando.id)
      }
      continue
    }
    const nome = ctx.tokensNoRecorte.get(carta.tokenId)
    if (nome === undefined) continue
    cartas.push(cartaParaJogador(carta, nome, ctx, caidos, turnos, cena.registro, lados))
    idNoFio.set(carta.id, carta.id)
  }
  // "Visível" = o que de fato sai (no recorte E dentro do teto): turno e próxima contam o mesmo que a faixa mostra.
  const visivel = (carta: CartaDaOrdem): boolean => idNoFio.has(carta.id)
  const daVez = cartaDaVez(turnos)
  const vezVisivel = daVez !== null && visivel(daVez)
  // L6 (LAD): a vez do PJ encantado por outro não é dele (o mestre comanda até o prazo; o host recusa o pedido, `podePedirAcao`).
  const daMinhaFicha = daVez !== null && ctx.meusTokens.has(daVez.tokenId)
  // Transformações (M4b, pendência 15): e a da ficha dele com a forma no controle do mestre ou do robô (D7; o host já recusa
  // o pedido dele pelo `podeAgir`). A faixa diz o mesmo "o mestre comanda".
  const vezDoMestre = daMinhaFicha && (comandadaPeloMestre(turnos.selos, daVez.tokenId, ctx.meusPersonagens) || (ctx.comMestre === true && formaNoControleDeOutro(daVez, ctx)))
  const minhaVez = daMinhaFicha && !vezDoMestre
  const proxima = proximaCarta(turnos, caidos, visivel)
  const disfarces = cartasDaLuta(cena).filter((carta) => ehDisfarce(carta, ctx))
  const personagensDisfarcados = new Set(disfarces.map((carta) => carta.personagemId))
  const nomes = trocaDeNomes(nomesDeTrabalho(cena, ctx), ctx.tokensNoRecorte)
  const npcs = new Set(ctx.personagens.filter((personagem) => personagem.tipo === 'npc').map((personagem) => personagem.id))
  // A linha que fala da FICHA (HP, SP) do aliado disfarçado não sai: só a de um aliado sai, e diria que ele é um.
  const personagensVisiveis = new Set([...ctx.meusPersonagens, ...ctx.aliados].filter((personagemId) => !personagensDisfarcados.has(personagemId)))
  const registro = registroParaJogador(cena.registro, {
    playerId: ctx.playerId,
    minhaVez,
    tokensNoRecorte: new Set(ctx.tokensNoRecorte.keys()),
    personagensVisiveis,
    npcs,
    nomes,
    disfarcadas: new Set(disfarces.map((carta) => carta.tokenId)),
    leitorDasVidas: leitorDasVidasDoJogador(turnos, ctx, personagensVisiveis, npcs),
  })
  const estado: EstadoParaJogador = {
    rodada: turnos.rodada,
    turno: turnoNoM(turnos, visivel),
    vez: vezVisivel ? (idNoFio.get(daVez.id) ?? null) : null,
    // A próxima é a da vez seguinte: igual à vez só quando ela é a única que joga.
    proxima: proxima !== null && proxima.id !== turnos.vez ? (idNoFio.get(proxima.id) ?? null) : null,
    minhaVez,
    vezForaDaVista: daVez !== null && !vezVisivel,
    cartas,
    registro,
    regras: cena.regras === null ? null : regrasParaOFio(cena.regras),
  }
  // L6e (g2): só com a carta da vez no recorte dele (a faixa diz de quem é a vez e que o mestre a comanda).
  if (vezDoMestre && vezVisivel) estado.vezDoMestre = true
  // F2: campo vazio não sai — o estado da F1 continua igual byte a byte (o host deduplica pelo JSON).
  if (minhaVez) estado.acoes = acoesParaJogador(cena, daVez, ctx)
  const comando = daVez === null ? null : comandoDoBando(turnos, daVez, ctx, idNoFio)
  if (comando !== null) estado.comando = comando
  const meus = meusNoCombate(cena, ctx, nomes)
  if (meus.length > 0) estado.meus = meus
  const golpes = turnos.golpes ?? []
  const reacoes = reacoesParaJogador(golpes, ctx, (tokenId) => turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null)
  if (reacoes.length > 0) estado.reacoes = reacoes
  const golpesVistos = golpesParaJogador(golpes, ctx)
  if (golpesVistos.length > 0) estado.golpes = golpesVistos
  const contras = contrasParaJogador(cena, ctx)
  if (contras.length > 0) estado.contras = contras
  // Conserto de 19/11: a vez dele espera o contra-ataque de outra ficha, ganho nesta vez.
  const segura = minhaVez ? contrasQueSeguramAVez(turnos).find((contra) => !fichaMinha(contra.tokenId, contra.personagemId, ctx)) : undefined
  if (segura !== undefined) estado.esperaContra = { tokenId: ctx.tokensNoRecorte.has(segura.tokenId) ? segura.tokenId : null }
  // F3: só x e y, campo a campo (nada mais que a cena guarde do Judge sai junto).
  if (cena.judge !== undefined) estado.judge = { x: cena.judge.x, y: cena.judge.y }
  // F3 (fatia T): as imagens de forma só das fichas cujas cartas saem.
  const aparencias = aparenciasParaJogador(turnos.cartas.filter(visivel), turnos, ctx)
  if (Object.keys(aparencias).length > 0) estado.aparencias = aparencias
  const retratos = retratosParaJogador(turnos.cartas.filter(visivel), ctx)
  if (Object.keys(retratos).length > 0) estado.retratos = retratos
  // L7 (MUR): as Muralhas de pé, para a mira dele contar a parede como o host conta.
  const muralhas = muralhasParaJogador(turnos.zonas)
  if (muralhas.length > 0) estado.muralhas = muralhas
  // L8 (ARM): só as armadilhas que ele pode ver (a regra de `armadilhaVistaPor`), no teto das Muralhas.
  const armadilhas = armadilhasVistas(turnos.zonas, (tokenId, personagemId) => fichaMinha(tokenId, personagemId, ctx))
    .slice(0, MURALHAS_PARA_JOGADOR_MAX)
    .map((armadilha) => ({ casas: armadilha.casas.filter((casa) => casa.col <= CASA_DA_MURALHA_MAX && casa.row <= CASA_DA_MURALHA_MAX).slice(0, CASAS_DA_MURALHA_MAX) }))
    .filter((armadilha) => armadilha.casas.length > 0)
  if (armadilhas.length > 0) estado.armadilhas = armadilhas
  // LC-2 (i) (o 23 e o E6): só as criadas que os selos das cartas que saem marcam (a do NPC fora da vista não sai);
  // LC-3c (g): e as que as fichas dele nomeiam (a bala dele, sem selo à vista).
  const condicoesCriadas = criadasDoRecorte(cartas, ctx)
  if (condicoesCriadas.length > 0) estado.condicoesCriadas = condicoesCriadas
  return estado
}

/**
 * De quem ele lê o HP antes e depois na linha do registro: a ficha dele e a de aliado que não é NPC, a mesma régua da
 * linha "ficha" (`linhaVisivel`). Do NPC nunca, nem do que ele controla; do aliado disfarçado também não. O nome é o da
 * ficha na tela dele, e a ficha que a tela dele não tem fica de fora.
 */
function leitorDasVidasDoJogador(turnos: TurnosDaCena, ctx: ContextoDoJogador, visiveis: ReadonlySet<string>, npcs: ReadonlySet<string>): LeitorDasVidas {
  return {
    recursos: recursosDaVida(ctx.sistema),
    nomeDe: (personagemId) => {
      if (!visiveis.has(personagemId) || npcs.has(personagemId)) return null
      for (const carta of turnos.cartas) {
        const naTela = carta.personagemId === personagemId && carta.bando === undefined ? ctx.tokensNoRecorte.get(carta.tokenId) : undefined
        if (naTela !== undefined) return naTela
      }
      return null
    },
  }
}

/** L7 (MUR): Muralhas no fio (o teto das zonas da batalha). */
export const MURALHAS_PARA_JOGADOR_MAX = ZONAS_MAX
/** L7 (MUR): casas de uma Muralha no fio (uma área de mesa não chega perto) e a maior coluna ou linha. */
export const CASAS_DA_MURALHA_MAX = 1024
export const CASA_DA_MURALHA_MAX = 10_000

/**
 * L7 (MUR): as Muralhas como vão ao jogador: só as casas e se barram a visão. A Muralha da batalha é de todos na luta
 * (o host já a conta como parede que ele conhece no passo dele). A casa fora do mapa (coluna ou linha negativa, na borda)
 * fica de fora: não é casa em que se pisa nem por onde se vê.
 */
function muralhasParaJogador(zonas: TurnosDaCena['zonas']): MuralhaDaZona[] {
  const naGrade = (casa: Casa): boolean => casa.col >= 0 && casa.row >= 0 && casa.col <= CASA_DA_MURALHA_MAX && casa.row <= CASA_DA_MURALHA_MAX
  return muralhasDasZonas(zonas)
    .slice(0, MURALHAS_PARA_JOGADOR_MAX)
    .map((muralha) => ({ casas: muralha.casas.filter(naGrade).slice(0, CASAS_DA_MURALHA_MAX).map((casa) => ({ col: casa.col, row: casa.row })), visao: muralha.visao }))
    .filter((muralha) => muralha.casas.length > 0)
}
