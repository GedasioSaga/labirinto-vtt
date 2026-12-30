/** A ficha (token) e o que ela carrega: vida, condições, vigia, veículo, patrulha, rotina e contrato (saíram do `types/map.ts`, Fase 3). */

import type { AuraDaFicha } from '../../lib/auras'
import type { GatilhoDaCondicao } from '../../lib/itens/modelo'
import type { PecaDaCondicao, PrazoDaCondicao, SaidaDaCondicao, TipoDaCondicao } from '../../lib/condicoes/modelo'
import type { DesenhoNovoDeCondicao } from '../../lib/condicoesProprias'
import type { Periodo } from './ambiente'
import type { AreaPresa } from './areaPresa'
import type { NaCamada, PlayerSecret } from './camadas'
import type { CarriedItem } from './itens'
import type { EfeitoNaFicha, MovimentoDaFicha } from './movimento'
import type { Prop } from './objetos'
import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'
import type { CausaDaFala, VidaDaFicha } from './vida'
import type { MolduraDaFicha, MolduraNaTela, SegundaBarraNaTela } from './visualDasFichas'
import type { CensoDaFicha } from '../populacao'

/**
 * Vida no token — a barra fina SOB ele no mapa ("ninguém sabe quanto falta
 * para o monstro cair sem o mestre narrar").
 *
 * Desde a fatia 10 (decisão D) a barra do MESTRE lê a ficha do sistema ligada
 * ao token (`lib/vidaDaFicha.ts`), e este formato só viaja ao JOGADOR: o
 * recorte (`lib/fogFilter.ts`) põe aqui a PROPORÇÃO, em centésimos. A vida que
 * o mestre digitava no token antes da fatia 9 fica no arquivo sem uso (4.4).
 */
export interface TokenHealth {
  /** Agora, de 0 a `max` (no jogador, centésimos). */
  current: number
  /** Cheia, 1 ou mais (no jogador, 100). */
  max: number
  /**
   * Na vida antiga do token: a escolha "Jogadores veem a barra", hoje sem uso.
   * No que chega ao jogador, sempre `true`. Quem vê é a regra da decisão 4.3
   * (`barraVistaPeloJogador`).
   */
  shownToPlayers: boolean
}

/**
 * Condição de mesa marcada NA FICHA pelo mestre. Lista curta e fechada de
 * propósito — é o que se marca no meio da luta com um clique, não um campo
 * livre. Rótulos, pastilhas e a ordem moram em `lib/tokenConditions.ts`.
 *
 * `lento` (Fase 3, 15/11/2026): anda metade do passo da cena
 * (`passoMaximoDaFicha` em `lib/movementRules.ts`). App de antes dele lê o
 * mapa e só não mostra a pastilha (`isTokenCondition`).
 */
export type TokenCondition = 'envenenado' | 'caido' | 'dormindo' | 'atordoado' | 'invisivel' | 'lento'

/** O CORPO NA TELA (`regras/corpoNaTela.ts`): o efeito que uma condição pede na tela de quem joga com a ficha. */
export type EfeitoNaTela = 'vidaBaixa' | 'veneno' | 'balanco'

/**
 * PRAZO DE UMA CONDIÇÃO NA FICHA (Fase 3, 15/11/2026): quantos turnos a
 * pastilha de mesmo nome ainda dura e, se for o caso, quanta vida ela tira por
 * turno ("Envenenado 3 turnos, 4 de vida por turno"). Casa com a pastilha (de
 * fábrica ou criada) pelo NOME, sem acento nem caixa. Quem conta os turnos e
 * a regra inteira: `lib/prazoDaCondicao.ts`.
 */
export interface PrazoDeCondicao {
  /** O nome da condição como a pessoa lê ("Envenenado"). */
  nome: string
  /** Turnos que faltam, inteiro de 1 em diante. Chegou a 0, a condição sai da ficha. */
  turnos: number
  /** Vida tirada a cada turno, inteiro de 1 em diante; ausente = não tira vida. */
  porVez?: number
}

/**
 * CONDIÇÃO CRIADA PELO MESTRE (pedido de 09/11/2026): nome, cor e desenho
 * escolhidos por ele, além das cinco de fábrica. Leitura, biblioteca de
 * desenhos e tetos moram em `lib/condicoesProprias.ts`.
 */
export interface CondicaoPropria {
  id: string
  /** O nome que o mestre deu ("Queimando"). */
  nome: string
  /** Cor da pastilha, `#rrggbb` minúsculo. */
  cor: string
  /** Id de um desenho da biblioteca (`SimboloDeCondicao`); desconhecido não vira marca. Com `texto`, é o desenho de reserva. */
  simbolo: string
  /**
   * SÍMBOLO DIGITADO pelo mestre no lugar do desenho: 1 ou 2 caracteres (letra,
   * número ou emoji), contados por grafema. Ausente = vale o desenho. O app de
   * antes deste campo o ignora e mostra o desenho de reserva.
   */
  texto?: string
  /**
   * SISTEMA DE ITENS REFEITO (PLANO §1.5, decisão 10; E4a): o que a condição
   * faz sozinha. Ausente = `'narra'` (sem regra: o mestre narra), como toda
   * condição criada antes deste campo. Catálogo inteiro em `lib/condicoes/catalogo.ts`.
   */
  regra?: RegraDaCondicao
  /** O número da regra: vida tirada no começo de cada vez (`vida`) ou % da cura cortada (`cura`). Ausente = 0. */
  n?: number
  /**
   * O GATILHO (pedido de 26/11): "depois de X turnos" dá as peças em quem está com ela
   * (`lib/condicoes/gatilho.ts`). Ausente = sem gatilho, como toda condição de antes.
   */
  gatilho?: GatilhoDaCondicao
  /*
   * REWORK DAS CONDIÇÕES (docs/design/condicoes-rework/PLANO.md §2, E1): a condição se monta com peças.
   * Todos opcionais e aditivos: a condição de antes continua válida, e a leitura monta as peças dela da
   * `regra`, do `n` e do `gatilho` (`lib/condicoes/montadaDaAntiga.ts`), sem gravar. Com `pecas`, valem
   * as peças, e `regra`, `n` e `gatilho` ficam só para o app de antes. Modelo em `lib/condicoes/modelo.ts`;
   * leitura em `lib/condicoesProprias.ts` (`lerCondicaoPropria`). Qualquer um deles faz o `condicoes.json`
   * sair na versão 2 (`temCampoDoRework`), que o app de antes recusa ler e gravar.
   */
  /** Negativa ou positiva; ausente = negativa. */
  tipo?: TipoDaCondicao
  /** Um dos 10 desenhos novos (`DesenhoNovoDeCondicao`); o `simbolo` guarda o de reserva, que o app de antes desenha. Ausente = vale o `simbolo`. */
  desenho?: DesenhoNovoDeCondicao
  /** As peças (até 10). Lista vazia = a condição só narra. Ausente = montadas da `regra` de antes na leitura. */
  pecas?: readonly PecaDaCondicao[]
  /** Prazo, pilhas e saída; ausente = 3 turnos e "o prazo recomeça" (`PRAZO_PADRAO`). */
  prazo?: PrazoDaCondicao
  /** Os jeitos de sair antes do prazo (até 4); ausente = nenhum. */
  saidas?: readonly SaidaDaCondicao[]
  /** A leitura achou campo torto e o deixou de fora: a frase para o mestre conferir. O editor a apaga ao salvar. */
  confira?: string
  /**
   * CONDIÇÕES PERSONALIZÁVEIS (docs/design/condicoes-personalizaveis/PLANO.md §3 e D8): quem a criou, quando veio
   * de um jogador ("Guardar no catálogo" de um pedido aprovado). Ausente = do Mestre (a aba "Condições do Mestre").
   * Lida em `lerCondicaoPropria` (lib/condicoesProprias.ts); torta some (a condição fica do Mestre).
   */
  origem?: OrigemDaCondicao
  /**
   * O CORPO NA TELA (PLANO.md das mecânicas novas, §2): o efeito na tela de quem joga com a ficha, se o mestre o
   * ligou em Cena › O corpo na tela. Ausente = nenhum. Lido em `lerCondicaoPropria`; torto some.
   */
  efeitoNaTela?: EfeitoNaTela
  /**
   * O QUE ELA MUDA NA FICHA enquanto dura (22/12/2026, item 31): visão, tamanho e luz. Ausente = só a pastilha.
   * Lido em `lib/condicoes/efeitosNaFicha.ts`; torto some. Nunca vai ao jogador (`condicaoParaOJogador` é lista).
   */
  naFicha?: EfeitoNaFicha
}

/** De que jogador e de que ficha a condição veio (`CondicaoPropria.origem`). */
export interface OrigemDaCondicao {
  /** O nome do jogador, como a mesa o vê. */
  jogador: string
  /** A ficha (`Personagem.id`) em que ele a criou. */
  personagemId: string
}

/**
 * O que uma condição do catálogo faz sozinha (PLANO §1.5, decisão 10):
 * `vida` tira N de vida no começo de cada vez de quem está com ela; `cura`
 * corta N% de toda cura que a pessoa recebe; `narra` não faz nada sozinha.
 */
export type RegraDaCondicao = 'vida' | 'cura' | 'narra'

/**
 * OLHOS DO GUARDA — o campo de visão de uma ficha de NPC. É do MESTRE: nunca
 * atravessa para o jogador (`lib/fogFilter.ts`). Regras de leitura, do cone e
 * da marca de alerta em `lib/npcWatch.ts`.
 */
export interface TokenWatch {
  /** Para onde o guarda olha, em graus no sentido horário da tela, 0 = leste (mesma convenção de `rotation`). */
  direcao: number
  /** Abertura do olhar em graus, de 15 a 360 (360 = vê em volta). */
  abertura: number
  /** Até onde ele enxerga, em quadrados da grade. */
  alcance: number
}

/**
 * VEÍCULO COM LUGARES (cesto, bote, vagonete): a ficha leva até `lugares`
 * outras fichas da mesma cena. Quem está a bordo anda junto com ela e
 * atravessa o pino junto (`lib/vehicle.ts`).
 */
export interface TokenVehicle {
  /** Quantas fichas cabem, de 1 a `VEHICLE_SEATS_MAX`. */
  lugares: number
  /** Ids das fichas a bordo, na ordem em que embarcaram. Ausente = vazio,
   *  sem linha de migração: quem lê do disco é `readTokenVehicle`. */
  passageiros?: string[]
  /** PUZZLE DO BARCO (25/12/2026): o que cada melhoria somou neste veículo. Ausente = nenhuma. Nunca vai ao jogador. */
  melhorias?: MelhoriaDoVeiculo[]
  /**
   * O MAPA DE DENTRO (26/12/2026): o id do pino PRESO a esta ficha que é a porta para ele. A cena de dentro é a do par do
   * pino, descoberta na hora (`lib/veiculo/mapaDeDentro.ts`) e nunca gravada aqui. Ausente = sem mapa. Nunca vai ao jogador.
   */
  entrada?: string
  /** "Contar a tripulação": os NPCs dentro também ocupam lugar. Ausente = só as fichas de jogador. Nunca vai ao jogador. */
  contaTripulacao?: true
  /**
   * QUEM DIRIGE (V2, 26/12/2026): o id da ficha a bordo que pegou o volante; `null` = largaram e ele está vago. Ausente = o
   * primeiro que embarcou, como sempre foi (`driverOf`, `lib/vehicle.ts`). Nunca vai ao jogador.
   */
  motorista?: string | null
  /**
   * DE ONDE `motorista` VEIO, se estava no mapa de dentro: o id do objeto de onde pegou o volante, ou o do pino da saída
   * quando o mestre a pôs sem objeto nenhum. É para lá que ela volta (`lugarDeVolta`, `lib/veiculo/comando.ts`). Ausente =
   * veio de fora, e quem deixa o volante segue em cima do veículo. Sai quando o volante troca de mão. Nunca vai ao jogador.
   */
  motoristaVeioDe?: string
  /** "SÓ ANDA NA ÁGUA" (26/12/2026): quem dirige não o tira da água (`regras/veiculo/naAgua.ts`). Ausente = anda onde der. Nunca vai ao jogador. */
  soNaAgua?: true
  /** A VIAGEM (27/12/2026): o que o mapa de dentro sente quando ele anda. Ausente = tudo de fábrica. Nunca vai ao jogador. */
  viagem?: ViagemDoVeiculo
  /** O VOO (29/12/2026): as escolhas de quem voa. Ausente = as de fábrica. Nunca vai ao jogador. Grava o formato 47. */
  voo?: VooDoVeiculo
}

/** O que o mestre escolhe no veículo que voa, só o que foge da fábrica (`regras/veiculo/noAr.ts`). A altura de agora é a da ficha (`Token.movimento`). */
export interface VooDoVeiculo {
  /** Casas a mais no passo de quem dirige, de 1 a 20. Ausente = o passo de sempre. */
  passo?: number
  /** Só o mestre muda a altura. Ausente = quem dirige também muda. */
  soOMestre?: true
  /** O DANO DE QUEM CAI DELE (30/12/2026, `regras/veiculo/queda.ts`). Ausente = desligado, com o valor de partida. */
  queda?: QuedaDoVoo
  /** O GUINDASTE do dirigível de carga (30/12/2026, `regras/veiculo/guindaste.ts`). Ausente = ligado, com o peso de fábrica. */
  guindaste?: GuindasteDoVoo
}

/** `peso`: quantas casas de área ele ergue, até 36. Ausente = 9. */
export interface GuindasteDoVoo {
  desligado?: true
  peso?: number
}

/** Quanto cada casa de altura tira de quem cai, de 1 a 50. `desligado` guarda o número de quem desligou. */
export interface QuedaDoVoo {
  porCasa: number
  desligado?: true
}

export type ModoDaViagem = 'parado' | 'devagar' | 'rapido'
export type FrenteNoMapaDeDentro = 'esquerda' | 'cima' | 'baixo'

/**
 * As escolhas do mestre para a viagem, só as que fogem da fábrica (`regras/veiculo/viagem.ts`). As barras vão de 0 a 100, e 0
 * é desligado.
 */
export interface ViagemDoVeiculo {
  /** Ausente = automático: segue os passos do veículo. */
  modo?: ModoDaViagem
  /** Para que lado do mapa de dentro fica a frente dele. Ausente = direita. */
  frente?: FrenteNoMapaDeDentro
  /** Quanto o fundo corre. Ausente = 60. */
  fundo?: number
  /** Quanto a tela dos jogadores balança. Ausente = 30. */
  balanco?: number
  /** O volume do som da viagem. Ausente = 50. */
  som?: number
}

/**
 * O CORPO DO VEÍCULO (V3, 26/12/2026): o objeto que virou veículo, inteiro como estava no mapa, para "Virar objeto de novo"
 * o devolver igual. Com ele, a ficha se desenha, colide, é clicada e aparece na névoa pelo retângulo do objeto girado, e não
 * pelo disco (`regras/veiculo/corpo.ts`). O tamanho e o giro de agora são os da ficha (`size` = o lado maior, em casas).
 * Ao jogador vai só o que o desenho sabe pintar (`tokenForPlayer`).
 */
export interface CorpoDoVeiculo {
  objeto: Prop
  /** O lugar dele na lista de objetos (quem está por cima de quem), para voltar ao mesmo. Nunca vai ao jogador. */
  ordem?: number
  /** O objeto no gancho do guindaste (`regras/veiculo/guindaste.ts`). Ausente = o gancho está vazio, ou o veículo não tem guindaste. */
  carga?: CargaDoGuindaste
}

/** O objeto erguido, inteiro como estava no mapa: ele não está mais em `MapData.props`. */
export interface CargaDoGuindaste {
  objeto: Prop
  /** O lugar dele na lista de objetos. Nunca vai ao jogador. */
  ordem?: number
  /** Para onde a nave olhava quando ele subiu, em graus: a carga vira com ela. */
  giro: number
}

/** Uma melhoria do puzzle do barco valendo no veículo (`puzzles/barco/noMapa.ts`): o que ela somou, para dar para tirar. */
export interface MelhoriaDoVeiculo {
  /** A melhoria ("velaMaior") e o desafio que a fez. */
  id: string
  de: string
  /** Casas a mais no passo de quem dirige. */
  casas?: number
  /** Lugares que entraram na conta de `lugares`. */
  lugares?: number
}

/**
 * Marca de alerta do guarda que o JOGADOR recebe: "?" desconfia (viu alguém
 * na borda do olhar), "!" viu. Montada pelo recorte, nunca gravada no mapa.
 */
export type WatchAlert = '?' | '!'

/**
 * ROTA DE PATRULHA — os pontos por onde um NPC ronda. É do MESTRE: nunca
 * atravessa para o jogador (`lib/fogFilter.ts`), que só vê a ficha andar
 * quando ela está na visão dele. Regras em `lib/npcPatrol.ts`.
 */
export interface TokenPatrol {
  /** Os pontos da rota, em px do mapa, na ordem em que o NPC anda. Do último volta ao primeiro. */
  pontos: PontoDaPatrulha[]
  /** Índice do ponto onde o NPC está (o último alcançado). "Avançar patrulha" vai ao seguinte. */
  atual: number
  /**
   * Patrulha automática ("Patrulhar sozinha"): casas por segundo. Ausente = o
   * padrão (`VELOCIDADE_PADRAO` em `lib/npcPatrol.ts`); mapa antigo não tem.
   */
  velocidade?: number
  /** Patrulha automática: circuito (1-2-3-1, o padrão) ou vai-e-volta (1-2-3-2-1). */
  modo?: ModoDaPatrulha
}

/** Ordem da ronda automática: do último volta ao primeiro, ou volta pelo mesmo caminho. */
export type ModoDaPatrulha = 'circuito' | 'vai-e-volta'

/**
 * Um ponto da rota. `passos` é a MACRO do ponto: o que a ficha faz, em ordem,
 * ao chegar nele na patrulha automática, antes de seguir. Ausente (mapa antigo)
 * = [Esperar 2 s]; lista vazia = segue direto. Regras em `lib/npcPatrol.ts`.
 */
export interface PontoDaPatrulha extends RegionPoint {
  passos?: PassoDaPatrulha[]
}

/**
 * Um passo da macro do ponto da patrulha.
 * - `esperar`: fica parada `segundos`;
 * - `olhar`: vira para `graus` (0 = para cima, horário: a convenção de `rotation`), e o cone da vigia junto;
 * - `velocidade`: `casas` por segundo só no trecho até o próximo ponto;
 * - `falar`: a ficha diz `texto` (campo `fala` da ficha) até voltar a andar;
 * - `sumir` / `aparecer`: oculta ou mostra a ficha (`hidden`); sumida, segue a ronda invisível;
 * - `esperarMestre`: para até o mestre tocar "Seguir" no painel.
 */
export type PassoDaPatrulha =
  | { tipo: 'esperar'; segundos: number }
  | { tipo: 'olhar'; graus: number }
  | { tipo: 'velocidade'; casas: number }
  | { tipo: 'falar'; texto: string }
  | { tipo: 'sumir' }
  | { tipo: 'aparecer' }
  | { tipo: 'esperarMestre' }

export type TipoDePassoDaPatrulha = PassoDaPatrulha['tipo']

/**
 * Ficha no mapa. Sai para o jogador por LISTA BRANCA (`tokenForPlayer` em
 * `lib/fogFilter.ts`): campo novo aqui fica com o mestre até entrar lá.
 */
export interface Token extends PlayerSecret, NoPiso, NaCamada {
  id: string
  characterId: string | null
  name: string
  x: number
  y: number
  size: number
  /** No mapa do mestre: a vida antiga digitada no token, guardada SEM USO desde
   *  a fatia 10 (decisão 4.4: a barra lê a ficha do sistema, `lib/vidaDaFicha.ts`;
   *  fica no arquivo para dar para voltar atrás, e nunca vai ao jogador). No
   *  recorte do jogador: a proporção da barra que ele pode ver. Sem migração.
   *  Quem lê do jogador passa por `readTokenHealth` (`lib/tokenHealth.ts`). */
  health?: TokenHealth | null
  /** Caminho absoluto da imagem importada (mesmo pipeline de Prop.src).
   *  null = círculo genérico, render idêntico ao de drawTokens.ts:10-18.
   *  NÃO viaja para o jogador: é caminho do disco do mestre (lib/fogFilter.ts). */
  image: string | null
  /** Cópia pequena e AUTO-CONTIDA da foto (`data:image/...;base64,...`) — a
   *  única forma que atravessa o recorte do jogador, e por onde a foto que o
   *  JOGADOR escolhe na tela dele chega ao mapa. `undefined` === null (token
   *  sem cópia embutida, aparência idêntica à de antes deste campo) — mesmo
   *  padrão de `rotation`/`locked`/`hidden`. Regra de uso e teto em
   *  `lib/tokenPhoto.ts`. */
  imageData?: string | null
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). EXCEÇÃO na tela do jogador: o campo PRESENTE (0
   *  inclusive, "para cima") é a FRENTE da ficha e desenha o bico; ausente =
   *  ficha sem frente (`player/facingMarker.ts`). Nunca trocar 0 por ausente. */
  rotation?: number
  /** Cor do disco da ficha, em `#rrggbb` — é o que separa aliado de inimigo
   *  no meio da luta. `undefined`/`null` === a cor de fábrica
   *  (`TOKEN_COLOR_DEFAULT`, o mesmo azul de sempre), então mapa salvo antes
   *  deste campo abre idêntico e não há linha de migração — mesmo padrão de
   *  `rotation`/`locked`/`hidden`. Valor fora de `#rrggbb` também cai no
   *  default (`lib/tokenColor.ts`), porque mapa do disco chega cru.
   *  ATRAVESSA para o jogador: não é caminho de disco do mestre, é aparência
   *  da peça, e a mesa inteira precisa enxergar a mesma separação. */
  color?: string | null
  /** "Nome para os jogadores" — o que a mesa lê embaixo da ficha no lugar de
   *  `name`, que é o nome de TRABALHO do mestre ("Capataz traidor").
   *  `undefined` = "O mesmo" (mapa salvo antes deste campo abre idêntico, sem
   *  linha de migração); texto = "Outro" (pode ser `''` enquanto o mestre não
   *  digitou: a ficha sai sem rótulo, nunca com o nome de trabalho); `null` =
   *  "Nenhum" (sem rótulo). O DONO da ficha sempre recebe `name`. NÃO viaja
   *  para jogador nenhum: o recorte troca o nome e apaga este campo
   *  (`lib/tokenPublicName.ts`, `lib/fogFilter.ts`). */
  publicName?: string | null
  /**
   * TOKEN POSTO PELO PRELÚDIO (24/12/2026): o verbete dono do nome. Enquanto ele está oculto, `publicName` é `null`;
   * revelado, o campo sai sozinho (`regras/nomeDoVerbete.ts`). O mestre que escolhe o "Nome para os jogadores" à mão
   * solta a ligação. NÃO viaja para jogador nenhum, como o `publicName`.
   */
  nomeDoVerbete?: string
  /** O título de onde o `name` saiu: enquanto o nome for ele, segue o título de agora (`regras/tituloCopiado.ts`). Só do mestre. */
  tituloCopiado?: string
  /**
   * A PÁGINA DELE NO PRELÚDIO (28/12/2026), sem mandar em nada: só diz de quem é o boneco. Fica no lugar de `nomeDoVerbete`
   * quando o nome é do mestre ("Outro", "Nenhum") ou a página ainda não pode dizer quem o lê. NÃO viaja para jogador nenhum.
   */
  paginaDoPreludio?: string
  /**
   * Condições marcadas pelo mestre (envenenado, caído...), desenhadas como
   * pastilhas em cima da ficha no editor e na tela de quem joga.
   * Ausente é nenhuma condição — sem linha de migração, mesmo padrão de
   * `color`/`rotation`: mapa salvo antes deste campo abre idêntico, e
   * desmarcar a última apaga o campo em vez de gravar `[]`.
   *
   * O mapa do disco chega CRU (`lib/mapFile.ts`), então quem lê passa por
   * `tokenConditionsOf`, que joga fora o que não é da lista. ATRAVESSA para o
   * jogador junto com a ficha — e só quando a ficha atravessa
   * (`lib/fogFilter.ts`), com os ids da lista e nada mais.
   */
  conditions?: TokenCondition[]
  /**
   * Condições CRIADAS pelo mestre marcadas nesta ficha. Cada uma vai inteira
   * (nome, cor, desenho), e não só o id: o mapa abre em outro computador com a
   * marca no lugar e a tela de quem joga a desenha sem a lista do mestre.
   * Ausente é nenhuma; quem lê passa por `condicoesPropriasOf`. ATRAVESSA para
   * o jogador junto com a ficha, já limpa (`lib/fogFilter.ts`).
   */
  condicoesProprias?: CondicaoPropria[]
  /**
   * PRAZO das condições desta ficha (Fase 3): turnos que faltam e vida por
   * turno, uma entrada por nome. Ausente é nenhum prazo (a pastilha fica até o
   * mestre tirar, como antes), sem linha de migração. O mapa do disco chega
   * CRU: quem lê passa por `prazosDaFicha` (`lib/prazoDaCondicao.ts`). NÃO
   * atravessa para o jogador (`lib/fogFilter.ts` monta a ficha campo a campo).
   */
  prazosDasCondicoes?: PrazoDeCondicao[]
  /**
   * OLHOS DO GUARDA: a ficha é um NPC que vigia (`lib/npcWatch.ts`). Ausente
   * ou `null` = ficha comum, sem linha de migração. O mapa do disco chega
   * CRU: quem lê passa por `readTokenWatch`. NÃO atravessa para o jogador.
   */
  vigia?: TokenWatch | null
  /**
   * Só no RECORTE do jogador: a marca do guarda que ele enxerga
   * (`tokenForPlayer` em `lib/fogFilter.ts`). O que estiver gravado aqui no mapa do mestre é
   * jogado fora pelo recorte.
   */
  alerta?: WatchAlert
  /**
   * ROTA DE PATRULHA do NPC (`lib/npcPatrol.ts`). Ausente = ficha sem rota,
   * sem linha de migração. O mapa do disco chega CRU: quem lê passa por
   * `readTokenPatrol`. NÃO atravessa para o jogador.
   */
  patrulha?: TokenPatrol
  /**
   * O que a ficha está dizendo agora (passo `falar` da patrulha, `lib/patrulhaAndando.ts`).
   * Some quando ela volta a andar. Vai ao jogador só junto com a ficha, isto é,
   * só quando ele a enxerga (`tokenForPlayer`). Ausente = calada.
   */
  fala?: string
  /**
   * A causa da fala do guarda (`lib/vida/falaDoGuarda.ts`): só lê o balão quem vê a ficha que ele viu, ou quem ouviu o barulho
   * que o chamou. Da sessão: não vai ao arquivo nem ao jogador. Ausente = a fala não tem causa (a da patrulha e a da rotina).
   */
  falaPor?: CausaDaFala
  /**
   * O trem em que a ficha vai por onde as jogadoras não o veem, o túnel ou a linha oculta (28/12/2026, `stores/trensStore.ts`): só quem
   * vai no mesmo trem a vê, e ela enxerga pouco. Não vai ao jogador. Leia por `tunelDaFicha`, que ignora a de um trem que já não há.
   */
  noTunel?: string
  /** Token não pode ser movido/editado. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /**
   * CONGELAR FICHA: o mestre segura a ficha contra o JOGADOR. O servidor da
   * sala recusa todo pedido de jogador que a moveria — o passo, a escada, a
   * passagem pelo pino, e de carona (a bordo ou levada) — e o mestre continua
   * movendo à vontade. Diferente de `locked`, trava do editor que segura o
   * mestre também. `undefined` === false, sem linha de migração; o
   * "Descongelar todos" apaga o campo, o interruptor da ficha grava `false`
   * (como o Travado). Quem lê do disco passa por `estaCongelada` (`lib/congelar.ts`).
   * Atravessa só para o DONO da ficha (`lib/fogFilter.ts`), onde vira o floco
   * e o aviso "Congelado pelo mestre".
   */
  congelado?: boolean
  /**
   * RASTROS: "Nunca deixa" (`semRastro`, o campo de sempre) e "Sempre deixa"
   * (`rastroSempre`, 23/12/2026: vale mesmo com a cena em "Só jogadores").
   * Nenhum dos dois = segue a cena. Quem lê e grava é só `rastroDaFicha` e
   * `comRastro` (`regras/rastros.ts`), um de cada vez. Nunca vão ao jogador
   * (`tokenForPlayer` é lista branca). O arquivo os guarda sem código (a leitura
   * das fichas leva o resto inteiro).
   */
  semRastro?: true
  rastroSempre?: true
  /** "Oculto no editor": fantasma transparente no mapa do mestre, e o
   *  jogador nunca o recebe (`lib/nevoa/`). `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** Ficha de personagem do mestre (NPC): não vira botão de "Atribuir" de um
   *  clique no card de quem espera personagem (continua na lista). Metadado
   *  do mestre: NÃO atravessa para o jogador (`lib/fogFilter.ts`).
   *  `undefined` === false — sem linha de migração. */
  npc?: boolean
  /** MOCHILA: itens que a ficha carrega (ITEM PEGÁVEL). Gravada com a cena,
   *  viaja com a ficha. `undefined` === vazia, sem migração. O jogador só
   *  recebe a mochila da PRÓPRIA ficha (`lib/fogFilter.ts`). */
  mochila?: CarriedItem[]
  /** BOLSA: moedas que a ficha carrega (MOEDAS E TROCA, `lib/troca.ts`).
   *  Inteiro positivo; `undefined` === zero, sem migração. Viaja com a ficha,
   *  e o jogador só recebe a bolsa da PRÓPRIA ficha (`lib/fogFilter.ts`). */
  moedas?: number
  /** AJUDANTE CONTRATADO — o acordo como o jogador que SEGURA a ficha
   *  emprestada o lê. Campo de FIO, nunca do arquivo: o acordo mora na sessão
   *  do host junto da posse (`net/hostSession.ts`), o recorte põe este campo só
   *  na ficha emprestada que vai a quem a segura (`lib/fogFilter.ts`) e
   *  `deserializeMap` o descarta se um arquivo trouxer. */
  contrato?: TokenContract
  /** NPC EMPRESTADO — a ficha de NPC do mestre (`npc`) que o jogador segura
   *  sem acordo (dada pelo "Atribuir"): anda e dá visão, mas nome e foto são
   *  do mestre. Campo de FIO, nunca do arquivo: o recorte põe `true` só na
   *  ficha que vai a quem a segura (`lib/fogFilter.ts`), apaga o que vier do
   *  mapa do mestre, e `deserializeMap` o descarta se um arquivo trouxer. */
  emprestada?: boolean
  /** ROTINA DO NPC: onde a ficha fica em cada valor de um ESTADO DO MUNDO
   *  ("Apito: Aurora, Meio, Brasa"). Trocar o estado leva a ficha ao posto,
   *  inclusive para outra cena (`lib/rotinaDoNpc.ts`). Do mestre: NÃO atravessa
   *  para jogador nenhum, nem para quem segura a ficha (`lib/fogFilter.ts`).
   *  `undefined` = sem rotina — mapa salvo antes deste campo abre igual. */
  rotina?: RotinaDoNpc
  /** VIDA (rotina de NPC, R0.1): a ficha anda pelo relógio da vida (`stores/vidaStore.ts`), e a rotina e a patrulha
   *  antigas a pulam. Do mestre: fica fora do `tokenForPlayer`. `undefined` = sem vida, a ficha de sempre. */
  vida?: VidaDaFicha
  /** CENSO (Cidade viva, contrato da V4, `types/populacao.ts`): a pessoa do censo que esta ficha é (semente, zona e
   *  número; o nome é derivado e nunca vai ao disco). Do mestre: fica fora do `tokenForPlayer`. `undefined` = ficha comum. */
  censo?: CensoDaFicha
  /**
   * LEVAR FICHA JUNTO: id da ficha que LEVA esta (o ferido carregado, o NPC
   * escoltado). Ela anda junto no arrasto e atravessa o pino de viagem junto.
   * Ausente/`null` = ficha solta, sem linha de migração. Quem leva não pode
   * ser levado (sem cadeia). O mapa do disco chega CRU: quem lê passa por
   * `lib/carry.ts`. NÃO atravessa para o jogador (`lib/fogFilter.ts`).
   */
  levadoPor?: string | null
  /**
   * O VEÍCULO QUE A JOGADORA LARGOU NUMA ZONA OCULTA (27/12/2026), e o NPC que ficou nele: onde estavam quando ela desceu. Parados
   * ali, seguem à vista dela, que os trouxe (`lib/nevoa/zonaComoChao.ts`); mudou de lugar, não vale mais. Nunca vai ao jogador.
   */
  largadaNaZona?: { x: number; y: number }
  /** "Ficha de jogador": quem entra na sala sem personagem pode pedir esta
   *  ficha enquanto ela não tiver dono. `undefined` === false (ficha de NPC,
   *  fora da lista) — sem linha de migração. Marca opt-in de propósito: a
   *  lista vai a quem ainda não tem visão nenhuma, então só o que o mestre
   *  oferece entra nela (`claimableTokensForPlayer`, `lib/fogFilter.ts`).
   *  NÃO viaja no mapa do jogador: é metadado do mestre. */
  playerCharacter?: boolean
  /** MARCA DE COMPANHEIRO: a ficha é de OUTRO jogador da mesa. Só o recorte do
   *  jogador escreve este campo (`lib/fogFilter.ts`), e só em ficha que ele já
   *  recebe; o mapa do mestre nunca o guarda (o recorte apaga o que vier dele).
   *  Ausente = NPC ou a própria ficha. */
  companion?: TokenCompanion
  /**
   * VEÍCULO: a ficha é um cesto/bote/vagonete com lugares. Ausente = ficha
   * comum, sem linha de migração. O mapa do disco passa por `readTokenVehicle`
   * (`lib/mapFile.ts`). NÃO atravessa para o jogador: a lista de passageiros
   * entregaria ficha que a névoa ou o mestre escondem (`lib/fogFilter.ts`).
   */
  veiculo?: TokenVehicle
  /** O objeto que virou este veículo: com ele a ficha é um retângulo que gira, e não um disco. Ausente = o disco de sempre. */
  corpo?: CorpoDoVeiculo
  /**
   * VEÍCULO, na tela do jogador: a PRÓPRIA ficha dele está a bordo, e se é a
   * motorista (a primeira a bordo, que leva o veículo e todos). Campo de FIO,
   * nunca do arquivo: só o recorte do jogador o escreve, só na ficha do dono
   * (`lib/fogFilter.ts`), sem a lista de quem mais vai a bordo; `deserializeMap`
   * o descarta se um arquivo trouxer. Ausente = a pé.
   */
  aBordo?: TokenAboard
  /**
   * VEÍCULO, na tela do jogador: esta ficha que ele vê é um veículo em que dá
   * para subir (o botão "Subir" quando a ficha dele encosta). Campo de FIO,
   * como `aBordo`: nem lugares nem passageiros vão junto. Ausente = ficha comum.
   */
  embarcavel?: boolean
  /**
   * PUZZLE DO BARCO, na tela do jogador: as casas que o barco que ELE dirige soma ao passo da cena. Campo de FIO, como
   * `aBordo`: só o recorte o escreve, só na ficha do dono. Ausente = nada a somar.
   */
  passoDoBarco?: number
  /**
   * MAPA DE CONTINENTE, na tela do jogador: esta ficha que ele vê é de jogador
   * e vira o pino, nesta cor (`#rrggbb`: a "Cor" da ficha ou, sem ela, a cor do
   * dono — `lib/marcadorDeContinente.ts`). Campo de FIO, como `aBordo`: só o
   * recorte o escreve, só em ficha que já atravessa; `deserializeMap` o descarta
   * se um arquivo trouxer. Ausente = ficha de sempre (NPC, ou cena "Normal").
   */
  pino?: string
  /**
   * AURA DA FICHA (`lib/auras.ts`): o efeito em volta do disco. O mestre
   * escolhe (botão direito, "Aura ›") e ela começa ligada; o jogador só liga e
   * desliga a da própria ficha. Ausente = sem aura, sem linha de migração. O
   * mapa do disco chega CRU: quem lê passa por `lerAura`. ATRAVESSA para o
   * jogador junto com a ficha que ele vê (`lib/fogFilter.ts`): é aparência.
   */
  aura?: AuraDaFicha
  /** ÁREAS PRESAS À FICHA (22/12/2026, item 32), até 3. Ausente = nenhuma. Só do mestre: ela recebe `MapData.areasVistas`. Grava o formato 8. */
  areas?: readonly AreaPresa[]
  /**
   * Transformações (M4b): a `aura` desta ficha vem da forma ligada, não do token (`tokensComAsAurasDasFormas`). Só na tela:
   * o desenho do mestre e o recorte do jogador a escrevem; o arquivo nunca grava (`fichaComAuraDoArquivo` a descarta).
   * Com ela, o menu "Aura" do jogador some (`auraQueOJogadorLiga`). Ausente = a aura gravada, a de antes.
   */
  auraDaForma?: true
  /**
   * MUDAR FICHA (`lib/mudarFicha.ts`): o id do cartão de transformação da
   * ficha de personagem ligada cuja imagem o token mostra FORA da batalha (na
   * batalha, a forma ligada dela vence). Ausente, desligado ou id que a ficha
   * ligada não tem mais (cartão apagado, outra ficha ligada) = a forma Ativa
   * na ficha, se ela tem imagem, senão a base (`imagemDaFormaNoToken`).
   * NÃO atravessa para o jogador: ele recebe a imagem pronta em `fotoDaForma`.
   */
  formaVisivel?: string
  /**
   * MUDAR FICHA, na tela do jogador: a imagem que a ficha ligada dá ao token,
   * a da forma ou o retrato (`formasVisiveisDoMapa`; referência de mídia ou a
   * embutida, `lib/midia.ts`). Campo de FIO, como
   * `pino`: só o recorte o escreve, com a imagem que o host achou na ficha de
   * personagem (`formasParaJogador`); `deserializeMap` o descarta se um
   * arquivo trouxer. Ausente = a foto de sempre.
   */
  fotoDaForma?: string
  /** COMO ANDA E A QUE ALTURA (22/12/2026, item 22). Ausente = no chão, andando. Aos colegas vai só a altura. Grava o formato 8. */
  movimento?: MovimentoDaFicha
  /** EM CIMA DE UMA PONTE do relevo (29/12/2026): o id dela. Ausente = no chão, mesmo com uma ponte por cima. Grava o formato 42. */
  naPonte?: string
  /** A MOLDURA DESTA FICHA (22/12/2026, item 33). Ausente = a da cena. Só do mestre. Grava o formato 8. */
  moldura?: MolduraDaFicha
  /** Campo de FIO, só no recorte do jogador: a moldura já resolvida. O arquivo que a trouxer a perde (`fichaDoFormato8`). */
  molduraNaTela?: MolduraNaTela
  /** Campo de FIO, só no recorte do jogador: a segunda barra, onde a vida já vai. O arquivo que a trouxer a perde. */
  segundaBarra?: SegundaBarraNaTela
}

/** A ficha do jogador a bordo de um veículo, como a tela dele a lê. */
export interface TokenAboard {
  /** `true` = é a motorista: o passo dela leva o veículo e todos a bordo. */
  motorista: boolean
  /** O veículo que ela dirige só anda na água: na mão dela ele para na margem, como no mestre. Ausente = anda em terra. */
  soNaAgua?: true
  /**
   * Como o veículo que ela dirige anda (30/12/2026): sem isto a água segurava na mão dela o bote que o mestre deixa passar, e
   * ele ficava preso debaixo da ponte. Só na ficha de quem dirige, nunca na dele nem na de quem vai de carona. Ausente = no chão.
   */
  movimento?: Pick<MovimentoDaFicha, 'jeito' | 'altura'>
  /**
   * Só na ficha de quem dirige um veículo de DISCO (27/12/2026): as fichas que andam junto com a dela, o veículo e quem vai
   * nele, para irem na mão. Só ids que já estão na tela dela. Ausente = nenhuma (a pé, veículo com corpo, mestre antigo).
   */
  leva?: string[]
}

/** Quem joga com a ficha: nome do jogador e a cor de sinal dele (`#rrggbb`, `lib/signals.ts`). */
export interface TokenCompanion {
  name: string
  color: string
}

/** A rotina de uma ficha (`Token.rotina`): um posto por valor do estado, no máximo. */
export interface RotinaDoNpc {
  /** O estado do mundo que manda nesta rotina (`Adventure.estados`). */
  estadoId: string
  /** Valor sem posto = a ficha fica onde está quando o estado vira para ele. */
  postos: PostoDaRotina[]
}

/** Onde a ficha vai quando o estado vira para `valor`: cena da aventura e ponto em px de mundo. */
export interface PostoDaRotina {
  valor: string
  sceneId: string
  x: number
  y: number
  /**
   * ROTINA POR PERÍODO: o posto só vale neste período da cena onde o NPC está
   * (`periodoDaCena`); ausente = em todos (o posto de antes do campo). Só do
   * mestre: a rotina inteira fica fora do recorte do jogador.
   */
  periodo?: Periodo
  /**
   * ETAPAS DO POSTO (Caminhos F4): o que a ficha faz ao chegar, com os passos
   * da patrulha (esperar, falar, olhar...), lidos por `readPasso`. Ausente =
   * esperar 2 s e seguir (o posto de antes do campo). Também só do mestre.
   */
  passos?: PassoDaPatrulha[]
}

/** O acordo do ajudante contratado (`Token.contrato`). */
export interface TokenContract {
  /** O que o ajudante faz, como o mestre escreveu ("levar o recado"). `''` = sem tarefa escrita. */
  tarefa: string
  /** Fim do acordo, em ms desde 1970 no relógio do MESTRE. `null` = até o mestre retomar. */
  ate: number | null
  /** `true` = o jogador vê pelos olhos do ajudante; `false` = a ficha anda, mas não enxerga por ele. */
  visao: boolean
}
