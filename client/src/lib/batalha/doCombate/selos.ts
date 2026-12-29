import type { ValeEmDoGolpe } from '../requisitos/modelo'
import type { MudancaDoAlcance } from '../alcance/condicoes'
import type { AgarraDaCondicao, AjusteDaCondicao, BloqueioDaCondicao, CondicaoNaHabilidade, DeNovoDaCondicao, EfeitoNaVez, GuardaDaCondicao, SaidaDaCondicao, TipoDaCondicao, TipoDoGolpe } from '../../condicoes/modelo'
import type { GatilhoDaCondicao } from '../../itens/modelo'
import type { CorteDoAnula, ExcecaoDoAnula } from '../anulaODano'
import type { CdDaDisputa } from '../disputa'
import type { CategoriaDoTeste, PecaDePe } from '../mecanica/pecas'
import type { Casa } from '../area'

/**
 * O selo na batalha (corte de `combate.ts`, Fase 3): o selo na carta, as regras dele, o selo pedido e
 * o do golpe, a queda, o mod e a natureza. Só tipos e tetos; importe de `combate.ts`, como sempre.
 */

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
  /**
   * B34 (28/12/2026): o personagem cuja ficha guarda a escolha da técnica (a própria, a ajustada ou o "só o nome"): quem lê
   * essa ficha pode ler a regra (`regras/batalha/regraDaFicha.ts`). Ausente = do catálogo, do mestre, ou selo de antes. Só do host.
   */
  regraDe?: string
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
  /** A peça "De pé": este selo segura a ficha de pé com 0 de vida, e cobra as condições dela a cada vez (queda.ts). */
  dePe?: DePeNoSelo
}

/** O que o selo "De pé" guarda para cobrar e para terminar. Só do host. */
export interface DePeNoSelo {
  /** A peça como era ao ativar: editar a técnica no meio não muda quem já está de pé. */
  peca: PecaDePe
  /** Com mais vida que isto, não paga e continua vivo no fim. Ausente = paga até o fim, curado ou não. */
  livreAcimaDe?: number
  /** Quantas vezes o dado de cada turno já rolou (a dificuldade que sobe). */
  rolagens: number
  /** Quantos ele tinha derrubado no começo desta vez. */
  derrubadosAntes: number
  /** Falta derrubar alguém até o fim desta vez. */
  deve?: true
  /** A vez em que já pagou (`chaveDaVez`): a mesma vez aberta de novo não cobra duas vezes. */
  cobrouEm?: string
  /** Os turnos chegaram ao fim nesta vez: o selo ainda segura até a batalha julgar como acaba (`fimDaVez`, stores/batalha/queda.ts). */
  fim?: true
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
  /** B34: de quem é a ficha com essa escolha (`SeloDaBatalha.regraDe`), posto por `pedidoComACondicao`. Só do host, nunca do fio. */
  regraDe?: string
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
