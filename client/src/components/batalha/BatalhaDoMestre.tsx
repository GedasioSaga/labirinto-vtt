import { contraParaOMenu } from '../../lib/batalha/foraDaVez'
import { useEffect, useMemo, useState } from 'react'
import { motivoDoConcentrar } from '../../lib/batalha/acoes'
import { ALVO_DA_REACAO, chaveDaVez, partesDoBonus, type AjudaPendente, type BonusDaBatalha, type ContraAtaque, type FormaPendente, type PedidoDeAcao, type SeloDaBatalha } from '../../lib/batalha/combate'
import { EscolhaDoAliado, PedidosDeAjuda, type AjudaNaTela } from './PedidosDeAjuda'
import { escolhaDaAjuda, type EscolhaDaAjuda } from '../../lib/batalha/requisitos/ajuda'
import { aliadosNaLuta, equipeDe, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { comOBonusDosAcumuladores } from '../../lib/batalha/acumuladorNaBatalha'
import { cartaoDoPedido, contextoDosRequisitos, vizinhosDaTela } from '../../lib/batalha/requisitos/montar'
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import { motivoDoEvoluir, portaoDoEvoluir } from '../../lib/batalha/escolhaEEvolucao'
import { nivelDoContador } from '../../lib/batalha/contador'
import type { PerguntaNaHora, RespostasDoPedido } from '../../lib/batalha/perguntaNaHora'
import type { ContextoDosRequisitos } from '../../lib/batalha/requisitos/contexto'
import { motivoDoPortao, motivoDosRequisitosNoMenu } from '../../lib/batalha/requisitos/portao'
import { medidoresDaFicha, perguntasDosRequisitos, reacoesComOBloqueio, reacoesComOsRequisitos } from './requisitosNoMenu'
import type { EvoluirNaTela } from './ListaDeTecnicas'
import { acoesDaCarta, sugestaoParaNpc } from '../../lib/batalha/golpe'
import { motivoDaInvocacao, quantosNoCampo } from '../../lib/batalha/invocacao'
import { fichasComAsMochilasDosBonecos } from '../../lib/batalha/municaoDaFicha'
import { custosDasFormasNaTela } from '../../lib/batalha/custoPorTurno'
import { lembreteDoSelo, motivoDoBloqueio, regrasDoSelo, saidasTiradas, travaDoToken } from '../../lib/batalha/condicoes'
import { soOMestreReage } from '../../lib/batalha/mecanicasAMao'
import { avisoDasReducoes, reducoesDoDanoNaCena } from '../../lib/batalha/reducaoDoDano'
import { reacoesParaOAlvo, reacoesPorPerto, reacoesSemAsSaidasTiradas } from '../../lib/batalha/reacaoComTecnica'
import { alvosDeMod, bonusDaReacao, selosDoToken, textoDoSelo, textoDoSeloComMods, textoDosMods } from '../../lib/batalha/selos'
import { aparenciaDaForma, formasNoMenu } from '../../lib/batalha/transformacao'
import { formasComODecidirDoMestre } from '../../lib/batalha/mecanica/formaDoMestre'
import { cartaDaVez, contrasQueSeguramAVez, tokensCaidos, type CartaDaOrdem, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { vidasDaCena } from '../../lib/vidaDaFicha'
import { equipesAtivas, mochilaMoraNaFicha, personagensAtivos, sistemaAtivo, useAdventureStore } from '../../stores/adventureStore'
import { efeitosDaCena, useBatalhaStore, type BatalhaDaCena } from '../../stores/batalhaStore'
import { useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { useMapStore } from '../../stores/mapStore'
import { sistemaPorId, useRpgStore } from '../../stores/rpgStore'
import { AcoesExtrasDialog } from './AcoesExtrasDialog'
import { AjustarDialog } from './AjustarDialog'
import { DarDanoDialog } from './DarDanoDialog'
import { EfeitosDaBatalha } from './EfeitosDaBatalha'
import { usePassarVezDoMestre } from './passarVezDoMestre'
import { recursosDaCarta } from './dadosDaFaixa'
import { invocacaoDaFicha, pedidoDeInvocacao } from './dadosDaInvocacao'
import { RECUSA_SEM_MOTIVO, armaPadraoNaBatalha, economiaEmTexto, golpesDeAtaque, golpesDeHabilidade, golpesDeItem, recargasNoMenu } from './dadosDoMenu'
import { InvocacoesPendentes, PainelDoBando, type PendenciaNaTela } from './InvocacoesDoMestre'
import { FormasPendentes } from './FormasDoMestre'
import { alvosDaOrdem, alvosDoDarDano, nomeDaFicha, pendenciasDeInvocacaoNaTela, saidasTiradasPelasRacas, soSeNoAlvoDoMestre, vezDoBandoNaTela, type MesaDoMestre } from './mesaDoMestre'
import { MenuDaVez, type InvocarNoMenu, type TelaInicialDoMenu } from './MenuDaVez'
import { useArmasDaMochilaDoMestre } from './armasDaMochilaDoMestre'
import { nomesNumerados } from './nomesNumerados'
import { pedidosDaVez, type PedidosDaVez } from './pedidosDaVez'
import { deixarParaDepois, useTravasDeixadas } from './travaDoPassar'
import './vezNoCentro.css'
import { consultaDoMestre, useMiraDoMestre } from './miraDoMestre'
import { PainelDaVezDoNpc } from './PainelDaVezDoNpc'
import { LembretesDaMarca, marcaNaTela, type MarcaNaTela } from './LembretesDaMarca'
import { LembretesDaPassiva, PassivasDaFicha, lembreteDaRegraNaTela, lembretesNaTela, passivasNaCena, recursosParaSair, type LembreteNaTela } from './PassivasDaBatalha'
import { ReacoesPendentes, type PendenteNaTela } from './ReacoesPendentes'
import { ReacaoNoCentro } from './ReacaoNoCentro'
import { useReacaoNoCentro } from './centroDaReacao'
import { SeloDialog } from './SeloDialog'

/**
 * A BATALHA DO MESTRE na aba Batalha (S2): lê a cena na store e liga o painel
 * da vez (o do NPC, ou "Vez de Lia" com as Ações extras e o Dar dano), as
 * reações pendentes e os diálogos do mestre (dar dano, ações extras, armas
 * desta batalha, F3: pôr, editar e tirar selo), que o menu da carta da faixa
 * também abre. Toda ação vai direto à `batalhaStore` (o host avisa os
 * jogadores). Tipos de habilidade F3: os lembretes e a lista Passivas do NPC
 * da vez moram no painel dele; os lembretes dos OUTROS NPCs (o gatilho bate
 * fora da vez deles: rodada, dano) ficam numa seção curta acima das reações.
 * Os das fichas dos jogadores são dos jogadores (a tela deles pergunta).
 */

const MESTRE = { tipo: 'mestre' } as const

/** O que o mestre abriu pelo menu da carta ou pelo painel. `seloId` null = pôr um selo novo. */
export type DialogoDoMestre =
  | { tipo: 'dano'; tokenId: string | null }
  | { tipo: 'extras'; cartaId: string }
  | { tipo: 'selo'; tokenId: string; seloId: string | null }
  /** R4 (lote de 01/11): o "Ajustar..." da carta. */
  | { tipo: 'ajustar'; tokenId: string; personagemId: string }

/** F3: os selos da ficha da vez, em botões (editar ou tirar), e "Pôr selo…". F2 dos tipos: a cor da natureza e os mods ("FOR +20"). */
function SelosDaVez({ turnos, tokenId, nome, sistema, onDialogo }: { turnos: TurnosDaCena; tokenId: string; nome: string; sistema: SistemaDeRpg | null; onDialogo: (dialogo: DialogoDoMestre) => void }) {
  const selos = selosDoToken(turnos.selos, tokenId)
  return (
    <div className="bt-selos-da-vez" role="group" aria-label={`Selos de ${nome}`}>
      {selos.map((selo) => {
        const mods = textoDosMods(selo.mods, sistema)
        // F2 (fatia A): o selo que só lembra o mestre (Ferido por prata) diz o quê no título e para o leitor de tela.
        const lembrete = lembreteDoSelo(selo)
        return (
          <button
            key={selo.id}
            type="button"
            className="bt-selo bt-selo--botao"
            data-natureza={selo.natureza === 'condicao' ? undefined : selo.natureza}
            title={lembrete === null ? undefined : `${selo.nome}: ${lembrete}`}
            aria-label={`${textoDoSeloComMods(selo, sistema)}${lembrete === null ? '' : ` (${lembrete})`}: editar ou tirar`}
            onClick={() => onDialogo({ tipo: 'selo', tokenId, seloId: selo.id })}
          >
            {textoDoSelo(selo)}
            {mods !== '' && <span className="bt-selo__mods">{mods}</span>}
          </button>
        )
      })}
      <button type="button" className="bt-botao bt-botao--p" onClick={() => onDialogo({ tipo: 'selo', tokenId, seloId: null })}>
        Pôr selo…
      </button>
    </div>
  )
}

/** C6: nenhuma forma esperando o mestre (a mesma lista vazia, para a fila não refazer a cada quadro). */
const SEM_FORMAS_PENDENTES: readonly FormaPendente[] = []
const SEM_AJUDAS: readonly AjudaPendente[] = []
/** REQUISITOS E: de quanto em quanto a tela do mestre (o host) confere o prazo dos pedidos de ajuda. */
const PRAZO_DA_VARREDURA_MS = 1_000

/** REQUISITOS E: o pedido de ajuda como o mestre vê: esperando = ele pode responder; o aviso só do pedido que ele fez. */
function ajudaNaTelaDoMestre(ajuda: AjudaPendente): AjudaNaTela[] {
  const esperando = ajuda.estado === 'esperando'
  if (!esperando && ajuda.autor.tipo !== 'mestre') return []
  // REQUISITOS J2: o pedido ao mestre ("Ana pede: ...") com Aprovar e Recusar e o prazo correndo (o do aliado).
  const aoMestre = ajuda.aoMestre === true
  const prazoS = aoMestre && ajuda.venceEm !== null ? Math.max(1, Math.round((ajuda.venceEm - ajuda.criadoEm) / 1000)) : null
  const item: AjudaNaTela = { id: ajuda.id, papel: esperando ? 'responde' : 'pede', frase: ajuda.frase, nomeDe: ajuda.nomeDe, nomePara: ajuda.nomePara, tecnica: ajuda.tecnica, estado: ajuda.estado, prazoS, ...(aoMestre ? { aoMestre: true } : { npc: true }) }
  if (ajuda.paga !== undefined) item.paga = ajuda.paga
  if (ajuda.motivo !== undefined) item.motivo = ajuda.motivo
  return [item]
}

/** A mesa do mapa: a leitura comum (`MesaDoMestre`, a mesma da Arena) com a cena inteira da store. */
interface Mesa extends MesaDoMestre {
  cena: BatalhaDaCena | undefined
}

function useMesa(sceneKey: string): Mesa {
  const cena = useBatalhaStore((state) => (Object.hasOwn(state.cenas, sceneKey) ? state.cenas[sceneKey] : undefined))
  const fichas = useMapStore((state) => state.map.tokens)
  const tamanhoDaCasa = useMapStore((state) => state.map.grid)
  const mapa = useMapStore((state) => state.map)
  const daAventura = useAdventureStore(personagensAtivos)
  const mochilaNaFicha = useAdventureStore(mochilaMoraNaFicha)
  // MUNIÇÃO: na aventura que não migrou a mochila, a mira conta a bala na mochila do boneco, a mesma que o tiro gasta (`mochilaDoBoneco`).
  const personagens = useMemo(() => (mochilaNaFicha ? daAventura : fichasComAsMochilasDosBonecos(daAventura, fichas)), [mochilaNaFicha, daAventura, fichas])
  const equipes = useAdventureStore(equipesAtivas)
  const sistemaId = useAdventureStore(sistemaAtivo)
  const biblioteca = useRpgStore((state) => state.biblioteca)
  const sistema = useMemo(() => sistemaPorId(biblioteca, sistemaId) ?? null, [biblioteca, sistemaId])
  const rotulos = useMemo(() => nomesNumerados(fichas.map((ficha) => ({ id: ficha.id, nome: ficha.name }))), [fichas])
  // LC-3 (nº 15): o catálogo do mestre, o mesmo que a batalha lê (`mesaDaAventura.condicoesCriadas`).
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  return { cena, fichas, tamanhoDaCasa, mapa, personagens, equipes, sistema, rotulos, criadas }
}

/** A mesa da cena lida AGORA, fora do React: a mesma do `useMesa`, para a mesa da batalha (`batalhaJanela/espelhoOP.ts`). */
export type MesaDaCena = Mesa
export function mesaAgora(sceneKey: string): Mesa {
  const batalha = useBatalhaStore.getState()
  const cena = Object.hasOwn(batalha.cenas, sceneKey) ? batalha.cenas[sceneKey] : undefined
  const { map } = useMapStore.getState()
  const aventura = useAdventureStore.getState()
  const daAventura = personagensAtivos(aventura)
  const personagens = mochilaMoraNaFicha(aventura) ? daAventura : fichasComAsMochilasDosBonecos(daAventura, map.tokens)
  const sistema = sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(aventura)) ?? null
  const rotulos = nomesNumerados(map.tokens.map((ficha) => ({ id: ficha.id, nome: ficha.name })))
  return { cena, fichas: map.tokens, tamanhoDaCasa: map.grid, mapa: map, personagens, equipes: equipesAtivas(aventura), sistema, rotulos, criadas: useCondicoesPropriasStore.getState().catalogo }
}

/** Ficha que o mestre move: sem personagem, ou de personagem NPC. */
export function ehDoMestre(personagemId: string | null, personagens: readonly Personagem[]): boolean {
  if (personagemId === null) return true
  return personagens.find((personagem) => personagem.id === personagemId)?.tipo === 'npc'
}

/**
 * U4: os pedidos do mestre nesta cena saem da função única (`pedidosDaVez`),
 * a mesma da Arena, com nenhum desligado (o mapa tem onde pôr o invocado). A
 * ordem das cartas e o Passar a vez com a vez assentada (`usePassarVezDoMestre`)
 * seguem onde estavam.
 */
function usePedidosDoMestre(sceneKey: string): PedidosDaVez {
  return useMemo(() => pedidosDaVez(useBatalhaStore, sceneKey, MESTRE), [sceneKey])
}

/** Invocação F3: o Invocar do NPC da vez, com a regra da store (`motivoDaInvocacao`). */
function invocarDoNpc(invocar: NonNullable<PedidosDaVez['invocar']>, personagem: Personagem, sistema: SistemaDeRpg | null, turnos: TurnosDaCena, carta: CartaDaOrdem, acoes: ReturnType<typeof acoesDaCarta>): InvocarNoMenu {
  return {
    leitura: (cartaoId) => {
      const lida = invocacaoDaFicha(personagem, sistema, cartaoId)
      return lida === null ? null : { opcoes: lida.opcoes, imagem: lida.imagem }
    },
    contar: (cartaoId, opcao) => quantosNoCampo(turnos, personagem.id, cartaoId, opcao.chave),
    motivo: (cartaoId) => (opcao, custo, acao) => motivoDaInvocacao({ personagem, sistema, turnos, acoes }, pedidoDeInvocacao(carta.tokenId, cartaoId, opcao.chave, custo, acao)),
    onInvocar: (cartaoId, opcao, custo, acao) => invocar(pedidoDeInvocacao(carta.tokenId, cartaoId, opcao, custo, acao)),
    esperando: [],
  }
}

/** S4: com a trava (Atordoado, Paralisado), cada golpe apaga com o motivo dela; `null` = a lista como veio. */
function comATrava<T extends { motivo: string | null }>(lista: T[], trava: string | null): T[] {
  return trava === null ? lista : lista.map((item) => ({ ...item, motivo: trava }))
}

/** Linha 6 da fila do laboratório: os selos da ficha, com a regra congelada, para o menu do mestre apagar a técnica como o host. */
function selosDaFicha(turnos: TurnosDaCena, tokenId: string): SeloDaBatalha[] {
  return (turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId)
}

/**
 * O bônus da batalha de quem age no menu do mestre, num lugar só para o menu da vez e o contra-ataque (bloco 19, linha 9
 * da fila do laboratório: antes os menus de contra somavam só os selos). Tipos de habilidade F2: os selos do NPC somam na
 * conta. L4 (SOS 1 e 9b-SOS (e)): e o Muda atributo das passivas com "Enquanto" que valem agora, com o combate, os selos e
 * a ordem (`bonusDaBatalhaNaCena`, a leitura do host). REQUISITOS C: e o ganho dos acumuladores (a conta de
 * `bonusDeQuemAge`, que o host faz no golpe).
 */
function bonusDoMenuDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null): BonusDaBatalha | undefined {
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  return comOBonusDosAcumuladores(bonusDaBatalhaNaCena(turnos, carta.tokenId, personagem, mesa.sistema), personagem, combate)
}

/**
 * Pedido de 09/11/2026 (item 5): os golpes e as formas da vez do NPC, lidos
 * num lugar só, para a aba Batalha e o menu do centro (`VezDoNpcNoCentro`)
 * mostrarem o mesmo.
 */
export function golpesDaVezDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, acoes: ReturnType<typeof acoesDaCarta>) {
  const { sistema } = mesa
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  // Construtor C8: a arma padrão da ficha entra no "Dano da arma" das técnicas (sem padrão, a 1ª levada).
  const arma = armaPadraoNaBatalha(personagem, combate)
  const bonus = bonusDoMenuDoNpc(mesa, turnos, carta, personagem)
  // Conserto das fichas F1 (S4): Atordoado ou Paralisado só passa a vez; tudo apaga com o motivo, menos o Encerrar.
  const trava = travaDoToken(turnos.selos, carta.tokenId)
  // REQUISITOS C e G: o mestre vê tudo: o que falta apaga com o motivo, e ele usa mesmo assim (a leitura da tira).
  const requisitos = retratoDoMestre(mesa, turnos, carta, personagem)
  // Linha 6 da fila do laboratório (o bloqueio de quem age): os selos dele com a regra congelada (a criada também) apagam a técnica como o host.
  const selosDele = selosDaFicha(turnos, carta.tokenId)
  const habilidades = comATrava(personagem !== null && sistema !== null ? golpesDeHabilidade(personagem, sistema, combate, acoes, arma, bonus, requisitos, selosDele) : [], trava)
  const armas = comATrava(golpesDeAtaque(personagem, sistema, combate, acoes, bonus, requisitos, mesa.criadas), trava)
  // Fase 8: os itens com efeito da mochila da ficha do NPC (NPC sem ficha não tem mochila: o mestre usa Dar dano).
  const itens = comATrava(personagem !== null && sistema !== null ? golpesDeItem(personagem, sistema, combate, acoes, bonus, requisitos, selosDele) : [], trava)
  // F3: as formas do NPC (a tira Transformação). C6: a forma em que o mestre decide os números não mostra prévia; a que já espera fica apagada.
  const esperando = (turnos.formasPendentes ?? []).filter((pendente) => pendente.personagemId === personagem?.id)
  const formas = (personagem !== null && sistema !== null ? formasComODecidirDoMestre(formasNoMenu(personagem, sistema, acoes, combate, requisitos), esperando) : []).map((forma) => (trava === null ? forma : { ...forma, motivo: trava, motivoDosUsos: trava }))
  return { trava, habilidades, armas, formas, itens }
}

/**
 * Bloco 19 (linha 9 da fila do laboratório, os menus de contra): as ações do NPC que contra-ataca, fora da vez (sem a
 * ação da vez: `acoes` null), com a trava dele, num lugar só para o contra no centro, o contra que o NPC da vez guarda e
 * o contra pela Mesa da janela (`espelhoOP.ts`).
 */
export function golpesDoContraDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null) {
  const { sistema } = mesa
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  const arma = armaPadraoNaBatalha(personagem, combate)
  // O bônus do menu da vez: os selos, o Muda atributo das passivas (com a ordem) e os acumuladores.
  const bonus = bonusDoMenuDoNpc(mesa, turnos, carta, personagem)
  const trava = travaDoToken(turnos.selos, carta.tokenId)
  const habilidades = comATrava(personagem !== null && sistema !== null ? golpesDeHabilidade(personagem, sistema, combate, null, arma, bonus, undefined, selosDaFicha(turnos, carta.tokenId)) : [], trava)
  const armas = comATrava(golpesDeAtaque(personagem, sistema, combate, null, bonus, undefined, mesa.criadas), trava)
  return { armas, habilidades }
}

/** REQUISITOS G: o retrato de quem age como o mestre o vê (tudo), para o menu, a mira e o Evoluir. */
function retratoDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null): ContextoDosRequisitos | undefined {
  const { sistema } = mesa
  if (personagem === null || sistema === null) return undefined
  return contextoDosRequisitos({ personagem, sistema, tokenId: carta.tokenId, cartaId: carta.id, turnos, personagens: mesa.personagens, personagemDoToken: (tokenId) => turnos.cartas.find((daOrdem) => daOrdem.tokenId === tokenId)?.personagemId, visao: 'tudo', autorEhMestre: true })
}

/**
 * REQUISITOS E e G: a quem o NPC pode pedir ajuda (os do lado dele na luta, a mesma regra do host), com as
 * respostas da mira (o "Um destes" escolhido pode ser o da ajuda). `null` = não pede ajuda.
 */
function escolhaDaAjudaDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, cartaoId: string, para: 'usar' | 'evoluir', respostas?: RespostasDoPedido): EscolhaDaAjuda | null {
  const { sistema, equipes, personagens } = mesa
  const ctx = retratoDoMestre(mesa, turnos, carta, personagem)
  if (personagem === null || sistema === null || ctx === undefined) return null
  const cartao = cartaoDoPedido(personagem, cartaoId)
  if (cartao === undefined) return null
  const lados = aliadosNaLuta(carta.personagemId, turnos.cartas.map((daOrdem) => daOrdem.personagemId), { equipes, personagens, invocados: quemLutaPeloDono(turnos) })
  const doLado = turnos.cartas.flatMap((daOrdem) => {
    const ficha = daOrdem.tokenId === carta.tokenId || daOrdem.personagemId === null || !lados.has(daOrdem.personagemId) ? undefined : personagens.find((candidata) => candidata.id === daOrdem.personagemId)
    return ficha === undefined ? [] : [{ tokenId: daOrdem.tokenId, personagem: ficha }]
  })
  return escolhaDaAjuda(cartao.requisitos, para, { ...ctx, aliados: { ...vizinhosDaTela(doLado, sistema), completa: true } }, respostas)
}

/** A escolha do aliado aberta antes de o pedido ir (técnica, arma ou Evoluir). */
type EscolhendoAjuda = { escolha: EscolhaDaAjuda; mandar: (ajudaDe: string) => boolean }

/**
 * REQUISITOS G: o Evoluir do mestre (no menu do centro e no painel da aba): evolui sempre, fora da vez
 * também; o pedido ao aliado não apaga o botão (a escolha de quem ajuda vem depois, como na técnica); o
 * "Um destes" e a caixa perguntam no próprio Evoluir; o que falta dos requisitos dá o "Evoluir mesmo assim".
 */
function evoluirDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, pedidos: PedidosDaVez, escolher: (escolhendo: EscolhendoAjuda) => void): EvoluirNaTela {
  const { sistema, personagens } = mesa
  const ctx = retratoDoMestre(mesa, turnos, carta, personagem)
  const requisitosDe = (cartaoId: string): unknown => (personagem === null ? undefined : cartaoDoPedido(personagem, cartaoId)?.requisitos)
  return {
    motivo: (cartaoId, custo, respostas) => {
      const daEvolucao = { personagem, sistema, turnos, soNaVez: false, personagens, autorEhMestre: true }
      const pedido = { tipo: 'evoluir' as const, tokenId: carta.tokenId, cartaoId, custo, ...(respostas === undefined ? {} : { respostas }) }
      const motivo = motivoDoEvoluir(daEvolucao, pedido)
      if (motivo === null) return null
      // O pedido ao aliado (a escolha vem depois) e o teste (o host rola) não apagam o botão: são do caminho, não do que falta.
      const portao = portaoDoEvoluir(daEvolucao, pedido)
      return (portao.tipo === 'perguntaAoAliado' || portao.tipo === 'teste') && motivoDoPortao(portao) === motivo ? null : motivo
    },
    onEvoluir: (cartaoId, custo, extra) => {
      const pedido = { tipo: 'evoluir' as const, tokenId: carta.tokenId, cartaoId, custo, ...(extra ?? {}) }
      const escolha = extra?.forcarRequisitos === true ? null : escolhaDaAjudaDoNpc(mesa, turnos, carta, personagem, cartaoId, 'evoluir', extra?.respostas)
      if (escolha === null) return pedidos.evoluir(pedido)
      escolher({ escolha, mandar: (ajudaDe) => pedidos.evoluir({ ...pedido, ajudaDe }) })
      return true
    },
    faltaDosRequisitos: (cartaoId) => motivoDosRequisitosNoMenu(requisitosDe(cartaoId), 'evoluir', ctx),
    perguntas: (cartaoId, respostas): readonly PerguntaNaHora[] => (ctx === undefined ? [] : perguntasDosRequisitos(requisitosDe(cartaoId), 'evoluir', ctx, respostas)),
  }
}

/** REQUISITOS G: os medidores da ficha da vez no topo do menu ("POLARIDADE 1/3"); sem ficha = nenhum. */
function medidoresDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null) {
  const { sistema } = mesa
  if (personagem === null || sistema === null) return undefined
  return medidoresDaFicha(personagem, sistema, turnos.combate?.[personagem.id], (cartaoId) => nivelDoContador(turnos, carta.tokenId, cartaoId), turnos.rodada)
}

/** O "clicar na ficha escolhe o alvo" do menu do centro. Fora do componente: o efeito do `MenuDaVez` depende da identidade dela. */
function mirarNoMapaDoMestre(mirando: boolean): void {
  useMiraDoMestre.getState().mirar(mirando)
}

/** A sugestão do app para a vez do NPC, na forma que o menu e o painel leem: a chave do golpe e o alvo. */
export function sugestaoNaTela(sugestao: ReturnType<typeof sugestaoParaNpc> | null): { chave: string | null; alvoTokenId: string | null } {
  if (sugestao === null) return { chave: null, alvoTokenId: null }
  return { chave: sugestao.cartaoId !== null ? `tecnica:${sugestao.cartaoId}` : sugestao.armaId !== null ? `arma:${sugestao.armaId}` : null, alvoTokenId: sugestao.alvoTokenId }
}

/**
 * Pedido de 09/11/2026 (item 5): a vez do NPC no MENU DO CENTRO, o mesmo do
 * jogador (`MenuDaVez`: as tiras, a lista de técnicas, a mira, teclado e
 * mouse), sobre o mapa do mestre (`App.tsx`, junto do `EfeitosDoMestre`). A
 * aba Batalha fica com o que é só do mestre: ordem, selos, lembretes, Dar
 * dano, Ações extras, Encerrar. A vez do bando (os invocados) segue na aba.
 */
export function VezDoNpcNoCentro({ sceneKey, telaInicial }: { sceneKey: string; telaInicial?: TelaInicialDoMenu }) {
  const mesa = useMesa(sceneKey)
  const pedidos = usePedidosDoMestre(sceneKey)
  const alvoDoMapa = useMiraDoMestre((state) => state.alvo)
  const { cena, personagens } = mesa
  const turnos = cena?.turnos
  const passarAVez = usePassarVezDoMestre(sceneKey, turnos)
  // Pedido de 10/11: a carta REAÇÃO no centro vem na frente (não trava a vez: ela passa e o golpe espera a virada); o
  // menu (e a mira) esperam atrás, com o estado.
  const atrasDaReacao = useReacaoNoCentro((state) => state.naFrente)
  // Conserto de 19/11: o "Seguir sem esperar" do mestre (o jogador que contra-atacou sumiu); o contra fica guardado com ele.
  // Mora em `travaDoPassar`: o mesmo da mesa, do painel e da faixa, e o Passar a vez daqui volta a valer.
  const deixadas = useTravasDeixadas()
  if (cena === undefined || turnos === undefined) return null
  const carta = cartaDaVez(turnos)
  const vezDoNpc = carta !== null && carta.bando === undefined && ehDoMestre(carta.personagemId, personagens)
  // Conserto de 19/11/2026 ("acertou o contra-ataque e nada acontece"): o contra-ataque ganho NESTA vez passa a escolha a
  // quem contra-atacou. NPC: o menu do contra-ataque abre aqui, no meio; jogador: a escolha é na tela dele, e o mestre
  // espera. A vez do NPC fica montada atrás (com o que estava aberto) e volta igual quando o contra sai.
  const seguram = contrasQueSeguramAVez(turnos)
  const contraDoNpc = seguram.find((contra) => ehDoMestre(contra.personagemId, personagens) && turnos.cartas.some((candidata) => candidata.tokenId === contra.tokenId && candidata.bando === undefined))
  const contraDeJogador = seguram.find((contra) => !ehDoMestre(contra.personagemId, personagens) && !deixadas.has(`contra:${contra.golpeId}`))
  const atrasDoContra = contraDoNpc !== undefined || contraDeJogador !== undefined
  return (
    <>
      {vezDoNpc && carta !== null && (
        <MenuDaVezDoNpc mesa={mesa} pedidos={pedidos} turnos={turnos} carta={carta} alvoDoMapa={alvoDoMapa} passarAVez={passarAVez} atras={atrasDaReacao || atrasDoContra} telaInicial={telaInicial} />
      )}
      {contraDoNpc !== undefined && <ContraDoNpcNoCentro mesa={mesa} pedidos={pedidos} turnos={turnos} contra={contraDoNpc} alvoDoMapa={alvoDoMapa} atras={atrasDaReacao} />}
      {vezDoNpc && contraDoNpc === undefined && contraDeJogador !== undefined && (
        <div className="bt-centro-do-mestre" data-contra="sim" data-atras={atrasDaReacao ? 'sim' : undefined} inert={atrasDaReacao}>
          <div className="bt-espera-do-contra" role="status">
            <p className="bt-vez__espera">
              <span className="bt-vez__espera-ponto" aria-hidden="true" />
              {nomeDaFicha(mesa, contraDeJogador.tokenId)} contra-atacou: a escolha do golpe é na tela do jogador. Depois a vez volta para {nomeDaFicha(mesa, carta.tokenId, carta)}.
            </p>
            <button type="button" className="bt-botao bt-botao--p" onClick={() => deixarParaDepois([`contra:${contraDeJogador.golpeId}`])}>
              Seguir sem esperar
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/**
 * Conserto de 19/11/2026: o contra-ataque do NPC (Q6) no MEIO do mapa do mestre, o mesmo `MenuDaVez` do jogador fora
 * da vez: Atacar, Habilidade ou Mover, sem gastar a vez, com quem atacou já marcado na mira. O golpe resolve como um
 * golpe comum (custo da técnica, reação do alvo); usado, a vez volta para quem atacou primeiro.
 */
function ContraDoNpcNoCentro({ mesa, pedidos, turnos, contra, alvoDoMapa, atras }: { mesa: Mesa; pedidos: PedidosDaVez; turnos: TurnosDaCena; contra: ContraAtaque; alvoDoMapa: { tokenId: string; seq: number } | null; atras: boolean }) {
  const carta = turnos.cartas.find((candidata) => candidata.tokenId === contra.tokenId && candidata.bando === undefined)
  if (carta === undefined) return null
  const { personagens } = mesa
  const personagem = carta.personagemId === null ? null : (personagens.find((candidato) => candidato.id === carta.personagemId) ?? null)
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  const trava = travaDoToken(turnos.selos, carta.tokenId)
  // Fora da vez: a ação da vez não conta (`acoes` null), como no contra-ataque do jogador.
  const { armas, habilidades } = golpesDoContraDoNpc(mesa, turnos, carta, personagem)
  return (
    <div className="bt-centro-do-mestre" data-contra="sim" data-limite-da-leitura data-atras={atras ? 'sim' : undefined} inert={atras}>
      <MenuDaVez
        atras={atras}
        key={`contra:${contra.golpeId}`}
        quem={nomeDaFicha(mesa, carta.tokenId, carta)}
        acoes={null}
        carga={combate?.carga ?? 0}
        motivoDoConcentrar="Fora da vez"
        armas={armas}
        habilidades={habilidades}
        golpesDoContra={{ armas, habilidades }}
        alvos={alvosDaOrdem(mesa, turnos.cartas, carta)}
        contras={[contraParaOMenu(contra, nomeDaFicha(mesa, contra.atacanteTokenId))]}
        avisoDaRecusa={RECUSA_SEM_MOTIVO}
        motivoDaRecusa={(pedido) => pedidos.motivoDoAgir(null, pedido)}
        doMestre
        // L3 (FORA): a ação da técnica ("Comando: Ataque!") veio de quem a usou, não de quem bateu: sem alvo sugerido.
        // L7 (PER): o ataque de oportunidade sugere quem fugiu de perto.
        sugestao={{ chave: null, alvoTokenId: contra.oportunidade ?? (contra.origem === undefined ? contra.atacanteTokenId : null) }}
        onAgir={(pedido) => pedidos.agir(null, pedido)}
        alvoDoMapa={alvoDoMapa}
        onMirando={mirarNoMapaDoMestre}
        consulta={consultaDoMestre}
        personagemId={carta.personagemId}
        travado={trava}
      />
    </div>
  )
}

/** O menu da vez do NPC no centro (pedido de 09/11, item 5). `atras` = a carta REAÇÃO ou um contra-ataque na frente. */
function MenuDaVezDoNpc({
  mesa,
  pedidos,
  turnos,
  carta,
  alvoDoMapa,
  passarAVez,
  atras,
  telaInicial,
}: {
  mesa: Mesa
  pedidos: PedidosDaVez
  turnos: TurnosDaCena
  carta: CartaDaOrdem
  alvoDoMapa: { tokenId: string; seq: number } | null
  passarAVez: () => boolean
  atras: boolean
  /** 26/11/2026: a mesa reduzida abre o menu já na Transformação, nas Passivas ou nos Itens. Ausente = as tiras. */
  telaInicial?: TelaInicialDoMenu
}) {
  const { personagens, sistema, equipes } = mesa
  const cena = mesa.cena
  // REQUISITOS E: a técnica do NPC que pede ajuda abre a escolha do aliado antes de ir (o mesmo do jogador). Antes do `return`: é hook.
  const [escolhendo, setEscolhendo] = useState<EscolhendoAjuda | null>(null)
  const { personagemId, tokenId } = carta
  const personagem = personagemId === null ? null : (personagens.find((candidato) => candidato.id === personagemId) ?? null)
  // Pendência do rework de itens (26/11/2026): Guardar / Equipar no pé do Atacar. Hook: antes do `return`.
  const armasDaMochila = useArmasDaMochilaDoMestre(personagem)
  if (cena === undefined) return null
  const acoes = acoesDaCarta({ turnos, carta, personagem, sistema, regras: cena.regras })
  const combate = personagemId === null ? undefined : turnos.combate?.[personagemId]
  const carga = combate?.carga ?? 0
  const vez = { cartaId: carta.id, rodada: turnos.rodada }
  const { trava, habilidades, armas, formas, itens } = golpesDaVezDoNpc(mesa, turnos, carta, personagem, acoes)
  const passivas = passivasNaCena(personagem, sistema, turnos, tokenId)
  // Achado 6: a sugestão do app chega ao menu do centro (a marca na tira e o alvo já marcado na mira).
  const sugestao = personagem === null ? null : sugestaoParaNpc(personagem, cena, { personagens, sistema, equipes, caidos: tokensCaidos(turnos.cartas, personagens, sistema) })
  // Conserto de 19/11: o contra-ataque que o próprio NPC da vez guarda entra no menu dele ("Contra-ataque · Guardado"), como no jogador.
  const guardados = (turnos.contras ?? []).filter((contra) => contra.tokenId === tokenId)
  const golpesDoContra = guardados.length === 0 ? undefined : golpesDoContraDoNpc(mesa, turnos, carta, personagem)
  // O mestre vê tudo: os aliados do NPC são os do lado dele na luta (a mesma regra do host).
  // REQUISITOS G: o "Usar mesmo assim" não pede ajuda (o host pula o que falta); com o "Um destes", a opção escolhida manda.
  const agirOuEscolher = (pedido: PedidoDeAcao): boolean => {
    if ((pedido.tipo === 'habilidade' || pedido.tipo === 'atacar') && pedido.ajudaDe === undefined && pedido.forcarRequisitos !== true) {
      const cartaoId = pedido.tipo === 'habilidade' ? pedido.cartaoId : pedido.armaId
      const escolha = cartaoId === null ? null : escolhaDaAjudaDoNpc(mesa, turnos, carta, personagem, cartaoId, 'usar', pedido.respostas)
      if (escolha !== null) {
        setEscolhendo({ escolha, mandar: (ajudaDe) => pedidos.agir(vez, { ...pedido, ajudaDe }) })
        return true
      }
    }
    return pedidos.agir(vez, pedido)
  }
  return (
    <div className="bt-centro-do-mestre" data-limite-da-leitura data-atras={atras ? 'sim' : undefined} inert={atras}>
      {escolhendo !== null && (
        <EscolhaDoAliado
          escolha={escolhendo.escolha}
          onPedir={(ajudaDe) => {
            const saiu = escolhendo.mandar(ajudaDe)
            if (saiu) setEscolhendo(null)
            return saiu
          }}
          onCancelar={() => setEscolhendo(null)}
        />
      )}
      <MenuDaVez
        atras={atras}
        key={`${carta.id}:${turnos.rodada}`}
        quem={nomeDaFicha(mesa, tokenId, carta)}
        acoes={acoes}
        carga={carga}
        motivoDoConcentrar={trava ?? motivoDoConcentrar(combate, acoes, chaveDaVez(turnos.rodada, carta.id))}
        armas={armas}
        armasDaMochila={armasDaMochila}
        // Itens refeitos, E6a: o Recarregar / Trocar bala da carta da vez (o NPC, ou o jogador que o mestre conduz).
        recargas={{ armas: recargasNoMenu(personagem, acoes, combate), onRecarregar: (armaId, balaId) => pedidos.recarregar(vez, armaId, balaId) }}
        habilidades={habilidades}
        itens={itens}
        contras={guardados.length === 0 ? undefined : guardados.map((contra) => contraParaOMenu(contra, nomeDaFicha(mesa, contra.atacanteTokenId)))}
        golpesDoContra={golpesDoContra}
        alvos={alvosDaOrdem(mesa, turnos.cartas, carta)}
        avisoDaRecusa={RECUSA_SEM_MOTIVO}
        // Conserto de 09/11 (a Bolha): toda recusa da regra chega ao mestre com o motivo dela.
        motivoDaRecusa={(pedido) => pedidos.motivoDoAgir(vez, pedido)}
        doMestre
        sugestao={sugestaoNaTela(sugestao)}
        onAgir={agirOuEscolher}
        onZerarCarga={personagemId === null || carga === 0 ? undefined : () => pedidos.zerarCarga(personagemId)}
        onEncerrar={passarAVez}
        alvoDoMapa={alvoDoMapa}
        onMirando={mirarNoMapaDoMestre}
        consulta={consultaDoMestre}
        formas={formas}
        personagemId={personagemId}
        passivas={passivas.length === 0 ? undefined : { itens: passivas, tokenId, sistema, onPedir: pedidos.passiva }}
        // Tipos de habilidade F4: o mestre evolui sempre (fora da vez também); a regra é a da store.
        evoluir={evoluirDoMestre(mesa, turnos, carta, personagem, pedidos, setEscolhendo)}
        medidores={medidoresDoMestre(mesa, turnos, carta, personagem)}
        invocacao={personagem === null || pedidos.invocar === undefined ? undefined : invocarDoNpc(pedidos.invocar, personagem, sistema, turnos, carta, acoes)}
        travado={trava}
        telaInicial={telaInicial}
      />
    </div>
  )
}

/** Tipos de habilidade F3: os lembretes dos NPCs fora do `exceto` (o da vez, que os vê no painel), com o nome de cada um. */
/**
 * REQUISITOS E (§7.2): o mestre vê todos os pedidos de ajuda e responde por qualquer um (o NPC aliado
 * só ele); os avisos dos pedidos que ELE fez (pelo NPC) também. A tela do mestre é o host: ela varre o
 * prazo a cada segundo enquanto algum pedido espera.
 */
function AjudasDoMestre({ pedidos, turnos }: { pedidos: PedidosDaVez; turnos: TurnosDaCena }) {
  const lista = turnos.pedidosDeAjuda ?? SEM_AJUDAS
  const algumEspera = lista.some((ajuda) => ajuda.estado === 'esperando' || ajuda.fechadoEm !== undefined)
  useEffect(() => {
    if (!algumEspera) return undefined
    const relogio = setInterval(() => pedidos.vencerAjudas(Date.now()), PRAZO_DA_VARREDURA_MS)
    return () => clearInterval(relogio)
  }, [algumEspera, pedidos])
  const itens = useMemo(() => lista.flatMap((ajuda): AjudaNaTela[] => ajudaNaTelaDoMestre(ajuda)), [lista])
  if (itens.length === 0) return null
  return (
    <section className="bt-secao" aria-label="Pedidos de ajuda">
      <h3 className="bt-secao__titulo">Pedidos de ajuda</h3>
      <PedidosDeAjuda itens={itens} onPedir={pedidos.ajuda} />
    </section>
  )
}

function LembretesDosNpcs({ pedidos, mesa, turnos, exceto }: { pedidos: PedidosDaVez; mesa: Mesa; turnos: TurnosDaCena; exceto: string | null }) {
  const itens: LembreteNaTela[] = []
  for (const [personagemId, combate] of Object.entries(turnos.combate ?? {})) {
    if (personagemId === exceto || (combate.lembretes ?? []).length === 0) continue
    const personagem = mesa.personagens.find((candidato) => candidato.id === personagemId)
    const carta = turnos.cartas.find((candidata) => candidata.personagemId === personagemId)
    if (personagem === undefined || carta === undefined) continue
    // Conserto das fichas F1 (S4): o Sangramento do jogador quem aplica é o mestre (o jogador só vê o aviso).
    if (personagem.tipo !== 'npc') {
      for (const lembrete of combate.lembretes ?? []) {
        const daRegra = lembreteDaRegraNaTela(lembrete, nomeDaFicha(mesa, lembrete.tokenId), turnos.selos)
        if (daRegra?.regra === 'sangramento') itens.push(daRegra)
      }
      continue
    }
    const passivas = passivasNaCena(personagem, mesa.sistema, turnos, carta.tokenId)
    itens.push(...lembretesNaTela(combate.lembretes, passivas, alvosDaOrdem(mesa, turnos.cartas, carta), nomeDaFicha(mesa, carta.tokenId, carta), custosDasFormasNaTela(personagem, mesa.sistema), turnos.selos, undefined, recursosParaSair(personagem, mesa.sistema)))
  }
  // R1 (lote de 01/11): a marca de atirador NPC. F2 (fatia E, resposta do Vincent): também a do jogador, que o mestre
  // pode responder por ele (quando o jogador não está); o jogador segue respondendo na tela dele.
  const marcas: MarcaNaTela[] = []
  for (const lembrete of turnos.lembretesDaMarca ?? []) {
    const personagem = mesa.personagens.find((candidato) => candidato.id === lembrete.personagemId)
    if (personagem === undefined) continue
    // Bloco 19 (linha 9): o modificador automático do teste com o bônus que o host rola (`bonusDaBatalhaNaCena`, as passivas).
    const item = marcaNaTela(lembrete, personagem, mesa.sistema, (tokenId) => nomeDaFicha(mesa, tokenId), bonusDaBatalhaNaCena(turnos, lembrete.tokenId, personagem, mesa.sistema), nomeDaFicha(mesa, lembrete.tokenId))
    if (item !== null) marcas.push(item)
  }
  if (itens.length === 0 && marcas.length === 0) return null
  return (
    <section className="bt-secao" aria-label="Lembretes das passivas dos NPCs e das marcas">
      <h3 className="bt-secao__titulo">Passivas dos NPCs e marcas</h3>
      {marcas.length > 0 && <LembretesDaMarca itens={marcas} onResponder={pedidos.marcar} className="bt-lembretes--npc" />}
      {itens.length > 0 && <LembretesDaPassiva itens={itens} sistema={mesa.sistema} aplicarLivre onPedir={pedidos.passiva} className="bt-lembretes--npc" />}
    </section>
  )
}

/**
 * Os golpes esperando reação na cena, na ordem do registro (golpe a golpe, alvo a alvo): a lista da aba Batalha e
 * a carta do centro (`ReacaoDoMestreNoCentro`) leem a mesma.
 */
function usePendentesDoMestre(mesa: Mesa): PendenteNaTela[] {
  const { personagens, sistema } = mesa
  const turnos = mesa.cena?.turnos
  return useMemo<PendenteNaTela[]>(() => {
    if (turnos === undefined) return []
    const itens: PendenteNaTela[] = []
    for (const golpe of turnos.golpes ?? []) {
      for (const alvo of golpe.alvos) {
        if (alvo.danoFinal !== undefined || !alvo.podeReagir) continue
        const item: PendenteNaTela = {
          golpeId: golpe.id,
          tokenId: alvo.tokenId,
          alvo: nomeDaFicha(mesa, alvo.tokenId),
          atacante: nomeDaFicha(mesa, golpe.atacanteTokenId),
          nome: golpe.nome,
          dano: alvo.dano,
          perfurante: golpe.perfurante,
          doMestre: ehDoMestre(alvo.personagemId, personagens),
        }
        if (golpe.perfuracao !== undefined) item.perfuracao = golpe.perfuracao
        if (golpe.overload) item.overload = true
        if (golpe.surpresa) item.surpresa = true
        // Tipos de habilidade F2: o "+3 na reação" dos selos de quem reage começa no modificador (NPC e "Rolar por Lia").
        // L4 (9b-SOS (e)): e o Muda atributo das passivas dele que valem agora (o "Enquanto" com a ordem).
        const quemReageNaFicha = alvo.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === alvo.personagemId)
        const bonus = bonusDaBatalhaNaCena(turnos, alvo.tokenId, quemReageNaFicha, sistema)
        const partes = partesDoBonus(bonus, ALVO_DA_REACAO)
        if (partes.length > 0) item.bonus = { total: bonusDaReacao(bonus), partes }
        // F2 (fatia A): Aéreo tira a Esquiva e o Contra-ataque dos botões.
        // F2 (fatia E, Orgulho dos Ogros): o ogro (menos a Ryoko) só Defende ou Recebe.
        const deQuemReage = quemReageNaFicha
        // Rework das habilidades (D3): e a raça de quem atacou que não deixa desviar (o host já recusa a Esquiva; o botão some).
        const doAtacante = golpe.atacantePersonagemId === null ? undefined : personagens.find((candidato) => candidato.id === golpe.atacantePersonagemId)
        // L4 (9b-SOS (e)): as duas raças com o "Enquanto" conferido no retrato de agora, com a ordem, como o host.
        const pelasRacas = saidasTiradasPelasRacas(turnos, sistema, deQuemReage === undefined ? undefined : { personagem: deQuemReage, tokenId: alvo.tokenId }, doAtacante === undefined ? undefined : { personagem: doAtacante, tokenId: golpe.atacanteTokenId })
        const peloAtacante = pelasRacas.peloAtacante
        const pelosSelos = saidasTiradas(selosDoToken(turnos.selos, alvo.tokenId))
        const semSaidas = [...new Set([...pelosSelos, ...pelasRacas.doDono, ...peloAtacante])]
        // L5g (achado 1 da L5f): a técnica de reação perde as mesmas saídas que o host recusa nela (os selos e a raça de quem
        // atacou; a raça de quem reage, como o ogro, não vale na técnica: decisão do Claude, §9 do plano).
        const semSaidasNaTecnica = [...new Set([...pelosSelos, ...peloAtacante])]
        if (semSaidas.length > 0) item.semSaidas = semSaidas
        if (alvo.rolagem !== undefined) item.rolagem = alvo.rolagem
        // Tipos de habilidade F1: o NPC reage também com técnica (a caixa do mestre, por NPC).
        const doNpc = item.doMestre && alvo.personagemId !== null ? personagens.find((candidato) => candidato.id === alvo.personagemId) : undefined
        if (doNpc !== undefined && sistema !== null) {
          // REQUISITOS G: a técnica de reação cujo requisito não vale fica cinza com o motivo (a D deixava clicável e o host recusava).
          const retrato = contextoDosRequisitos({ personagem: doNpc, sistema, tokenId: alvo.tokenId, cartaId: turnos.cartas.find((carta) => carta.tokenId === alvo.tokenId)?.id ?? '', turnos, personagens, personagemDoToken: (tokenId) => turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId, visao: 'tudo', alvos: [golpe.atacanteTokenId], naReacao: true, autorEhMestre: true })
          // Rework das condições (PENDENCIAS nº 12): o "Não pode usar técnica" deixa cada uma cinza, com o motivo do host.
          item.tecnicas = reacoesComOBloqueio(reacoesSemAsSaidasTiradas(reacoesComOsRequisitos(reacoesParaOAlvo(alvo, doNpc, sistema, turnos.combate?.[doNpc.id], golpe.overload, golpe.surpresa), retrato), semSaidasNaTecnica), motivoDoBloqueio(turnos.selos, alvo.tokenId, 'naoTecnica'))
        }
        // F2 (revisão da fatia E, Recuperação de forças): na ficha de jogador, a técnica que só o mestre usa (ele confirma na mesa).
        const doJogador = !item.doMestre && alvo.personagemId !== null ? personagens.find((candidato) => candidato.id === alvo.personagemId) : undefined
        const soDoMestre = doJogador === undefined || sistema === null ? [] : reacoesParaOAlvo(alvo, doJogador, sistema, turnos.combate?.[doJogador.id], golpe.overload, golpe.surpresa).filter((reacao) => soOMestreReage(reacao.cartao) !== null)
        if (soDoMestre.length > 0) item.tecnicas = reacoesComOBloqueio(reacoesSemAsSaidasTiradas(soDoMestre, semSaidasNaTecnica), motivoDoBloqueio(turnos.selos, alvo.tokenId, 'naoTecnica'))
        // Conserto das fichas F1 (S4): Resiliente e Determinação de quem reage, no aviso da caixa.
        const doAlvo = alvo.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === alvo.personagemId)
        const reducao = doAlvo === undefined || sistema === null ? '' : avisoDasReducoes(reducoesDoDanoNaCena(doAlvo, sistema, turnos, alvo.tokenId))
        if (reducao !== '') item.reducao = reducao
        // F2 (fatia B, o "perto" do Aplauso): quem pode rebater no lugar dele. Ficha de jogador: a pergunta vai a ele (o mestre vê o nome); NPC: na caixa do mestre.
        const dePerto = (alvo.porPerto ?? []).flatMap((tokenId) => {
          const personagemId = turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null
          const personagem = personagemId === null ? undefined : personagens.find((candidato) => candidato.id === personagemId)
          return personagem === undefined ? [] : [{ tokenId, personagem }]
        })
        const deJogador = dePerto.filter(({ personagem }) => !ehDoMestre(personagem.id, personagens))
        if (deJogador.length > 0) item.quemRebate = deJogador.map(({ tokenId }) => nomeDaFicha(mesa, tokenId)).join(', ')
        itens.push(item)
        for (const { tokenId, personagem } of dePerto) {
          if (sistema === null || !ehDoMestre(personagem.id, personagens)) continue
          const tecnicas = reacoesComOBloqueio(reacoesPorPerto(alvo, personagem, sistema, turnos.combate?.[personagem.id]), motivoDoBloqueio(turnos.selos, tokenId, 'naoTecnica'))
          itens.push({ golpeId: golpe.id, tokenId: alvo.tokenId, alvo: item.alvo, atacante: item.atacante, nome: golpe.nome, dano: alvo.dano, perfurante: golpe.perfurante, overload: true, doMestre: true, por: { tokenId, nome: nomeDaFicha(mesa, tokenId) }, tecnicas })
        }
      }
    }
    return itens
    // `mesa` muda junto com as fichas e os personagens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnos, mesa.fichas, personagens, sistema])
}

/**
 * Pedido de 10/11/2026 ("reação tem que ficar na parte do campo e não na lateral"): a carta REAÇÃO dos golpes que
 * esperam o mestre (NPC, ficha sem personagem) sobre o mapa (`App.tsx`, junto do menu da vez). A aba fica com a lista.
 */
export function ReacaoDoMestreNoCentro({ sceneKey }: { sceneKey: string }) {
  const mesa = useMesa(sceneKey)
  const pedidos = usePedidosDoMestre(sceneKey)
  const pendentes = usePendentesDoMestre(mesa)
  const doMestre = useMemo(() => pendentes.filter((item) => item.doMestre), [pendentes])
  if (doMestre.length === 0) return null
  return <ReacaoNoCentro itens={doMestre} onPedir={pedidos.reagir} />
}

/** O painel da vez e as reações pendentes, no alto da aba Batalha. */
/**
 * `comAMesa`: a mesa da batalha está à vista (doca ou janela à parte) e já tem a vez do NPC (as técnicas, o
 * Lançar, o menu da vez no mapa) e o Passar a vez. Aqui fica só o que ela não tem: dano, ações extras, a
 * concentração e os selos da vez, as pendências de forma e invocação, os lembretes e as reações por jogador.
 */
export function BatalhaDoMestre({ sceneKey, onDialogo, comAMesa = false }: { sceneKey: string; onDialogo: (dialogo: DialogoDoMestre) => void; comAMesa?: boolean }) {
  const mesa = useMesa(sceneKey)
  const pedidos = usePedidosDoMestre(sceneKey)
  const { cena, personagens, sistema, equipes } = mesa
  const mirando = useMiraDoMestre((state) => state.mirando)
  const alvoDoMapa = useMiraDoMestre((state) => state.alvo)
  const turnos = cena?.turnos
  const carta = turnos === undefined ? null : cartaDaVez(turnos)
  const chave = carta === null || turnos === undefined ? null : `${carta.id}:${turnos.rodada}`
  // Conserto das fichas F1 (bug 7): a vez mostrada e o clique que só vale com a vez já assentada (o duplo clique não pula ninguém).
  const passarAVez = usePassarVezDoMestre(sceneKey, turnos)

  // A mira no mapa desliga quando a vez anda ou a página sai.
  useEffect(() => {
    useMiraDoMestre.getState().mirar(false)
  }, [chave])
  useEffect(() => () => useMiraDoMestre.getState().mirar(false), [])

  const pendentes = usePendentesDoMestre(mesa)
  // REQUISITOS G: o Evoluir do painel abre a mesma escolha do aliado do menu do centro. Antes dos `return`: é hook.
  const [escolhendoNoPainel, setEscolhendoNoPainel] = useState<EscolhendoAjuda | null>(null)

  // Invocação F3: as pendências que esperam o mestre pôr no mapa ("Ryoko invocou 1 Lobo").
  const pendenciasDeInvocacao = useMemo<PendenciaNaTela[]>(
    () => (turnos === undefined ? [] : pendenciasDeInvocacaoNaTela(mesa, turnos)),
    // `mesa` muda junto com as fichas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turnos, mesa.fichas],
  )

  if (cena === undefined || turnos === undefined) return null

  // Construtor C6: as formas em que o mestre decide os números ficam no alto, junto das invocações (e a janela abre sozinha).
  const invocacoes = (
    <>
      <FormasPendentes
        itens={turnos.formasPendentes ?? SEM_FORMAS_PENDENTES}
        personagens={mesa.personagens}
        sistema={mesa.sistema}
        turnos={turnos}
        registro={cena.registro}
        nomeDoToken={(tokenId) => nomeDaFicha(mesa, tokenId)}
        onDecidir={pedidos.decidirForma}
        onRecusar={pedidos.cancelarForma}
      />
      <InvocacoesPendentes sceneKey={sceneKey} itens={pendenciasDeInvocacao} onCancelar={pedidos.cancelarInvocacao} />
    </>
  )
  const reacoes = <ReacoesPendentes itens={pendentes} onPedir={pedidos.reagir} onTrocarPerfurante={pedidos.trocarPerfurante} />
  if (carta === null)
    return (
      <>
        {invocacoes}
        <AjudasDoMestre pedidos={pedidos} turnos={turnos} />
        <LembretesDosNpcs pedidos={pedidos} mesa={mesa} turnos={turnos} exceto={null} />
        {reacoes}
      </>
    )

  const vez = { cartaId: carta.id, rodada: turnos.rodada }
  const encerrar = passarAVez

  // Invocação F3: a vez do bando. Os invocados são do mestre; cada um ataca e anda o dele.
  if (carta.bando !== undefined) {
    const doBando = vezDoBandoNaTela(mesa, turnos, carta, carta.bando.donoTokenId)
    return (
      <>
        {invocacoes}
        <section className="bt-secao" aria-label={`Vez de ${doBando.nome}`}>
          <PainelDoBando
            key={chave}
            nome={doBando.nome}
            cor={doBando.cor}
            membros={doBando.membros}
            onAgir={(tokenId, pedido) => pedidos.agirComInvocado(vez, tokenId, pedido)}
            onEncerrar={comAMesa ? undefined : encerrar}
            onDarDano={() => onDialogo({ tipo: 'dano', tokenId: null })}
            consulta={consultaDoMestre}
            alvoDoMapa={alvoDoMapa}
            mapa={{ ligado: mirando, onTrocar: (ligado) => useMiraDoMestre.getState().mirar(ligado) }}
          />
        </section>
        <AjudasDoMestre pedidos={pedidos} turnos={turnos} />
        <LembretesDosNpcs pedidos={pedidos} mesa={mesa} turnos={turnos} exceto={null} />
        {reacoes}
      </>
    )
  }

  const personagem = carta.personagemId === null ? null : (personagens.find((candidato) => candidato.id === carta.personagemId) ?? null)
  const acoes = acoesDaCarta({ turnos, carta, personagem, sistema, regras: cena.regras })
  const nome = nomeDaFicha(mesa, carta.tokenId, carta)
  const doMestre = ehDoMestre(carta.personagemId, personagens)
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  const carga = combate?.carga ?? 0
  const { personagemId } = carta
  const zerarCarga = personagemId === null || carga === 0 ? undefined : () => pedidos.zerarCarga(personagemId)

  // A vez de jogador, e a de NPC com a mesa à vista: só as ferramentas do mestre (o resto é da tela do jogador ou da mesa).
  if (!doMestre || comAMesa) {
    return (
      <>
        {invocacoes}
        <section className="bt-secao" aria-label="A vez">
          <h3 className="bt-secao__titulo">Vez de {nome}</h3>
          <p className="bt-npc__perfil">{economiaEmTexto(acoes)}</p>
          {doMestre && <p className="bt-texto">As técnicas e o Passar a vez estão na mesa da batalha.</p>}
          <div className="bt-pendente__acoes">
            <button type="button" className="bt-botao" onClick={() => onDialogo({ tipo: 'extras', cartaId: carta.id })}>
              Ações extras
            </button>
            <button type="button" className="bt-botao" onClick={() => onDialogo({ tipo: 'dano', tokenId: null })}>
              Dar dano
            </button>
            {zerarCarga !== undefined && (
              <button type="button" className="bt-botao" title="Volta a 0; a ação gasta não volta" onClick={zerarCarga}>
                Zerar concentração ({carga})
              </button>
            )}
          </div>
          <SelosDaVez turnos={turnos} tokenId={carta.tokenId} nome={nome} sistema={sistema} onDialogo={onDialogo} />
        </section>
        <AjudasDoMestre pedidos={pedidos} turnos={turnos} />
        <LembretesDosNpcs pedidos={pedidos} mesa={mesa} turnos={turnos} exceto={null} />
        {reacoes}
      </>
    )
  }

  const { trava, habilidades, armas, formas, itens } = golpesDaVezDoNpc(mesa, turnos, carta, personagem, acoes)
  const soSeNoAlvo = soSeNoAlvoDoMestre(mesa, turnos, carta, personagem)
  const caidos = tokensCaidos(turnos.cartas, personagens, sistema)
  const sugestao = personagem === null ? null : sugestaoParaNpc(personagem, cena, { personagens, sistema, equipes, caidos })
  const equipe = carta.personagemId === null ? null : equipeDe(carta.personagemId, equipes)
  const agir = (pedido: PedidoDeAcao) => pedidos.agir(vez, pedido)
  // F3: a imagem da forma ligada vence a foto.
  const aparencia = carta.personagemId === null || personagem === null ? null : aparenciaDaForma(turnos.formas?.[carta.personagemId], personagem)
  // Tipos de habilidade F3: as passivas do NPC da vez e os lembretes dele (o mestre aplica o "a cada turno" quando quiser).
  const alvos = alvosDaOrdem(mesa, turnos.cartas, carta)
  const passivas = passivasNaCena(personagem, sistema, turnos, carta.tokenId)
  const lembretes = lembretesNaTela(combate?.lembretes, passivas, alvos, undefined, custosDasFormasNaTela(personagem, sistema), turnos.selos, undefined, recursosParaSair(personagem, sistema))

  return (
    <>
      {invocacoes}
      {escolhendoNoPainel !== null && (
        <EscolhaDoAliado
          escolha={escolhendoNoPainel.escolha}
          onPedir={(ajudaDe) => {
            const saiu = escolhendoNoPainel.mandar(ajudaDe)
            if (saiu) setEscolhendoNoPainel(null)
            return saiu
          }}
          onCancelar={() => setEscolhendoNoPainel(null)}
        />
      )}
      <section className="bt-secao" aria-label={`Vez de ${nome}`}>
        <PainelDaVezDoNpc
          key={chave}
          nome={nome}
          {...(soSeNoAlvo === undefined ? {} : { soSeNoAlvo })}
          imagem={aparencia ?? mesa.fichas.find((ficha) => ficha.id === carta.tokenId)?.imageData ?? personagem?.retrato ?? null}
          formas={formas}
          personagemId={carta.personagemId}
          acoesNoCentro
          selos={<SelosDaVez turnos={turnos} tokenId={carta.tokenId} nome={nome} sistema={sistema} onDialogo={onDialogo} />}
          lembretes={lembretes.length === 0 ? undefined : <LembretesDaPassiva itens={lembretes} sistema={sistema} aplicarLivre onPedir={pedidos.passiva} className="bt-lembretes--npc" />}
          passivas={passivas.length === 0 ? undefined : <PassivasDaFicha passivas={passivas} tokenId={carta.tokenId} alvos={alvos} sistema={sistema} aplicarLivre onPedir={pedidos.passiva} />}
          cor={equipe?.cor ?? null}
          descricao={[personagem === null ? 'Sem ficha ligada' : 'NPC', equipe?.nome].filter(Boolean).join(' · ')}
          recursos={personagem === null ? [] : recursosDaCarta(personagem, sistema)}
          acoes={acoes}
          carga={carga}
          motivoDoConcentrar={trava ?? motivoDoConcentrar(combate, acoes, chaveDaVez(turnos.rodada, carta.id))}
          armas={armas}
          habilidades={habilidades}
          itens={itens}
          alvos={alvos}
          sugestao={sugestaoNaTela(sugestao)}
          onExecutar={agir}
          onConcentrar={() => agir({ tipo: 'concentrar' })}
          onZerarCarga={zerarCarga}
          onEncerrar={encerrar}
          onAcoesExtras={() => onDialogo({ tipo: 'extras', cartaId: carta.id })}
          onDarDano={() => onDialogo({ tipo: 'dano', tokenId: null })}
          consulta={consultaDoMestre}
          alvoDoMapa={alvoDoMapa}
          mapa={{ ligado: mirando, onTrocar: (ligado) => useMiraDoMestre.getState().mirar(ligado) }}
          // Tipos de habilidade F4: o mestre evolui sempre (fora da vez também); a regra é a da store.
          evoluir={evoluirDoMestre(mesa, turnos, carta, personagem, pedidos, setEscolhendoNoPainel)}
          invocacao={personagem === null || pedidos.invocar === undefined ? undefined : invocarDoNpc(pedidos.invocar, personagem, sistema, turnos, carta, acoes)}
        />
      </section>
      <AjudasDoMestre pedidos={pedidos} turnos={turnos} />
      <LembretesDosNpcs pedidos={pedidos} mesa={mesa} turnos={turnos} exceto={carta.personagemId} />
      {reacoes}
    </>
  )
}

/**
 * S5: os efeitos da cena sobre o mapa do mestre (`App.tsx`, dentro do
 * invólucro do canvas). Lê `efeitosDaCena`; o tremor fica com quem monta. A
 * troca de vez toca a faixa "Vez de Vera" (o mestre nunca vê SUA VEZ).
 */
export function EfeitosDoMestre({ sceneKey, onTremor }: { sceneKey: string; onTremor: () => void }) {
  const efeitos = useBatalhaStore((state) => efeitosDaCena(state, sceneKey))
  const turnos = useBatalhaStore((state) => (Object.hasOwn(state.cenas, sceneKey) ? state.cenas[sceneKey]?.turnos : undefined))
  const fichas = useMapStore((state) => state.map.tokens)
  const personagens = useAdventureStore(personagensAtivos)
  // O mesmo nome da faixa da ordem e da mira: ficha de nome repetido leva o número ("Urso 2") no corte do golpe e na faixa "Vez de".
  const rotulos = useMemo(() => nomesNumerados(fichas.map((ficha) => ({ id: ficha.id, nome: ficha.name }))), [fichas])
  const nomeDe = useMemo(() => (tokenId: string) => rotulos.get(tokenId) ?? 'Ficha', [rotulos])
  // F3: a imagem da forma ligada vence a foto no corte do golpe.
  const formas = turnos?.formas
  const cartas = turnos?.cartas
  const imagemDe = useMemo(() => {
    const porToken = new Map<string, string | null>(fichas.map((ficha) => [ficha.id, ficha.imageData ?? null] as const))
    for (const carta of cartas ?? []) {
      if (carta.personagemId === null) continue
      const personagem = personagens.find((candidato) => candidato.id === carta.personagemId)
      const forma = formas?.[carta.personagemId]
      const aparencia = forma === undefined ? null : aparenciaDaForma(forma, personagem)
      if (aparencia !== null) porToken.set(carta.tokenId, aparencia)
      // C8 (lote de 01/11): token sem foto usa o retrato da ficha no corte e na faixa, como a carta da ordem.
      else if (!porToken.get(carta.tokenId) && personagem?.retrato) porToken.set(carta.tokenId, personagem.retrato)
    }
    return (tokenId: string) => porToken.get(tokenId) ?? null
  }, [fichas, cartas, formas, personagens])
  // D4: a vida de cada ficha (o mestre vê todas), para o impacto do tamanho do golpe e a queda.
  const sistemaId = useAdventureStore(sistemaAtivo)
  const biblioteca = useRpgStore((state) => state.biblioteca)
  const vidaDe = useMemo(() => {
    const vidas = vidasDaCena(fichas, personagens, sistemaPorId(biblioteca, sistemaId) ?? null)
    return (tokenId: string) => vidas.get(tokenId) ?? null
  }, [fichas, personagens, biblioteca, sistemaId])
  const carta = turnos === undefined ? null : cartaDaVez(turnos)
  const vez =
    carta === null || turnos === undefined
      ? null
      : {
          chave: `${carta.id}:${turnos.rodada}`,
          // Ficha sem nome no mapa usa o da carta, como a faixa da ordem (`dadosDaFaixa`).
          nome: (fichas.find((ficha) => ficha.id === carta.tokenId)?.name.trim() ? rotulos.get(carta.tokenId) : undefined) || carta.nome?.trim() || 'Ficha',
          minha: false,
          // D3: quem joga a vez. Os NPCs, as fichas sem personagem e o bando são do mestre (duas vezes seguidas dele tocam a
          // faixa curta). A ficha de jogador fica sem dono: qual jogador a controla só a sessão do host sabe, não esta tela.
          dono: ehDoMestre(carta.personagemId, personagens) ? 'mestre' : null,
          ...(carta.bando === undefined ? { tokenId: carta.tokenId } : {}),
        }
  // D7: `cameraSegue` fica ausente de propósito: ausente = a chave guardada neste computador (`BotaoDaCameraDaBatalha`), lida na hora.
  return <EfeitosDaBatalha efeitos={efeitos} consulta={consultaDoMestre} nomeDe={nomeDe} imagemDe={imagemDe} vez={vez} onTremor={onTremor} vidaDe={vidaDe} />
}

/** Os diálogos do mestre (menu da carta e painel da vez). */
export function DialogoDoMestreNaCena({ sceneKey, dialogo, onFechar }: { sceneKey: string; dialogo: DialogoDoMestre; onFechar: () => void }) {
  const mesa = useMesa(sceneKey)
  const pedidos = usePedidosDoMestre(sceneKey)
  const turnos = mesa.cena?.turnos
  if (turnos === undefined) return null

  if (dialogo.tipo === 'dano') {
    // A carta do bando vira os invocados dela, e a janela aberta por ela começa no primeiro (`alvosDoDarDano`, o mesmo da Arena).
    const { alvos, inicial } = alvosDoDarDano(mesa, turnos, dialogo.tokenId)
    return <DarDanoDialog alvos={alvos} alvoInicial={inicial} onConfirmar={pedidos.darDano} onFechar={onFechar} />
  }
  if (dialogo.tipo === 'selo') {
    const { tokenId, seloId } = dialogo
    const selo = seloId === null ? null : (selosDoToken(turnos.selos, tokenId).find((candidato) => candidato.id === seloId) ?? null)
    // O selo saiu (desfeito, acabou) com a janela aberta: ela fecha.
    if (seloId !== null && selo === null) return null
    return (
      <SeloDialog
        quem={nomeDaFicha(mesa, tokenId)}
        selo={selo === null ? null : { nome: selo.nome, turnos: selo.turnos, ...(selo.mods === undefined ? {} : { mods: selo.mods }) }}
        regras={selo === null ? null : regrasDoSelo(selo)}
        alvosDeMod={alvosDeMod(mesa.sistema)}
        corFixa={selo?.cartaoId === undefined ? undefined : (selo.natureza ?? 'condicao')}
        onConfirmar={(pedido) => (seloId === null ? pedidos.porSelo(tokenId, pedido) : pedidos.editarSelo(seloId, pedido))}
        onTirar={seloId === null ? undefined : () => pedidos.tirarSelo(seloId)}
        onFechar={onFechar}
      />
    )
  }
  if (dialogo.tipo === 'ajustar') {
    const personagem = mesa.personagens.find((candidato) => candidato.id === dialogo.personagemId)
    if (personagem === undefined || mesa.sistema === null) return null
    return (
      <AjustarDialog
        quem={nomeDaFicha(mesa, dialogo.tokenId)}
        tokenId={dialogo.tokenId}
        personagem={personagem}
        sistema={mesa.sistema}
        onConfirmar={pedidos.ajustar}
        onFechar={onFechar}
      />
    )
  }
  const carta = turnos.cartas.find((candidata) => candidata.id === dialogo.cartaId)
  if (carta === undefined) return null
  return (
    <AcoesExtrasDialog
      quem={nomeDaFicha(mesa, carta.tokenId, carta)}
      inicial={turnos.extras[carta.id] ?? null}
      onConfirmar={(extras) => pedidos.darAcoesExtras(carta.id, extras)}
      onFechar={onFechar}
    />
  )
}
