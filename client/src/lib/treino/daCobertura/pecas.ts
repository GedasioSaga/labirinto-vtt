/** A cobertura das peças da técnica (as famílias, o Imbuir, o Devolve, a fórmula, o lado do efeito e o Acumulador), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { RecursoDaVariavel } from '../../batalha/formula'
import type { LadoDoEfeito, MultiplicadorExtra } from '../../batalha/mecanica/modelo'
import type { DeQuemDoGatilho, EfeitoDoGatilho, FamiliaDaPeca, PecaComEnquanto, PecaDevolve, PecaImbuir, QuandoOGatilhoDispara } from '../../batalha/mecanica/pecas'
import type { GatilhoDaCondicao } from '../../itens/modelo'
import type { AcumuladorDaFicha, EtiquetaDoValeEm, Requisito, SubidaDoAcumulador } from '../../batalha/requisitos/modelo'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, NO_MAPA } from './base'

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
  /**
   * A peça "De pé" (28/12): quem chega a 0 com a técnica aberta a ativa pela opção `queda` (`quedaDoRobo` em doRobo/queda.ts);
   * o preço, o dado e as condições de cada vez são do motor (`stores/batalha/queda.ts`), igual com ou sem Overload (a comum
   * segue os usos por batalha dela; caso: lib/treino/roboDaQueda.test.ts). A técnica aberta só por derrubados é
   * guardada para a queda, onde a pergunta também a oferece; com uma Transformação junto, a opção das formas a liga na vez.
   */
  dePe: pelaOpcao('queda'),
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
