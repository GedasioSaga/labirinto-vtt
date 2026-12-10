import type { CHAVE_DO_ALCANCE_DA_FORMA, CHAVE_DO_DANO_DA_FORMA } from '../ajusteDaFicha'
import type { BatalhaState } from '../../stores/batalha/tipos'
import type { PedidoDeAcao, PedidoDeMarca, PedidoDePassiva, PedidoDeReacao, SaidaDaReacao } from '../batalha/combate'
import type { SELOS_COM_REGRA } from '../batalha/condicoes'
import type { EscolhaDaSaida } from '../batalha/condicoesNaVez'
import type { RecursoDaVariavel } from '../batalha/formula'
import type { ComoMarca } from '../batalha/marca'
import type { AlvoDaMecanica, ArmadilhaDaZona, Custo, Efeito, EvolucaoDaMecanica, FormaDoAlvo, JeitoDoMover, LadoDoEfeito, MoverDaMecanica, MultiplicadorExtra, SaltoDoGolpe, Teste, TipoDoGolpe, UsoDaMecanica, ZonaDaMecanica } from '../batalha/mecanica/modelo'
import type { DeQuemDoGatilho, EfeitoDoGatilho, FamiliaDaPeca, ModDaForma, PecaComEnquanto, PecaDevolve, PecaMarca, PecaGatilho, PecaImbuir, PecaInvocacao, PecaLigada, PecaReageComoSempre,PedidoDaCondicaoPosta, PecaTransformacao, PerguntaDaPeca, QuandoOGatilhoDispara, RespostaDaPeca } from '../batalha/mecanica/pecas'
import type { MesaDaBatalha } from '../batalha/mesa'
import type { PerguntaNaHora } from '../batalha/perguntaNaHora'
import type { MantidaAMao, MecanicaAMao, MudancaDaResposta } from '../batalha/mecanicasAMao'
import type { AgarraDaCondicao, BloqueioDaCondicao, ContaDaVez, CriticoDaPecaDaCondicao, FamiliaDaPecaDaCondicao, PecaDaCondicao, TipoDaSaida } from '../condicoes/modelo'
import type { AtaqueDoItem, GatilhoDaCondicao, TipoDoItem } from '../itens/modelo'
import type { PecaDoItem } from '../itens/pecasDoItem'
import type { AcumuladorDaFicha, EtiquetaDoValeEm, Requisito, SubidaDoAcumulador } from '../batalha/requisitos/modelo'
import type { BotaoDoAjuste } from './balanceadorComum'
import type { OpcoesDoRobo } from './opcoesDoRobo'

/**
 * O REGISTRO DE COBERTURA DO ROBÔ (balanceador completo, docs/design/balanceador-completo/PLANO.md §4, B3): o "sempre"
 * do pedido de 29/11 ("sempre que tiver uma mudança ou adição, adicionar no balanceamento"). Uma tabela por eixo do
 * motor, cada uma um `Record` exaustivo da união dele com `satisfies`: tipo novo na união sem linha aqui = erro do tsc
 * do client e do Worker (o robô lê os motivos daqui, e o robô vai embutido no Worker pelo `duelo.ts`).
 *
 * QUEM CRIA MECÂNICA NOVA faz 3 coisas: a linha aqui (como o robô a usa, ou por que pula); se for `robo`, o uso no
 * robô atrás da opção; se pedir opção nova, a chave em `opcoesDoRobo.ts` (e no menu "O que considerar", B4).
 *
 * - `motor`: a regra da batalha aplica sozinha, ninguém decide (já vale no balanceador: a luta é a mesma do app).
 * - `robo`: o robô decide e usa; `opcao` = a chave de `OpcoesDoRobo` que liga isso (`null` = sempre).
 * - `pula`: o robô, ou a mesa do teste, ainda não faz; o `motivo` vai para a tela "O que ficou de fora" (B4).
 *
 * O teste `coberturaDoRobo.test.ts` confere o que o tsc não vê: as listas de execução (as famílias, os bloqueios, as
 * saídas, os tipos, as funções da store) têm linha e nenhuma linha sobra; toda `opcao` existe; todo motivo diz algo.
 * Puro: só tipos de fora, nenhum import de valor (o Worker não ganha nada no pacote).
 */

export type Cobertura =
  | { readonly como: 'motor' }
  | { readonly como: 'robo'; readonly opcao: keyof OpcoesDoRobo | null }
  | { readonly como: 'pula'; readonly motivo: string; readonly opcao?: keyof OpcoesDoRobo }

const MOTOR: Cobertura = { como: 'motor' }
const SEMPRE: Cobertura = { como: 'robo', opcao: null }

function pelaOpcao(opcao: keyof OpcoesDoRobo): Cobertura {
  return { como: 'robo', opcao }
}

function pula(motivo: string): Cobertura {
  return { como: 'pula', motivo }
}

// ─── Os motivos que se repetem (uma coisa, um lugar) ─────────────────────────

/**
 * B7 (a opção `mapa`, o mapa simples: a grade 12 x 8 da Arena, sem paredes): com ela a mesa da luta de teste sabe a casa de
 * cada ficha; o robô anda até o alvo e só golpeia no alcance, a área cai na colocação que pega mais inimigos, e a aura, a
 * zona, o empurrão e o deslocamento movem e pegam pelo motor. Desligada, a luta sem posição de antes. Os casos:
 * `lib/treino/roboDoMapa.test.ts`.
 */
const NO_MAPA = pelaOpcao('mapa')
const TOMAR_DEPOIS_DO_DADO = 'tomar o golpe depois do dado: o robô fica com a melhor saída que o dado deu'
const SO_O_MESTRE_DESISTE = 'cancelar a invocação: o robô nunca desiste da pendência que pediu'
const SEM_TAMANHO = 'tamanho do token: na luta de teste toda ficha ocupa uma casa, o invocado grande também'
const DO_MESTRE = 'ferramenta do mestre na mesa: a luta de teste não tem mestre'
const FORMA_DO_MESTRE = 'desistir da forma pedida: a luta sem mestre a decide com os números de partida'
const SO_DA_AVENTURA = 'batalha salva da aventura: a luta de teste não fica salva no mapa'

// ─── A técnica que o robô deixa de fora pela leitura dela (`motivoDoPulo` em robo.ts) ─────────────

/** Por que o robô nunca manda a técnica na vez, lida a ficha. */
export type PuloDoRobo = 'aMao' | 'custoPerguntado' | 'semAcao' | 'custoQueDerruba' | 'reacaoQueNaoAnula' | 'curaQueNaoDevolve' | 'curaComDano' | 'ajudaComDano' | 'danoIlegivel' | 'semPapel'

export const PULOS_DO_ROBO: Readonly<Record<PuloDoRobo, string>> = {
  aMao: 'marcada À mão: o mestre a resolve na mesa, o robô não a usa',
  custoPerguntado: 'custo perguntado sem valor de partida: a tela começaria vazia, o robô não chuta quanto pagar',
  semAcao: 'sem ação que o robô leia na ficha: ele não sabe quando usar',
  custoQueDerruba: 'o custo em HP derrubaria quem usa',
  reacaoQueNaoAnula: 'reação que não anula o golpe (metade, rolar o d20 na Simples, ou o texto não diz): o robô só usa a que anula, a que devolve o golpe (o Devolve combinável), ou a que vale contra Overload e Surpresa; a Esperta também rola o d20 da técnica quando ele vale mais que o d20 puro',
  curaQueNaoDevolve: 'cura que não devolve vida (só tira condições): o robô usa só a cura que devolve vida',
  curaComDano: 'cura que também dá dano: o robô não sabe se cura ou bate',
  ajudaComDano: 'ajuda com número de dano: o robô usa só a ajuda sem dano',
  danoIlegivel: 'dano que a conta não lê (sem número, ou "Dano da arma" sem arma)',
  semPapel: 'sem dano, cura, Buff nem Debuff: o robô não sabe o que ela faz',
}

// ─── As peças da técnica (`FAMILIAS_DAS_PECAS`, mais o Acumulador do editor) ─────────────────────

export const COBERTURA_DAS_PECAS = {
  /** A 1ª resposta de cada pergunta (`respostasPadrao`); a Esperta (B9) escolhe a de mais dano. */
  pergunta: SEMPRE,
  /** B5: o elemento de mais dano que paga e deixa SP para a técnica mais forte (`respostaDoImbuir`); desligada, "Não". */
  imbuir: pelaOpcao('imbuir'),
  /** Dispara sozinha; o "Ativar" vira lembrete, que o robô responde pelas passivas. */
  gatilho: MOTOR,
  raca: MOTOR,
  /** As partes da forma (o ao ligar, o Escudo, o acaba quando, o ao acabar) em `COBERTURA_DA_FORMA_DA_PECA`; robô: roboDaL10b.test.ts. */
  transformacao: pelaOpcao('formas'),
  status: MOTOR,
  diminui: MOTOR,
  /** Na técnica, marca no acerto (o motor) ou pela 1ª resposta do "Marcar?"; na passiva, o lembrete que o robô responde. */
  marca: pelaOpcao('marca'),
  invocacao: pelaOpcao('invocacao'),
  /**
   * B6: vem com a técnica de reação; com "duas saídas" da peça de antes, o robô defende (a saída que anula) e nunca toma o
   * golpe para devolver. L3: a peça nova (o Devolve combinável) tem as opções em `COBERTURA_DO_DEVOLVE`.
   */
  devolve: pelaOpcao('reacoes'),
  valor: MOTOR,
  resiste: MOTOR,
  /**
   * Migração das habilidades (P5): o selo pelas respostas. O motor monta o selo com as respostas (`seloDaMecanica` pelo cartão,
   * lib/batalha/golpe.ts) e reforça o Atacar com o selo num aliado (`ataqueComOSelo` pelas `chavesDoDono`); o robô manda as
   * respostas de partida (o mínimo de turnos, o 1º atributo) e, na técnica de ajuda, a põe no aliado pela opção do apoio
   * (`ajudas` em robo.ts: o nome do selo em `seloQueFica`, o efeito em `ajudaComEfeito`). Caso: roboDaMigracao.p4p6.test.ts (P5).
   */
  seloPelasRespostas: pelaOpcao('apoio'),
  /**
   * Migração das habilidades (rodada 2, M2): o Liga à mão. A passiva segue o caminho da de texto com os números das peças
   * (`ligadaDoCartao` em lib/batalha/mecanica/leitura.ts, lido por `passivasDe`, `motivoDaPassiva` e `seloDaOpcaoDaPassiva` em
   * lib/batalha/passivas.ts e pelo Ativar e o Aplicar de stores/batalha/passivas.ts); o robô a ativa quando o lembrete bate,
   * pela opção das passivas. As partes em `COBERTURA_DA_LIGADA`. Caso: lib/treino/roboDaMigracao.m2.test.ts.
   */
  ligada: pelaOpcao('passivas'),
  /**
   * Migração das habilidades (rodada 2, M3): o Reage como sempre. A técnica entra na caixa REAÇÃO pelo uso (`usoDeReacao`
   * em lerTipo) e dá as saídas de partida com a marcada da peça (`saidasDaTecnica` em lib/batalha/reacaoComTecnica.ts, por
   * `reageComoSempreDoCartao`); o motor cobra o custo e a recarga (`reagirComTecnica`). O robô reage com ela pela opção das
   * reações com a saída marcada (`saidaDoRobo` em roboDaReacao.ts). As partes em `COBERTURA_DO_REAGE_COMO_SEMPRE`. Caso:
   * lib/treino/roboDaMigracao.m3.test.ts.
   */
  reageComoSempre: pelaOpcao('reacoes'),
  /** Os eventos e o bônus são do motor; o gasto "na hora" vai pela resposta de partida. */
  acumulador: MOTOR,
} satisfies Record<FamiliaDaPeca | 'acumulador', Cobertura>

/**
 * Migração das habilidades (P6): o Imbuir sem ligar vira a pergunta de todo golpe do dono (`emTodoGolpe` da linha, somado e
 * cobrado por `extraDeTodoGolpe` em lib/batalha/golpe.ts). O robô responde "Sim" quando o SP cabe depois do golpe mais forte
 * (`respostaDoImbuir` em roboDosItens.ts, pela opção do Imbuir); desligada, "Não". Caso: roboDaMigracao.p4p6.test.ts (P6).
 */
export const COBERTURA_DO_IMBUIR_DA_PECA = {
  sempre: pelaOpcao('imbuir'),
} satisfies Record<keyof Pick<PecaImbuir, 'sempre'>, Cobertura>

/**
 * L3 do laboratório (o Devolve o golpe combinável): cada opção da peça nova. O caso do robô: roboDaReacao.test.ts, "L3 do
 * laboratório" (o d20 que devolve no golpe forte; "defender e devolver" no lugar de "só defender"); o do motor:
 * lib/batalha/devolveCombinavel.test.ts (a) a (d).
 */
export const COBERTURA_DO_DEVOLVE = {
  /** Quanto volta (N%) e de onde (o golpe inteiro, o que tomou, o que a defesa segurou): o motor conta (`quantoVolta`). */
  porcento: MOTOR,
  de: MOTOR,
  /** Só se desviar ou só se não desviar: o motor lê o d20 (ou a defesa que anula); o robô não usa a saída em que a volta nunca vem. */
  quando: pelaOpcao('reacoes'),
  /** Revida com um golpe: o contra-ataque de hoje; o robô usa o golpe fora da vez pela opção do contra-ataque. */
  revida: pelaOpcao('contraAtaque'),
  /** "Só defender, ou defender e devolver": o robô defende E devolve (no empate da parte que fica, a saída que devolve). */
  escolha: pelaOpcao('reacoes'),
  /**
   * L5f (DEV (a)): a parte em % "com a reação de quem atacou": o host lança o golpe da volta (fora da vez, pela ação
   * guardada) e o robô de quem atacou reage a ele como a qualquer golpe. Casos: devolveCombinavel.test.ts (e) (motor) e
   * roboDaReacao.test.ts "L5f DEV (a)" (robô).
   */
  comReacao: pelaOpcao('reacoes'),
  /**
   * P10 (migração das habilidades): o rebate (a linha `rebate`). O motor joga na saída Contra: quem reage não toma o golpe e o
   * que chegou + a soma volta em quem atacou (`reagirComTecnicaNaCena`, stores/batalha/golpe.ts, a regra lida pelo cartão
   * montado de quem reage, R2); o "perto" monta `porPerto` pelo mapa (`quemRebatePor`). O robô rebate por perto com a
   * técnica montada (B7b, `reacaoPorPerto` em lib/treino/roboDaReacao.ts, com o `mapa` também ligado). Casos:
   * roboDaMigracao.p10p12.test.ts (P10, robô) e stores/batalhaFabrica.migracaoP10P12.test.ts (P10, motor).
   */
  doQueChega: pelaOpcao('reacoes'),
} satisfies Record<Exclude<keyof PecaDevolve, 'tipo' | 'divide' | 'soma'>, Cobertura>

/**
 * Laboratório L4 (SOS): as opções do multiplicador extra. É motor: o host confere o "só se" em cada alvo na hora do golpe
 * e soma o "+N" na base; o robô não decide nada novo (ataca como antes, e o dano sai maior só no alvo que cumpre). O caso
 * do motor: lib/batalha/soSeNoGolpe.test.ts (1); os do robô: lib/treino/roboDoSoSe.test.ts (o "Só se" e o "soma +N").
 */
export const COBERTURA_DO_MULTIPLICADOR_EXTRA = {
  vezes: MOTOR,
  /** Só se (até 3 estados, de quem usa e do alvo, o "pelas costas" incluído): o motor confere cada alvo; a Esperta o pesa (B10h, `leiturasDaEsperta.soSeNoAlvo`). */
  soSe: MOTOR,
  /** Soma +N: o dano a mais, na base antes de multiplicar. */
  soma: MOTOR,
} satisfies Record<Exclude<keyof MultiplicadorExtra, 'nome'>, Cobertura>

/**
 * Laboratório L4 (SOS; achado 3 do auditor do bloco 4): os estados do "Só se" que a luta de teste não sabe. O "pelas
 * costas" (D7 `alvoDeCostas`) lê a frente da ficha no mapa; sem mapa e sem frente, o motor diz "não sei" e o "Só se" não
 * liga (decisão (a) da SOS). B7b do balanceador: com a opção `mapa`, cada ficha começa olhando para o meio da grade e
 * vira para onde anda (`frenteDoPasso`, na mesa em memória), e o motor confere o "pelas costas" pela mesma frente. O caso
 * do robô: lib/treino/roboDoSoSe.test.ts (2), "dobra só nas costas"; o dos outros estados (a vida do alvo): o (1).
 */
export const COBERTURA_DOS_REQUISITOS_DO_SO_SE = {
  alvoDeCostas: NO_MAPA,
} satisfies Partial<Record<Requisito['tipo'], Cobertura>>

/**
 * Laboratório L4 (SOS 1): o "Enquanto" das peças da passiva. É motor: a cada leitura da passiva o host confere o estado
 * de agora do dono (`retratoDoDono`); o robô não decide nada novo (bate como antes, e o número muda sozinho quando a vida
 * cruza o limiar). O Muda atributo na passiva também é motor (soma no dono, sem selo). O caso do robô:
 * lib/treino/roboDoEnquanto.test.ts (o Limiar Sangrento do Brakka, 20 lutas).
 * Bloco 18 (linhas 9 e 9b (e) do laboratório): o retrato do robô (`barradoNoMenu`) e o bônus com que ele escolhe o golpe
 * (`lerACarta`, robo.ts) levam a ordem da batalha, como o `retratoDoDono` do motor: o "Enquanto a técnica X estiver ligada"
 * liga na conta dele também (antes ficava "não sei" e ele escolhia pelo dano sem a passiva). O duelo do site
 * (`tecnicaRecalculada`, duelo.ts) soma o mesmo bônus no dano da técnica antiga. Casos: roboDoEnquanto.test.ts (a Força da
 * Fúria: com a Fúria ligada ele bate com o Golpe da Força, 105) e duelo.enquanto.test.ts (105 e 85).
 */
export const COBERTURA_DO_ENQUANTO_DA_PASSIVA = {
  raca: MOTOR,
  status: MOTOR,
  gatilho: MOTOR,
  resiste: MOTOR,
} satisfies Record<PecaComEnquanto['tipo'], Cobertura>

/**
 * Laboratório L5 (GAT): os gatilhos novos da peça Dispara sozinha. O "ao derrubar" e o "ao esquivar" e o "de quem" são motor:
 * o host vê no rastro do golpe quem derrubou e quem desviou e dispara a passiva de quem escuta (o dono, as criaturas dele,
 * o aliado perto). O "Age fora da vez" do gatilho dá a ação guardada, que o robô usa como o contra-ataque (a opção
 * `contraAtaque`, como o efeito da técnica na L3). O caso do robô: lib/treino/roboDosGatilhos.test.ts.
 * L5c: o "Liga a forma" do "Ao ser atingido (antes do dano)" (a Pele de Pedra: a forma liga dentro do golpe e o mesmo golpe
 * já sai cortado) e o "só a técnica X" que sai na hora (a forma liga; a invocação vira a pendência, que o robô põe no mapa
 * como as dele) são motor: o robô só bate. O caso do robô: lib/treino/roboDosGatilhos.test.ts (o Kael de Pedra).
 * L5e: o "só a técnica X" comum SEM alvo (em quem usa) também sai na hora, pelo golpe fora da vez (a ação guardada que o
 * gatilho dá é gasta na linha logo abaixo); a que pede alvo segue guardada, pela opção do contra-ataque. Motor: o robô só
 * bate. O caso do robô: lib/treino/roboDosGatilhos.test.ts (o Grito de Guerra do Brakka).
 */
export const COBERTURA_DOS_GATILHOS_NOVOS = {
  aoDerrubar: MOTOR,
  aoEsquivar: MOTOR,
  'deQuem:criaturas': MOTOR,
  'deQuem:aliado': MOTOR,
  foraDaVez: pelaOpcao('contraAtaque'),
  'antesDoDano:ligaAForma': MOTOR,
  'naHora:forma': MOTOR,
  'naHora:invocacao': MOTOR,
  'naHora:tecnicaSemAlvo': MOTOR,
  // Mecânica 16 (pedido de 07/12/2026): a condição que o gatilho põe "até tirarem" é motor (o selo nasce sem turnos e o
  // robô a vê como qualquer selo; sai pelo "tira condições" da técnica que a gasta). O caso do robô:
  // lib/treino/roboDoAteTirar.test.ts (em lutas automáticas, a condição atravessa a vez do alvo e sai na técnica que a gasta).
  'condicao:ateTirar': MOTOR,
} satisfies Record<
  Extract<QuandoOGatilhoDispara, 'aoDerrubar' | 'aoEsquivar'> | `deQuem:${DeQuemDoGatilho['tipo']}` | Extract<EfeitoDoGatilho['tipo'], 'foraDaVez'> | 'antesDoDano:ligaAForma' | `naHora:${'forma' | 'invocacao' | 'tecnicaSemAlvo'}` | 'condicao:ateTirar',
  Cobertura
>

/**
 * Laboratório L5 (PIL): quando o gatilho da condição dispara. O "Depois de X turnos" de sempre e o "Ao chegar a N pilhas"
 * (`GatilhoDaCondicao.pilhas`) são motor: o host estoura a condição na hora em que ela junta N pilhas (o acerto, o "em
 * quem usa", o mestre; o fim da vez pega o resto), e o robô só bate. O caso do robô: lib/treino/roboDasPilhas.test.ts
 * (a Toxina Cumulativa da Sombra contra o Bastião). L5d: a pega COM teste da aura e da zona também estoura na hora
 * (`pegaTestada`, no núcleo); a zona só existe com o mapa (a opção `mapa`, B7), e o caso com ela é o "L5d com o mapa da
 * B7" do mesmo arquivo (a Nuvem Tóxica da Sombra; T0, auditor do bloco 8).
 */
export const COBERTURA_DO_GATILHO_DA_CONDICAO = {
  turnos: MOTOR,
  pilhas: MOTOR,
} satisfies Record<'turnos' | keyof Pick<GatilhoDaCondicao, 'pilhas'>, Cobertura>

/**
 * Laboratório L4 (FOR): as variáveis da batalha na fórmula (a vida, a máxima e a que falta, o SP, o máximo e o que falta, e
 * o Escudo, de quem usa e do alvo) e o nível do acumulador pelo nome, mais as bases "pela vida que falta" e "pela vida de
 * quem usa". É motor: a fórmula lê na hora, e o robô, que bate com o golpe mais forte, faz a conta com a ficha de agora.
 * O caso do robô: lib/treino/roboDaFormula.test.ts (a Fúria Crescente do Brakka nas mais usadas); o do motor:
 * lib/batalha/variaveisNaFormula.test.ts.
 */
export const COBERTURA_DAS_VARIAVEIS_DA_FORMULA = {
  hp: MOTOR,
  sp: MOTOR,
  escudo: MOTOR,
  acumulador: MOTOR,
} satisfies Record<RecursoDaVariavel | 'acumulador', Cobertura>

/**
 * Laboratório L4 (FOR, nº 9b): onde as variáveis da batalha (o acumulador pelo nome e o "do alvo") valem além do dano das
 * peças. A cura fecha o "do alvo" alvo a alvo na store; a CD e o custo leem o acumulador de quem usa. O robô passa pela
 * mesma store e pelo mesmo menu: motor. O caso do robô: lib/treino/roboDaCuraPeloAlvo.test.ts (a cura); a CD e o custo pela
 * store: lib/batalha/variaveisNaCuraECd.test.ts (2). "Ficou da 9b-FOR" (a): a CD com "do alvo" fecha alvo a alvo na disputa
 * (`rolarDisputa` recebe a ficha do alvo), pela mesma store: o caso (3) do mesmo arquivo. O custo com "do alvo" segue
 * "precisa do alvo" (decisão do Claude de 30/11: o custo é cobrado uma vez, antes dos alvos).
 */
export const COBERTURA_DE_ONDE_A_FORMULA_LE = {
  dano: MOTOR,
  cura: MOTOR,
  cd: MOTOR,
  cdDoAlvo: MOTOR,
  custo: MOTOR,
} satisfies Record<'dano' | 'cura' | 'cd' | 'cdDoAlvo' | 'custo', Cobertura>

/**
 * Laboratório L4 (EMQ): o lado de cada efeito entre os alvos (o dano, a cura e o tirar condições: só nos inimigos ou só nos
 * aliados) e a cura e o tirar condições também no inimigo. É motor: o host tira o dano do outro lado e a store cura e tira
 * alvo a alvo pelo lado. O robô usa a técnica de golpe que também tira condições do inimigo como golpe (`papelDaTecnica`).
 * O caso do robô: lib/treino/roboDoEmQuem.test.ts (o Choque Térmico da Lyra nas mais usadas); o do motor:
 * lib/batalha/emQuemPorEfeito.test.ts. A área no treino pega quem está nela só com o mapa (B7, `NO_MAPA`); sem ele, um alvo.
 */
export const COBERTURA_DO_LADO_DO_EFEITO = {
  inimigos: MOTOR,
  aliados: MOTOR,
  /**
   * A técnica sem dano que só tira condições do inimigo (o dissipar puro): não é cura de aliado nem golpe. B9b: a Esperta
   * a usa no inimigo de quem ela tira mais condições positivas (nunca em quem perderia uma negativa), pela opção do apoio
   * (`dissipares` em `robo.ts`); a Simples não. O caso: lib/treino/roboEsperto.sobras.test.ts (1).
   */
  dissipaSemDano: pelaOpcao('estrategia'),
  /** Nº 9b: o selo do alvo com lado ("Pega em"); a store filtra em `seloNoAcerto`, o robô passa por ela. Caso: lib/batalha/seloComLado.test.ts (3). */
  seloComLado: MOTOR,
  /**
   * B7c (d): a área que pega todos lê o "em quem" de cada efeito (`aliadoNaAreaDe` em `robo.ts`, `AliadoNaArea` em
   * `movimentoDoRobo.ts`): com o dano só nos inimigos e a cura (ou o tirar, ou o selo) só nos aliados, o aliado dentro conta
   * como ganho e entra nos alvos; o dano ou um efeito sem lado no aliado, a colocação não cai em cima dele. Só com o mapa.
   * Caso: lib/treino/roboDoMapa.test.ts (5) (a Clériga cura o Ferido colado e bate nos 2 inimigos).
   */
  aliadoNaArea: NO_MAPA,
} satisfies Record<LadoDoEfeito | 'dissipaSemDano' | 'seloComLado' | 'aliadoNaArea', Cobertura>

/**
 * As opções de UMA regra de subir do acumulador (kit magnético E2 e laboratório L4 ACU). O "só em" e o teto por rodada
 * são do motor (o host confere o golpe e conta a rodada). L4 (ACU): a pergunta na batalha ("O alvo tem algo magnético?")
 * é respondida por quem usa na mira; o robô não abre a mira e não manda a resposta, então fica com o padrão da pergunta
 * (o mesmo do NPC), que o host aplica. O caso do robô: lib/treino/roboDaPerguntaDoAcumulador.test.ts.
 */
export const COBERTURA_DAS_SUBIDAS_DO_ACUMULADOR = {
  se: MOTOR,
  porRodada: MOTOR,
  pergunta: MOTOR,
} satisfies Record<keyof Pick<SubidaDoAcumulador, 'se' | 'porRodada' | 'pergunta'>, Cobertura>

/**
 * G1 (docs/design/kit-magnetico/PLANO.md §10): o teto da rodada do acumulador inteiro, somando todas as regras de subir. O
 * host conta a rodada (`eventoNosAcumuladores`); o robô não decide nada. Caso: lib/treino/roboDoTetoEDoQuemUsa.test.ts (G1)
 * (a Carga do Brakka sobe ao acertar e ao apanhar e nunca passa do número da rodada).
 */
export const COBERTURA_DO_TETO_DO_ACUMULADOR = {
  sobePorRodada: MOTOR,
} satisfies Record<keyof Pick<AcumuladorDaFicha, 'sobePorRodada'>, Cobertura>

/**
 * Kit magnético D4 e G2 (PLANO.md §10): onde o filtro de golpe procura a etiqueta. `golpe` = a arma, a bala ou o arremesso
 * (sem `etiquetaEm`); `alvo` = a ficha do alvo; `quemUsa` = a ficha de quem usa o golpe (só a subida do acumulador lê). O
 * host monta os fatos do golpe com as três (`fatosNoAlvo`, stores/batalha/nucleo.ts) e confere em `golpeVale`. Caso do
 * `quemUsa`: lib/treino/roboDoTetoEDoQuemUsa.test.ts (G2) (só o Bastião Metálico sobe a Carga do Brakka).
 */
export const COBERTURA_DA_ETIQUETA_DO_FILTRO = {
  golpe: MOTOR,
  alvo: MOTOR,
  quemUsa: MOTOR,
} satisfies Record<NonNullable<EtiquetaDoValeEm['etiquetaEm']> | 'golpe', Cobertura>

// ─── Os efeitos da mecânica ─────────────────────────────────────────────────

export const COBERTURA_DOS_EFEITOS = {
  /** O golpe com selo sempre; o Buff e o Debuff sem dano pela opção `apoio`. */
  selo: SEMPRE,
  cura: pelaOpcao('cura'),
  /**
   * Conferido na B3: a limpeza das peças (`limpezaDasPecas`) lê o "tira condições" como cura de 0, e o robô deixa de
   * fora a cura que não devolve nada. Junto com uma cura, a limpeza vai com ela (o motor tira). B10: a Esperta usa a que
   * só tira condições nos dois lados (a do aliado na L9, o dissipar puro no inimigo na B9b, `ladoDoEfeito.dissipaSemDano`);
   * a Simples, só junto com uma cura. O caso da tela: lib/treino/inventarioDaLuta.b10.test.ts (1).
   * Pedido de 07/12/2026 (a condição gasta pela técnica): o "tira pelo nome" alcança também a condição que o gatilho de
   * uma passiva pôs (`selosQueALimpezaTira`), sai mesmo com o alvo passando no teste, e a técnica que move ou deixa zona
   * não cai na recusa "ninguém ferido" da cura. O motor é o mesmo do robô: a luta de teste gasta igual. O caso:
   * stores/batalhaFabrica.tirarDoGatilho.test.ts (2).
   */
  tirarSelos: pelaOpcao('estrategia'),
  dreno: MOTOR,
  /**
   * B5: a técnica (e o item) de reviver no primeiro aliado caído, antes de tudo na vez (`revives` em robo.ts). L6d (h),
   * decisão do Claude: o caído não reage ao reviver (`reacaoDasPecas`, o alvo caído = 'nunca'), no host, na mira e no
   * robô juntos; o Erguer no inimigo caído pega sempre. O caso: `lib/treino/roboDoControle.test.ts` (LAD, L6d).
   */
  reviver: pelaOpcao('reviver'),
  /** B7: com o mapa, o motor empurra, puxa e leva quem usa pela casa livre (`deslocarToken` da mesa). L7: os jeitos em `COBERTURA_DO_MOVER`. */
  mover: NO_MAPA,
  /** B7: com o mapa, a zona fica no chão e pega quem está nela (o motor, pela casa da mesa). */
  zona: NO_MAPA,
  /**
   * L3 do laboratório (FORA, o "Age fora da vez"): o robô usa a técnica que dá a ação (no colega, a Presa da Mira) e a ação
   * guardada (só o permitido), pela opção do contra-ataque. O caso: lib/treino/roboForaDaVez.test.ts; o do motor:
   * lib/batalha/foraDaVez.test.ts.
   */
  foraDaVez: pelaOpcao('contraAtaque'),
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P4): a técnica montada que sobe a Parte da forma.
   * O motor troca o pedido dela pelo Ativar da Parte seguinte (`subidaDoPedido` em stores/batalha/formas.ts, pelo cartão em
   * `subidaDeParte`, lib/batalha/transformacao.ts); o robô a manda no preparo da vez, pela opção das formas (`formas` em
   * robo.ts), quando o menu não a apaga. Caso: lib/treino/roboDaMigracao.p4p6.test.ts (P4).
   */
  sobeDeParte: pelaOpcao('formas'),
  aMao: pula('efeito à mão: o app só lembra o mestre, e a luta de teste não tem mestre'),
} satisfies Record<Efeito['tipo'], Cobertura>

/**
 * L6g do laboratório (LAD, decisão 17 (a)): o "Entra no bando de quem ergueu" da peça Reviver. O robô usa a mesma store do
 * app: ligado (o padrão), o erguido entra no bando e o robô o joga lá (o caso LAD de `roboDoControle.test.ts`); desligado,
 * joga pela carta própria do lado de quem pôs; com as casas, anda esse número no bando. O caso do desligado:
 * lib/treino/roboDoControle.l6g.test.ts.
 */
export const COBERTURA_DO_REVIVER = {
  bando: SEMPRE,
} satisfies Record<Exclude<keyof Extract<Efeito, { tipo: 'reviver' }>, 'tipo' | 'volta'>, Cobertura>

/**
 * Versão 7 (condições personalizáveis): a condição que o selo põe (a variação, a própria) e o pedido dela. O motor resolve
 * tudo. LC-2 (nº 5, versão 9): o `ajuste` vale também na condição das peças (`CondicaoDaPeca`: Pergunta, Imbuir, Gatilho,
 * Zona, Mover, Invocação ao nascer), pelo mesmo `seloDaCondicao` → `pedidoComACondicao` da luta de teste. O caso de robô:
 * o Envenenado ajustado na Pergunta tira 9 por pilha, o de fábrica 3 (`condicoesDaLCNoTreino.test.ts`). LC-3c (parte 5,
 * versão 9): a `propria` também vale na condição das peças ("+ Criar condição nova"), pelo mesmo caminho; o caso: a
 * Gosma criada na Pergunta tira 9 por pilha (o mesmo arquivo). LC-3c (nº 5 no item): pilhas, força e ajuste também na
 * condição do item; o robô usa o item desde a B5 (a linha `item`, abaixo, com `consumiveis`), e o caso do motor
 * pelos dois caminhos (a ficha e o selo da batalha) está em `stores/batalhaFabrica.condicaoDoItem.test.ts`.
 */
export const COBERTURA_DA_CONDICAO_POSTA = {
  ajuste: MOTOR,
  propria: MOTOR,
  pilhas: MOTOR,
  forca: MOTOR,
  /** LC itens 3 e 4 (30/11): o "só o nome" também não muda o alcance pelo nome nem acende a pastilha do mapa (o Lento não corta o passo). */
  semRegra: MOTOR,
} satisfies Record<keyof PedidoDaCondicaoPosta | keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'ajuste' | 'propria'>, Cobertura>

export const COBERTURA_DOS_USOS = {
  ativa: SEMPRE,
  /** B6 (`roboDaReacao.ts`): no lugar do d20, a que anula o golpe forte e a que vale contra Overload e Surpresa. */
  reacao: pelaOpcao('reacoes'),
  /** Na vez, como ativa; como reação, a mesma escolha da `reacao` (o pedido `tecnica`, abaixo). */
  ativaOuReacao: SEMPRE,
  passiva: pelaOpcao('passivas'),
  /**
   * Conferido na B3 ("Ligar e manter"): entra como ajuda quando o selo dela muda alguma conta (`ajudaComEfeito`); a
   * mantida sem selo (o Imbuir mantido) fica de fora enquanto há golpe. O custo por vez chega como lembrete, que o robô paga.
   */
  manter: pelaOpcao('apoio'),
} satisfies Record<UsoDaMecanica, Cobertura>

export const COBERTURA_DAS_FORMAS = {
  um: SEMPRE,
  /** B5: os N inimigos mais feridos (`alvosDoGolpe`); desligada, só o alvo sugerido. */
  varios: pelaOpcao('variosAlvos'),
  /** B7: com o mapa, a direção, ou o centro na casa (ou na ficha) de um inimigo, que pega mais inimigos (`melhorColocacao`). */
  linha: NO_MAPA,
  quadrado: NO_MAPA,
  raio: NO_MAPA,
  cruz: NO_MAPA,
  leque: NO_MAPA,
} satisfies Record<FormaDoAlvo['tipo'], Cobertura>

/** Como o golpe bate e o que ele causa: a regra de cada tipo é do motor. */
export const COBERTURA_DOS_TIPOS_DO_GOLPE = {
  impacto: MOTOR,
  cortante: MOTOR,
  perfurante: MOTOR,
  queimadura: MOTOR,
  veneno: MOTOR,
  congelamento: MOTOR,
  choque: MOTOR,
  cegueira: MOTOR,
  enfraquecer: MOTOR,
  outro: MOTOR,
} satisfies Record<TipoDoGolpe, Cobertura>

// ─── As condições (`lib/condicoes/modelo.ts`) ──────────────────────────────

export const COBERTURA_DA_CONDICAO = {
  vez: MOTOR,
  atributo: MOTOR,
  /** Cada bloqueio tem a linha dele (`COBERTURA_DOS_BLOQUEIOS`). */
  bloqueio: MOTOR,
  ataque: MOTOR,
  /** B7: com o mapa, o limite de casas da vez já lê o % (`acoesDaVez`), e o robô anda só o que sobra dele. */
  deslocamento: NO_MAPA,
  /**
   * L6 do laboratório (ACO): as Ações na vez somam e tiram nas ações da vez (`acoesDaVez`), e o robô gasta o que a vez tem,
   * como sempre; a técnica de apoio que põe a condição com ações a mais vai num colega (`seloQueApressa` em `robo.ts`, como a
   * guarda). O caso: a Pressa da Inspirar Pressa dá à Rosa 2 Tiros Certeiros na mesma vez (`lib/treino/roboDoControle.test.ts`).
   */
  acoes: SEMPRE,
  /** Agarrão completo (pedidos de 30/11/2026): cada opção tem a linha dela (`COBERTURA_DAS_OPCOES_DO_AGARRA`). */
  agarra: MOTOR,
  /**
   * B9 (b): o motor aplica o dano recebido % (e o de um tipo só) e o "toma 0"; a Esperta (`estrategia`) os lê antes de
   * escolher o golpe (`danoEsperado` em `roboEsperto.ts`): no alvo que anula Cortante, bate com o Impacto. A Simples bate pelo
   * dano cru. O caso: `lib/treino/roboEsperto.test.ts`.
   */
  danoCura: pelaOpcao('estrategia'),
  anula: pelaOpcao('estrategia'),
  gatilho: MOTOR,
  /**
   * LC-3 (o Puxado do kit): a vantagem e o "só em" da Marca da condição criada chegam ao selo posto pela técnica
   * (`seloComACondicao`); o caso: o Orc Puxado reage ao Soco com desvantagem (`stores/batalhaFabrica.kitMagnetico.test.ts`).
   */
  marca: MOTOR,
  /** B7: com o mapa, a aura pega quem entra no raio (o motor, `mudancaDasAuras`, pela casa da mesa). */
  aura: NO_MAPA,
  contra: MOTOR,
  /** Versão 7: a Nota só lembra. */
  nota: pula('nota da condição: só lembra o mestre, nada acontece na luta de teste'),
} satisfies Record<FamiliaDaPecaDaCondicao, Cobertura>

export const COBERTURA_DOS_BLOQUEIOS = {
  perdeVez: MOTOR,
  naoReage: MOTOR,
  reageDesv: MOTOR,
  naoDesvia: MOTOR,
  /** B7: com o mapa, quem não pode se mover fica (`andarDaVez` em robo.ts). */
  naoMove: NO_MAPA,
  naoTecnica: MOTOR,
  soSimples: MOTOR,
  /**
   * O motor recusa o golpe de alvo escolhido; o robô monta todos para um alvo só e perde a vez (B5). LC item 1 (30/11): a
   * técnica com área (a forma em volta de quem usa) pega quem tem, a não ser que a condição desligue (`alvoMas`, abaixo).
   */
  /** B5: o robô troca o alvo recusado pelo próximo inimigo (`podeSerAlvo` em robo.ts); desligada, perde a vez como antes. */
  naoAlvo: pelaOpcao('trocarAlvo'),
  /**
   * L6 do laboratório (PRO, o Provocar forte): o motor recusa o golpe de alvo escolhido em quem não pôs; o robô mira quem
   * pôs pelo alvo sugerido (`alvoSugerido` em lib/batalha/golpe.ts, sem opção) e tira os outros da troca (`podeSerAlvo`). O
   * caso: a Rosa provocada pelo Bastião Provocador não tira vida da Clériga e bate nele (`lib/treino/roboDoControle.test.ts`).
   */
  soMiraQuemPos: SEMPRE,
  /**
   * L6 do laboratório (LAD, o Encantar e o Erguer): quem tem luta do lado de quem pôs (`quemLutaPeloDono` no host; o robô e
   * o fim da luta pelo `ladoNaLutaDaVaga`). O robô encanta o inimigo que mais bate (com a opção `apoio`) e ergue o inimigo
   * caído (com a `reviver`). O caso: a Yume encanta, o Morvath ergue, e o placar das 20 lutas fecha
   * (`lib/treino/roboDoControle.test.ts`). L6c: o lado salta mais de uma vez (`quemDaOLadoNaBatalha`: o invocado do
   * encantado e o encantado por um invocado), o fim do duelo do site e da luta v4 conta pelo lado de agora
   * (`noLadoDeAgora`), e o alvo sugerido lê o lado de agora: no mesmo caso, o antigo colega tira vida do encantado. L6f:
   * o erguido sai da ordem e entra no bando de quem o ergueu (`comErguidosEmDia`, na mesma store que o robô usa); o robô o
   * joga na carta do bando com as técnicas da ficha dele (no mesmo caso, `linhasDoErguido`; cair de novo o devolve à carta).
   * W1b: no duelo do site e na luta v4, a vez e a reação do encantado ou do erguido com carta própria são da conta de quem
   * o pôs (`vagaQueComanda`), e o robô do Judge joga também o que uma ficha dele comanda. O caso: a Rosa encantada pela
   * Yume da conta no robô tem a vez jogada pelo robô (`lib/treino/duelo.w1b.test.ts`).
   */
  lutaPorQuemPos: SEMPRE,
} satisfies Record<BloqueioDaCondicao, Cobertura>

/**
 * As sub-opções da peça Bloqueio (condições personalizáveis, §1 linhas 12 e 13): o "Não desvia" de uma reação só e o
 * "Não pode ser alvo" também na área e na ajuda (`alvoMas`, LC item 1: o host e a mira leem `motivoDoNaoAlvo`). O
 * robô não decide nada: o motor vale na luta de teste como no app. A troca de alvo recusado é a linha `naoAlvo` (B5, feita). O
 * caso de robô do `alvoMas`: na Névoa, a área da Explosão tira dano, e com "a área também não pega" não tira nada
 * (`condicoesDaLCNoTreino.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_BLOQUEIO = {
  desviaTira: MOTOR,
  alvoMas: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'bloqueio' }>, 'tipo' | 'itens'>, Cobertura>

/**
 * L6 do laboratório (PRO, o Provocar leve): a opção nova da peça Ataca com (o filtro `se` é o de sempre, na linha `ataque`).
 * O motor dá a desvantagem só contra quem não é quem pôs (`atacaComNaReacao`); o robô não decide nada. O caso: o teste do
 * motor (`lib/batalha/controleDaL6.test.ts`) e a luta do robô com o leve (`lib/treino/roboDoControle.test.ts`: a Rosa mira a
 * Clériga com desvantagem). O robô não troca de alvo para fugir da desvantagem (decisão do Claude na L6a; fica na L6b).
 */
export const COBERTURA_DAS_OPCOES_DO_ATAQUE = {
  naoQuemPos: MOTOR,
  /**
   * L10 do laboratório (CRI): o crítico do Ataca com ("o alvo crita com o d20 de 1 a N", "o crítico vale xM"; o `faz`
   * 'normal' é o Ataca com só com o crítico). O motor guarda a faixa e o multiplicador na rolagem da reação
   * (`criticoDaReacao`, `rolarReacao`), e o robô rola como sempre: a luta de teste já dá o crítico maior. O caso:
   * `lib/batalha/criticoL10.test.ts` (o motor) e a luta do robô em `lib/treino/roboDaL10.test.ts` (a Sombra marca a garganta).
   */
  critaAte: MOTOR,
  critico: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'ataque' }>, 'tipo' | 'faz' | 'se'>, Cobertura>

/** L10 (CRI): o crítico da peça Marca, no golpe que aproveita a marca. Do motor, como o do Ataca com (acima). */
export const COBERTURA_DO_CRITICO_DA_MARCA = {
  critaAte: MOTOR,
  critico: MOTOR,
} satisfies Record<keyof CriticoDaPecaDaCondicao, Cobertura>

/**
 * L10 do laboratório (PCU): o preço da resposta da Pergunta na hora (+N de SP ou HP, cobrado com a técnica). O host cobra e
 * recusa a que não cabe; a Esperta escolhe a paga de mais dano (`respostasDeMaisDano`). B10b ("Ficou da L10" (e)): a Simples
 * manda a 1ª resposta que cabe (`respostasQueCabem`; antes a 1ª que não cabia era recusada e o robô passava ao próximo
 * golpe), então o preço vale nas duas. O `dano` da resposta (o "+N" em cada alvo): a Esperta o soma no peso do golpe
 * (`golpeNosLutadores`, como o host em `lancarGolpe`); a Simples pesa pelo dano cru. Os casos: `lib/treino/roboDaL10.test.ts`
 * (o Pacto Variável da Lyra; "Ficou da L10" (e1) e (e2)). O `custo` em BALAS (L10e), B10g ("Ficou da B10f" (a)): a técnica que
 * atira com "Dano da Bala" leva a bala no pedido (`balaDaTecnica` em robo.ts, com `consumiveis`) e as duas estratégias contam
 * as balas dela no preço (`respostasDoGolpe`, a mesma conta do host); sem bala, 0, e a resposta de balas fica de fora (nunca
 * a que o host recusa). Caso: `roboDaL10.test.ts` B10g (a Rajada do Vincent com 2 e com 6 no pente da Rosa).
 */
export const COBERTURA_DA_RESPOSTA = {
  custo: SEMPRE,
  dano: pelaOpcao('estrategia'),
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P1): a fórmula que a resposta troca. O host relê o
   * dano da montada com a resposta do pedido (`comODanoDasPecas` em lib/batalha/golpe.ts -> `danoDasPecas` em
   * lib/batalha/leituraDaTecnica.ts, pela `MudancaDaResposta.dano` da linha); o robô lê o dano com a resposta que vai
   * (`danoNoAlvo` em robo.ts) e a Esperta escolhe pela fórmula na pergunta de escolha (`COBERTURA_DA_PERGUNTA_DA_PECA`).
   */
  formula: MOTOR,
  /**
   * P1: a resposta que a forma ligada veta. O host recusa (`motivoDaRespostaVetada` pelo cartão, lib/batalha/golpe.ts) e o
   * robô troca pela 1ª que fica (`perguntasComAsFormas` pelo cartão em robo.ts), nas duas estratégias.
   * Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P1).
   */
  naoValeCom: SEMPRE,
} satisfies Record<keyof Pick<RespostaDaPeca, 'custo' | 'dano' | 'formula' | 'naoValeCom'>, Cobertura>

/**
 * P1 (migração das habilidades): a pergunta da peça marcada "escolha de quem usa" vira a `escolha` da `PerguntaNaHora`
 * (`comAPeca` em lib/batalha/mecanica/leitura.ts): a Esperta pesa a fórmula que a resposta troca (`comAFormulaQueDaMais`
 * em robo.ts); a Simples fica na 1ª. Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P1).
 */
export const COBERTURA_DA_PERGUNTA_DA_PECA = {
  escolha: pelaOpcao('estrategia'),
} satisfies Record<keyof Pick<PerguntaDaPeca, 'escolha'>, Cobertura>

/**
 * P2 (migração das habilidades): o teste da técnica montada. `noAcerto`: o teste rola depois do acerto e decide a condição
 * (`seloDoGolpeNoAcerto` em stores/batalha/selos.ts, pela `disputaNoAcerto` do cartão); com "o alvo reage antes", o alvo
 * reage com o d20 de sempre (`reacaoDasPecas` em lib/batalha/mecanica/leitura.ts) e o robô do alvo reage como a qualquer
 * golpe. `seFalhar`: os turnos das condições negativas de quem falha dobram (`dobraOsDebuffs` da disputa ao usar, em
 * stores/batalha/golpe.ts). Ninguém decide: o motor. Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P2).
 */
export const COBERTURA_DO_TESTE_DA_TECNICA = {
  noAcerto: MOTOR,
  seFalhar: MOTOR,
} satisfies Record<keyof Pick<Extract<Teste, { tipo: 'resistencia' }>, 'noAcerto' | 'seFalhar'>, Cobertura>

/**
 * P3 (migração das habilidades): a técnica sem alvo. Só a mira muda (abre sem ninguém e aceita lançar: `semAlvo` do golpe em
 * components/batalha/dadosDoMenu.ts); o host aceita o pedido de técnica com ou sem alvos (`motivoDosAlvos(ctx, alvos, 0)` em
 * lib/batalha/golpe.ts), então na luta de teste o robô a manda como as outras: a de dano nos alvos que escolhe. Caso:
 * lib/treino/roboDaMigracao.p1p3.test.ts (P3).
 */
export const COBERTURA_DO_SEM_ALVO = {
  semAlvo: MOTOR,
} satisfies Record<keyof Pick<AlvoDaMecanica, 'semAlvo'>, Cobertura>

/**
 * P7 (migração das habilidades): o golpe corpo a corpo sem a raça (a linha `corpoACorpo` com `somaDaRaca: false`). O motor
 * não soma o corpo a corpo da raça (`somaCorpoACorpo` pelo cartão, em lib/batalha/golpe.ts) e o golpe passa nos filtros
 * "só corpo a corpo" (`corpoACorpoDe`, `emTodoGolpeDo` em lib/batalha/mecanicasAMao.ts); o robô o usa como os outros.
 * Caso: lib/treino/roboDaMigracao.p7p9.test.ts (P7).
 */
export const COBERTURA_DO_CORPO_A_CORPO_SEM_RACA = {
  corpoACorpoSemRaca: MOTOR,
} satisfies Record<keyof Pick<AlvoDaMecanica, 'corpoACorpoSemRaca'>, Cobertura>

/**
 * P8 (migração das habilidades): a técnica mantida que dá carga (a linha `mantida.cargaPorVez`). Cada vez mantida soma +1 de
 * Concentração (`manterNaVez` pelo cartão, em lib/batalha/custoPorTurno.ts, chamado no lembrete de stores/batalha/formas.ts) e
 * usar não gasta a guardada (`gastaACarga`); o robô sempre mantém (`respostasDoLembrete`). Caso: roboDaMigracao.p7p9.test.ts (P8).
 */
export const COBERTURA_DA_CARGA_POR_VEZ = {
  cargaPorVez: MOTOR,
} satisfies Record<keyof Pick<Custo, 'cargaPorVez'>, Cobertura>

/**
 * P9 (migração das habilidades): o dreno no fim da vez do selo (a linha `drenoNoFimDaVez`). No fim da vez de quem tem o selo,
 * o motor tira o SP dele, dá o SP a quem pôs e tira a parte do HP máximo de quem pôs (stores/batalha/vez.ts, a regra lida pelo
 * cartão da ficha de quem pôs, R2). Ninguém decide. Caso: roboDaMigracao.p7p9.test.ts (P9).
 */
export const COBERTURA_DO_DRENO_DO_SELO = {
  drenoNoFimDaVez: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'drenoNoFimDaVez'>, Cobertura>

/**
 * P11 (migração das habilidades): o selo da passiva que reforça o dono (a linha `contraOSeloDaPassiva`). Em todo golpe do
 * dono, o motor soma o dano em quem tem o selo que ele pôs na opção principal (`somaContraOSelo` com os cartões do dono, em
 * lib/batalha/golpe.ts, R2). Ninguém decide. Caso: stores/batalhaFabrica.migracaoP10P12.test.ts (P11).
 */
export const COBERTURA_DO_SELO_QUE_REFORCA = {
  danoDoDonoContra: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'danoDoDonoContra'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): o dano dividido com as somas inteiras em cada alvo (a linha `divide`, como a tabela
 * à mão). O motor divide a base antes das somas (`comDanoDividido` e depois `comSomaNoDano`, em lib/batalha/golpe.ts) e não
 * divide de novo nos multiplicadores (`divisaoDasPecas`, `somaInteiraNaDivisao` em lib/batalha/mecanica/leitura.ts); o robô a
 * usa como a outra que divide. Caso: lib/treino/roboDaMigracao.m1.test.ts (a).
 */
export const COBERTURA_DA_SOMA_INTEIRA = {
  somaInteira: MOTOR,
} satisfies Record<keyof Pick<Extract<FormaDoAlvo, { tipo: 'varios' }>, 'somaInteira'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): o nome do selo do efeito, agora também o nome INTEIRO de uma condição de fábrica ou
 * das fichas acima do teto do selo (`nomeDoSeloDoEfeito` em lib/batalha/mecanica/modelo.ts). O motor põe o selo da linha como o
 * da tabela (`seloDaMecanica` em lib/batalha/mecanicasAMao.ts) e as regras saem do catálogo pelo nome (`comportamentoDoSelo` em
 * lib/batalha/condicoes.ts); o robô usa a técnica como as outras. Caso: roboDaMigracao.m1.test.ts (b).
 */
export const COBERTURA_DO_NOME_DO_SELO = {
  nome: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'nome'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): a CD do teste da Marca na passiva. Na resposta "teste" ao "Marcar?", o motor rola
 * d20 + o atributo contra a CD da peça (`marcaDaPassivaMontada` em lib/batalha/marca.ts); o robô tenta o teste primeiro
 * (`RESPOSTAS_DA_MARCA` em robo.ts, a resposta `teste` de `COBERTURA_DAS_RESPOSTAS_DA_MARCA`). Caso: roboDaMigracao.m1.test.ts (c).
 */
export const COBERTURA_DA_CD_DA_MARCA = {
  cd: pelaOpcao('marca'),
} satisfies Record<keyof Pick<PecaMarca, 'cd'>, Cobertura>

/**
 * Rodada 3 (migração das habilidades): a Marca que dura até ser usada. O motor põe a marca sem turnos (`marcaDaPeca` em
 * lib/batalha/mecanica/leitura.ts: o selo do molde sai com `turnos: null`, e `criarMarca` em lib/batalha/marca.ts o cria sem
 * prazo); ela sai no golpe que a aproveita (`acertoNaMarca`). O robô marca e golpeia como sempre. Caso: roboDaMigracao.r3.test.ts.
 */
export const COBERTURA_DA_MARCA_ATE_USADA = {
  ateUsada: MOTOR,
} satisfies Record<keyof Pick<PecaMarca, 'ateUsada'>, Cobertura>

/**
 * P12 (migração das habilidades): a Evolução que pede o selo e a que volta (as linhas `evoluirPede` e
 * `voltaDepoisDoOverload`). O host recusa o Evoluir sem o selo da passiva pedida (`motivoDoEvoluir`, pelo cartão, em
 * lib/batalha/escolhaEEvolucao.ts; o robô não evolui) e, depois da evoluída (Overload) usada, a base sai livre de novo no
 * menu que o robô lê (`motivoDaTecnica` em lib/batalha/acoes.ts, pelo cartão). Casos: stores/batalhaFabrica.migracaoP10P12.test.ts
 * (P12, motor) e roboDaMigracao.p10p12.test.ts (P12, o menu do robô).
 */
export const COBERTURA_DA_EVOLUCAO_DA_PECA = {
  pedeOSeloDe: MOTOR,
  voltaDepoisDoOverload: MOTOR,
} satisfies Record<keyof EvolucaoDaMecanica, Cobertura>

/**
 * B10f ("Ficou da B10e" (b)): a resposta da Pergunta na hora da técnica da TABELA À MÃO (`respostasMudam`). Antes o robô a
 * mandava sem respostas, e o host não refaz a padrão: o "+10" do fogo do Siegfried (`soma`) e a fórmula trocada pela resposta
 * (`dano`, o "vital") nunca valiam. Agora vai como na montada (`respostasDoGolpe` em robo.ts): a Esperta escolhe a de mais
 * `soma` que paga; a Simples manda a 1ª que cabe; a resposta que a forma ligada veta (o fogo com a Ignição) troca pela 1ª
 * que fica. O `dano` vale nas duas, lido com a resposta que vai (`danoNoAlvo`). Escolher pela fórmula só na pergunta de
 * escolha (`COBERTURA_DA_PERGUNTA_DE_ESCOLHA`, abaixo); a de fato ("acertou o ponto vital?") fica como veio. O caso:
 * `lib/treino/roboDaL10.test.ts`, B10f (b1) e (b2).
 */
export const COBERTURA_DA_RESPOSTA_DA_TABELA = {
  soma: pelaOpcao('estrategia'),
  dano: SEMPRE,
} satisfies Record<keyof Pick<MudancaDaResposta, 'soma' | 'dano'>, Cobertura>

/**
 * B10h ("Ficou da B10f" (f), feita no bloco 17): a marca `escolha` da Pergunta na hora (a resposta é escolha de quem usa,
 * como o "Imbuir fogo?", e não fato do golpe). Na Esperta, a resposta que troca a fórmula do dano (`dano` em
 * `respostasMudam`, o fogo do Vagn: "Espírito + 20 + 10") vale pelo dano lido com ela (`comAFormulaQueDaMais` em robo.ts);
 * a forma ligada que veta a resposta (a Ignição) continua vencendo. A Simples segue na 1ª que cabe. O caso:
 * `lib/treino/roboDoFogo.b10h.test.ts`.
 */
export const COBERTURA_DA_PERGUNTA_DE_ESCOLHA = {
  escolha: pelaOpcao('estrategia'),
} satisfies Record<keyof Pick<Extract<PerguntaNaHora, { tipo: 'opcoes' }>, 'escolha'>, Cobertura>

/**
 * B10h ("Ficou da B10f" (g)): a técnica da tabela à mão FORA do golpe (cura, apoio, Debuff, terreno, preparo). Antes só o
 * golpe mandava as respostas; a Bênção da Aira ("Quantos turnos?", "Qual físico?") ia sem elas e o host punha o selo das
 * respostas sem turnos e sem o bônus. Agora toda chamada fora do golpe vai com as padrão menos a vetada (`pedidoForaDoGolpe`
 * em robo.ts), nas duas estratégias. O caso: `lib/treino/roboDaTabelaAMao.b10h.test.ts`.
 */
export const COBERTURA_DA_TABELA_FORA_DO_GOLPE = {
  seloDasRespostas: SEMPRE,
} satisfies Record<keyof Pick<MecanicaAMao, 'seloDasRespostas'>, Cobertura>

/**
 * L10b do laboratório (FRM; "Ficou da L10b" (1), feita na L10e): as partes novas da Transformação. O robô liga a forma pela
 * opção `formas` (`formasNoMenu`) e o motor faz o resto: o "ao ligar" e o "ao acabar" pegam quem está a N casas, então só
 * com o mapa (sem casas, ninguém entra); o Escudo soma e o "acaba quando" desliga pela regra. A forma ligada pelo gatilho
 * (a Pele do Urso, "ao ser atingido") roda o mesmo "ao ligar" pelo motor, sem a opção. Os casos do robô:
 * lib/treino/roboDaL10b.test.ts ((a) o Urso e o Escudo, (b) o Manto que explode ao acabar, (c) a Pele do Urso).
 */
export const COBERTURA_DA_FORMA_DA_PECA = {
  aoLigar: NO_MAPA,
  escudo: pelaOpcao('formas'),
  acabaQuando: pelaOpcao('formas'),
  aoAcabar: NO_MAPA,
  /**
   * Transformações (M1, D1; docs/design/transformacoes/PLANO.md): a Fadiga que tira X% de todos os atributos. O robô liga a
   * forma pela opção `formas` e o motor põe a Fadiga quando ela acaba (`desligarAForma`). O caso: roboDasTransformacoes.test.ts (a).
   */
  fadigaPorcento: pelaOpcao('formas'),
  /**
   * M2b (D1): o máximo de HP e SP cai o mesmo X% pelos turnos da Fadiga (o selo de máximo, `modsDaFadigaNosMaximos`; a ficha o
   * recebe e devolve por `maximosDaFadigaEmDia`), e o atual acima é cortado. O caso: roboDasTransformacoes.test.ts (i).
   */
  fadigaMaximos: pelaOpcao('formas'),
  /** M1 (D12): o Desfazer recusado; o robô Esperto não desfaz a forma travada pelo custo (`formaQueTiraOSpDoGolpe`). O caso: (b). */
  travada: pelaOpcao('formas'),
  /**
   * M2 (D5): sem recurso para a vez, a forma desce e paga a Parte de baixo (`parteQuePaga`, custoPorTurno.ts). O robô responde
   * "Aplicar" ao lembrete do custo da forma ligada pela opção `formas`; o motor desce e cobra. O caso: roboDasTransformacoes.test.ts (c).
   */
  semRecurso: pelaOpcao('formas'),
  /**
   * M3 (D3): o Escudo da forma pelo atributo da ficha (a Resistência da Resiliente). O robô liga a forma pela opção `formas` e
   * o motor lê o atributo ao ligar (`escudoDaFormaAoLigar`); o "acaba quando o Escudo zerar" é o de sempre. O caso: (f).
   */
  escudoDe: pelaOpcao('formas'),
  /**
   * M3 (D6): a forma que liga sozinha. O Salvar mantém a Passiva por baixo (`comAPassivaDaForma`, listaDaFicha.ts) e o motor a
   * dispara pelo gatilho de passiva de sempre, sem a opção `formas`. Os casos: (g) ("Ao ser atingido") e, na M3b-2, (k) (o
   * Despertar pela vida abaixo de 50%: o "Age fora da vez, só a técnica" da forma sai na hora, pelo motor, sem o menu). O
   * golpe fora da vez que deixa a vida abaixo de N% também liga a forma (pendência 28): lib/batalha/transformacao.m3b2.test.ts.
   */
  ligaSozinha: SEMPRE,
  /**
   * M4 (D8): a aura da forma é só aparência (o mapa do mestre e o recorte do jogador, `auraNaTela`); nada muda na conta da
   * luta. O motor a lê da forma ligada (`auraDaFormaLigada`). Os testes: lib/batalha/transformacao.m4.test.ts.
   */
  aura: MOTOR,
  /**
   * M4 (D7): quem controla. Com a forma ligada (pela opção `formas`, ou já ligada), o robô só ataca o mais perto e não apoia
   * ninguém (`lerACarta`, regra pura `alvoDoDescontrolado`). Na luta de teste o "mestre" joga como o "robô": ninguém decide
   * por ele. No controle do robô, o host ainda ataca sozinho no começo da vez (`golpeDoDescontrolado`, vez.ts). O caso: (h).
   */
  controle: pelaOpcao('formas'),
  /** M4 (D7): o aliado só é o mais perto com o mapa; sem o mapa, o descontrolado bate no primeiro do outro lado. O caso: (h). */
  atacaAliados: NO_MAPA,
} satisfies Record<keyof Pick<PecaTransformacao, 'aoLigar' | 'escudo' | 'acabaQuando' | 'aoAcabar' | 'fadigaPorcento' | 'fadigaMaximos' | 'travada' | 'semRecurso' | 'escudoDe' | 'ligaSozinha' | 'aura' | 'controle' | 'atacaAliados'>, Cobertura>

/**
 * Transformações (M2): as ligações que a peça da forma grava nos Requisitos das técnicas (ligacoes.ts; um lugar só: o
 * requisito). A técnica de cópia única do grupo ("Um destes" só com B3 de cada Parte) e a trancada enquanto a forma dura
 * (B3 com "não") são requisitos: o menu do robô (`tecnicasNoMenu`) os lê como lê qualquer requisito, com a forma ligada pela
 * opção `formas`. Casos: ligacoes.test.ts (motor e menu) e roboDasTransformacoes.test.ts (d) (a trancada não sai na vez).
 */
export const COBERTURA_DAS_LIGACOES_DA_FORMA = {
  copiaUnicaNoGrupo: pelaOpcao('formas'),
  trancaEnquantoDura: pelaOpcao('formas'),
} satisfies Record<'copiaUnicaNoGrupo' | 'trancaEnquantoDura', Cobertura>

/**
 * Transformações (M1, D2): como o atributo da forma muda. A soma é a de sempre; o multiplica vai no cartão (`Modificador.vezes`)
 * e a ficha o conta em `atributoComposto`, então o robô o vê ao ligar a forma pela opção `formas`. O caso: transformacao.m1.test.ts (D2).
 * Rodada 2 (motor-5): na Vida e no SP também (o `maximoComposto` conta o `vezes`; a chave 'vida' vira o recurso de vida do
 * sistema no Salvar). O caso de robô: roboDasTransformacoes.test.ts (l), o HP máximo de 900 a 1350.
 */
export const COBERTURA_DO_MOD_DA_FORMA = {
  soma: SEMPRE,
  multiplica: pelaOpcao('formas'),
} satisfies Record<'soma' | NonNullable<ModDaForma['modo']>, Cobertura>

/**
 * Transformações, item 35 (07/12): o que a linha "Muda" da forma aplica no golpe, fora dos atributos e dos recursos. O
 * Dano entra na conta do golpe (`partesDoDanoDaForma` em `comBonusDeDano`, lib/batalha/formula.ts), que o robô lê pela
 * ficha com a forma ligada (a opção `formas` liga). O Alcance soma nas casas acesas da arma e da técnica
 * (`alcanceDaForma` em `mudancasDoAlcanceDeQuemAge`), que só existem no mapa. Casos: roboDasTransformacoes.test.ts (m)
 * Dano +20 e (n) Alcance +2, vistos vermelhos com as duas leituras desligadas. A CA saiu por ordem do dono.
 */
export const COBERTURA_DO_STATUS_DA_FORMA = {
  dano: pelaOpcao('formas'),
  alcance: NO_MAPA,
} satisfies Record<typeof CHAVE_DO_DANO_DA_FORMA | typeof CHAVE_DO_ALCANCE_DA_FORMA, Cobertura>

/**
 * B10b do balanceador (o que o laboratório mandou, "Ficou da L9" do plano do laboratório): as leituras da ficha que a
 * Estratégia Esperta faz antes de escolher o golpe e o preparo. Não são peça nem opção de peça (a regra já as aplica no host);
 * a linha diz se o robô as olha ao escolher.
 */
export type LeituraDaEsperta =
  | 'requisitosNoMenu'
  | 'condicaoComoAStorePoe'
  | 'escudoQueSobra'
  | 'pagaVidaNoUmDestes'
  | 'posturaQueLibera'
  | 'preparoPeloGasto'
  | 'escudoEmQuemOInimigoMira'
  | 'saltoPeloQueRende'
  | 'escudoComoOMotor'
  | 'saltoNaOrdemDasCartas'
  | 'formaQueDaMais'
  | 'desfazFormaPeloCusto'
  | 'gastoNaHoraNoAbate'
  | 'abateNoPrincipal'
  | 'soSeNoAlvo'
  | 'apoioEmSiPeloGasto'

export const COBERTURA_DAS_LEITURAS_DA_ESPERTA = {
  /**
   * L9 (e): o requisito para usar que falta agora (como o menu do jogador o apaga, `barradoNoMenu` em robo.ts): o golpe
   * barrado vai depois dos que saem e não conta no abate. O caso: `roboEsperto.l9.test.ts`, B10b (e).
   */
  requisitosNoMenu: pelaOpcao('estrategia'),
  /**
   * L9 (d): o papel Debuff pelas peças lê a condição como a store a põe (`seloDaPeca` e `pedidoComACondicao` em
   * `soPoeNegativaNoInimigo`): a criada na técnica positiva sem natureza não vira Debuff. O caso: `roboEsperto.l9.test.ts`,
   * B10b (d).
   */
  condicaoComoAStorePoe: pelaOpcao('estrategia'),
  /**
   * L9 (f): a cura pelo recurso Escudo vai no aliado com o Escudo abaixo do que ela dá (`semEscudo` com o `quanto`), não só
   * no de 0 (1 de Escudo contava como "com Escudo"). Quem o inimigo mira de fato: `escudoEmQuemOInimigoMira` (B10e). O caso:
   * `roboEsperto.l9.test.ts`, B10b (f).
   */
  escudoQueSobra: pelaOpcao('estrategia'),
  /**
   * L9 (c), B10c: o "paga vida" dentro de um "Um destes" em que toda opção paga vida soma a menor no custo que derruba
   * (`hpQueATecnicaCusta` em robo.ts); o "% do máximo ao usar" já vinha no custo do menu. Vale nas duas estratégias, como o
   * resto do custo que derruba. O caso: `roboEsperto.l9.test.ts`, (c).
   */
  pagaVidaNoUmDestes: SEMPRE,
  /**
   * L9 (b), B10c: a postura (o golpe no inimigo cujo selo vai em quem usa, `em: 'quemUsa'`, com o nome que o golpe barrado
   * pede) vai na frente dos outros golpes (`comAPosturaNaFrente` em robo.ts). O caso: `roboEsperto.l9.test.ts`, (b).
   */
  posturaQueLibera: pelaOpcao('estrategia'),
  /**
   * L9 (a), B10e: o acumulador do golpe barrado que sobe "a cada N SP gastos" ou "ao gastar a reação": o golpe que sai e
   * gasta o SP que falta (o mais barato; nenhum gasta tudo, o que mais gasta) ou que pede a reação livre vai na frente
   * (`comOGastoNaFrente` e `comAReacaoGastaNaFrente` em robo.ts). As outras subidas (acerta, apanha, esquiva, derruba, começo
   * da vez) não pedem preparo: as de golpe já sobem batendo e as do inimigo não dependem de quem usa. O caso:
   * `roboEsperto.l9.test.ts`, B10e (a).
   */
  preparoPeloGasto: pelaOpcao('estrategia'),
  /**
   * L9 (f), a outra metade, B10e: a cura pelo recurso Escudo vai primeiro em quem o inimigo mira de fato: o que o provocou
   * ("Só mira quem pôs", `primeiroOsMirados` em robo.ts); sem provocação, o mais ferido, que é o alvo que o app sugere ao
   * inimigo. O caso: `roboEsperto.l9.test.ts`, B10e (b).
   */
  escudoEmQuemOInimigoMira: pelaOpcao('estrategia'),
  /**
   * B10e ("Ficou da B10c" (c) e "Ficou da B10-robô" (d)), com o mapa: o 1º alvo pelos saltos (`alvoPelosSaltos`) soma o que
   * os saltos rendem pelo peso da Esperta em cada um (o "toma 0" e o que passa da vida não contam) e, com "quem usa
   * escolhe", pela cadeia que ela manda (`valorDosSaltos` em roboDoTerreno.ts), não pela do motor com o dano cru. O caso:
   * `roboDoMapa.test.ts` (20).
   */
  saltoPeloQueRende: pelaOpcao('estrategia'),
  /**
   * B10f ("Ficou da B10e" (a)): o Escudo de agora como o motor o guarda (`escudoDeAgora` em roboEsperto.ts), o número da
   * ficha sem o limite do máximo: a Barreira soma sem teto (`curaDoRecurso.ts`, regra do motor) e o dano gasta o número
   * inteiro. Vale no "sem Escudo" da Barreira e no que falta para cair do abate. O caso: `roboEsperto.l9.test.ts`, B10f (a).
   * R1 do bloco 15: atrás da opção `escudoAcimaDoMaximo` ("Escudo acima do máximo", ligada por padrão; só a Esperta a lê),
   * para o hash antigo do guarda voltar a passar com ela desligada. O caso desligado: `roboEsperto.l9.test.ts`, B10f (a) R1.
   */
  escudoComoOMotor: pelaOpcao('escudoAcimaDoMaximo'),
  /**
   * B10f ("Ficou da B10e" (c)), com o mapa: no empate de distância, o salto que o motor dá vai no 1º das cartas
   * (`baseDosSaltos` em golpe.ts); o robô conta a cadeia do motor com os inimigos na mesma ordem (`naOrdemDasCartas` em
   * robo.ts), não do mais ferido ao menos. O caso: `roboDoMapa.test.ts` (23).
   */
  saltoNaOrdemDasCartas: pelaOpcao('estrategia'),
  /**
   * B9b (e), B10g-2 ("Ficou da B10f" (c)): a forma que troca a ligada do mesmo grupo sai quando a nova dá mais, pela prévia
   * da tira Transformação (`quantoAFormaDa` em robo.ts, a soma de "de → para"); a Simples segue sem trocar. O caso:
   * `roboDasFormas.b10g.test.ts` (e1).
   */
  formaQueDaMais: pelaOpcao('estrategia'),
  /**
   * B9b (e), B10g-2: a forma ligada cujo custo por turno em SP deixaria sem SP para o golpe (`formaQueTiraOSpDoGolpe` em
   * robo.ts): o lembrete do custo não é pago e a vez a desfaz (ação livre) antes do golpe. O caso: `roboDasFormas.b10g.test.ts` (e3).
   */
  desfazFormaPeloCusto: pelaOpcao('estrategia'),
  /**
   * B9b (f), B10g-2: o acumulador de gasto "na hora" (A4 com `gasta` e `ate`): o dano do golpe soma o que o gasto dá
   * (`danoDoGastoNaHora` em robo.ts, a conta do host, nas duas estratégias); a Esperta manda o teto só quando ele derruba o
   * principal e, senão, gasta o mínimo e guarda a carga (`gastoGuardado`). O caso: `roboDoAcumulador.b10g.test.ts` (f1) e (f2).
   */
  gastoNaHoraNoAbate: pelaOpcao('estrategia'),
  /**
   * B9b (j), B10g-2: o golpe de "vários (até N)" derruba pelo que chega no principal (`noPrincipal` em robo.ts), não pela
   * soma dos alvos; no abate, o que mais tira do principal vai primeiro (`pelaQuedaNoPrincipal`). O caso:
   * `roboDoAbate.b10g.test.ts` (j).
   */
  abateNoPrincipal: pelaOpcao('estrategia'),
  /**
   * B10h (B9b (j), a 2ª metade): o "Só se" (L4) de cada extra conferido em cada alvo no dano esperado (`soSeDoGolpe` e
   * `comOSoSe` em robo.ts, o retrato dos requisitos com aquele alvo só, como o host). O "pelas costas" fica de fora da conta
   * (a vista do mapa não tem a frente); o host o aplica. O caso: `roboDoSoSe.b10h.test.ts`.
   */
  soSeNoAlvo: pelaOpcao('estrategia'),
  /**
   * B10h ("Ficou da B10f" (e)): o acumulador que sobe ao gastar SP ou a reação, sem golpe que os gaste: a técnica de apoio
   * "em si" que os gasta prepara (`gastoEmSiQuePrepara` em robo.ts; a de ação que custa o golpe, só na vez de preparo). O
   * caso: `roboDoPreparo.b10h.test.ts` (a Meditação de 30 de SP sobe a Fúria e solta o Golpe Final).
   */
  apoioEmSiPeloGasto: pelaOpcao('estrategia'),
} satisfies Record<LeituraDaEsperta, Cobertura>

/**
 * L3 do laboratório (GUA): a guarda da peça Dano e cura (os números de sempre estão em `danoCura`, acima). O motor manda a
 * parte do dano para quem pôs; o robô põe a condição com a guarda num colega, nunca nele (`ajudas` em `robo.ts`), pela opção
 * `apoio`. O caso: o Bastião guarda a Clériga contra 2 Marinheiros (`lib/treino/roboDaGuarda.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_DANO_CURA = {
  guarda: pelaOpcao('apoio'),
  /**
   * Pedido de 30/11/2026: as linhas em número (recebe +10 por golpe; causa −5; cura +8; recupera 6 por golpe que acerta).
   * O motor soma depois das % no golpe e na cura; o robô não decide nada. O caso: o Juggernaut com o Abraço Armado que põe
   * "recebe +10" (`lib/treino/roboDoAgarraoCompleto.test.ts`).
   */
  emNumero: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'danoCura' }>, 'tipo' | 'recV' | 'recTipo' | 'cauV' | 'curaV' | 'cddV'>, Cobertura>

/**
 * Agarrão completo (pedido de 30/11/2026, parte 1): como o Efeito na vez conta. O `atributo` (o atributo de QUEM PÔS vezes
 * N, "tira a Força de quem agarrou") vira número quando a condição pega (`vezEmNumeros`): o motor tira na vez de quem tem,
 * na luta de teste como no app. O caso: o Abraço Armado do Juggernaut (Força 40) tira 40 do Goblin por vez
 * (`lib/treino/roboDoAgarraoCompleto.test.ts`).
 */
export const COBERTURA_DAS_CONTAS_DA_VEZ = {
  fixo: MOTOR,
  pctMax: MOTOR,
  pctAtual: MOTOR,
  atributo: MOTOR,
} satisfies Record<ContaDaVez, Cobertura>

/**
 * Agarrão completo (pedidos de 30/11/2026, partes 2, 4 e 5): o laço com quem pôs. O motor põe o "Segurando" em quem pôs e
 * tira o par junto (`agarroesEmDia`, na gravação da cena), e solta quando quem pôs cai ou toma o dano forte num golpe só
 * (`soltosPeloDano`, no golpe): na luta de teste como no app, o robô não decide nada. Os casos: o Juggernaut agarra, toma o
 * golpe forte do aliado do Goblin e solta; e, com o "solta ao cair", cai e o agarrado sai (`lib/treino/roboDoAgarraoLigado.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_AGARRA = {
  segura: MOTOR,
  /** B7b (sobra 7 da AGR): com o mapa, quem segura e anda leva o agarrado junto (`arrastarJunto` em lutaAutomatica.ts; o caso: roboDoMapa.test.ts (3)). */
  arrasta: NO_MAPA,
  soltaAoCair: MOTOR,
  soltaComDano: MOTOR,
} satisfies Record<keyof AgarraDaCondicao, Cobertura>

/**
 * Agarrão completo (parte 3): o teste resistido das saídas por teste (`contra`: a Força de quem tem contra a Força de quem
 * pôs). O motor rola os dois lados no "Tentar sair" e no teste do fim da vez; o robô tenta sair como sempre. O caso: o
 * Goblin robô sai do Agarrado pela Força contra a Força (`lib/treino/roboDoAgarraoLigado.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DA_SAIDA = {
  contra: MOTOR,
} satisfies Record<'contra', Cobertura>

export const COBERTURA_DAS_SAIDAS = {
  /** O d20 do fim da vez. */
  teste: MOTOR,
  /** O "Tentar sair": o robô sempre tenta (o motor paga se puder, senão rola). */
  pagar: SEMPRE,
  cura: MOTOR,
  dano: MOTOR,
  agir: MOTOR,
} satisfies Record<TipoDaSaida, Cobertura>

/**
 * Bug do dono (30/11/2026): na saída "pagar OU teste" quem sai pela tela escolhe ("Pagar 25 SP" ou o teste; o host
 * confere). O robô não manda escolha: o motor paga quando ele tem o recurso e rola quando não tem. O caso: o Agarrado
 * do Abraço que o robô preso paga para sair (`lib/treino/roboDoAgarrao.test.ts`).
 */
export const COBERTURA_DAS_ESCOLHAS_DA_SAIDA = {
  pagar: SEMPRE,
  teste: SEMPRE,
} satisfies Record<EscolhaDaSaida, Cobertura>

/**
 * Bug do dono (30/11/2026): as opções da técnica mantida (`MantidaAMao`). O "para quando a condição sair do alvo" é do
 * motor: a mantida para sozinha no começo da vez do dono (o robô nem vê o lembrete); o Parar dela tira a condição do
 * alvo. O caso: o Abraço que para depois que o Goblin robô paga para sair (`lib/treino/roboDoAgarrao.test.ts`).
 */
export const COBERTURA_DA_MANTIDA = {
  /** O lembrete "Manter / Parar": o robô sempre mantém (`respostasDoLembrete`); sem o recurso, o motor para. */
  custoPorVez: SEMPRE,
  /** O Campo: cada vez mantida dá +1 de Concentração (o motor). */
  cargaPorVez: MOTOR,
  paraComACondicao: MOTOR,
  /**
   * Pedido do dono (30/11/2026): a espera do Tempo que começa ao usar (o motor marca a recarga no uso e o Parar não a
   * recomeça). O caso: o Abraço com "ao usar" volta antes que o de "quando parar" (`lib/treino/roboDoAgarraoLigado.test.ts`).
   */
  esperaAoUsar: MOTOR,
} satisfies Record<keyof MantidaAMao, Cobertura>

/** As de fábrica com regra pelo nome (`SELOS_COM_REGRA`): o motor aplica. */
export const COBERTURA_DOS_SELOS_COM_REGRA = {
  Atordoado: MOTOR,
  Paralisado: MOTOR,
  Aéreo: MOTOR,
  Cego: MOTOR,
  Marcado: MOTOR,
  Sangrando: MOTOR,
  Queimando: MOTOR,
  'Cura reduzida': MOTOR,
  Envenenado: MOTOR,
  /** O "só ação simples" é do motor; o deslocamento dele, a linha `deslocamento` acima. */
  Lento: MOTOR,
  Confuso: MOTOR,
} satisfies Record<(typeof SELOS_COM_REGRA)[number], Cobertura>

// ─── Itens e armas ──────────────────────────────────────────────────────────

export const COBERTURA_DOS_ITENS = {
  corpo: SEMPRE,
  fogo: SEMPRE,
  /** O "Alvos" do tiro e o do golpe (28/11/2026) são teto: o Atacar do robô acerta 1, dentro de qualquer teto. */
  hibrida: SEMPRE,
  /** B5: a bala de mais dano que a mochila tem (`melhorBala` em roboDosItens.ts); a escolha está em `COBERTURA_DAS_ESCOLHAS_DA_MIRA`. */
  municao: pelaOpcao('consumiveis'),
  arremesso: SEMPRE,
  /**
   * B5 (`roboDosItens.ts`): o de cura no lugar da técnica de cura que falta, o de dano como golpe, o de condição sem dano
   * como o Debuff, o de reviver no aliado caído. O caso: lib/treino/roboDosItens.test.ts (a Poção abaixo de 60%).
   */
  consumivel: pelaOpcao('consumiveis'),
  /** O bônus de CA, Escudo e atributo vale sozinho. */
  equipamento: MOTOR,
  /** Só narra: nada a decidir. */
  outros: MOTOR,
} satisfies Record<TipoDoItem, Cobertura>

/** As peças do "Ao acertar" da arma e do "Ao usar" do consumível (o robô usa com `consumiveis`): quem aplica é o motor. */
export const COBERTURA_DAS_PECAS_DO_ITEM = {
  condicao: MOTOR,
  dano: MOTOR,
  curar: MOTOR,
  tirar: MOTOR,
  empurrar: NO_MAPA,
  status: MOTOR,
  diminui: MOTOR,
} satisfies Record<PecaDoItem['tipo'], Cobertura>

/**
 * Etapa Armas (migração das habilidades, rodada 2): os dois campos novos do ataque do item. `usosPorCombate`: o host recusa o
 * Atacar com a arma depois de N nesta batalha (`motivoDosUsosDaArma` em lib/batalha/leituraDaFicha.ts, lido por `podeAgir`; o
 * uso conta em `combate.usos` da arma em `lancarGolpe`, lib/batalha/golpe.ts); o robô deixa a arma esgotada de fora
 * (`armasUtilizaveis` em robo.ts) e segue com outra, ou a mão nua. Caso: lib/treino/roboDaMigracao.armas.test.ts. `furtivo`:
 * o motor multiplica o dano em cada alvo com Surpresa (`furtivoNoAtacar` em lib/batalha/golpe.ts; o caso do motor:
 * stores/batalhaFabrica.armasDaMigracao.test.ts), mas o robô nunca marca Surpresa no Atacar (`surpresa: false` em robo.ts).
 */
export const COBERTURA_DO_ATAQUE_DO_ITEM = {
  usosPorCombate: SEMPRE,
  furtivo: pula('golpe furtivo da arma: vale só no Atacar com Surpresa, e o robô não marca Surpresa na mira (só a Aparência Inofensiva a dá; aí o motor multiplica)'),
  // Rodada 3 (migração das habilidades): o Atacar de dano 0 com a opção deixa o alvo reagir (`reageSemDanoNoAtacar` em
  // lib/batalha/golpe.ts, a reação 'sempre'); o robô reage a ele como a todo golpe. Caso: lib/treino/roboDaMigracao.r3armas.test.ts.
  reageSemDano: SEMPRE,
} satisfies Record<keyof Pick<AtaqueDoItem, 'usosPorCombate' | 'furtivo' | 'reageSemDano'>, Cobertura>

/**
 * M2 (migração das habilidades, rodada 2): as partes do Liga à mão. O lembrete (rodada N, vida abaixo de N%) o robô responde
 * com o Ativar pela opção das passivas (`respostasDoLembrete` e `ativarPassiva` em robo.ts; casos (a) e (b) de
 * roboDaMigracao.m2.test.ts); o "a cada vez" é o lembrete por turno que o robô sempre aplica (soma no mesmo selo; caso (a));
 * as opções do Ativar o robô não escolhe: `ativarPassiva` manda sempre a principal.
 */
export const COBERTURA_DA_LIGADA = {
  lembra: pelaOpcao('passivas'),
  aCadaVez: SEMPRE,
  opcoes: pula('opção do Ativar da passiva: o robô ativa sempre a principal (ativarPassiva em robo.ts não manda a opção); escolher a opção é de quem joga'),
} satisfies Record<keyof Omit<PecaLigada, 'tipo'>, Cobertura>

/**
 * M3 (migração das habilidades, rodada 2): as partes do Reage como sempre. A saída marcada é a que o robô usa, pela opção
 * das reações (`saidaDoRobo` em roboDaReacao.ts lê a marcada de `saidasDaTecnica`): a que anula sai no golpe forte, como a
 * técnica de texto que diz "esquiva" (caso (a) de roboDaMigracao.m3.test.ts); sem marcada, o d20 de sempre (caso (b)).
 */
export const COBERTURA_DO_REAGE_COMO_SEMPRE = {
  sugerida: pelaOpcao('reacoes'),
} satisfies Record<keyof Omit<PecaReageComoSempre, 'tipo'>, Cobertura>

/**
 * B5: as escolhas da mira que o robô faz no lugar de quem joga: a bala do tiro (a de mais dano que a mochila tem), o
 * Atacar com a arma montada (pelo dano das peças) e o custo que a tela perguntaria (o valor de partida dela). Os casos:
 * lib/treino/roboDosItens.test.ts.
 */
export const COBERTURA_DAS_ESCOLHAS_DA_MIRA = {
  bala: pelaOpcao('consumiveis'),
  armaMontada: pelaOpcao('armaMontada'),
  custoPerguntado: pelaOpcao('custoPerguntado'),
} satisfies Record<'bala' | 'armaMontada' | 'custoPerguntado', Cobertura>

// ─── Os pedidos à batalha ───────────────────────────────────────────────────

export const COBERTURA_DOS_PEDIDOS = {
  atacar: SEMPRE,
  habilidade: SEMPRE,
  concentrar: pelaOpcao('concentrar'),
  /**
   * B6: gasta o contra-ataque guardado que nenhum golpe usou (`contraDoRobo`). B7b: com o mapa, anda de verdade até onde
   * um golpe alcança quem atacou (`andarDoContra` em robo.ts; o caso: roboDoMapa.test.ts (4)). Sem o mapa, só gasta.
   */
  mover: NO_MAPA,
  /** B9b (e), B10g-2: a troca no grupo só na Esperta (`formaQueDaMais`); a forma do mestre só com os números de partida (`decidirForma`). */
  transformar: pelaOpcao('formas'),
  /** B9b (e), B10g-2: só a Esperta, quando o custo por turno da forma tiraria o SP do golpe (`desfazFormaPeloCusto`, acima). */
  destransformar: pelaOpcao('formas'),
  /**
   * LC-3 (nº 15): o "Ao acertar" do item lê a condição criada pelo catálogo da mesa (`catalogoDeCondicoes`), como a
   * técnica. B5: o robô usa o item (`pedidoDoItem`, opção `consumiveis`); a condição do acerto vem do mesmo
   * `pedidoComACondicao`, com as pilhas, a força e o ajuste. O caso: lib/treino/roboDosItens.test.ts.
   */
  item: pelaOpcao('consumiveis'),
  rolar: SEMPRE,
  rerolar: pula('rerolar com Ponto Saga: o robô não gasta Ponto Saga'),
  /** A melhor saída que o dado liberou (esquiva, metade, cheio); o contra-ataque, só com a opção `contraAtaque` (B6). */
  escolher: SEMPRE,
  /** A vaga "Fica parado", e o golpe de Overload ou Surpresa. */
  naoReagir: SEMPRE,
  passar: pula(TOMAR_DEPOIS_DO_DADO),
  /**
   * B6: a técnica de reação antes do d20 (`tecnicaDaReacao`, a escolha única). B7b: o "reagir por perto" (`por`, o Aplauso
   * da May no lugar do aliado) também, só com o mapa ligado junto (o "perto" vem da casa; o caso: roboDaReacao.test.ts (4)).
   * B9b, só a Esperta: a técnica que rola o d20 dela sai quando o dano esperado com o modificador da ficha é menor que o do
   * d20 puro (`rolarValeMais`), e a técnica de SP não sai quando tiraria o SP do golpe que derruba alguém na próxima vez
   * (`spLivreDaVaga` em robo.ts). Os casos: lib/treino/roboEsperto.sobras.test.ts (2) e (3).
   */
  tecnica: pelaOpcao('reacoes'),
  semDano: pula('passar sem dano: é decisão do mestre na mesa, a luta de teste não tem mestre'),
  /** O "Ativar" da passiva pronta; o lembrete, abaixo. */
  passiva: pelaOpcao('passivas'),
  /** A Preparação e o "Ativar" pela opção `passivas`; o "a cada turno" e o "Tentar sair" sempre. */
  lembrete: SEMPRE,
  /** O conserto da B3: a luta automática também responde (como, abaixo em `COBERTURA_DAS_RESPOSTAS_DA_MARCA`). */
  marcar: pelaOpcao('marca'),
} satisfies Record<PedidoDeAcao['tipo'] | PedidoDeReacao['tipo'] | PedidoDePassiva['tipo'] | PedidoDeMarca['tipo'], Cobertura>

/**
 * L2 (laboratório §3.1): cada opção da peça Invocação. A opção `invocacao` liga a invocação inteira (`COBERTURA_DAS_PECAS`);
 * aqui, o que o robô decide (o Ultra primeiro, o desvio sozinho; a concentração e a carga que a opção pede, ele concentra
 * até ela, `concentrarParaInvocar`) e o que o motor faz sozinho quando ele invoca. Do outro lado, o robô bate no invocado
 * inimigo que cai em até 2 golpes (`invocadoQueCaiLogo`, em `robo.ts`): o invocado cai e o dono invoca de novo.
 */
export const COBERTURA_DA_INVOCACAO = {
  nome: MOTOR,
  vida: MOTOR,
  dano: MOTOR,
  casas: pula('casas da invocação: o robô põe o invocado na casa livre mais perto do dono, sem medir as casas da peça'),
  max: MOTOR,
  concentracao: pelaOpcao('invocacao'),
  ultra: pelaOpcao('invocacao'),
  carga: pelaOpcao('invocacao'),
  imagem: MOTOR,
  tamanho: pula(SEM_TAMANHO),
  porUso: MOTOR,
  gastaCarga: MOTOR,
  reage: pelaOpcao('invocacao'),
  aoNascer: MOTOR,
  someComODono: MOTOR,
  ultraForca: MOTOR,
  ultraNome: MOTOR,
  ultraImagem: MOTOR,
  ultraTamanho: pula(SEM_TAMANHO),
  ultraTiraComuns: MOTOR,
  ultraGastaCarga: MOTOR,
  /**
   * O molde nasce no Colocar do motor (`moldeDaPendencia`). A cópia de quem invoca vale na luta de teste; G1: o NPC do
   * bestiário também, porque a montagem leva junto, sem vaga, o NPC que uma peça cita (`comOsMoldesDoBestiario`). O
   * desvio com o atributo do molde (`reage.atributo`) sai da ficha do molde no Colocar, e o robô reage com ele.
   */
  molde: pelaOpcao('invocacao'),
  /** As técnicas que ficam no invocado; o robô do bando as usa pelo menu do membro (`golpesDoBando`, `golpesDoRobo`). */
  tecnicas: pelaOpcao('invocacao'),
  /** Sem mestre nem jogador, o robô joga o bando do lado do dono, quem quer que comande (§3.2). */
  comanda: pelaOpcao('invocacao'),
  /** O Colocar do robô já é a casa livre mais perto do dono (`casaParaOInvocado`): o "colado" de sempre na luta de teste. */
  nasce: pelaOpcao('invocacao'),
  /**
   * O motor tira o invocado no começo da vez do dono (N vezes) e quando a técnica mantida para (enquanto ligada). M3 (D4):
   * "enquanto a forma" sai quando a forma desliga (`desligarAForma` tira todos; `tempoDoInvocadoAcabou` é a rede de segurança).
   */
  dura: MOTOR,
  /**
   * Transformações (M3, D4): cada ataque do dono com a forma ligada chama um (até o máximo); o motor cria a pendência no golpe
   * (`chamarInvocadoPeloAtaque`) e o robô a põe no mapa pela opção `formas` (só as "enquanto a forma"); a mesa do treino só
   * cria invocado com a opção `invocacao`. O caso: roboDasTransformacoes.test.ts (e), A Caçada com 3 Lobos.
   */
  porAtaque: pelaOpcao('invocacao'),
  /**
   * Transformações (M3b, D4): o Golpe da ficha temporária nasce no 1º dano (o Colocar do motor) e o 1º golpe dele o troca
   * para o `dano` (`primeiroGolpeDoInvocado`, no fim do golpe). O robô do bando usa o Golpe da ficha, então o número muda
   * sozinho; a mesa do treino só cria invocado com a opção `invocacao`. O caso: roboDasTransformacoes.test.ts (j).
   */
  primeiroDano: pelaOpcao('invocacao'),
} satisfies Record<Exclude<keyof PecaInvocacao, 'tipo'>, Cobertura>

/** As respostas ao "Marcar o alvo?" (`COMO_MARCA`), na ordem em que o robô tenta (`RESPOSTAS_DA_MARCA` em robo.ts). */
export const COBERTURA_DAS_RESPOSTAS_DA_MARCA = {
  /** O d20 do motor contra a CD da passiva. */
  teste: pelaOpcao('marca'),
  /** O "Marcar" da passiva sem custo, e o teste sem CD (o "rolei fora"), que o robô dá por passado: o teto de cima. */
  passou: pelaOpcao('marca'),
  sp: pelaOpcao('marca'),
  falhou: pula('teste rolado fora que falhou: sem CD o robô dá o teste por passado (desligue a marca para ver a passiva sem ela)'),
  /** Quando nada vale (SP curto, alvo já marcado), e sempre com a opção `marca` desligada. */
  agoraNao: SEMPRE,
} satisfies Record<ComoMarca, Cobertura>

/** B6: as saídas da reação (`SaidaDaReacao`): a que o robô escolhe depois do d20 (`escolher`) e as que o motor dá sozinho. */
export const COBERTURA_DAS_SAIDAS_DA_REACAO = {
  /** O 1 natural: o motor manda, nenhuma saída o tira. */
  critico: MOTOR,
  cheio: SEMPRE,
  metade: SEMPRE,
  esquiva: SEMPRE,
  /** Com o 20: quando o melhor golpe dele vale mais que a metade do dano que a esquiva evitaria (`contraVale`), e o guardado vira golpe. */
  contra: pelaOpcao('contraAtaque'),
  /** O "Fica parado" (a vaga do Judge), e o golpe de Overload ou Surpresa sem técnica que valha contra ele. */
  naoReagiu: SEMPRE,
  passou: pula(TOMAR_DEPOIS_DO_DADO),
  /** O golpe que não deixa reagir (o Buff, o de Overload contra quem não tem a técnica, o reviver no caído, L6d): o motor resolve. */
  semReacao: MOTOR,
} satisfies Record<SaidaDaReacao, Cobertura>

// ─── As funções da store da batalha e as capacidades da mesa ────────────────

/**
 * B7c: para onde o robô anda na vez, com o mapa (`vezDoRobo` em robo.ts). Até o inimigo (B7a, `andarDaVez`; caso (1) do
 * roboDoMapa.test.ts); até o aliado do apoio (B7c (b), `andarDoApoio`: o reviver, a cura e a ajuda de alvo escolhido
 * que alcança andando nesta vez vêm antes do inimigo; caso (6)); perto do colega que a Guarda dele protege (B7c (b2),
 * `guardadosDaVez`: a Guarda de 1 casa só vale colada, então quem pôs só anda para casas a até N do guardado e, longe
 * dele, volta antes de tudo; caso (7)).
 */
export const COBERTURA_DO_ANDAR = {
  ateOInimigo: NO_MAPA,
  ateOAliado: NO_MAPA,
  pertoDoGuardado: NO_MAPA,
  /**
   * B7d (c): a ficha sem rank de Agilidade (o sistema sem o atributo ou sem a tabela) anda pelo teto do robô,
   * `CASAS_SEM_LIMITE` casas por vez; o balanço marca a vaga (`andouSemLimite`) e a tela do resultado avisa. Caso (10).
   */
  semLimite: NO_MAPA,
  /**
   * L8d ("Ficou da L8b" (b)): quem entra andando na zona com pega COM teste testa (o `somarCaminho` chama o `recalcularAuras`
   * quando há zona que testa, `zonaTestaQuemEntra`), uma vez por entrada. O robô não desvia dela (só da armadilha que vê). Caso (13b).
   */
  naZonaComTeste: NO_MAPA,
  /**
   * Bloco 18 (o robô parado no mapa): com a opção `contornar`, quando nenhuma casa do limite fica mais perto do alvo na
   * conta do xadrez, o andar vai pela distância a pé, dando a volta nas ocupadas (`destinoDoAndar` em movimentoDoRobo.ts),
   * e a casa de quem caiu não tapa o andar do robô (`ocupadaNoAndar`, `mesa.andar` com `pisavel`). Caso:
   * roboParadoNoMapa.test.ts (o Bastião contra 6 Presas fracas, que empatava no teto).
   */
  daAVolta: pelaOpcao('contornar'),
} satisfies Record<'ateOInimigo' | 'ateOAliado' | 'pertoDoGuardado' | 'semLimite' | 'naZonaComTeste' | 'daAVolta', Cobertura>

/**
 * L7 do laboratório (MOV): os jeitos do Mover (`JEITOS_DO_MOVER`). Com o mapa, o motor move pela casa livre da mesa: o golpe
 * que puxa, empurra, anda, recua ou puxa para o centro (o Vórtice, a área com centro) sai como golpe do robô. A casa
 * escolhida (o salto) o robô decide: sem golpe que alcance da casa de agora, salta para a casa livre mais perto do alvo de
 * onde o melhor golpe alcança (`saltoDaVez` em robo.ts; o caso: lib/treino/roboDoMapa.test.ts (8)). A troca de lugar e o
 * Mover em aliado (o Resgate) só movem: sem dano, cura, Buff nem Debuff, o robô ainda não sabe quando usar (o motor:
 * components/arena/arenaComoMesa.test.ts, L7).
 */
export const COBERTURA_DO_MOVER = {
  puxa: NO_MAPA,
  empurra: NO_MAPA,
  anda: NO_MAPA,
  recua: NO_MAPA,
  centro: NO_MAPA,
  casa: NO_MAPA,
  /** B10: a Esperta com o mapa troca de lugar com o aliado ferido colado num inimigo (`quemTrocar` em roboDoTerreno.ts). Caso: roboDoMapa.test.ts (14). */
  troca: pelaOpcao('estrategia'),
  /** B10: a Esperta com o mapa puxa o aliado caído ou abaixo da metade para longe de quem o cerca (`quemResgatar`). Caso: roboDoMapa.test.ts (15). */
  emAliado: pelaOpcao('estrategia'),
} satisfies Record<JeitoDoMover, Cobertura>

/**
 * B10i ("Ficou da B10-robô" (e)): a troca e o Resgate conferem a casa de chegada do aliado. Na troca, a casa de quem usa
 * (com o tamanho do aliado); no Resgate, o caminho do puxão do motor (`chegadaDoPuxao` em roboDoTerreno.ts). Colada em
 * inimigo, a técnica não sai nele. Caso: roboDoTerreno.b10i.test.ts (3).
 */
export const COBERTURA_DA_CHEGADA_DO_MOVER = {
  troca: pelaOpcao('estrategia'),
  emAliado: pelaOpcao('estrategia'),
} satisfies Record<Extract<JeitoDoMover, 'troca' | 'emAliado'>, Cobertura>

/**
 * Linha 17 do laboratório (B10i): a condição que sangra (Sangrando, Queimando) conta no dano da técnica que a pôs, no
 * "dano por técnica" do balanceador (`ContadorDaVaga.danoPorUso`). O selo não guarda quem o pôs: o contador anota o golpe
 * em que ele nasceu ou renovou (`anotarQuemPos` em lutaAutomatica.ts) e soma nele o Aplicar do lembrete. Caso: (4).
 */
export const COBERTURA_DO_DANO_DA_CONDICAO = {
  naTecnicaQueAPos: SEMPRE,
} satisfies Record<'naTecnicaQueAPos', Cobertura>

/**
 * L7f do laboratório (MOV): o "há metal ali?" da casa escolhida (`MoverDaMecanica.metal`, o Passo de Tração do kit). Com o
 * mapa, o robô escolhe a casa livre colada no inimigo (a mesma conta do salto, `saltoDaVez`) e o host recusa a casa sem uma
 * ficha Polarizada ou Metálica nela ou colada nela (`motivoDoMetal` em lib/batalha/golpe.ts); recusado, o robô segue para o
 * próximo lance. O caso: lib/treino/roboDoMapa.test.ts (21). L7h (fila nº 14e (b)): o objeto Metálico do mapa (a grade de
 * ferro, `casasDeMetal` da mesa) também conta; recusada a casa colada no inimigo, o robô tenta a casa livre colada no objeto
 * de onde o melhor golpe alcança. O caso: roboDoMapa.test.ts (24).
 */
export const COBERTURA_DO_METAL = {
  metal: NO_MAPA,
} satisfies Record<Extract<keyof MoverDaMecanica, 'metal'>, Cobertura>

/**
 * L7 do laboratório (MUR): a Muralha (a zona cujas casas viram parede, `ZonaDaMecanica.bloqueia`). Com o mapa, o motor faz
 * das casas dela parede no deslocamento (`passoComAMuralha`) e, a "passagem e visão", na mira do host (`mapaComAMuralha`);
 * o robô (o aviso da B7) não para nelas, dá a volta ao andar e só vai à casa do outro lado se o caminho couber no limite
 * (`mapaDaVista.ocupada` e `paredes` em lutaAutomatica.ts, `casasNoLimite` em movimentoDoRobo.ts), e não mira através da que
 * tapa a visão (o `alcance` da vista). O caso: lib/treino/roboDoMapa.test.ts (9). B10: a Esperta com o mapa ergue a Muralha
 * entre quem usa e o inimigo de alcance curto mais perto (`ladoDaMuralha` em roboDoTerreno.ts), linha `ergue`; caso (16).
 */
export const COBERTURA_DA_MURALHA = {
  passagem: NO_MAPA,
  visao: NO_MAPA,
  ergue: pelaOpcao('estrategia'),
  /** B10i ("Ficou da B10-robô" (c)): a Muralha "num ponto" (sem direção) sai no centro que mais corta o caminho (`pontoDaMuralha`). Caso: roboDoTerreno.b10i.test.ts (2). */
  ergueNumPonto: pelaOpcao('estrategia'),
} satisfies Record<NonNullable<ZonaDaMecanica['bloqueia']> | 'ergue' | 'ergueNumPonto', Cobertura>

/**
 * L7 do laboratório (PER): o "perto" do Dispara sozinha (o inimigo que, andando, chega a até N casas do dono ou foge de perto
 * dele) e o "1 vez por rodada" do gatilho. Com o mapa, o motor confere o caminho de quem andou (`pertoDoAndar` no núcleo,
 * chamado por `somarCaminho`, o mesmo nas 3 mesas) e dá a ação guardada do "Age fora da vez", que o robô usa como o
 * contra-ataque (a opção `contraAtaque`), sem conferir o alcance em quem fugiu (`ContraAtaque.oportunidade`: o golpe o
 * alcança da casa de onde ele saiu). Sem o mapa ninguém está perto de ninguém e nada dispara. O caso: lib/treino/roboDoMapa.test.ts (11).
 */
export const COBERTURA_DO_PERTO = {
  inimigoEntra: NO_MAPA,
  inimigoSai: NO_MAPA,
  umaPorRodada: MOTOR,
} satisfies Record<Extract<QuandoOGatilhoDispara, 'inimigoEntra' | 'inimigoSai'> | Extract<PecaGatilho['vezes'], 'umaPorRodada'>, Cobertura>

/**
 * L8 do laboratório (SAL): o 2º golpe que salta (o Ricochete). Com o mapa, o motor leva cada salto ao inimigo mais perto do
 * último alvo, a até N casas e à vista dele (`alvosDosSaltos` em lib/batalha/salto.ts, chamado por `lancarGolpe`), com a
 * reação do alvo novo; o robô só escolhe a técnica e o 1º alvo, como sempre. Sem o mapa não há para onde saltar. O "para se
 * errar" é do motor: a reação de quem leva o golpe decide o erro (`semOsSaltosParados` na store). O caso:
 * lib/treino/roboDoMapa.test.ts (12).
 * L8c: o "quem usa escolhe" (`escolhe`): na Simples o pedido do robô vai sem `saltos` e o motor salta para o mais perto,
 * como sem a opção. B10b ("Ficou da L8c" (d)): a Esperta com o mapa manda os `saltos` que rendem mais que os do motor (mais
 * inimigos derrubados, depois mais dano que conta; `saltosQueRendem` em roboDoTerreno.ts); rende igual, vai sem eles. Os
 * casos: lib/treino/roboDoMapa.test.ts (12b) (rende igual, sem `saltos`) e (19) (o salto no que cai).
 * L8f ("Ficou da L8e" (d) do laboratório): o item que salta com `escolhe` é a mesma peça e a mesma linha (o inventário a lê
 * das peças do item): a Esperta manda os mesmos `saltos` no pedido `item` (`pedidoComOsSaltos`). O caso: (22). B10g ("Ficou
 * da B10f" (h)): o 1º alvo do item também é escolhido pelos saltos (`temSalto` lê os itens); o caso:
 * `roboDoMapa.itemQueSalta.test.ts`.
 */
export const COBERTURA_DO_SALTO = {
  salta: NO_MAPA,
  paraSeErrar: MOTOR,
  escolhe: pelaOpcao('estrategia'),
} satisfies Record<'salta' | Extract<keyof SaltoDoGolpe, 'paraSeErrar' | 'escolhe'>, Cobertura>

/**
 * L8 do laboratório (ARM): a armadilha da zona (a Runa Explosiva da Lyra). Com o mapa, o motor a dispara em quem ela pega e
 * entra nela, já está nela quando nasce ou começa a vez nela (`testesNasZonas` no núcleo, com o dano da técnica de quem pôs,
 * o teste para a metade e os disparos que faltam). O robô não para na armadilha que vê e que o pega (`casasDasArmadilhasQueEvita`,
 * pela `ocupada` do mapa do robô em lutaAutomatica.ts); a escondida dos outros ele não vê e pisa. Sem o mapa a zona não nasce.
 * O caso: lib/treino/roboDoMapa.test.ts (13). B10 (`poe`): a Esperta, sem golpe que alcance daqui, põe a armadilha na 1ª casa
 * do caminho do inimigo mais perto até ela (`casaDaArmadilha` em roboDoTerreno.ts); caso (18). A Simples solta onde a área cai.
 */
export const COBERTURA_DA_ARMADILHA = {
  dispara: NO_MAPA,
  evita: NO_MAPA,
  metade: MOTOR,
  disparos: MOTOR,
  escondida: NO_MAPA,
  poe: pelaOpcao('estrategia'),
  /**
   * B10i ("Ficou da B10-robô" (b)): com a opção, a armadilha à vista deixa de ser parede: sem golpe que saia sem pisar e com
   * vida para o disparo, o robô pisa nela (`vezPisando` em lutaAutomatica.ts). Caso: roboDoTerreno.b10i.test.ts (1).
   */
  pisa: pelaOpcao('pisaNaArmadilha'),
} satisfies Record<'dispara' | 'evita' | 'metade' | Extract<keyof ArmadilhaDaZona, 'disparos' | 'escondida'> | 'poe' | 'pisa', Cobertura>

/** Uma função da store da batalha (`BatalhaState`): o que a tela, o mestre, a regra ou o robô chamam. */
export type AcaoDaLoja = { [K in keyof BatalhaState]: BatalhaState[K] extends (...args: never[]) => unknown ? K : never }[keyof BatalhaState]

export const COBERTURA_DAS_ACOES_DA_LOJA = {
  /** A luta automática liga a batalha (`comecarLuta`). */
  ligar: SEMPRE,
  desligar: pula('desligar a batalha: a luta de teste acaba pelo próprio fim (vitória ou teto)'),
  zerarCaminhos: pula(DO_MESTRE),
  /** B7: o andar do robô soma o caminho no Mov da vez (`andarNaMesa` em lutaAutomatica.ts). */
  somarCaminho: NO_MAPA,
  /** L7d (m): o arrastado anda até colar em quem segura no mapa da aventura; o andar do robô leva o dele junto (`andarNaMesa`), como a Arena. */
  arrastarOsAgarrados: pula('o agarrado que vai junto no mapa da aventura: o andar do robô já leva o arrastado dele (andarNaMesa)'),
  ligada: MOTOR,
  reset: pula('zerar a store inteira: só o app, ao trocar de aventura'),
  retomar: pula('retomar a batalha salva: a luta de teste volta pela luta gravada dela'),
  encerrarSalva: pula(SO_DA_AVENTURA),
  esquecerCenas: pula(SO_DA_AVENTURA),
  passarVez: SEMPRE,
  espelharPastilhas: MOTOR,
  recalcularAuras: MOTOR,
  /** O robô tenta e a regra recusa o que não vale. */
  motivoDoAgir: MOTOR,
  /**
   * W1c (d): o motivo da reação recusada, só leitura, pela mesma porta que o `reagir` confere (`portaDaReacaoComTecnica`
   * em stores/batalha/golpe.ts). Não é mecânica nova: o robô reage pelo `reagir`, e o duelo do site lê o motivo dele.
   */
  motivoDoReagir: MOTOR,
  alcanceDaMira: pula('a mira desenhada na tela: o robô não desenha; com o mapa ele mede o alcance pela mesma conta das casas'),
  darVez: pula(DO_MESTRE),
  moverCarta: pula(DO_MESTRE),
  ordenarPelaAgilidade: pula(DO_MESTRE),
  trocarDesempate: pula(DO_MESTRE),
  incluirCombatente: pula(DO_MESTRE),
  tirarCombatente: pula(DO_MESTRE),
  adicionarCartaExtra: pula(DO_MESTRE),
  removerCarta: pula(DO_MESTRE),
  definirRegras: pula('regras do campo da cena: a luta de teste não tem cena'),
  normalizarCena: MOTOR,
  trocarEquipe: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  revelar: pula('revelar técnica oculta: a luta de teste não esconde nada de ninguém'),
  registrarAjuste: MOTOR,
  desfazer: pula('desfazer: a luta de teste não volta atrás'),
  agir: SEMPRE,
  reagir: SEMPRE,
  darDano: pula(DO_MESTRE),
  darAcoesExtras: pula(DO_MESTRE),
  escolherArmas: pula('escolher as armas da luta: o robô usa as equipadas'),
  zerarCarga: pula(DO_MESTRE),
  /**
   * N1 da troca com NPC (02/12): a regra passou a recusar só quem está NAQUELA batalha, do outro lado
   * (stores/batalha/darNaBatalha.test.ts). Não muda o robô: ele nunca dá item a ninguém na luta de teste
   * (roboDosItens.ts só usa o item na própria vez), e dar não gasta ação; a regra é do "Dar a…" do mestre e do jogador.
   */
  motivoDoDarNaLuta: MOTOR,
  recebeuNaLuta: MOTOR,
  /** Itens refeitos, E6a: o robô não troca de bala; o pente zerado recarrega sozinho com a mesma (`recargaDepoisDoTiro`). */
  recarregar: pula('recarregar ou trocar a bala à mão: o robô usa a recarga sozinha do pente zerado'),
  trocarPerfurante: pula('trocar o Perfurante do golpe: o robô manda o da ficha'),
  moverJudge: pula('o Judge da Arena: a luta de teste não tem Judge na grade'),
  porSelo: pula('pôr selo à mão: o robô nunca põe selo por conta própria'),
  editarSelo: pula(DO_MESTRE),
  tirarSelo: pula(DO_MESTRE),
  tirarSelosPeloUso: pula('usar o item fora da batalha: a luta de teste só usa item dentro dela'),
  renomearSelos: pula('renomear condições: só o catálogo do mestre'),
  passiva: SEMPRE,
  evoluir: pula('evoluir: o custo é digitado na tela, o robô não evolui'),
  motivoDoEvoluir: MOTOR,
  invocar: pelaOpcao('invocacao'),
  colocarInvocado: pelaOpcao('invocacao'),
  cancelarInvocacao: pula(SO_O_MESTRE_DESISTE),
  /**
   * B9b (e), B10g-2 (decisão 9): a forma do mestre com os números de partida (os modificadores que o cartão guarda) liga na
   * luta sem mestre com eles (`decisoesDasFormasDoMestre` em robo.ts, na luta de teste e na do site); sem eles, o robô não a
   * pede. Na Arena, quem decide é o mestre. O caso: `roboDasFormas.b10g.test.ts` (e2).
   */
  decidirForma: pelaOpcao('formas'),
  cancelarForma: pula(FORMA_DO_MESTRE),
  agirComInvocado: pelaOpcao('invocacao'),
  /** B8: antes da 1ª vez, cada dono leva a escolha de sempre da ficha (`levarOsCompanions` em lutaAutomatica.ts). */
  escolherCompanions: pelaOpcao('companions'),
  marcar: pelaOpcao('marca'),
  ajustar: pula(DO_MESTRE),
  contador: pula('contador manual: quem joga o mexe na mesa, o robô não'),
  ajuda: pula('pedir ajuda ao aliado: no treino fica "Só na mesa"'),
  vencerAjudas: MOTOR,
} satisfies Record<AcaoDaLoja, Cobertura>

/** O que a mesa da batalha oferece (`MesaDaBatalha`); a do teste (`mesaEmMemoria.ts`) oferece só as obrigatórias. */
export const COBERTURA_DA_MESA = {
  personagens: MOTOR,
  sistema: MOTOR,
  equipes: MOTOR,
  ajustarPersonagem: MOTOR,
  trocarEquipe: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  salvarEquipes: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  criarInvocado: pelaOpcao('invocacao'),
  tirarInvocado: pelaOpcao('invocacao'),
  limparInvocados: pelaOpcao('invocacao'),
  /** O "nasce colado" sem mapa: o robô põe cada pendência na casa livre mais perto do dono (`casaParaOInvocado`). */
  casaAoLadoDoDono: pula('casa colada no dono pelo mapa do app: a luta de teste põe o invocado na casa livre mais perto do dono (`casaParaOInvocado`), que é o mesmo "colado"'),
  fotoDoInvocado: pula('foto do invocado no token: a luta de teste não desenha token (a foto não muda a luta)'),
  /** B8: o companion nasce como vaga (`a1c1`) na casa livre mais perto do dono (`criarMesaEmMemoria` com `comCompanions`). */
  porCompanionsAoLado: pelaOpcao('companions'),
  tirarTokensDosCompanions: pula('tirar os companions no fim da batalha: a luta de teste não desliga a batalha, acaba pelo próprio fim (vitória ou teto)'),
  posicaoDoToken: NO_MAPA,
  mapaDoAlcance: NO_MAPA,
  /**
   * L7h do laboratório (fila nº 14e (b)): os objetos Metálicos do mapa no "há metal ali?". A luta de teste os tem pela grade
   * de ferro da luta gravada (`LutaGravada.metal`, as casas de metal da mesa); o robô do Passo de Tração tenta também a casa
   * colada no objeto (`saltoDaVez` em robo.ts). Caso: roboDoMapa.test.ts (24).
   */
  casasDeMetal: NO_MAPA,
  naLuz: pula('luz e escuridão: a luta de teste não tem luz'),
  /** Sem mapa, a condição é selo da batalha, que conta o prazo sozinho: nada se perde. */
  fichaDaCena: MOTOR,
  fichasDaCena: MOTOR,
  mudarFichaDaCena: MOTOR,
  /** Sem mapa, a mochila que manda é a da ficha. */
  mochilaDoBoneco: MOTOR,
  gravarMochilaDoBoneco: MOTOR,
  /** Ausente: a condição do acerto vira selo da batalha (o treino não deixa marca na ficha). */
  condicoesCriadas: MOTOR,
  /** B4: o catálogo que o pedido do balanceador leva; desligada (ou sem catálogo), a condição criada vale só pelo nome. */
  catalogoDeCondicoes: pelaOpcao('condicoesDoMestre'),
  empurrarToken: NO_MAPA,
  deslocarToken: NO_MAPA,
  voltarEmpurrao: NO_MAPA,
} satisfies Record<keyof MesaDaBatalha, Cobertura>

/**
 * Pedido de 30/11/2026 (P4, etapa AGR do laboratório): os botões do "Achar os números" (`BOTOES_DO_AJUSTE`). Cada um escala
 * números da ficha do inimigo numa cópia, e o robô luta de novo com ela: sempre, sem opção. O "Técnicas" escala o dano e o
 * custo de SP das técnicas montadas; não escala a técnica só de texto, o dano em "% da vida do alvo", o "soma +N" do
 * multiplicador extra nem o custo de HP (B9 do plano do balanceador, "Do pedido de 30/11, P4"). O caso do robô:
 * lib/treino/balanceadorTecnicas.test.ts (o Brutamontes de golpe fixo que só o Técnicas leva a 60% de vitória).
 */
export const COBERTURA_DOS_BOTOES_DO_ACHAR = {
  hp: SEMPRE,
  escudo: SEMPRE,
  dano: SEMPRE,
  atributos: SEMPRE,
  tecnicas: SEMPRE,
} satisfies Record<BotaoDoAjuste, Cobertura>

/**
 * Todas as tabelas, pelo nome do eixo: o teste (as linhas que faltam ou sobram, as opções e os motivos) lê daqui, e toda
 * tabela `COBERTURA_` exportada tem de estar aqui (achado 7 do auditor do bloco 5). A tela "O que ficou de fora" lê só as
 * tabelas da técnica (`coberturasDaTecnica` em `inventarioDaLuta.ts`), e desde a B10 também as das opções de uma peça (o
 * Mover, a Muralha, a armadilha, o salto, o lado do efeito), as da condição criada (peças, bloqueios, saídas) e a da mesa.
 */
export const TABELAS_DA_COBERTURA: Readonly<Record<string, Readonly<Record<string, Cobertura>>>> = {
  pecas: COBERTURA_DAS_PECAS,
  devolve: COBERTURA_DO_DEVOLVE,
  multiplicadorExtra: COBERTURA_DO_MULTIPLICADOR_EXTRA,
  variaveisDaFormula: COBERTURA_DAS_VARIAVEIS_DA_FORMULA,
  ladoDoEfeito: COBERTURA_DO_LADO_DO_EFEITO,
  subidasDoAcumulador: COBERTURA_DAS_SUBIDAS_DO_ACUMULADOR,
  tetoDoAcumulador: COBERTURA_DO_TETO_DO_ACUMULADOR,
  etiquetaDoFiltro: COBERTURA_DA_ETIQUETA_DO_FILTRO,
  botoesDoAchar: COBERTURA_DOS_BOTOES_DO_ACHAR,
  efeitos: COBERTURA_DOS_EFEITOS,
  reviver: COBERTURA_DO_REVIVER,
  condicaoPosta: COBERTURA_DA_CONDICAO_POSTA,
  usos: COBERTURA_DOS_USOS,
  formas: COBERTURA_DAS_FORMAS,
  tiposDoGolpe: COBERTURA_DOS_TIPOS_DO_GOLPE,
  condicao: COBERTURA_DA_CONDICAO,
  bloqueios: COBERTURA_DOS_BLOQUEIOS,
  opcoesDoBloqueio: COBERTURA_DAS_OPCOES_DO_BLOQUEIO,
  opcoesDoAtaque: COBERTURA_DAS_OPCOES_DO_ATAQUE,
  criticoDaMarca: COBERTURA_DO_CRITICO_DA_MARCA,
  resposta: COBERTURA_DA_RESPOSTA,
  respostaDaTabela: COBERTURA_DA_RESPOSTA_DA_TABELA,
  tabelaForaDoGolpe: COBERTURA_DA_TABELA_FORA_DO_GOLPE,
  perguntaDeEscolha: COBERTURA_DA_PERGUNTA_DE_ESCOLHA,
  perguntaDaPeca: COBERTURA_DA_PERGUNTA_DA_PECA,
  testeDaTecnica: COBERTURA_DO_TESTE_DA_TECNICA,
  semAlvo: COBERTURA_DO_SEM_ALVO,
  corpoACorpoSemRaca: COBERTURA_DO_CORPO_A_CORPO_SEM_RACA,
  cargaPorVez: COBERTURA_DA_CARGA_POR_VEZ,
  drenoDoSelo: COBERTURA_DO_DRENO_DO_SELO,
  seloQueReforca: COBERTURA_DO_SELO_QUE_REFORCA,
  somaInteira: COBERTURA_DA_SOMA_INTEIRA,
  nomeDoSelo: COBERTURA_DO_NOME_DO_SELO,
  cdDaMarca: COBERTURA_DA_CD_DA_MARCA,
  marcaAteUsada: COBERTURA_DA_MARCA_ATE_USADA,
  evolucaoDaPeca: COBERTURA_DA_EVOLUCAO_DA_PECA,
  imbuirDaPeca: COBERTURA_DO_IMBUIR_DA_PECA,
  formaDaPeca: COBERTURA_DA_FORMA_DA_PECA,
  modDaForma: COBERTURA_DO_MOD_DA_FORMA,
  statusDaForma: COBERTURA_DO_STATUS_DA_FORMA,
  ligacoesDaForma: COBERTURA_DAS_LIGACOES_DA_FORMA,
  leiturasDaEsperta: COBERTURA_DAS_LEITURAS_DA_ESPERTA,
  opcoesDoDanoCura: COBERTURA_DAS_OPCOES_DO_DANO_CURA,
  contasDaVez: COBERTURA_DAS_CONTAS_DA_VEZ,
  opcoesDoAgarra: COBERTURA_DAS_OPCOES_DO_AGARRA,
  requisitosDoSoSe: COBERTURA_DOS_REQUISITOS_DO_SO_SE,
  enquantoDaPassiva: COBERTURA_DO_ENQUANTO_DA_PASSIVA,
  gatilhosNovos: COBERTURA_DOS_GATILHOS_NOVOS,
  gatilhoDaCondicao: COBERTURA_DO_GATILHO_DA_CONDICAO,
  ondeAFormulaLe: COBERTURA_DE_ONDE_A_FORMULA_LE,
  opcoesDaSaida: COBERTURA_DAS_OPCOES_DA_SAIDA,
  saidas: COBERTURA_DAS_SAIDAS,
  escolhasDaSaida: COBERTURA_DAS_ESCOLHAS_DA_SAIDA,
  mantida: COBERTURA_DA_MANTIDA,
  selosComRegra: COBERTURA_DOS_SELOS_COM_REGRA,
  itens: COBERTURA_DOS_ITENS,
  pecasDoItem: COBERTURA_DAS_PECAS_DO_ITEM,
  ataqueDoItem: COBERTURA_DO_ATAQUE_DO_ITEM,
  ligada: COBERTURA_DA_LIGADA,
  reageComoSempre: COBERTURA_DO_REAGE_COMO_SEMPRE,
  escolhasDaMira: COBERTURA_DAS_ESCOLHAS_DA_MIRA,
  pedidos: COBERTURA_DOS_PEDIDOS,
  andar: COBERTURA_DO_ANDAR,
  mover: COBERTURA_DO_MOVER,
  chegadaDoMover: COBERTURA_DA_CHEGADA_DO_MOVER,
  danoDaCondicao: COBERTURA_DO_DANO_DA_CONDICAO,
  metal: COBERTURA_DO_METAL,
  muralha: COBERTURA_DA_MURALHA,
  perto: COBERTURA_DO_PERTO,
  salto: COBERTURA_DO_SALTO,
  armadilha: COBERTURA_DA_ARMADILHA,
  respostasDaMarca: COBERTURA_DAS_RESPOSTAS_DA_MARCA,
  saidasDaReacao: COBERTURA_DAS_SAIDAS_DA_REACAO,
  invocacao: COBERTURA_DA_INVOCACAO,
  acoesDaLoja: COBERTURA_DAS_ACOES_DA_LOJA,
  mesa: COBERTURA_DA_MESA,
}
