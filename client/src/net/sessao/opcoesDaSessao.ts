/**
 * As opções de `createHostSession` (`HostSessionOptions`): o que o integrador injeta na sessão
 * do host. Fase 3: saiu do `contratoDaSessao.ts`, que reexporta (quem importa de lá não muda).
 */

import type { AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import type { ComporRetrato } from '../vistaDoPredioNoHost'
import type { CaminhosNoMestre } from '../../lib/batalha/caminhoAndado'
import type { Casa } from '../../lib/batalha/blocos'
import type { Sorteio } from '../../lib/jogosDeMesa/sorteio'
import type { ChatHistory } from '../../lib/chatStore'
import type { ContasNaSala } from '../../lib/contasDosJogadores'
import type { RollDie } from '../../lib/dice'
import type { PeriodoLido } from '../../lib/periodo'
import type { CorpoNaTela } from '../../regras/corpoNaTela'
import type { AtmosferaPorHora } from '../../types/mapa/atmosfera'
import type { EstadoAgora } from '../../regras/automacao'
import type { AcoesDaFurtividade } from '../protocoloDaFurtividade'
import type { AcoesDoCanhao } from '../canhaoNoHost'
import type { CatalogoDeJogosDeMesa } from '../jogoDeMesaNoHost'
import type { PecaDoAcervo } from '../../puzzles/tipos'
import type { Documento } from '../../documentos/tipos'
import type { PonteDaBatalha } from '../../lib/batalha/ponte'
import type { PonteDaBatalhaDBT } from '../../lib/dbt/batalha/ponte'
import type { SavedGroupFog, SavedSeat, SavedSeatExploration, SavedSeatNotes } from '../../lib/savedTable'
import type { HoraDoSol } from '../../regras/calendario/tipos'
import type { FormaDoFrasco } from '../../regras/alquimia/bancadaLivre'
import type { AlquimiaDoGrupo } from '../../regras/alquimia/grupo'
import type { PreludioDaMesa } from '../../regras/reveladoNoPino'
import type { PassagemDoPeriodo } from '../../regras/luz/passagem'
import type { NevoaDoGrupo } from '../../regras/nevoaDoGrupo'
import type { MapData } from '../../types/map'

export interface HostSessionOptions {
  code: string
  visionRadius: number
  now?: () => number
  randomId?: () => string
  /**
   * GENTE DE FUNDO (R0.2a): o sorteio do número de cada figurante que aparece a uma jogadora, de 0 (incluso) a 1
   * (excluso). Ausente = `Math.random`; o teste passa uma semente.
   */
  sorteDaGente?: () => number
  /**
   * PUZZLES: o item do acervo do mestre pelo id, como vai para a mochila (a
   * peça guardada da Troca de peso). Ausente = nenhum: a troca é recusada com
   * `mudou`, e as pedras ficam e voltam.
   */
  pecaDoAcervo?: (itemId: string) => PecaDoAcervo | null
  /**
   * DOCUMENTOS: a biblioteca "Documentos" do app, lida a cada recorte e a cada
   * leitura (a mesma referência enquanto nada muda: a sessão guarda o que tira
   * dela). Ausente = nenhuma: nenhum papel sai e toda leitura é recusada.
   */
  documentosDaBiblioteca?: () => readonly Documento[]
  /**
   * MODO BATALHA (fatia B4): a cena `sceneKey` (`tableSceneKey`) está em
   * batalha? Lido a cada snapshot e a cada pedido de movimento; mora só na
   * sessão do mestre (`stores/batalhaStore.ts`), nunca no arquivo. Ausente =
   * nenhuma cena em batalha. Só vale em grade quadrada.
   */
  getBatalha?: (sceneKey: string) => boolean
  /**
   * MODO BATALHA: o host aceitou `blocos` (> 0) para a ficha `tokenId` na cena `sceneKey`, andando `casas` — o caminho andado soma.
   * `jogador` é quem andou (só passo de jogador passa aqui): a batalha DBT assina a linha com ele, para ele poder desfazer.
   */
  onBatalhaAndou?: (sceneKey: string, tokenId: string, blocos: number, casas: readonly Casa[], jogador: { playerId: string; nome: string }) => void
  /**
   * MODO BATALHA (B6): o caminho andado da cena `sceneKey` no mestre
   * (`stores/batalhaStore.ts`), com o `rev` que sobe a cada mudança. Cada
   * jogador recebe só o que vê (`caminhosParaJogador`). Ausente ou `null` = sem caminho.
   */
  getCaminhosDaBatalha?: (sceneKey: string) => (CaminhosNoMestre & { readonly rev: number }) | null
  /**
   * BATALHA F1 (ordem dos turnos): a store do mestre (`stores/batalhaStore.ts`,
   * `ponteDaBatalha`). O host lê a cena para o recorte de cada jogador
   * (`batalha.estado`, `batalha.aliados`) e repassa os pedidos do jogador já
   * conferidos ("Passar a vez", Desfazer) e os ajustes rápidos da ficha (que
   * viram linha no registro). Ausente = nenhuma ordem dos turnos sai.
   */
  ponteDaBatalha?: PonteDaBatalha
  /**
   * BATALHA DRAGON BALL TALES: a store DBT do mestre (`stores/batalhaDBTStore.ts`,
   * `ponteDaBatalhaDBT`). Mesmo papel da `ponteDaBatalha`, por mensagens
   * próprias (`batalhaDBT.*`). Ausente = nenhuma batalha DBT sai.
   */
  ponteDaBatalhaDBT?: PonteDaBatalhaDBT
  /**
   * Fase 8 (o "Usar" fora da batalha): usa o item na mesa do mestre, depois
   * de o host conferir que a ficha é do jogador (`stores/usoDoItemFora.ts`).
   * Devolve a linha do chat, ou o motivo da recusa. Ausente = o host recusa.
   */
  usarItemFora?: (pedido: { sceneKey: string; tokenId: string; personagemId: string | null; vagaId: string; alvoPersonagemId: string | null; alvoTokenId: string; quem: string }) => { ok: true; texto: string } | { ok: false; motivo: string }
  /**
   * Itens refeitos (E5b): o Acervo de itens do mestre como a mochila o lê
   * (`lib/mochila/acervoDaMochila.ts`), para os pedidos da mochila do jogador
   * na LAN (equipar, recarregar, dar, largar). Ausente = o que a vaga traz.
   */
  acervoDaMochila?: () => AcervoDaMochila
  /**
   * Itens refeitos (decisão 9): o "Dar a…" do jogador pela LAN, na batalha, só vai para aliado. A
   * frase da recusa (`motivoDoDarNaLuta` da batalha) ou `null` = pode dar. Ausente = sem batalha a conferir.
   */
  motivoDoDarNaLuta?: (dePersonagemId: string, paraPersonagemId: string) => string | null
  /**
   * MODO BATALHA (regra de 27/10): a ficha de `nome` parou numa parede que o
   * recorte dele não tem (`invisivel`: alguma delas é parede invisível; senão
   * ainda estava na névoa dele). A parede passa a valer como explorada para
   * ele; só o mestre fica sabendo do esbarrão. Fora da batalha, só a da sala
   * secreta fechada avisa (`invisivel`), uma vez por parede.
   */
  onEsbarrouNaParede?: (nome: string, invisivel: boolean) => void
  /**
   * DIA/TARDE/NOITE: o período da sessão no mestre, lido a cada recorte.
   * Ausente ou `null` = mestre sem período (o campo `luz` nem sai). Cada
   * jogador recebe só o período da cena DELE (`periodoDaCena`) e a tinta
   * dele (`luzParaJogador`); à noite a visão dele cai (`raioNoPeriodo`).
   */
  getPeriodo?: () => PeriodoLido | null
  /** A TROCA DE PERÍODO EM CURSO nesta cena (22/12/2026, item 13; `stores/passagemDaLuz.ts`). Ausente ou `null` = nenhuma. */
  getPassagem?: (map: MapData) => PassagemDoPeriodo | null
  /** O SOL DO CALENDÁRIO (22/12/2026, item 44): a hora e a estação da aventura. Só a hora SOLAR sai, e só em cena externa. */
  getHoraDoSol?: () => HoraDoSol | null
  /** A ATMOSFERA DO GRUPO TODO (`Adventure.atmosfera`): entra na cena externa que não tem a dela. Só os números saem daqui. */
  getAtmosferaDoGrupo?: () => AtmosferaPorHora | undefined
  /**
   * O CORPO NA TELA (`regras/corpoNaTela.ts`): os 3 efeitos que o mestre ligou na aventura, lidos a cada recorte.
   * Vão no snapshot só ligados (`corpoParaOFio`); a página calcula o efeito com a ficha DELA. Ausente = nada sai.
   */
  getCorpoNaTela?: () => CorpoNaTela | null
  /**
   * PRELÚDIO (24/12/2026): o que cada jogadora pode ler do que está ligado a um
   * verbete, e os cartões revelados a ela (`regras/reveladoNoPino.ts`). A mesma
   * referência enquanto nada muda. Ausente ou `null` (o Prelúdio ainda não foi
   * lido, chave desligada) = nada do Prelúdio sai (falha fechada).
   */
  getPreludio?: () => PreludioDaMesa | null
  /**
   * MISTURA LIVRE (25/12/2026): o caderno do grupo e os números da mesa de alquimia, da campanha aberta. A mesma referência enquanto
   * nada muda: é por ela que a sessão sabe se quem está na mesa já tem o caderno de agora. Ausente = um caderno em branco.
   */
  getAlquimiaDoGrupo?: () => AlquimiaDoGrupo | undefined
  /** O QUE SE COLHE AQUI: o dia do mapa (a agenda da aventura), para o que dá de novo a cada dia. Ausente = o primeiro dia, sempre. */
  getDiaDoMapa?: () => number | undefined
  /** A imagem do frasco da mistura livre, se já ficou pronta; pedir também manda desenhar. Ausente = o item sai sem imagem. */
  desenhoDoFrasco?: (forma: FormaDoFrasco, cor: string | null) => string | null
  /** A NÉVOA DO GRUPO (22/12/2026, item 25): o que o mestre deixa a quem faltou, lido a cada entrega. Ausente = nada. */
  getNevoaDoGrupo?: () => NevoaDoGrupo | null
  /**
   * A AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): os estados da aventura agora, para o "só se" e o "emperrada quando" do toque
   * do jogador (`regras/automacao.ts`, `planoDoToque`). Ausente = nenhum estado (mapa solto).
   */
  getEstadosDoMundo?: () => readonly EstadoAgora[]
  /** A PEDRA E A LANTERNA da jogadora (23/12/2026): quem guarda a furtividade viva. Ausente = os pedidos recusam. */
  furtividade?: AcoesDaFurtividade
  /** A JOGADORA NO CANHÃO (25/12/2026): quem mostra e propõe o dano no app do mestre. Ausente = ela não pega canhão. */
  canhao?: AcoesDoCanhao
  /**
   * A VISTA DO JOGADOR (`net/vistaDoPredioNoHost.ts`): monta a imagem do retrato de uma jogadora só com os andares
   * que ela conhece (a ponte passa `lib/vista/comporRetrato.ts`). Ausente = o retrato não sai.
   */
  comporRetrato?: ComporRetrato
  /**
   * JOGOS DE MESA: os motores que as mesas do mapa oferecem (id → motor do
   * contrato, `lib/jogosDeMesa/contrato.ts`). Ausente = os do app
   * (`lib/catalogoDosJogosDeMesa.ts`); o teste injeta o motor de mentira.
   */
  jogosDeMesa?: CatalogoDeJogosDeMesa
  /** Qual mesa é esta, outra a cada abertura: vai no `welcome`. Ausente = não vai (teste). */
  mesa?: string
  /** Chave da tela da mesa (teste). Ausente = um UUID novo por sala, fora de `randomId`. */
  tableKey?: string
  /**
   * Retomar a mesa: os assentos guardados. Quem entra (sem resume) com o nome
   * de um deles — sem maiúsculas nem espaços — reencontra as fichas, o raio e
   * a cena; cada assento vale uma vez. Ausente = a sala de hoje.
   */
  restoreSeats?: readonly SavedSeat[]
  /**
   * Retomar a mesa: o mapa explorado de cada assento guardado (por nome). Só
   * quem REENCONTRA o assento recebe a memória dele; ela chega ao jogador pelo
   * recorte de sempre, cena a cena. Ausente = todos começam do zero.
   */
  restoreExploration?: readonly SavedSeatExploration[]
  /** Retomar a mesa: a névoa que o grupo já tinha aberto (`SavedExploration.grupo`). Ausente = começa do zero. */
  restoreNevoaDoGrupo?: SavedGroupFog
  /**
   * MINHAS NOTAS guardadas da mesa, por nome (`lib/savedTable.ts`). Quem entra
   * (sem resume) com o nome delas as recebe de volta, com ou sem assento: a nota
   * é do jogador, não da ficha. Ausente = ninguém tem nota guardada.
   */
  restoreMyNotes?: readonly SavedSeatNotes[]
  /**
   * CHAT SALVO (fatia B): a conversa guardada da mesa (`lib/chatStore.ts`),
   * já lida do disco. Entra na história de cada canal como se tivesse sido
   * dita nesta sala: quem chega (ou chega na cena) recebe as últimas
   * `CHAT_HISTORY_MAX`. Não sai como mensagem nova e, para o mestre, não
   * conta como não lida (`MasterChatState.restoredIds`). Ausente = sem histórico.
   */
  restoreChat?: ChatHistory
  /** O dado do host. Ausente = o gerador do sistema (`secureRollDie`); o teste injeta faces fixas. */
  rollDie?: RollDie
  /** O sorteio do cassino. Ausente = o gerador do sistema (`sorteioDoSistema`); o teste injeta uma semente. */
  sorteioDoCassino?: Sorteio
  /** Só para teste: troca `PATCH_MIN_SNAPSHOT_LENGTH` (0 = todo mapa recebe patch). */
  patchMinSnapshotLength?: number
  /**
   * CONTAS DOS JOGADORES (`lib/contasDosJogadores.ts`), lidas a cada `join`
   * SEM conta: com `soComConta`, quem só digita o nome é recusado
   * (`account_required`); e digitar o nome de uma conta não leva o assento
   * guardado nem as notas dela — isso é de quem entra COM a conta. Ausente =
   * ninguém tem conta (a sala de antes).
   */
  contas?: () => ContasNaSala
}
