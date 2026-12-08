import type { Modificador } from '../personagem'
import type { AgarraDaCondicao, AjusteDaCondicao, BloqueioDaCondicao, CondicaoNaHabilidade, DeNovoDaCondicao, EfeitoNaVez, GuardaDaCondicao, SaidaDaCondicao, TipoDaCondicao, TipoDoGolpe } from '../condicoes/modelo'
import type { GatilhoDaCondicao } from '../itens/modelo'
import type { AoAcertarDoGolpe } from './aoAcertarDoItem'
import type { CorteDoAnula, ExcecaoDoAnula } from './anulaODano'
import type { Casa, FormaDaArea, LadoDaMira, PegadaNaGrade } from './area'
import type { CdDaDisputa } from './disputa'
import type { MudancaDoAlcance } from './alcance/condicoes'
import type { RespostasDoPedido } from './perguntaNaHora'
import type { PedidoDeAjuda, ValeEmDoGolpe } from './requisitos/modelo'
import type { AutorDaAcao, CartaNoLugar } from './turnos'
import type { FatosDoGolpe } from './valeEm'
import type { CategoriaDoTeste, CondicaoDaPeca, DesvioDoInvocado, DuracaoDoInvocado, MoldeDoInvocado } from './mecanica/pecas'

/**
 * COMBATE DA BATALHA ONE PIECE, F2 (seção 2.2 de
 * docs/planos/batalha-one-piece-f2-plano.md, com as respostas Q1 a Q8 do
 * usuário no fim do plano): os tipos do golpe, da reação, do contra-ataque e
 * do estado de combate de cada personagem. Estado da SESSÃO do mestre
 * (`stores/batalhaStore.ts`); ao jogador sai só o recorte de
 * `vistaDoJogador.ts`.
 *
 * Puro: só tipos e constantes.
 */

/**
 * O que a reação deu. "naoReagiu" = escolheu Não reagir (antes do dado);
 * "passou" = rolou e preferiu Passar, tomando o golpe inteiro (no 1 natural
 * vira "critico": passar não foge do crítico); "semReacao" = Surpresa,
 * Overload ou golpe que o alvo não pode reagir.
 */
export type SaidaDaReacao = 'critico' | 'cheio' | 'metade' | 'esquiva' | 'contra' | 'naoReagiu' | 'passou' | 'semReacao'

/**
 * Tipos de habilidade, F1 (docs/planos/batalha-tipos-de-habilidade-plano.md,
 * seção 4f): o que a técnica de reação faz no lugar do d20. "rolar" = rola o
 * d20 de sempre COM a técnica (Giro da Lança: gasta custo e recarga e põe o
 * nome na linha); as outras resolvem o alvo na hora, sem dado.
 */
export type SaidaDaTecnica = 'esquiva' | 'metade' | 'contra' | 'cheio' | 'rolar'

/** As saídas que quem reage com técnica pode escolher (a lida vem marcada e é trocável, decisão 2). Enum fechado do fio. */
export const SAIDAS_DA_TECNICA: readonly SaidaDaTecnica[] = ['esquiva', 'metade', 'contra', 'cheio', 'rolar']

/** A técnica com que o alvo reagiu, como o golpe a guarda para o registro. `aMao` = trocou a saída que a ficha diz. */
export interface TecnicaDaReacao {
  cartaoId: string
  nome: string
  aMao?: true
}

/** A ação que a técnica gasta. "livre" não gasta nada. */
export type AcaoDaTecnica = 'simples' | 'completa' | 'bonus' | 'livre' | 'movimento'

/** Estado de combate de UM personagem nesta batalha (por personagemId: duas fichas do mesmo personagem dividem). */
export interface CombateDoPersonagem {
  /** cartaoId → turnos que faltam para a técnica voltar (0 sai da lista). */
  recargas: Readonly<Record<string, number>>
  /** cartaoId → vezes usadas nesta batalha ("2 vezes por combate"). */
  usos: Readonly<Record<string, number>>
  /** Já usou um Overload nesta batalha: trava todos os Overload dele. */
  overload: boolean
  /** Concentração guardada para o PRÓXIMO golpe. */
  carga: 0 | 1 | 2 | 3
  /** "rodada:cartaId" da vez em que concentrou (uma vez por vez). */
  concentrouEm?: string
  /**
   * C2 (lote de 01/11): a ação que o Concentrar de `concentrouEm` gastou e a
   * linha dele. Zerar na mesma vez devolve essa ação. Ausente = a 3ª carga
   * (livre, C1) ou ainda não concentrou.
   */
  concentrouCom?: ConcentracaoGasta
  /**
   * R5 (lote de 01/11): gastou a reação (carregar o contador, a polaridade
   * do Vagn) e fica sem reação até o começo da vez dele. Ausente = tem.
   */
  semReacao?: true
  /**
   * R6 (lote de 01/11): os ataques adicionais da forma ligada (Ignição) já
   * feitos e em que rodada ("apenas uma vez por rodada"). Outra rodada = 0.
   * Ausente = nenhum.
   */
  ataquesExtras?: { rodada: number; usados: number }
  /**
   * cartaoIds da aba Armas levados para a batalha; `null` = ainda não
   * escolheu. Troca quando quiser, sempre dentro do limite (Q8).
   */
  armas: readonly string[] | null
  /**
   * Tipos de habilidade F3: as chaves "cartaoId:gatilho" (`chaveDoGatilho`)
   * cujo lembrete já saiu (ou cuja passiva já foi ativada): o gatilho não
   * lembra de novo nesta batalha. Ausente = nenhuma.
   */
  lembradas?: readonly string[]
  /**
   * Tipos de habilidade F3: os lembretes de passiva esperando o dono (ou o
   * mestre, no NPC): "Ativar / Agora não" no gatilho e "Aplicar / pular" no
   * começo da vez. A passiva NUNCA ativa sozinha (decisões 3 e 4). Ausente = nenhum.
   */
  lembretes?: readonly LembreteDaPassiva[]
  /**
   * Tipos de habilidade F4: os cartaoIds BASE que evoluíram nesta batalha
   * (`PedidoDeEvolucao`). Vale só nesta batalha: a evolução permanente é
   * editar a ficha. Ausente = nenhum. Até `EVOLUIDAS_MAX`.
   */
  evoluidas?: readonly string[]
  /**
   * Conserto das fichas F1 (+10 SP por vez, resposta do Vincent): já começou
   * uma vez nesta batalha. A primeira vez não ganha SP. Ausente = ainda não.
   */
  jaJogou?: true
  /**
   * G1 (L2, "N vezes do dono"): quantas vezes dele começaram com invocado de "N vezes" em campo (a carta extra também).
   * Só sobe com esse invocado: a ficha sem ele fica igual. O Desfazer da vez devolve por diferença. Ausente = 0.
   */
  vezesDoDono?: number
  /** Conserto das fichas F1: gastou SP desde o começo da última vez dele; a próxima vez não ganha os +10. Ausente = não gastou. */
  gastouSp?: true
  /**
   * F2b (Aparência Inofensiva): os tokenIds que já o viram lutar nesta
   * batalha (estavam na ordem num golpe dele, alvos ou não: a Surpresa não
   * vale mais neles). Só de quem tem o cartão (`contaQuemOViuLutar`).
   * Ausente = ninguém.
   */
  viramLutar?: readonly string[]
  /**
   * F2b (revisão, Ignição): uma forma que muda a Velocidade ligou ou
   * desligou nesta rodada; na virada, a carta dele vai para o lugar da
   * Agilidade de agora (`passarVez`), e a marca sai. Ausente = não mudou.
   */
  reordenarNaVirada?: true
  /**
   * F2 (revisão da fatia D): os cartaoIds das técnicas MANTIDAS agora (Giro,
   * Campo; `mantidaDe` em `mecanicasAMao.ts`): sem recarga enquanto ficam
   * ligadas; o lembrete do custo sai no começo de cada vez. Ausente = nenhuma.
   */
  mantidas?: readonly string[]
  /**
   * Bug do dono (30/11/2026, o Abraço Armado): as condições que cada técnica mantida com "para quando a condição sair do
   * alvo" (`MantidaAMao.paraComACondicao`) pôs, cartaoId → os selos (em quem, qual). Todas fora da cena = a técnica para
   * sozinha no começo da vez do dono; Parar tira as que ainda estão. Volta no Desfazer chave a chave. Só do host.
   * Ausente = nenhuma.
   */
  condicoesDaMantida?: Readonly<Record<string, readonly CondicaoDaMantida[]>>
  /**
   * REQUISITOS, fase B3 (docs/design/habilidades/REQUISITOS.md §5): o que ele fez e sofreu nesta
   * batalha, para os requisitos de estado e de tempo (andou, acertou, errou, apanhou, a ação de
   * antes, as já usadas). Ausente = nada ainda (a batalha salva antes da B3 abre assim).
   */
  rastro?: RastroDoCombate
  /**
   * REQUISITOS, fase B3: o nível de agora de cada acumulador da ficha (id da definição no cartão,
   * `AcumuladorDaFicha`) → nível. Ausente, ou o id fora do mapa = nível 0.
   */
  acumuladores?: Readonly<Record<string, number>>
  /**
   * REQUISITOS, fase C: a última rodada em que cada acumulador mudou por uso (subiu por gatilho ou foi
   * gasto pelo A4), id → rodada. A regra "cai por rodada sem uso" lê daqui na virada. Ausente = nunca.
   */
  acumuladoresUsados?: Readonly<Record<string, number>>
  /**
   * Kit magnético (docs/design/kit-magnetico/PLANO.md E2): quanto cada regra de subir com "no máximo N por rodada"
   * já deu, "<id do acumulador>#<índice da regra>" → a rodada e os níveis. Volta no Desfazer pela parte "combate"
   * da linha (`combateSemALinha`). Ausente = nenhuma regra com teto subiu.
   */
  subidasNaRodada?: Readonly<Record<string, SubidaNaRodada>>
}

/** Bug do dono (30/11/2026): uma condição que a técnica mantida pôs: o selo, a ficha e o nome (para a linha "Goblin saiu do Agarrado"). */
export interface CondicaoDaMantida {
  seloId: string
  tokenId: string
  nome: string
}

/** Kit magnético (E2): o que uma regra com teto por rodada já deu, e em que rodada. */
export interface SubidaNaRodada {
  rodada: number
  n: number
}

/**
 * A ação dele que conta para o "depois de" (C2): o cartão (técnica ou a reação dele não contam
 * aqui, só o que ele usou na vez), o Atacar ou o item. Concentrar e Mover não trocam a de antes.
 */
export type UltimaAcaoDoRastro = { tipo: 'cartao'; cartaoId: string; nome: string } | { tipo: 'atacar' } | { tipo: 'item' }

/** O rastro de um personagem (fase B3). Todo campo ausente = zero / nada. */
export interface RastroDoCombate {
  /**
   * A vez em que ele agiu por último (`chaveDaVez`): quantas ações fez nela e se acertou alguém.
   * Chave de outra vez = 0 ações e não acertou (o leitor compara com a vez de agora). As casas
   * andadas da vez NÃO moram aqui: são o `GastoDaVez.blocos` da carta, que já zera a cada vez.
   */
  vez?: { chave: string; acoes: number; acertou?: true }
  /** O último ataque dele que se resolveu: acertou alguém, ou ninguém (esquivaram ou contra-atacaram). */
  ultimoAtaque?: 'acertou' | 'errou'
  /** A ação imediatamente anterior dele (C2). */
  ultimaAcao?: UltimaAcaoDoRastro
  /** cartaoId → vezes que ele usou a técnica nesta batalha, na vez ou na reação (C3). Até `USADAS_NO_RASTRO_MAX` técnicas. */
  usadas?: Readonly<Record<string, number>>
  /** As técnicas usadas na rodada `rodada` (G3, lido no combate do aliado). Outra rodada = nenhuma. */
  naRodada?: { rodada: number; usadas: Readonly<Record<string, number>> }
  /** O dano que ele recebeu (HP e Escudo) desde o começo da última vez dele (B6). Zera no começo da vez dele. */
  danoDesdeAVez?: number
}

/** Quantas técnicas diferentes o rastro guarda em `usadas` (e por rodada); passou disso, a nova não entra. */
export const USADAS_NO_RASTRO_MAX = 64

/** Quantas quedas `TurnosDaCena.jaCairam` guarda numa batalha; passou disso, a nova não entra. */
export const QUEDAS_MAX = 64

/** C2: o que o Concentrar da vez gastou (a Simples ou a Bônus) e a linha que o registrou. */
export interface ConcentracaoGasta {
  acao: 'simples' | 'bonus'
  linhaId: string
}

/**
 * Tipos de habilidade F3: um lembrete de passiva. "ativar" = o gatilho bateu
 * (início, rodada N, vida abaixo de N%): a tela pergunta "Ativar / Agora
 * não". "porTurno" = a passiva ligada tem efeito "a cada turno" (Fortaleza:
 * HP +30, FOR +10): no começo da vez do dono, "Aplicar / pular".
 */
export interface LembreteDaPassiva {
  cartaoId: string
  /** A ficha do dono em que a tela mostra o lembrete (a primeira carta dele na ordem). */
  tokenId: string
  tipo: TipoDoLembrete
  /** A chave do gatilho (`chaveDoGatilho`) ou, no "porTurno", `cartaoId:turno`. */
  chave: string
  /** A rodada em que o lembrete saiu. */
  rodada: number
  /**
   * F2 (fatia A): no lembrete de um selo que tira por vez (Sangrando,
   * Queimando N), o nome e quanto tira, gravados quando o lembrete nasce: o
   * selo pode sair no fim da vez antes de o mestre clicar Aplicar. Ausente =
   * lembrete de outro tipo (ou gravado antes disto). Só do host.
   */
  porVez?: PorVezDoSelo
}

/** F2 (fatia A): o que um selo que tira por vez tira: o nome da tabela ("Queimando") e quanto (direto no HP). */
export interface PorVezDoSelo {
  nome: string
  dano: number
}

export type TipoDoLembrete = 'ativar' | 'porTurno'

/** Os tipos de lembrete, para o enum fechado do fio. */
export const TIPOS_DO_LEMBRETE: readonly TipoDoLembrete[] = ['ativar', 'porTurno']

/**
 * Tipos de habilidade F3 (Passivas, seções 3.3 e 4b do plano, com as decisões
 * 3 e 4 do usuário): o que o dono (ou o mestre) pede sobre uma passiva. Vale
 * FORA da vez e não gasta ação. `tokenId` = a ficha do dono (a passiva é do
 * personagem dela). Mensagem própria no fio (`batalha.passiva`): não é
 * `PedidoDeAcao`.
 *  - "passiva": `ligar` true = Ativar (cobra o custo, conta usos e recarga do
 *    Tempo, põe o selo dourado com os mods no dono ou em `alvoTokenId`);
 *    `ligar` false = Desligar (tira o selo). `custo` = o confirmado na tela
 *    (`null` = o da ficha); `selo` = o sugerido e editado na tela (ausente =
 *    o que o host lê da ficha, `seloDaPassiva`).
 *  - "lembrete": a resposta ao lembrete. `aplicar` true = Aplicar o efeito
 *    "a cada turno" (só com a passiva ligada); false = "Agora não" / pular.
 *    O "Ativar" do lembrete é o pedido "passiva" com `ligar` true.
 *  - Tipos de habilidade F4: `variante` = a opção escolhida no Ativar da
 *    passiva com escolha (Melodia): a `chave` de `variantesDe`, até
 *    `NOME_DO_GOLPE_MAX`. Sem `selo`, o host lê o selo do texto da opção.
 */
export type PedidoDePassiva =
  | { tipo: 'passiva'; tokenId: string; cartaoId: string; ligar: boolean; alvoTokenId?: string; custo: number | null; selo?: SeloPedido; variante?: string }
  /**
   * S4: `atributoId` = o atributo escolhido no Aplicar da Preparação para a Batalha (+20); só nela.
   * Bug do dono (30/11/2026): `sair` = o caminho escolhido no "Tentar sair" da saída "pagar OU teste"; ausente = o
   * motor escolhe (paga se puder, senão rola), como o NPC e o robô.
   */
  | { tipo: 'lembrete'; tokenId: string; cartaoId: string; aplicar: boolean; atributoId?: string; sair?: 'pagar' | 'teste' }

/**
 * Tipos de habilidade F4 (Evolução, seções 3.3 e 4d do plano, decisão 5 do
 * usuário): Evoluir a técnica `cartaoId` do personagem da ficha `tokenId`
 * NESTA batalha. Ação livre (não gasta ação). O jogador, só na vez de uma
 * carta do personagem; o mestre, sempre. `custo` = o digitado na tela, em SP
 * (`null` = sem custo: o app não confere a condição, só a mostra). Mensagem
 * própria no fio (`batalha.evoluir`): não é `PedidoDeAcao`.
 */
export interface PedidoDeEvolucao {
  tipo: 'evoluir'
  tokenId: string
  cartaoId: string
  custo: number | null
  /** REQUISITOS, fase C: as respostas do grupo "Para evoluir" (a caixa e o "Um destes", chaves `req.<id>`). */
  respostas?: RespostasDoPedido
  /** REQUISITOS, fase C: o mestre evolui mesmo sem cumprir (pula o que falta e os gastos disso). Só vale com autor mestre. */
  forcarRequisitos?: true
  /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. */
  ajudaDe?: string
}

/**
 * INVOCAÇÃO (docs/planos/batalha-invocacao-plano.md): os números de um
 * invocado. `blocos` = o movimento fixo dele na vez do bando (decisão 3).
 */
export interface NumerosDoInvocado {
  hp: number
  dano: number
  blocos: number
}

/**
 * Invocação: pedir a técnica de Tipo Invocação da ficha `tokenId` (o dono).
 * Na vez de uma carta do mesmo personagem; gasta a ação da técnica, cobra o
 * custo, marca recarga e usos e, na opção que exige concentração (Ultra),
 * gasta a carga. Nasce uma invocação PENDENTE: o mestre põe no mapa depois
 * (`colocarInvocado`). `opcao` = a `chave` de `opcoesDaInvocacao`; `custo` =
 * o confirmado na tela (`null` = o da ficha); `acao` = só quando a ficha não
 * diz. Mensagem própria no fio (`batalha.invocar`): não é `PedidoDeAcao`.
 */
export interface PedidoDeInvocacao {
  tipo: 'invocar'
  tokenId: string
  cartaoId: string
  opcao: string
  custo: number | null
  acao: AcaoDaTecnica | null
}

/**
 * Invocação: o pedido aceito e ainda não posto no mapa. Só do mestre (o
 * jogador vê a linha do registro). `numeros` = os lidos do texto (ou, no
 * Ultra, os sugeridos: `sugeridos`); `null` = o texto não diz, o mestre
 * digita ao colocar. `imagem` = a do cartão da técnica (`midia:` ou embutida).
 */
export interface InvocacaoPendente {
  /** `invocacao_<uuid>`. */
  id: string
  /** A linha "habilidade" do pedido (o Desfazer dela tira a pendência, ou o invocado). */
  linhaId: string
  rodada: number
  autor: AutorDaAcao
  donoTokenId: string
  donoPersonagemId: string
  cartaoId: string
  opcao: string
  /** O nome da opção ("LOBOS COMUNS"), para o aviso ao mestre. */
  rotulo: string
  ultra: boolean
  /** O nome do invocado no mapa ("Lobo", "Ultra Lobo"). */
  nome: string
  numeros: NumerosDoInvocado | null
  sugeridos: boolean
  imagem: string | null
  /** L2 (laboratório, peça v8): o lado do token (2x2, 3x3); ausente = 1x1. */
  tamanho?: 2 | 3
  /** L2: desvia sozinho com d20 + N; ausente = não reage (a pílula "Não reage" posta ao nascer). G1: o `atributo` lê o N na ficha do molde no Colocar. */
  reage?: DesvioDoInvocado
  /** L2: as condições que o invocado ganha ao nascer (viram selos no Colocar). */
  aoNascer?: readonly CondicaoDaPeca[]
  /** L2: o bando sai quando o dono cai. */
  someComODono?: true
  /** L2 (só o Ultra): `false` = ao entrar, os comuns ficam. */
  tiraComuns?: false
  /** L2: a ficha de onde ele nasce no Colocar (NPC do bestiário ou cópia de quem invoca) e as técnicas dela (ausente = todas). */
  molde?: MoldeDoInvocado
  tecnicas?: readonly string[]
  /** L2: o jogador dono joga a vez do bando. */
  comanda?: 'dono'
  /** L2: quanto dura depois de entrar no mapa (ausente = até o fim). */
  dura?: DuracaoDoInvocado
  /** M3b (D4): o dano do 1º golpe (o Golpe da ficha temporária nasce com ele); ausente = o `numeros.dano` sempre. */
  primeiroDano?: number
}

/**
 * L2: quanto dura o invocado em campo. `vezes`: sai no começo da `vezes`-ésima vez do dono depois do Colocar. G1: a conta
 * é pelas vezes do dono (`CombateDoPersonagem.vezesDoDono`, a carta extra também conta), a partir de `desdeAVez` (a conta
 * no Colocar); o invocado de antes (sem `desdeAVez`) segue pela rodada: `desde + vezes`, `desde` = a rodada do Colocar.
 * `'ligada'`: sai quando a técnica dele para no dono. M3 (D4): `'forma'`: sai quando a forma dele (`cartaoId`) desliga no dono.
 */
export type DuracaoNaBatalha = { vezes: number; desde: number; desdeAVez?: number } | 'ligada' | 'forma'

/**
 * Invocação: um invocado no mapa. Tem token e personagem temporário próprios
 * (o HP mora no personagem); não tem carta: age na carta do bando do dono
 * (`CartaDaOrdem.bando`). L2 (laboratório): reage pela peça. Sem `reage`, nasce
 * com a pílula "Não reage" (o golpe nele vai direto ao dano, à vista); com
 * `reage`, o host rola o d20 + `mod` na hora.
 */
export interface InvocadoNaBatalha {
  tokenId: string
  personagemId: string
  donoTokenId: string
  donoPersonagemId: string
  cartaoId: string
  opcao: string
  ultra: boolean
  nome: string
  /** Movimento fixo por vez do bando. */
  blocos: number
  /** O dano do golpe dele (a técnica "Golpe" da ficha temporária). */
  dano: number
  /** A pendência de onde veio (o Desfazer do pedido tira o invocado). */
  pedidoId: string
  /** A linha "habilidade" do pedido. Desfeita = nada traz este invocado de volta. */
  linhaDoPedido: string
  /** A linha "invocacao" que o pôs no mapa. Desfeita = nada traz este invocado de volta. */
  linhaId: string
  /** L2: o lado do token (2x2, 3x3); ausente = 1x1. */
  tamanho?: 2 | 3
  /** L2: desvia sozinho com d20 + `mod` (o host rola); ausente = não reage. */
  reage?: { mod: number }
  /** L2: sai quando o dono cai. */
  someComODono?: true
  /** L2 (o Ultra): `false` = os comuns ficam ao lado dele. */
  tiraComuns?: false
  /** L2: o jogador dono joga a vez do bando (o host confere como o pedido do companion). */
  comanda?: 'dono'
  /** L2: quanto dura (ausente = até o fim da batalha ou a vida acabar). */
  dura?: DuracaoNaBatalha
  /**
   * M3b (D4): o invocado com o dano do 1º golpe. `false` = o Golpe da ficha ainda está no 1º dano; `true` = já bateu, e o
   * Golpe passou ao `dano`. Ausente = sem 1º dano (o de antes). O Desfazer da linha do 1º golpe volta a `false`.
   */
  jaBateu?: boolean
  /**
   * L6f (LAD, o Erguer): não é invocado, é a ficha de verdade erguida por um reviver com o "Luta por quem pôs" (o selo
   * `seloId`, marcado com `SeloDaBatalha.erguido`). Age na carta do bando de quem a ergueu; as cartas próprias saíram da
   * ordem e voltam quando o selo sai (`comErguidosEmDia`), cada uma no lugar (o `indice` conta só as cartas que não são de
   * bando). Nunca sai do mapa nem é apagada: cair de novo tira o selo (`semOsCaidos`) e o fim da luta a pula.
   */
  erguido?: { seloId: string; cartas: readonly CartaNoLugar[] }
}

/**
 * Construtor C6 (tela do mestre ao transformar): a forma com a peça "o mestre
 * decide os números" (`formaDecididaPeloMestre`) não liga no pedido. O pedido
 * gasta a ação, os usos e o Overload como sempre e nasce esta PENDÊNCIA: o
 * mestre escolhe os modificadores e, se quiser, uma habilidade que ela ganha
 * (`decidirForma`), e só aí a forma liga. Só do mestre; o dono vê "o mestre
 * está decidindo" pelo recorte (`FormaEsperandoOMestre`).
 */
export interface FormaPendente {
  /** `decisao_<uuid>`. */
  id: string
  /** A linha "transformacao" do pedido (o Desfazer dela tira a pendência, ou a forma decidida). */
  linhaId: string
  rodada: number
  /** A carta da vez do pedido: a Duração da forma conta a partir desta vez, não da vez em que o mestre decidiu. */
  cartaId: string
  autor: AutorDaAcao
  tokenId: string
  personagemId: string
  cartaoId: string
  /** O nome da forma na ficha ("Sulong"), para a fila do mestre. */
  nome: string
  /** O pedido quis a imagem da forma no token e no retrato. */
  trocarImagem: boolean
}

/** C6: formas esperando o mestre numa cena. */
export const FORMAS_PENDENTES_MAX = 8

/**
 * REQUISITOS, fase E (REQUISITOS.md §7): o pedido de ajuda a um aliado (G1 paga, G2 tem a marca),
 * no molde da `FormaPendente`. Nada é gasto até o aceite; o aceite roda o pedido congelado pelo
 * portão inteiro de novo, com o autor de quem pediu. Nunca vai à batalha salva.
 *
 * `estado` diferente de `esperando` é o aviso para quem pediu ("Aira recusou", "o pedido venceu"):
 * fica até ele pedir de novo, a vez passar ou `AVISO_DA_AJUDA_MS`.
 */
export interface AjudaPendente extends PedidoDeAjuda<AcaoDaAjuda> {
  /** Quem pediu, como o registro o mostra; o aceite age com este autor. */
  autor: AutorDaAcao
  /** A vez em que nasceu: passar a vez cancela. */
  vez: { cartaId: string | null; rodada: number }
  /** O personagem do aliado (o dono dele responde); `null` = o mestre responde (NPC aliado). */
  paraPersonagemId: string | null
  /** O nome de quem pede e do aliado, e o nome da técnica, para as duas telas. */
  nomeDe: string
  nomePara: string
  tecnica: string
  /** G1 que gasta: o que o aliado paga (sai dele, não entra em quem pede). Ausente = só ajuda (G2). */
  paga?: { recurso: 'sp' | 'hp' | 'escudo'; n: number }
  /** J2 ("o mestre decide"): o pedido é ao mestre, que aprova ou recusa (com o prazo do aliado). */
  aoMestre?: true
  /** J2 depois do G1/G2: o aliado já aceitou; a aprovação roda o pedido com os dois aceites. */
  jaAceita?: true
  estado: 'esperando' | 'recusado' | 'venceu' | 'cancelado' | 'naoPassou'
  /** Com `estado` diferente de `esperando`: o porquê curto ("Aira recusou", "a vez passou"). */
  motivo?: string
  /** Quando o aviso nasceu (relógio do host), para sumir sozinho. */
  fechadoEm?: number
}

/** A ação congelada do pedido de ajuda: agir (técnica, Atacar, item, ligar a forma) ou Evoluir. */
export type AcaoDaAjuda = { tipo: 'agir'; vez: { cartaId: string; rodada: number } | null; pedido: PedidoDeAcao } | { tipo: 'evoluir'; pedido: PedidoDeEvolucao }

/** Pedidos de ajuda numa cena (um por ficha que pede; o teto só segura forja). */
export const AJUDAS_PENDENTES_MAX = 16
/** Quanto o aviso de recusa, prazo ou cancelamento fica na tela de quem pediu. */
export const AVISO_DA_AJUDA_MS = 15_000
/** C6: modificadores que o mestre decide numa forma (atributos e recursos de atual e máximo). */
export const MODS_DA_DECISAO_MAX = 8
/** C6: o nome da habilidade que a forma ganha. */
export const NOME_DA_HABILIDADE_MAX = 40
/** C6: o que a habilidade faz, em texto (o app só lembra; o mestre aplica). */
export const TEXTO_DA_HABILIDADE_MAX = 300

/** C6: o que o mestre decidiu ao transformar. `habilidade` `null` = não ganha nenhuma. */
export interface DecisaoDaForma {
  mods: readonly Modificador[]
  habilidade: { nome: string; texto: string } | null
}

/** Invocação: pendências numa cena. */
export const INVOCACOES_PENDENTES_MAX = 20
/** Invocação: invocados no mapa numa cena. */
export const INVOCADOS_MAX = 60
/** Invocação: membros de um bando no recorte do jogador. */
export const MEMBROS_DO_BANDO_MAX = 16
/** Invocação: teto do nome do invocado (o nome do token). */
export const NOME_DO_INVOCADO_MAX = 40
/** Invocação: teto do movimento fixo de um invocado. */
export const BLOCOS_DO_INVOCADO_MAX = 99

/** Um alvo como chega no pedido, ANTES da reação. `dano` null = golpe sem dano. */
export interface PedidoDeAlvo {
  tokenId: string
  dano: number | null
}

/**
 * O que quem age pede. `contraDe` = é o contra-ataque (Q6) ganho no golpe com
 * esse id: fora da vez, sem gastar ação da vez. `perfurante` (Q4) = o dano vai
 * direto ao HP, sem gastar o Escudo; liga sozinho quando a habilidade diz, e
 * quem ataca pode desligar. `perfuracao` = quanto do dano perfura (inteiro de
 * `PERFURACAO_MIN` a `PERFURACAO_MAX`); ausente com `perfurante` = 100 (tudo).
 */
export type PedidoDeAcao =
  /**
   * F3: `selo` = o sugerido pela habilidade, marcado na mira; pega só se o golpe acerta (Q6).
   * `balaId` = o tipo de bala da arma (subcartão "Tipos de bala"); exige `armaId`. Ausente = como antes.
   */
  | {
      tipo: 'atacar'
      armaId: string | null
      alvos: readonly PedidoDeAlvo[]
      surpresa: boolean
      perfurante: boolean
      perfuracao?: number
      contraDe?: string
      selo?: SeloPedido
      balaId?: string
      /** F2 (fatia C): as respostas das perguntas de todo golpe do dono (o Electro da Aira). Ausente = sem pergunta. */
      respostas?: RespostasDoPedido
      /**
       * Fase C do alcance (ALCANCE.md §3.4, §5): o lado que a mira escolheu (o host confere a área
       * virada para ele; ausente = qualquer lado, como o pedido de antes) e a confirmação do
       * "Fora do alcance, usar mesmo assim?": sem ela, alvo ou centro fora das casas acesas é recusado.
       */
      direcao?: LadoDaMira
      foraDoAlcance?: true
      /** REQUISITOS, fase C: o mestre usa mesmo sem cumprir os requisitos da arma (o custo normal continua). Só vale com autor mestre. */
      forcarRequisitos?: true
      /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. O host cria a pendência; nada é gasto antes do aceite. */
      ajudaDe?: string
      /** L8c: para quem cada salto vai, em ordem (a arma montada com "quem usa escolhe"); ver o da habilidade. */
      saltos?: readonly string[]
    }
  | {
      tipo: 'habilidade'
      cartaoId: string
      armaId: string | null
      alvos: readonly PedidoDeAlvo[]
      surpresa: boolean
      perfurante: boolean
      perfuracao?: number
      /** O custo confirmado na tela; `null` = o da ficha. */
      custo: number | null
      /** Só quando a ficha não diz; `null` = a da ficha. */
      acao: AcaoDaTecnica | null
      contraDe?: string
      selo?: SeloPedido
      /**
       * Tipos de habilidade F4: a opção escolhida nos chips da mira (a
       * `chave` de `variantesDe`), até `NOME_DO_GOLPE_MAX`. Ausente = sem
       * escolha. Vai no registro: "Harvey usa Medicina (Cirugia)".
       */
      variante?: string
      /**
       * Conserto das fichas F2 (fatia A): as respostas das perguntas na hora
       * da técnica ("cortante ou perfurante?"), chave → opção ou número. O
       * host confere contra a mecânica do cartão (`mecanicasAMao.ts`).
       * Ausente = sem pergunta.
       */
      respostas?: RespostasDoPedido
      /**
       * F2 (revisão da fatia E): o tipo de bala da arma, na técnica cuja
       * fórmula diz "Dano da Bala" (Desenhar o alvo com a Bala de Prata). O
       * dano dela já vem no de cada alvo; o host lê daqui o selo da bala e o
       * registro. Exige `armaId`. Ausente = sem bala especial.
       */
      balaId?: string
      /**
       * Fase 6: o centro da área longe que quem usa escolheu na mira: a casa
       * (`ponto`, a granada) ou a ficha (`centroId`, em volta de um alvo). O
       * host confere o alcance e que cada alvo está na área, pelo mapa.
       */
      ponto?: { col: number; row: number }
      centroId?: string
      /**
       * Fase C do alcance (ALCANCE.md §3.4, §5): o lado que a mira escolheu (o host confere a área
       * virada para ele; ausente = qualquer lado, como o pedido de antes) e a confirmação do
       * "Fora do alcance, usar mesmo assim?": sem ela, alvo ou centro fora das casas acesas é recusado.
       */
      direcao?: LadoDaMira
      foraDoAlcance?: true
      /** REQUISITOS, fase C: o mestre usa mesmo sem cumprir os requisitos (o custo normal continua). Só vale com autor mestre. */
      forcarRequisitos?: true
      /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. */
      ajudaDe?: string
      /**
       * L8c: o 2º golpe que salta com "quem usa escolhe": para quem cada salto vai, em ordem (lista vazia = não saltar). O
       * host confere cada um contra os que cabem (`saltosEscolhidos`). Ausente = o mais perto, como antes (o robô).
       */
      saltos?: readonly string[]
    }
  | { tipo: 'concentrar' }
  /** Q6: o contra-ataque gasto em se mover. Só marca (e tira o atalho); o movimento em si é o arrasto de sempre. */
  | { tipo: 'mover'; contraDe: string }
  /**
   * F3: Ativar a forma pelo menu. `acao` = a escolhida na tela; `trocarImagem`
   * = a caixa "Trocar a imagem". Nunca é contra-ataque: `contraDe` existe só
   * como `undefined`, para quem lê `pedido.contraDe` sem olhar o tipo.
   * REQUISITOS D: `pela` = o id da técnica que liga a forma (a Fúria que sobe
   * a Parte, a técnica do "Só liga com"). Só a store o põe, ao trocar o pedido
   * da técnica pelo Ativar; o leitor da rede não o lê (ninguém o forja).
   */
  | { tipo: 'transformar'; cartaoId: string; acao: AcaoDaForma; trocarImagem: boolean; contraDe?: undefined; respostas?: RespostasDoPedido; forcarRequisitos?: true; pela?: string; ajudaDe?: string }
  /** F3: "Desfazer a forma" (ação livre). Nunca é contra-ataque. */
  | { tipo: 'destransformar'; cartaoId: string; contraDe?: undefined }
  /**
   * Fase 8 (SISTEMA.md §5.2): usar o item da vaga `vagaId` da mochila da
   * ficha que age. Só o id e os alvos: quem resolve lê o efeito da cópia dele
   * (`lib/batalha/itemNaBatalha.ts`), e o `dano` de cada alvo é ignorado (sai
   * das peças), fora o do mestre com `daMira`. `ponto`/`centroId` = o centro
   * da área longe (a granada), como na habilidade. Nunca é contra-ataque.
   */
  | { tipo: 'item'; vagaId: string; alvos: readonly PedidoDeAlvo[]; ponto?: { col: number; row: number }; centroId?: string; direcao?: LadoDaMira; foraDoAlcance?: true; contraDe?: undefined; respostas?: RespostasDoPedido; forcarRequisitos?: true; ajudaDe?: string; /** L8e: os saltos escolhidos na mira, como na técnica (o item com "quem usa escolhe"). */ saltos?: readonly string[]; daMira?: AjusteDoItem }

/**
 * L8h (decisão 34 (c) do laboratório): o "Ajustar" da mira do MESTRE no item, como na técnica montada: com ele, o número
 * de cada alvo (`alvos[].dano`), a Surpresa e o Perfurante do pedido valem. Só com autor mestre (o do jogador o host não
 * ouve; o leitor do fio nem o lê); ausente = o dano sai das peças, sem Surpresa (o robô, que manda o dano cru, e o pedido
 * de antes).
 */
export interface AjusteDoItem {
  surpresa: boolean
  perfurante: boolean
  /** A porcentagem do Perfurante (1 a 99); ausente = 100%, como na técnica. */
  perfuracao?: number
}

/** Os tipos de pedido de ação, para o enum fechado do fio. */
export type TipoDoPedidoDeAcao = PedidoDeAcao['tipo']

export type PedidoDeReacao =
  /** `golpeId` null = reação livre (o botão Reação sem golpe esperando). */
  | { tipo: 'rolar'; golpeId: string | null; tokenId: string; modificador: number; vantagem?: VantagemDoDado }
  | { tipo: 'rerolar'; golpeId: string; tokenId: string; modificador: number; vantagem?: VantagemDoDado }
  /** Só uma das saídas que o dado liberou (`saidasPossiveis`). */
  | { tipo: 'escolher'; golpeId: string; tokenId: string; saida: SaidaDaReacao }
  | { tipo: 'naoReagir'; golpeId: string; tokenId: string }
  /** Só DEPOIS do dado: toma o golpe inteiro sem usar a reação (`saidaDoPassar`: o 1 natural continua crítico). */
  | { tipo: 'passar'; golpeId: string; tokenId: string }
  /**
   * Tipos de habilidade F1: reagir COM a técnica de reação `cartaoId`, antes do
   * d20 e sem ele. `saida` = a lida da ficha ou a trocada na tela (uma de
   * `SAIDAS_DA_TECNICA`); "rolar" rola o d20 do host com `modificador` (só
   * nela). Cobra o custo (`custo` = o confirmado na tela; `null` = o da
   * ficha), marca recarga, usos e Overload e não gasta ação da vez.
   * `seloNoAtacante` = o selo sugerido ("Marcado"), marcado na caixa.
   */
  | {
      tipo: 'tecnica'
      golpeId: string
      tokenId: string
      cartaoId: string
      saida: SaidaDaTecnica
      custo: number | null
      modificador?: number
      seloNoAtacante?: SeloPedido
      vantagem?: VantagemDoDado
      /** F2 (fatia B): o token de quem reage no lugar do alvo `tokenId` (um dos `porPerto` dele); ausente = o próprio alvo. */
      por?: string
    }
  /**
   * R3 (lote de 01/11): passa SEM tomar dano, antes ou depois do dado (o mestre
   * decidiu na mesa que não pegou). Não é acerto: sem dano, sem selo, sem marca.
   * Linha "reacao" própria, com Desfazer que devolve o alvo à espera.
   */
  | { tipo: 'semDano'; golpeId: string; tokenId: string }

/**
 * R4 (lote de 01/11): o "Ajustar..." da carta. "atual" e "maximo" mexem na
 * ficha (o atual do HP do NPC com força é o HP NORMAL, decisão do usuário:
 * `ajusteDoAtualDigitado`); "atributo" põe um selo sem turnos com o delta no
 * atributo, até a batalha acabar. O mestre ajusta qualquer ficha; o jogador
 * só a dele de verdade (o host confere).
 */
export type MudancaDoAjuste =
  | { tipo: 'atual' | 'maximo'; recursoId: string; valor: number }
  | { tipo: 'atributo'; atributoId: string; delta: number }

export interface PedidoDeAjusteNaBatalha {
  tokenId: string
  mudancas: readonly MudancaDoAjuste[]
}

/** Mudanças num "Ajustar..." só (HP, SP, Escudo, os máximos e um atributo cabem). */
export const MUDANCAS_DO_AJUSTE_MAX = 8

/**
 * R5 (lote de 01/11): subir 1 nível do contador `cartaoId` gastando a reação
 * (o jogador, na ficha dele), ou zerar (só o mestre). A regra é da store
 * (`motivoDoContador`).
 */
export interface PedidoDoContador {
  tipo: 'ganhar' | 'zerar'
  tokenId: string
  cartaoId: string
}

/**
 * Conserto das fichas F1 (fatia S4, regra do sistema): com vantagem o host
 * rola 2 d20 e fica com o MAIOR; com desvantagem, com o MENOR. Na reação (o
 * d20 e a técnica que rola); a disputa de dados usa a mesma regra.
 */
export type VantagemDoDado = 'vantagem' | 'desvantagem'

export const VANTAGENS_DO_DADO: readonly VantagemDoDado[] = ['vantagem', 'desvantagem']

/** A vantagem na rolagem: o modo e o d20 que ficou de fora. */
export interface VantagemNaRolagem {
  modo: VantagemDoDado
  outro: number
}

/** O d20 da reação, rolado pelo HOST. `vezes` conta as rerolagens (1 = a primeira). */
export interface RolagemDaReacao {
  d20: number
  modificador: number
  total: number
  vezes: number
  /** Rolou 2 d20 (S4): `d20` é o que ficou. Ausente = 1 d20. */
  vantagem?: VantagemNaRolagem
  /**
   * F2 (revisão da fatia E, Marcado: "desvantagem em desviar"): o d20 que
   * vale para Esquivar e Contra-atacar, o menor entre o `d20` e mais um.
   * Defender e Receber seguem com o `d20`. Ausente = o `d20` vale para tudo.
   */
  d20DaEsquiva?: number
  /** L10 (CRI): o d20 natural de 1 a `critaAte` é crítico (a Marca e o Ataca com). Ausente = só o 1. */
  critaAte?: number
  /** L10 (CRI): o crítico desta reação vale x`critico`. Ausente = `MULTIPLICADOR_DO_CRITICO`. */
  critico?: number
}

export interface AlvoDoGolpe {
  tokenId: string
  personagemId: string | null
  /** O que chega (já com concentração e Surpresa); `null` = golpe sem dano. */
  dano: number | null
  podeReagir: boolean
  rolagem?: RolagemDaReacao
  saida?: SaidaDaReacao
  /** Presente = resolvido. No contra-ataque (Q6) é 0. */
  danoFinal?: number
  /** Tipos de habilidade F1: reagiu com esta técnica (o registro diz "esquivou com Passo de Valsa"). */
  tecnica?: TecnicaDaReacao
  /** R1 (lote de 01/11): o golpe acertou a marca dele: `danoFinal` já é o dobro, e a marca saiu. */
  marcado?: true
  /** Rework das habilidades (D10): a marca da peça multiplicou por isto (×3...); ausente = o ×2 de sempre. Só do host. */
  marcaVezes?: number
  /** R3 (lote de 01/11): passou sem tomar dano (saída "esquiva", `danoFinal` 0). */
  semDano?: true
  /** Fase 5 (B16): passou no teste com "metade se passar": o dano já veio pela metade e o selo do golpe não pega. */
  passouNoTeste?: true
  /**
   * Resistir não é esquivar (decisão do dono, 07/12/2026): o alvo passou no teste da disputa ao usar ("não pegou: nada
   * acontece"). A saída segue "esquiva" com `danoFinal` 0 e `semDano` (sem dano, sem selo, sem reação), mas o acumulador
   * "Esquivar" e o gatilho "Ao esquivar de um golpe" não contam (`esquivouDeVerdade`).
   */
  resistiuNoUso?: true
  /**
   * O "Sem dano" da mesa não é esquivar (decisão do dono, 08/12/2026): quem decidiu que o golpe não pegou foi a mesa
   * (`passarSemDano`), não o alvo. A saída segue "esquiva" com `danoFinal` 0 e `semDano`, mas o acumulador "Esquivar" e
   * o gatilho "Ao esquivar de um golpe" não contam (`esquivouDeVerdade`).
   */
  semDanoNaMesa?: true
  /** R6 (lote de 01/11): a forma ligada do alvo tirou este tanto por cento do dano (Resiliente: 20). S4: com a Determinação, o total das duas. */
  reducao?: number
  /** S4: quem tirou ("Resiliente", "Determinação", "Resiliente e Determinação"); ausente = a forma, como antes. */
  reducaoDe?: string
  /** F2 (fatia B): a disputa que o app rolou no acerto (Corta Cenoura), já em texto para o registro: "disputa d20 15+1 = 16 contra d20 8+2 = 10, o selo pegou". */
  disputa?: string
  /** F2 (fatia D, Revigorar): o que a técnica fez no alvo além do dano, em texto para o registro ("tirou 2 debuffs, curou 100"). */
  nota?: string
  /**
   * F2 (fatia B, o "perto" do Aplauso): os tokens das fichas perto que podem
   * reagir NO LUGAR dele a este golpe Overload (técnica que rebate, com o alvo
   * na área dela), lidos ao lançar. Ausente = ninguém.
   */
  porPerto?: readonly string[]
}

export interface GolpeDaBatalha {
  /** `golpe_<uuid>`. */
  id: string
  /** A linha do registro que este golpe atualiza a cada alvo resolvido. */
  linhaId: string
  cartaId: string
  rodada: number
  atacanteTokenId: string
  atacantePersonagemId: string | null
  autor: AutorDaAcao
  /** Da arma, da habilidade, ou "Ataque". */
  nome: string
  /** Fase C do alcance: saiu com alvo ou centro fora das casas acesas, confirmado; a linha diz "(fora do alcance)". */
  foraDoAlcance?: true
  surpresa: boolean
  overload: boolean
  /** Q4: o dano vai direto ao HP, sem gastar o Escudo. O mestre pode trocar enquanto há alvo esperando. */
  perfurante: boolean
  /** Quanto do dano perfura, de 1 a 100; ausente = 100. Só vale com `perfurante`. */
  perfuracao?: number
  /**
   * Rework das condições (PLANO.md risco 3): os tipos do dano do golpe (impacto, cortante, perfurante e o
   * elemento), postos em TODA criação de golpe (arma, Pergunta, Imbuir). O "dano de um tipo" e o "sai com
   * Fogo" das condições leem daqui. Ausente ou vazio = qualquer tipo. Tirado pelo host, nunca do fio.
   */
  tipos?: readonly TipoDoGolpe[]
  /** O golpe é um contra-ataque ganho no golpe com este id. */
  contraDe?: string
  /**
   * L8 do laboratório (SAL): o salto com "para se errar" guarda de qual golpe saltou (`de`) e de qual alvo dele (`alvo`); a
   * store o tira dos pendentes quando aquele alvo erra (`semOsSaltosParados` em `salto.ts`). Tirado pelo host, nunca do fio.
   */
  salto?: { de: string; alvo: string }
  /** L3 (FORA): o "Age fora da vez" da técnica; a store dá a ação na hora (1 por golpe de origem). Tirado pelo host, nunca do fio. */
  foraDaVez?: ForaDaVezDoGolpe
  /**
   * Kit magnético (docs/design/kit-magnetico/PLANO.md E2): os fatos do golpe (a técnica, o tiro, o corpo a corpo e as
   * etiquetas da arma e da bala), montados uma vez em `lancarGolpe`: o "só em" da subida do acumulador e do gatilho
   * confere no acerto. Tirado pelo host, nunca do fio. Ausente (golpe de antes) = o filtro não passa.
   */
  fatos?: FatosDoGolpe
  /** Kit magnético (E4): a zona que o golpe deixa no chão (nasce quando ele sai). Tirado pelo host, nunca do fio. */
  zona?: ZonaDoGolpe
  alvos: readonly AlvoDoGolpe[]
  /** F3: o selo que o golpe põe em cada alvo que ele acerta (Q6). Tipos de habilidade F2: com a natureza e a técnica que o pôs. */
  selo?: SeloDoGolpe
  /** A bala do Atacar (o registro diz "atira com Rosa Fúnebre (Bala de Prata)"); `efeito` vazio não vem. */
  bala?: BalaDoGolpe
  /** Tipos de habilidade F4: o rótulo da opção escolhida ("Medicina (Cirugia)" no registro). Ausente = sem escolha. */
  variante?: string
  /** Tipos de habilidade F4: o uso evoluído da técnica sem "Evolui para" ("CAÇA AS BRUXAS! (evoluída)"). */
  evoluida?: true
  /** R1 (lote de 01/11): o cartaoId da técnica que marca quem ela acerta (Desenhar o Alvo), sem custo nem teste. Tirado da ficha pelo host. */
  marca?: string
  /** R1: o golpe usou arma que atira (De fogo, Híbrida): o acerto lembra a passiva de marca de quem atirou. */
  armaQueAtira?: true
  /**
   * F2 (fatia C): a porcentagem do dano causado que volta em vida para quem
   * bateu (Bênção de uma Raposa: 10), dos selos dele quando o golpe saiu.
   * Tirada pelo host, nunca do fio. Ausente = nada volta.
   */
  curaDoDano?: number
  /** F2 (fatia C): a concentração gasta no golpe (a CD da dança da Aira sobe com ela). Ausente = 0. */
  carga?: number
  /** F2 (fatia E, vantagem de Ogro): os alvos reagem com desvantagem (2 d20, fica o menor). Tirado pelo host. Ausente = dado normal. */
  reacaoComDesvantagem?: true
  /**
   * F2 (revisão da fatia E, Bala de Prata): o selo da bala ("Ferido por
   * prata"), à parte do `selo`: pega em quem o tiro acerta junto com o selo
   * da mira, o da técnica e a marca. Tirado pelo host. Ausente = nenhum.
   */
  seloDaBala?: SeloDoGolpe
  /**
   * ITENS REFEITOS, E6c: o "Ao acertar" da arma e da bala do tiro (as condições e o empurrão; o Dano extra
   * já entrou no dano). A store o aplica em cada alvo que o golpe ACERTOU. Tirado pelo host. Ausente = nada.
   */
  aoAcertar?: AoAcertarDoGolpe
  /** Kit magnético (E3): o Mover do golpe; a store o aplica em cada alvo que o golpe ACERTOU (`moverNoAcerto`). Tirado pelo host. Ausente = ninguém anda. */
  mover?: MoverDoGolpe
  /** F2 (fatia F, Golpe Baixo): o selo que quem usa ganha ao lançar (o "+8 em reação" por 2 turnos). Ausente = nenhum. */
  seloEmQuemUsa?: SeloDoGolpe
  /** Fase 5 (SISTEMA.md): os selos a mais da técnica montada (Sangrando E Enfraquecido); cada um pega como o `selo`. Tirados pelo host. Ausente = nenhum. */
  selosAMais?: readonly SeloDoGolpe[]
  /** Fase ED4: o cartão da técnica que lançou o golpe (o "+N se acertar" do acumulador). Tirado da ficha pelo host; ausente = Atacar, item ou golpe de antes. */
  tecnicaId?: string
  /**
   * Fase 8 (usar item): quantos sobram na vaga depois do uso. A linha do
   * registro fecha com o gasto ("item da mochila: sobra 1") também quando ela
   * é reescrita alvo a alvo. Ausente = não é item, ou o item não acaba.
   */
  sobraDoItem?: number
  /**
   * REQUISITOS, fase C: o que os requisitos deixaram na linha ("gastou Polaridade 2", "(o mestre
   * forçou: faltava ...)", "(declarou: ...)"). Fica no golpe para a linha manter o texto quando é
   * reescrita alvo a alvo. Ausente = nada.
   */
  notaDosRequisitos?: string
}

/**
 * R1 (lote de 01/11): o lembrete "Marcar o alvo?" que o acerto com arma que
 * atira deixa para o dono da passiva de marca (`marca.ts`). Mora em
 * `TurnosDaCena.lembretesDaMarca`, por cena. Nunca marca sozinho.
 */
export interface LembreteDaMarca {
  /** `marca_<uuid>`. */
  id: string
  /** A linha do golpe que acertou: desfeita, o lembrete não volta. */
  linhaId: string
  golpeId: string
  /** A passiva de marca (Olhar Artístico). */
  cartaoId: string
  /** A ficha de quem atirou (a tela mostra o lembrete nela). */
  tokenId: string
  personagemId: string
  /** Quem foi acertado e pode ser marcado. */
  alvoTokenId: string
  rodada: number
}

/**
 * R1: a resposta ao lembrete da marca. "sp" = paga o SP da passiva; "teste" =
 * o host rola d20 + modificador do atributo contra a CD; "passou"/"falhou" =
 * rolou fora ("rolei fora"); "agoraNao" = tira o lembrete, sem linha.
 */
export interface PedidoDeMarca {
  tipo: 'marcar'
  lembreteId: string
  como: 'sp' | 'teste' | 'passou' | 'falhou' | 'agoraNao'
  /** Só com "teste": o modificador digitado na tela, que vence o do rank. Ausente = o do rank. */
  modificador?: number
}

/** A bala que o golpe usou, como o registro a mostra. */
export interface BalaDoGolpe {
  id: string
  nome: string
  efeito?: string
}

/**
 * Q6: quem tirou 20 (total) e escolheu Contra-atacar não recebe o dano e
 * ganha, na hora, uma ação a mais fora da vez: Atacar, Habilidade ou Mover.
 * Fica guardado até ser usado (`PedidoDeAcao` com `contraDe`), o golpe de
 * origem ser desfeito, ou a batalha acabar.
 */
export interface ContraAtaque {
  /** O golpe em que o contra-ataque nasceu. */
  golpeId: string
  /** A ficha que tirou 20 e ganhou a ação. */
  tokenId: string
  personagemId: string | null
  /** Quem a atacou (o atalho "Contra-atacar" sugere ele, mas o alvo é livre). */
  atacanteTokenId: string
  rodada: number
  /**
   * Conserto de 19/11/2026 ("acertou o contra-ataque e nada acontece"): a
   * carta da vez em que o contra-ataque nasceu. Enquanto a vez for essa (na
   * mesma rodada), ela ESPERA quem contra-ataca escolher o golpe
   * (`contrasQueSeguramAVez`). Ausente (contra de antes do conserto) = não segura.
   */
  vez?: string
  /**
   * L3 do laboratório (FORA, o "Age fora da vez"): o que a ação deixa usar. 'atacar' = só o Atacar; `{ tecnica }` = só a
   * técnica com esse nome na ficha de quem ganhou. Ausente = Atacar, Habilidade ou Mover (o contra-ataque de hoje).
   */
  so?: SoForaDaVez
  /** L3 (FORA): a ação sai sem pagar o custo (SP, HP, item) da técnica ou da arma. Ausente = paga, como o contra-ataque de hoje. */
  deGraca?: true
  /**
   * L3 (FORA): o nome da técnica que deu a ação ("Comando: Ataque!"); `atacanteTokenId` é então quem a usou. O menu e o
   * registro dizem "Comando: Ataque! de Mira". Ausente = o contra-ataque de hoje ("contra Vera").
   */
  origem?: string
  /**
   * L7 (PER, o ataque de oportunidade): a ficha que fugiu de perto (ou chegou perto) e disparou a ação. O golpe a alcança
   * da casa de onde ela saiu: o robô não confere o alcance nela, e o menu do mestre a sugere. Ausente = sem oportunidade.
   */
  oportunidade?: string
}

/** L3 (FORA): só o Atacar, ou só a técnica com este nome (na ficha de quem age fora da vez). */
export type SoForaDaVez = 'atacar' | { tecnica: string }

/**
 * L3 (FORA): o "Age fora da vez" do golpe, lido do efeito da técnica (`lib/batalha/mecanica/modelo.ts`). `de` = quem
 * ganha a ação: quem usa, ou o alvo (o aliado ou a criatura) que o golpe pegou na hora. `so` ausente = qualquer ação.
 */
export interface ForaDaVezDoGolpe {
  de: 'quemUsa' | 'alvo'
  so?: SoForaDaVez
  deGraca?: true
}

export type EfeitoDaBatalha =
  | { seq: number; tipo: 'golpe'; golpeId: string; atacanteTokenId: string; nome: string; alvos: readonly string[]; surpresa: boolean; overload: boolean }
  | { seq: number; tipo: 'reacao'; golpeId: string | null; tokenId: string; d20: number; modificador: number; total: number }
  | { seq: number; tipo: 'dano'; tokenId: string; valor: number; saida: SaidaDaReacao | 'direto' }
  /** F3 (fatia J): o MESTRE desfez uma linha e o Judge ergue a carta. Sem token: vai a todos na cena. */
  | { seq: number; tipo: 'judge'; gesto: 'carta' }
  /**
   * F3 (fatia T): a forma ligou. `imagem` = a da forma, se o dono quis trocar.
   * `numeros` (a prévia: "FOR 160 → 220") só sai a quem é dono ou aliado do
   * token (`efeitosParaJogador`); ausente = só o nome.
   */
  | { seq: number; tipo: 'transformacao'; tokenId: string; forma: string; imagem: string | null; numeros?: readonly NumeroDaForma[] }
  /** F3 (fatia T): desfez a forma (ação livre). Texto curto sobre o token. */
  | { seq: number; tipo: 'forma'; tokenId: string; forma: string; ligou: false }
  /** F3 (fatia T): um selo acabou ("ATORDOADO ACABOU"). */
  | { seq: number; tipo: 'selo'; tokenId: string; nome: string; acabou: true }
  /**
   * Dados 3D, E2 (D-2): os testes contra CD (ou resistidos) de UMA origem num lote, na ordem em que rolaram; de 1 a
   * `TESTES_POR_EFEITO_MAX` (acima, outro efeito: `efeitosDosTestes`). Antes a Marca e a saída do selo iam como 'reacao'
   * sem golpe, e a tela dizia "Esquivou". A palavra não viaja: a tela a tira de `palavraDoTeste(origem, lado, passou)`.
   */
  | { seq: number; tipo: 'teste'; origem: OrigemDoTeste; testes: readonly TesteNaTela[] }

/**
 * Dados 3D, E2: de onde vem o teste (decide a palavra na tela). 'outro' = a origem que o leitor do fio não conhece
 * (host de versão mais nova): o motor nunca o emite, e a tela diz Passou / Não passou.
 */
export type OrigemDoTeste = 'marca' | 'sairDoSelo' | 'fimDaVez' | 'mover' | 'selo' | 'seloNoAcerto' | 'zona' | 'requisito' | 'disputa' | 'anular' | 'outro'

/** As origens que o fio aceita como estão (as outras viram 'outro'). */
export const ORIGENS_DO_TESTE: readonly OrigemDoTeste[] = ['marca', 'sairDoSelo', 'fimDaVez', 'mover', 'selo', 'seloNoAcerto', 'zona', 'requisito', 'disputa', 'anular', 'outro']

/** De que lado está quem rola: quem usa (a Marca, quem pega) ou o alvo (quem resiste, quem tenta sair do selo). */
export type LadoDoTeste = 'quemUsa' | 'alvo'

/** Um d20 já rolado pelo motor. `outro` = o d20 descartado da vantagem (nunca rolado de novo para a tela). */
export interface RolagemDoTeste {
  d20: number
  modificador: number
  total: number
  outro?: number
}

/** Contra o quê: a CD, ou o d20 de quem resiste (`tokenId` null = fora da tela do jogador). */
export type ContraDoTeste = { tipo: 'cd'; cd: number } | ({ tipo: 'rolagem'; tokenId: string | null; atributo: string } & RolagemDoTeste)

/** Um teste no efeito 'teste'. `atributo` = o nome ("Percepção"); '' = d20 puro. `passou` = do ponto de vista de quem rola. */
export interface TesteNaTela extends RolagemDoTeste {
  tokenId: string
  lado: LadoDoTeste
  atributo: string
  contra: ContraDoTeste
  passou: boolean
}

/** Um número que a forma muda: "FOR 160 → 220", "HP máx 1.200 → 1.800", "HP 900 → 1.500". */
export interface NumeroDaForma {
  rotulo: string
  de: number
  para: number
  nota?: string
}

/**
 * F3: a forma ativada PELO MENU nesta batalha, por personagemId
 * (`TurnosDaCena.formas`). `imagem` = `CartaoDaFicha.imagem` se o dono quis
 * trocar a do token e do retrato; vale só enquanto o cartão segue ligado
 * (`aparenciaDaForma`).
 */
export interface FormaNaBatalha {
  cartaoId: string
  imagem: string | null
  /**
   * F2b (A Caçada Começa, `duracaoDaForma`): as vezes do dono que faltam e a
   * vez em que ligou ("rodada:cartaId", que não conta). No fim da última, a
   * forma desliga sozinha. Ausente = dura até alguém desfazer.
   */
  duracao?: { faltam: number; ligouNa: string }
  /**
   * L10b (FRM): as saídas do "acaba quando" da forma montada (tomou dano, recebeu cura, agiu), copiadas ao ligar: a saída
   * que acontece marca `acabou` (o porquê) e a conferência depois da linha (`formasQueAcabam`) a desliga. Só do host.
   */
  saidas?: readonly SaidaDaCondicao[]
  acabou?: string
}

/**
 * F3: um selo com duração na carta ("Atordoado 2"). Por TOKEN: a carta extra
 * mostra o mesmo. Conta na vez do alvo (Q4): desconta no fim da vez dele, no
 * máximo 1 vez por rodada.
 */
export interface SeloDaBatalha {
  /** `selo_<uuid>`. */
  id: string
  tokenId: string
  /** Até `NOME_DO_SELO_MAX`. */
  nome: string
  /** Os turnos que faltam; `null` = até o mestre tirar. */
  turnos: number | null
  total: number | null
  /** A rodada em que já descontou. Com `contadoNaCarta`, 1 vez por VEZ; sem ele (selo de antes), 1 vez por rodada. */
  contadoNaRodada?: number
  /**
   * Conserto das fichas F1 (P2 do grilling): a carta da vez em que já
   * descontou (ou em que nasceu). Com carta extra o selo desce por vez: a
   * outra carta do mesmo token desconta de novo na mesma rodada.
   */
  contadoNaCarta?: string
  /** O nome da técnica que o pôs. */
  origem?: string
  /** Tipos de habilidade F2: o que o selo soma enquanto existe ("FOR +20"); ausente = nada. */
  mods?: readonly ModDoSelo[]
  /** Tipos de habilidade F2: o cartaoId da habilidade que o pôs; ausente = posto à mão. */
  cartaoId?: string
  /** Tipos de habilidade F2: a cor da pílula; ausente = "condicao" (como antes). */
  natureza?: NaturezaDoSelo
  /**
   * Tipos de habilidade F3: o personagem dono da passiva que pôs o selo
   * (Desligar e o estado "Ativa" acham o selo por aqui, também no oponente
   * escolhido). Só do host: nunca sai ao jogador. Ausente = não é de passiva.
   */
  donoId?: string
  /**
   * F2 (fatia F, Melodia): a opção da passiva escolhida ao ativar, quando NÃO
   * é a principal ("Opção Dado de reação"). Ausente = a principal (o "+20
   * contra o analisado" só vale nela). Só do host.
   */
  opcao?: string
  /** R1 (lote de 01/11): é a MARCA (`marca.ts`): o próximo golpe que acerta dá o dobro e a tira. Ausente = selo comum. */
  marca?: true
  /**
   * Rework das habilidades (PLANO.md D10): só o golpe deste personagem aproveita a marca (a da forma
   * e a da peça Marca com "só o dono"). Ausente = qualquer golpe, como no R1. Só do host.
   */
  marcaDe?: string
  /** D10: o golpe na marca dá este tanto de vezes o dano (de 2 a 5). Ausente = o dobro, como no R1. Só do host. */
  marcaVezes?: number
  /** D10: a marca não some no golpe que a aproveita (fica até acabar os turnos). Ausente = some, como no R1. Só do host. */
  marcaFica?: true
  /** Kit magnético (lacuna 6): o golpe que aproveita a marca sai com vantagem (o marcado reage com desvantagem). Ausente = não. Só do host. */
  marcaVantagem?: true
  /** Kit magnético: só o golpe que passa neste filtro aproveita a marca (o "só corpo a corpo" do Puxado). Ausente = todo golpe. Só do host. */
  marcaSo?: ValeEmDoGolpe
  /**
   * Kit magnético (lacunas 7 e 8): o personagem que pôs, quando a condição conta na vez dele (`regras.contaNaVezDeQuemPos`:
   * desconta no fim da vez da carta dele) ou é de um alvo por vez (`regras.umAlvo`). L3 (GUA): também com a guarda
   * (`regras.guarda`: a parte do dano vai para ele). Ausente = conta na vez de quem tem. Só do host.
   */
  posPor?: string
  /**
   * L6f (LAD, o Erguer): o "Luta por quem pôs" que um reviver pôs no caído que levantou. Com quem pôs na ordem, a ficha
   * erguida sai das cartas dela e age na carta do bando dele (`comErguidosEmDia`), com `blocos` de movimento por vez (o
   * limite da carta dela, lido ao erguer). O Desfazer do selo leva a marca junto. Só do host.
   */
  erguido?: { blocos: number }
  /**
   * D7: é o selo da técnica "Ligar e manter" ligada, no dono (`donoId` + `cartaoId`): nasce ao ligar e
   * sai ao desligar; aparece nas passivas ativas como o de toda passiva. Só do host.
   */
  ligada?: true
  /** D10: o selo que desce com o tempo (Diminui atributo). Ausente = os `mods` ficam iguais até sair. Só do host. */
  queda?: QuedaDoSelo
  /** R1: a linha que pôs a marca. Desfeita, o Desfazer de quem usou a marca não a devolve. Só do host. */
  linhaDaMarca?: string
  /** R5 (lote de 01/11): o nível do contador do cartão `cartaoId` (`contador.ts`). Ausente = selo comum. */
  contador?: number
  /** R4 (lote de 01/11): o modificador de atributo do "Ajustar...". Na carta de NPC, nunca sai ao jogador. */
  ajuste?: true
  /**
   * Levantamento das mecânicas duplicadas (Nº 3): o selo é o ESPELHO da pastilha de mesmo nome que o
   * mestre acendeu à mão na ficha do mapa (ou a armadilha, com prazo): nasce e sai com ela
   * (`espelhosDasPastilhas`). O prazo da ficha é o relógio (o selo não desconta) e a pastilha é do
   * mestre: a batalha que acaba não a apaga. Ausente = selo da batalha. Só do host.
   */
  daPastilha?: true
  /** F2 (fatia A): quanto o selo que tira por vez (Queimando N) tira; ausente = o da tabela (`danoPorVezDoSelo`). Só do host. */
  porVez?: number
  /** Construtor C5: o selo sai quando o próximo golpe chega em quem o tem (`selosQueSaemNoGolpe`; a técnica de ajuda não conta), além do da tabela (a redoma). Só do host. */
  saiNoProximoGolpe?: true
  /** Fase 5: a regra própria do selo montado (o dano e a cura que quem o tem recebe). Só do host. */
  regra?: RegraDoSeloNaBatalha
  /** Fase 5: o que o selo dá no fim de cada vez de quem o tem (regeneração). Só do host. */
  regenera?: RegeneraDoSelo
  /** Fase 5: o SP que o selo tira no fim de cada vez de quem o tem, e o que vai ao dono da técnica. Só do host. */
  drenaSp?: DrenaSpDoSelo
  /**
   * Fase C do alcance (ALCANCE.md §3.3): o que o selo montado faz no alcance de quem o tem ("-2 só
   * armas"). Ausente = o da tabela de condições pelo nome (`alcanceDaCondicao`), ou nada.
   */
  alcance?: MudancaDoAlcance
  /**
   * Rework das condições (PLANO.md D1 e D2): a regra da condição, traduzida e congelada quando o selo
   * nasceu (`criarSelo`). Ausente = selo de antes, nome digitado ou Worker antes do deploy: a de fábrica é
   * achada pelo nome na hora. Só do host.
   */
  regras?: RegrasDoSelo
  /**
   * Condições personalizáveis (D1, "Só o nome"): quem pôs escolheu o nome sem a regra da condição. Nada chega pelo nome
   * depois (`regrasDoSelo`): o selo é o de sempre, com o que o pedido trouxe. Ausente = a regra congelada, ou o nome. Só do host.
   */
  semRegra?: true
  /** Rework das condições (D7): as pilhas, de 2 ao `regras.tetoDePilhas`. Ausente = 1. Só do host. */
  pilhas?: number
  /** Rework das condições: os turnos que o gatilho (`regras.gatilho`) já contou, a mesma conta da ficha (`lib/condicoes/gatilho.ts`). Ausente = 0. Só do host. */
  gatilhoConta?: number
  /** O gatilho de "uma vez" já disparou e o selo continuou: não dispara de novo. Só do host. */
  gatilhoFeito?: true
  /**
   * Bug de 28/11/2026: a rodada e a carta da vez em que o gatilho já contou (ou em que o selo nasceu, na vez de quem
   * o tem). Conta uma vez por VEZ, como o prazo (`contadoNaRodada`/`contadoNaCarta`). Só do host.
   */
  gatilhoNaRodada?: number
  gatilhoNaCarta?: string
  /** Rework das condições (D9): o selo veio da aura do selo com este id; sai fora do raio ou quando a fonte acaba. Só do host. */
  daAura?: string
  /** Kit magnético (E4): o selo da pega sem teste da zona com este id; sai quando a ficha sai da zona ou a zona acaba. Só do host. */
  daZona?: string
  /**
   * Agarrão completo (pedido de 30/11/2026, parte 2): o id do selo par (o "Agarrado" no alvo e o "Segurando" em quem
   * pôs, `RegrasDoSelo.agarra.segura`): um sai e o outro sai (`agarroesEmDia`, lib/batalha/agarrao.ts). Ausente = sem par. Só do host.
   */
  ligadoA?: string
}

/**
 * REWORK DAS CONDIÇÕES (PLANO.md D1 e D2, E1): a regra da condição traduzida e CONGELADA no selo quando
 * ele nasce (`traduzirCondicao`, lib/condicoes/traducao.ts). Aqui fica só o que o motor de hoje não lê
 * nos campos do selo (`mods`, `queda`, `porVez`, `regra`, `regenera`, `drenaSp`, os da marca,
 * `saiNoProximoGolpe`, `alcance`): o motor nunca lê a peça crua. Os números já vêm vezes as pilhas e com
 * os atributos no id do motor (a Velocidade é a Agilidade, a CA é a reação). Só do host: nunca sai ao jogador.
 */
export interface RegrasDoSelo {
  /** O id da condição do catálogo que o pôs (`queimando`, `cond_<uuid>`): o resolvedor da store a acha de novo pelas pilhas. */
  condId: string
  /** Negativa ou positiva: o "só as negativas" do Tira condições lê daqui (a positiva fica). */
  tipo: TipoDaCondicao
  /** Ganhar a mesma de novo: recomeça o prazo, soma uma pilha (até `tetoDePilhas`) ou nada muda. */
  deNovo: DeNovoDaCondicao
  /** O teto de pilhas, só com `deNovo: 'pilha'`. */
  tetoDePilhas?: number
  /** Os bloqueios ligados, fora o "reage com desvantagem" (esse vai em `regra.reageComDesvantagem`, que o motor de hoje lê). */
  bloqueios?: readonly BloqueioDaCondicao[]
  /** Os atributos presos num valor enquanto durar (Cego: Percepção 0). */
  ficaEm?: readonly ValorNoAtributo[]
  /** Os atributos que não passam de um valor enquanto durar. */
  noMaximo?: readonly ValorNoAtributo[]
  /** As quedas por turno que não couberam na `queda` do selo (ritmo, teto ou % diferentes da primeira). */
  quedasAMais?: readonly QuedaDoSelo[]
  /** Dano recebido de um tipo só, em % (Congelado: Impacto +50). O de qualquer tipo vai em `regra.danoRecebido`. */
  danoPorTipo?: readonly DanoDeUmTipo[]
  /** Dano que quem tem causa, em %: −20 = 20% a menos. */
  danoCausado?: number
  /** O % do dano que quem tem causa que volta em vida para ele (Abençoado: 10). */
  curaDoDano?: number
  /*
   * Pedido de 30/11/2026 (o Dano e cura em número): as linhas em número, não em %. Ausentes = só as % (a condição gravada
   * antes). O motor soma depois das %: `acrescimosDosSelos` e `acrescimosDoDanoCausado` (reducaoDoDano.ts), `curaComOsSelos`
   * e `curaFixaDoDanoDosSelos` (condicoes.ts).
   */
  /** O dano que quem tem recebe por golpe, a mais (+10) ou a menos (−10); `tipo` ausente = de qualquer tipo. */
  danoFixo?: readonly DanoFixoDoSelo[]
  /** O dano que quem tem causa por golpe, a mais ou a menos (−5). */
  danoCausadoFixo?: number
  /** A cura que quem tem recebe, a mais ou a menos (+8), em cada cura que chega. */
  curaRecebidaFixa?: number
  /** A vida que quem tem recupera por golpe seu que acerta e tira vida (6). */
  curaDoDanoFixa?: number
  /** Quem tem desvia (Esquiva e Contra-ataque) com desvantagem: o da peça Marca. */
  esquivaComDesvantagem?: true
  /** Os Efeitos na vez que o motor de hoje não faz (ao entrar; SP e Escudo no começo; vida no fim; em %; a vida que passa pelo Escudo). */
  vez?: readonly EfeitoNaVez[]
  /** O "Depois de X turnos" (a conta em `SeloDaBatalha.gatilhoConta`). Os nomes das condições dele já são nomes. */
  gatilho?: GatilhoDaCondicao
  /** Os jeitos de sair antes do prazo. */
  saidas?: readonly SaidaDaCondicao[]
  /** As auras, com o nome da condição que dão já resolvido (a "esta mesma" = o nome deste selo). */
  auras?: readonly AuraDoSelo[]
  /** A Contra-condição, com os ids do catálogo já resolvidos em nomes (D5). */
  contra?: ContraDoSelo
  /** Pedido de 27/11/2026 (a peça Intangível): quem tem toma 0 do golpe, a não ser que o golpe tenha `exceto` (`anulaODano.ts`). */
  anula?: AnulaDoSelo
  /** Kit magnético (E4, a peça Ataca com): quem tem ataca com desvantagem ou vantagem, no golpe que passa no filtro (`atacaComNaReacao`). */
  atacaCom?: readonly AtaqueDoSelo[]
  /** L10 (CRI): o crítico da peça Marca, no golpe que aproveita a marca (`criticoDaReacao`). */
  marcaCritico?: CriticoDoSelo
  /** Kit magnético (E4, a peça Deslocamento): os blocos da vez de quem tem mudam em %, com a etiqueta opcional (`porcentoDoDeslocamento`). */
  deslocamento?: readonly DeslocamentoDoSelo[]
  /**
   * L6 do laboratório (ACO, a peça Ações na vez): as ações Simples, Bônus e de Movimento a mais (+) ou a menos (−) na vez de
   * quem tem, enquanto durar (`acoesDosSelos`, lida em `acoesDaVez`). Ausente = nada muda.
   */
  acoes?: AcoesDaCondicaoNoSelo
  /** Kit magnético (lacuna 7): os turnos descontam no fim da vez de quem pôs (`SeloDaBatalha.posPor`), não na de quem tem (`contarSelos`). */
  contaNaVezDeQuemPos?: true
  /** Kit magnético (lacuna 8): pôr esta condição em outra ficha tira a do mesmo `posPor` da anterior (`entradaDoSelo`). */
  umAlvo?: true
  /*
   * CONDIÇÕES PERSONALIZÁVEIS (docs/design/condicoes-personalizaveis/PLANO.md §3, E1): o que a tradução congela das
   * opções novas. Todas opcionais: ausente = o comportamento de antes (as 36 de fábrica traduzem sem nenhuma delas).
   */
  /** D4: o nome da condição de que esta é variação ("Envenenado"); Contra, impede, "Tira condições" e "se ganhar de novo" comparam por ele. Ausente = ela mesma. */
  base?: string
  /** D4: o rótulo da variação (o nome da técnica, "Punho Tóxico"): a pílula diz "Envenenado (Punho Tóxico)". */
  variacao?: string
  /** D6: a força (2 a 5) com que a técnica pôs: já multiplicou os números que `pilhasMultiplicam` diz; não muda quando pega de novo. Ausente = 1. */
  forca?: number
  /** A peça Nota (D7): o que a condição só lembra, na ordem das peças (o app não aplica nada). */
  notas?: readonly string[]
  /** O bloqueio "Não desvia" (§1 linha 12): as reações que ele tira, quando não são as duas. Ausente = Esquiva e Contra-ataque. */
  desviaTira?: readonly ('esquiva' | 'contra')[]
  /** O bloqueio "Não pode ser alvo" (§1 linha 13): `area: false` = a área também não pega; `ajuda: false` = a ajuda também não. Ausente = área pega e ajuda pode. */
  alvoMas?: { area?: false; ajuda?: false }
  /** O prazo "até o próximo golpe" (§1 linha 16): sai também com golpe de ajuda (a Redoma da Orquídea). Ausente = só com golpe que não é de ajuda. */
  tiraComAjuda?: true
  /**
   * L3 do laboratório (GUA): parte do dano que quem tem recebe vai para quem pôs (`SeloDaBatalha.posPor`), se estiver a até
   * `casas` casas (sem posição, vale); a primeira peça Dano e cura com a guarda vale. Ausente = o dano fica todo em quem tem.
   */
  guarda?: GuardaDaCondicao
  /**
   * Agarrão completo (pedidos de 30/11/2026, partes 2, 4 e 5): o laço com quem pôs (`SeloDaBatalha.posPor`): o
   * "Segurando" nele, arrastar ao andar, soltar ao cair ou com dano forte (lib/batalha/agarrao.ts). Ausente = sem laço.
   */
  agarra?: AgarraDaCondicao
}

/**
 * Kit magnético (E4): o Ataca com do selo; `se` ausente = todo golpe de quem tem. L6 (PRO, o Provocar leve): `naoQuemPos` =
 * só contra quem não é quem pôs (`SeloDaBatalha.posPor`).
 */
export interface AtaqueDoSelo extends CriticoDoSelo {
  /** L10 (CRI): `normal` = não muda a vantagem (o Ataca com só com o crítico). */
  faz: 'desvantagem' | 'vantagem' | 'normal'
  se?: ValeEmDoGolpe
  naoQuemPos?: true
}

/** L10 do laboratório (CRI): o alvo crita com o d20 natural de 1 a `critaAte`, e o crítico vale x`critico`. Ausente = o de sempre. */
export interface CriticoDoSelo {
  critaAte?: number
  critico?: number
}

/** L6 (ACO): as ações da vez a mais ou a menos que a condição dá, somadas as peças (cada uma de −3 a +3; a 0 ausente). */
export interface AcoesDaCondicaoNoSelo {
  simples?: number
  bonus?: number
  mov?: number
}

/** Kit magnético (E4): o Deslocamento do selo em %; `etiqueta` ausente = sempre. */
export interface DeslocamentoDoSelo {
  porcento: number
  etiqueta?: string
}

/** O "toma 0" do selo (Intangível): a exceção, se houver; o mesmo `golpeAtravessa` da peça Dispara sozinha. */
export interface AnulaDoSelo {
  exceto?: ExcecaoDoAnula
  /** Pedido de 28/11/2026: quanto anula (−N de dano ou −X%). Ausente = tudo (toma 0), como a Intangível de fábrica. */
  corte?: CorteDoAnula
  /** Kit magnético (E4): só anula o golpe que passa neste filtro (o contrário do `exceto`). Ausente = todo golpe. */
  so?: ValeEmDoGolpe
}

/** Um atributo (no id do motor) e o valor em que ele fica, ou o teto dele. */
export interface ValorNoAtributo {
  alvo: string
  v: number
}

/** O dano recebido de um tipo, em %. */
export interface DanoDeUmTipo {
  tipo: TipoDoGolpe
  porcento: number
}

/** O dano em número que quem tem recebe por golpe (pedido de 30/11/2026): `valor` a mais (+10) ou a menos (−10); `tipo` ausente = qualquer. */
export interface DanoFixoDoSelo {
  valor: number
  tipo?: TipoDoGolpe
}

/** Uma aura do selo (D9): quem está a até `casas` casas pega a condição `nome` enquanto ficar perto; `espalha` = passa adiante. */
export interface AuraDoSelo {
  casas: number
  quem: 'aliados' | 'inimigos' | 'todos'
  nome: string
  espalha?: true
}

/** A Contra-condição do selo: ao entrar, apaga os selos `apaga`; enquanto durar, os `impede` não pegam. Nomes, não ids. */
export interface ContraDoSelo {
  apaga: readonly string[]
  impede: readonly string[]
}

/** Fase 5: a regra do selo montado, em %: -20 = toma 20% a menos; +50 = toma 50% a mais. */
export interface RegraDoSeloNaBatalha {
  danoRecebido?: number
  curaRecebida?: number
  /** Fase ED4: quem tem o selo rola a reação com desvantagem (o Congelado do tipo do golpe; `vantagemDaReacao`). */
  reageComDesvantagem?: true
}

/**
 * Fase ED4: o teste do selo (a peça `pega`): o alvo acertado rola d20 + mod do atributo (`atributoId`)
 * contra a CD (a de quem usa, como no teste da técnica); passou, o selo não entra. Nunca do fio.
 */
export interface TesteDoSeloNoGolpe {
  atributoId: string
  cd: CdDaDisputa
  /** Kit magnético (E3): a categoria do teste (a Resiste de quem testa dá vantagem ou imunidade nela). */
  contra?: CategoriaDoTeste
}

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E3): o Mover do golpe (o efeito Mover da técnica, a resposta da
 * Pergunta que puxa ou empurra, o Impacto com casas), aplicado em cada alvo que o golpe acertou. `quem: 'quemUsa'` =
 * quem usa anda até o primeiro alvo. O teste é sempre "contra deslocamento". Tirado pelo host, nunca do fio.
 */
/** Kit magnético (E4): uma pega da zona como o golpe a leva (o teste na forma da disputa, a condição como selo). */
export interface PegaDaZonaNoGolpe {
  quem: 'inimigos' | 'aliados' | 'todos'
  /** A condição que pega (o pedido, como o selo do golpe; os turnos só valem na pega com teste). */
  selo: SeloDoGolpe
  teste?: TesteDoSeloNoGolpe
}

/**
 * Kit magnético (PLANO.md E4, D9): a zona do golpe (o efeito Zona no chão da técnica), que nasce quando o golpe sai.
 * `forma` = a área da técnica (`longe` = em volta do ponto ou da ficha escolhida); `ponto`, `centroId` e `direcao` vêm do
 * pedido. Tirado pelo host, nunca do fio.
 */
export interface ZonaDoGolpe {
  rodadas: number
  presa: 'chao' | 'quemUsa'
  forma: FormaDaArea
  longe: boolean
  pegas: readonly PegaDaZonaNoGolpe[]
  ponto?: Casa
  centroId?: string
  /** L7: a linha com "Inclui diagonal" guarda a diagonal; as outras formas, o lado reto. */
  direcao?: LadoDaMira
  /** L7 (MUR): a Muralha. As casas viram parede para o andar e o deslocamento (`passagem`), e também para a mira (`visao`). */
  bloqueia?: BloqueioDaZona
  /** L8 (ARM): a armadilha; o dano é o da técnica de quem pôs (`golpe.ts`), que o golpe não tira na hora. */
  armadilha?: ArmadilhaDaZonaNoGolpe
}

/**
 * L8 (ARM): a armadilha da zona como o golpe a leva e a batalha a guarda: quem pega (pelo lado de quem pôs), o dano da
 * técnica de quem pôs (a base das peças, com a ficha dele), o teste para tomar a metade, `disparos` = os que ainda
 * faltam (some no último) e `escondida` = só quem pôs (e o mestre) a vê. Tirado pelo host, nunca do fio.
 */
export interface ArmadilhaDaZonaNoGolpe {
  quem: 'inimigos' | 'aliados' | 'todos'
  dano: number
  disparos: number
  escondida: boolean
  teste?: TesteDoSeloNoGolpe
}

/** L7 (MUR): o que a Muralha barra: só a passagem, ou a passagem e a visão (o alcance). */
export type BloqueioDaZona = 'passagem' | 'visao'

/** L8 (ARM): uma armadilha como vai ao jogador: só as casas (o dano, os disparos e o teste ficam no host). */
export interface ArmadilhaParaJogador {
  casas: readonly Casa[]
}

/** L7 (MUR): as casas da Muralha, tiradas quando ela nasce (a casa ocupada fica de fora), e se ela barra a visão também. */
export interface MuralhaDaZona {
  casas: readonly Casa[]
  visao: boolean
}

/**
 * Kit magnético (E4): a zona no chão da batalha (`TurnosDaCena.zonas`). `origem` = a pegada onde ela ficou (`null` = anda
 * com quem usou); `dentro` = as fichas que estavam dentro na última conferência com teste (quem entra testa uma vez).
 * Some no começo da vez de quem usou na rodada `ateRodada`, ou no fim da batalha.
 */
export interface ZonaDaBatalha {
  id: string
  nome: string
  donoTokenId: string
  donoPersonagemId: string | null
  forma: FormaDaArea
  longe: boolean
  origem: PegadaNaGrade | null
  direcao: LadoDaMira
  ateRodada: number
  pegas: readonly PegaDaZonaNoGolpe[]
  dentro: readonly string[]
  /** A carga com que quem usou soltou a técnica (a CD pela Concentração). */
  carga?: number
  /** L7 (MUR): as casas que viraram parede enquanto a zona dura. */
  muralha?: MuralhaDaZona
  /** L8 (ARM): a armadilha, com os disparos que faltam (o último a tira do chão). */
  armadilha?: ArmadilhaDaZonaNoGolpe
}

export interface MoverDoGolpe {
  quem: 'alvo' | 'quemUsa'
  rumo: 'longe' | 'perto'
  casas: number
  teste?: TesteDoSeloNoGolpe
  colisao?: number
  aoChegarColado?: SeloDoGolpe
  /** L7 (MOV): os rumos novos da peça (`MoverDaMecanica.ate`, `pelo` e `de`). */
  ate?: 'troca' | 'casa'
  pelo?: 'chao'
  de?: 'centro'
  /** L7f (MOV): o "há metal ali?" (`MoverDaMecanica.metal`): o host recusa a casa sem ficha Polarizada ou Metálica. */
  metal?: true
  /** L7 (MOV): a casa escolhida na mira (o centro da área com "em volta de uma casa"): a do salto e o centro do Vórtice. Tirado pelo host. */
  ponto?: Casa
  /** L7 (MOV): a ficha do centro da área ("em volta de um alvo"): o centro do Vórtice. Tirado pelo host. */
  centroId?: string
}

/** Fase 5: a regeneração por vez ("recupera 20 HP por vez"), no fim da vez de quem tem o selo. */
export interface RegeneraDoSelo {
  recurso: 'hp' | 'sp'
  quanto: number
}

/** Fase 5: o dreno de SP por vez (quem tem o selo perde `quanto`, o dono da técnica ganha `paraQuemUsa`), como as Chamas Celestes. */
export interface DrenaSpDoSelo {
  quanto: number
  paraQuemUsa: number
}

/** O selo como chega no pedido (o sugerido na mira, ou o do mestre). `turnos` null = até tirar. */
export interface SeloPedido {
  nome: string
  turnos: number | null
  /** Tipos de habilidade F2: as linhas "atributo / delta" da mira ou do "Pôr selo...". O host filtra pelo sistema (`seloPedidoValido`). */
  mods?: readonly ModDoSelo[]
}

/**
 * O selo que o golpe guarda para pôr em quem acerta: o do pedido mais o que
 * o HOST tira da técnica (nunca do fio): a natureza pelo Tipo (Buff, Debuff)
 * e o cartaoId.
 */
export interface SeloDoGolpe extends SeloPedido {
  natureza?: NaturezaDoSelo
  cartaoId?: string
  /** F2 (fatia A): o "Queimando N" da mecânica à mão (`mecanicasAMao.ts`), nunca do fio. Construtor C5: também o "tira X por vez" da peça. */
  porVez?: number
  /** Construtor C5: a duração "até o próximo golpe" da peça, nunca do fio. */
  saiNoProximoGolpe?: true
  /** Fase 5: a regra, a regeneração e o dreno do selo montado, nunca do fio. */
  regra?: RegraDoSeloNaBatalha
  regenera?: RegeneraDoSelo
  drenaSp?: DrenaSpDoSelo
  /** Fase C do alcance: o que o selo da peça faz no alcance, nunca do fio. */
  alcance?: MudancaDoAlcance
  /** Fase ED4: o teste do selo; ausente = pega em todo acerto. Só do host, nunca do fio, e não vai para o selo da batalha. */
  pega?: TesteDoSeloNoGolpe
  /** D10 (Diminui atributo): a queda do selo, copiada para o selo da batalha. Só do host, nunca do fio. */
  queda?: QuedaDoSelo
  /** Rework das condições (D1): a regra congelada da condição (`traduzirCondicao`), copiada para o selo da batalha. Só do host, nunca do fio. */
  regras?: RegrasDoSelo
  /** Rework das condições (D7): com quantas pilhas o selo nasce (ausente = 1). Só do host. */
  pilhas?: number
  /** Condições personalizáveis (D6): a força ×N (2 a 5) que a técnica pediu, a levar à tradução (`PedidoDaCondicao.forca`). Ausente = 1. Só do host. */
  forca?: number
  /**
   * Condições personalizáveis (D1, D4): a escolha da técnica, que a store resolve ao pôr (`pedidoComACondicao`): a própria
   * da habilidade, a variação (o ajuste sobre a base de agora) ou "só o nome". Nunca vão para o selo da batalha. Só do host.
   */
  ajuste?: AjusteDaCondicao
  propria?: CondicaoNaHabilidade
  semRegra?: true
  /** Rework das condições: a conta do gatilho que o selo traz (o espelho da condição da ficha, que já contou). Só do host. */
  gatilhoConta?: number
  /** O gatilho de "uma vez" já disparou (o espelho da ficha). Só do host. */
  gatilhoFeito?: true
  /** Rework das condições (D9): o selo nasce da aura do selo com este id. Só do host. */
  daAura?: string
  /** Kit magnético (E4): o selo nasce da pega sem teste da zona com este id. Só do host. */
  daZona?: string
  /** Rework das condições (D1, a peça Marca): os campos da marca, que `criarSelo` copia para o selo da batalha (`SeloDaBatalha.marca` e os três seguintes). Só do host. */
  marca?: true
  marcaVezes?: number
  marcaFica?: true
  marcaDe?: string
  /** Kit magnético (lacuna 6, a Marca da condição): `SeloDaBatalha.marcaVantagem` e `marcaSo`, copiados por `criarSelo`. Só do host. */
  marcaVantagem?: true
  marcaSo?: ValeEmDoGolpe
  /** Kit magnético (lacunas 7 e 8): o personagem que pôs a condição de prazo "na vez de quem pôs" ou de "um alvo por vez" (`SeloDaBatalha.posPor`). Só do host. */
  posPor?: string
}

/**
 * Rework das habilidades (PLANO.md D10, a peça Diminui atributo): como o selo desce com o tempo. Na vez
 * de quem o tem, a partir da `desde`-ésima (0 = já no acerto; 1 = a primeira vez dele depois do golpe),
 * cada `passo` soma no mod do mesmo `alvo` (negativo: perde mais), no máximo `vezes` passos (ausente =
 * a cada vez, enquanto o selo durar), sem passar do `teto` (o total perdido, em módulo; ausente = sem
 * teto). `emPorcento`: os números são % do valor do atributo de quem tem o selo, para baixo. Um acerto
 * novo do mesmo selo só recomeça o tempo (não soma outra queda).
 */
export interface QuedaDoSelo {
  passo: readonly ModDoSelo[]
  desde: number
  teto?: number
  vezes?: number
  emPorcento?: true
}

/**
 * Tipos de habilidade F2 (Buff/Debuff, seções 3.3 e 4c do plano): o que um
 * selo soma enquanto existe. `alvo` = id de atributo do sistema,
 * `ALVO_DO_DANO` (soma no fim da sugestão do golpe) ou `ALVO_DA_REACAO`
 * (modificador inicial da caixa de reação). `delta` com sinal: "perde 15 de
 * Agilidade" = -15.
 */
export interface ModDoSelo {
  alvo: string
  delta: number
}

/** A cor da pílula do selo: buff verde, debuff roxo, passiva dourada, condicao como sempre. */
export type NaturezaDoSelo = 'buff' | 'debuff' | 'passiva' | 'condicao'

/** As naturezas, para o enum fechado do fio. */
export const NATUREZAS_DO_SELO: readonly NaturezaDoSelo[] = ['buff', 'debuff', 'passiva', 'condicao']

/** Um pedaço do bônus como a conta o mostra: "+20 (Fúria)". `nome` = o nome do selo. */
export interface ParteDoBonus {
  nome: string
  delta: number
  /**
   * F2 (fatia A): o selo deixa o alvo em 0 enquanto existe (Cego: Percepção),
   * por cima de qualquer soma, na hora em que o valor é lido
   * (`valorComAsPartes`); `delta` é 0. A conta mostra "→ 0 (Cego)".
   */
  zera?: true
  /** Nº 5 das pendências do rework das condições: o "fica em N" (N ≠ 0) da condição, como o `zera`; `delta` é 0. A conta mostra "→ 5 (Preso)". */
  fica?: number
  /** O "no máximo N" da condição: o valor não passa de N, venha o buff que vier; `delta` é 0. A conta mostra "máx. 30 (Fraco)". */
  teto?: number
  /**
   * O "Vale em" do acumulador (pedido do dono de 28/11/2026): a parte do dano só soma nestes golpes.
   * Ausente = todo golpe. Quem lê por golpe tira as que não valem (`bonusParaOGolpe`, bonusDoGolpe.ts).
   */
  soEm?: SoEmDoBonus
}

/**
 * Em que golpes uma parte do bônus soma: o filtro de golpe (kit magnético, PLANO.md D4), com o "só a técnica
 * dona" já trocado pela técnica (`em: 'tecnicas'`). Calculado na hora de cada lado, nunca lido do fio.
 */
export type SoEmDoBonus = Exclude<ValeEmDoGolpe, { em: 'dona' }>

/**
 * O que os selos de UMA ficha somam agora (`bonusDaBatalha`): alvo do mod →
 * as partes, na ordem em que os selos foram postos. Sem selo com mod = `{}`.
 * O mesmo objeto para o menu, a mira, o painel do NPC e a caixa de reação.
 */
export type BonusDaBatalha = Readonly<Record<string, readonly ParteDoBonus[]>>

/** O alvo do mod que soma no dano sugerido do golpe ("+30 de dano"). */
export const ALVO_DO_DANO = 'dano'
/** O alvo do mod que soma no modificador da reação ("+3 na reação"). */
export const ALVO_DA_REACAO = 'reacao'

/**
 * F3: a ação que Ativar a forma gasta. Conserto das fichas F1 (fatia S4,
 * resposta do Jimboy): quem se transforma ESCOLHE na hora entre Simples,
 * Bônus, Completa ou Livre (não gasta), toda vez; a ficha não fixa.
 */
export type AcaoDaForma = 'simples' | 'completa' | 'bonus' | 'livre'

/** As ações que a pergunta do Ativar oferece, na ordem da tela. */
export const ACOES_DA_FORMA: readonly AcaoDaForma[] = ['simples', 'bonus', 'completa', 'livre']

/** Alvos num golpe. */
export const ALVOS_MAX = 12
/** Armas levadas para uma batalha (teto do fio; o limite da ficha vai até 6). */
export const ARMAS_NA_BATALHA_MAX = 20
/** Golpes esperando reação numa cena (passou: o mais velho vira "Não reagiu", nunca trava o ataque) e no recorte do jogador. */
export const GOLPES_PENDENTES_MAX = 20
/** Contra-ataques guardados numa cena. */
export const CONTRAS_MAX = 20
/** Efeitos guardados por cena: os mais novos. */
export const EFEITOS_GUARDADOS = 50
/** Efeitos numa mensagem `batalha.efeitos`. */
export const EFEITOS_POR_MENSAGEM = 20
/** Dados 3D, E2 (D-2): testes num efeito 'teste' (a zona em 8 fichas cabe numa mesa só). */
export const TESTES_POR_EFEITO_MAX = 8
/** Dados 3D, E2: o nome do atributo no efeito 'teste' (o recorte do jogador corta aqui). */
export const ATRIBUTO_DO_TESTE_MAX = 32
/** Dados 3D, E2: o teto da CD no efeito 'teste' (a da Marca tem até 3 algarismos; a CD por fórmula pode passar). */
export const CD_DO_TESTE_MAX = 9_999
export const CARGA_MAX = 3
/** Livro: Atenção 1, 2 e 3 = 1,5x, 2,0x e 3,5x. */
export const MULTIPLICADOR_DA_CARGA = [1, 1.5, 2, 3.5] as const
export const MULTIPLICADOR_DA_SURPRESA = 1.5
export const MULTIPLICADOR_DO_CRITICO = 1.5
/** A porcentagem do Perfurante: de 1% a 100% do dano vai direto ao HP. */
export const PERFURACAO_MIN = 1
export const PERFURACAO_MAX = 100
/** = `DICE_MODIFIER_LIMIT` (lib/dice.ts). */
export const MODIFICADOR_DA_REACAO_MAX = 99
/** Teto de um dano (no pedido, no efeito e no dano livre). */
export const DANO_MAX = 1_000_000
/** Teto de um custo confirmado na tela. */
export const CUSTO_MAX = 1_000_000
/** Teto do nome do golpe (o da arma ou da habilidade) no fio. */
export const NOME_DO_GOLPE_MAX = 80
/** F3: teto do nome de um selo. */
export const NOME_DO_SELO_MAX = 24
/** F3: teto dos turnos de um selo. */
export const TURNOS_DO_SELO_MAX = 99
/** F3: selos numa ficha (e numa carta no fio). */
export const SELOS_POR_TOKEN_MAX = 8
/** F3: selos numa cena. */
export const SELOS_MAX = 120
/** Tipos de habilidade F2: linhas "atributo / delta" num selo. O delta fica dentro de ±`DANO_MAX`. */
export const MODS_POR_SELO_MAX = 4
/** Tipos de habilidade F2: teto do alvo de um mod no fio (um id de atributo, "dano" ou "reacao"). */
export const ALVO_DO_MOD_MAX = 40
/** Tipos de habilidade F3: teto do id de cartão no recorte (o mesmo do fio, `CARTAO_ID_MAX` de protocoloDaBatalha.ts). */
export const ID_DO_CARTAO_MAX = 128
/** Tipos de habilidade F3: teto de uma chave de `lembradas` ("cartaoId:rodada3"). */
export const CHAVE_DA_LEMBRADA_MAX = 160
/** Tipos de habilidade F3: chaves em `lembradas` por personagem (passou, as mais velhas saem). */
export const LEMBRADAS_MAX = 100
/** Tipos de habilidade F3: lembretes esperando por personagem. */
export const LEMBRETES_MAX = 16
/** Tipos de habilidade F3: passivas ligadas por personagem no recorte. */
export const PASSIVAS_ATIVAS_MAX = 50
/** Tipos de habilidade F4: técnicas evoluídas por personagem numa batalha (e no recorte). */
export const EVOLUIDAS_MAX = 50
/** F3: linhas na prévia da forma (e no efeito). */
export const NUMEROS_DA_FORMA_MAX = 16
/** F3: teto do rótulo e da nota de um número da forma no fio. */
export const ROTULO_DO_NUMERO_MAX = 40
/** F3: teto do nome da forma (o nome do cartão) no fio. */
export const NOME_DA_FORMA_MAX = 80
/** F3: teto de um número da forma no fio (o mesmo do dano). */
export const NUMERO_DA_FORMA_MAX = DANO_MAX

/** O combate de quem ainda não fez nada nesta batalha. */
export function combateVazio(): CombateDoPersonagem {
  return { recargas: {}, usos: {}, overload: false, carga: 0, armas: null }
}

/** A chave da vez para `concentrouEm`. */
export function chaveDaVez(rodada: number, cartaId: string): string {
  return `${rodada}:${cartaId}`
}

/**
 * Tipos de habilidade F2: as partes de um alvo do bônus ("forca", "dano",
 * "reacao"); nenhuma = lista vazia. Só as do próprio objeto: o alvo pode ter
 * vindo do fio, e "constructor" num objeto já existe.
 */
export function partesDoBonus(bonus: BonusDaBatalha | undefined, alvo: string): readonly ParteDoBonus[] {
  return bonus !== undefined && Object.hasOwn(bonus, alvo) ? (bonus[alvo] ?? []) : []
}

/**
 * F2 (fatia A): o valor de um alvo com as partes do bônus somadas. Uma parte
 * que zera (Cego: Percepção) deixa em 0 enquanto o selo existe, venha o buff
 * antes ou depois dele, e o valor volta sozinho quando o selo sai.
 */
export function valorComAsPartes(base: number, partes: readonly ParteDoBonus[]): number {
  if (partes.some((parte) => parte.zera === true)) return 0
  // Nº 5 das pendências do rework: o "fica em N" vence a soma (dois = o menor); o "no máximo N" corta por cima de tudo.
  const ficam = partes.flatMap((parte) => (parte.fica === undefined ? [] : [parte.fica]))
  const valor = ficam.length > 0 ? Math.min(...ficam) : partes.reduce((soma, parte) => soma + parte.delta, base)
  const tetos = partes.flatMap((parte) => (parte.teto === undefined ? [] : [parte.teto]))
  return tetos.length === 0 ? valor : Math.min(valor, ...tetos)
}
