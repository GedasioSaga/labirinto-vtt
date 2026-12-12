/**
 * Os tipos das mecânicas à mão (a linha da tabela `MecanicaAMao` e as partes dela). Saíram de
 * `mecanicasAMao.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { CartaoDaFicha } from '../../personagem'
import type { ComoPagaAMarca } from '../comoMarca'
import type { RegraDoAnula } from '../anulaODano'
import type { LadoDoEfeito, TipoQueBate, SaltoDoGolpe } from '../mecanica/modelo'
import type { QuaisSelosTira } from '../debuffs'
import type { SeloDoGolpe, SaidaDaTecnica, SaidaDaReacao, NaturezaDoSelo, SoForaDaVez, ForaDaVezDoGolpe, AcaoDaTecnica, MoverDoGolpe, ZonaDoGolpe } from '../combate'
import type { TipoDeAura } from '../../auras'
import type { VoltaDoGolpe, CategoriaDoTeste, MoverDaResposta, CustoDaResposta, QuandoOGatilhoDispara, DeQuemDoGatilho, EfeitoDaForma, FimDaForma, ControleDaForma, ForcaDoUltra, TamanhoDoInvocado, NumeroDaInvocacao, DesvioDoInvocado, CondicaoDaPeca, MoldeDoInvocado, DuracaoDoInvocado } from '../mecanica/pecas'
import type { QuemRola, ContraDaDisputa } from '../disputa'
import type { FormaDaArea, QuemEntraNaArea } from '../area'
import type { PerguntaNaHora } from '../perguntaNaHora'
import type { ValeEmDoGolpe } from '../requisitos/modelo'
import type { SoSe } from '../requisitos/soSe'
import type { FatosDoGolpe } from '../valeEm'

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
  /** M4 (D8): a aura que a ficha mostra com a forma ligada (`tokensComAsAurasDasFormas`). Ausente = a do token. */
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

/**
 * Construtor de mecânicas C1: quem procura a mecânica passa o id (as fichas de
 * hoje, só a tabela) ou o cartão. O cartão MONTADO (com `mecanica`) dá a
 * linha das peças e nunca cai na tabela nem no texto (tudo ou nada); o cartão
 * sem o campo cai na tabela pelo id, como antes.
 */
export type ChaveDaMecanica = string | (Pick<CartaoDaFicha, 'id' | 'mecanica'> & { nome?: string })

/** O que as respostas mudam no golpe: a fórmula do dano e o selo (`null` = nenhuma resposta muda aquilo). */
export interface MudancaNoGolpe {
  dano: string | null
  selo: SeloDoGolpe | null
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

/** O item que a técnica gasta a cada uso (o Kit Médico da Medicina): o nome, os ids do Acervo que contam e quantos por uso. */
export interface ItemQueATecnicaGasta {
  nome: string
  ids: ReadonlySet<string>
  porUso: number
}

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

/** D3: o que as respostas põem no alvo (`poe`, sem nome repetido) e o selo do tipo de antes que sai (`tira`, o nome), quando a resposta troca o tipo. */
export interface SelosDasRespostas {
  poe: SeloDoGolpe[]
  tira: string | null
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
