/**
 * OS TIPOS DA VISTA DO JOGADOR: o que o recorte (`lib/fogFilter.ts`) devolve
 * e o que recebe de cada jogador. Só tipos, sem código. Saíram do fogFilter
 * sem mudar nada (Fase 3 do plano).
 */
import type { LeitorDoPreludio } from '../../regras/reveladoNoPino'
import type { DoorState, Drawing, FloorPiece, HazardKind, MapData, MapLine, MapMarker, Pin, Region, RegionPoint, Stair, TokenCompanion, TokenContract, Wall } from '../../types/map'
import type { BlocoDoQuintal, CasaVista } from '../../types/mapa/cidade'
import type { CavernaLembrada } from './cavernaEscondida'
import type { AguasLembradas } from './aguaLembrada'
import type { TerrenoLembrado } from './terrenoLembrado'
import type { EstiloLembrado } from './estiloParaJogador'
import type { RuasLembradas } from './ruasLembradas'
import type { RelevoLembrado } from './relevoEscondido'
import type { PlayerHazard } from '../hazards'
import type { PlayerAreaTrigger } from '../areaTriggers'
import type { OneWayExits } from '../pinTravel'
import type { BarrasParaJogador } from '../vidaDaFicha'
import type { FormasVisiveis } from '../mudarFicha'
import type { PastilhasDasFichas } from '../condicoes/pastilhas'
import type { LeiturasDoJogador } from '../../types/cenarioEFalas'
import type { PapeisDosDocumentos } from '../../documentos/recorte'
import type { Exploration } from '../exploration'
import type { PinoPorAchar } from './pinoNovoParaJogador'
import type { VisionRadius } from './raio'
import type { Segment } from '../visibility'

export interface PlayerMapView {
  map: MapData
  vision: RegionPoint[][]
  /** Portas dentro da visão atual: saíram com o estado real e o chamador deve lembrá-lo. */
  visibleDoorIds: string[]
  /**
   * Pinos do recorte dentro da visão ATUAL. O resto do recorte saiu só por
   * explorado (névoa): estado vivo dele (a barra do jogador) não pode chegar,
   * senão denuncia quem está lá. O chamador lembra o estado dos que estão aqui.
   */
  visiblePinIds: string[]
  /**
   * Sempre vazia (0.6.39). Levava o polígono das zonas ocultas, pintado de
   * preto na tela, e dizia ao jogador onde o mestre esconde alguma coisa. Hoje
   * a zona é chão comum para ele. O campo fica no formato porque a página
   * antiga do jogador e o patch da vista ainda o leem.
   */
  concealed: RegionPoint[][]
  /**
   * O que o pincel de revelar mostra e nenhuma ficha dele vê de verdade: o
   * chamador não marca explorado em célula que toque nessas, e NÃO guarda o
   * contorno do anel de visão que encosta nelas. A zona oculta em si NÃO entra
   * (0.6.39), nem a sala secreta fechada (caça de 12/11/2026, N3): ao vivo as
   * duas são chão comum para o jogador, e fora daqui a memória as lembra igual;
   * antes viravam um buraco preto com o formato exato delas. Quem as protege é
   * o recorte (nada de dentro delas sai, nem pelo explorado). NÃO sai pela rede.
   */
  blocked: RegionPoint[][]
  /**
   * TETO DE CONSTRUÇÃO — polígonos das salas de teto FECHADO para este jogador.
   *
   * Separado de `blocked` DE PROPÓSITO, e a separação é a feature: o contorno
   * de um prédio não é segredo (ele já sai desenhado em `map.regions`), então
   * ele não pode entrar no balde que faz `rememberRing` jogar fora o anel de
   * visão inteiro. O que o teto veta é só a GRADE de células: o chamador apaga
   * as células cobertas por estes polígonos depois de marcar
   * (`forgetInside`, `lib/exploration.ts`), e é isso que apaga da memória do
   * jogador o interior que ele percorreu enquanto o teto estava aberto.
   */
  roofs: RegionPoint[][]
  /**
   * ZONA DE PERIGO — só o que este jogador ENXERGA agora: tipo e polígono de
   * cada sala tomada que está na visão dele. Perigo é coisa que se move, então
   * vale a regra das entidades dinâmicas (visão atual, nunca o explorado).
   * Nunca o id da zona nem o da sala; `map.hazards` do recorte não existe.
   */
  hazards: PlayerHazard[]
  /**
   * ZONA DE PERIGO — perigos das salas onde está uma ficha deste recorte, se
   * o mestre não esconde a sala (secreta, zona oculta, teto). Visível ou não.
   * NÃO sai pela rede: é o que o host consulta para mandar "Você entrou no
   * fogo" sem contar o tipo de um perigo escondido.
   */
  hazardsHere: { tokenId: string; kind: HazardKind }[]
  /**
   * GATILHO DE ÁREA — só o que o mestre REVELOU, e só na área que o jogador
   * já conhece (a região saiu neste recorte): tipo e polígono. Anotação
   * estática, então vale o explorado, como a própria região. Nunca o id do
   * gatilho nem o da região; `map.gatilhos` do recorte não existe.
   */
  gatilhos: PlayerAreaTrigger[]
  /**
   * TEXTO DA SALA — ids das Salas COM texto de entrada em que uma ficha do
   * jogador está agora, estritamente dentro, e que ele pode ler (a Sala saiu
   * no recorte, fora de teto fechado e de zona oculta, e a ficha não está em
   * zona oculta nem em sala secreta). O chamador compara com as que ele já
   * visitou para mandar o cartão só na primeira entrada. Não sai pela rede.
   */
  occupiedRooms: string[]
  /**
   * DENTRO DA SALA SECRETA — ids das salas secretas que uma ficha do jogador
   * ocupa agora, estritamente dentro, e que por isso abriram para ELE. O
   * chamador as guarda como descobertas por este jogador e as devolve em
   * `discoveredSecretRooms`: a sala continua no mapa lembrado dele depois que
   * ele sai. Não sai pela rede.
   */
  occupiedSecretRooms: string[]
  /**
   * SALA SECRETA NA MEMÓRIA (caça de 12/11/2026, N3) — as salas secretas
   * FECHADAS para este jogador neste recorte (id e polígono) e as ABERTAS
   * para ele (ficha dentro ou já descoberta). A memória marca por cima da
   * fechada como chão vazio (é o que a visão mostra dela), e o recorte
   * responde "não explorado" lá dentro. O chamador guarda as fechadas e, no
   * recorte em que uma deixa de estar fechada (abriu, deixou de ser secreta ou
   * sumiu), apaga da memória o lugar dela antes de marcar: o interior nasce
   * PRETO, nunca lembrado. NÃO saem pela rede (o polígono é o formato dela).
   */
  closedSecretRooms: SalaSecreta[]
  openSecretRooms: SalaSecreta[]
  /**
   * FORA DO CHÃO (26/12/2026) — o Chão que limita a visão DELE neste recorte, sem nada do que ele não recebe (sala
   * secreta fechada, zona oculta, camada escondida, desenho e água secretos, casa de teto fechado). É a régua do que a
   * memória esquece quando a cena volta a "Bloqueado": outra lista deixava a lembrança no formato do segredo. Não sai pela
   * rede.
   */
  chaoDaVisao: FloorPiece[]
  /**
   * VER PELA PORTA ABERTA — a espiada deste jogador, ou `null` quando ninguém
   * dele está no vão de uma porta aberta de prédio de teto fechado. Sai pela
   * rede (`snapshot.peek`): a tela recorta o telhado desses prédios pela visão
   * de quem espia. Não traz nada novo — as ids são de prédios que já saíram em
   * `map.regions`, e a visão é a mesma que já vai em `vision`.
   */
  peek: RoofPeek | null
  /**
   * MEMÓRIA POR FICHA — a visão de CADA ficha que é olho do jogador (a mesma
   * enviada, sem o pedaço do pincel) e as portas que o anel dela vê. O host
   * grava isso na memória da ficha (`net/hostSession.ts`). Não sai pela rede:
   * juntas, elas dizem qual ficha viu o quê.
   */
  eyes: PlayerEye[]
  /**
   * CÔMODO LEMBRADO — os cômodos (`RoomMeta.comodo`) que este jogador CONHECE
   * neste recorte: vistos agora (ficha dentro, ou olhando para dentro pela
   * porta), já lembrados (`seenRooms`) ou com o interior já explorado. O
   * chamador guarda os ids para devolvê-los em `seenRooms` e marca o polígono
   * INTEIRO no explorado — é isso que levanta a névoa do cômodo todo, e não só
   * do pedaço que a linha de visão alcançou. Não sai pela rede.
   *
   * `roomsInside`: polígonos das Salas DENTRO do cômodo que a lembrança dele
   * não cobre — prédios de teto (abertos OU fechados) que encostam no cômodo
   * e não o contêm, e Salas sem teto aninhadas nele (o quarto dentro da
   * casa). O chamador os bloqueia ao marcar o cômodo: senão o contorno
   * lembrado cobriria a Sala de dentro, e a memória entregaria o interior dela
   * (o quarto atrás da porta trancada, a casa quando o teto abrisse).
   */
  rememberedRooms: { id: string; points: RegionPoint[]; roomsInside: RegionPoint[][] }[]
  /**
   * Cômodos ainda NÃO vistos que ficam DENTRO de um cômodo lembrado (a
   * despensa no canto da sala). O chamador não marca explorado em célula que
   * toque neles ao marcar os lembrados: sem isso o polígono da sala levantaria
   * a névoa da despensa junto. O vizinho de parede não entra: a marcação só
   * pega célula inteira dentro do lembrado, e bloqueá-lo deixaria escura a
   * faixa colada na parede comum. Não sai pela rede.
   */
  unseenInsideRemembered: RegionPoint[][]
  /**
   * CONE PELO VÃO — retângulos de célula que o cone abre no chão do prédio de
   * teto fechado (janela, grade, "Espiar"), para o chamador desenhar como
   * vista sem virar memória: `forgetInside` apaga o que fica dentro do
   * prédio depois de marcar. Vazio sem prédio de teto fechado nem cone.
   */
  glimpses: RegionPoint[][]
  /**
   * A memória da planta DEPOIS deste recorte: o que está na visão agora entra
   * (versão atual), o que o jogador viu mudar ou sumir sai, o que o mestre
   * esconde item a item (oculto, secreto) sai; camada escondida fica guardada,
   * sem sair. O chamador guarda para o próximo recorte. Sem `remembered` na
   * entrada, volta só com o que está à vista agora.
   */
  plan: PlanMemory
  /**
   * PORTAS POR ATRAVESSAR — ids das portas que SAÍRAM neste recorte (como
   * porta) com um dos lados ainda na névoa para este jogador: nem visto agora,
   * nem explorado, nem dentro de cômodo lembrado. Lugar que o mestre esconde
   * (sala secreta, zona oculta, teto fechado, cômodo não visto) conta como
   * névoa, então a marca só repete o que a tela dele já mostra. SAI pela rede
   * (`snapshot.porAtravessar`, `net/hostSession.ts`).
   */
  portasPorAtravessar: string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras): o olhar de cada ficha dele e quais
   * anéis de `vision` são desse olhar (`olharesDaVisao`). Ausente = nenhuma
   * ficha dele com anel de olho. SAI pela rede (`snapshot.olhares`).
   */
  olhares?: OlharDaVisao[]
  /**
   * DEBAIXO DA TERRA (`debaixoDaTerra`, `regras/ferrovia/naCena.ts`): a volta que os olhos dele no túnel do trem alcançam, e a mesma
   * em volta de cada colega que ele vê nesse trem, com os olhares dela. À parte de `vision` porque ali não há chão de todos: nada disto vira explorado, mostra o que está em cima do morro nem entra em
   * conta do que ele vê. Só a tela junta as duas (`visaoDaTela`). Ausente = nenhum olho dele no túnel.
   */
  noTunel?: { vision: RegionPoint[][]; olhares: OlharDaVisao[] }
  /**
   * CEGUEIRA (característica da ficha): o centro de cada ficha que um olho
   * cego dele SENTE e não vê — até o raio normal do olho, de centro a centro,
   * atrás de parede inclusive. Só a posição, arredondada, em ordem de posição
   * e sem repetida: nunca id, nome, retrato, tamanho ou cor. Ausente = nenhum
   * olho cego, ou ninguém na faixa. SAI pela rede (`snapshot.ondas`).
   */
  ondas?: RegionPoint[]
  /**
   * QUEM PODE OUVIR (auditoria de 16/11/2026): ids dos "?" com lista própria
   * que passaram por TODA regra do pino ("Quem vê", oculto, secreto, camada,
   * zona oculta, sala secreta, teto, névoa) e saíram vazios porque nenhuma
   * entrada é dele ainda (desde 16/11/2026 o marcador sai). É o que o "Dizer
   * agora" a todos alcança. NÃO SAI pela rede. Ausente = nenhum.
   */
  perguntasCaladas?: string[]
  /** PINOS NOVOS: os escondidos que ela ainda não achou e que só isso segura (`pinoNovoParaJogador.ts`). NÃO SAI pela rede. Ausente = nenhum. */
  pinosPorAchar?: PinoPorAchar[]
  /**
   * VULTO SEM DONO (0.6.39): ids das fichas deste recorte que saíram sem o rosto
   * (longe, no escuro) ou com outro nome posto pelo mestre. O host não pode
   * apontá-las como "ficha de colega" (`partyTokens`, `party.update`, a resposta
   * a quem dá ou usa um item nelas): desfaria o disfarce. NÃO SAI pela rede. Ausente = nenhuma.
   */
  fichasSemDono?: ReadonlySet<string>
}

/**
 * QUEDA DO ALCANCE (peça D das sombras da caça de 12/11/2026, S4b; protótipo
 * aprovado em `docs/design/sombras/prototipo-sombras.html`): a tela do jogador
 * escurece os últimos 30% do alcance de cada olhar, e só os anéis do OLHO. Os
 * anéis de luz (lampião, fogo, sala escura acesa), as frestas e os vislumbres
 * não caem: o claro de uma luz além do raio continua aceso.
 *
 * Não revela nada: o centro é o da ficha DELE (que ele já tem no recorte), o
 * raio é o do anel que ele já recebe, e os índices só dizem quais anéis que
 * ele já tem são do olho.
 */
export interface OlharDaVisao {
  /** O centro da ficha, em px de mundo. */
  x: number
  y: number
  /** O alcance do olho, em px de mundo: o raio da ficha; na cena escura, o do anel de perto. */
  raio: number
  /** Índices, em `vision`, dos anéis deste olho. */
  aneis: number[]
}

/**
 * VER PELA PORTA ABERTA DE PRÉDIO FECHADO. O teto continua fechado; só o cone
 * que passa pela porta aberta, visto por quem está no vão, fica à vista.
 */
export interface RoofPeek {
  /** Prédios de teto fechado espiados agora, todos presentes em `map.regions`. */
  roofIds: string[]
  /** A visão enviada de cada ficha que está no vão: é o recorte do telhado. */
  vision: RegionPoint[][]
}

/** O que uma ficha vê agora: anel de visão e portas dentro dele. */
export interface PlayerEye {
  tokenId: string
  vision: RegionPoint[]
  doorIds: string[]
}

/** Uma sala secreta pelo id e pelo polígono (o que o host guarda dela). */
export interface SalaSecreta {
  id: string
  points: RegionPoint[]
}

/**
 * MARCA DE COMPANHEIRO, por id de JOGADOR: nome e cor de sinal de quem está na
 * mesa. Montada pelo host (`net/hostSession.ts`), que é quem conhece os nomes.
 */
export type CompanionMarks = ReadonlyMap<string, TokenCompanion>

/**
 * "QUEM VÊ" de cada pino, por id: os jogadores escolhidos pelo mestre. Pino
 * AUSENTE do mapa = "Todos" (o pino de sempre); presente com o conjunto vazio =
 * "Só estes" sem ninguém marcado, e ninguém recebe. A lista vive na sessão do
 * host (`net/hostSession.ts`), não no arquivo do mapa: id de jogador só existe
 * enquanto a sala está aberta.
 */
export type PinAudiences = ReadonlyMap<string, ReadonlySet<string>>

/**
 * "REVELAR PARA…" de ficha secreta, escada secreta e zona oculta, por id do
 * item: os jogadores que DESCOBRIRAM. O contrário de `PinAudiences`: item
 * AUSENTE (ou com o conjunto vazio) = escondido de todos, como sempre; quem
 * está no conjunto recebe o item como se ele não fosse secreto — a ficha ainda
 * exige visão, e a zona deixa de esconder só para ele. Vive na sessão do host,
 * pelo mesmo motivo do "Quem vê": id de jogador só existe com a sala aberta.
 */
export type SecretReveals = ReadonlyMap<string, ReadonlySet<string>>

/**
 * MEMÓRIA DA PLANTA — a última versão de cada item estático que o jogador VIU,
 * por id. É o que o explorado mostra fora da visão atual: o lugar como ele o
 * deixou, e não como o mestre o deixou depois. Parede nova, desabamento,
 * bilhete reescrito ou pino novo longe dele só chegam quando ele volta a ver o
 * lugar. Vive no mestre (`net/hostSession.ts`), uma por jogador e por cena;
 * nunca sai pela rede inteira — só o que o recorte escolhe dela.
 */
export interface PlanMemory {
  walls: ReadonlyMap<string, Wall>
  floor: ReadonlyMap<string, FloorPiece>
  regions: ReadonlyMap<string, Region>
  drawings: ReadonlyMap<string, Drawing>
  markers: ReadonlyMap<string, MapMarker>
  lines: ReadonlyMap<string, MapLine>
  stairs: ReadonlyMap<string, Stair>
  pins: ReadonlyMap<string, Pin>
  /**
   * CONSTRUÇÕES (12/11/2026): a torre que o jogador viu fica lembrada, como o telhado da casa. Opcional: a memória
   * de antes (mesa retomada, `lib/savedTable.ts`) abre sem ela, e a torre volta à memória na próxima vez que ele a vê.
   */
  construcoes?: ReadonlyMap<string, MapData['props'][number]>
  /** CIDADE (P30): as casas que ela viu, pelo lugar, e os fundos delas por bloco. Opcionais como as construções. */
  casas?: ReadonlyMap<string, CasaVista>
  quintal?: ReadonlyMap<string, BlocoDoQuintal>
  /** CAVERNA (29/12/2026): as células que ela viu, com o resto marcado como desconhecido. Uma por andar, como a memória. */
  caverna?: CavernaLembrada
  /** RELEVO (29/12/2026): idem, com a altura de cada célula que ela viu e as passagens em pedaços vistos. */
  relevo?: RelevoLembrado
  /** ÁGUA (P58; toda água desde 30/12/2026): onde o mestre mexeu sem ela ver, a que ela viu. */
  aguas?: AguasLembradas
  /** TERRENO (30/12/2026): idem, para a tinta, a neblina, o penhasco, o carimbo, a poça, o abismo, o trilho e o gás. */
  terreno?: TerrenoLembrado
  /** CIDADE: as ruas mexidas, casa por casa, como ela as viu (`ruasLembradas.ts`). */
  ruas?: RuasLembradas
  /** CIDADE: as cores, as luzes, o vento, o desenho da areia e a grade dela, como ela os viu (`estiloParaJogador.ts`). */
  estilo?: EstiloLembrado
}

/**
 * O que é de UM jogador no recorte, e não do grupo: quem vê cada pino e as
 * Salas em que ele já entrou. Sem `playerId` (a tela da mesa), pino com lista
 * de "Quem vê" não sai — a TV é de todos na mesa, e o pino escolhido para
 * alguns não pode aparecer para os outros por ela.
 */
export interface PlayerOnlyView {
  pinAudiences?: PinAudiences
  enteredRooms?: ReadonlySet<string>
  playerId?: string
  /**
   * AJUDANTE CONTRATADO: acordo de cada ficha emprestada (id → acordo). Ficha
   * com `visao: false` não é olho do recorte, e a emprestada sai com o nome
   * público do NPC. O `contrato` em si só sai com `playerId` (quem segura a
   * ficha); a tela da mesa nunca o recebe.
   */
  loans?: ReadonlyMap<string, TokenContract>
  /** CÔMODOS LEMBRADOS deste jogador (`filterMapForPlayer`). A tela da mesa não passa: lá vale só o visto e o explorado. */
  seenRooms?: ReadonlySet<string>
  /** A quem o mestre revelou cada ficha secreta, escada secreta e zona oculta; ausente = segredo de todos. */
  secretReveals?: SecretReveals
  /** Salas secretas deste mapa que ESTE jogador já descobriu (`filterMapForPlayer`). A tela da mesa não passa. */
  discoveredSecretRooms?: ReadonlySet<string>
  /** Portas que ESTE jogador está espiando agora ("Espiar"): a visão dele atravessa como se estivessem abertas. */
  peekDoorIds?: ReadonlySet<string>
  /** Memória da planta DESTE jogador (`PlanMemory`), ver `filterMapForPlayer`. A tela da mesa não passa. */
  remembered?: PlanMemory
  /**
   * Só os MÓVEIS E AS CONSTRUÇÕES que ESTE jogador já viu, para o recorte sem `remembered`: o explorado cresceu sem ele ver, a planta
   * sai como está agora, e o que ele viu dos objetos continua como ele viu.
   */
  moveisDeAntes?: PlanMemory['construcoes']
  /** Marcas de jogador (bilhete no lugar) que ESTE jogador já viu (`filterMapForPlayer`). A tela da mesa não passa: lá vale só a visão atual. */
  seenMarks?: ReadonlySet<string>
  /** SÓ IDA: por pino, as saídas marcadas pelo host (`filterMapForPlayer`). Ausente = nenhuma sai marcada. */
  oneWayExits?: OneWayExits
  /** MARCA DE COMPANHEIRO por id de ficha (`companionsByToken`, via `filterMapForPlayer`). A tela da mesa não passa: nenhuma ficha sai marcada. */
  companionOf?: ReadonlyMap<string, TokenCompanion>
  /**
   * MAPA DE CONTINENTE: a cor do pino de cada ficha de jogador (`coresDosPinos`).
   * Ausente = nenhuma sai como pino. A tela da mesa passa a sua, sem a cor de
   * cada jogador (a neutra no lugar, `corDoDono: false`).
   */
  pinoOf?: ReadonlyMap<string, string>
  /**
   * BARRA DE VIDA: a proporção de cada token com ficha (`barrasParaJogador`).
   * Sai na ficha de jogador e na que este recorte controla; a de NPC alheio,
   * não (decisão 4.3). Ausente = nenhuma ficha sai com barra.
   */
  barras?: BarrasParaJogador
  /**
   * MUDAR FICHA: a imagem da forma de cada token que mostra uma
   * (`formasVisiveisDoMapa`). Sai em toda ficha que o recorte manda com rosto
   * (o vulto e a sem rosto, não). Ausente = a foto de sempre.
   */
  formas?: FormasVisiveis
  /**
   * CONDIÇÕES NA FICHA (E4a): as pastilhas de cada token com ficha de
   * personagem que tem condição (`pastilhasDasFichasDoMapa`). Sai em toda ficha
   * que o recorte manda, como as do token. Ausente = as do próprio token.
   */
  pastilhas?: PastilhasDasFichas
  /**
   * "!" CENÁRIO e "?" FALAS (P4/P5): o que a mesa já leu ou disse a ESTE
   * jogador (`filterMapForPlayer`). Ausente = nada: o "!" "só quando eu
   * mandar" sai sem texto e o "?" só com as entradas livres (falha fechada).
   */
  leituras?: LeiturasDoJogador
  /**
   * PRELÚDIO (24/12/2026): o que ESTA jogadora pode ler do que está ligado a um
   * verbete (`regras/reveladoNoPino.ts`). Ausente = nada do Prelúdio: o pino
   * ligado sai sem nome, sem texto e sem imagem (falha fechada).
   */
  preludio?: LeitorDoPreludio
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §2.3): o título e o papel de cada
   * documento da biblioteca do app (`papeisDaBiblioteca`, montado pelo host,
   * que tem a biblioteca). Ausente = nenhum papel sai (falha fechada).
   */
  papeis?: PapeisDosDocumentos
  /**
   * PEÇA DO ACERVO LIGADA AO JOGADOR: as fichas que o host conta como DESTE
   * jogador de verdade (`fichasDoPersonagem` do host: sem empréstimo, e a peça
   * `npc` só quando ligada a personagem do tipo Jogador). A peça `npc` que está
   * aqui não sai `emprestada`. Ausente = nenhuma exceção (toda ficha `npc` na
   * posse dele, sem acordo, sai emprestada, como antes).
   */
  fichasDoPersonagem?: ReadonlySet<string>
  /**
   * ESBARRAR MOSTRA A PAREDE (27/12/2026): as paredes em que ESTE jogador parou (`esbarradasNoLugar`, de `PlayerMemory.paredesReveladas`). O lado da
   * sala secreta fechada em que ele esbarrou sai no recorte dele como parede lisa. Ausente = nenhuma.
   */
  paredesEsbarradas?: ReadonlySet<string>
}

/**
 * Um membro do grupo que a tela da mesa acompanha: as fichas dele e o raio de
 * visão DELE. RAIO POR FICHA: como função, cada ficha enxerga com o raio que
 * ela devolve (a emprestada, com o do dono).
 */
export interface GroupViewer {
  tokenIds: readonly string[]
  visionRadius: VisionRadius
}

/** A parte da planta lembrada que sai do mapa inteiro. */
export type OQueEDoTerreno = Pick<PlanMemory, 'aguas' | 'terreno' | 'ruas' | 'estilo'>

/** MAPA POR ANDARES: o que o jogador guarda de um andar onde NÃO está agora. */
export interface FloorMemoryView {
  map: MapData
  /** Zonas ocultas ativas do andar (só a geometria), para pintar preto por cima. */
  concealed: RegionPoint[][]
  /** O que a planta lembrada guarda do mapa inteiro, e que não se tira do que saiu. */
  doTerreno: OQueEDoTerreno
}

/**
 * TERRENO ALTO — como olham os olhos de OUTRO piso (`vistaDeOutroPiso`):
 * `obstaculos` são as paredes que seguram o olhar (de cima para baixo, as do
 * piso de quem olha; de baixo para cima, as do piso de cima), e `cobre` diz o
 * que o chão do piso de quem olha esconde por cima.
 */
export interface OlharDeCima {
  readonly obstaculos: Segment[]
  readonly cobre: ((p: RegionPoint) => boolean) | null
}

/** TERRENO ALTO: o recorte de um piso visto de outro — o que vai ao jogador. */
export interface VistaDeOutroPiso {
  map: MapData
  vision: RegionPoint[][]
  concealed: RegionPoint[][]
}

/** O que ele lembra do piso de baixo por já ter olhado daqui (`net/sessao/lembrancaDeCima.ts`). A memória de quem andou lá não entra. */
export interface LembrancaDeOutroPiso {
  readonly explorado: Exploration
  readonly portas: ReadonlyMap<string, DoorState>
  /** Ausente = só o explorado, da mesa gravada: a planta sai dele, como no piso em que ela anda. */
  readonly planta?: PlanMemory
  /** Cômodos que ele já olhou por dentro. */
  readonly comodos: ReadonlySet<string>
}

/** O que é DESTE jogador e vale no recorte de outro piso. O que ele lembra de lá vai à parte (`LembrancaDeOutroPiso`). */
export type SoDoJogadorNoOutroPiso = Pick<PlayerOnlyView, 'pinAudiences' | 'playerId' | 'secretReveals' | 'discoveredSecretRooms' | 'oneWayExits' | 'barras' | 'formas' | 'pastilhas'> & {
  /** A posse da mesa: com `playerId`, a ficha de colega sai com a marca dele e, no Continente, com a cor do pino (como em `filterMapForPlayer`). */
  ownership?: Record<string, string[]>
  companions?: CompanionMarks
}
