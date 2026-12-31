import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'
import { GRADE_MEDIA } from '../arena/grade'
import { chaveDaVez, type InvocacaoPendente, type PedidoDeAcao, type PedidoDeInvocacao, type PedidoDeMarca, type PedidoDePassiva, type PedidoDeReacao, type RespostaDaQueda } from '../batalha/combate'
import { idDoCartaoDoItem } from '../batalha/itemNaBatalha'
import { cartaDaVez, combatentesIniciais, seguraDePe, type AutorDaAcao, type TurnosDaCena } from '../batalha/turnos'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { numeroDaFicha } from '../personagem'
import type { CondicaoPropria } from '../../types/map'
import { recursoDeVida, vidaDoPersonagem, type VidaDaFicha } from '../vidaDaFicha'
import { fimDaLuta, noLadoDeAgora, type FimDaLuta, type MesaParaOFim, type RelogioDaLuta, type TetosDaLuta } from './fimDaLuta'
import { arrastadosPor } from '../batalha/agarrao'
import { casaParaOInvocado, criarMesaEmMemoria, GRADE_DO_TREINO, mapaDaGrade, pontoDaCasaDoTreino, soOsDoisLados, type CasaDoTreino, type FrentesDaLuta, type LadoDaLuta, type LadoDoTreino, type LutadoresDaLuta, type MesaDaLuta, type PosicoesDaLuta } from './mesaEmMemoria'
import { caminhoDoAndar } from './movimentoDoRobo'
import { OPCOES_DE_HOJE, type OpcoesDoRobo } from './opcoesDoRobo'
import { alvoDoCanhao } from './canhaoNaLuta'
import { ceuDaLuta, lavaDaLuta } from './ceuDaLuta'
import { comecarCaidos } from './quedaNaLuta'
import { quedaDoRobo } from './doRobo/queda'
import { contraDoRobo, decisoesDasFormasDoMestre, jogadaDoRobo, marcaDoRobo, passivasDoRobo, type AndarDoRobo, type JogadaDoRobo, type MapaDaVista, type VistaDoRobo } from './robo'
import { pegadaDaCasa, type Casa } from '../batalha/area'
import { casasDaMuralha, casasDasArmadilhasQueEvita, mapaComAMuralha, paredesDaMuralha } from '../batalha/zona'
import { mesmoLadoNaBatalha, quemLutaPeloDono } from '../batalha/equipes'
import { concentrarParaInvocar, golpesDoBando, invocacoesDoRobo } from './roboDosInvocados'
import { gruposParaEscolha } from '../caracteristicas/companions'
import { fichaComOsCompanions } from '../caracteristicas/naBatalha'
import { criarSorteio, retomarSorteio, type EstadoDoSorteio, type Sorteio } from './sorteio'

/**
 * A LUTA AUTOMÁTICA DO TREINO (LOBBY v2, fatia T3 de
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2): todas as vagas jogadas
 * pelo robô (`robo.ts`), sobre a MESMA regra da batalha One Piece do app
 * (`criarBatalhaStore`, a fábrica da T1) e a mesa em memória com as cópias
 * (`mesaEmMemoria.ts`): a ficha de verdade nunca é tocada.
 *
 * Um PASSO é uma chamada à batalha: a resposta ao lembrete da marca (o teste,
 * o SP ou "Agora não"; B3 do balanceador completo, como em `luta.ts`), uma
 * reação (rolar ou escolher a saída), uma passiva (o lembrete respondido, ou a
 * que o gatilho deixou pronta), um golpe (ou a cura, a forma, a ajuda e o
 * concentrar do robô), ou passar a vez. O robô joga com as opções do pedido
 * (`opcoesDoRobo.ts`; sem elas, as de hoje). Depois de cada passo, `fimDaLuta` decide se
 * acabou (vitória, todos caídos, ou tempo pelos tetos de rodada e de passo:
 * é o teto que garante que a luta sempre para).
 *
 * Mesma semente = mesma luta: o d20 sai do sorteio com semente (`sorteio.ts`)
 * e o robô não decide por id aleatório. A luta pausa a qualquer passo
 * (`gravar`: só dados, vai a JSON) e volta por `retomarLuta`, terminando igual.
 *
 * N LADOS (Arena multijogador, fatia F2): os mesmos passos com até 12 lados
 * (`montarLutadoresDaLuta`); os tipos seguem o lado dos lutadores, e o
 * padrão é o treino de 2 lados.
 *
 * Sem DOM e sem Tauri: roda no navegador, num worker (T4) e no vitest.
 */

/** A chave da cena da batalha do treino (a store do treino só tem esta). */
export const CENA_DO_TREINO = 'treino'
/** L8 (ARM): nenhuma armadilha à vista (o caminho de sempre, sem conta). */
const SEM_ARMADILHAS: ReadonlySet<string> = new Set()

/** Quem age no registro: a luta automática é do mestre da mesa em memória (como a arena, `AUTOR_DA_ARENA`). */
export const AUTOR_DO_ROBO: AutorDaAcao = { tipo: 'mestre' }

/** Os tetos de sempre: 30 rodadas, ou 3000 passos (uma vez de 6×6 com os golpes e as reações fica bem abaixo de 100). */
export const TETOS_DO_TREINO: TetosDaLuta = { rodadas: 30, passos: 3_000 }

/** A versão do formato da luta gravada. B7: a 2 leva as casas das fichas (`posicoes`, com o mapa); a 1 continua lida, sem mapa. */
export const VERSAO_DA_LUTA_GRAVADA = 2

/** As versões que `retomarLuta` lê. */
const VERSOES_LIDAS: ReadonlySet<unknown> = new Set([1, VERSAO_DA_LUTA_GRAVADA])

/** O que a luta precisa para começar. */
export interface PedidoDeLuta<L extends LadoDaLuta = LadoDoTreino> {
  /** O sistema do livro (One Piece). */
  sistema: SistemaDeRpg | null
  /** As vagas e as cópias (`montarLutadores`, ou `montarLutadoresDaLuta` com mais lados). */
  lutadores: LutadoresDaLuta<L>
  /** Inteiro de 0 a `SEMENTE_MAX` (`sorteio.ts`). */
  semente: number
  /** Ausente = `TETOS_DO_TREINO`. */
  tetos?: TetosDaLuta
  /** O que o robô considera (B3 do balanceador completo). Ausente = `OPCOES_DE_HOJE` (o robô de antes). */
  opcoes?: OpcoesDoRobo
  /**
   * B4: o catálogo do mestre (as condições criadas), que a mesa oferece por `catalogoDeCondicoes` quando a opção
   * `condicoesDoMestre` está ligada. Ausente, ou a opção desligada = a condição criada vale só pelo nome.
   */
  catalogo?: readonly CondicaoPropria[]
}

/** Os golpes que a carta da vez já deu: a chave da vez (`chaveDaVez`) e quantos. */
export interface GolpesDaVez {
  chave: string
  golpes: number
}

/** A luta pausada, só dados: vai a JSON e volta por `retomarLuta` com o mesmo sistema. */
export interface LutaGravada<L extends LadoDaLuta = LadoDoTreino> {
  /** 1 = a luta pausada antes da B7 (sem mapa); 2 = a de agora. */
  versao: 1 | typeof VERSAO_DA_LUTA_GRAVADA
  lutadores: LutadoresDaLuta<L>
  cena: BatalhaDaCena
  sorteio: EstadoDoSorteio
  passos: number
  tetos: TetosDaLuta
  golpesDaVez: GolpesDaVez | null
  /** A rodada do último tiro de canhão de cada lado. Ausente = nenhum atirou. */
  canhaoNaRodada?: Partial<Record<LadoDaLuta, number>>
  /** B7: a casa de cada token (só com o mapa); ausente = a luta sem mapa, ou a fichas nas casas iniciais. */
  posicoes?: PosicoesDaLuta
  /** B7b: a frente de cada token (só com o mapa); ausente = a gravada de antes da B7b: cada ficha olha para o meio da grade. */
  frentes?: FrentesDaLuta
  /**
   * L7h do laboratório (fila nº 14e (b)): as casas de um objeto Metálico do mapa (a grade de ferro) para o "há metal ali?"
   * do Passo de Tração (só com o mapa). Ausente = sem objeto de metal: só as fichas contam, como antes.
   */
  metal?: readonly CasaDoTreino[]
}

/** O que um passo fez. "parado" = não havia vez nem reação esperando (o passo conta, e o teto acaba a luta). */
export type PassoDaLuta =
  /** B3: o lembrete da marca respondido (fora da vez): a ficha que acertou e o cartão da passiva da marca. */
  | { tipo: 'marcar'; tokenId: string; cartaoId: string; pedido: PedidoDeMarca }
  /** A peça "De pé": quem caiu a 0 respondeu (a técnica ativada, ou `null` = caiu). */
  | { tipo: 'queda'; tokenId: string; pedido: RespostaDaQueda }
  | { tipo: 'reagir'; pedido: PedidoDeReacao; aceito: boolean }
  /** R2: a passiva do robô (fora da vez, sem gastar ação): o lembrete respondido ou a passiva ativada. */
  | { tipo: 'passiva'; pedido: PedidoDePassiva }
  | { tipo: 'agir'; tokenId: string; pedido: PedidoDeAcao }
  /** O tiro de canhão da vez (a opção `canhao`): gastou a Simples de `tokenId` e tirou `dano` do alvo. */
  | { tipo: 'canhao'; tokenId: string; alvoTokenId: string; dano: number }
  /** L2: o dono invocou (a opção `invocacao`) e `postos` nasceram na grade, colados nele. */
  | { tipo: 'invocar'; tokenId: string; pedido: PedidoDeInvocacao; postos: number }
  /** L2: um membro do bando golpeou na carta do bando; o dano dele conta na linha do dono (`donoTokenId`). */
  | { tipo: 'bando'; donoTokenId: string; tokenId: string; pedido: PedidoDeAcao }
  /** B7 (opção `mapa`): a ficha da vez andou `blocos` casas (somadas no Mov da vez); `semLimite` = a ficha sem rank de Agilidade andou pelo teto do robô. */
  | {
      tipo: 'andar'
      tokenId: string
      de: CasaDoTreino
      para: CasaDoTreino
      blocos: number
      semLimite: boolean
      /** B7b (o Agarrão com "arrasta"): os tokens que vieram junto. Ausente = ninguém. */
      arrastados?: readonly string[]
      /** B7b: o andar fora da vez, com o contra-ataque guardado (o Mover com `contraDe`). Ausente = o andar da vez. */
      contraDe?: string
    }
  | { tipo: 'passarVez'; tokenId: string; aceito: boolean }
  | { tipo: 'parado' }

/** Uma vaga no fim da luta: a vida da cópia (`null` = sem vida legível). */
export interface LutadorNoResumo<L extends LadoDaLuta = LadoDoTreino> {
  vaga: string
  lado: L
  nome: string
  vida: VidaDaFicha | null
  /** Acabou a luta de pé pela peça "De pé", com 0 de vida. Ausente = vale a vida. */
  dePe?: true
}

/** Como a luta acabou. Sem id nem hora: duas lutas com a mesma semente dão o mesmo resumo. */
export interface ResumoDaLuta<L extends LadoDaLuta = LadoDoTreino> {
  semente: number
  fim: FimDaLuta<L>
  /** A rodada da ordem no fim. */
  rodada: number
  passos: number
  /** Quantos d20 saíram do sorteio. */
  d20: number
  lutadores: readonly LutadorNoResumo<L>[]
  /** O texto de cada linha do registro, da mais velha à mais nova (as últimas `REGISTRO_MAX`). */
  registro: readonly string[]
}

export interface LutaEmAndamento<L extends LadoDaLuta = LadoDoTreino> {
  /** Um passo; `null` = a luta já tinha acabado (nada muda). */
  passo(): PassoDaLuta | null
  /** Passos até acabar; o resumo. */
  terminar(): ResumoDaLuta<L>
  /** Como acabou, ou `null` se continua. */
  fim(): FimDaLuta<L> | null
  relogio(): RelogioDaLuta
  /** A cena da batalha de agora (a ordem, os golpes, o registro). */
  cena(): BatalhaDaCena
  /** A mesa em memória (as vagas e as cópias de agora). */
  mesa(): MesaDaLuta<L>
  /** A luta de agora, só dados (cópia funda). */
  gravar(): LutaGravada<L>
  /** O resumo; `null` enquanto a luta não acabou. */
  resumo(): ResumoDaLuta<L> | null
}

interface EstadoDoRelogio {
  passos: number
  tetos: TetosDaLuta
  golpesDaVez: GolpesDaVez | null
  canhaoNaRodada?: Partial<Record<LadoDaLuta, number>>
}

function lojaDoTreino(mesa: MesaDaLuta, sorteio: Sorteio): LojaDaBatalha {
  // REQUISITOS E: no treino o pedido ao aliado fica "Só na mesa".
  return criarBatalhaStore(mesa, { rolarD20: () => sorteio.d20(), outraBatalhaLigada: () => false, treino: true })
}

function lutadoresNoResumo<L extends LadoDaLuta>(mesa: MesaDaLuta<L>, quedas: TurnosDaCena['quedas']): LutadorNoResumo<L>[] {
  const recurso = recursoDeVida(mesa.sistema())
  const porId = new Map(mesa.personagens().map((personagem) => [personagem.id, personagem]))
  return mesa.vagas().map((vaga) => {
    const copia = porId.get(vaga.personagemId)
    const vida = copia === undefined || recurso === null ? null : vidaDoPersonagem(copia, recurso)
    return { vaga: vaga.id, lado: vaga.lado, nome: copia?.nome ?? vaga.id, vida, ...(seguraDePe(quedas, vaga.personagemId) ? { dePe: true } : {}) }
  })
}

/** A luta sobre a mesa, o sorteio e a store já com a cena ligada (nova ou retomada), com o robô das `opcoes`. */
function lutaSobre<L extends LadoDaLuta>(mesa: MesaDaLuta<L>, sorteio: Sorteio, loja: LojaDaBatalha, inicial: EstadoDoRelogio, opcoes: OpcoesDoRobo): LutaEmAndamento<L> {
  let { passos, golpesDaVez } = inicial
  const { tetos } = inicial
  const canhaoNaRodada: Partial<Record<LadoDaLuta, number>> = { ...inicial.canhaoNaRodada }

  const cenaDeAgora = (): BatalhaDaCena => {
    const cena = loja.getState().cenas[CENA_DO_TREINO]
    if (cena === undefined) throw new RangeError('a batalha do treino não está ligada')
    return cena
  }
  const relogio = (): RelogioDaLuta => ({ rodada: cenaDeAgora().turnos.rodada, passos })
  // L6 do laboratório (LAD): o fim conta cada um pelo lado em que luta agora (o encantado e o erguido, pelo de quem os pôs):
  // o lado que só tem de pé o erguido do outro já perdeu, e a luta não corre até o teto de tempo.
  const mesaDoFim: MesaParaOFim<L> = noLadoDeAgora({ vagas: () => mesa.vagas(), personagens: () => mesa.personagens(), sistema: () => mesa.sistema() }, () => loja.getState().cenas[CENA_DO_TREINO]?.turnos)
  let fim = fimDaLuta(mesaDoFim, relogio(), tetos)

  const golpesNaVez = (chave: string): number => (golpesDaVez !== null && golpesDaVez.chave === chave ? golpesDaVez.golpes : 0)

  /** L2: o "Colocar" do robô: cada pendência nasce na casa livre mais perto do dono; devolve quantas nasceram. */
  const colocarPendentes = (so: (pendente: InvocacaoPendente) => boolean = () => true): number => {
    let postos = 0
    for (const pendente of (cenaDeAgora().turnos.invocacoes ?? []).filter(so)) {
      const grade = soOsDoisLados(mesa.vagas()) ? GRADE_DO_TREINO : GRADE_MEDIA
      const casa = casaParaOInvocado(mesa.tokens(), pendente.donoTokenId, grade)
      if (casa !== null && loja.getState().colocarInvocado(CENA_DO_TREINO, pendente.id, pontoDaCasaDoTreino(casa)) !== null) postos += 1
    }
    return postos
  }

  /** L2 (opção `invocacao`): na vez do dono, a invocação antes do golpe; na carta do bando, o golpe de cada membro. `null` = nada disso. */
  const invocadosNaVez = (vista: VistaDoRobo, jogada: Extract<JogadaDoRobo, { tipo: 'vez' }>, chave: string): PassoDaLuta | null => {
    const carta = cartaDaVez(vista.turnos)
    if (carta === null || carta.id !== jogada.esperado.cartaId) return null
    for (const pedido of invocacoesDoRobo(vista, carta, opcoes)) {
      if (!loja.getState().invocar(CENA_DO_TREINO, AUTOR_DO_ROBO, pedido)) continue
      golpesDaVez = { chave, golpes: golpesNaVez(chave) + 1 }
      return { tipo: 'invocar', tokenId: jogada.tokenId, pedido, postos: colocarPendentes() }
    }
    // L2: a opção que só não sai pela carga (o Ultra): o dono concentra antes do golpe, até a carga dela.
    const concentrar = concentrarParaInvocar(vista, carta, opcoes)
    if (concentrar !== null && loja.getState().agir(CENA_DO_TREINO, AUTOR_DO_ROBO, jogada.esperado, concentrar)) {
      golpesDaVez = { chave, golpes: golpesNaVez(chave) + 1 }
      return { tipo: 'agir', tokenId: jogada.tokenId, pedido: concentrar }
    }
    const donoDoBando = carta.bando?.donoTokenId
    if (donoDoBando === undefined) return null
    for (const golpe of golpesDoBando(vista, carta, opcoes)) {
      if (!loja.getState().agirComInvocado(CENA_DO_TREINO, jogada.esperado, golpe.tokenId, golpe.pedido)) continue
      golpesDaVez = { chave, golpes: golpesNaVez(chave) + 1 }
      return { tipo: 'bando', donoTokenId: donoDoBando, tokenId: golpe.tokenId, pedido: golpe.pedido }
    }
    return null
  }

  /**
   * Bloco 18 (opção `contornar`): o token caído (a vida a 0 ou menos), que no andar do robô não tapa a casa. A ficha sem
   * vida no sistema nunca cai (como `tokensCaidos`).
   */
  const vidaDaMesa = recursoDeVida(mesa.sistema())
  const caiuNaMesa = (tokenId: string): boolean => {
    const personagemId = mesa.tokens().find((token) => token.id === tokenId)?.characterId
    const personagem = personagemId === undefined ? undefined : mesa.personagens().find((candidato) => candidato.id === personagemId)
    const vida = personagem === undefined || vidaDaMesa === null ? null : vidaDoPersonagem(personagem, vidaDaMesa)
    return vida !== null && vida.atual <= 0 && !seguraDePe(cenaDeAgora().turnos.quedas, personagemId ?? null)
  }

  /** Quem o canhão de `lado` acerta quando ninguém tem golpe: o inimigo de pé com menos vida. */
  const maisFeridoContra = (lado: L): string | null => {
    const vidas = mesa.vagas().flatMap((vaga) => {
      const copia = mesa.personagens().find((personagem) => personagem.id === vaga.personagemId)
      const vida = vaga.lado === lado || copia === undefined || vidaDaMesa === null ? null : vidaDoPersonagem(copia, vidaDaMesa)
      return vida === null || vida.atual <= 0 ? [] : [{ tokenId: vaga.tokenId, vida: vida.atual }]
    })
    return vidas.reduce<(typeof vidas)[number] | null>((menor, uma) => (menor === null || uma.vida < menor.vida ? uma : menor), null)?.tokenId ?? null
  }

  /** B7 (opção `mapa`): a casa de cada ficha pela mesa de agora, como o robô a lê. `null` = a luta sem mapa. */
  const mapaDaVista: MapaDaVista | null = !opcoes.mapa || mesa.andar === undefined
    ? null
    : {
        pegada: (tokenId) => {
          const token = mesa.tokens().find((candidato) => candidato.id === tokenId)
          return token === undefined ? null : pegadaDaCasa(token)
        },
        // L7 (MUR, aviso da B7): a casa da Muralha conta como ocupada (o robô não para nela) e, na "passagem e visão", como
        // parede para o alcance dele (o mesmo mapa do host, `mapaComAMuralha`).
        // L8 (ARM): e a casa da armadilha que ele vê e que o pega (o robô não para nela; a escondida dos outros, ele pisa).
        ocupada: (casa, menos) => mesa.tokens().some((token) => token.id !== menos && token.col === casa.col && token.row === casa.row) || muralhaAgora().some((parede) => parede.col === casa.col && parede.row === casa.row) || armadilhasQueEvita(menos).has(`${casa.col},${casa.row}`),
        // Bloco 18 (opção `contornar`): no andar, a casa de quem caiu não tapa (o resto da `ocupada` vale igual).
        ...(opcoes.contornar ? { ocupadaNoAndar: (casa: Casa, menos: string) => mesa.tokens().some((token) => token.id !== menos && token.col === casa.col && token.row === casa.row && !caiuNaMesa(token.id)) || muralhaAgora().some((parede) => parede.col === casa.col && parede.row === casa.row) || armadilhasQueEvita(menos).has(`${casa.col},${casa.row}`) } : {}),
        get alcance() {
          // Refeito só quando as zonas mudam: o robô lê o alcance muitas vezes por vez (o portão de tempo da B7).
          const zonas = loja.getState().cenas[CENA_DO_TREINO]?.turnos.zonas
          if (alcanceGuardado === null || alcanceGuardado.zonas !== zonas) {
            const semMuralha = mapaDaGrade(mesa.grade())
            alcanceGuardado = { zonas, mapa: mapaComAMuralha(semMuralha, zonas) ?? semMuralha }
          }
          return alcanceGuardado.mapa
        },
        get paredes() {
          return paredesDaMuralha(muralhaAgora(), 1)
        },
        // L7h (fila nº 14e (b)): a grade de ferro do treino (`comMapa.metal`), a mesma que o host lê no "há metal ali?".
        get casasDeMetal() {
          return mesa.casasDeMetal?.(CENA_DO_TREINO, '') ?? []
        },
      }
  let alcanceGuardado: { zonas: TurnosDaCena['zonas']; mapa: MapaDaVista['alcance'] } | null = null
  /** L7 (MUR): as casas da Muralha na luta de agora. */
  function muralhaAgora(): Casa[] {
    return casasDaMuralha(loja.getState().cenas[CENA_DO_TREINO]?.turnos.zonas)
  }
  /** L8 (ARM): as casas ("col,row") das armadilhas que `tokenId` vê e que o pegam; refeitas só quando as zonas mudam (o portão de tempo da B7). */
  let armadilhasGuardadas: { zonas: TurnosDaCena['zonas']; porToken: Map<string, ReadonlySet<string>> } | null = null
  /** B10i (opção `pisaNaArmadilha`): o token que, nesta vez, pisa nas armadilhas à vista (não as evita); `null` = ninguém. */
  let pisando: string | null = null
  function armadilhasQueEvita(tokenId: string): ReadonlySet<string> {
    if (tokenId === pisando) return SEM_ARMADILHAS
    const turnos = loja.getState().cenas[CENA_DO_TREINO]?.turnos
    const zonas = turnos?.zonas
    if (turnos === undefined || zonas === undefined || !zonas.some((zona) => zona.armadilha !== undefined)) return SEM_ARMADILHAS
    if (armadilhasGuardadas === null || armadilhasGuardadas.zonas !== zonas) armadilhasGuardadas = { zonas, porToken: new Map() }
    const guardada = armadilhasGuardadas.porToken.get(tokenId)
    if (guardada !== undefined) return guardada
    const lados = { equipes: mesa.equipes(), personagens: mesa.personagens(), invocados: quemLutaPeloDono(turnos) }
    const personagemId = mesa.tokens().find((token) => token.id === tokenId)?.characterId ?? null
    const casas = new Set(casasDasArmadilhasQueEvita(zonas, { tokenId, personagemId }, (deQuem, outro) => mesmoLadoNaBatalha(deQuem, outro, lados)).map((casa) => `${casa.col},${casa.row}`))
    armadilhasGuardadas.porToken.set(tokenId, casas)
    return casas
  }

  /**
   * B7: o andar do robô é um passo da luta: a ficha vai para a casa pelo passo da batalha do app (`caminhoDoAndar`) e os
   * blocos somam no Mov da vez (`somarCaminho`, depois de a mesa mudar: a aura e a zona da gravação leem a casa nova).
   * `null` = não andou (a casa ficou ocupada no meio): a vez segue com os golpes.
   */
  const andarNaMesa = (andar: AndarDoRobo, contraDe?: string): PassoDaLuta | null => {
    if (mapaDaVista === null || mesa.andar === undefined) return null
    const { colunas, linhas } = mesa.grade()
    const { ocupadaNoAndar } = mapaDaVista
    const ocupada = (casa: Casa): boolean => (ocupadaNoAndar === undefined ? mapaDaVista.ocupada(casa, andar.tokenId) : ocupadaNoAndar(casa, andar.tokenId))
    const feito = caminhoDoAndar(andar.de, andar.para, colunas, linhas, ocupada, mapaDaVista.paredes)
    if (feito === null || !mesa.andar(andar.tokenId, feito.para, true, ocupadaNoAndar === undefined ? undefined : caiuNaMesa)) return null
    const arrastados = arrastarJunto(andar.tokenId, andar.de, feito.para)
    loja.getState().somarCaminho(CENA_DO_TREINO, andar.tokenId, feito.blocos, feito.caminho)
    return {
      tipo: 'andar',
      tokenId: andar.tokenId,
      de: andar.de,
      para: feito.para,
      blocos: feito.blocos,
      semLimite: andar.semLimite,
      ...(arrastados.length === 0 ? {} : { arrastados }),
      ...(contraDe === undefined ? {} : { contraDe }),
    }
  }

  /**
   * B7b (sobra 7 da AGR): quem segura com "arrasta" (`arrastadosPor`) andou de `de` para `para`: cada agarrado anda o
   * mesmo tanto, ou vai para a casa que quem segura deixou, como na Arena (`comOsArrastados` em `stores/arenaStore.ts`).
   * O arrastado não vira (é levado) e não soma caminho (não andou na vez dele). Devolve os tokens que vieram.
   */
  const arrastarJunto = (tokenId: string, de: CasaDoTreino, para: CasaDoTreino): string[] => {
    const andar = mesa.andar
    const { turnos } = cenaDeAgora()
    const quem = turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null
    if (andar === undefined || quem === null) return []
    const vieram: string[] = []
    for (const preso of arrastadosPor(turnos.selos, quem)) {
      const token = preso === tokenId ? undefined : mesa.tokens().find((candidato) => candidato.id === preso)
      if (token === undefined) continue
      const mesmoPasso = { col: token.col + para.col - de.col, row: token.row + para.row - de.row }
      if (andar(preso, mesmoPasso, false) || andar(preso, de, false)) vieram.push(preso)
    }
    return vieram
  }

  /** B9b (e), B10g-2: a luta de teste não tem mestre; a forma do mestre que o robô pediu liga com os números de partida. */
  const decidirAsFormasDoMestre = (): void => {
    for (const { pendenteId, decisao } of decisoesDasFormasDoMestre(cenaDeAgora().turnos, mesa.personagens(), () => true)) loja.getState().decidirForma(CENA_DO_TREINO, pendenteId, decisao)
  }

  /** 25/12 (opção `canhao`): o tiro no lugar do golpe que tira menos, um por rodada de cada lado. `null` = golpeia como sempre. */
  const tiroNaVez = (jogada: Extract<JogadaDoRobo, { tipo: 'vez' }>): PassoDaLuta | null => {
    const lado = mesa.vagas().find((vaga) => vaga.tokenId === jogada.tokenId)?.lado
    const dano = !opcoes.canhao ? 0 : lado === 'a' ? (opcoes.canhoes?.a ?? 0) : lado === 'b' ? (opcoes.canhoes?.b ?? 0) : 0
    if (lado === undefined || dano === 0 || canhaoNaRodada[lado] === jogada.esperado.rodada) return null
    const alvoTokenId = alvoDoCanhao(jogada.golpes, dano, maisFeridoContra(lado))
    if (alvoTokenId === null) return null
    if ('recusa' in loja.getState().tiroDeCanhao(CENA_DO_TREINO, jogada.tokenId, true)) return null
    canhaoNaRodada[lado] = jogada.esperado.rodada
    loja.getState().darDano(CENA_DO_TREINO, AUTOR_DO_ROBO, alvoTokenId, dano)
    return { tipo: 'canhao', tokenId: jogada.tokenId, alvoTokenId, dano }
  }

  const executar = (jogada: JogadaDoRobo | null, vista: VistaDoRobo): PassoDaLuta => {
    if (jogada === null) return { tipo: 'parado' }
    if (jogada.tipo === 'reagir') return { tipo: 'reagir', pedido: jogada.pedido, aceito: loja.getState().reagir(CENA_DO_TREINO, AUTOR_DO_ROBO, jogada.pedido) }
    const andou = jogada.andar === undefined ? null : andarNaMesa(jogada.andar)
    if (andou !== null) return andou
    const chave = chaveDaVez(jogada.esperado.rodada, jogada.esperado.cartaId)
    // Transformações (M3, D4): os invocados que o ataque da forma chamou ("enquanto a forma") nascem já, pela opção `formas`
    // (quem chama é a forma, não o menu de invocação). Só eles: as outras pendências seguem como antes (os hashes não mudam).
    if (opcoes.formas) colocarPendentes((pendente) => pendente.dura === 'forma')
    const dosInvocados = opcoes.invocacao ? invocadosNaVez(vista, jogada, chave) : null
    if (dosInvocados !== null) return dosInvocados
    const doCanhao = tiroNaVez(jogada)
    if (doCanhao !== null) {
      golpesDaVez = { chave, golpes: golpesNaVez(chave) + 1 }
      return doCanhao
    }
    for (const pedido of jogada.golpes) {
      if (!loja.getState().agir(CENA_DO_TREINO, AUTOR_DO_ROBO, jogada.esperado, pedido)) continue
      golpesDaVez = { chave, golpes: golpesNaVez(chave) + 1 }
      if (pedido.tipo === 'transformar') decidirAsFormasDoMestre()
      return { tipo: 'agir', tokenId: jogada.tokenId, pedido }
    }
    return { tipo: 'passarVez', tokenId: jogada.tokenId, aceito: loja.getState().passarVez(CENA_DO_TREINO, AUTOR_DO_ROBO, jogada.esperado) }
  }

  const resumo = (): ResumoDaLuta<L> | null => {
    if (fim === null) return null
    const cena = cenaDeAgora()
    return {
      semente: sorteio.estado().semente,
      fim,
      rodada: cena.turnos.rodada,
      passos,
      d20: sorteio.estado().jogadas,
      lutadores: lutadoresNoResumo(mesa, cena.turnos.quedas),
      registro: cena.registro.map((linha) => linha.texto),
    }
  }

  /** O lembrete da marca do robô (todas as vagas são dele): a primeira resposta que a batalha aceitar; `null` = nenhum esperando. */
  const marcaAceita = (turnos: TurnosDaCena): PassoDaLuta | null => {
    const marca = marcaDoRobo(turnos, () => true, opcoes)
    if (marca === null) return null
    for (const pedido of marca.pedidos) {
      if (loja.getState().marcar(CENA_DO_TREINO, AUTOR_DO_ROBO, pedido)) return { tipo: 'marcar', tokenId: marca.tokenId, cartaoId: marca.cartaoId, pedido }
    }
    return null
  }

  /** Quem caiu a 0 e espera a pergunta: a primeira técnica que a batalha aceitar, ou "Cair"; `null` = ninguém na pergunta. */
  const quedaAceita = (turnos: TurnosDaCena): PassoDaLuta | null => {
    const queda = quedaDoRobo(turnos, () => true, opcoes)
    if (queda === null) return null
    for (const pedido of queda.pedidos) {
      if (loja.getState().responderQueda(CENA_DO_TREINO, AUTOR_DO_ROBO, pedido)) return { tipo: 'queda', tokenId: queda.tokenId, pedido }
    }
    return null
  }

  /** A passiva do robô (todas as vagas são dele): o primeiro pedido que a batalha aceitar; `null` = nenhum. */
  const passivaAceita = (vista: VistaDoRobo): PassoDaLuta | null => {
    for (const pedido of passivasDoRobo(vista, () => true, opcoes)) {
      if (loja.getState().passiva(CENA_DO_TREINO, AUTOR_DO_ROBO, pedido)) return { tipo: 'passiva', pedido }
    }
    return null
  }

  /** B6 (opção `contraAtaque`): o contra-ataque guardado vira golpe com `contraDe`, fora da vez (sem vez esperada, sem contar na vez). */
  const contraAceito = (vista: VistaDoRobo): PassoDaLuta | null => {
    const contra = contraDoRobo(vista, opcoes)
    if (contra === null) return null
    for (const pedido of contra.pedidos) {
      if (!loja.getState().agir(CENA_DO_TREINO, AUTOR_DO_ROBO, null, pedido)) continue
      // B7b: com o mapa, o Mover do contra-ataque anda de verdade (para onde um golpe alcança quem atacou).
      const andou = pedido.tipo === 'mover' && contra.andar !== null ? andarNaMesa(contra.andar, pedido.contraDe) : null
      return andou ?? { tipo: 'agir', tokenId: contra.tokenId, pedido }
    }
    return null
  }

  /** B10i: o disparo de todas as armadilhas à vista da cena, somado, não derruba `tokenId` (a vida de agora é maior). */
  const aguentaAsArmadilhas = (tokenId: string): boolean => {
    const dano = (cenaDeAgora().turnos.zonas ?? []).reduce((soma, zona) => soma + (zona.armadilha === undefined || zona.armadilha.escondida ? 0 : zona.armadilha.dano), 0)
    const personagemId = mesa.tokens().find((token) => token.id === tokenId)?.characterId ?? null
    const copia = mesa.personagens().find((personagem) => personagem.id === personagemId)
    const recurso = recursoDeVida(mesa.sistema())
    const vida = copia === undefined || recurso === null ? null : vidaDoPersonagem(copia, recurso)
    return vida !== null && vida.atual > dano
  }

  /**
   * B10i ("Ficou da B10-robô" (b), opção `pisaNaArmadilha`): a vez sem golpe com o caminho fechado pela armadilha à vista é
   * refeita com quem joga pisando nela (`pisando`), quando o disparo não o derruba. Vale a refeita que tem golpe ou que anda
   * para outra casa; `null` = a vez de antes (sem a opção, sem mapa, com golpe, sem armadilha no caminho ou sem vida para pisar).
   */
  const vezPisando = (vista: VistaDoRobo, jogada: JogadaDoRobo | null): Extract<JogadaDoRobo, { tipo: 'vez' }> | null => {
    if (!opcoes.pisaNaArmadilha || mapaDaVista === null || jogada?.tipo !== 'vez' || temGolpe(jogada.golpes)) return null
    if (armadilhasQueEvita(jogada.tokenId).size === 0 || !aguentaAsArmadilhas(jogada.tokenId)) return null
    pisando = jogada.tokenId
    const refeita = jogadaDoRobo(vista, opcoes)
    pisando = null
    if (refeita?.tipo !== 'vez') return null
    // O golpe da refeita vem no passo depois do andar: vale também o andar para outra casa (a de onde o golpe alcança).
    const outroAndar = refeita.andar !== undefined && (jogada.andar === undefined || refeita.andar.para.col !== jogada.andar.para.col || refeita.andar.para.row !== jogada.andar.para.row)
    return temGolpe(refeita.golpes) || outroAndar ? refeita : null
  }

  /** A reação esperando primeiro; depois o contra-ataque guardado (a vez espera por ele, `contrasQueSeguramAVez`); depois a vez. */
  const jogar = (vista: VistaDoRobo): PassoDaLuta => {
    const jogada = jogadaDoRobo(vista, opcoes)
    const contra = jogada?.tipo === 'reagir' ? null : contraAceito(vista)
    if (contra !== null) return contra
    const pisandoNela = vezPisando(vista, jogada)
    if (pisandoNela === null) return executar(jogada, vista)
    // O andar da vez refeita passa pelas casas da armadilha: quem joga segue pisando até o passo sair.
    pisando = pisandoNela.tokenId
    try {
      return executar(pisandoNela, vista)
    } finally {
      pisando = null
    }
  }

  const passo = (): PassoDaLuta | null => {
    if (fim !== null) return null
    const cena = cenaDeAgora()
    const vez = cena.turnos.vez
    const vista: VistaDoRobo = {
      turnos: cena.turnos,
      regras: cena.regras,
      vagas: mesa.vagas(),
      personagens: mesa.personagens(),
      sistema: mesa.sistema(),
      golpesNaVez: vez === null ? 0 : golpesNaVez(chaveDaVez(cena.turnos.rodada, vez)),
      // L3 (GUA): o robô lê a condição que a técnica põe com o mesmo catálogo que a mesa dá à store.
      ...(mesa.catalogoDeCondicoes === undefined ? {} : { catalogo: mesa.catalogoDeCondicoes() }),
      ...(mapaDaVista === null ? {} : { mapa: mapaDaVista }),
    }
    // A queda, a marca e as passivas valem fora da vez e não gastam ação: vêm antes da reação e da vez (como em `luta.ts`).
    const feito = quedaAceita(cena.turnos) ?? marcaAceita(cena.turnos) ?? passivaAceita(vista) ?? jogar(vista)
    passos += 1
    fim = fimDaLuta(mesaDoFim, relogio(), tetos)
    return feito
  }

  const gravar = (): LutaGravada<L> => {
    const agora: LutaGravada<L> = { versao: VERSAO_DA_LUTA_GRAVADA, lutadores: mesa.lutadores(), cena: cenaDeAgora(), sorteio: sorteio.estado(), passos, tetos, golpesDaVez }
    if (Object.keys(canhaoNaRodada).length > 0) agora.canhaoNaRodada = canhaoNaRodada
    // B7: com o mapa, a casa de cada token vai junto (a luta volta com as fichas onde estavam).
    if (mapaDaVista !== null) {
      agora.posicoes = Object.fromEntries(mesa.tokens().map((token) => [token.id, { col: token.col, row: token.row }]))
      // B7b: e a frente (o "pelas costas" da luta retomada lê a mesma).
      agora.frentes = Object.fromEntries(mesa.tokens().flatMap((token) => {
        const frente = mesa.posicaoDoToken?.(CENA_DO_TREINO, token.id)?.direcao ?? null
        return frente === null ? [] : [[token.id, frente]]
      }))
      // L7h: e a grade de ferro, quando há (a luta sem objeto de metal grava igual a antes).
      const metal = mesa.casasDeMetal?.(CENA_DO_TREINO, '') ?? []
      if (metal.length > 0) agora.metal = metal.map((casa) => ({ col: casa.col, row: casa.row }))
    }
    return structuredClone(agora)
  }

  const terminar = (): ResumoDaLuta<L> => {
    // Cada passo conta no relógio: o teto de passos de `fimDaLuta` garante que o laço acaba.
    let feito = resumo()
    while (feito === null) {
      passo()
      feito = resumo()
    }
    return feito
  }

  return { passo, terminar, fim: () => fim, relogio, cena: cenaDeAgora, mesa: () => mesa, gravar, resumo }
}

/**
 * Começa a luta: a mesa em memória com as cópias, o sorteio da semente, a
 * store da batalha e o Iniciar (todas as vagas na ordem pela Agilidade, o
 * empate no d20 da semente, a vez na primeira). Semente ou teto torto =
 * `RangeError`, antes de qualquer d20. Os lutadores do pedido não mudam: a
 * luta trabalha numa cópia (as 100 lutas da T4 reusam o mesmo pedido).
 * B26: `aoDisparar` ouve cada passiva que dispara sozinha, desde o Iniciar (o "No início da batalha"); só observa.
 */
export function comecarLuta<L extends LadoDaLuta = LadoDoTreino>(pedido: PedidoDeLuta<L>, aoDisparar?: MesaDaLuta['passivaDisparou']): LutaEmAndamento<L> {
  const tetos = pedido.tetos ?? TETOS_DO_TREINO
  const sorteio = criarSorteio(pedido.semente)
  const opcoes = pedido.opcoes ?? OPCOES_DE_HOJE
  // B7: com a opção `mapa`, a mesa sabe a casa de cada ficha (as casas iniciais da Arena).
  const mesa = criarMesaEmMemoria(pedido.sistema, structuredClone(pedido.lutadores), undefined, opcoes.invocacao, opcoes.condicoesDoMestre ? pedido.catalogo : undefined, opcoes.mapa ? {} : undefined, opcoes.companions)
  // Mecânica 7 e o raio do mestre: o que cai do céu da cena aberta.
  const ceu = ceuDaLuta(opcoes, pedido.semente, () => mesa.tokens().length)
  if (ceu !== undefined) mesa.danoDoCeu = ceu
  const lava = lavaDaLuta(opcoes, pedido.semente, () => mesa.tokens().length)
  if (lava !== undefined) mesa.danoDaLava = lava
  comAsPassivasDaOpcao(mesa, opcoes)
  if (aoDisparar !== undefined) mesa.passivaDisparou = aoDisparar
  // Confere os tetos antes de ligar (`fimDaLuta` recusa o torto).
  fimDaLuta(mesa, { rodada: 1, passos: 0 }, tetos)
  const loja = lojaDoTreino(mesa, sorteio)
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA_DO_TREINO, {}, { combatentes, regras: null, desempate: 'd20' })
  levarOsCompanions(loja, mesa)
  comecarCaidos(loja, CENA_DO_TREINO, AUTOR_DO_ROBO, tokens, opcoes)
  return lutaSobre(mesa, sorteio, loja, { passos: 0, tetos, golpesDaVez: null }, opcoes)
}

/** B26: com "Passivas e lembretes" desligada, o motor também não deixa valer a passiva que dispara sozinha. */
function comAsPassivasDaOpcao(mesa: MesaDaLuta, opcoes: OpcoesDoRobo): void {
  if (!opcoes.passivas) mesa.semPassivasQueDisparam = true
}

/**
 * B8 do balanceador (a opção `companions`): antes da 1ª vez, cada dono que o Iniciar pôs para escolher leva a escolha de
 * sempre da ficha (a da última batalha; sem ela, os primeiros de pé até o limite do grupo: o `padrao` de
 * `gruposParaEscolha`), como a Arena faz (`entrarComOsCompanions` em `stores/arenaStore.ts`). Cada um nasce colado no dono,
 * com carta própria pela Agilidade. Sem companion na mesa (a opção desligada), ninguém está escolhendo e nada muda.
 */
function levarOsCompanions(loja: LojaDaBatalha, mesa: MesaDaLuta): void {
  const personagens = mesa.personagens()
  for (const donoId of loja.getState().cenas[CENA_DO_TREINO]?.turnos.escolhendoCompanions ?? []) {
    const ficha = personagens.find((personagem) => personagem.id === donoId)
    if (ficha === undefined) continue
    const escolhidos = gruposParaEscolha(fichaComOsCompanions(ficha, personagens), personagens, mesa.sistema()).flatMap((grupo) => grupo.padrao)
    loja.getState().escolherCompanions(CENA_DO_TREINO, AUTOR_DO_ROBO, donoId, escolhidos)
  }
}

/** A luta inteira, do começo ao fim: o resumo. */
export function lutaAutomatica<L extends LadoDaLuta = LadoDoTreino>(pedido: PedidoDeLuta<L>): ResumoDaLuta<L> {
  return comecarLuta(pedido).terminar()
}

// ───────────────────────────────────────────────────────────────────────────
// OS CONTADORES DO BALANCEADOR ("Comparar e balancear", docs/design/balanceamento/NOTAS.md):
// só observam. `lutaContada` dá os MESMOS passos que `terminar` (resumo, passo,
// resumo...) e, entre um passo e outro, lê a vida, o Escudo e o SP de cada
// cópia. Nada aqui escreve na mesa, no sorteio ou na store: a luta contada e a
// luta sem contador dão o mesmo resumo (lutaAutomatica.contadores.test.ts).
// ───────────────────────────────────────────────────────────────────────────

/** Abaixo desta parte do máximo, a vaga "ficou sem SP" para as técnicas. */
export const SP_QUE_ACABA = 0.1

/** O que uma vaga fez e sofreu numa luta. */
export interface ContadorDaVaga {
  vaga: string
  /** HP + Escudo que esta vaga tirou de vagas do outro lado (na vez dela, ou na reação ao golpe dela). */
  danoCausado: number
  /** HP + Escudo que a vaga perdeu. */
  danoSofrido: number
  /** HP que a vaga devolveu (a ela ou a um aliado) na vez dela. */
  cura: number
  /** O SP que saiu (só as quedas). */
  spGasto: number
  /** A rodada em que o HP chegou a 0 pela primeira vez; `null` = ficou de pé. */
  caiuNaRodada: number | null
  /** A rodada em que o SP ficou abaixo de `SP_QUE_ACABA` do máximo; `null` = não acabou (ou a ficha não tem SP). */
  semSpNaRodada: number | null
  /** Usos de cada ação: o id do cartão da técnica, ou o tipo (`atacar`, `item`, `concentrar`...). */
  usos: Record<string, number>
  /** B7d (c): a vaga sem rank de Agilidade andou pelo teto do robô (`CASAS_SEM_LIMITE`) nesta luta. Ausente = não andou assim. */
  andouSemLimite?: true
  /** B8: a vaga é companion da vaga `companionDe` (o dano e a cura dela somam na linha do dono no balanço). Ausente = vaga de sempre. */
  companionDe?: string
  /**
   * B9b (sobra 3 da B6): as técnicas que saíram no contra-ataque (o id do cartão = vezes). Os `usos` as contam como
   * `USO_DO_CONTRA`; aqui a tela "O que ficou de fora" vê que a técnica saiu, só no contra. Ausente = nenhuma.
   */
  noContra?: Record<string, number>
  /**
   * B26: as passivas que dispararam sozinhas no motor (o id do cartão = vezes): o "Anula o dano" e os outros gatilhos sem
   * pergunta. Separado dos `usos`, que são o que o robô pediu: nem a "mais usada" nem o "Achar os números" mudam por ela.
   */
  disparos?: Record<string, number>
  /**
   * B9b (sobra 1 do P4): o HP + Escudo que cada ação desta vaga tirou do outro lado no passo dela (a chave dos `usos`; a
   * técnica do contra-ataque pelo id dela). Mede o "pesa mais" do "Achar os números" pelo dano real. Ausente = nenhum.
   */
  danoPorUso?: Record<string, number>
}

/** A luta com os contadores ao lado do resumo. */
export interface LutaContada<L extends LadoDaLuta = LadoDoTreino> {
  resumo: ResumoDaLuta<L>
  contadores: ContadorDaVaga[]
  /** A vaga que caiu primeiro; `null` = ninguém caiu. */
  primeiraACair: string | null
}

interface FotoDaVaga {
  /** HP + Escudo. */
  defesa: number
  hp: number
  /** De pé com 0 de vida pela peça "De pé" (ou na pergunta): ainda não caiu. */
  segura: boolean
  sp: number
  spMaximo: number
}

function contadorVazio(vaga: string): ContadorDaVaga {
  return { vaga, danoCausado: 0, danoSofrido: 0, cura: 0, spGasto: 0, caiuNaRodada: null, semSpNaRodada: null, usos: {} }
}

/** B6: a chave dos usos do contra-ataque (o golpe com `contraDe`): a tabela "mais usadas" o mostra como "Contra-ataque". */
export const USO_DO_CONTRA = 'contra'
/** A chave dos usos do tiro de canhão (25/12): a tabela "mais usadas" o mostra como "Canhão". */
export const USO_DO_CANHAO = 'canhao'

/** B9b: a técnica do contra-ataque do passo (o golpe com `contraDe`); `null` = o passo não é contra-ataque com técnica. */
function tecnicaDoContra(passo: PassoDaLuta): string | null {
  if (passo.tipo !== 'agir') return null
  const { pedido } = passo
  return pedido.tipo === 'habilidade' && pedido.contraDe !== undefined ? pedido.cartaoId : null
}

/** Soma `vezes` na chave do registro, criando o registro quando falta. */
function somarNo(registro: Record<string, number> | undefined, chave: string, vezes: number): Record<string, number> {
  const certo = registro ?? {}
  certo[chave] = (certo[chave] ?? 0) + vezes
  return certo
}

/** O que o passo usou, pela chave dos usos; `null` = passo que não é uso (passar a vez, mover, parado). */
function usoDoPasso(passo: PassoDaLuta): string | null {
  if (passo.tipo === 'agir') {
    const { pedido } = passo
    if (pedido.tipo === 'mover') return null
    if ('contraDe' in pedido && pedido.contraDe !== undefined) return USO_DO_CONTRA
    // B5: o item conta pelo cartão que ele vira (`idDoCartaoDoItem`): a tabela "mais usadas" diz o nome da vaga.
    if (pedido.tipo === 'item') return idDoCartaoDoItem(pedido.vagaId)
    return pedido.tipo === 'habilidade' ? pedido.cartaoId : pedido.tipo
  }
  if (passo.tipo === 'canhao') return USO_DO_CANHAO
  if (passo.tipo === 'reagir' && passo.aceito && 'cartaoId' in passo.pedido) return passo.pedido.cartaoId
  // L2: a invocação é uso da técnica do dono; o golpe do bando não é uso de técnica da ficha (o Golpe é do invocado).
  if (passo.tipo === 'invocar') return passo.pedido.cartaoId
  if (passo.tipo === 'passiva' && passo.pedido.tipo === 'passiva') return passo.pedido.cartaoId
  // B3: a marca respondida (o teste rolado ou o SP pago) é uso da passiva da marca; o "Agora não" não usa nada.
  if (passo.tipo === 'marcar') return passo.pedido.como === 'agoraNao' ? null : passo.cartaoId
  // A peça "De pé": a técnica ativada na queda é uso dela; o "Cair" não usa nada.
  if (passo.tipo === 'queda') return passo.pedido.cartaoId
  return null
}

/** B10i: a vez tem algo além do Concentrar (o que o robô deixa no fim da lista quando nada mais sai). */
function temGolpe(golpes: readonly PedidoDeAcao[]): boolean {
  return golpes.some((pedido) => pedido.tipo !== 'concentrar')
}

/**
 * Linha 17 (B10i): os selos que o golpe de `deQuem` pôs: os que nasceram (id novo) ou renovaram o prazo (o Queimando que o
 * acerto novo renova) entre `antes` e `depois` ficam anotados como dele, na chave do golpe.
 */
function anotarQuemPos(
  quemPos: Map<string, { vaga: string; chave: string }>,
  antes: TurnosDaCena['selos'],
  depois: TurnosDaCena['selos'],
  deQuem: { vaga: string; chave: string },
  doOutroLado: (tokenId: string) => boolean,
): void {
  const eram = new Map((antes ?? []).map((selo) => [selo.id, selo]))
  for (const selo of depois ?? []) {
    const era = eram.get(selo.id)
    if ((era === undefined || (selo.turnos ?? 0) > (era.turnos ?? 0)) && doOutroLado(selo.tokenId)) quemPos.set(selo.id, deQuem)
  }
}

/** A luta inteira com os contadores de cada vaga: o resumo é o de `lutaAutomatica` com a mesma semente. */
export function lutaContada<L extends LadoDaLuta = LadoDoTreino>(pedido: PedidoDeLuta<L>): LutaContada<L> {
  /** B26: guardado e só contado no fim: a passiva de início de batalha dispara antes de a luta existir aqui. */
  const dispararam: { personagemId: string; cartaoId: string }[] = []
  const luta = comecarLuta(pedido, (personagemId, cartaoId) => {
    dispararam.push({ personagemId, cartaoId })
  })
  const mesa = luta.mesa()
  const sistema = mesa.sistema()
  const recursoHp = recursoDeVida(sistema)
  const recursoSp = sistema?.recursos.find((recurso) => recurso.tom === 'energia' && recurso.atualEMaximo === true) ?? null
  const escudoId = sistema?.recursos.find((recurso) => recurso.id === 'escudo')?.id ?? null
  const contadores = new Map<string, ContadorDaVaga>()
  const contador = (vaga: string): ContadorDaVaga => {
    const achado = contadores.get(vaga)
    if (achado !== undefined) return achado
    const novo = contadorVazio(vaga)
    const companionDe = mesa.vagas().find((candidata) => candidata.id === vaga)?.companionDe
    if (companionDe !== undefined) novo.companionDe = companionDe
    contadores.set(vaga, novo)
    return novo
  }

  const fotografar = (): Map<string, FotoDaVaga> => {
    const porId = new Map(mesa.personagens().map((personagem) => [personagem.id, personagem]))
    const foto = new Map<string, FotoDaVaga>()
    const { quedas } = luta.cena().turnos
    for (const vaga of mesa.vagas()) {
      const copia = porId.get(vaga.personagemId)
      if (copia === undefined) continue
      const vida = recursoHp === null ? null : vidaDoPersonagem(copia, recursoHp)
      const sp = recursoSp === null ? null : vidaDoPersonagem(copia, recursoSp)
      const escudo = escudoId === null ? 0 : Math.max(0, numeroDaFicha(copia.recursos, escudoId) || 0)
      const hp = vida?.atual ?? 0
      foto.set(vaga.id, { defesa: hp + escudo, hp, segura: seguraDePe(quedas, vaga.personagemId), sp: sp?.atual ?? 0, spMaximo: sp?.maximo ?? 0 })
    }
    return foto
  }

  // A vaga que nasce no meio da luta (invocado) entra nas buscas: por isso lê `mesa.vagas()` de novo, em vez de guardar no começo.
  const ladoDa = (vaga: string): L | null => mesa.vagas().find((v) => v.id === vaga)?.lado ?? null
  const vagaDoToken = (tokenId: string): string | null => mesa.vagas().find((vaga) => vaga.tokenId === tokenId)?.id ?? null
  for (const vaga of mesa.vagas()) contador(vaga.id)

  let primeiraACair: string | null = null
  /** Quem deu o último golpe: o dano das reações e passivas que vêm depois é dele. */
  let agressor: string | null = null
  /** B9b: a ação do último golpe do agressor (a chave dos usos; a técnica no contra-ataque): o dano dele cai na reação depois. */
  let golpeDoAgressor: string | null = null
  let antes = fotografar()
  /**
   * Linha 17 do laboratório (B10i): a condição que sangra conta no dano da técnica que a pôs. O selo não guarda quem o pôs,
   * então o contador anota, em cada golpe, os selos que nasceram (ou renovaram o prazo) nele: a vaga e a chave do golpe.
   * O Aplicar do sangramento (o lembrete, cujo `cartaoId` é o id do selo) soma o dano nessa vaga e nessa técnica.
   */
  const quemPosOSelo = new Map<string, { vaga: string; chave: string }>()
  let selosAntes = luta.cena().turnos.selos
  let resumo = luta.resumo()
  while (resumo === null) {
    const passo = luta.passo()
    const depois = fotografar()
    const selosDepois = luta.cena().turnos.selos
    const rodada = luta.relogio().rodada
    // L2: o golpe do bando é do dono (o dano das Armaduras soma na linha do Kael); a invocação também é a vez dele.
    const autor = passo === null ? null : passo.tipo === 'bando' ? vagaDoToken(passo.donoTokenId) : passo.tipo === 'agir' || passo.tipo === 'canhao' || passo.tipo === 'passarVez' || passo.tipo === 'invocar' ? vagaDoToken(passo.tokenId) : null
    if (passo !== null && (passo.tipo === 'agir' || passo.tipo === 'canhao' || passo.tipo === 'bando') && autor !== null) agressor = autor
    const uso = passo === null ? null : usoDoPasso(passo)
    const quemReagiu = passo === null ? null : passo.tipo === 'reagir' || passo.tipo === 'passiva' ? vagaDoToken(passo.pedido.tokenId) : passo.tipo === 'marcar' || passo.tipo === 'queda' ? vagaDoToken(passo.tokenId) : null
    const quemUsou = autor ?? quemReagiu
    // B9b: a técnica do contra-ataque (a chave do dano por uso também é ela, não o "contra").
    const doContra = passo === null ? null : tecnicaDoContra(passo)
    if (uso !== null && quemUsou !== null) {
      const usos = contador(quemUsou).usos
      usos[uso] = (usos[uso] ?? 0) + 1
      if (doContra !== null) contador(quemUsou).noContra = somarNo(contador(quemUsou).noContra, doContra, 1)
    }
    // O golpe do bando não é técnica da ficha; o dano do golpe cai no passo dele ou na reação que vem depois.
    if (passo !== null && (passo.tipo === 'agir' || passo.tipo === 'canhao' || passo.tipo === 'bando') && autor !== null) golpeDoAgressor = passo.tipo === 'bando' ? null : (doContra ?? uso)
    const chaveDoDano = passo !== null && (passo.tipo === 'agir' || passo.tipo === 'canhao' || passo.tipo === 'reagir') ? golpeDoAgressor : null
    if (passo !== null && passo.tipo === 'andar' && passo.semLimite) {
      const andarilho = vagaDoToken(passo.tokenId)
      if (andarilho !== null) contador(andarilho).andouSemLimite = true
    }
    // O golpe resolve no passo dele ou na reação de quem o leva (o "cheio" ou a "metade"): os selos que nascem no lado de lá
    // do agressor são dele (o que nasce do lado dele é apoio ou a reação de quem levou, e não sangra no inimigo).
    if (chaveDoDano !== null && agressor !== null && selosDepois !== selosAntes) {
      const doAgressor = agressor
      anotarQuemPos(quemPosOSelo, selosAntes, selosDepois, { vaga: doAgressor, chave: chaveDoDano }, (tokenId) => {
        const vaga = vagaDoToken(tokenId)
        return vaga !== null && ladoDa(vaga) !== ladoDa(doAgressor)
      })
    }
    selosAntes = selosDepois
    // Linha 17: o Aplicar do sangramento é dano de quem pôs o selo, na técnica que o pôs.
    const sangria = passo !== null && passo.tipo === 'passiva' && passo.pedido.tipo === 'lembrete' && passo.pedido.aplicar ? (quemPosOSelo.get(passo.pedido.cartaoId) ?? null) : null
    const causador = sangria?.vaga ?? autor ?? agressor
    for (const [vaga, agora] of depois) {
      const eraAssim = antes.get(vaga)
      const conta = contador(vaga)
      if (eraAssim !== undefined) {
        const perdeu = eraAssim.defesa - agora.defesa
        if (perdeu > 0) {
          conta.danoSofrido += perdeu
          if (causador !== null && ladoDa(causador) !== ladoDa(vaga)) {
            const deQuem = contador(causador)
            deQuem.danoCausado += perdeu
            if (sangria !== null) deQuem.danoPorUso = somarNo(deQuem.danoPorUso, sangria.chave, perdeu)
            else if (chaveDoDano !== null && causador === agressor) deQuem.danoPorUso = somarNo(deQuem.danoPorUso, chaveDoDano, perdeu)
          }
        }
        const curou = agora.hp - eraAssim.hp
        if (curou > 0 && autor !== null) contador(autor).cura += curou
        if (agora.sp < eraAssim.sp) conta.spGasto += eraAssim.sp - agora.sp
        if ((eraAssim.hp > 0 || eraAssim.segura) && agora.hp <= 0 && !agora.segura && conta.caiuNaRodada === null) {
          conta.caiuNaRodada = rodada
          primeiraACair ??= vaga
        }
      }
      if (conta.semSpNaRodada === null && agora.spMaximo > 0 && agora.sp < agora.spMaximo * SP_QUE_ACABA) conta.semSpNaRodada = rodada
    }
    antes = depois
    resumo = luta.resumo()
  }
  for (const { personagemId, cartaoId } of dispararam) {
    const vaga = mesa.vagas().find((candidata) => candidata.personagemId === personagemId)
    if (vaga !== undefined) contador(vaga.id).disparos = somarNo(contador(vaga.id).disparos, cartaoId, 1)
  }
  return { resumo, contadores: [...contadores.values()], primeiraACair }
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function inteiroNaoNegativo(valor: unknown): boolean {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0
}

/** A forma de fora da luta gravada (a versão, os números, a cena com ordem e registro). O miolo da cena é a batalha que confere. */
function gravadaValida(gravada: LutaGravada<LadoDaLuta>): boolean {
  const { cena, golpesDaVez } = gravada
  const turnos: unknown = ehRegistro(cena) ? cena.turnos : null
  return (
    VERSOES_LIDAS.has(gravada.versao) &&
    inteiroNaoNegativo(gravada.passos) &&
    ehRegistro(turnos) &&
    Array.isArray(turnos.cartas) &&
    Array.isArray(cena.registro) &&
    (golpesDaVez === null || (ehRegistro(golpesDaVez) && typeof golpesDaVez.chave === 'string' && inteiroNaoNegativo(golpesDaVez.golpes)))
  )
}

/**
 * A luta pausada de volta (de `gravar`, depois de JSON), com o mesmo sistema:
 * os próximos passos são os que viriam. Forma torta = `RangeError` (o
 * sorteio, a mesa e os tetos também conferem os deles). A gravada não é
 * mudada: a luta trabalha numa cópia. As opções do robô não vão na gravada:
 * passe as mesmas do começo (ausente = `OPCOES_DE_HOJE`), e o mesmo catálogo do mestre (B4).
 */
export function retomarLuta<L extends LadoDaLuta = LadoDoTreino>(gravada: LutaGravada<L>, sistema: SistemaDeRpg | null, opcoes: OpcoesDoRobo = OPCOES_DE_HOJE, catalogo?: readonly CondicaoPropria[]): LutaEmAndamento<L> {
  if (!gravadaValida(gravada)) throw new RangeError('luta gravada do treino inválida')
  const copia = structuredClone(gravada)
  const sorteio = retomarSorteio(copia.sorteio)
  // B7: a gravada v2 com o mapa volta com as fichas onde estavam; a v1 (ou sem casas) nas casas iniciais.
  const comMapa = opcoes.mapa ? { ...(copia.posicoes === undefined ? {} : { posicoes: copia.posicoes }), ...(copia.frentes === undefined ? {} : { frentes: copia.frentes }), ...(copia.metal === undefined ? {} : { metal: copia.metal }) } : undefined
  const mesa = criarMesaEmMemoria(sistema, copia.lutadores, undefined, opcoes.invocacao, opcoes.condicoesDoMestre ? catalogo : undefined, comMapa, opcoes.companions)
  comAsPassivasDaOpcao(mesa, opcoes)
  fimDaLuta(mesa, { rodada: 1, passos: 0 }, copia.tetos)
  const loja = lojaDoTreino(mesa, sorteio)
  // A cena volta inteira pela store (o `setState` do zustand): a ordem, os golpes esperando, o registro e o combate de cada um.
  loja.setState({ cenas: { [CENA_DO_TREINO]: copia.cena } })
  return lutaSobre(mesa, sorteio, loja, { passos: copia.passos, tetos: copia.tetos, golpesDaVez: copia.golpesDaVez, canhaoNaRodada: copia.canhaoNaRodada }, opcoes)
}
