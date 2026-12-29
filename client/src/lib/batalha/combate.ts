import type { VisualNaTela } from '../../regras/visualDoGolpe'
import type { SaidaDaCondicao, TipoDoGolpe } from '../condicoes/modelo'
import type { AoAcertarDoGolpe } from './aoAcertarDoItem'
import type { ValeEmDoGolpe } from './requisitos/modelo'
import type { AutorDaAcao } from './turnos'
import type { FatosDoGolpe } from './valeEm'
import type { MoverDoGolpe, SeloDoGolpe } from './doCombate/selos'
import type { ZonaDoGolpe } from './doCombate/zonas'
export { MUDANCAS_DO_AJUSTE_MAX } from './doCombate/pedidos'
export type { PedidoDePassiva, PedidoDeEvolucao, PedidoDeAlvo, PedidoDeAcao, AjusteDoItem, TipoDoPedidoDeAcao, PedidoDeReacao, MudancaDoAjuste, PedidoDeAjusteNaBatalha, PedidoDoContador } from './doCombate/pedidos'
export { INVOCACOES_PENDENTES_MAX, INVOCADOS_MAX, MEMBROS_DO_BANDO_MAX, NOME_DO_INVOCADO_MAX, BLOCOS_DO_INVOCADO_MAX } from './doCombate/invocacao'
export type { NumerosDoInvocado, PedidoDeInvocacao, InvocacaoPendente, DuracaoNaBatalha, InvocadoNaBatalha } from './doCombate/invocacao'
export { FORMAS_PENDENTES_MAX, AJUDAS_PENDENTES_MAX, AVISO_DA_AJUDA_MS, MODS_DA_DECISAO_MAX, NOME_DA_HABILIDADE_MAX, TEXTO_DA_HABILIDADE_MAX } from './doCombate/pendentes'
export type { FormaPendente, AjudaPendente, AcaoDaAjuda, DecisaoDaForma } from './doCombate/pendentes'
export { NATUREZAS_DO_SELO } from './doCombate/selos'
export type { DePeNoSelo, SeloDaBatalha, RegrasDoSelo, AtaqueDoSelo, CriticoDoSelo, AcoesDaCondicaoNoSelo, DeslocamentoDoSelo, AnulaDoSelo, ValorNoAtributo, DanoDeUmTipo, DanoFixoDoSelo, AuraDoSelo, ContraDoSelo, RegraDoSeloNaBatalha, TesteDoSeloNoGolpe, MoverDoGolpe, RegeneraDoSelo, DrenaSpDoSelo, SeloPedido, SeloDoGolpe, QuedaDoSelo, ModDoSelo, NaturezaDoSelo } from './doCombate/selos'
export type { PegaDaZonaNoGolpe, ZonaDoGolpe, ArmadilhaDaZonaNoGolpe, BloqueioDaZona, ArmadilhaParaJogador, MuralhaDaZona, ZonaDaBatalha } from './doCombate/zonas'

/**
 * COMBATE DA BATALHA ONE PIECE, F2 (seção 2.2 de
 * docs/planos/batalha-one-piece-f2-plano.md, com as respostas Q1 a Q8 do
 * usuário no fim do plano): os tipos do golpe, da reação, do contra-ataque e
 * do estado de combate de cada personagem. Estado da SESSÃO do mestre
 * (`stores/batalhaStore.ts`); ao jogador sai só o recorte de
 * `vistaDoJogador.ts`.
 *
 * Puro: só tipos e constantes.
 *
 * Fachada (Fase 3): os pedidos, a invocação, os pendentes, os selos e as zonas
 * moram em `doCombate/` e saem daqui. Importe de `combate.ts`, como sempre.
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
  /**
   * Quem esta ficha derrubou nesta batalha, na ordem (até `DERRUBADOS_MAX`), só na ficha com técnica que conta
   * (`contaQuemDerruba`). Só o host lê os ids: o jogador recebe a conta (`contarDerrubados`). Ausente = ninguém.
   */
  derrubou?: readonly Derrubado[]
  /** De que posição da lista a conta recomeçou (o requisito com "zera ao usar"). Ausente = do começo. */
  derrubouDesde?: number
}

/** Uma ficha levada a 0: o personagem, e se era invocado (que só conta quando o requisito pede). */
export interface Derrubado {
  quem: string
  invocado?: true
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

/** B34: um trecho do que aconteceu com uma ficha, com a versão de quem não a lê. */
export interface TrechoDaFicha {
  /** Como está no texto que o leva (o `disputa` ou o `reducaoDe` do alvo, a `notaDosRequisitos` do golpe). */
  trecho: string
  /** O que entra no lugar; '' = nada. */
  publico: string
  /** O personagem de quem a ficha é. */
  de: string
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
  /** B34: os trechos do registro que têm outra versão para quem não lê a ficha (`textosDoGolpe`). Ausente = o mesmo texto para todos. */
  segredos?: readonly TrechoDaFicha[]
  /** 29/12/2026: o trecho do `disputa` que conta o choque com cada ficha batida (`LinhaDoRegistro.semVista`). Ausente = não bateu em ninguém. */
  choques?: readonly { trecho: string; tokenId: string }[]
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
  /** B34: os marcados que ficaram fora da área do golpe confirmado: não estão nos `alvos` (o golpe não os pega), e a linha diz quem são. */
  foraDaArea?: readonly string[]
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
  /** B34: os trechos da `notaDosRequisitos` com outra versão para quem não lê a ficha (o teste na zona que o golpe deixou). */
  segredosDaNota?: readonly TrechoDaFicha[]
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

/** A peça "De pé": a resposta de quem caiu a 0. `cartaoId` = a técnica que ele ativa; `null` = "Cair". */
export interface RespostaDaQueda {
  tokenId: string
  cartaoId: string | null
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
  /** `visual` (22/12/2026, item 35): o que voa de quem ataca ao alvo, pronto para tocar. Ausente = o risco de sempre. */
  | { seq: number; tipo: 'golpe'; golpeId: string; atacanteTokenId: string; nome: string; alvos: readonly string[]; surpresa: boolean; overload: boolean; visual?: VisualNaTela }
  | { seq: number; tipo: 'reacao'; golpeId: string | null; tokenId: string; d20: number; modificador: number; total: number }
  | { seq: number; tipo: 'dano'; tokenId: string; valor: number; saida: SaidaDaReacao | 'direto' }
  /** A vida que entrou de verdade na ficha (o "+40" da tela); cura que não coube não vira efeito. */
  | { seq: number; tipo: 'cura'; tokenId: string; valor: number }
  /** F3 (fatia J): o MESTRE desfez uma linha e o Judge ergue a carta. Sem token: vai a todos na cena. */
  | { seq: number; tipo: 'judge'; gesto: 'carta' }
  /**
   * F3 (fatia T): a forma ligou. `imagem` = a da forma, se o dono quis trocar.
   * `numeros` (a prévia: "FOR 160 → 220") só sai a quem é dono ou aliado do
   * token (`efeitosParaJogador`); ausente = só o nome. `dePe` = não é forma: a técnica da queda, sem Transformação, segurou a pessoa.
   */
  | { seq: number; tipo: 'transformacao'; tokenId: string; forma: string; imagem: string | null; numeros?: readonly NumeroDaForma[]; dePe?: true }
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
export type OrigemDoTeste = 'marca' | 'sairDoSelo' | 'fimDaVez' | 'mover' | 'selo' | 'seloNoAcerto' | 'zona' | 'requisito' | 'disputa' | 'anular' | 'dePe' | 'outro'

/** As origens que o fio aceita como estão (as outras viram 'outro'). */
export const ORIGENS_DO_TESTE: readonly OrigemDoTeste[] = ['marca', 'sairDoSelo', 'fimDaVez', 'mover', 'selo', 'seloNoAcerto', 'zona', 'requisito', 'disputa', 'anular', 'dePe', 'outro']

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
  /** O dado que não é d20 (a peça "De pé" deixa escolher): quantos lados `d20` tem. Ausente = d20. */
  lados?: number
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

/** B34: o alvo com mais estes trechos da ficha. Nenhum = o MESMO alvo. */
export function comOsSegredos(alvo: AlvoDoGolpe, trechos: readonly TrechoDaFicha[]): AlvoDoGolpe {
  return trechos.length === 0 ? alvo : { ...alvo, segredos: [...(alvo.segredos ?? []), ...trechos] }
}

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
