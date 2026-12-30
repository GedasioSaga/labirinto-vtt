import { contraParaOMenu } from '../../lib/batalha/foraDaVez'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motivoDoConcentrar } from '../../lib/batalha/acoes'
import { ALVO_DA_REACAO, chaveDaVez, partesDoBonus, type PedidoDeAcao } from '../../lib/batalha/combate'
import { motivoDoEvoluirNaFicha } from '../../lib/batalha/escolhaEEvolucao'
import { custosDasFormasNaTela } from '../../lib/batalha/custoPorTurno'
import { travaDosSelos } from '../../lib/batalha/condicoes'
import { avisoDasReducoes } from '../../lib/batalha/reducaoDoDano'
import { reducoesNoRecorte } from './dadosDaFaixa'
import { saidasTiradasDeQuemReage, tecnicasDaReacao } from '../../regras/batalha/reacao'
import type { VezEsperada } from '../../lib/batalha/ponte'
import { bonusDaBatalha, bonusDaReacao, type SeloQueSoma } from '../../lib/batalha/selos'
import { comOBonusDosAcumuladores } from '../../lib/batalha/acumuladorNaBatalha'
import { cartaoDoPedido, contextoDoMenuDoJogador, nomesDosSelos, vizinhosDaTela, type AliadoDaTela } from '../../lib/batalha/requisitos/montar'
import { comOBonusDasPassivas } from '../../lib/batalha/passivaEnquanto'
import { formasNoMenu } from '../../lib/batalha/transformacao'
import { formasComODecidirDoMestre } from '../../lib/batalha/mecanica/formaDoMestre'
import { ATACANTE_FORA_DA_VISTA, selosParaOBonus, type CartaParaJogador, type EfeitoParaJogador, type EstadoParaJogador, type ReacaoParaJogador, type SeloParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../lib/personagem'
import type { CombateDoPersonagem } from '../../lib/batalha/combate'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { mudancasDoAlcanceDeQuemAge } from '../../lib/batalha/alcance/doGolpe'
import type { SeloQueMudaOAlcance } from '../../lib/batalha/alcance/condicoes'
import { BotaoDeReacao } from './BotaoDeReacao'
import { CaixaDeReacao, type BonusDaReacaoNaTela, type ReacaoNaCaixa } from './CaixaDeReacao'
import { alvoDoSoSeNoRecorte, alvosDoRecorte, alvosNaOrdemDaMira, armaPadraoNaBatalha, armasDaMochilaNoMenu, combateDoJogador, recargasNoMenu, golpesDeAtaque, golpesDeHabilidade, golpesDosItensDoJogador, posicoesDaTela, soSeNoAlvoDaTela, type VidaNaMira } from './dadosDoMenu'
import { EfeitosDaBatalha, type PalcoDosEfeitos } from './EfeitosDaBatalha'
import { invocacaoDaFicha, motivoNoJogador, pedidoDeInvocacao } from './dadosDaInvocacao'
import type { EvoluirNaTela } from './ListaDeTecnicas'
import { MenuDaVez, textoDaEspera, textoDoMestreDecidindo, type ContraNoMenu, type InvocarNoMenu } from './MenuDaVez'
import { PainelDoBando, type MembroNaVez } from './PainelDoBando'
import type { ConsultaDaFicha } from './MiraDoGolpe'
import { LembretesDaMarca, marcaNaTela, type MarcaNaTela } from './LembretesDaMarca'
import { EscolhaDoAliado, PedidosDeAjuda } from './PedidosDeAjuda'
import { escolhaDaAjuda, type EscolhaDaAjuda } from '../../lib/batalha/requisitos/ajuda'
import { motivoDosRequisitosNoMenu } from '../../lib/batalha/requisitos/portao'
import type { RespostasDoPedido } from '../../lib/batalha/perguntaNaHora'
import { medidoresDaFicha, nivelNosSelos, perguntasDosRequisitos } from './requisitosNoMenu'
import { LembretesDaPassiva, lembretesNaTela, passivasNoRecorte, recursosParaSair, type LembreteNaTela } from './PassivasDaBatalha'
import type { ConexaoDaBatalha } from './pedidosDaVez'
import { quedasDoRecorte, quemEstaNoChao } from './dadosDaQueda'
import { PerguntaDaQueda } from './PerguntaDaQueda'
import { MOTIVO_DE_QUEM_CAIU, NOME_DO_DE_PE, podeFicarDePe } from '../../lib/batalha/queda'
import './batalha.css'
import './combate.css'
import type { MapaDoAlcance } from '../../lib/batalha/alcance/quemEntra'
import { comoATelaDela, mapaDaMiraDaFicha } from '../../lib/batalha/alcance/segmentos'
import type { CondicaoPropria, MapData, Token } from '../../types/map'
import type { MiraNaMesaNoFio } from '../../tipos/rede'
import { ligarEnvioDaMira, useMirasDaMesaNoChao } from '../../stores/batalha/miraNaMesa'

/**
 * A BATALHA DO JOGADOR sobre o mapa (S3): os efeitos (com a faixa da vez e o
 * tremor), o menu da vez (e o contra-ataque guardado, fora da vez), o botão
 * REAÇÃO sempre à vista, a caixa REAÇÃO (abre sozinha quando chega golpe
 * novo) e a escolha de armas no começo (limite da ficha e ainda não
 * escolheu). Tudo lê o recorte do host (`batalhaEstado`, `batalhaEfeitos`) e
 * pede pela conexão; o resultado volta no próximo estado.
 *
 * Enquanto o corte do golpe ou a faixa da vez passam (o palco dos efeitos), o
 * menu, o véu e a caixa somem e voltam depois; na SUA VEZ o menu novo só entra
 * quando a faixa sai.
 *
 * Tipos de habilidade F3: os lembretes das passivas dele numa faixa pequena
 * no alto da coluna do menu, logo abaixo da faixa da ordem; o menu desce a
 * altura deles (nada da vez fica por baixo; o botão REAÇÃO segue embaixo), e
 * a tira Passivas no menu da vez.
 */

// U4: o contrato dos pedidos mora com a função que os monta (`pedidosDaVez.ts`); sai daqui também para quem já importava.
export type { ConexaoDaBatalha }

export interface FichaDoJogador extends Pick<Token, 'piso' | 'movimento' | 'naPonte'> {
  id: string
  name: string
  imageData?: string | null
  /** A imagem que a ficha dá ao token (forma ou retrato, `formasVisiveisDoMapa`), que vence a foto dele na faixa. */
  fotoDaForma?: string
  /** C4: a posição no mapa (px do mundo), para a ordem dos alvos por distância. */
  x?: number
  y?: number
  /** Construtor C3: casas por lado e rotação do token, para a área montada marcar pela grade. */
  size?: number
  rotation?: number
}

export interface BatalhaDoJogadorProps {
  estado: EstadoParaJogador
  efeitos: readonly EfeitoParaJogador[] | undefined
  /** Os personagens dele (`state.personagens`). */
  meus: readonly Personagem[] | undefined
  /**
   * Conserto das fichas F2b (bug 8): os personagens que o host manda com os
   * aliados (`batalha.aliados`). Na vez da ficha emprestada (ou do NPC que ele
   * controla), o personagem dela vem aqui, e o menu da vez é o dela inteiro.
   * Ausente = só `meus`.
   */
  aliados?: readonly Personagem[]
  /** REQUISITOS E: o treino do Lobby. O pedido ao aliado apaga com "Só na mesa". */
  noTreino?: boolean
  fichas: readonly FichaDoJogador[]
  sistema: SistemaDeRpg | null
  conexao: ConexaoDaBatalha
  /** S4: a posição da ficha na tela (estável). */
  consulta: ConsultaDaFicha
  /** S4: a ficha tocada enquanto mira. */
  alvoDoMapa: { tokenId: string; seq: number } | null
  onMirando: (mirando: boolean) => void
  onTremor: () => void
  /**
   * A faixa da troca de vez: "suaVez" (o jogador, padrão) ou "vezDe" ("Vez de
   * Lia"), para a Arena de testes, onde o mestre joga por todas as fichas e
   * toda vez seria "SUA VEZ". Com "vezDe" o menu novo entra sob a faixa (fica
   * escondido pelo palco) em vez de esperar ela sair.
   */
  textoDaVez?: 'suaVez' | 'vezDe'
  /** C4: o lado da casa do mapa (px), para a ordem dos alvos. Ausente = a conta em px (a Arena). */
  tamanhoDaCasa?: number
  /** Fase C do alcance: o recorte que ele tem, para as paredes da conta das casas acesas (as mesmas que o host usa por ele). Ausente = só a distância. */
  mapa?: MapData
  /**
   * Conserto de 23/11 (0.5.95, "cadê os blocos azuis?"): a conta das casas quando não há `mapa` (a Arena: a
   * grade dela, sem parede). Sem nenhum dos dois, a mira não põe nada no chão. `mapa` vence.
   */
  gradeSemMapa?: MapaDoAlcance
  /**
   * Conserto das fichas F1 (bug 1): a última recusa da mesa ("A mesa não
   * aceitou: a vez já passou."), por alguns segundos. `id` novo = mostra de
   * novo. Ausente = sem aviso (a Arena e o Lobby, que não passam).
   */
  recusa?: { id: number; texto: string }
  /**
   * U2 (plano de 10/11): o MOTIVO da regra para o pedido que `conexao.agir`
   * recusou na hora (a Arena e o treino, onde a regra roda aqui mesmo; na LAN
   * a resposta do host chega depois, em `recusa`). `null` = a regra não recusa
   * (cai no `avisoDaRecusa`). Ausente = a frase de sempre do menu.
   */
  motivoDaRecusa?: (vez: VezEsperada | null, pedido: PedidoDeAcao) => string | null
  /** U2: a frase da recusa quando a regra não diz o motivo. Ausente = a do jogador ("sem conexão com o mestre..."). */
  avisoDaRecusa?: string
  /**
   * Unificação do combate (10/11/2026): a vida que TODOS podem ver, por ficha (o tokenId), para o site, onde a ficha é
   * pública. Serve SÓ à vida, ao ferido e ao caído dos alvos da mira (e ao tamanho do impacto): não muda quem é "meu"
   * ou "aliado" e não libera menu nenhum. `null` = essa ficha não tem vida pública. Passe uma função estável
   * (`useMemo`/`useCallback`): a cada função nova a mira refaz os alvos. Ausente = tudo como antes.
   */
  vidaPublica?: (tokenId: string) => VidaNaMira | null
  /**
   * Fase D do alcance: as miras dos outros na mesa (a conexão guarda o que o host mandou), desenhadas
   * no chão com as fichas e as paredes de `mapa`. Ausente = só a mira desta tela acende (a Arena, o Lobby).
   */
  mirasDaMesa?: readonly MiraNaMesaNoFio[]
  /**
   * Pendência do rework de itens (26/11/2026): o "Guardar"/"Equipar" no pé do Atacar manda o
   * `mochila.equipar` de sempre (o host aplica as regras da mochila). Ausente = sem o bloco (a Arena, o Lobby).
   */
  onEquiparArma?: (tokenId: string, vagaId: string, equipar: boolean) => Promise<string | null>
}

/** Conserto das fichas F1 (bug 1): quanto o aviso da recusa fica na tela. */
const RECUSA_NA_TELA_MS = 4_500

/** O aviso da recusa: a região "status" fica sempre montada (o leitor de tela anuncia o texto novo); o texto sai sozinho. */
function AvisoDaRecusa({ recusa }: { recusa: { id: number; texto: string } | undefined }) {
  const [sumiu, setSumiu] = useState<number | null>(null)
  const id = recusa?.id
  useEffect(() => {
    if (id === undefined) return
    const prazo = setTimeout(() => setSumiu(id), RECUSA_NA_TELA_MS)
    return () => clearTimeout(prazo)
  }, [id])
  const naTela = recusa !== undefined && sumiu !== recusa.id
  return (
    <div className="pp-batalha-recusa-lugar" role="status" aria-live="polite">
      {naTela && (
        <p key={recusa.id} className="pp-batalha-recusa">
          {recusa.texto}
        </p>
      )}
    </div>
  )
}

/** A classe que o PlayerView dá à `FaixaDoJogador` (player/main.tsx). */
const CLASSE_DA_FAIXA = 'pp-batalha-faixa'
/** O vão entre os lembretes das passivas e o menu da vez, embaixo deles. */
const VAO_DOS_LEMBRETES = 10
const SEM_EFEITOS: readonly EfeitoParaJogador[] = []
const NINGUEM: readonly Personagem[] = []
const SEM_CRIADAS: readonly CondicaoPropria[] = []

/**
 * Fase E do alcance e item 35 das transformações: o que muda o alcance na mira desta tela, de `tokenId`. Os selos da carta
 * dele já vêm lidos pelo host (`SeloParaJogador.alcance`, pela `mudancaDoSelo`); o Alcance das formas ligadas da ficha
 * sai da MESMA função do host e do mestre (`mudancasDoAlcanceDeQuemAge`), que esta tela chama sem os selos da batalha
 * (ela não os tem), na mesma ordem: os selos, depois as formas. Sem a ficha ou o sistema, só os selos.
 */
export function mudancasDoAlcanceNaTela(selos: readonly SeloParaJogador[] | undefined, tokenId: string, ficha: Personagem | null, sistema: SistemaDeRpg | null): SeloQueMudaOAlcance[] {
  const dosSelos = (selos ?? []).flatMap((selo) => (selo.alcance === undefined ? [] : [{ nome: selo.nome, alcance: selo.alcance }]))
  return [...dosSelos, ...mudancasDoAlcanceDeQuemAge(undefined, tokenId, ficha, sistema)]
}

/** Tipos de habilidade F2: o "+3 na reação" dos selos de quem reage, como a caixa o mostra; nenhum = ausente. */
function bonusDaReacaoDe(selos: readonly SeloQueSoma[], tokenId: string): BonusDaReacaoNaTela | undefined {
  const bonus = bonusDaBatalha(selos, tokenId)
  const partes = partesDoBonus(bonus, ALVO_DA_REACAO)
  return partes.length === 0 ? undefined : { total: bonusDaReacao(bonus), partes }
}

/** O que a caixa REAÇÃO lê do recorte do host. */
export type RecorteDaReacao = Pick<EstadoParaJogador, 'reacoes' | 'cartas' | 'meus'>

/**
 * A caixa REAÇÃO desta tela: uma por golpe esperando ficha dele, como alvo ou como quem rebate de perto (`por`), com
 * as técnicas de reação de quem reage. `nomeDe` = o nome de cada ficha nesta tela.
 */
export function reacoesDaCaixa(recorte: RecorteDaReacao, meus: readonly Personagem[], sistema: SistemaDeRpg | null, nomeDe: (tokenId: string) => string): ReacaoNaCaixa[] {
  const selosQueSomam = selosParaOBonus(recorte.cartas)
  const variasFichas = new Set((recorte.reacoes ?? []).map((reacao) => reacao.tokenId)).size > 1
  // A ficha dele no token (a carta "eu") e os selos da carta COM a regra da criada (`cartasComAsCriadas`; o
  // `selosParaOBonus` só leva o nome): o "Não desvia" e o "Não pode usar técnica" de uma criada contam aqui como no host.
  const fichaDe = (tokenId: string): Personagem | undefined => {
    const personagemId = recorte.cartas.find((carta) => carta.tokenId === tokenId && carta.lado === 'eu')?.personagemId
    return personagemId === undefined ? undefined : meus.find((candidato) => candidato.id === personagemId)
  }
  const selosDaCarta = (tokenId: string) => recorte.cartas.find((carta) => carta.tokenId === tokenId)?.selos
  // Fase 2, item 6: as técnicas de quem reage, o alvo ou quem rebate de perto, pela regra do portão do host
  // (`tecnicasDaReacao`): Overload e Surpresa, a que só o mestre usa, os requisitos na reação, as saídas tiradas (os
  // selos dele e a raça de quem atacou) e o "Não pode reagir" ou "Não pode usar técnica" dele, cinza com o motivo do host.
  const tecnicasDe = (reacao: ReacaoParaJogador, quemReage: string, ficha: Personagem, sistemaDaMesa: SistemaDeRpg) => {
    const doRecorte = recorte.meus?.find((meu) => meu.personagemId === ficha.id)
    const combate = combateDoJogador(doRecorte, null)
    return tecnicasDaReacao({
      alvo: { podeReagir: true, rolagem: reacao.rolagem },
      personagem: ficha,
      sistema: sistemaDaMesa,
      combate,
      overload: reacao.overload === true,
      surpresa: reacao.surpresa === true,
      dePerto: reacao.por !== undefined,
      quemPede: 'jogador',
      selos: selosDaCarta(quemReage),
      tiradasPeloAtacante: reacao.semSaidas ?? [],
      requisitos: contextoDoMenuDoJogador(ficha, sistemaDaMesa, quemReage, combate, doRecorte),
    })
  }
  return (recorte.reacoes ?? []).map((reacao) => {
    const item: ReacaoNaCaixa = { golpeId: reacao.golpeId, tokenId: reacao.tokenId, atacante: reacao.atacante === ATACANTE_FORA_DA_VISTA ? 'Alguém fora da sua vista' : reacao.atacante, nome: reacao.nome, dano: reacao.dano }
    // F2 (fatia B, o "perto" do Aplauso): a ficha dele rebate no lugar do alvo, só com a técnica que rebate.
    const por = reacao.por
    if (por !== undefined) {
      item.alvo = nomeDe(reacao.tokenId)
      item.por = { tokenId: por, nome: nomeDe(por) }
      if (reacao.overload === true) item.overload = true
      const quemRebate = fichaDe(por)
      if (quemRebate !== undefined && sistema !== null) item.tecnicas = tecnicasDe(reacao, por, quemRebate, sistema)
      return item
    }
    if (variasFichas) item.alvo = nomeDe(reacao.tokenId)
    if (reacao.perfurante) item.perfurante = true
    if (reacao.perfurante && reacao.perfuracao !== undefined) item.perfuracao = reacao.perfuracao
    if (reacao.overload === true) item.overload = true
    if (reacao.surpresa === true) item.surpresa = true
    if (reacao.rolagem !== undefined) item.rolagem = reacao.rolagem
    const bonus = bonusDaReacaoDe(selosQueSomam, reacao.tokenId)
    if (bonus !== undefined) item.bonus = bonus
    // F2 (fatia A): Aéreo tira a Esquiva e o Contra-ataque dos botões. Rework (D3): e a raça de quem atacou
    // que não deixa desviar (o host manda em `semSaidas`; o de antes não manda, e recusa a Esquiva igual).
    const semSaidas = saidasTiradasDeQuemReage(selosDaCarta(reacao.tokenId), reacao.semSaidas ?? [])
    if (semSaidas.length > 0) item.semSaidas = semSaidas
    // Tipos de habilidade F1: as técnicas de reação da ficha dele que reage (o recorte só traz alvo que reage).
    const dele = fichaDe(reacao.tokenId)
    if (dele !== undefined && sistema !== null) {
      item.tecnicas = tecnicasDe(reacao, reacao.tokenId, dele, sistema)
      // Conserto das fichas F1 (S4): Resiliente, Determinação (HP abaixo da metade): o aviso do que sai do dano.
      // L4 (9b-SOS (e)): com o combate dele e os selos da carta no recorte (o "Enquanto" da raça), como o "Me dar dano".
      const reducao = avisoDasReducoes(reducoesNoRecorte(dele, sistema, { cartas: recorte.cartas, meus: recorte.meus }, reacao.tokenId))
      if (reducao !== '') item.reducao = reducao
    }
    return item
  })
}

export function BatalhaDoJogador({ estado, efeitos = SEM_EFEITOS, meus = NINGUEM, aliados = NINGUEM, noTreino = false, fichas, sistema, conexao, consulta, alvoDoMapa, onMirando, onTremor, textoDaVez = 'suaVez', tamanhoDaCasa, mapa, gradeSemMapa, recusa, motivoDaRecusa, avisoDaRecusa, vidaPublica, mirasDaMesa, onEquiparArma }: BatalhaDoJogadorProps) {
  // Fase D do alcance: a mira desta tela vai à mesa (quando a conexão sabe mandar) e as dos outros chegam ao chão.
  const mirar = useRef(conexao.mirar)
  mirar.current = conexao.mirar
  useEffect(() => ligarEnvioDaMira((msg) => mirar.current?.(msg)), [])
  useMirasDaMesaNoChao(mirasDaMesa, mapa, estado.muralhas)
  const [caixaAberta, setCaixaAberta] = useState(false)
  const [livre, setLivre] = useState(false)
  // Pendência do rework de itens: a recusa do Equipar (o limite de "Armas por batalha") no mesmo aviso da recusa da mesa.
  const [recusaDaMochila, setRecusaDaMochila] = useState<{ id: number; texto: string } | null>(null)
  const equiparArma = (tokenId: string, vagaId: string, equipar: boolean): void => {
    if (onEquiparArma === undefined) return
    void onEquiparArma(tokenId, vagaId, equipar).then((motivo) => {
      if (motivo !== null) setRecusaDaMochila({ id: Date.now(), texto: motivo })
    })
  }
  // Recusa nova da mesa: ela é a mais nova, e o aviso volta a ser dela.
  const idDaRecusa = recusa?.id
  useEffect(() => setRecusaDaMochila(null), [idDaRecusa])
  const [palco, setPalco] = useState<PalcoDosEfeitos>(null)

  const nomeDe = useMemo(() => {
    const porToken = new Map<string, string>()
    for (const ficha of fichas) porToken.set(ficha.id, ficha.name.trim())
    for (const carta of estado.cartas) if (carta.nome.trim() !== '') porToken.set(carta.tokenId, carta.nome.trim())
    return (tokenId: string) => porToken.get(tokenId) || 'Ficha'
  }, [fichas, estado.cartas])
  // F3: a imagem da forma (o host manda só a de cartão ligado) vence a foto no corte e na transformação.
  const aparencias = estado.aparencias
  const imagemDe = useMemo(() => {
    const porToken = new Map(fichas.map((ficha) => [ficha.id, ficha.imageData ?? null] as const))
    // C8 (lote de 01/11): token sem foto usa o retrato da ficha que ele tem (a dele e, na Arena, todas) ou o que o host manda dos colegas.
    const retratos = new Map<string, string>(Object.entries(estado.retratos ?? {}))
    for (const carta of estado.cartas) {
      const retrato = carta.personagemId === undefined ? null : (meus.find((candidato) => candidato.id === carta.personagemId)?.retrato ?? null)
      if (retrato) retratos.set(carta.tokenId, retrato)
    }
    const daForma = (tokenId: string) => (aparencias !== undefined && Object.hasOwn(aparencias, tokenId) ? aparencias[tokenId] : undefined)
    return (tokenId: string) => daForma(tokenId) ?? (porToken.get(tokenId) || retratos.get(tokenId)) ?? null
  }, [fichas, aparencias, estado.cartas, estado.retratos, meus])

  // ---- a vez e o contra-ataque
  const vez = estado.vez
  const cartaDaVez = vez === null ? undefined : estado.cartas.find((carta) => carta.id === vez)
  const contras = estado.contras ?? []
  // L3 (FORA): a ação fora da vez que OUTRA ficha dele ganhou nesta vez (a Presa pelo Comando da Mira) vem na frente: o
  // menu é o dela, fora da vez (como o do mestre, `contrasQueSeguramAVez`); usada ou desfeita, a vez dele volta igual.
  const contraDeOutra = estado.minhaVez ? contras.find((contra) => contra.seguraAVez === true && contra.tokenId !== cartaDaVez?.tokenId) : undefined
  const naVezDele = estado.minhaVez && contraDeOutra === undefined
  const contrasDoMenu = contraDeOutra === undefined ? contras : [contraDeOutra]
  const tokenQueAge = contraDeOutra !== undefined ? contraDeOutra.tokenId : estado.minhaVez ? cartaDaVez?.tokenId : contras[0]?.tokenId
  const cartaQueAge = tokenQueAge === undefined ? undefined : naVezDele ? cartaDaVez : estado.cartas.find((carta) => carta.tokenId === tokenQueAge && carta.lado === 'eu')
  const personagemId = cartaQueAge?.personagemId
  // Fase C do alcance: as paredes do recorte dele, no piso da ficha que age (refaz só quando o mapa muda).
  // G1 (L2): na vez do bando que ele comanda, a mira conta do primeiro invocado (o comando só sai com a tela que tem o painel).
  const comando = conexao.agirComInvocado === undefined ? undefined : estado.comando
  const tokenDaMira = cartaQueAge?.tokenId ?? comando?.membros[0]?.tokenId
  // L7 (MUR): no mapa da aventura, a Muralha "passagem e visão" que o host mandou também é parede (a Arena já a põe no
  // `gradeSemMapa` dela).
  const muralhas = estado.muralhas
  const mapaDaMira = useMemo(() => {
    const ficha = tokenDaMira === undefined ? undefined : mapa?.tokens.find((token) => token.id === tokenDaMira)
    if (mapa === undefined) return gradeSemMapa
    return ficha === undefined || !(mapa.grid > 0) ? undefined : comoATelaDela(mapaDaMiraDaFicha(mapa, ficha, muralhas))
  }, [mapa, gradeSemMapa, tokenDaMira, muralhas])
  // Fase E do alcance: os selos da ficha que age que mudam o alcance (o host já diz o que cada um faz), para a mira contar como ele.
  // Item 35 das transformações: mais o Alcance das formas ligadas da ficha que age, pela função do host (`mudancasDoAlcanceNaTela`).
  const condicoesDaMira = useMemo(() => {
    const carta = tokenDaMira === undefined ? undefined : estado.cartas.find((candidata) => candidata.tokenId === tokenDaMira)
    if (carta === undefined) return []
    const ficha = carta.personagemId === undefined ? null : (meus.find((candidato) => candidato.id === carta.personagemId) ?? aliados.find((candidato) => candidato.id === carta.personagemId) ?? null)
    return mudancasDoAlcanceNaTela(carta.selos, carta.tokenId, ficha, sistema)
  }, [estado.cartas, tokenDaMira, meus, aliados, sistema])
  // F2b (bug 8): a carta da vez é "eu" (a tela dele); fora dos personagens dele, é a emprestada ou o NPC que ele controla (vem com os aliados).
  const personagem = personagemId === undefined ? null : (meus.find((candidato) => candidato.id === personagemId) ?? aliados.find((candidato) => candidato.id === personagemId) ?? null)
  const meuCombate = personagemId === undefined ? undefined : estado.meus?.find((combate) => combate.personagemId === personagemId)
  const chave = estado.minhaVez && vez !== null ? chaveDaVez(estado.rodada, vez) : null
  const combate = useMemo(() => combateDoJogador(meuCombate, chave), [meuCombate, chave])
  const acoes = naVezDele ? (estado.acoes ?? null) : null
  const { zerarCarga, recarregar } = conexao
  // Tipos de habilidade F2: os selos do recorte (a carta extra repete os do token: conta uma vez), na forma que `bonusDaBatalha` lê.
  const selosQueSomam = useMemo(() => selosParaOBonus(estado.cartas), [estado.cartas])
  // LC-3c (g): as criadas que o host mandou no recorte (as dos selos à vista e as que as fichas dele nomeiam).
  const criadas = estado.condicoesCriadas ?? SEM_CRIADAS

  // U1: as fichas inteiras que quem olha tem (as dele e as dos aliados; na Arena, todas as cópias): daqui sai a vida de cada alvo.
  const fichasInteiras = useMemo(() => [...meus, ...aliados], [meus, aliados])
  // U1: os alvos da mira e o oponente da passiva, do ponto de vista de quem age, pela mesma montagem do mestre no mapa
  // (`alvosDoRecorte`): o lado na luta, a vida quando quem olha a tem, o ferido e o caído.
  const alvosPara = useCallback(
    (quemAge: CartaParaJogador | null) => alvosDoRecorte({ cartas: estado.cartas, quemAge, personagens: fichasInteiras, sistema, nomeDe, imagemDe, vidaPublica, combates: estado.meus }),
    [estado.cartas, fichasInteiras, sistema, nomeDe, imagemDe, vidaPublica, estado.meus],
  )
  // D4: a vida de cada ficha, para o impacto do tamanho do golpe e a queda. Só a que quem olha PODE ver (a mesma da
  // mira: a dele, a do aliado, a que o host pôs na carta); ficha sem vida no recorte = `null` (o tremor do meio, sem tombo).
  const vidaDe = useCallback((tokenId: string) => alvosPara(null).find((alvo) => alvo.tokenId === tokenId)?.vida ?? null, [alvosPara])

  // G1 (L2, "quem comanda: o dono"): a vez do bando que ele comanda, membro a membro, como o mestre monta (`membroNaVez`).
  // A ficha temporária vem com os aliados (sem ela, o Atacar); a vida, só a que a carta do bando mostra a ele.
  const { agirComInvocado } = conexao
  const bandoDaVez = comando === undefined ? undefined : cartaDaVez?.bando
  // L4 (9b-SOS (b)): o "Só se" de cada alvo na prévia da mira, com o que esta tela sabe: a pegada e a frente das fichas,
  // os selos do recorte e a vida só das fichas que ela tem (a dele e a dos aliados; na Arena, todas).
  const soSeDe = useCallback(
    (ficha: Personagem, tokenId: string, doCombate: CombateDoPersonagem | undefined) =>
      sistema === null ? undefined : soSeNoAlvoDaTela(contextoDoMenuDoJogador(ficha, sistema, tokenId, doCombate).quemUsa, posicoesDaTela(fichas, tamanhoDaCasa), (alvo) => alvoDoSoSeNoRecorte(estado.cartas, fichasInteiras, sistema, alvo)),
    [sistema, fichas, tamanhoDaCasa, estado.cartas, fichasInteiras],
  )
  const soSeNoAlvo = useMemo(() => (cartaQueAge === undefined || personagem === null ? undefined : soSeDe(personagem, cartaQueAge.tokenId, combate)), [soSeDe, cartaQueAge, personagem, combate])
  const membrosDoComando = useMemo((): MembroNaVez[] => {
    if (comando === undefined || cartaDaVez === undefined || bandoDaVez === undefined) return []
    return comando.membros.map((membro) => {
      const ficha = fichasInteiras.find((candidata) => candidata.id === membro.personagemId) ?? null
      const soSeDoMembro = ficha === null ? undefined : soSeDe(ficha, membro.tokenId, undefined)
      // Bloco 19 (linha 9): o Muda atributo das passivas do membro, como o menu dele (sem a ordem: decisão 45 (a)).
      const bonus = comOBonusDasPassivas(bonusDaBatalha(selosQueSomam, membro.tokenId), ficha, sistema, undefined, nomesDosSelos(selosQueSomam, membro.tokenId))
      // LC-3c (g) e o bloqueio de quem age: os selos do membro (com a regra da criada) e as criadas do recorte.
      const selosDoMembro = estado.cartas.find((carta) => carta.tokenId === membro.tokenId)?.selos
      const habilidades = ficha !== null && sistema !== null ? golpesDeHabilidade(ficha, sistema, undefined, membro.acoes, null, bonus, undefined, selosDoMembro) : []
      const noBando = bandoDaVez.membros.find((candidato) => candidato.tokenId === membro.tokenId)
      return {
        tokenId: membro.tokenId,
        nome: noBando?.nome ?? nomeDe(membro.tokenId),
        imagem: imagemDe(membro.tokenId),
        vida: noBando?.vida ?? null,
        acoes: membro.acoes,
        golpes: habilidades.length > 0 ? habilidades : golpesDeAtaque(ficha, sistema, undefined, membro.acoes, bonus, undefined, criadas),
        alvos: alvosNaOrdemDaMira(alvosPara({ ...cartaDaVez, tokenId: membro.tokenId }), fichas, membro.tokenId, tamanhoDaCasa, mapaDaMira, condicoesDaMira),
        ...(noBando?.erguido === true ? { erguido: true as const } : {}),
        ...(soSeDoMembro === undefined ? {} : { soSeNoAlvo: soSeDoMembro }),
      }
    })
  }, [comando, cartaDaVez, bandoDaVez, fichasInteiras, sistema, selosQueSomam, estado.cartas, criadas, nomeDe, imagemDe, alvosPara, fichas, tamanhoDaCasa, mapaDaMira, condicoesDaMira, soSeDe])

  const menu = useMemo(() => {
    if (cartaQueAge === undefined) return null
    // Construtor C8: a arma padrão da ficha entra no "Dano da arma" das técnicas (sem padrão, a 1ª levada).
    const arma = armaPadraoNaBatalha(personagem, combate)
    // REQUISITOS C: o ganho dos acumuladores dele soma no dano (a mesma conta do host).
    // L4 (SOS 1): e o Muda atributo das passivas com "Enquanto" que valem agora (a mesma conta do host).
    const bonus = comOBonusDosAcumuladores(comOBonusDasPassivas(bonusDaBatalha(selosQueSomam, cartaQueAge.tokenId), personagem, sistema, combate, nomesDosSelos(selosQueSomam, cartaQueAge.tokenId)), personagem, combate)
    // REQUISITOS C: o que o recorte deixa ver dos requisitos (o que falta apaga com o motivo; o host confere tudo).
    // REQUISITOS E: no treino do Lobby o pedido ao aliado apaga com "Só na mesa".
    const doMenu = personagem !== null && sistema !== null ? contextoDoMenuDoJogador(personagem, sistema, cartaQueAge.tokenId, combate, meuCombate) : undefined
    const requisitos = doMenu === undefined || !noTreino ? doMenu : { ...doMenu, noTreino: true }
    // REQUISITOS G: os acumuladores dele no topo ("POLARIDADE 1/3"); o contador antigo, pelo selo da carta.
    const seloDaCarta = estado.cartas.find((carta) => carta.tokenId === cartaQueAge.tokenId)?.selos
    // Linha 6 da fila (o bloqueio de quem age): os selos da carta dele, com a regra da criada (`cartasComAsCriadas`), apagam
    // a técnica como o host recusa ("Não pode usar técnica", "Só ação simples"), a de fábrica e a criada.
    const habilidades = (comAcoes: typeof acoes) => (personagem !== null && sistema !== null ? golpesDeHabilidade(personagem, sistema, combate, comAcoes, arma, bonus, requisitos, seloDaCarta) : [])
    const selosDoDono = seloDaCarta?.length ?? 0
    return {
      // LC-3c (g): as criadas do recorte (`EstadoParaJogador.condicoesCriadas`) no "Ao acertar" da bala, como a batalha a põe.
      armas: golpesDeAtaque(personagem, sistema, combate, acoes, bonus, requisitos, criadas),
      habilidades: habilidades(acoes),
      contra: { armas: golpesDeAtaque(personagem, sistema, combate, null, bonus, requisitos, criadas), habilidades: habilidades(null) },
      medidores: personagem !== null && sistema !== null ? medidoresDaFicha(personagem, sistema, combate, (_cartaoId, nome) => nivelNosSelos(seloDaCarta, nome), estado.rodada) : undefined,
      // C4: inimigos do mais perto ao mais longe, aliados depois, ele por último.
      alvos: alvosNaOrdemDaMira(alvosPara(cartaQueAge), fichas, cartaQueAge.tokenId, tamanhoDaCasa, mapaDaMira, condicoesDaMira),
      // F3: a tira Transformação (com a prévia dos números da ficha dele).
      // C6: a forma em que o mestre decide os números não mostra prévia, e a que já espera o mestre fica apagada.
      formas: personagem !== null && sistema !== null ? formasComODecidirDoMestre(formasNoMenu(personagem, sistema, acoes, combate, requisitos), meuCombate?.formasEsperando) : [],
      // Tipos de habilidade F3: a tira Passivas (as ligadas vêm do recorte, `passivasAtivas`).
      passivas: passivasNoRecorte(personagem, sistema, estado.rodada, meuCombate, selosDoDono),
      // Fase 8: os itens que o host mandou (a frase e a mira, sem as peças); usar um gasta a ação da vez.
      itens: golpesDosItensDoJogador(meuCombate?.itens ?? [], acoes),
    }
  }, [cartaQueAge, personagem, sistema, combate, acoes, estado.cartas, estado.rodada, meuCombate, alvosPara, selosQueSomam, fichas, tamanhoDaCasa, mapaDaMira, condicoesDaMira, noTreino, criadas])

  const contrasNoMenu = useMemo<ContraNoMenu[]>(
    () =>
      // L3 (FORA): a ação da técnica ("Comando: Ataque! de Mira") leva o que ela deixa ao menu.
      contrasDoMenu.map((contra) => contraParaOMenu(contra, contra.atacanteTokenId === null ? (contra.origem === undefined ? 'alguém fora da vista' : 'alguém') : nomeDe(contra.atacanteTokenId))),
    [contrasDoMenu, nomeDe],
  )

  // ---- os lembretes das passivas (Tipos de habilidade F3): os de todas as fichas dele, com o nome quando ele tem mais de uma
  const comPassiva = conexao.passiva !== undefined
  const lembretes = useMemo<LembreteNaTela[]>(() => {
    if (!comPassiva) return []
    const varios = (estado.meus?.length ?? 0) > 1
    const itens: LembreteNaTela[] = []
    for (const meu of estado.meus ?? []) {
      const primeiro = meu.lembretes?.[0]
      if (primeiro === undefined) continue
      const dele = meus.find((candidato) => candidato.id === meu.personagemId)
      const selosDoDono = estado.cartas.find((carta) => carta.tokenId === primeiro.tokenId)?.selos?.length ?? 0
      const passivas = passivasNoRecorte(dele, sistema, estado.rodada, meu, selosDoDono)
      // U1: os alvos do lembrete do ponto de vista do DONO da passiva (na Arena, cada lado vê o outro como o outro lado).
      const cartaDoDono = estado.cartas.find((carta) => carta.tokenId === primeiro.tokenId && carta.bando === undefined) ?? null
      // E9 (rework das condições): o "Tentar sair" diz qual selo e como sai pelo que o recorte do dono traz (`meu.saidas`).
      // Bug do dono (30/11/2026): o SP dele agora, para o "Pagar" da saída "pagar OU teste" apagar sem o recurso.
      itens.push(...lembretesNaTela(meu.lembretes, passivas, alvosPara(cartaDoDono), varios ? nomeDe(primeiro.tokenId) : undefined, custosDasFormasNaTela(dele, sistema), undefined, meu.saidas, recursosParaSair(dele, sistema)))
    }
    return itens
  }, [comPassiva, estado.meus, estado.rodada, estado.cartas, meus, sistema, alvosPara, nomeDe])
  // ---- R1 (lote de 01/11): os lembretes da marca, de todas as fichas dele (o nome quando ele tem mais de uma).
  const pedirMarca = conexao.marcar
  // REQUISITOS E: os pedidos de ajuda dele (a caixa Aceitar/Recusar quando pediram a ele; o "Esperando" quando ele pediu).
  const ajudas = useMemo(() => (estado.meus ?? []).flatMap((meu) => meu.ajudas ?? []), [estado.meus])
  const pedirAjuda = conexao.ajuda
  // REQUISITOS E (G1, G2): a técnica que pede ajuda abre a escolha de quem ajuda ANTES de ir ao host (os aliados que esta tela vê).
  const [escolhendo, setEscolhendo] = useState<{ escolha: EscolhaDaAjuda; mandar: (ajudaDe: string) => boolean } | null>(null)
  const aliadosDaAjuda = useMemo<AliadoDaTela[]>(() => {
    if (cartaQueAge === undefined) return []
    // Na Arena a tela tem todas as cópias: só as do lado dele.
    const lado = estado.cartas.find((carta) => carta.tokenId === cartaQueAge.tokenId)?.equipe?.nome
    const vistos = new Set<string>([cartaQueAge.tokenId])
    const lista: AliadoDaTela[] = []
    for (const carta of estado.cartas) {
      if (vistos.has(carta.tokenId) || carta.personagemId === undefined || (lado !== undefined && carta.equipe?.nome !== lado)) continue
      vistos.add(carta.tokenId)
      const ficha = fichasInteiras.find((candidata) => candidata.id === carta.personagemId)
      if (ficha !== undefined) lista.push({ tokenId: carta.tokenId, personagem: ficha })
    }
    return lista
  }, [cartaQueAge, estado.cartas, fichasInteiras])
  const escolhaDaAjudaNaTela = (cartaoId: string, para: 'usar' | 'evoluir', respostas?: RespostasDoPedido): EscolhaDaAjuda | null => {
    if (noTreino || pedirAjuda === undefined || personagem === null || sistema === null || cartaQueAge === undefined) return null
    const cartao = cartaoDoPedido(personagem, cartaoId)
    if (cartao === undefined) return null
    return escolhaDaAjuda(cartao.requisitos, para, { ...contextoDoMenuDoJogador(personagem, sistema, cartaQueAge.tokenId, combate, meuCombate), aliados: vizinhosDaTela(aliadosDaAjuda, sistema) }, respostas)
  }
  const agirOuEscolher = (pedido: PedidoDeAcao): boolean => {
    if ((pedido.tipo === 'habilidade' || pedido.tipo === 'atacar') && pedido.ajudaDe === undefined) {
      const cartaoId = pedido.tipo === 'habilidade' ? pedido.cartaoId : pedido.armaId
      const escolha = cartaoId === null ? null : escolhaDaAjudaNaTela(cartaoId, 'usar', pedido.respostas)
      if (escolha !== null) {
        setEscolhendo({ escolha, mandar: (ajudaDe) => conexao.agir(vezDoPedido(pedido), { ...pedido, ajudaDe }) })
        return true
      }
    }
    return conexao.agir(vezDoPedido(pedido), pedido)
  }
  const marcas = useMemo<MarcaNaTela[]>(() => {
    if (pedirMarca === undefined) return []
    const varios = (estado.meus?.length ?? 0) > 1
    const itens: MarcaNaTela[] = []
    for (const meu of estado.meus ?? []) {
      const dele = meus.find((candidato) => candidato.id === meu.personagemId)
      for (const lembrete of meu.marcas ?? []) {
        // Bloco 19 (linha 9): o modificador automático do teste com o Muda atributo das passivas, como o menu dele (sem a
        // ordem, que o recorte não tem: decisão 45 (a)); o host rola com o dele (`bonusDaBatalhaNaCena`).
        const bonus = comOBonusDasPassivas(bonusDaBatalha(selosQueSomam, lembrete.tokenId), dele, sistema, combateDoJogador(meu, chave), nomesDosSelos(selosQueSomam, lembrete.tokenId))
        const item = marcaNaTela(lembrete, dele, sistema, nomeDe, bonus, varios ? nomeDe(lembrete.tokenId) : undefined)
        if (item !== null) itens.push(item)
      }
    }
    return itens
  }, [pedirMarca, estado.meus, meus, sistema, nomeDe, selosQueSomam, chave])
  // Na Arena o mestre opera tudo ("Vez de Lia"): aplica o "a cada turno" quando quiser, como na aba Batalha.
  const operaComoMestre = textoDaVez === 'vezDe'
  // A peça "De pé": a ficha dele que caiu a 0 e espera a resposta; e quem está de pé com 0 de vida não tomba no mapa.
  const responderQueda = conexao.queda
  const perguntasDaQueda = useMemo(
    () => (responderQueda === undefined ? [] : quedasDoRecorte({ combates: estado.meus, meus, emprestadas: aliados, sistema, selos: selosQueSomam, nomeDe, comNome: operaComoMestre || (estado.meus?.length ?? 0) > 1 })),
    [responderQueda, estado.meus, meus, aliados, sistema, selosQueSomam, nomeDe, operaComoMestre],
  )
  const segura = useCallback((tokenId: string) => estado.cartas.some((carta) => carta.tokenId === tokenId && carta.selos?.some((selo) => selo.nome === NOME_DO_DE_PE) === true), [estado.cartas])
  const tokenDaVez = cartaDaVez === undefined || cartaDaVez.bando !== undefined ? null : cartaDaVez.tokenId
  const noChao = useMemo(() => quemEstaNoChao(estado.cartas, tokenDaVez, vidaDe, segura, fichas.map((ficha) => ficha.id)), [estado.cartas, tokenDaVez, vidaDe, segura, fichas])

  // ---- Tipos de habilidade F4: o Evoluir na leitura das Habilidades. O jogador, só na vez dele (o contra-ataque guardado é
  // fora dela); na Arena o mestre opera e evolui sempre. A regra da ficha é a do host (`motivoDoEvoluirNaFicha`); ele confere de novo
  // e a recusa traz o motivo (a Melodia que a CAÇA pede só o host vê).
  const pedirEvolucao = conexao.evoluir
  const evoluir: EvoluirNaTela | undefined =
    pedirEvolucao === undefined || cartaQueAge === undefined || personagem === null || sistema === null
      ? undefined
      : {
          // REQUISITOS G: depois da ficha, o que falta do grupo "Para evoluir" que o recorte deixa ver (o que pergunta fica livre).
          motivo: (cartaoId, custo) =>
            !operaComoMestre && !estado.minhaVez
              ? 'Evoluir só na sua vez'
              : (motivoDoEvoluirNaFicha(personagem, sistema, meuCombate?.evoluidas, { cartaoId, custo }) ?? motivoDosRequisitosNoMenu(cartaoDoPedido(personagem, cartaoId)?.requisitos, 'evoluir', contextoDoMenuDoJogador(personagem, sistema, cartaQueAge.tokenId, combate, meuCombate))),
          perguntas: (cartaoId, respostas) => perguntasDosRequisitos(cartaoDoPedido(personagem, cartaoId)?.requisitos, 'evoluir', contextoDoMenuDoJogador(personagem, sistema, cartaQueAge.tokenId, combate, meuCombate), respostas),
          onEvoluir: (cartaoId, custo, extra) => {
            // O jogador não força: só as respostas vão.
            const pedido = { tipo: 'evoluir' as const, tokenId: cartaQueAge.tokenId, cartaoId, custo, ...(extra?.respostas === undefined ? {} : { respostas: extra.respostas }) }
            const escolha = escolhaDaAjudaNaTela(cartaoId, 'evoluir', extra?.respostas)
            if (escolha === null) return pedirEvolucao(pedido)
            setEscolhendo({ escolha, mandar: (ajudaDe) => pedirEvolucao({ ...pedido, ajudaDe }) })
            return true
          },
        }

  // ---- Invocação F3: a mira da invocação (as opções da ficha dele, o máximo pelo recorte) e o "esperando o mestre".
  const pedirInvocacao = conexao.invocar
  const minhasInvocacoes = meuCombate?.invocacoes
  const golpesDoMenu = menu?.habilidades
  const invocacao = useMemo<InvocarNoMenu | undefined>(() => {
    if (pedirInvocacao === undefined || cartaQueAge === undefined) return undefined
    const contar = (cartaoId: string, opcao: string) => (minhasInvocacoes ?? []).filter((item) => item.cartaoId === cartaoId && item.opcao === opcao).length
    return {
      leitura: (cartaoId) => invocacaoDaFicha(personagem, sistema, cartaoId),
      contar: (cartaoId, opcao) => contar(cartaoId, opcao.chave),
      motivo: (cartaoId) => {
        const daTecnica = golpesDoMenu?.find((golpe) => golpe.cartaoId === cartaoId)?.motivo ?? null
        // Decisão 10: o Ultra desta técnica já posto (o recorte diz a opção dos dele) recusa os comuns.
        const ultras = new Set((invocacaoDaFicha(personagem, sistema, cartaoId)?.opcoes ?? []).filter((opcao) => opcao.ultra).map((opcao) => opcao.chave))
        const ultraEmCampo = (minhasInvocacoes ?? []).some((item) => item.posto && item.cartaoId === cartaoId && ultras.has(item.opcao))
        return (opcao) => motivoNoJogador(opcao, contar(cartaoId, opcao.chave), ultraEmCampo, combate?.carga ?? 0, daTecnica)
      },
      onInvocar: (cartaoId, opcao, custo, acao) => pedirInvocacao(pedidoDeInvocacao(cartaQueAge.tokenId, cartaoId, opcao, custo, acao)),
      esperando: (minhasInvocacoes ?? []).filter((item) => !item.posto),
    }
  }, [pedirInvocacao, cartaQueAge, minhasInvocacoes, personagem, sistema, golpesDoMenu, combate])
  // Fora da vez (e com mais de uma ficha), a espera de todas as fichas dele fica na coluna dos lembretes.
  const esperandoOMestre = useMemo(() => (estado.meus ?? []).flatMap((meu) => (meu.invocacoes ?? []).filter((item) => !item.posto)), [estado.meus])
  // Construtor C6: as formas dele esperando o mestre decidir os números ("o mestre está decidindo").
  const formasEsperando = useMemo(() => (estado.meus ?? []).flatMap((meu) => meu.formasEsperando ?? []), [estado.meus])

  // ---- a reação
  const reacoes = useMemo(() => reacoesDaCaixa({ reacoes: estado.reacoes, cartas: estado.cartas, meus: estado.meus }, meus, sistema, nomeDe), [estado.reacoes, estado.cartas, estado.meus, meus, sistema, nomeDe])

  // Golpe novo esperando: a caixa abre sozinha (uma vez por golpe).
  const vistosGolpes = useRef(new Set<string>())
  useEffect(() => {
    let novo = false
    for (const reacao of reacoes) {
      const chaveDoGolpe = `${reacao.golpeId}:${reacao.tokenId}`
      if (!vistosGolpes.current.has(chaveDoGolpe)) {
        vistosGolpes.current.add(chaveDoGolpe)
        novo = true
      }
    }
    if (novo) {
      setLivre(false)
      setCaixaAberta(true)
    }
    if (reacoes.length === 0 && !livre) setCaixaAberta(false)
  }, [reacoes, livre])

  const minhaFicha = estado.cartas.find((carta) => carta.lado === 'eu' && carta.caiu !== true) ?? estado.cartas.find((carta) => carta.lado === 'eu')
  const bonusDaLivre = minhaFicha === undefined ? undefined : bonusDaReacaoDe(selosQueSomam, minhaFicha.tokenId)
  const reacoesNaCaixa: ReacaoNaCaixa[] =
    reacoes.length > 0
      ? reacoes
      : livre && minhaFicha !== undefined
        ? [{ golpeId: null, tokenId: minhaFicha.tokenId, atacante: '', nome: '', dano: null, ...(bonusDaLivre === undefined ? {} : { bonus: bonusDaLivre }) }]
        : []


  // Na SUA VEZ o menu novo espera a faixa sair (tocando ou ainda na fila); nos outros palcos ele só some e volta.
  /** A vez que vai com o pedido: o contra-ataque é fora da vez (`null`); o resto, a carta e a rodada de agora. */
  const vezDoPedido = (pedido: PedidoDeAcao): VezEsperada | null => (pedido.tipo !== 'concentrar' && pedido.contraDe !== undefined ? null : vez === null ? null : { cartaId: vez, rodada: estado.rodada })
  const mostrarMenu = cartaQueAge !== undefined && menu !== null && (estado.minhaVez || contras.length > 0) && palco !== 'suaVez'
  const noPalco = palco === null ? undefined : 'sim'
  // Conserto de 19/11/2026 (o contra-ataque): a vez dele ESPERA quem ganhou o contra-ataque nesta vez escolher o golpe. O
  // menu da vez fica montado atrás (sem clique nem mira), com o que já estava aberto, e volta igual quando o contra sai.
  const esperaContra = estado.minhaVez ? estado.esperaContra : undefined
  const esperandoOContra = esperaContra !== undefined
  // O contra-ataque dele fora da vez abre no MEIO do mapa (onde estava a caixa REAÇÃO), não na coluna do menu da vez.
  const contraNoMeio = !naVezDele && contras.length > 0 ? 'sim' : undefined
  // G1 (L2): o painel do bando dele, como o menu da vez: espera a faixa da vez sair.
  const mostrarBando = comando !== undefined && membrosDoComando.length > 0 && palco !== 'suaVez'

  // O menu mora à esquerda, centrado na altura, mas começa abaixo da faixa da
  // ordem (`.pp-batalha-faixa`, montada pelo PlayerView): a altura dela muda com
  // as cartas, então é medida e vai para `--pp-faixa-alto` no lugar do menu.
  // Os lembretes das passivas usam a mesma medida: moram logo abaixo da faixa.
  const lugarDoMenu = useRef<HTMLDivElement>(null)
  const lugarDoBando = useRef<HTMLDivElement>(null)
  const lugarDosLembretes = useRef<HTMLDivElement>(null)
  const comEspera = esperandoOMestre.length > 0 && conexao.invocar !== undefined
  const comFormaEsperando = formasEsperando.length > 0
  const comLembretes = lembretes.length > 0 || marcas.length > 0 || escolhendo !== null || (ajudas.length > 0 && pedirAjuda !== undefined) || ((comEspera || comFormaEsperando) && !mostrarMenu) || esperandoOContra
  useLayoutEffect(() => {
    const menus = [lugarDoMenu.current, lugarDoBando.current].filter((lugar) => lugar !== null)
    const avisos = lugarDosLembretes.current
    const faixa = document.querySelector<HTMLElement>(`.${CLASSE_DA_FAIXA}`)
    if ((menus.length === 0 && avisos === null) || faixa === null) return
    const medir = () => {
      const alto = `${faixa.offsetHeight}px`
      avisos?.style.setProperty('--pp-faixa-alto', alto)
      for (const menuNaTela of menus) {
        menuNaTela.style.setProperty('--pp-faixa-alto', alto)
        // Com lembrete, o menu começa abaixo dele (e do vão): nenhum botão da vez fica por baixo.
        menuNaTela.style.setProperty('--pp-lembretes-alto', avisos === null ? '0px' : `${avisos.offsetHeight + VAO_DOS_LEMBRETES}px`)
      }
    }
    medir()
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    observador?.observe(faixa)
    if (avisos !== null) observador?.observe(avisos)
    return () => observador?.disconnect()
  }, [mostrarMenu, mostrarBando, comLembretes])

  return (
    <>
      <EfeitosDaBatalha
        className="pp-batalha-efeitos"
        efeitos={efeitos}
        consulta={consulta}
        nomeDe={nomeDe}
        imagemDe={imagemDe}
        vez={
          vez === null || cartaDaVez === undefined
            ? null
            : {
                chave: `${vez}:${estado.rodada}`,
                nome: cartaDaVez.nome.trim() || nomeDe(cartaDaVez.tokenId),
                minha: estado.minhaVez && textoDaVez === 'suaVez',
                // D3: quem joga a vez. Toda vez que quem olha joga é do mesmo dono (na Arena, onde a faixa diz "Vez de Lia", o
                // mestre joga por todos): a seguinte toca a faixa curta. A vez dos outros fica sem dono: o recorte não diz quem a joga.
                dono: estado.minhaVez ? 'eu' : null,
                // A vez que quem olha joga (na Arena, todas): o menu dela entra depois da faixa, mesmo a "Vez de Lia".
                // G1 (L2): a vez do bando que ele comanda também (o painel do bando entra depois da faixa).
                comMenu: estado.minhaVez || comando !== undefined,
                ...(cartaDaVez.bando === undefined ? { tokenId: cartaDaVez.tokenId } : {}),
              }
        }
        onTremor={onTremor}
        onPalco={setPalco}
        vidaDe={vidaDe}
        segura={segura}
        noChao={noChao}
      />
      {mostrarMenu && !esperandoOContra && <div className="pp-batalha-veu" aria-hidden="true" data-palco={noPalco} />}
      {mostrarMenu && (
        <div ref={lugarDoMenu} className="pp-batalha-menu" data-palco={noPalco} data-contra={contraNoMeio} data-espera={esperandoOContra ? 'sim' : undefined} inert={esperandoOContra}>
          <MenuDaVez
            atras={esperandoOContra}
            key={naVezDele ? `${vez}:${estado.rodada}` : contraDeOutra !== undefined ? `contra:${contraDeOutra.golpeId}` : 'contra'}
            formasEsperando={formasEsperando}
            quem={cartaQueAge.nome.trim() || 'Você'}
            acoes={acoes}
            carga={combate?.carga ?? 0}
            medidores={menu.medidores}
            motivoDoConcentrar={acoes === null ? 'Fora da vez' : motivoDoConcentrar(combate, acoes, chave ?? '')}
            armas={menu.armas}
            armasDaMochila={
              onEquiparArma === undefined || !estado.minhaVez
                ? undefined
                : { armas: armasDaMochilaNoMenu(personagem), onEquipar: (vagaId, equipar) => equiparArma(cartaQueAge.tokenId, vagaId, equipar) }
            }
            // Itens refeitos, E6a: o Recarregar / Trocar bala, só na vez dele (gasta a ação da recarga; o host confere).
            recargas={
              recarregar === undefined || !naVezDele || vez === null
                ? undefined
                : { armas: recargasNoMenu(personagem, acoes, combate), onRecarregar: (armaId, balaId) => recarregar({ cartaId: vez, rodada: estado.rodada }, armaId, balaId) }
            }
            habilidades={menu.habilidades}
            itens={menu.itens}
            golpesDoContra={menu.contra}
            alvos={menu.alvos}
            contras={contrasNoMenu}
            onAgir={agirOuEscolher}
            // U2: o motivo da regra para o pedido recusado na hora, lido com a mesma vez do pedido.
            motivoDaRecusa={motivoDaRecusa === undefined ? undefined : (pedido) => motivoDaRecusa(vezDoPedido(pedido), pedido)}
            avisoDaRecusa={avisoDaRecusa}
            onZerarCarga={zerarCarga === undefined || personagemId === undefined ? undefined : () => zerarCarga(personagemId)}
            onEncerrar={naVezDele && vez !== null ? () => conexao.passarVez(vez, estado.rodada) : undefined}
            alvoDoMapa={alvoDoMapa}
            {...(soSeNoAlvo === undefined ? {} : { soSeNoAlvo })}
            onMirando={onMirando}
            consulta={consulta}
            // U1: na Arena quem opera é o mestre: a mira diz o lado de cada alvo ("quem usa", "outro lado") e a ajuda
            // no outro lado pede um toque a mais, como na vez do NPC no mapa.
            doMestre={operaComoMestre}
            formas={menu.formas}
            personagemId={personagemId ?? null}
            passivas={conexao.passiva === undefined || menu.passivas.length === 0 ? undefined : { itens: menu.passivas, tokenId: cartaQueAge.tokenId, sistema, onPedir: conexao.passiva }}
            evoluir={evoluir}
            invocacao={invocacao}
            {...(conexao.semInvocar === undefined ? {} : { motivoSemInvocar: conexao.semInvocar })}
            // A peça "De pé": o dado que falha no começo da vez derruba com a vez na mão; o host recusa o resto (`travaDaQueda`).
            travado={travaDosSelos(estado.cartas.find((carta) => carta.tokenId === cartaQueAge.tokenId)?.selos) ?? (cartaQueAge.caiu === true && personagem !== null && podeFicarDePe(personagem) ? MOTIVO_DE_QUEM_CAIU : null)}
          />
        </div>
      )}
      {mostrarBando && comando !== undefined && agirComInvocado !== undefined && (
        <div ref={lugarDoBando} className="pp-batalha-menu" data-palco={noPalco}>
          <section className="bt-secao" aria-label={`Vez de ${cartaDaVez?.nome.trim() || 'Bando'}`}>
            <PainelDoBando
              key={`${comando.cartaId}:${estado.rodada}`}
              nome={cartaDaVez?.nome.trim() || 'Bando'}
              cor={null}
              membros={membrosDoComando}
              onAgir={(tokenId, pedido) => agirComInvocado({ cartaId: comando.cartaId, rodada: estado.rodada }, tokenId, pedido)}
              onEncerrar={() => conexao.passarVez(comando.cartaId, estado.rodada)}
              consulta={consulta}
              alvoDoMapa={alvoDoMapa}
            />
          </section>
        </div>
      )}
      {comLembretes && (conexao.passiva !== undefined || comEspera || comFormaEsperando || marcas.length > 0 || esperandoOContra) && (
        <div ref={lugarDosLembretes} className="pp-batalha-lembretes" data-palco={noPalco}>
          {esperaContra !== undefined && (
            <p className="bt-vez__espera" role="status">
              <span className="bt-vez__espera-ponto" aria-hidden="true" />
              {esperaContra.tokenId === null ? 'Alguém fora da vista' : nomeDe(esperaContra.tokenId)} contra-atacou: esperando o golpe. Depois a vez volta para você.
            </p>
          )}
          {comFormaEsperando && !mostrarMenu && (
            <p className="bt-vez__espera" role="status">
              <span className="bt-vez__espera-ponto" aria-hidden="true" />
              {textoDoMestreDecidindo(formasEsperando)}
            </p>
          )}
          {comEspera && !mostrarMenu && (
            <p className="bt-vez__espera" role="status">
              <span className="bt-vez__espera-ponto" aria-hidden="true" />
              Esperando o mestre pôr no mapa: {textoDaEspera(esperandoOMestre)}
            </p>
          )}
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
          {ajudas.length > 0 && pedirAjuda !== undefined && <PedidosDeAjuda itens={ajudas} onPedir={pedirAjuda} />}
          {marcas.length > 0 && pedirMarca !== undefined && <LembretesDaMarca itens={marcas} onResponder={pedirMarca} />}
          {lembretes.length > 0 && conexao.passiva !== undefined && <LembretesDaPassiva itens={lembretes} sistema={sistema} aplicarLivre={operaComoMestre} onPedir={conexao.passiva} />}
        </div>
      )}
      {responderQueda !== undefined && <PerguntaDaQueda itens={perguntasDaQueda} onResponder={responderQueda} lugar="centro" palco={noPalco} consulta={consulta} />}
      <div className="pp-batalha-reacao-botao">
        <BotaoDeReacao
          esperando={reacoes.length}
          aberta={caixaAberta}
          onAbrir={() => {
            if (caixaAberta) {
              setCaixaAberta(false)
              setLivre(false)
              return
            }
            setLivre(reacoes.length === 0)
            setCaixaAberta(true)
          }}
        />
      </div>
      {caixaAberta && reacoesNaCaixa.length > 0 && (
        <div className="pp-batalha-reacao" data-palco={noPalco}>
          <CaixaDeReacao
            reacoes={reacoesNaCaixa}
            onPedir={(pedido) => {
              const saiu = conexao.reagir(pedido)
              // A reação livre vira efeito sobre a ficha: a caixa sai.
              if (saiu && pedido.tipo === 'rolar' && pedido.golpeId === null) {
                setLivre(false)
                setCaixaAberta(false)
              }
              return saiu
            }}
            onFechar={() => {
              setCaixaAberta(false)
              setLivre(false)
            }}
          />
        </div>
      )}
      <AvisoDaRecusa recusa={recusaDaMochila ?? recusa} />

    </>
  )
}
