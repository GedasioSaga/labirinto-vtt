import type { CartaoDaFicha, Personagem } from '../personagem'
import { CHAVE_DO_IMBUIR_SEMPRE, linhaDoCartaoMontado, pecasDoCartao, pecasUsamACarga, RESPOSTA_DE_MARCAR_PAGANDO, RESPOSTA_DE_MARCAR_PELO_TESTE, RESPOSTA_SEM_IMBUIR } from './mecanica/leitura'
import type { ComoPagaAMarca } from './comoMarca'
import type { RegraDoAnula } from './anulaODano'
import { CONDICAO_DO_TIPO } from './mecanica/golpe'
import { lerMecanica, REGRA_DE_PARTIDA, TESTE_DO_TIPO_DE_PARTIDA, type LadoDoEfeito, type RegraQuePoeCondicao, type SaltoDoGolpe, type TipoQueBate } from './mecanica/modelo'
import { cdDoTeste } from './mecanica/teste'
import type { QuaisSelosTira } from './debuffs'
import type { AcaoDaTecnica, ForaDaVezDoGolpe, SoForaDaVez, MoverDoGolpe, ZonaDoGolpe, NaturezaDoSelo, ParteDoBonus, SaidaDaReacao, SaidaDaTecnica, SeloDaBatalha, SeloDoGolpe } from './combate'
import type { TipoDeAura } from '../auras'
import { textoDaVolta, type ControleDaForma, type CategoriaDoTeste, type CondicaoDaPeca, type DesvioDoInvocado, type DuracaoDoInvocado, type ForcaDoUltra, type MoldeDoInvocado, type MoverDaResposta, type NumeroDaInvocacao, type TamanhoDoInvocado, type VoltaDoGolpe } from './mecanica/pecas'
export { textoDaVolta, type VoltaDoGolpe }
import { CAMPO_DO_DANO, normalizar } from './formula'
import { NOME_DA_CURA_REDUZIDA } from './condicoes'
import type { CdDaDisputa, ContraDaDisputa, QuemRola } from './disputa'
import type { FormaDaArea, QuemEntraNaArea } from './area'
import { motivoDasRespostas, type OpcaoDaPergunta, type PerguntaNaHora, type RespostasDoPedido } from './perguntaNaHora'
import { PREFIXO_DA_PERGUNTA_DA_SUBIDA, PREFIXO_DA_RESPOSTA, type ValeEmDoGolpe } from './requisitos/modelo'
import { enquantoVale, type SoSe } from './requisitos/soSe'
import type { QuemUsaNoContexto } from './requisitos/contexto'
import { golpeVale, type FatosDoGolpe } from './valeEm'
import { temEtiqueta } from './etiquetas'
import type { CustoDaResposta, DeQuemDoGatilho, EfeitoDaForma, FimDaForma, QuandoOGatilhoDispara, RecursoDaResposta } from './mecanica/pecas'

/**
 * AS MECÂNICAS DAS FICHAS DE HOJE, PROGRAMADAS À MÃO (conserto das fichas F2;
 * decisão do mestre de 08/11; seção 6 de
 * docs/planos/construtor-de-mecanicas-2026-11-08.md). Uma tabela por
 * `cartaoId` que só passa parâmetros às funções gerais (`disputa.ts`,
 * `area.ts`, `perguntaNaHora.ts`, a tabela de selos de `condicoes.ts`): nada de
 * `if (nome === ...)` espalhado, campo novo no pedido, regex nova ou extra com
 * nome mágico. Quando o construtor chegar, cada linha vira a peça do cartão.
 *
 * Os números saem de docs/auditoria-fichas/respostas-do-grilling.md (lei) e
 * os ids das fichas reais da pasta da mesa. O que ainda falta decidir fica
 * fora da linha (ver as pendências da fatia A no relatório).
 *
 * Puro: sem store, sem rede.
 */

/** O que muda com o resultado da disputa. */
export interface EfeitoDaDisputa {
  /** O selo que pega no alvo. */
  selo?: SeloDoGolpe
  /** A técnica não gasta: devolve o custo e o uso (Explosão quando o alvo passa). */
  devolveOCusto?: true
  /** F2 (fatia D, Explosão): os turnos que faltam de cada selo negativo do alvo dobram (Atordoado 2 vira 4). */
  dobraOsDebuffs?: true
  /** Fase 5 (B16, técnica montada): quem passa no teste toma metade do dano, sem o selo. */
  metade?: true
}

/**
 * F2 (fatia D, Armadura Humana): uma saída da reação com técnica dada pela
 * tabela. `saida`: a que vai no pedido (o fio de sempre); `noAlvo`: como o
 * alvo fica resolvido; `fator`: quanto do dano que chega fica (0,9 = toma
 * 90%); `devolveDividido`: o dano que ficou, dividido por ele (para baixo),
 * volta em quem atacou, sem reação.
 */
export interface SaidaDaReacaoAMao {
  saida: SaidaDaTecnica
  rotulo: string
  noAlvo: SaidaDaReacao
  fator: number
  devolveDividido?: number
  /**
   * F2 (fatia E, Recuperação de forças da Ryoko): esta porcentagem do dano que
   * CHEGAVA (antes das reduções de quem reage, como o −30% do Ogro) volta em
   * vida, para baixo, até o máximo.
   */
  curaDoQueChega?: number
  /**
   * Rework das habilidades (PLANO.md D3, a peça Devolve o golpe): o atributo de quem reage (o nome,
   * lido como fórmula na ficha dele, "Força") que soma no que volta em quem atacou, junto com o
   * `devolveDividido`. Ausente = só a divisão, como na Armadura Humana.
   */
  devolveSoma?: string
  /** L3 (o Devolve combinável): o que volta em quem atacou nesta saída; ausente = o `devolveDividido` de antes, ou nada. */
  volta?: VoltaDoGolpe
}

/**
 * F2 (fatia D, Giro da Lança): a reação rola 1d20 + o MAIOR modificador
 * entre os `atributos` (o app soma sozinho); total `anulaCom` ou mais anula
 * todo o dano, abaixo toma cheio (o 1 natural segue crítico).
 */
export interface RolagemDaReacaoAMao {
  atributos: readonly string[]
  anulaCom: number
  /** L3: o d20 com o Devolve combinável: o que volta depois do dado (só se desviar, só se não, ou sempre). */
  volta?: VoltaDoGolpe
}

/** F2 (fatia D): a reação com técnica pela tabela: só as `saidas` dela (a 1ª vem marcada), ou a `rolagem` própria. */
export interface ReacaoAMao {
  saidas?: readonly SaidaDaReacaoAMao[]
  rolagem?: RolagemDaReacaoAMao
  /** F2 (fatia E, Recuperação de forças): vale também contra golpe Overload (como se fosse outra Overload). */
  contraOverload?: true
  /**
   * F2 (revisão da fatia E, Recuperação de forças): vale também contra golpe
   * Surpresa: o golpe espera a reação de quem tem a técnica disponível (só
   * ela defende; o d20 não), como no Overload.
   */
  contraSurpresa?: true
  /**
   * F2 (revisão da fatia E, Recuperação de forças: "o MESTRE CONFIRMA"): só o
   * mestre usa a técnica na reação (ele confirma na mesa o que o texto pede);
   * o jogador vê o botão apagado com este motivo e pede a ele.
   */
  soOMestre?: string
}

/**
 * F2 (fatia E, a raça Ogro): o que a raça dá a toda ficha dela. `reducao`: o
 * dano recebido que cai (Superioridade do Ogro, −30%); `somaCorpoACorpo`: o
 * dano a mais no Atacar e nas técnicas corpo a corpo que não o escrevem
 * (Força Aumentada, +20); `soDefende`: a reação não esquiva nem contra-ataca
 * (Orgulho dos Ogros), menos na ficha com `esquivaNormal`.
 */
export interface RacaAMao {
  reducao?: { nome: string; porcento: number }
  somaCorpoACorpo?: number
  soDefende?: true
  /** Rework das habilidades (PLANO.md D3, a Passiva de raça "nos golpes físicos"): o dano a mais nos golpes Impacto, Cortante e Perfurante, além do Atacar. */
  somaNosFisicos?: number
  /** D3 (Passiva de raça "quem o dono acerta não pode desviar"): a reação de quem o dono acerta não esquiva. */
  alvoNaoDesvia?: true
  /** L4 (SOS 1): o "Enquanto" da peça: a raça inteira só vale enquanto o estado do dono for verdade (`enquantoVale`). */
  enquanto?: SoSe
}

/** F2 (fatia E): a técnica corpo a corpo. `somaDaRaca`: soma o dano corpo a corpo da raça (o Chute já escreve o +20 de Ogro: `false`). */
export interface CorpoACorpoAMao {
  somaDaRaca: boolean
}

/** F2 (fatia D, Imbuir Fogo do Vagn): a resposta `valor` da pergunta `chave` não vale com a forma `formaId` ligada. */
export interface RespostaVetadaAMao {
  chave: string
  valor: string
  formaId: string
  motivo: string
}

/**
 * F2 (fatia D, Revigorar): tira os selos negativos do alvo (o cansaço do
 * Overload junto) e cura a fórmula `cura`, lida na ficha de quem usa.
 * `porCarga`: a fórmula no lugar da `cura` quando o golpe sai com aquela carga
 * de Concentrar (extra "Concentração" da ficha: "com concentração X3, recupera
 * Espírito * 3"); carga sem fórmula = a `cura`.
 */
export interface LimpezaAMao {
  cura: string
  porCarga?: Readonly<Partial<Record<1 | 2 | 3, string>>>
  /** F2 (fatia F, Medicina do Harvey): só cura; os debuffs do alvo ficam. */
  soCura?: true
  /** Fase 5 (técnica montada): o que a cura recupera; ausente = HP. */
  recurso?: 'sp' | 'escudo'
  /** Fase 5 (técnica montada): quais selos tira; ausente = os negativos (a Revigorar). */
  tira?: QuaisSelosTira
  /** Fase 7 (itens, a Poção Suprema): a cura é esta parte (%) do máximo do recurso DO ALVO; `cura` fica "0". */
  porcentoDoMaximo?: number
  /** Fase 7 (o Elixir): a segunda cura no mesmo alvo, de outro recurso (HP e SP juntos). */
  tambem?: CuraEmQuemUsaAMao & { porcentoDoMaximo?: number }
  /**
   * L4 (EMQ): a técnica montada que não é de ajuda (cura ou tira condições também no inimigo): em quem a cura e o tirar
   * pegam entre os alvos acertados ('todos' = em todos). Ausentes = a regra de sempre: só em quem usa ou num aliado.
   */
  ladoDaCura?: LadoDoEfeito | 'todos'
  ladoDoTira?: LadoDoEfeito | 'todos'
}

/** L4 (EMQ): o lado vale para este alvo? Quem usa conta como aliado; ausente ou 'todos' = vale em todos. */
export function ladoVale(lado: LadoDoEfeito | 'todos' | undefined, aliado: boolean): boolean {
  return lado === undefined || lado === 'todos' || (lado === 'aliados') === aliado
}

/** Fase 5 (técnica montada): a cura em quem usa, depois do golpe (o golpe que cura quem bate). */
export interface CuraEmQuemUsaAMao {
  recurso: 'hp' | 'sp' | 'escudo'
  formula: string
}

/**
 * F2 (fatia F, Chamas Celestes do Siegfried): no fim de cada vez de quem tem o
 * selo desta técnica, ele perde `alvoSp` de SP e o dono da técnica ganha
 * `donoSp` de SP e perde `donoHpPorcento`% do HP MÁXIMO dele (para baixo).
 */
export interface DrenoNoFimDaVezAMao {
  alvoSp: number
  donoSp: number
  donoHpPorcento: number
}

/**
 * F2 (revisão da fatia D): a técnica MANTIDA (Giro da Lança, Campo de
 * Contenção). Usar liga (sem recarga); no começo de cada vez do dono, o
 * lembrete "Aplicar / pular" cobra o custo de manter, na mesma faixa do custo
 * da forma (`custoPorTurno.ts`). Pular, ou não ter o recurso, para: só então
 * a recarga do Tempo começa, e os selos que a técnica pôs saem.
 * `custoPorVez`: o custo de cada vez mantida; ausente = o "por turno" do
 * campo Custo da ficha ("-15 (Por turno)"). `cargaPorVez`: cada vez mantida
 * dá +1 de Concentração (até 3), e usar a técnica não gasta a guardada.
 */
export interface MantidaAMao {
  custoPorVez?: { recurso: 'sp' | 'hp'; valor: number }
  cargaPorVez?: true
  /**
   * Bug do dono (30/11/2026, o Abraço Armado): a técnica para sozinha quando as condições que ela pôs saíram do alvo, e
   * Parar tira do alvo o que ela pôs (`condicoesDaMantida` no combate). Só a montada (`mantidaParaComACondicao`); as da
   * tabela à mão (o Campo) seguem como sempre.
   */
  paraComACondicao?: true
  /** Pedido do dono (30/11/2026): a espera do Tempo começa ao usar (a recarga corre com ela ligada); ausente = quando parar. */
  esperaAoUsar?: true
}

/**
 * A disputa que o app rola. `quando`: logo ao usar (antes do dano) ou só
 * depois do acerto. `testa`: quem rola o d20 principal. `seQuemUsaVence` /
 * `seQuemUsaPerde`: o efeito pelo lado de quem usa a técnica (quando o alvo
 * testa, "quem usa vence" = o alvo NÃO passou).
 */
export interface DisputaAMao {
  quando: 'uso' | 'acerto'
  testa: 'quemUsa' | 'alvo'
  rola: QuemRola
  contra: ContraDaDisputa
  seQuemUsaVence?: EfeitoDaDisputa
  seQuemUsaPerde?: EfeitoDaDisputa
  /**
   * Construtor C4 (revisão): o alvo sem ficha (token genérico) não rola e a
   * técnica pega nele; com isto, a linha dele diz que não houve teste, para o
   * mestre conferir. A técnica montada sempre avisa; as mecânicas à mão da F2
   * não têm o campo e jogam como antes.
   */
  avisaSemFicha?: true
  /** Kit magnético (E3): a categoria do teste ("contra deslocamento"); a Resiste do alvo dá vantagem ou imunidade nela. */
  categoria?: CategoriaDoTeste
}

/** A área do golpe e quem entra nela. */
export interface AreaAMao {
  forma: FormaDaArea
  quem: QuemEntraNaArea
  /**
   * Fase 6 (técnica montada): a área longe. 'ponto' = em volta de uma casa que quem usa escolhe
   * (a casa entra); 'alvo' = em volta de uma ficha escolhida (ela entra). Só com a forma `raio`.
   * Ausente = a área sai de quem usa, como sempre.
   */
  centro?: 'ponto' | 'alvo'
}

/** Fase 6 (técnica montada, H14): o caído volta com esta vida: a parte do HP máximo dele, ou a fórmula na ficha de quem usa. */
export type ReviverAMao = ({ porcento: number } | { formula: string }) & {
  /** L6g do laboratório (LAD): o "Entra no bando de quem ergueu" da peça (`BandoDoErguido`); ausente = entra, como a carta dele anda. */
  bando?: false | { casas: number }
}

/**
 * F2 (fatia B): o que uma resposta muda no golpe. `dano`: a fórmula no lugar
 * da da tabela (lida pela mesma `lerDano`); `selo`: o selo que pega no acerto.
 * Vale quando a resposta da `chave` é `valor`.
 */
export interface MudancaDaResposta {
  chave: string
  valor: string | number
  dano?: string
  selo?: SeloDoGolpe
  /** F2 (fatia D, Projeção Letal): o perfurante do golpe pela resposta (perfurante = direto no HP). */
  perfurante?: boolean
  /**
   * F2b (Imbuir Fogo do Siegfried): o dano que a resposta SOMA em cada alvo,
   * por cima da fórmula (a da ficha ou a da arma escolhida), como o Electro.
   */
  soma?: number
  /** Rework das habilidades (PLANO.md D3, a Pergunta na hora): como o golpe bate com a resposta (o tipo do golpe). */
  bate?: TipoQueBate
  /** D3: de 1 a 99, a parte do dano que passa do Escudo com a resposta (100 = `perfurante`). */
  perfuracao?: number
  /** Kit magnético (E3): a resposta puxa ou empurra o alvo; `null` = esta resposta não move (a Pergunta move em outra). */
  mover?: MoverDaResposta | null
  /** L10 do laboratório (PCU): o preço da resposta, cobrado com a técnica (`custoDaPergunta`). Ausente = de graça. */
  custo?: CustoDaResposta
}

/**
 * Kit magnético (E3): a Resiste da passiva, como o motor a lê (`lib/batalha/resiste.ts`): o nome da técnica (para o
 * registro), as categorias, vantagem ou imune, o "enquanto" do acumulador e o "testa sempre".
 */
export interface ResisteAMao {
  nome: string
  contra: readonly CategoriaDoTeste[]
  como: 'vantagem' | 'imune'
  /** L4 (SOS 1): o "Enquanto" (o `enquanto` de antes da peça vira o estado "contador" daqui); ausente = sempre. */
  enquanto?: SoSe
  testaSempre?: { atributoId: string; cd: number }
}

/** F2 (fatia B): a parte do golpe que vem depois (Rapid Dash): uma fração do dano base do primeiro, com o próprio perfurante e a própria reação. */
export interface SegundoGolpeAMao {
  fracao: number
  perfurante: boolean
  /** L8 (SAL): o 2º golpe salta para outro alvo (só das peças); ausente = os mesmos alvos. */
  salta?: SaltoDoGolpe
}

/**
 * F2 (fatia B): a técnica de reação que REBATE (Aplauso): o dano que chegou +
 * a fórmula `soma` (de quem rebate) volta em quem atacou. `perto`: a área em
 * volta de quem rebate onde o golpe Overload em QUALQUER alvo também dispara a
 * pergunta (o "perto" do Aplauso = o 6x6 à frente dela); o "sim" anula o golpe
 * naquele alvo.
 */
export interface RebateAMao {
  soma: string
  perto?: FormaDaArea
}

/**
 * F2 (fatia C): o selo montado na hora com as respostas e a ficha de quem usa
 * (Bênção de uma Raposa: o físico escolhido ganha 20% do Espírito dela, pelos
 * turnos que ela disser). `turnosDe`: a pergunta de número que dá os turnos.
 * `mod`: o atributo é a resposta de `atributoDe`; o quanto, a `formula` lida
 * na ficha de quem usa, para baixo.
 */
export interface SeloDasRespostasAMao {
  nome: string
  natureza: NaturezaDoSelo
  turnosDe: string
  mod?: { atributoDe: string; formula: string }
}

/**
 * F2 (fatia C, a melhoria da Aira com a Bênção): enquanto o selo `enquanto`
 * posto por um cartão do dono está num aliado, o Atacar dele vira `golpes`
 * golpes (cada um com a própria reação), cada um com a fórmula `soma` (lida
 * na ficha dele) a mais no dano e o `selo` no acerto.
 */
export interface AtaqueBasicoAMao {
  enquanto: string
  golpes: number
  soma: string
  selo: SeloDoGolpe
}

/** F2 (fatia C): a pergunta de todo golpe do dono; a resposta `valor` soma `dano` em cada alvo e cobra `custoEmSp` (Electro: +20, -10 SP). */
export interface EmTodoGolpeAMao {
  pergunta: PerguntaNaHora
  valor: string
  dano: number
  custoEmSp: number
  /** O que vai no registro quando a resposta é `valor` ("eletricidade"). */
  rotulo: string
  /** F2 (fatia E, vantagem de Ogro): a pergunta só vem no golpe corpo a corpo (o Atacar e as técnicas com `corpoACorpo`). */
  soCorpoACorpo?: true
  /** F2 (fatia E, vantagem de Ogro): com a resposta `valor`, o alvo reage com desvantagem (2 d20, fica o menor). */
  desvantagemNoAlvo?: true
  /**
   * F2b (Aparência Inofensiva do Alexei): com a resposta `valor`, o golpe é
   * Surpresa (×1,5, sem reação) em cada alvo que ainda não o viu lutar nesta
   * batalha (`CombateDoPersonagem.viramLutar`). O `rotulo` só vai ao registro
   * quando algum alvo levou a Surpresa.
   */
  surpresaEmQuemNaoViu?: true
}

// ─── Rework das habilidades (PLANO.md D3): as peças novas na linha ─────────
// O motor nunca lê a peça crua (mecanica/pecas.ts): `linhaDasPecas` (mecanica/leitura.ts) traduz cada
// uma para estes campos. As peças que já tinham campo (a resposta que muda o golpe, a raça, o aviso ao
// cair, a forma que dura e que deixa todo golpe Overload) usam o de sempre.

/** Um elemento do Imbuir: a resposta `valor` soma `dano` em cada alvo, põe o `selo` no acerto e cobra `custoEmSp`. */
export interface ElementoAMao {
  valor: string
  rotulo: string
  dano: number
  custoEmSp: number
  selo?: SeloDoGolpe
  /** O alvo reage com desvantagem (2 d20, fica o menor). */
  desvantagemNoAlvo?: true
}

/**
 * D3 e D7 (a peça Imbuir, só na "Ligar e manter"): com a técnica ligada, a cada golpe do dono a
 * batalha faz a `pergunta` ("Imbuir?"): "Não" (`RESPOSTA_SEM_IMBUIR`) não muda nem cobra nada; cada
 * elemento muda o golpe como diz.
 */
export interface ImbuirAMao {
  pergunta: PerguntaNaHora
  elementos: readonly ElementoAMao[]
  /** Kit magnético (lacuna 14): só nos golpes que passam neste filtro (`golpeVale`); ausente = todo golpe do dono. */
  valeEm?: ValeEmDoGolpe
}

/**
 * D3 (a peça Dispara sozinha): o que o gatilho faz, pronto para o motor. O selo `em: 'alvo'` vai em quem
 * disparou o gatilho (quem bateu, quem o dono acertou). `anula` (pedido de 27/11/2026, só no "Ao ser
 * atingido"): o golpe não tira nada, pela regra de `anulaODano.ts`; quem decide é o golpe (`anulacaoNoGolpe`).
 */
export type EfeitoDoGatilhoAMao =
  | { tipo: 'selo'; em: 'dono' | 'alvo'; selo: SeloDoGolpe }
  | { tipo: 'recupera'; recurso: 'hp' | 'sp'; valor: number; turnos: number }
  | { tipo: 'escudo'; valor: number }
  | { tipo: 'aviso'; texto: string }
  | { tipo: 'anula'; regra: RegraDoAnula }
  /** L5 (GAT): o dono ganha a ação fora da vez na hora (`so` ausente = qualquer; `deGraca` = sem pagar o custo). */
  | { tipo: 'foraDaVez'; so?: SoForaDaVez; deGraca?: true }

/**
 * D3 e D6 (a peça Dispara sozinha, só na passiva): quando `quando` acontece (`n` = a rodada do
 * "rodada" ou a % da vida do "vidaAbaixo"), faz os `efeitos` sem gastar ação. `umaPorBatalha` = só a
 * primeira vez; `pergunta` = pergunta antes ("Ativar / Agora não"), senão dispara sozinha (com
 * Desfazer); `ficaCom` (só no "aoCair") = em vez de cair, o dono fica com esta vida.
 */
export interface GatilhoAMao {
  quando: QuandoOGatilhoDispara
  n: number
  umaPorBatalha?: true
  /** L7 (PER): 1 vez por rodada (a chave da rodada em `lembradas`, `chaveDaRodada`). */
  umaPorRodada?: true
  pergunta?: true
  ficaCom?: number
  /** Kit magnético (E2): só no golpe que passa neste filtro (`golpeVale`); ausente = todo golpe. */
  se?: ValeEmDoGolpe
  efeitos: readonly EfeitoDoGatilhoAMao[]
  /** L4 (SOS 1): o "Enquanto": só dispara enquanto o estado do dono for verdade; ausente = sempre. */
  enquanto?: SoSe
  /** L5 (GAT): de quem é o acontecimento; ausente = do próprio dono. */
  deQuem?: DeQuemDoGatilho
}

/** L4 (SOS 1): o Muda atributo da passiva: soma no dono (os `mods`, pelo id do motor), enquanto o "Enquanto" valer. */
export interface AtributosDaPassivaAMao {
  nome: string
  mods: readonly { alvo: string; delta: number }[]
  enquanto?: SoSe
}

/**
 * D10 (a peça Marca, e a marca da forma): o acerto deixa o `selo` (a marca) no alvo; o próximo golpe
 * nela dá `vezes` × o dano e, com `some`, ela sai. `soDoDono` = só o golpe do dono aproveita
 * (`SeloDaBatalha.marcaDe`). `quando`: em todo acerto, só no golpe à distância (`tiro`), ou
 * perguntando ("Marcar?", `pergunta`), que cobra `custoEmSp` e pede o teste do atributo `teste`
 * (ausente = sem teste).
 */
export interface MarcaAMao {
  selo: SeloDoGolpe
  vezes: number
  soDoDono: boolean
  some: boolean
  quando: 'aoAcertar' | 'pergunta' | 'tiro'
  pergunta?: PerguntaNaHora
  custoEmSp?: number
  teste?: string
  /** Migração das habilidades (M1): a CD do `teste` na passiva montada (`PecaMarca.cd`); ausente = sem CD (só o "rolei fora"). */
  cd?: number
  /** Pedido de 27/11/2026: com o SP e o teste, 'e' (os dois) ou 'ou' (um dos dois, na hora). Ausente = 'e'. */
  como?: ComoPagaAMarca
  /** Kit magnético (lacuna 6): o golpe de quem aproveita sai com vantagem (o marcado reage com desvantagem). */
  vantagem?: true
  /** Kit magnético: só o golpe que passa neste filtro aproveita a marca. */
  so?: ValeEmDoGolpe
  /** Condições personalizáveis (§1 linha 3): a caixa "Desvia com desvantagem" da peça (`PecaMarca.desvDesv`). Ausente = o nome decide (D2). */
  desvDesv?: boolean
}

/**
 * D5 e D10 (a peça Transformação): o que a forma ligada faz além dos `modificadores` do cartão (os
 * atributos, gravados no cartão ao salvar). `acoesAMais` = ações Simples a mais em cada vez do dono
 * (`AcoesExtras.daForma`); `danoRecebido` em % (-10 = leva 10% a menos); `deslocamento` soma casas,
 * até `deslocamentoMax` (0 = sem teto); `grupo` = troca com as formas do mesmo grupo; `marca` = cada
 * acerto do dono deixa a marca; `fadiga` = o selo comum que fica no dono quando a forma acaba (a forma
 * da versão 5 não põe o cansaço do Overload). O "dura N vezes" e o "todo golpe é Overload" usam os
 * campos de sempre (`duraVezesDoDono`, `golpesSaoOverload`).
 */
export interface FormaAMao {
  acoesAMais: number
  danoRecebido: number
  deslocamento: number
  deslocamentoMax: number
  grupo?: string
  marca?: MarcaAMao
  fadiga?: SeloDoGolpe
  /** L10b (FRM): o "ao ligar", o Escudo da forma, o "acaba quando" e o "ao acabar" da peça, como gravados (ausentes = a forma de antes). */
  aoLigar?: EfeitoDaForma
  escudo?: number
  /** M3 (D3): o Escudo da forma vale este atributo da ficha ao ligar (nunca junto do `escudo`). */
  escudoDe?: string
  acabaQuando?: FimDaForma
  aoAcabar?: EfeitoDaForma
  /** Transformações (M1, D1): com a `fadiga`, ela tira este % de todos os atributos (a conta é do motor, ao acabar). Ausente = os mods da `fadiga`. */
  fadigaPorcento?: number
  /** M1 (D1): e o máximo de HP e SP também. */
  fadigaMaximos?: true
  /** M1 (D12): o Desfazer não desliga antes do fim da batalha. */
  travada?: true
  /** M2 (D5): sem recurso para a vez, desce e paga a Parte de baixo (`parteQuePaga`). Ausente = desce sem cobrar. */
  semRecurso?: 'desceECobra'
  /** M4 (D8): a aura que a ficha mostra com a forma ligada (`auraNaTela`). Ausente = a do token. */
  aura?: TipoDeAura
  /** M4 (D7): quem decide as ações com a forma ligada (`controleDaForma`). Ausente = o dono. */
  controle?: ControleDaForma
  /** M4 (D7): o descontrolado bate também no aliado mais perto. */
  atacaAliados?: true
}

/**
 * D10 (a peça Diminui atributo): o selo que o acerto põe no alvo, já com a queda (`SeloDoGolpe.queda`;
 * `turnos` `null` = até a `volta`). `volta`: N turnos depois do último acerto, no fim da batalha, ou
 * quando tirarem a condição.
 */
export interface DiminuiAMao {
  selo: SeloDoGolpe
  volta: 'turnos' | 'batalha' | 'curar'
}

/** L2 (laboratório, §3.5): o Ultra da peça, com a carga e as opções da versão 8 (ausente = o de antes). */
export interface UltraAMao {
  carga: number
  /** Ausente = os comuns juntos + 1 (decisão 10). */
  forca?: ForcaDoUltra
  nome?: string
  imagem?: string
  tamanho?: TamanhoDoInvocado
  /** `false` = ao entrar, os comuns ficam. */
  tiraComuns?: false
  /** `false` = a carga exigida não é gasta. */
  gastaCarga?: false
}

/**
 * D3 (a peça Invocação): a criatura que a técnica chama. `ultra` = a versão Ultra com a carga. L2 (versão 8): a vida e
 * o dano podem ser o Número da v8 (fórmula da ficha de quem invoca, lida ao invocar), e as opções novas da peça vêm
 * junto, cada uma ausente = o de antes.
 */
export interface InvocacaoAMao {
  nome: string
  vida: NumeroDaInvocacao
  dano: NumeroDaInvocacao
  /** O movimento por vez do bando. */
  casas: number
  max: number
  concentracao: number
  ultra?: UltraAMao
  imagem?: string
  tamanho?: 2 | 3
  porUso?: number
  gastaCarga?: false
  reage?: DesvioDoInvocado
  aoNascer?: readonly CondicaoDaPeca[]
  someComODono?: true
  /** L2: a ficha do invocado (NPC do bestiário ou cópia de quem invoca) e as técnicas dela que ele leva (ausente = todas). */
  molde?: MoldeDoInvocado
  tecnicas?: readonly string[]
  /** L2: o jogador dono joga a vez do bando. */
  comanda?: 'dono'
  /** L2: nasce colado no dono, sem o Colocar. */
  nasce?: 'colado'
  /** L2: N vezes do dono, ou enquanto a técnica estiver ligada. */
  dura?: DuracaoDoInvocado
  /** M3 (D4): cada ataque do dono com a forma ligada chama um (não nasce ao usar). */
  porAtaque?: true
  /** M3b (D4): o dano do 1º golpe de cada um; depois, o `dano`. */
  primeiroDano?: NumeroDaInvocacao
}

/**
 * D3 (a peça Devolve o golpe, só no lugar da reação): devolve em quem bateu o dano recebido ÷
 * `divididoPor`, mais o atributo `soma` de quem reage (ausente = nada). A parte que a reação segura é
 * a de sempre (`reacao`); `escolha` = o jogador escolhe na hora entre defender e devolver.
 */
export interface DevolveAMao {
  escolha: boolean
  divididoPor: number
  soma?: string
  /**
   * L3 (a peça nova, `devolveCombinavel`): o que volta, já com a `soma` e o `divididoPor`. Presente, a `escolha` é "só
   * defender, ou defender e devolver", e o d20 também devolve; ausente, a peça de antes, lida como hoje.
   */
  volta?: VoltaDoGolpe
}

export interface MecanicaAMao {
  /** Para quem lê a tabela: "Corta Cenoura (Jimboy)". */
  nome: string
  /** L4 (SOS 1): o Muda atributo da passiva montada (`atributosDasPassivas`). */
  atributosDaPassiva?: AtributosDaPassivaAMao
  /** D3 (Pergunta na hora): para NPC vale a primeira resposta de cada pergunta (ausente = o mestre responde). */
  npcRespondeAPrimeira?: true
  /** D3 e D7: o Imbuir da técnica "Ligar e manter" ligada. */
  imbuir?: ImbuirAMao
  /** D3 e D6: os gatilhos da passiva montada ("Dispara sozinha"), na ordem do cartão. */
  gatilhos?: readonly GatilhoAMao[]
  /** D5 e D10: a forma (a peça Transformação). */
  forma?: FormaAMao
  /** D10: o selo que desce com o tempo no alvo acertado (a peça Diminui atributo). */
  diminui?: DiminuiAMao
  /** D10: a marca que o golpe deixa (a peça Marca). */
  marca?: MarcaAMao
  /** D3: a criatura que a técnica chama (a peça Invocação). */
  invocacao?: InvocacaoAMao
  /** D3: o dano que a reação devolve (a peça Devolve o golpe). */
  devolve?: DevolveAMao
  perguntas?: readonly PerguntaNaHora[]
  /** F2 (fatia C): o alvo não reage; a defesa é o teste da disputa (dança da Aira: Espírito contra a CD). */
  semReacao?: true
  /** F2 (fatia C): a técnica sai sem alvo (Armadilhar posiciona a armadilha); a mira abre sem ninguém marcado e aceita lançar assim. */
  semAlvo?: true
  /** F2 (fatia C): o selo montado com as respostas (vale quando nenhuma resposta nem o `selo` fixo dão um). */
  seloDasRespostas?: SeloDasRespostasAMao
  /** F2 (fatia C): o selo só pega nos ALIADOS marcados de quem usa, e o dano só nos outros (A Luz do Sol: dano no inimigo, Bênção nos aliados). */
  seloSoNosAliados?: true
  /** L4 (EMQ): o dano da técnica montada só nos inimigos ou só nos aliados entre os alvos (ausente = em todos). */
  danoSoEm?: LadoDoEfeito
  /** L4 (EMQ, nº 9b): o selo do alvo da técnica montada só nos inimigos ou só nos aliados entre os alvos acertados (ausente = em todos). */
  seloSoEm?: LadoDoEfeito
  /** F2 (fatia C): quantos alvos, no máximo, tomam dano; com `seloSoNosAliados` os aliados não contam (A Luz do Sol: "em um inimigo" = 1). */
  tetoDeAlvosComDano?: number
  /** F2 (fatia C): o Atacar do dono muda enquanto um selo com este nome, posto por um cartão dele, está em algum aliado (`ataqueComOSelo`). */
  ataqueBasico?: AtaqueBasicoAMao
  /** F2 (fatia C): a pergunta que vale em TODO golpe do dono, Atacar e técnicas, enquanto o cartão está na ficha (o Electro da Aira). */
  emTodoGolpe?: EmTodoGolpeAMao
  disputa?: DisputaAMao
  area?: AreaAMao
  /** O dano dividido entre os marcados, com o teto de alvos (`dividirDano`). */
  divide?: { teto: number }
  /** F2 (fatia B): a fórmula do dano no lugar do campo Dano da ficha (o campo está vazio ou diz outra conta). */
  dano?: string
  /** F2 (fatia B): o que cada resposta muda (a última que casa vence, no dano e no selo). */
  respostasMudam?: readonly MudancaDaResposta[]
  /** F2 (fatia B): o selo que o golpe põe no acerto, no lugar do que a mira lê do texto. */
  selo?: SeloDoGolpe
  /** F2 (fatia B): o perfurante do (primeiro) golpe, no lugar do que o texto diz. */
  perfurante?: boolean
  segundoGolpe?: SegundoGolpeAMao
  /** F2 (fatia B): o HP que quem usa perde sempre ao usar (Sai Dai Rin: "Técnica Incompleta", 200). */
  custoEmHp?: number
  rebate?: RebateAMao
  /** F2 (fatia B): cartão que avisa o mestre quando o dono cai a 0, uma vez por batalha (Recuperação Espantosa). O texto do aviso. */
  avisoAoCair?: string
  /** F2 (fatia D): a reação com técnica pela tabela (Armadura Humana, Giro da Lança). */
  reacao?: ReacaoAMao
  /** F2 (fatia D): a resposta que a forma ligada não deixa (Imbuir Fogo com a Ignição). */
  respostaVetada?: RespostaVetadaAMao
  /** F2 (fatia D, Ignição): os Usos da forma contam os ATAQUES ADICIONAIS da batalha inteira, não as vezes que ela liga. */
  usosContamOAdicional?: true
  /** F2 (fatia D, Revigorar): tira os debuffs e cura; a mira começa em quem usa e só aceita ele ou os aliados. */
  limpa?: LimpezaAMao
  /** F2 (revisão da fatia D): a técnica fica ligada e cobra a cada vez (Giro, Campo). */
  mantida?: MantidaAMao
  /** F2 (fatia E): a técnica é corpo a corpo (a vantagem de Ogro pergunta; `somaDaRaca` soma o +20). */
  corpoACorpo?: CorpoACorpoAMao
  /** F2 (fatia E): a linha da RAÇA (chave `raca:<nome>`, ver `chavesDoDono`). */
  raca?: RacaAMao
  /** F2 (fatia E): a linha da FICHA (chave `ficha:<id>`): o `soDefende` da raça não vale nela (a Ryoko esquiva e contra-ataca). */
  esquivaNormal?: true
  /** F2 (fatia E, Fúria do Dragão): usar a técnica liga a Parte SEGUINTE do grupo da forma de onde ela vem. */
  sobeDeParte?: true
  /** F2 (fatia E, Forma Híbrida): as Partes deste grupo ligam em ordem, uma por vez (1 → 2 → 3). */
  partesEmOrdem?: true
  /** F2 (fatia F, Medicina): os usos por batalha, no lugar do Tempo da ficha (o "0" dela é livre para o app). */
  usosPorBatalha?: number
  /** F2 (fatia F, Medicina): cada uso gasta 1 deste item da mochila da ficha (pelo nome); sem nenhum sobrando, a técnica fica apagada. */
  gastaItem?: string
  /** F2 (fatia F, Golpe Baixo): o selo que quem usa ganha ao usar (o "Para você: +8 em reação" por 2 turnos). */
  seloEmQuemUsa?: SeloDoGolpe
  /** Fase 5 (técnica montada): os selos a mais que o golpe põe no acerto, depois do `selo` (até 3 ao todo). */
  selosAMais?: readonly SeloDoGolpe[]
  /** Fase 5 (técnica montada): a cura em quem usa, depois do golpe. */
  curaEmQuemUsa?: CuraEmQuemUsaAMao
  /** Fase 5 (B13, técnica montada): de 1 a 99, a parte do golpe perfurante que vai direto ao HP. */
  perfuracao?: number
  /** Fase 5 (técnica montada, roubo de vida): a porcentagem do dano causado que volta em HP para quem usa. */
  curaDoDano?: number
  /** L3 do laboratório (FORA): o "Age fora da vez" da técnica montada (o efeito `foraDaVez`). */
  foraDaVez?: ForaDaVezDoGolpe
  /** Fase 5 (técnica montada): quantos do `gastaItem` cada uso gasta; ausente = 1. */
  gastaItemQuantos?: number
  /** Fase 5 (técnica montada): o id do item no Acervo (as vagas dele contam junto com o nome). */
  gastaItemId?: string
  /** F2 (fatia F, Golpe Baixo): o que a mira lembra (o mestre confere; o app não trava). */
  lembreteNaMira?: string
  /** F2 (fatia F, Medicina): as outras opções da técnica são só fora da batalha (a Cirurgia sai do menu). */
  soAPrincipal?: true
  /** F2 (fatia F, a linha da FICHA do Siegfried): nas técnicas com "Dano da Arma", a mira pergunta qual arma (já marcada a padrão). */
  perguntaAArma?: true
  /** F2 (fatia F, Florescer): a ação no lugar da da ficha (a Florescer não precisa da Bônus dada pelo mestre). */
  acao?: AcaoDaTecnica
  /**
   * F2 (fatia F, Florescer): só vale em alvo com este selo (o da Orquídea); o motivo da recusa. Kit magnético
   * (lacuna 4): ou com esta etiqueta (a ficha ou um item equipado); com os dois, basta um.
   */
  soContraOSelo?: { nome?: string; etiqueta?: string; motivo: string }
  /** Kit magnético (E3): o Mover da técnica montada (o efeito Mover, ou o Impacto com casas); a resposta da Pergunta pode trocá-lo (`moverDoGolpe`). */
  mover?: MoverDoGolpe
  /** Kit magnético (E4): a Zona no chão da técnica montada (a área dela, as rodadas e as pegas); o host a põe no golpe com o centro do pedido. */
  zona?: ZonaDoGolpe
  /** Kit magnético (E3): a Resiste da passiva montada (vantagem ou imunidade nos testes da categoria). */
  resiste?: ResisteAMao
  /** Fase 6 (técnica montada): até quantas casas de quem usa (o alvo escolhido, ou o centro da área longe); o host confere com o mapa. */
  alcance?: number
  /** Fase 6 (técnica montada, H14): só vale em aliado caído (0 de vida), que volta com esta vida. */
  reviver?: ReviverAMao
  /** F2 (fatia F, Florescer): não aceita Concentração (a carga guardada não multiplica nem é gasta). */
  semConcentracao?: true
  /**
   * F2 (fatia F, Melodia): a passiva cujo selo, posto pelo dono na opção
   * principal, soma `dano` em todo golpe do dono naquele alvo (o "+20 de
   * precisão" = +20 de dano contra o analisado).
   */
  contraOSeloDaPassiva?: { dano: number }
  /** F2 (fatia F, CAÇA AS BRUXAS!): evoluir pede o selo da passiva `cartaoId`, posto pelo dono na opção principal, em alguém. */
  evoluirPede?: { cartaoId: string; motivo: string }
  /** F2 (fatia F, CAÇA AS BRUXAS!): depois da evoluída (Overload) usada, a base volta (sem evoluir de novo). */
  voltaDepoisDoOverload?: true
  /** F2 (fatia F, Chamas Celestes): o custo é esta porcentagem do MÁXIMO do recurso (10% do HP máximo = 90), no lugar do texto da ficha. */
  custoDoMaximo?: { recurso: 'sp' | 'hp'; porcento: number }
  /** F2 (fatia F, Chamas Celestes): o que o selo desta técnica tira e dá no fim de cada vez de quem o tem. */
  drenoNoFimDaVez?: DrenoNoFimDaVezAMao
  /** F2 (fatia F, Doença das Trevas): o dono perde esta porcentagem do HP máximo no fim da vez em que andou ou agiu. */
  perdeNoFimDaVez?: { hpPorcento: number }
  /**
   * F2b (Ignição): com a forma ligada, a Velocidade do dono vezes este fator
   * (1,2), para baixo. O sistema não tem atributo "Velocidade": vale a
   * Agilidade que ordena a vez (`agilidadeDe`, turnos.ts).
   */
  velocidade?: number
  /**
   * F2b (A Caçada Começa): a forma dura este número de vezes do dono DEPOIS da
   * vez em que ligou e desliga sozinha no fim da última (com o cansaço do
   * Overload, como no Desfazer).
   */
  duraVezesDoDono?: number
  /** F2b (A Caçada Começa): com a forma ligada, todo golpe do dono é Overload (não dá para desviar; só outra Overload defende). */
  golpesSaoOverload?: true
}

const ATORDOADO_1: SeloDoGolpe = { nome: 'Atordoado', turnos: 1, natureza: 'debuff' }
/**
 * O selo da bala de prata (o Vincent e qualquer bala que fale de prata, `seloDaBala`): a Cura reduzida
 * (25/11/2026, no lugar do lembrete "Ferido por prata"), com o corte da condição (metade). Sem turnos:
 * até o fim da batalha (os selos somem com ela) ou até o mestre tirar.
 */
const SELO_DA_PRATA: SeloDoGolpe = { nome: NOME_DA_CURA_REDUZIDA, turnos: null, natureza: 'debuff' }
const SIM_OU_NAO: readonly OpcaoDaPergunta[] = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'sim', rotulo: 'Sim' },
]
/** Aira: quantos turnos o aliado fica com a Bênção (a Bênção e A Luz do Sol perguntam). */
const PERGUNTA_DOS_TURNOS_DA_BENCAO: PerguntaNaHora = { chave: 'turnos', texto: 'Quantos turnos o aliado fica com a Bênção?', para: 'quemUsa', tipo: 'numero', minimo: 1, maximo: 99 }
/** Aira: o Status Físico que ganha os 20% do Espírito dela (os físicos do livro). */
const PERGUNTA_DO_FISICO_DA_BENCAO: PerguntaNaHora = {
  chave: 'fisico',
  texto: 'Qual Status Físico ganha a Bênção?',
  para: 'quemUsa',
  tipo: 'opcoes',
  opcoes: [
    { valor: 'forca', rotulo: 'Força' },
    { valor: 'agilidade', rotulo: 'Agilidade' },
    { valor: 'percepcao', rotulo: 'Percepção' },
    { valor: 'resistencia', rotulo: 'Resistência' },
  ],
}
/** O nome do selo da Bênção de uma Raposa: o comportamento dele (o aliado cura 10% do dano que causa) mora na tabela de selos (`condicoes.ts`). */
export const NOME_DA_BENCAO_DA_RAPOSA = 'Bênção de uma Raposa'
const SELO_DA_BENCAO: SeloDasRespostasAMao = { nome: NOME_DA_BENCAO_DA_RAPOSA, natureza: 'buff', turnosDe: 'turnos', mod: { atributoDe: 'fisico', formula: 'Espírito * 0,2' } }
/** F2 (revisão da fatia D): o selo de quem está no Campo de Contenção do Vagn; o comportamento (reage com desvantagem, o lembrete do teste) mora na tabela de selos (`condicoes.ts`). */
export const NOME_DO_PRESO_NO_CAMPO = 'Preso no Campo de Contenção'
/** F2b: o selo de quem falhou no teste da Atração Relâmpago; o lembrete (puxado até o Vagn, vulnerável) mora em `condicoes.ts`. */
export const NOME_DO_PUXADO_PELA_ATRACAO = 'Puxado pela Atração'
/** F2 (fatia D): o cartão da Ignição do Vagn (a forma que veta o fogo e cujos Usos contam os ataques adicionais). */
const IGNICAO_DO_VAGN = 'cart_8ea9d2d5-f1ac-4d11-9a55-0feb66c75415'
/** F2b: a Ignição do Siegfried (mesma regra da do Vagn: veta o fogo, 2 ataques adicionais por batalha, Velocidade ×1,2). */
const IGNICAO_DO_SIEG = 'cart_d6374db1-54d6-4859-9938-1765e2684c38'
/** F2b (Ignição, resposta do Vagn): "o atributo de velocidade vai receber o buff de 1.2x". */
const FATOR_DA_IGNICAO = 1.2
/** Imbuir Fogo (Controle do Fogo da raça): interruptor na mira, +10 de dano, sem custo (Vagn e Siegfried). */
/** B10h do balanceador: o fogo é escolha de quem usa (`escolha`): o robô Esperto pesa a fórmula que ele troca (o do Vagn). */
const PERGUNTA_DO_FOGO: PerguntaNaHora = { chave: 'fogo', texto: 'Imbuir fogo? (+10 de dano)', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO, escolha: true }
/** F2b: o fogo do Siegfried soma por cima da fórmula (a arma que ele escolhe na mira muda a base; o +10 fica). */
const FOGO_SOMA_10: MudancaDaResposta = { chave: 'fogo', valor: 'sim', soma: 10 }
/** "apagado com a Ignição ligada": a Ignição tira o Controle do Fogo. */
function fogoVetadoCom(formaId: string): RespostaVetadaAMao {
  return { chave: 'fogo', valor: 'sim', formaId, motivo: 'Com a Ignição ligada não dá para imbuir fogo' }
}
/** F2b: as 5 técnicas do Siegfried com o extra "Embuir Fogo: Sim" na ficha real (CAÇA, Balmung, Gram, Gilgamesh, Yamato). */
const FOGO_DO_SIEG = { perguntas: [PERGUNTA_DO_FOGO], respostasMudam: [FOGO_SOMA_10], respostaVetada: fogoVetadoCom(IGNICAO_DO_SIEG) } satisfies Partial<MecanicaAMao>
/** Respostas de 08/11 (depois da F2): os Pontos de Proficiência em Fruta do Vagn. */
const PROFICIENCIA_EM_FRUTA_DO_VAGN = 1
/**
 * A CD da fruta do Vagn (Mecânicas gerais da fruta): sem carga, 10 +
 * Proficiência em Fruta (1) + mod. de ESP dele; com carga a tabela troca: 1 =
 * CD 11, 2 = CD 14, 3 = acerta sem teste. O Campo de Contenção e a Atração
 * Relâmpago usam esta mesma CD.
 */
const CD_DA_FRUTA_DO_VAGN: CdDaDisputa = {
  tipo: 'porCarga',
  semCarga: { tipo: 'formula', base: 10, mais: PROFICIENCIA_EM_FRUTA_DO_VAGN, atributoId: 'espirito' },
  cargas: [11, 14, 'acerta'],
}
/** F2b (Projeção Letal, respostas de 08/11): a linha reta tem 6 casas. */
const ALCANCE_DA_PROJECAO = 6
/** F2b (A Caçada Começa): "5 turnos" = 5 vezes do Alexei depois da vez em que ativou. */
const VEZES_DA_CACADA = 5
/** Recuperação Espantosa (May; Guilherme segue a regra dela): o mestre decide quando e com quanto HP volta. */
const AVISO_DA_RECUPERACAO = 'Recuperação Espantosa: caiu a 0. Mestre, decida em quantos turnos volta e com quanto HP (1 vez por batalha).'

/** F2 (fatia F): a Melodia do Siegfried (a passiva do "+20 contra o analisado", que a evolução da CAÇA pede). */
const MELODIA_DO_SIEG = 'cart_bb6d363f-449f-4fc1-bbe5-fac6589f2301'
/** F2 (fatia F): o selo da redoma da Orquídea; o comportamento (zera a Percepção, sai no próximo golpe, o lembrete) mora em `condicoes.ts`. */
export const NOME_DA_REDOMA = 'Redoma da Orquídea'

/** F2 (fatia E): o prefixo da chave da linha da raça e da linha da ficha (`chavesDoDono`). */
export const CHAVE_DA_RACA = 'raca:'
export const CHAVE_DA_FICHA = 'ficha:'
/** Ryoko: a Fúria do Dragão (uma em cada Parte) liga a Parte seguinte; sem dano e sem alvo. */
const FURIA_DO_DRAGAO: MecanicaAMao = { nome: 'Fúria do Dragão (Ryoko)', dano: '-', semAlvo: true, sobeDeParte: true }
/** Ryoko: a Grande Fissura (uma em cada Parte) é golpe corpo a corpo (socos e chutes): soma o +20 de Ogro. */
const GRANDE_FISSURA: MecanicaAMao = { nome: 'Grande Fissura (Ryoko)', corpoACorpo: { somaDaRaca: true } }
/** Ryoko: as Partes da Forma Híbrida ligam em ordem, uma por vez. */
const PARTE_DA_FORMA_HIBRIDA: MecanicaAMao = { nome: 'Forma Híbrida (Ryoko)', partesEmOrdem: true }

/** A tabela. A chave é o `cartaoId` da técnica na ficha real (ou a da raça e a da ficha, F2 fatia E). */
const MECANICAS_A_MAO: Readonly<Record<string, MecanicaAMao>> = {
  // Ogro (raça; respostas da Ryoko): −30% em todo dano recebido (nos outros ogros, menos o dano verdadeiro: o app ainda não
  // marca golpe de dano verdadeiro, então vale em tudo); +20 no Atacar e nas técnicas corpo a corpo que não escrevem o +20;
  // os outros ogros só Defendem. Vantagem corpo a corpo: no golpe corpo a corpo o app pergunta se o alvo reage com
  // desvantagem; defendendo, quem reage escolhe "Vantagem" no dado da caixa (já existe para todos).
  [`${CHAVE_DA_RACA}ogro`]: {
    nome: 'Ogro (raça)',
    raca: { reducao: { nome: 'Superioridade do Ogro', porcento: 30 }, somaCorpoACorpo: 20, soDefende: true },
    emTodoGolpe: {
      pergunta: { chave: 'vantagemDeOgro', texto: 'Vantagem de Ogro: o alvo reage com desvantagem?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO },
      valor: 'sim',
      dano: 0,
      custoEmSp: 0,
      rotulo: 'vantagem de Ogro',
      soCorpoACorpo: true,
      desvantagemNoAlvo: true,
    },
  },
  // Ryoko: "Só ela não tem isso, ela pode esquivar normal" (o Orgulho dos Ogros não vale nela).
  [`${CHAVE_DA_FICHA}pers_7479adc1-5276-4b27-8adb-394f39463d58`]: { nome: 'Ryoko D. Violet (esquiva normal)', esquivaNormal: true },
  // Ryoko: o +20 escrito no Chute já é o de Ogro (não soma de novo); os 25 de queimadura entram no mesmo golpe (campo Dano).
  'cart_b0bc47ef-4a3e-4ccc-8650-8c26b823b5c6': { nome: 'Chute do Dragão (Ryoko)', corpoACorpo: { somaDaRaca: false } },
  // Ryoko: Ação Completa, 35 SP (a ficha); "ignorando sua defesa" = pula o Escudo (o alvo ainda reage); corpo a corpo, + 20 de Ogro.
  'cart_bd88bb1b-2c2d-4b48-af1a-b50bd0009f03': { nome: 'Golpe de Chifres (Ryoko)', perfurante: true, corpoACorpo: { somaDaRaca: true } },
  // Ryoko: come o golpe de FOGO ou EXPLOSÃO, "o MESTRE CONFIRMA": só o mestre usa a reação (o jogador vê o botão apagado e pede a ele).
  // Anula e 20% do que chegava (antes do −30%) vira vida. Vale também contra Overload e Surpresa (o golpe espera a reação dela).
  'cart_f9a3ebf3-cc68-4892-9e90-75b3a1bdc947': {
    nome: 'Recuperação de forças (Ryoko)',
    reacao: {
      saidas: [{ saida: 'esquiva', rotulo: 'come o fogo', noAlvo: 'esquiva', fator: 0, curaDoQueChega: 20 }],
      contraOverload: true,
      contraSurpresa: true,
      soOMestre: 'Só o mestre usa: peça a ele, que confirma se o golpe é de fogo ou explosão',
    },
  },
  'cart_5b1f2e01-5ed4-4fb1-aa28-46b533b54521': PARTE_DA_FORMA_HIBRIDA,
  'cart_82959662-3d4b-4715-99e9-675856c1fcfa': PARTE_DA_FORMA_HIBRIDA,
  'cart_8db149cc-a1e0-4c61-a064-8a4b836d7c12': PARTE_DA_FORMA_HIBRIDA,
  'cart_d2b48141-2b42-474b-9003-27b40f38c174': FURIA_DO_DRAGAO,
  'cart_7fa7e21f-8085-4410-95c7-9ca8dd03b8fb': FURIA_DO_DRAGAO,
  'cart_ba677726-fba0-439a-a35f-66fdea245a08': FURIA_DO_DRAGAO,
  'cart_59843628-cd2c-4368-a45b-d353524c7a3b': GRANDE_FISSURA,
  'cart_0fbab5c6-e8c2-4ff7-ace2-4b927e37c763': GRANDE_FISSURA,
  'cart_2ee09460-6332-49b4-9a03-7e18ae5427a0': GRANDE_FISSURA,
  // Vincent: contra QUALQUER ataque, só como Esquiva (a marca no atacante vem só com ela).
  'cart_5ef11e05-c73e-4972-a432-9fc23a6641ef': { nome: 'Passo de Valsa (Vincent)', reacao: { saidas: [{ saida: 'esquiva', rotulo: 'esquiva e marca', noAlvo: 'esquiva', fator: 0 }] } },
  // Vincent: 1 alvo; "Dano Perfurante" vai direto no HP (o perfurante já sai do texto).
  'cart_206aa17a-dc52-472b-adab-8cd4c71638b0': { nome: 'Desenhar o alvo (Vincent)', tetoDeAlvosComDano: 1 },
  // Vincent: a Bala de Prata (tipo de bala da Rosa Fúnebre: + metade da Percepção, 55 + 17 = 72) deixa a Cura reduzida em quem
  // ela acerta (25/11/2026: antes o lembrete "Ferido por prata"); toda cura nele já vem pela metade.
  'cart_e41ee968-7a05-4591-a003-6900a6482e91': { nome: 'Bala de Prata (Vincent)', selo: SELO_DA_PRATA },
  // Jimboy: depois do acerto, d20 + FOR (vantagem da Força Superior) contra d20 + RES do alvo; só atordoa se vencer.
  'cart_8d2a46e7-afa7-4b7a-bbaf-53ef36cb1669': {
    nome: 'Corta Cenoura (Jimboy)',
    disputa: { quando: 'acerto', testa: 'quemUsa', rola: { atributoId: 'forca', vantagem: 'vantagem' }, contra: { tipo: 'rolagem', quem: { atributoId: 'resistencia' } }, seQuemUsaVence: { selo: ATORDOADO_1 } },
  },
  // Guilherme: o alvo testa RES contra CD 11 ao usar (o teste é a defesa: sem reação); se passar, nada acontece e a Explosão não gasta
  // (volta o SP e o uso). Falhou: 10% da vida ATUAL dele (o host calcula; o jogador só vê o dano) direto no HP, e os debuffs dele dobram.
  'cart_14ed4fb4-817c-41ea-a417-517ece9782ed': {
    nome: 'Explosão (Guilherme)',
    semReacao: true,
    perfurante: true,
    disputa: {
      quando: 'uso',
      testa: 'alvo',
      rola: { atributoId: 'resistencia' },
      contra: { tipo: 'cd', cd: { tipo: 'fixa', cd: 11 } },
      seQuemUsaVence: { dobraOsDebuffs: true },
      seQuemUsaPerde: { devolveOCusto: true },
    },
  },
  // Guilherme: na reação, 1d20 + o maior modificador entre FOR e AGI (o app soma); 10 ou mais anula todo o dano.
  // Manter o Giro: fica ligado, cobra 30 SP no começo de cada vez dele (Aplicar / pular); a recarga 3 só começa quando ele para.
  'cart_4a5b6f4f-87d3-49f5-aafa-0bfd5973c2ca': {
    nome: 'Giro da Lança (Guilherme)',
    reacao: { rolagem: { atributos: ['forca', 'agilidade'], anulaCom: 10 } },
    mantida: { custoPorVez: { recurso: 'sp', valor: 30 } },
  },
  // Guilherme: tira todos os debuffs (até o cansaço do Overload) e cura o Espírito, nele ou num aliado; com 3 cargas, Espírito × 3 (extra da ficha).
  'cart_f566bafe-6d3b-4836-aa93-12969ff5788d': { nome: 'Revigorar (Guilherme)', limpa: { cura: 'Espírito', porCarga: { 3: 'Espírito * 3' } } },
  'cart_c1c30321-a4f2-49b1-a9c6-457938103b57': { nome: 'Recuperação Espantosa (Guilherme)', avisoAoCair: AVISO_DA_RECUPERACAO },
  // Vagn: na reação, duas saídas: Defender toma 90%; Atacar toma tudo e devolve o dano ÷ 7 (para baixo) em quem atacou.
  // Com o Resiliente, a redução da forma vem depois (Defender: −10% e −20% = −28%).
  'cart_06d82bee-8643-4b48-b43f-462d58a12dfe': {
    nome: 'Armadura Humana (Vagn)',
    reacao: {
      saidas: [
        { saida: 'cheio', rotulo: 'Defender', noAlvo: 'cheio', fator: 0.9 },
        { saida: 'contra', rotulo: 'Atacar e devolver ÷ 7', noAlvo: 'cheio', fator: 1, devolveDividido: 7 },
      ],
    },
  },
  // Vagn: a Ignição liga quantas vezes quiser; os "Usos 2" da ficha são os ataques adicionais da batalha inteira (trocar de forma não renova).
  // Ligada: Velocidade ×1,2 (a Agilidade que ordena a vez) e +2 casas (o deslocamento da ficha).
  [IGNICAO_DO_VAGN]: { nome: 'Ignição (Vagn)', usosContamOAdicional: true, velocidade: FATOR_DA_IGNICAO },
  // Vagn: o Campo não dá dano nem espera reação (o "0" da ficha não é golpe; a Polaridade não soma nele). Os marcados (quem está no
  // campo) ficam "Presos no Campo de Contenção": reagem com desvantagem (o app rola 2 d20) e a pílula lembra o teste pela CD da fruta
  // (`CD_DA_FRUTA_DO_VAGN`: 11 + mod. de ESP; com carga 11 / 14 / acerta). Fica ligado: 15 SP por vez (o "por turno" da ficha) e +1
  // de Concentração por vez mantida (até 3); usar não gasta a carga guardada.
  // À mão até a peça de área do construtor: a área 2 + polaridade (o jogador marca quem está dentro) e o teste de quem CHEGA perto
  // (o app não sabe quem entra na área; o mestre rola contra a CD que a pílula mostra).
  'cart_9de30283-6314-44ae-bfd3-a7539c0b17de': { nome: 'Campo de Contenção (Vagn)', dano: '-', selo: { nome: NOME_DO_PRESO_NO_CAMPO, turnos: null, natureza: 'debuff' }, mantida: { cargaPorVez: true } },
  // Siegfried: o alvo testa RES contra 12; falhou, Atordoado 1.
  'cart_3868a90d-a138-4fa0-a902-c30a7a53be7b': {
    nome: 'Gilgamesh: Entardecer (Siegfried)',
    disputa: { quando: 'acerto', testa: 'alvo', rola: { atributoId: 'resistencia' }, contra: { tipo: 'cd', cd: { tipo: 'fixa', cd: 12 } }, seQuemUsaVence: { selo: ATORDOADO_1 } },
    ...FOGO_DO_SIEG,
  },
  // Vagn: o app pergunta "cortante ou perfurante?": cortante põe Sangramento 10 por 3 turnos (passa pelo Escudo); perfurante vai
  // direto no HP. Acerta TODOS na linha reta de 6 casas (respostas de 08/11): a mira marca sozinha quem está a até 6 casas em linha
  // reta (a frente do Vagn não é conhecida: valem as 4 linhas; quem usa desmarca quem não está na linha escolhida).
  // Imbuir Fogo (Controle do Fogo da raça): interruptor na mira, +10 de dano, sem custo; com a Ignição ligada não vale.
  'cart_d50ef507-dd18-4566-8015-94910a12136e': {
    nome: 'Projeção Letal (Vagn)',
    area: { forma: { tipo: 'linha', alcance: ALCANCE_DA_PROJECAO }, quem: 'todos' },
    perguntas: [
      {
        chave: 'corte',
        texto: 'Cortante ou perfurante?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'cortante', rotulo: 'Cortante' },
          { valor: 'perfurante', rotulo: 'Perfurante' },
        ],
      },
      PERGUNTA_DO_FOGO,
    ],
    respostasMudam: [
      { chave: 'corte', valor: 'cortante', perfurante: false, selo: { nome: 'Sangramento', turnos: 3, natureza: 'debuff' } },
      { chave: 'corte', valor: 'perfurante', perfurante: true },
      // O Dano da ficha (Espírito + 20) mais os 10 do fogo (o Vagn não escolhe arma: a mira mostra a conta inteira).
      { chave: 'fogo', valor: 'sim', dano: 'Espírito + 20 + 10' },
    ],
    respostaVetada: fogoVetadoCom(IGNICAO_DO_VAGN),
  },
  // Vagn (respostas de 08/11): como Ação Simples, o alvo testa FORÇA contra a CD da fruta (sem reação: o teste é a defesa); falhou,
  // é puxado até o Vagn e fica vulnerável na próxima vez (o selo lembra o mestre de mover o alvo). Como reação: à mão (grilling).
  'cart_f582a96f-06cc-471c-bc92-a591ce481f73': {
    nome: 'Atração Relâmpago (Vagn)',
    semReacao: true,
    disputa: { quando: 'acerto', testa: 'alvo', rola: { atributoId: 'forca' }, contra: { tipo: 'cd', cd: CD_DA_FRUTA_DO_VAGN }, seQuemUsaVence: { selo: { nome: NOME_DO_PUXADO_PELA_ATRACAO, turnos: 1, natureza: 'debuff' } } },
  },
  // May, modo ataque: todos os INIMIGOS no 6x6 à frente dela, (Força + 100) × 2. Modo reação: rebate (o dano que chegou + Força dela) em quem atacou,
  // também quando o Overload cai em qualquer alvo no 6x6 à frente dela ("perto").
  'cart_39e23a9c-84c7-4270-821d-bdd7701c32d3': {
    nome: 'Aplauso do Deus do Trovão (May)',
    area: { forma: { tipo: 'frente', lado: 6 }, quem: 'inimigos' },
    dano: '(Força + 100) * 2',
    rebate: { soma: 'Força', perto: { tipo: 'frente', lado: 6 } },
  },
  // May: soma por quadrado EMPURRADO (1 = 30 + FOR, 2 = + FOR/2, 3 = + AGI/2: 100/135/151); bater na parede atordoa.
  'cart_84d81561-cdae-48a3-9ef2-8467de918656': {
    nome: 'Grande Chifre (May)',
    dano: '30 + Força',
    perguntas: [
      {
        chave: 'quadrados',
        texto: 'Quantos quadrados empurrou?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: '1', rotulo: '1 quadrado' },
          { valor: '2', rotulo: '2 quadrados' },
          { valor: '3', rotulo: '3 quadrados' },
        ],
      },
      { chave: 'parede', texto: 'Bateu na parede?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO },
    ],
    respostasMudam: [
      { chave: 'quadrados', valor: '2', dano: '30 + Força + Força/2' },
      { chave: 'quadrados', valor: '3', dano: '30 + Força + Força/2 + Agilidade/2' },
      { chave: 'parede', valor: 'sim', selo: ATORDOADO_1 },
    ],
  },
  // May: o alvo fica Aéreo até o fim da próxima vez dele (sem Esquiva nem Contra-ataque).
  'cart_4944b734-4018-42a0-abcc-17ff04e32da3': { nome: 'Lançamento de Chifre (May)', selo: { nome: 'Aéreo', turnos: 1, natureza: 'debuff' } },
  'cart_5e5eb2ee-f406-4fcc-a895-a87ad44ce3f0': { nome: 'Recuperação Espantosa (May)', avisoAoCair: AVISO_DA_RECUPERACAO },
  // Jimboy: o ×1,5 só no ponto vital (a mira pergunta); sem ele, Força + 40 (60 na forma base).
  'cart_d8b7062c-b98f-41bb-97ac-05b65892f28f': {
    nome: 'Quebra-Queixo (Jimboy)',
    dano: 'Força + 40',
    perguntas: [{ chave: 'vital', texto: 'Acertou ponto vital?', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO }],
    respostasMudam: [{ chave: 'vital', valor: 'sim', dano: '(Força + 40) * 1,5' }],
  },
  // Jimboy: dois golpes, duas reações; o 1º com o Dano 1 (passa pelo Escudo), o 2º com a metade, perfurante.
  'cart_76fe44e8-629e-4e7c-b524-a1bbc7a85dd8': { nome: 'Rapid Dash (Jimboy)', perfurante: false, segundoGolpe: { fracao: 0.5, perfurante: true } },
  // Jimboy: Overload (fórmula do campo Dano, 257); paralisa 2 turnos; ele perde 200 de HP sempre ("Técnica Incompleta").
  'cart_7062c767-f138-47c3-9676-5695400b23d4': { nome: 'Sai Dai Rin: Rokuogan (Jimboy)', selo: { nome: 'Paralisado', turnos: 2, natureza: 'debuff' }, custoEmHp: 200 },
  // Harvey: a Pazada atordoa 1 turno ("stun/paralisia de 1 turno"; o Atordoado sai depois de 1 vez do alvo, nunca fica até tirar).
  'cart_727db45b-e9a9-4510-9392-129c9dca7555': { nome: 'Pazada (Harvey)', selo: ATORDOADO_1 },
  // Alexei: Surpresa (×1,5, sem reação) no 1º golpe dele em cada alvo que ainda não o viu lutar nesta batalha. O app faz sozinho; a mira
  // traz "Sim" marcado e quem usa (ou o mestre, pelo NPC) desliga.
  'cart_a27035d1-22ad-4c0c-9a0c-647ed50b01e6': {
    nome: 'Aparência Inofensiva (Alexei)',
    emTodoGolpe: {
      pergunta: {
        chave: 'inofensiva',
        texto: 'Aparência Inofensiva: Surpresa em quem ainda não te viu lutar?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'sim', rotulo: 'Sim' },
          { valor: 'nao', rotulo: 'Não' },
        ],
      },
      valor: 'sim',
      dano: 0,
      custoEmSp: 0,
      rotulo: 'Aparência Inofensiva',
      surpresaEmQuemNaoViu: true,
    },
  },
  // Alexei: Overload do tipo transformação: dura 5 vezes dele depois da vez em que ativou e desliga sozinha (com o cansaço do
  // Overload); enquanto ligada, os tiros dele são Overload (não dá para desviar; só outra Overload defende). Os 2 ataques por vez
  // vêm do campo "Ataques extras" da forma (F0c). Os lobos da Caçada são companion (construtor).
  'cart_64453d92-4278-4aeb-afed-483ab4ed972c': { nome: 'A Caçada Começa (Alexei)', duraVezesDoDono: VEZES_DA_CACADA, golpesSaoOverload: true },
  // Harvey: os inimigos a 1 casa, marcados sozinhos (ele pode mudar a escolha). A Pá (+ Dano da Arma) já está no campo Dano (F0).
  'cart_9500ae10-0bdc-4f08-b472-edb73cb70685': { nome: 'Giro de Pá (Harvey)', area: { forma: { tipo: 'raio', casas: 1 }, quem: 'inimigos' } },
  // Harvey: "Para você: +8 em reação" por 2 turnos (os do Cego); o Cego do alvo zera a Percepção (tabela de selos). Terreno e alcance: o mestre confere.
  'cart_387e7dce-4d87-42d7-8392-10d0d015243b': {
    nome: 'Golpe Baixo (Harvey)',
    seloEmQuemUsa: { nome: 'Golpe Baixo: +8 em reação', turnos: 2, natureza: 'buff', mods: [{ alvo: 'reacao', delta: 8 }] },
    lembreteNaMira: 'Só em chão de terra ou areia, e o alvo a até 2 casas: o mestre confere.',
  },
  // Harvey: cura 100 sozinha, sem reação, nele ou num aliado; Concentração 150 / 200 / 350; 3 por batalha; cada uso gasta 1 Kit Médico.
  // A Cirurgia (extra "Efeito 2") é só fora da batalha: sai do menu.
  'cart_d281702e-da8c-4e96-9a97-8e4dd8ef07e9': {
    nome: 'Medicina (Harvey)',
    dano: '-',
    limpa: { cura: '100', porCarga: { 1: '150', 2: '200', 3: '350' }, soCura: true },
    usosPorBatalha: 3,
    gastaItem: 'Kit Médico',
    soAPrincipal: true,
  },
  // Siegfried: nas técnicas com "Dano da Arma" a mira pergunta qual das armas levadas ele usa (a 1ª levada vem marcada).
  [`${CHAVE_DA_FICHA}pers_f665c18d-a3fa-46dd-9a58-02a100920d60`]: { nome: 'Siegfried (qual arma)', perguntaAArma: true },
  // Siegfried: a base dividida entre os marcados, para baixo, até 3 alvos. Com o fogo, os +10 entram em cada alvo depois da divisão.
  'cart_366f98ce-8206-473a-8646-e34ae6907dbe': { nome: 'Balmung: Lua Incandescente (Siegfried)', divide: { teto: 3 }, ...FOGO_DO_SIEG },
  // Siegfried: as técnicas com "Embuir Fogo: Sim" têm o interruptor do fogo (+10, sem custo; apagado com a Ignição ligada).
  'cart_bce515c2-a102-4ee0-b0ac-748878dce49a': { nome: 'Gram: Alvorada (Siegfried)', ...FOGO_DO_SIEG },
  'cart_2f920423-fe44-4c35-9c4a-905c905db921': { nome: 'Yamato: Julgamento: Crepúsculo (Siegfried)', ...FOGO_DO_SIEG },
  // Siegfried: "Melodia ligada" na opção do +20: +20 de dano em todo golpe dele contra o analisado (o selo dourado).
  [MELODIA_DO_SIEG]: { nome: 'Melodia de todas as coisas (Siegfried)', contraOSeloDaPassiva: { dano: 20 } },
  // Siegfried: evoluir pede a Melodia ligada na opção do +20; depois da SUPER (Overload, 1 por batalha) a CAÇA volta, sem evoluir de novo.
  'cart_89db5c9a-728a-4150-8361-a5638b156ec4': {
    nome: 'CAÇA AS BRUXAS! (Siegfried)',
    evoluirPede: { cartaoId: MELODIA_DO_SIEG, motivo: 'Para evoluir, a Melodia tem de estar ligada na opção do +20 de dano' },
    voltaDepoisDoOverload: true,
    ...FOGO_DO_SIEG,
  },
  // Siegfried: a Orquídea não dá dano; põe a redoma (Cego + Imobilizado) até o próximo golpe no alvo. Os 30 de fogo e o golpe de
  // oportunidade quando o preso tenta atacar ou sair: a pílula do selo lembra o mestre.
  'cart_cbdb2bab-bf3e-488b-89ca-c71fcae3e77b': { nome: 'Apunhaladora de Sóis: Orquídea (Siegfried)', dano: '-', selo: { nome: NOME_DA_REDOMA, turnos: null, natureza: 'debuff' } },
  // Siegfried: a Florescer sai sem a Bônus do mestre, só em quem está na redoma (e a consome: é o próximo golpe nele); sem Concentração.
  // O 3x do furtivo já está na fórmula; com Surpresa, mais ×1,5 (302 vira 453).
  'cart_aa5281be-6028-47f3-a877-3ef8c40b2424': {
    nome: 'Orquídea: Florescer (Siegfried)',
    acao: 'livre',
    soContraOSelo: { nome: NOME_DA_REDOMA, motivo: 'A Florescer só vale em quem está na redoma da Orquídea' },
    semConcentracao: true,
  },
  // Siegfried: custa 10% do HP MÁXIMO (90) e dura a luta; no fim de cada vez do alvo: alvo −15 SP, Sieg +10 SP e −3% do HP dele.
  'cart_22d65606-022c-4e24-b0f0-d77ba59c486a': {
    nome: 'Chamas Celestes (Siegfried)',
    custoDoMaximo: { recurso: 'hp', porcento: 10 },
    selo: { nome: 'Chamas Celestes', turnos: null, natureza: 'debuff' },
    drenoNoFimDaVez: { alvoSp: 15, donoSp: 10, donoHpPorcento: 3 },
  },
  // Siegfried: a Doença das Trevas tira 3% do HP máximo (27) no fim da vez em que ele andou ou agiu.
  'cart_5e20dfc2-6aad-440c-a2f7-4b5c3b82b67b': { nome: 'Doença das Trevas (Siegfried)', perdeNoFimDaVez: { hpPorcento: 3 } },
  // Siegfried: a Ignição segue a resposta do Vagn: os "2 por batalha" são os ataques adicionais, não as vezes que liga; Velocidade ×1,2.
  [IGNICAO_DO_SIEG]: { nome: 'Ignição (Siegfried)', usosContamOAdicional: true, velocidade: FATOR_DA_IGNICAO },
  // Aira: o app pergunta quantos turnos e qual físico; o aliado marcado ganha 20% do Espírito dela nele (e cura 10% do dano que causa, pelo selo).
  // Com um aliado abençoado, o Atacar dela vira 3 golpes de +30% do Espírito, com Queimando 10 por 1 turno (renova a cada acerto).
  'cart_369efcd2-19cf-400d-a0f0-c19ceebc0070': {
    nome: 'A Virtude Traz Benção (Aira)',
    perguntas: [PERGUNTA_DOS_TURNOS_DA_BENCAO, PERGUNTA_DO_FISICO_DA_BENCAO],
    seloDasRespostas: SELO_DA_BENCAO,
    ataqueBasico: { enquanto: NOME_DA_BENCAO_DA_RAPOSA, golpes: 3, soma: 'Espírito * 0,3', selo: { nome: 'Queimando', turnos: 1, natureza: 'debuff', porVez: 10 } },
  },
  // Aira: sem reação; o alvo testa ESPÍRITO contra 12 + mod. de CAR dela. Cada carga sobe a CD em +2 (respostas de 08/11: carga 1 +2,
  // carga 2 +4); com 3 atordoa sem teste. Falhou: Atordoado 1.
  'cart_b49c9862-9fa4-48fb-9a6f-c39cffc919c4': {
    nome: 'Em Meio às Alegres Nuvens (Aira)',
    semReacao: true,
    disputa: {
      quando: 'acerto',
      testa: 'alvo',
      rola: { atributoId: 'espirito' },
      contra: { tipo: 'cd', cd: { tipo: 'porCarga', semCarga: { tipo: 'formula', base: 12, atributoId: 'carisma' }, cargas: [{ mais: 2 }, { mais: 4 }, 'acerta'] } },
      seQuemUsaVence: { selo: ATORDOADO_1 },
    },
  },
  // Alexei: Armadilhar POSICIONA a armadilha (20 SP, Simples, sem alvo e sem dano; a escolhida vai ao registro). O que ela faz quando
  // alguém pisa é do mestre: Batata-mina 50 em todos na 3x3, Emaranhalga o selo "Enraizado", Imã-Gumelo o selo "Preso pelo Imã-Gumelo"
  // (a tabela de selos lembra a regra); a Planta Carnívora é companion (construtor). À mão DE PROPÓSITO até a armadilha virar token
  // (construtor): o app não sabe onde ela está nem quando dispara, então não acha "quem está perto" (o 5x5 do Imã-Gumelo, o 3x3 da
  // Batata-mina) nem pergunta "tem metal grande?" a cada um. Registrado em docs/planos/conserto-fichas-2026-11-08.md (F2).
  'cart_51bfdbe0-fac7-450d-9e83-420bb884bb5f': {
    nome: 'Armadilhar (Alexei)',
    dano: '-',
    semAlvo: true,
    perguntas: [
      {
        chave: 'armadilha',
        texto: 'Qual armadilha?',
        para: 'quemUsa',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'emaranhalga', rotulo: 'Emaranhalga' },
          { valor: 'batata', rotulo: 'Batata-mina' },
          { valor: 'ima', rotulo: 'Imã-Gumelo' },
          { valor: 'planta', rotulo: 'Planta Carnívora' },
        ],
      },
    ],
  },
  // Aira: dano igual ao Espírito no inimigo; a Bênção (com as mesmas perguntas) nos aliados que ela marcar.
  // O extra "Imbuir Eletricidade" deste cartão é o Electro da raça: quando ela quiser, em QUALQUER golpe dela, +20 de dano e -10 SP.
  'cart_f95a0284-28f8-4265-96fe-bcd0906148a6': {
    nome: 'A Luz do Sol Brilha Sobre Todos (Aira)',
    dano: 'Espírito',
    perguntas: [PERGUNTA_DOS_TURNOS_DA_BENCAO, PERGUNTA_DO_FISICO_DA_BENCAO],
    seloDasRespostas: SELO_DA_BENCAO,
    seloSoNosAliados: true,
    tetoDeAlvosComDano: 1,
    emTodoGolpe: { pergunta: { chave: 'electro', texto: 'Imbuir eletricidade? (+20 de dano, -10 SP)', para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_OU_NAO }, valor: 'sim', dano: 20, custoEmSp: 10, rotulo: 'eletricidade' },
  },
}

/**
 * Construtor de mecânicas C1: quem procura a mecânica passa o id (as fichas de
 * hoje, só a tabela) ou o cartão. O cartão MONTADO (com `mecanica`) dá a
 * linha das peças e nunca cai na tabela nem no texto (tudo ou nada); o cartão
 * sem o campo cai na tabela pelo id, como antes.
 */
export type ChaveDaMecanica = string | (Pick<CartaoDaFicha, 'id' | 'mecanica'> & { nome?: string })

/**
 * B05 (docs/design/habilidades/ANALISE.md): a CÓPIA que o "Trazer de outra
 * ficha" faz de um cartão da tabela nasce com o id do original mais este
 * separador e um sufixo ("cart_<uuid>.copia-1a2b3c4d"), e a tabela vale nela pelo
 * id do original. O vínculo mora no próprio id, e não num campo à parte:
 * cerca de 100 leituras da batalha procuram a tabela só pelo id (o
 * `pedido.cartaoId`, o `selo.cartaoId`, as `chavesDoDono`), e o id já viaja
 * por todo lado (disco, fio do jogador, Lobby, Arena) sem nenhum leitor novo.
 */
export const SEPARADOR_DA_COPIA = '.copia-'

/** B05: o id do cartão de onde a cópia veio (`null` = não é cópia de cartão da tabela). */
export function origemDaCopia(cartaoId: string): string | null {
  const onde = cartaoId.indexOf(SEPARADOR_DA_COPIA)
  return onde > 0 ? cartaoId.slice(0, onde) : null
}

/** A linha da tabela pelo id do cartão; a cópia (B05) cai na do original. */
function linhaPeloId(cartaoId: string): MecanicaAMao | null {
  if (Object.hasOwn(MECANICAS_A_MAO, cartaoId)) return MECANICAS_A_MAO[cartaoId]
  const origem = origemDaCopia(cartaoId)
  return origem !== null && Object.hasOwn(MECANICAS_A_MAO, origem) ? MECANICAS_A_MAO[origem] : null
}

/** B05: o cartão tem linha na tabela (por ele ou pelo original): a cópia dele precisa levar o vínculo. */
export function temLinhaNaTabela(cartaoId: string): boolean {
  return linhaPeloId(cartaoId) !== null
}

/** O nome da linha sem o dono entre parênteses ("Corta Cenoura (Jimboy)" → "corta cenoura"), para comparar com o nome do cartão. */
const nomeSemDono = (nome: string): string => normalizar(nome.replace(/\s*\([^)]*\)\s*$/u, '')).trim()

/**
 * B05 (seção 10 do docs/design/habilidades/SISTEMA.md): a técnica de texto com
 * o nome de uma técnica da tabela e sem a linha dela: a cópia que o "Trazer"
 * fez antes do conserto, que veio sem o vínculo e vale só pelo texto.
 */
export function perdeuARegraAoSerTrazida(cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>): boolean {
  if (cartao.mecanica !== undefined || temLinhaNaTabela(cartao.id)) return false
  const nome = normalizar(cartao.nome).trim()
  return nome !== '' && Object.values(MECANICAS_A_MAO).some((linha) => nomeSemDono(linha.nome) === nome)
}

/** A mecânica à mão do cartão; `null` = a técnica segue só pelo texto da ficha. */
export function mecanicaDoCartao(chave: ChaveDaMecanica): MecanicaAMao | null {
  if (typeof chave !== 'string') return linhaDoCartaoMontado(chave) ?? mecanicaDoCartao(chave.id)
  return linhaPeloId(chave)
}

/**
 * As perguntas na hora da técnica (vazio = nenhuma). Rework das habilidades (PLANO.md D10): a Marca
 * "perguntando" entra no fim ("Marcar?"), como as outras da técnica (a resposta viaja no `respostas`).
 */
export function perguntasDoCartao(cartao: ChaveDaMecanica): readonly PerguntaNaHora[] {
  const mecanica = mecanicaDoCartao(cartao)
  const daMarca = mecanica?.marca?.pergunta
  const perguntas = mecanica?.perguntas ?? []
  return daMarca === undefined ? perguntas : [...perguntas, daMarca]
}

/** Por que as respostas do pedido não valem para a técnica, ou `null`. Técnica sem pergunta não aceita resposta. */
export function motivoDasRespostasDoCartao(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): string | null {
  return motivoDasRespostas(perguntasDoCartao(cartao), respostas)
}

/**
 * F2 (fatia B): as respostas que a mira manda sem a pessoa tocar: a 1ª opção
 * de cada pergunta e o mínimo de cada número. Sem pergunta: `undefined`.
 */
export function respostasPadrao(cartao: ChaveDaMecanica): RespostasDoPedido | undefined {
  const perguntas = perguntasDoCartao(cartao)
  if (perguntas.length === 0) return undefined
  const respostas: Record<string, string | number> = {}
  for (const pergunta of perguntas) {
    const padrao = pergunta.tipo === 'opcoes' ? pergunta.opcoes[0]?.valor : pergunta.minimo
    if (padrao !== undefined) respostas[pergunta.chave] = padrao
  }
  return respostas
}

/** O que as respostas mudam no golpe: a fórmula do dano e o selo (`null` = nenhuma resposta muda aquilo). */
export interface MudancaNoGolpe {
  dano: string | null
  selo: SeloDoGolpe | null
}

/** F2 (fatia B): o que as respostas mudam (a última mudança que casa vence). Sem resposta: nada muda. */
export function mudancaDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): MudancaNoGolpe {
  const mudanca: MudancaNoGolpe = { dano: null, selo: null }
  if (respostas === undefined) return mudanca
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] !== regra.valor) continue
    if (regra.dano !== undefined) mudanca.dano = regra.dano
    if (regra.selo !== undefined) mudanca.selo = regra.selo
  }
  return mudanca
}

/** F2 (fatia B): a fórmula do dano da tabela, com o que as respostas mudam; `null` = vale o campo Dano da ficha. */
export function formulaDaMecanica(cartao: ChaveDaMecanica, respostas?: RespostasDoPedido): string | null {
  return mudancaDasRespostas(cartao, respostas).dano ?? mecanicaDoCartao(cartao)?.dano ?? null
}

/**
 * F2 (fatia B): o selo que a tabela põe no acerto (vence o da mira, que é
 * leitura de texto): o da resposta, o fixo da técnica, ou o da disputa (que
 * só pega se quem usa vencer). `null` = vale o da mira.
 */
/**
 * MUNIÇÃO COMO FONTE ÚNICA (decisão do dono de 25/11/2026): o selo que a bala deixa em quem o tiro
 * acerta pelo que ela É, e não pelo cartão do Vincent: a bala que fala de prata (no nome ou no efeito,
 * do item do Acervo ou do tipo de bala da ficha) deixa a Cura reduzida (25/11/2026, no lugar do lembrete
 * "Ferido por prata"): a cura que o alvo recebe já vem pela metade (`condicoes.ts`). `null` = a bala não deixa selo.
 */
export function seloDaBala(bala: { id: string; nome: string; efeito: string }): SeloDoGolpe | null {
  return seloDaMecanica(bala.id) ?? (/prata/.test(normalizar(`${bala.nome} ${bala.efeito}`)) ? SELO_DA_PRATA : null)
}

export function seloDaMecanica(cartao: ChaveDaMecanica, respostas?: RespostasDoPedido, valorNaFicha?: (formula: string) => number | null): SeloDoGolpe | null {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null) return null
  const montado = mecanica.seloDasRespostas === undefined ? null : seloMontado(mecanica.seloDasRespostas, respostas, valorNaFicha)
  return mudancaDasRespostas(cartao, respostas).selo ?? mecanica.selo ?? montado ?? mecanica.disputa?.seQuemUsaVence?.selo ?? null
}

/**
 * F2 (fatia C): o selo das respostas. Sem a resposta de turnos: até o mestre
 * tirar. Sem `valorNaFicha` (a prévia que não tem a ficha) ou sem a resposta
 * do atributo, o selo sai sem o mod.
 */
function seloMontado(molde: SeloDasRespostasAMao, respostas: RespostasDoPedido | undefined, valorNaFicha: ((formula: string) => number | null) | undefined): SeloDoGolpe {
  const turnos = respostas?.[molde.turnosDe]
  const selo: SeloDoGolpe = { nome: molde.nome, turnos: typeof turnos === 'number' ? turnos : null, natureza: molde.natureza }
  const atributo = molde.mod === undefined ? undefined : respostas?.[molde.mod.atributoDe]
  const valor = molde.mod === undefined || valorNaFicha === undefined ? null : valorNaFicha(molde.mod.formula)
  if (typeof atributo === 'string' && valor !== null) selo.mods = [{ alvo: atributo, delta: Math.floor(valor) }]
  return selo
}

/**
 * F2 (fatia C): o selo do golpe pega neste alvo? Com `seloSoNosAliados` (A
 * Luz do Sol), só nos aliados de quem usa (`aliados`: ids de personagem); o
 * resto das técnicas, em todo alvo acertado.
 */
export function seloPegaNoAlvo(cartao: ChaveDaMecanica, alvoPersonagemId: string | null, aliados: ReadonlySet<string>, quemUsaId: string | null = null): boolean {
  const mecanica = mecanicaDoCartao(cartao)
  // L4 (EMQ, nº 9b): o "Pega em" do selo; quem usa conta como aliado, como na cura (`ladoVale`).
  if (mecanica?.seloSoEm !== undefined) return ladoVale(mecanica.seloSoEm, alvoPersonagemId !== null && (alvoPersonagemId === quemUsaId || aliados.has(alvoPersonagemId)))
  if (mecanica?.seloSoNosAliados !== true) return true
  return alvoPersonagemId !== null && aliados.has(alvoPersonagemId)
}

/**
 * F2 (fatia C): por que os alvos passam do teto de quem toma dano (A Luz do
 * Sol: "em um inimigo"), ou `null`. `alvosPersonagemIds`: o personagem de
 * cada alvo marcado; com `seloSoNosAliados`, os aliados de quem usa não
 * contam (eles só levam o selo). `nomeDaTecnica` vai no motivo. `daDano`
 * falso (construtor C8: a arma montada sem peça de dano, o Boomerang) troca o
 * "dá dano em" por "acerta", que é o que ela faz. A técnica que só cura ou
 * limpa diz em quantos alvos ela vale.
 */
export function motivoDoTetoDeDano(cartao: ChaveDaMecanica, nomeDaTecnica: string, alvosPersonagemIds: readonly (string | null | undefined)[], aliados: ReadonlySet<string>, daDano = true): string | null {
  const mecanica = mecanicaDoCartao(cartao)
  const teto = mecanica?.tetoDeAlvosComDano
  if (mecanica === null || teto === undefined) return null
  const comDano = mecanica.seloSoNosAliados === true ? alvosPersonagemIds.filter((id) => typeof id !== 'string' || !aliados.has(id)) : alvosPersonagemIds
  if (comDano.length <= teto) return null
  // Segunda auditoria (09/11, achado 5): a técnica que só cura ou limpa (a Bolha) não "dá dano em inimigos".
  if (mecanica.limpa !== undefined && mecanica.dano === undefined) return teto === 1 ? `${nomeDaTecnica} vale em um alvo só` : `${nomeDaTecnica} vale em no máximo ${teto} alvos`
  const verbo = daDano ? 'dá dano em' : 'acerta'
  return teto === 1 ? `${nomeDaTecnica} ${verbo} um inimigo só` : `${nomeDaTecnica} ${verbo} no máximo ${teto} inimigos`
}

/** F2 (fatia B): a técnica pede selo pela resposta e a resposta não pediu (Grande Chifre sem parede): o golpe sai sem selo. */
export function semSeloPelaResposta(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): boolean {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null || mecanica.selo !== undefined || mecanica.disputa !== undefined) return false
  return (mecanica.respostasMudam ?? []).some((regra) => regra.selo !== undefined) && mudancaDasRespostas(cartao, respostas).selo === null
}

/** F2 (fatia B): os rótulos das respostas de opção, para o registro ("Grande Chifre (3 quadrados, parede: Sim)"). */
export function rotulosDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): string[] {
  if (respostas === undefined) return []
  return perguntasDoCartao(cartao).flatMap((pergunta): string[] => {
    const resposta = respostas[pergunta.chave]
    if (resposta === undefined) return []
    if (pergunta.tipo === 'numero') return [`${pergunta.chave}: ${resposta}`]
    const opcao = pergunta.opcoes.find((candidata) => candidata.valor === resposta)
    if (opcao === undefined) return []
    // "Sim"/"Não" sozinho não diz nada: leva a pergunta junto ("Bateu na parede?: Sim").
    return [opcao.rotulo.length <= 3 ? `${pergunta.texto} ${opcao.rotulo}` : opcao.rotulo]
  })
}

/**
 * F2 (fatia C): o Atacar melhorado do dono agora (Aira com um aliado
 * abençoado), ou `null`. `cartoesIds` = os cartões da ficha dele; vale o selo
 * `enquanto` (sem acento nem caixa) que um desses cartões pôs em OUTRO token.
 */
export function ataqueComOSelo(cartoesIds: readonly ChaveDaMecanica[], selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'nome' | 'cartaoId'>[] | undefined, tokenIdDoDono: string): AtaqueBasicoAMao | null {
  const dele = new Set(cartoesIds.map(idDaChave))
  for (const cartaoId of cartoesIds) {
    const ataque = mecanicaDoCartao(cartaoId)?.ataqueBasico
    if (ataque === undefined) continue
    const nome = normalizar(ataque.enquanto)
    const ativo = (selos ?? []).some((selo) => selo.tokenId !== tokenIdDoDono && selo.cartaoId !== undefined && dele.has(selo.cartaoId) && normalizar(selo.nome).trim() === nome)
    if (ativo) return ataque
  }
  return null
}

/**
 * F2 (fatia C): o que vale em todo golpe do dono, pelos cartões da ficha dele
 * (o Electro da Aira). F2 (fatia E): com `cartaoId` (`null` = Atacar), o que é
 * só de golpe corpo a corpo (vantagem de Ogro) fica de fora da técnica que não é.
 */
function emTodoGolpeDo(cartoesDoDono: readonly ChaveDaMecanica[], cartaoId?: ChaveDaMecanica | null): EmTodoGolpeAMao[] {
  return cartoesDoDono.flatMap((chave) => {
    const emTodo = mecanicaDoCartao(chave)?.emTodoGolpe
    if (emTodo === undefined) return []
    return emTodo.soCorpoACorpo === true && cartaoId !== undefined && cartaoId !== null && corpoACorpoDe(cartaoId) === null ? [] : [emTodo]
  })
}

/**
 * F2 (fatia C): as perguntas do golpe: as da técnica (`cartaoId`; `null` = Atacar) e as de todo golpe do dono, sem chave repetida.
 * Rework das habilidades (D7): com `ligadas`, também o "Imbuir?" da técnica "Ligar e manter" ligada (sem `ligadas`, como antes).
 */
export function perguntasDoGolpe(cartaoId: ChaveDaMecanica | null, cartoesDoDono: readonly ChaveDaMecanica[], ligadas: LigadasDoDono = NADA_LIGADO): PerguntaNaHora[] {
  const daTecnica = cartaoId === null ? [] : perguntasDoCartao(cartaoId)
  const chaves = new Set(daTecnica.map((pergunta) => pergunta.chave))
  const imbuir = imbuirLigado(cartoesDoDono, ligadas)
  const doDono = [...emTodoGolpeDo(cartoesDoDono, cartaoId).map((emTodo) => emTodo.pergunta), ...(imbuir === null ? [] : [imbuir.pergunta])]
  return [...daTecnica, ...doDono.filter((pergunta) => !chaves.has(pergunta.chave))]
}

/**
 * F2 (fatia C): por que as respostas não valem para o golpe (técnica ou
 * Atacar, com as do dono), ou `null`. As da técnica são todas obrigatórias;
 * as de todo golpe do dono, só quando vêm (sem resposta = "Não": o pedido
 * de antes, ou de quem não tocou, segue valendo).
 */
export function motivoDasRespostasDoGolpe(cartaoId: ChaveDaMecanica | null, cartoesDoDono: readonly ChaveDaMecanica[], todas: RespostasDoPedido | undefined, ligadas: LigadasDoDono = NADA_LIGADO): string | null {
  // REQUISITOS C: as respostas dos requisitos (`req.*`, a caixa e o "Um destes") são do portão dos requisitos, não da mecânica.
  // L4 (ACU): as das perguntas das subidas do acumulador (`acu.`) também não (`motivoDasRespostasDasSubidas` confere).
  const daMecanica = todas === undefined ? [] : Object.entries(todas).filter(([chave]) => !chave.startsWith(PREFIXO_DA_RESPOSTA) && !chave.startsWith(PREFIXO_DA_PERGUNTA_DA_SUBIDA))
  const respostas: RespostasDoPedido | undefined = todas === undefined || daMecanica.length === 0 ? undefined : Object.fromEntries(daMecanica)
  const daTecnica = new Set((cartaoId === null ? [] : perguntasDoCartao(cartaoId)).map((pergunta) => pergunta.chave))
  // D7: o "Imbuir?" é do dono, como o Electro: só conferido quando vem (sem resposta = "Não"); sem a técnica ligada, a resposta é recusada.
  const conferidas = perguntasDoGolpe(cartaoId, cartoesDoDono, ligadas).filter((pergunta) => daTecnica.has(pergunta.chave) || respostas?.[pergunta.chave] !== undefined)
  return motivoDasRespostas(conferidas, respostas)
}

/** F2 (fatia C): o que as respostas de todo golpe somam no dano e cobram em SP, e os rótulos para o registro ("eletricidade"). */
export interface ExtraDeTodoGolpe {
  dano: number
  custoEmSp: number
  rotulos: string[]
  desvantagemNoAlvo: boolean
  /** F2b (Aparência Inofensiva): o rótulo da Surpresa em quem não viu o dono lutar, com a resposta "Sim"; `null` = não vale. */
  surpresaEmQuemNaoViu: string | null
  /** Rework das habilidades (D3, o Imbuir): a condição do elemento escolhido, que pega no acerto como os selos a mais do golpe. */
  selos: SeloDoGolpe[]
}

/**
 * F2 (fatia C): o que vale em todo golpe do dono (`emTodoGolpe`). Rework das habilidades (D7): com
 * `ligadas`, também o elemento do Imbuir escolhido (o "Não" não soma nem cobra nada).
 */
export function extraDeTodoGolpe(cartoesDoDono: readonly ChaveDaMecanica[], respostas: RespostasDoPedido | undefined, ligadas: LigadasDoDono = NADA_LIGADO): ExtraDeTodoGolpe {
  const rotulos: string[] = []
  const extra: ExtraDeTodoGolpe = { dano: 0, custoEmSp: 0, rotulos, desvantagemNoAlvo: false, surpresaEmQuemNaoViu: null, selos: [] }
  if (respostas === undefined) return extra
  const elemento = elementoEscolhido(imbuirLigado(cartoesDoDono, ligadas), respostas)
  if (elemento !== null) {
    extra.dano += elemento.dano
    extra.custoEmSp += elemento.custoEmSp
    extra.rotulos.push(elemento.rotulo)
    if (elemento.desvantagemNoAlvo === true) extra.desvantagemNoAlvo = true
    if (elemento.selo !== undefined) extra.selos.push(elemento.selo)
  }
  for (const emTodo of emTodoGolpeDo(cartoesDoDono)) {
    if (respostas[emTodo.pergunta.chave] !== emTodo.valor) continue
    extra.dano += emTodo.dano
    extra.custoEmSp += emTodo.custoEmSp
    if (emTodo.desvantagemNoAlvo === true) extra.desvantagemNoAlvo = true
    // F2b (Aparência Inofensiva): o rótulo só vai ao registro se algum alvo levou a Surpresa (quem lança decide, `golpe.ts`).
    if (emTodo.surpresaEmQuemNaoViu === true) extra.surpresaEmQuemNaoViu = emTodo.rotulo
    else extra.rotulos.push(emTodo.rotulo)
  }
  return extra
}

/**
 * Migração das habilidades (P6): o Imbuir sem ligar das peças do dono (a pergunta de todo golpe que a peça Imbuir com "vale
 * sem ligar" põe, `CHAVE_DO_IMBUIR_SEMPRE`), para o robô responder; o de todo golpe da tabela à mão fica de fora, como antes.
 */
export function imbuirSempreDoDono(cartoesDoDono: readonly ChaveDaMecanica[]): EmTodoGolpeAMao[] {
  return emTodoGolpeDo(cartoesDoDono).filter((emTodo) => emTodo.pergunta.chave === CHAVE_DO_IMBUIR_SEMPRE)
}

/**
 * F2b (Aparência Inofensiva): o dono tem cartão que faz Surpresa em quem não o
 * viu lutar? Com ele, todo alvo dos golpes dele passa a tê-lo visto
 * (`CombateDoPersonagem.viramLutar`), com a resposta "Sim" ou não.
 */
export function contaQuemOViuLutar(cartoesDoDono: readonly ChaveDaMecanica[]): boolean {
  return emTodoGolpeDo(cartoesDoDono).some((emTodo) => emTodo.surpresaEmQuemNaoViu === true)
}

/** F2 (fatia B): a disputa que o app rola depois do acerto (Corta Cenoura); `null` = nenhuma. */
export function disputaNoAcerto(cartao: ChaveDaMecanica): DisputaAMao | null {
  const disputa = mecanicaDoCartao(cartao)?.disputa
  return disputa !== undefined && disputa.quando === 'acerto' ? disputa : null
}

/** F2 (fatia B): a área em volta de quem usa onde a técnica rebate o golpe Overload em outro alvo (Aplauso); `null` = só quando o alvo é quem usa. */
export function rebatePertoDe(cartao: ChaveDaMecanica): FormaDaArea | null {
  return mecanicaDoCartao(cartao)?.rebate?.perto ?? null
}

/** F2 (fatia B): o aviso ao cair a 0 de um dos cartões (o primeiro que tem), com o id dele; `null` = nenhum. */
export function avisoAoCairDe(cartoesIds: readonly string[]): { cartaoId: string; texto: string } | null {
  for (const cartaoId of cartoesIds) {
    const texto = mecanicaDoCartao(cartaoId)?.avisoAoCair
    if (texto !== undefined) return { cartaoId, texto }
  }
  return null
}

/** F2 (fatia D, Projeção Letal): o perfurante pela resposta (a última que casa vence) ou o fixo da tabela; `null` = vale o da mira. */
export function perfuranteDaMecanica(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): boolean | null {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null) return null
  let pelaResposta: boolean | null = null
  for (const regra of mecanica.respostasMudam ?? []) {
    if (respostas?.[regra.chave] !== regra.valor) continue
    if (regra.perfurante !== undefined) pelaResposta = regra.perfurante
    // Rework das habilidades (D3): a resposta com perfuração em % deixa o golpe perfurante (só aquela parte direto no HP).
    else if (regra.perfuracao !== undefined) pelaResposta = true
  }
  return pelaResposta ?? mecanica.perfurante ?? null
}

/** Rework das habilidades (D3, a Pergunta na hora): a perfuração em % da resposta (a última que casa vence); `null` = nenhuma resposta muda a perfuração. */
export function perfuracaoDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): number | null {
  if (respostas === undefined) return null
  let perfuracao: number | null = null
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] !== regra.valor) continue
    if (regra.perfuracao !== undefined) perfuracao = regra.perfuracao
    // "Todo o dano direto no HP" (o perfurante da resposta) vence a perfuração parcial da técnica.
    else if (regra.perfurante === true) perfuracao = PERFURACAO_TOTAL
  }
  return perfuracao
}

/** A perfuração inteira: todo o dano passa do Escudo (o golpe perfurante sem porcentagem). */
const PERFURACAO_TOTAL = 100

/**
 * F2 (fatia D, Explosão): a disputa que o app rola LOGO AO USAR, antes do
 * dano; `null` = nenhuma. Construtor C4: pelo cartão, também o teste da
 * técnica montada (pelo id, só a tabela à mão).
 */
export function disputaNoUso(cartao: ChaveDaMecanica): DisputaAMao | null {
  const disputa = mecanicaDoCartao(cartao)?.disputa
  return disputa !== undefined && disputa.quando === 'uso' ? disputa : null
}

/**
 * F2 (fatia D): a reação da tabela (Armadura Humana, Giro da Lança); `null` = a de sempre, lida do texto.
 * Rework das habilidades (D3): com a peça Devolve o golpe, as saídas já levam o que volta em quem bateu.
 */
export function reacaoAMaoDe(cartao: ChaveDaMecanica): ReacaoAMao | null {
  const mecanica = mecanicaDoCartao(cartao)
  const reacao = mecanica?.reacao ?? null
  return reacao === null || mecanica?.devolve === undefined ? reacao : reacaoComODevolve(reacao, mecanica.devolve)
}

/**
 * D3 (a peça Devolve o golpe): a defesa de sempre (`reacao.saidas`) e o que volta em quem bateu (o
 * dano que ficou ÷ `divididoPor`, mais o atributo `soma` de quem reage). Sem escolha, a defesa também
 * devolve; com escolha, a pessoa escolhe entre defender (só a defesa) e devolver (toma o golpe inteiro
 * e devolve), como "Atacar e devolver" da Armadura Humana. A reação que rola o d20 fica como era.
 */
function reacaoComODevolve(reacao: ReacaoAMao, devolve: DevolveAMao): ReacaoAMao {
  if (devolve.volta !== undefined) return reacaoComAVolta(reacao, devolve.escolha, devolve.volta)
  const defesas = reacao.saidas
  if (defesas === undefined || defesas.length === 0) return reacao
  const volta: Pick<SaidaDaReacaoAMao, 'devolveDividido' | 'devolveSoma'> = { devolveDividido: devolve.divididoPor, ...(devolve.soma === undefined ? {} : { devolveSoma: devolve.soma }) }
  if (!devolve.escolha) return { ...reacao, saidas: defesas.map((saida) => ({ ...saida, ...volta })) }
  const comSoma = devolve.soma === undefined ? '' : ` + ${devolve.soma}`
  // A saída do fio precisa ser outra que a da defesa: "contra", como na Armadura Humana; a defesa já em "contra" devolve por "cheio".
  const saida: SaidaDaTecnica = defesas.some((defesa) => defesa.saida === 'contra') ? 'cheio' : 'contra'
  const devolver: SaidaDaReacaoAMao = { saida, rotulo: `Devolver ÷ ${devolve.divididoPor}${comSoma}`, noAlvo: 'cheio', fator: 1, ...volta }
  return { ...reacao, saidas: [...defesas, devolver] }
}

/**
 * L3 (o Devolve combinável): a defesa da linha Reação E o que volta. Sem escolha, cada defesa leva a volta; com escolha,
 * quem reage escolhe "só defender" (a defesa) ou "defender e devolver" (a mesma defesa com a volta, numa saída do fio que a
 * defesa não usa). O d20 da reação leva a volta junto: o dado decide, sem a escolha.
 */
function reacaoComAVolta(reacao: ReacaoAMao, escolha: boolean, volta: VoltaDoGolpe): ReacaoAMao {
  if (reacao.rolagem !== undefined) return { ...reacao, rolagem: { ...reacao.rolagem, volta } }
  const defesas = reacao.saidas
  if (defesas === undefined || defesas.length === 0) return reacao
  if (!escolha) return { ...reacao, saidas: defesas.map((saida) => ({ ...saida, rotulo: `${saida.rotulo} e ${textoDaVolta(volta)}`, volta })) }
  const usadas = new Set(defesas.map((defesa) => defesa.saida))
  const livres = SAIDAS_DA_VOLTA.filter((saida) => !usadas.has(saida))
  const comVolta = defesas.flatMap((defesa, indice): SaidaDaReacaoAMao[] => {
    const saida = livres[indice]
    return saida === undefined ? [] : [{ ...defesa, saida, rotulo: `${defesa.rotulo} e ${textoDaVolta(volta)}`, volta }]
  })
  return { ...reacao, saidas: [...defesas, ...comVolta] }
}

/** As saídas do fio que a "defender e devolver" pode usar (a da defesa fica com ela), na ordem do Devolve de antes. */
const SAIDAS_DA_VOLTA: readonly SaidaDaTecnica[] = ['contra', 'cheio', 'metade', 'esquiva']


/** F2 (fatia D, Imbuir Fogo com a Ignição): por que a resposta não vale com as formas ligadas (`ativos` = os `cartoesAtivos` da ficha), ou `null`. */
export function motivoDaRespostaVetada(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined, ativos: readonly string[]): string | null {
  // Migração das habilidades (P1): pelo cartão, para o veto da técnica montada (a peça Pergunta) valer como o da tabela.
  const veto = mecanicaDoCartao(cartao)?.respostaVetada
  if (veto === undefined || respostas?.[veto.chave] !== veto.valor || !ativos.includes(veto.formaId)) return null
  return veto.motivo
}

/** F2 (fatia D): as perguntas como a mira mostra com as formas ligadas: a opção vetada some (a Ignição ligada deixa só "Não" no fogo). */
export function perguntasComAsFormas(perguntas: readonly PerguntaNaHora[], cartao: ChaveDaMecanica, ativos: readonly string[]): PerguntaNaHora[] {
  const veto = mecanicaDoCartao(cartao)?.respostaVetada
  if (veto === undefined || !ativos.includes(veto.formaId)) return [...perguntas]
  return perguntas.map((pergunta) => (pergunta.chave === veto.chave && pergunta.tipo === 'opcoes' ? { ...pergunta, opcoes: pergunta.opcoes.filter((opcao) => opcao.valor !== veto.valor) } : pergunta))
}

/** F2 (fatia D, Ignição): os Usos desta forma contam os ataques adicionais da batalha, não as vezes que ela liga. */
export function usosContamOAdicional(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.usosContamOAdicional === true
}

/** F2 (fatia D, Revigorar): a limpeza da técnica; `null` = a técnica não limpa. */
export function limpezaDe(cartao: ChaveDaMecanica): LimpezaAMao | null {
  return mecanicaDoCartao(cartao)?.limpa ?? null
}

/** F2 (revisão da fatia D, Revigorar): a fórmula da cura com a carga que o golpe gastou (3 = "Espírito * 3"); sem fórmula para a carga, a `cura`. */
export function formulaDaCura(limpeza: LimpezaAMao, carga: number): string {
  const porCarga = carga === 1 || carga === 2 || carga === 3 ? limpeza.porCarga?.[carga] : undefined
  return porCarga ?? limpeza.cura
}

/** F2 (revisão da fatia D): a técnica mantida (Giro, Campo); `null` = usar marca a recarga na hora, como sempre. */
export function mantidaDe(cartao: ChaveDaMecanica): MantidaAMao | null {
  return mecanicaDoCartao(cartao)?.mantida ?? null
}

/**
 * F2 (revisão da fatia D, Campo): usar a técnica gasta a Concentração
 * guardada? A que dá carga por vez não gasta; F2 (fatia F, Florescer): a que
 * não aceita Concentração também não (nem a usa).
 */
export function gastaACarga(cartao: ChaveDaMecanica | null): boolean {
  if (cartao === null) return true
  if (mantidaDe(cartao)?.cargaPorVez === true || mecanicaDoCartao(cartao)?.semConcentracao === true) return false
  // Fase 5 (B21): a técnica montada que nada muda com a Concentração (sem dano que multiplica, cura e CD sem carga) não gasta a guardada.
  const pecas = typeof cartao === 'string' ? null : pecasDoCartao(cartao)
  return pecas === null || pecasUsamACarga(pecas)
}

/**
 * U5 (plano de 10/11): de qual ficha cada CÓPIA veio (id da cópia → id da
 * ficha de verdade). A Arena de Testes e o treino do site lutam com cópias de
 * id novo (`copiaDaFicha`, a mesa em memória do treino), e a linha presa à
 * ficha (`ficha:<id>`: a esquiva normal da Ryoko, a pergunta da arma do
 * Siegfried) era procurada pelo id da cópia: sumia. Quem cria a cópia registra
 * a origem (`registrarCopiaDaFicha`); `chavesDoDono` monta a chave com ela.
 * Com teto: quem esquecer de `esquecerCopiaDaFicha` não enche a memória (o
 * servidor do treino fica de pé por muito tempo).
 */
const origemDasCopias = new Map<string, string>()
/** U5: quantas cópias o registro guarda; passou, a mais antiga sai. Uma luta usa poucas dezenas. */
export const COPIAS_REGISTRADAS_MAX = 2_000

/**
 * U5: `copiaId` é cópia da ficha `origemId`: as mecânicas presas à ficha de
 * origem valem na cópia. Cópia de cópia aponta para a primeira origem. Chamar
 * de novo com a mesma cópia troca a origem. Quem cria a cópia chama (a Arena:
 * `arenaStore`; o treino do site: a mesa em memória).
 */
export function registrarCopiaDaFicha(copiaId: string, origemId: string): void {
  const origem = origemDaFicha(origemId)
  if (origem === copiaId) return
  origemDasCopias.delete(copiaId)
  origemDasCopias.set(copiaId, origem)
  // O Map guarda a ordem de entrada: a primeira chave é a mais antiga.
  for (const antiga of origemDasCopias.keys()) {
    if (origemDasCopias.size <= COPIAS_REGISTRADAS_MAX) break
    origemDasCopias.delete(antiga)
  }
}

/** U5: a cópia saiu (a luta acabou): a chave dela volta a ser a do próprio id. */
export function esquecerCopiaDaFicha(copiaId: string): void {
  origemDasCopias.delete(copiaId)
}

/** U5: o id da ficha de verdade de `personagemId`: a origem registrada da cópia, ou o próprio id (a ficha não é cópia). */
export function origemDaFicha(personagemId: string): string {
  return origemDasCopias.get(personagemId) ?? personagemId
}

/**
 * F2 (fatia E): as chaves da tabela que valem para o dono: os ids dos cartões
 * da ficha (todas as abas), a da raça (`raca:ogro`, sem acento nem caixa) e a
 * da ficha (`ficha:<id>`). Quem lê "os cartões do dono" (as perguntas de todo
 * golpe, o Atacar melhorado) passa por aqui. U5: a chave da ficha usa o id da
 * ficha de ORIGEM (`origemDaFicha`), para valer nas cópias da Arena e do treino.
 *
 * Rework das habilidades (PLANO.md D4): os cartões vão como CARTÃO, não como id: o montado (com
 * `mecanica`) dá a linha das peças (`mecanicaDoCartao`), o de texto cai na tabela pelo id como antes.
 * As chaves da raça e da ficha seguem texto. O id de cada uma: `idDaChave`.
 */
export function chavesDoDono(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'>): ChaveDaMecanica[] {
  const cartoes: ChaveDaMecanica[] = Object.values(personagem.abas).flat()
  const raca = normalizar(personagem.escolhas.raca ?? '').trim()
  return [...cartoes, ...(raca.length === 0 ? [] : [`${CHAVE_DA_RACA}${raca}`]), `${CHAVE_DA_FICHA}${origemDaFicha(personagem.id)}`]
}

/** D4: o id da chave (o do cartão, ou a chave de texto da raça e da ficha como veio). */
export function idDaChave(chave: ChaveDaMecanica): string {
  return typeof chave === 'string' ? chave : chave.id
}

/**
 * D4: os cartões ligados agora (`cartoesAtivos`, as formas) como CARTÃO (o montado dá a linha das
 * peças). O id que não acha cartão na ficha segue como id (a tabela por id, como antes).
 */
export function cartoesLigados(personagem: Pick<Personagem, 'abas' | 'cartoesAtivos'>): ChaveDaMecanica[] {
  const porId = cartoesPeloId(personagem.abas)
  return personagem.cartoesAtivos.map((id) => porId.get(id) ?? id)
}

/**
 * B1 do balanceador (otimização, sem mudar regra): o índice id → cartão das abas, montado uma vez por objeto `abas`
 * (a luta do treino o pedia a cada passo para cada ficha). Invariante: as abas mudam por cópia, nunca no lugar.
 */
const CARTOES_PELO_ID = new WeakMap<Personagem['abas'], ReadonlyMap<string, CartaoDaFicha>>()

function cartoesPeloId(abas: Personagem['abas']): ReadonlyMap<string, CartaoDaFicha> {
  const guardado = CARTOES_PELO_ID.get(abas)
  if (guardado !== undefined) return guardado
  const porId = new Map(Object.values(abas).flatMap((lista) => lista.map((cartao): [string, CartaoDaFicha] => [cartao.id, cartao])))
  CARTOES_PELO_ID.set(abas, porId)
  return porId
}

/** Kit magnético (E3): as Resiste das passivas montadas do dono, na ordem das chaves. */
export function resistesDoDono(chaves: readonly ChaveDaMecanica[]): ResisteAMao[] {
  return chaves.flatMap((chave) => {
    const resiste = mecanicaDoCartao(chave)?.resiste
    return resiste === undefined ? [] : [resiste]
  })
}

/**
 * Kit magnético (E3): o Mover do golpe com a resposta da Pergunta: a resposta que puxa ou empurra troca o rumo e as
 * casas (o teste, a colisão e a condição seguem os do efeito Mover, se houver); a resposta que não move (`null`) tira o
 * Mover. Sem resposta que diga nada: o Mover da técnica. `undefined` = ninguém anda.
 */
export function moverDoGolpe(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): MoverDoGolpe | undefined {
  const mecanica = mecanicaDoCartao(cartao)
  const base = mecanica?.mover
  if (respostas === undefined) return base
  for (const regra of mecanica?.respostasMudam ?? []) {
    if (regra.mover === undefined || respostas[regra.chave] !== regra.valor) continue
    if (regra.mover === null) return undefined
    // L7 (MOV): a resposta que puxa ou empurra não é troca de lugar (o `ate` da base sai; o "a partir do centro" fica).
    const daBase: Partial<MoverDoGolpe> = base === undefined || base.quem === 'quemUsa' ? {} : base
    const { ate: _ate, pelo: _pelo, metal: _metal, ...semARumoNovo } = daBase
    return { ...semARumoNovo, quem: 'alvo', rumo: regra.mover.rumo, casas: regra.mover.casas }
  }
  return base
}

/**
 * F2 (fatia E): a raça do dono na tabela (a primeira chave com `raca` que vale agora); `null` = a raça não faz nada no
 * app. L4 (SOS 1): a raça com "Enquanto" só vale com o retrato do dono (`dono`) cumprindo o estado; sem retrato, não liga.
 */
export function racaDoDono(chaves: readonly ChaveDaMecanica[], dono: QuemUsaNoContexto | null = null): RacaAMao | null {
  for (const chave of chaves) {
    const raca = mecanicaDoCartao(chave)?.raca
    if (raca !== undefined && enquantoVale(raca.enquanto, dono)) return raca
  }
  return null
}

/**
 * L4 (SOS 1): o que o Muda atributo das passivas montadas do dono soma AGORA, por alvo do mod (o "Enquanto" conferido
 * nesta leitura com o retrato do dono, montado só quando alguma passiva tem "Enquanto"). Nenhuma = `{}`.
 */
export function bonusDasPassivas(chaves: readonly ChaveDaMecanica[], donoAgora: () => QuemUsaNoContexto | null): Record<string, ParteDoBonus[]> {
  const bonus: Record<string, ParteDoBonus[]> = {}
  let dono: QuemUsaNoContexto | null | undefined
  for (const chave of chaves) {
    const atributos = mecanicaDoCartao(chave)?.atributosDaPassiva
    if (atributos === undefined) continue
    if (atributos.enquanto !== undefined && dono === undefined) dono = donoAgora()
    if (!enquantoVale(atributos.enquanto, dono ?? null)) continue
    for (const mod of atributos.mods) bonus[mod.alvo] = [...(bonus[mod.alvo] ?? []), { nome: atributos.nome, delta: mod.delta }]
  }
  return bonus
}

/** F2 (fatia E, Superioridade do Ogro): o dano recebido que a raça tira; `null` = nenhum. */
export function reducaoDaRaca(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'>, dono: QuemUsaNoContexto | null = null): { nome: string; porcento: number } | null {
  return racaDoDono(chavesDoDono(personagem), dono)?.reducao ?? null
}

/**
 * F2 (fatia E, Orgulho dos Ogros): as saídas da reação que a raça tira (só
 * Defender e Receber), menos na ficha com `esquivaNormal` (a Ryoko). Vazio =
 * nenhuma.
 */
export function saidasTiradasDoDono(chaves: readonly ChaveDaMecanica[], dono: QuemUsaNoContexto | null = null): SaidaDaReacao[] {
  if (racaDoDono(chaves, dono)?.soDefende !== true) return []
  return chaves.some((chave) => mecanicaDoCartao(chave)?.esquivaNormal === true) ? [] : ['esquiva', 'contra']
}

/** F2 (fatia E): a técnica corpo a corpo da tabela; `null` = não é (ou não está na tabela). */
export function corpoACorpoDe(cartao: ChaveDaMecanica): CorpoACorpoAMao | null {
  return mecanicaDoCartao(cartao)?.corpoACorpo ?? null
}

/**
 * F2 (fatia E, Força Aumentada do Ogro): o dano corpo a corpo que a raça soma
 * neste golpe. `cartaoId` `null` = o Atacar, que soma quando `atacarCorpoACorpo`
 * (sem arma, ou arma que não atira nem é de arremesso); a técnica soma só
 * com `corpoACorpo.somaDaRaca`.
 */
export function somaCorpoACorpo(chaves: readonly ChaveDaMecanica[], cartaoId: ChaveDaMecanica | null, atacarCorpoACorpo: boolean, dono: QuemUsaNoContexto | null = null): number {
  const soma = racaDoDono(chaves, dono)?.somaCorpoACorpo ?? 0
  if (soma <= 0) return 0
  if (cartaoId === null) return atacarCorpoACorpo ? soma : 0
  return corpoACorpoDe(cartaoId)?.somaDaRaca === true ? soma : 0
}

/** F2 (fatia E, Forma Híbrida): a forma liga em ordem dentro do grupo (uma Parte por vez). */
export function partesEmOrdem(cartaoId: string): boolean {
  return mecanicaDoCartao(cartaoId)?.partesEmOrdem === true
}

/**
 * F2 (fatia E, Fúria do Dragão): usar a técnica liga a Parte seguinte. Migração das habilidades (P4, R2): pelo CARTÃO, para
 * a técnica montada (o efeito "sobe a Parte da forma") valer; pelo id, só a tabela à mão, como antes.
 */
export function sobeDeParte(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.sobeDeParte === true
}

/** F2 (fatia E, Recuperação de forças): a técnica de reação vale também contra golpe Overload. */
export function reageContraOverload(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.reacao?.contraOverload === true
}

/** F2 (revisão da fatia E, Recuperação de forças): a técnica de reação vale também contra golpe Surpresa. */
export function reageContraSurpresa(cartao: ChaveDaMecanica): boolean {
  return mecanicaDoCartao(cartao)?.reacao?.contraSurpresa === true
}

/** F2 (revisão da fatia E, Recuperação de forças): o motivo de a reação com a técnica ser só do mestre; `null` = o jogador também usa. */
export function soOMestreReage(cartao: ChaveDaMecanica): string | null {
  return mecanicaDoCartao(cartao)?.reacao?.soOMestre ?? null
}

/** F2 (fatia F): o dono pede a arma nas técnicas com "Dano da Arma" (a linha da ficha do Siegfried). */
export function perguntaAArma(chaves: readonly ChaveDaMecanica[]): boolean {
  return chaves.some((chave) => mecanicaDoCartao(chave)?.perguntaAArma === true)
}

/**
 * ITENS REFEITOS, E6b (decisão 13): a técnica sem regra própria: não é montada (sem peças), não tem
 * linha à mão e não tem Dano escrito. O que ela pede da mochila sai pelos requisitos, como nas outras,
 * e o efeito o mestre narra.
 */
export function tecnicaSemRegraPropria(cartao: CartaoDaFicha): boolean {
  if (pecasDoCartao(cartao) !== null || mecanicaDoCartao(cartao) !== null) return false
  const dano = normalizar(cartao.campos[CAMPO_DO_DANO] ?? '').trim()
  return dano === '' || dano === '-'
}

/** O item que a técnica gasta a cada uso (o Kit Médico da Medicina): o nome, os ids do Acervo que contam e quantos por uso. */
export interface ItemQueATecnicaGasta {
  nome: string
  ids: ReadonlySet<string>
  porUso: number
}

/** O item que a técnica gasta; `null` = não gasta item. */
export function itemQueATecnicaGasta(cartao: ChaveDaMecanica, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): ItemQueATecnicaGasta | null {
  const linha = mecanicaDoCartao(cartao)
  const nome = linha?.gastaItem
  if (linha === null || nome === undefined) return null
  // Fase 5: a peça pode gastar mais de 1 por uso e dizer o id do item no Acervo.
  return { nome, ids: linha.gastaItemId === undefined ? idsDoItem : new Set([...idsDoItem, linha.gastaItemId]), porUso: linha.gastaItemQuantos ?? 1 }
}

/**
 * F2 (fatia F, Medicina): quantos do item que a técnica gasta a mochila tem;
 * `null` = a técnica não gasta item. Conta a `quantidade` de cada vaga
 * (ausente = 1): 3 kits empilhados são 3. FRENTE A (25/11/2026): o uso tira o
 * item da mochila de verdade (`gastarConsumivelNaMesa`), então a sobra é a
 * mochila, sem descontar os usos da batalha (contaria o kit gasto 2 vezes).
 */
export function itensQueSobram(
  cartao: ChaveDaMecanica,
  mochila: readonly { nome: string; quantidade?: number; itemId?: string }[] | undefined,
  idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM,
): { nome: string; sobram: number; porUso?: number } | null {
  const item = itemQueATecnicaGasta(cartao, idsDoItem)
  if (item === null) return null
  const sobram = quantosDoConsumivel(mochila ?? [], item.nome, item.ids)
  return item.porUso === 1 ? { nome: item.nome, sobram } : { nome: item.nome, sobram, porUso: item.porUso }
}

const SEM_IDS_DO_ITEM: ReadonlySet<string> = new Set()

/** O que a conta do consumível lê de cada vaga. */
type VagaDoConsumivel = { nome: string; quantidade?: number; itemId?: string }

/** A vaga é do consumível `nome` (regra de `quantosDoConsumivel`)? */
function vagaEhDoConsumivel(mochila: readonly VagaDoConsumivel[], nome: string, idsDoItem: ReadonlySet<string>): (item: VagaDoConsumivel) => boolean {
  const procurado = normalizar(nome).trim()
  const peloNome = (item: { nome: string }): boolean => normalizar(item.nome).trim() === procurado
  const ids = new Set(idsDoItem)
  for (const item of mochila) if (item.itemId !== undefined && peloNome(item)) ids.add(item.itemId)
  return (item) => (item.itemId !== undefined && ids.has(item.itemId)) || (item.itemId === undefined && peloNome(item))
}

/** A primeira vaga do consumível com algo dentro, de onde o uso tira 1; `undefined` = acabou. */
export function vagaDoConsumivel<T extends VagaDoConsumivel>(mochila: readonly T[], nome: string, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): T | undefined {
  const eh = vagaEhDoConsumivel(mochila, nome, idsDoItem)
  return mochila.find((item) => (item.quantidade ?? 1) > 0 && eh(item))
}

/**
 * COISA x REGRA (Fase 5): quantos do consumível `nome` a mochila tem, pela
 * COISA do Acervo (`itemId`) e com o nome como reserva. A coisa é o Kit
 * Médico quando o id dela está em `idsDoItem` (quem chama sabe pelo Acervo ou
 * pela regra ligada do livro) ou quando alguma vaga dela tem o nome do
 * consumível: as outras vagas da mesma coisa contam junto, mesmo com outro
 * nome. Vaga sem `itemId` (pino "!", ficha de antes) conta só pelo nome.
 * Soma a `quantidade` de cada vaga (ausente = 1).
 */
export function quantosDoConsumivel(mochila: readonly VagaDoConsumivel[], nome: string, idsDoItem: ReadonlySet<string> = SEM_IDS_DO_ITEM): number {
  const eh = vagaEhDoConsumivel(mochila, nome, idsDoItem)
  return mochila.reduce((soma, item) => (eh(item) ? soma + (item.quantidade ?? 1) : soma), 0)
}

/**
 * F2 (fatia F, Florescer): por que algum alvo não tem o selo que a técnica
 * pede (pelo nome, sem acento nem caixa), ou `null`. `selosDoAlvo` = os nomes
 * dos selos de cada alvo marcado.
 */
export function motivoDoSeloPedido(cartao: ChaveDaMecanica, selosDosAlvos: readonly (readonly string[])[], etiquetasDosAlvos: readonly (readonly string[])[] = []): string | null {
  const pedido = mecanicaDoCartao(cartao)?.soContraOSelo
  if (pedido === undefined) return null
  return selosDosAlvos.length === 0 || selosDosAlvos.some((nomes, i) => !alvoTemOPedido(pedido, nomes, etiquetasDosAlvos[i] ?? [])) ? pedido.motivo : null
}

/** Kit magnético (lacuna 4): o alvo tem o selo OU a etiqueta pedidos (basta um). Uma função para o host e a mira. */
export function alvoTemOPedido(pedido: { nome?: string; etiqueta?: string }, selos: readonly string[], etiquetas: readonly string[]): boolean {
  const nome = pedido.nome === undefined ? null : normalizar(pedido.nome).trim()
  if (nome !== null && selos.some((outro) => normalizar(outro).trim() === nome)) return true
  return pedido.etiqueta !== undefined && temEtiqueta(etiquetas, pedido.etiqueta)
}

/**
 * F2 (fatia F, Melodia): o dano a mais do dono neste alvo, pelos selos de
 * passiva que ELE pôs ali na opção principal (`opcao` ausente) de um cartão
 * com `contraOSeloDaPassiva`. 0 = nenhum.
 */
export function somaContraOSelo(selos: readonly Pick<SeloDaBatalha, 'tokenId' | 'cartaoId' | 'donoId' | 'opcao'>[] | undefined, alvoTokenId: string, donoPersonagemId: string | null, cartoesDoDono: readonly ChaveDaMecanica[] = []): number {
  if (donoPersonagemId === null) return 0
  return (selos ?? []).reduce((soma, selo) => {
    const { cartaoId } = selo
    if (selo.tokenId !== alvoTokenId || selo.donoId !== donoPersonagemId || cartaoId === undefined || selo.opcao !== undefined) return soma
    // P11 (migração das habilidades, R2): a passiva MONTADA pelo cartão da ficha do dono; sem ele, pelo id, como antes.
    const chave = cartoesDoDono.find((candidata) => idDaChave(candidata) === cartaoId) ?? cartaoId
    return soma + (mecanicaDoCartao(chave)?.contraOSeloDaPassiva?.dano ?? 0)
  }, 0)
}

/**
 * F2 (fatia F, CAÇA): por que o Evoluir não vale sem o selo da passiva pedida (posto pelo dono, na opção principal), ou
 * `null`. P12 (migração das habilidades, R2): pelo cartão, também a técnica montada (pelo id, só a tabela à mão).
 */
export function motivoDoEvoluirPelaMecanica(cartao: ChaveDaMecanica, selos: readonly Pick<SeloDaBatalha, 'cartaoId' | 'donoId' | 'opcao'>[] | undefined, donoPersonagemId: string): string | null {
  const pede = mecanicaDoCartao(cartao)?.evoluirPede
  if (pede === undefined) return null
  const ligada = (selos ?? []).some((selo) => selo.cartaoId === pede.cartaoId && selo.donoId === donoPersonagemId && selo.opcao === undefined)
  return ligada ? null : pede.motivo
}

/** F2 (fatia F, Chamas Celestes): o custo pela porcentagem do máximo (para baixo); `null` = vale o texto da ficha. */
export function custoPeloMaximo(cartao: ChaveDaMecanica, maximos: Readonly<Record<string, number>> | undefined): { recurso: 'sp' | 'hp'; valor: number } | null {
  const regra = mecanicaDoCartao(cartao)?.custoDoMaximo
  const maximo = regra === undefined ? undefined : maximos?.[regra.recurso]
  if (regra === undefined || maximo === undefined) return null
  return { recurso: regra.recurso, valor: Math.floor((maximo * regra.porcento) / 100) }
}

/** F2 (fatia F): a porcentagem de um máximo, para baixo (3% de 900 = 27). */
export function porcentoDoMaximo(maximo: number, porcento: number): number {
  return Math.max(0, Math.floor((maximo * porcento) / 100))
}

/** F2b (Imbuir Fogo do Siegfried): o que as respostas SOMAM no dano de cada alvo, por cima da fórmula; 0 = nada. */
export function somaDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): number {
  if (respostas === undefined) return 0
  return (mecanicaDoCartao(cartao)?.respostasMudam ?? []).reduce((soma, regra) => (regra.soma !== undefined && respostas[regra.chave] === regra.valor ? soma + regra.soma : soma), 0)
}

/** F2b (Ignição): o fator da Velocidade pelas formas ligadas (D4: `cartoesLigados`); 1 = nenhuma muda. */
export function fatorDaVelocidade(ativos: readonly ChaveDaMecanica[]): number {
  return ativos.reduce((fator, cartao) => fator * (mecanicaDoCartao(cartao)?.velocidade ?? 1), 1)
}

/** F2b (A Caçada Começa): quantas vezes do dono a forma dura depois da vez em que ligou; `null` = até alguém desfazer. D4: passe o cartão. */
export function vezesDaForma(cartao: ChaveDaMecanica): number | null {
  return mecanicaDoCartao(cartao)?.duraVezesDoDono ?? null
}

/** F2b (A Caçada Começa): alguma forma ligada (D4: `cartoesLigados`) faz todo golpe do dono ser Overload. */
export function golpesSaoOverload(ativos: readonly ChaveDaMecanica[]): boolean {
  return ativos.some((cartao) => mecanicaDoCartao(cartao)?.golpesSaoOverload === true)
}

/** F2 (fatia F, Doença das Trevas): a porcentagem do HP máximo que o dono perde no fim da vez em que agiu; `null` = nenhuma. */
export function perdaNoFimDaVez(chaves: readonly ChaveDaMecanica[]): { cartaoId: string; hpPorcento: number } | null {
  for (const chave of chaves) {
    const perde = mecanicaDoCartao(chave)?.perdeNoFimDaVez
    if (perde !== undefined) return { cartaoId: idDaChave(chave), hpPorcento: perde.hpPorcento }
  }
  return null
}

// ─── Rework das habilidades (PLANO.md E3): o motor do golpe lê as peças novas pela linha ───
// Tudo aqui lê só campos de `MecanicaAMao` (a tradução da E1, `mecanica/leitura.ts`): a linha da tabela
// à mão e o cartão de texto não têm esses campos, e por isso seguem como antes.

/**
 * D7: o que está ligado no dono agora. `tecnicas` = os cartões "Ligar e manter" ligados (o selo
 * `ligada` dele, `ligadasDoDono`); `formas` = os `cartoesAtivos` (o veto da forma no Imbuir).
 */
export interface LigadasDoDono {
  tecnicas: ReadonlySet<string>
  formas: readonly string[]
  /** Kit magnético (lacuna 14): o golpe de agora; com ele, o Imbuir só vale se o golpe passa no "Vale em". Ausente = não confere. */
  fatos?: FatosDoGolpe
}

/** Nada ligado: quem chama sem o estado da batalha (o Imbuir não pergunta). */
export const NADA_LIGADO: LigadasDoDono = { tecnicas: new Set<string>(), formas: [] }

/** D7: as técnicas "Ligar e manter" ligadas de `personagemId` (o selo `ligada` posto nele ao ligar) e as formas ligadas dele. */
export function ligadasDoDono(selos: readonly Pick<SeloDaBatalha, 'ligada' | 'donoId' | 'cartaoId'>[] | undefined, personagemId: string | null, formas: readonly string[]): LigadasDoDono {
  const tecnicas = new Set<string>()
  if (personagemId === null) return { tecnicas, formas }
  for (const selo of selos ?? []) {
    if (selo.ligada === true && selo.donoId === personagemId && selo.cartaoId !== undefined) tecnicas.add(selo.cartaoId)
  }
  return { tecnicas, formas }
}

/**
 * O veto da forma no Imbuir (F2, Ignição): a forma ligada que veta o "sim" de uma pergunta da tabela
 * (o "Imbuir fogo?" com a Ignição) veta também o elemento do Imbuir com o mesmo nome (o Fogo).
 */
function elementosVetados(cartoesDoDono: readonly ChaveDaMecanica[], formas: readonly string[]): Set<string> {
  const vetados = new Set<string>()
  if (formas.length === 0) return vetados
  for (const chave of cartoesDoDono) {
    const veto = mecanicaDoCartao(chave)?.respostaVetada
    if (veto !== undefined && veto.valor === 'sim' && formas.includes(veto.formaId)) vetados.add(normalizar(veto.chave).trim())
  }
  return vetados
}

/**
 * D7 (a peça Imbuir): o Imbuir que vale agora, o da primeira técnica ligada do dono que imbui, sem os
 * elementos que a forma ligada veta. `null` = nenhuma técnica que imbui está ligada. B5 do balanceador: o robô lê daqui
 * qual elemento responder (`lib/treino/roboDosItens.ts`).
 */
export function imbuirLigado(cartoesDoDono: readonly ChaveDaMecanica[], ligadas: LigadasDoDono): (ImbuirAMao & { cartaoId: string }) | null {
  if (ligadas.tecnicas.size === 0) return null
  for (const chave of cartoesDoDono) {
    const cartaoId = idDaChave(chave)
    const imbuir = ligadas.tecnicas.has(cartaoId) ? mecanicaDoCartao(chave)?.imbuir : undefined
    if (imbuir === undefined) continue
    // Kit magnético: o "Vale em" do Imbuir (o mesmo filtro de golpe do acumulador).
    if (ligadas.fatos !== undefined && !golpeVale(imbuir.valeEm, ligadas.fatos)) continue
    const vetados = elementosVetados(cartoesDoDono, ligadas.formas)
    if (vetados.size === 0) return { ...imbuir, cartaoId }
    const elementos = imbuir.elementos.filter((elemento) => !vetados.has(elemento.valor))
    const pergunta: PerguntaNaHora = imbuir.pergunta.tipo === 'opcoes' ? { ...imbuir.pergunta, opcoes: imbuir.pergunta.opcoes.filter((opcao) => !vetados.has(opcao.valor)) } : imbuir.pergunta
    return { pergunta, elementos, cartaoId }
  }
  return null
}

/**
 * D3: o elemento que a resposta do "Imbuir?" escolheu, com a condição dele já com o cartão do Imbuir
 * (`cartaoId`); o "Não", sem resposta ou sem Imbuir ligado = `null` (não muda nem cobra nada).
 */
function elementoEscolhido(imbuir: (ImbuirAMao & { cartaoId: string }) | null, respostas: RespostasDoPedido): ElementoAMao | null {
  if (imbuir === null) return null
  const escolha = respostas[imbuir.pergunta.chave]
  if (escolha === undefined || escolha === RESPOSTA_SEM_IMBUIR) return null
  const elemento = imbuir.elementos.find((candidato) => candidato.valor === escolha)
  if (elemento === undefined) return null
  return elemento.selo === undefined ? elemento : { ...elemento, selo: { ...elemento.selo, cartaoId: imbuir.cartaoId } }
}

/** O selo de uma regra que põe condição (a do tipo do golpe), com o teste do "com teste"; o "só o tipo" não põe nada. */
function seloDaRegra(nome: string, regra: RegraQuePoeCondicao, porVez: number): SeloDoGolpe | null {
  if (regra.quando === 'soTipo') return null
  const selo: SeloDoGolpe = { nome, turnos: regra.vezes, natureza: 'debuff' }
  if (porVez > 0) selo.porVez = porVez
  if (regra.quando === 'teste') {
    const teste = regra.teste ?? TESTE_DO_TIPO_DE_PARTIDA
    selo.pega = { atributoId: teste.atributo, cd: cdDoTeste(teste.cd) }
  }
  return selo
}

/**
 * D3 (a Pergunta na hora "bate como"): o selo do tipo que a resposta dá ao golpe, pela tabela do tipo
 * do golpe (`CONDICAO_DO_TIPO`, `REGRA_DE_PARTIDA`): Impacto deixa Atordoado (com o teste de
 * partida), Cortante deixa Sangrando; o Perfurante não põe selo (a perfuração vem da resposta).
 */
function seloDoTipoQueBate(tipo: TipoQueBate): SeloDoGolpe | null {
  switch (tipo) {
    case 'impacto':
      return seloDaRegra(CONDICAO_DO_TIPO.impacto, REGRA_DE_PARTIDA.impacto, 0)
    case 'cortante':
      return seloDaRegra(CONDICAO_DO_TIPO.cortante, REGRA_DE_PARTIDA.cortante, REGRA_DE_PARTIDA.cortante.porVez)
    case 'perfurante':
      return null
  }
}

/**
 * D3: como a técnica montada bate pela escolha gravada (`golpe.bate`); `null` = sem tipo, cartão de texto ou linha da tabela.
 * A linha (`MecanicaAMao`) não guarda o tipo de partida (`pecasParaOMotor` o desmancha em selos e no
 * perfurante), e a resposta que troca o tipo precisa dele para tirar o selo do tipo de antes e para o
 * "+N nos golpes físicos" da raça: por isso aqui se lê a ESCOLHA do tipo (versão 4), nunca uma peça.
 */
export function bateDoCartao(cartao: ChaveDaMecanica | null): TipoQueBate | null {
  if (cartao === null || typeof cartao === 'string' || cartao.mecanica === undefined) return null
  const lida = lerMecanica(cartao.mecanica)
  return lida.tipo === 'pecas' ? (lida.mecanica.golpe?.bate?.tipo ?? null) : null
}

/** D3: o tipo que as respostas dão ao golpe (a última que casa vence); `null` = nenhuma resposta troca o tipo. */
export function bateDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): TipoQueBate | null {
  if (respostas === undefined) return null
  let bate: TipoQueBate | null = null
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (regra.bate !== undefined && respostas[regra.chave] === regra.valor) bate = regra.bate
  }
  return bate
}

/** D3: o que as respostas põem no alvo (`poe`, sem nome repetido) e o selo do tipo de antes que sai (`tira`, o nome), quando a resposta troca o tipo. */
export interface SelosDasRespostas {
  poe: SeloDoGolpe[]
  tira: string | null
}

/**
 * D3 (a Pergunta na hora): a condição de cada resposta escolhida e o selo do tipo que ela dá ao golpe.
 * A resposta que troca o tipo tira o selo do tipo de antes (Impacto que vira Cortante deixa Sangrando,
 * e não Atordoado). Mesmo tipo de antes = nada muda nele (o selo da técnica, com a regra dela, fica).
 */
export function selosDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): SelosDasRespostas {
  const poe: SeloDoGolpe[] = []
  const nomes = new Set<string>()
  const comSelo = (selo: SeloDoGolpe | null | undefined): void => {
    const nome = selo === null || selo === undefined ? '' : normalizar(selo.nome).trim()
    if (selo === null || selo === undefined || nome === '' || nomes.has(nome)) return
    nomes.add(nome)
    poe.push(selo)
  }
  if (respostas === undefined) return { poe, tira: null }
  const antes = bateDoCartao(cartao)
  const agora = bateDasRespostas(cartao, respostas)
  const trocou = agora !== null && agora !== antes
  // O selo do tipo novo, pela tabela (com o teste e o "por vez" dela), vence a condição de mesmo nome escrita na resposta.
  if (agora !== null && agora !== antes) comSelo(seloDoTipoQueBate(agora))
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] === regra.valor) comSelo(regra.selo)
  }
  return { poe, tira: !trocou || antes === null || antes === 'perfurante' ? null : CONDICAO_DO_TIPO[antes] }
}

/**
 * D3 (a Passiva de raça "nos golpes físicos"): o dano a mais que a raça do dono soma neste golpe. Vale
 * no Atacar (`tecnica` `null`), na técnica que bate Impacto, Cortante ou Perfurante (`bate`, já com a
 * resposta) e na técnica corpo a corpo da tabela. 0 = a raça não soma nos físicos.
 */
export function somaNosFisicos(chaves: readonly ChaveDaMecanica[], tecnica: ChaveDaMecanica | null, bate: TipoQueBate | null, dono: QuemUsaNoContexto | null = null): number {
  const soma = racaDoDono(chaves, dono)?.somaNosFisicos ?? 0
  if (soma <= 0) return 0
  return tecnica === null || bate !== null || corpoACorpoDe(tecnica) !== null ? soma : 0
}

/** D3 (a Passiva de raça "quem o dono acerta não pode desviar"): as saídas que a raça de quem ATACOU tira de quem reage. Vazio = nenhuma. */
export function saidasTiradasPeloAtacante(chavesDoAtacante: readonly ChaveDaMecanica[], atacante: QuemUsaNoContexto | null = null): SaidaDaReacao[] {
  return racaDoDono(chavesDoAtacante, atacante)?.alvoNaoDesvia === true ? ['esquiva'] : []
}

/** D10 (a peça Marca): a marca que a técnica deixa; `null` = a técnica não tem a peça (a de texto segue por `lerMarca`). */
export function marcaDoCartao(cartao: ChaveDaMecanica): MarcaAMao | null {
  return mecanicaDoCartao(cartao)?.marca ?? null
}

/**
 * D10 (a peça Marca): o golpe deixa a marca? "Ao acertar" sempre; "à distância" só com a arma que atira (`atira`);
 * "perguntando" com o "Sim" (paga) ou, na 'ou' (pedido de 27/11/2026), com o "Sim, pelo teste".
 */
export function marcaVaiNoGolpe(marca: MarcaAMao, respostas: RespostasDoPedido | undefined, atira: boolean): boolean {
  if (marca.quando === 'aoAcertar') return true
  if (marca.quando === 'tiro') return atira
  const resposta = marca.pergunta === undefined ? undefined : respostas?.[marca.pergunta.chave]
  return resposta === RESPOSTA_DE_MARCAR_PAGANDO || resposta === RESPOSTA_DE_MARCAR_PELO_TESTE
}

/** D10: o SP que o "Sim" do "Marcar?" da técnica cobra no golpe, junto com o custo dela (0 = nada a cobrar). O "Sim, pelo teste" da 'ou' não paga. */
export function custoDaMarca(cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined): number {
  const marca = cartao === null ? null : marcaDoCartao(cartao)
  if (marca === null || marca.quando !== 'pergunta' || marca.pergunta === undefined) return 0
  return respostas?.[marca.pergunta.chave] === RESPOSTA_DE_MARCAR_PAGANDO ? (marca.custoEmSp ?? 0) : 0
}

/**
 * L10 do laboratório (PCU): o SP e o HP que as respostas escolhidas da Pergunta na hora custam (somam no custo da
 * técnica). Sem respostas, ou respostas de graça: 0 e 0. Ex.: o Pacto Variável com "Forte (+20 HP)" = `{ sp: 0, hp: 20, balas: 0 }`.
 * L10e: e as balas a mais, além da do tiro (a Rajada com "Três tiros (+2 balas)" = `{ sp: 0, hp: 0, balas: 2 }`).
 */
export function custoDaPergunta(cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined): Record<RecursoDaResposta, number> {
  const custo = { sp: 0, hp: 0, balas: 0 }
  const mecanica = cartao === null || respostas === undefined ? null : mecanicaDoCartao(cartao)
  for (const muda of mecanica?.respostasMudam ?? []) {
    if (muda.custo === undefined || respostas?.[muda.chave] !== muda.valor) continue
    custo[muda.custo.recurso] += muda.custo.valor
  }
  return custo
}

/**
 * L10 (PCU): as perguntas com o motivo em cada resposta que quem usa não paga agora: o SP da resposta somado ao da
 * técnica (`spDaTecnica`) passa do que tem, ou o HP da resposta somado ao da técnica (`hpDaTecnica`) o derrubaria. A mira
 * apaga essas respostas.
 */
export function perguntasComOPreco(perguntas: readonly PerguntaNaHora[], tem: QueQuemUsaTem, spDaTecnica: number, hpDaTecnica: number): PerguntaNaHora[] {
  return perguntas.map((pergunta) => {
    if (pergunta.tipo !== 'opcoes' || !pergunta.opcoes.some((opcao) => opcao.custo !== undefined)) return pergunta
    const opcoes = pergunta.opcoes.map((opcao): OpcaoDaPergunta => {
      const motivo = opcao.custo === undefined ? null : motivoDoPrecoDaResposta(opcao.custo, tem, spDaTecnica, hpDaTecnica)
      return motivo === null ? opcao : { ...opcao, motivo }
    })
    return { ...pergunta, opcoes }
  })
}

/**
 * L10 (PCU, o robô na Esperta): as respostas da técnica com, em cada pergunta de opções, a que soma mais dano (`soma`
 * das `respostasMudam`) entre as que quem usa paga agora (`perguntasComOPreco`); no empate, a primeira. As outras
 * perguntas ficam com o padrão (`respostasPadrao`). Sem perguntas: `undefined`. Ex.: o Pacto Variável com 35 de vida e
 * "Fraco (+10 HP, +20)", "Médio (+20 HP, +45)", "Forte (+40 HP, +100)" = "Médio" (o Forte derrubaria).
 */
export function respostasDeMaisDano(cartao: ChaveDaMecanica, tem: QueQuemUsaTem, spDaTecnica: number): RespostasDoPedido | undefined {
  const padrao = respostasPadrao(cartao)
  if (padrao === undefined) return undefined
  const mecanica = mecanicaDoCartao(cartao)
  const respostas: Record<string, string | number> = { ...padrao }
  for (const pergunta of perguntasComOPreco(perguntasDoCartao(cartao), tem, spDaTecnica, mecanica?.custoEmHp ?? 0)) {
    if (pergunta.tipo !== 'opcoes') continue
    const somaDe = (valor: string): number => (mecanica?.respostasMudam ?? []).reduce((soma, regra) => (regra.chave === pergunta.chave && regra.valor === valor ? soma + (regra.soma ?? 0) : soma), 0)
    let melhor: { valor: string; soma: number } | null = null
    for (const opcao of pergunta.opcoes) {
      if (opcao.motivo !== undefined) continue
      const soma = somaDe(opcao.valor)
      if (melhor === null || soma > melhor.soma) melhor = { valor: opcao.valor, soma }
    }
    if (melhor !== null) respostas[pergunta.chave] = melhor.valor
  }
  return respostas
}

/**
 * L10 (PCU) e L10e: o que quem usa tem para pagar a resposta. `null` = a ficha não conta (paga). `balas`: as da bala com que a
 * técnica atira (o tiro gasta 1, a resposta mais N); 0 = a técnica não atira com bala contada. Ausente = não olha as balas
 * (o robô de hoje: o caso de arma de pente é da trilha BALANCEADOR, "Ficou da B10e" do plano dele).
 */
export interface QueQuemUsaTem {
  sp: number | null
  hp: number | null
  balas?: number | null
}

/** L10e: a bala do tiro, que sai antes das da resposta. */
export const BALAS_DO_TIRO = 1

/**
 * L10e: as balas com que quem usa paga a resposta: as da bala do tiro (o host, com a bala do pedido) ou, na mira, antes
 * de escolher a bala, as da que mais tem. `null` = alguma não é contada (a bala só de texto: o tiro sai de graça, e as da
 * resposta também); 0 = sem bala (a técnica não atira com bala). Ex.: o pente da Rosa com 2 = 2.
 */
export function balasParaAResposta(balas: readonly { municao?: { quantos: number } }[]): number | null {
  let mais = 0
  for (const bala of balas) {
    if (bala.municao === undefined) return null
    mais = Math.max(mais, bala.municao.quantos)
  }
  return mais
}

/** L10 (PCU): por que a resposta de preço `custo` não cabe; `null` = cabe. A vida que zeraria não paga (o golpe derrubaria quem usa). */
export function motivoDoPrecoDaResposta(custo: CustoDaResposta, tem: QueQuemUsaTem, spDaTecnica: number, hpDaTecnica: number): string | null {
  if (custo.recurso === 'balas') {
    const custa = custo.valor + BALAS_DO_TIRO
    const balas = tem.balas ?? null
    return balas !== null && balas < custa ? `Balas insuficientes: custa ${custa}, você tem ${balas}` : null
  }
  if (custo.recurso === 'sp') {
    const custa = custo.valor + spDaTecnica
    return tem.sp !== null && tem.sp < custa ? `SP insuficiente: custa ${custa}, você tem ${tem.sp}` : null
  }
  const custa = custo.valor + hpDaTecnica
  return tem.hp !== null && tem.hp <= custa ? `A vida não paga: custa ${custa} de HP, você tem ${tem.hp}` : null
}

/** D10: a forma ligada (`cartoesLigados`) que marca a cada acerto do dono, a primeira, com o id e o nome dela; `null` = nenhuma. */
export function formaQueMarca(ligados: readonly ChaveDaMecanica[]): { cartaoId: string; nome: string; marca: MarcaAMao } | null {
  for (const chave of ligados) {
    const mecanica = mecanicaDoCartao(chave)
    const marca = mecanica?.forma?.marca
    if (mecanica === null || marca === undefined) continue
    const nome = typeof chave === 'string' ? undefined : chave.nome
    return { cartaoId: idDaChave(chave), nome: nome ?? mecanica.nome, marca }
  }
  return null
}
