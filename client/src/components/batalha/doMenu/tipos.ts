/**
 * OS TIPOS QUE O MENU ENTREGA ÀS TELAS: o golpe como a tira e a mira o mostram (`GolpeNaTela`), o dano, a
 * evolução, as opções, as balas, a leitura do cartão, a cura e a resposta na mira. Saíram de `dadosDoMenu.ts`
 * no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { LadoDoEfeito, MultiplicadorExtra, SaltoDoGolpe } from '../../../lib/batalha/mecanica/modelo'
import type { AcaoDaTecnica, BonusDaBatalha, SeloDoGolpe } from '../../../lib/batalha/combate'
import type { AlvoDeMod } from '../../../lib/batalha/selos'
import type { AreaAMao, LimpezaAMao } from '../../../lib/batalha/mecanicasAMao'
import type { MoverDoGolpe, ParteDoBonus } from '../../../lib/batalha/combate'
import type { OQueOGolpeTem } from '../../../lib/batalha/anulaODano'
import type { CategoriaDoTeste } from '../../../lib/batalha/mecanica/pecas'
import type { FormaDoAlcance } from '../../../lib/batalha/alcance/forma'
import type { PerguntaNaHora, RespostasDoPedido } from '../../../lib/batalha/perguntaNaHora'
import type { SomaNaTira, TipoNaTira } from '../requisitosNoMenu'
import type { ReacaoDoTipo } from '../../../lib/batalha/tiposDaHabilidade'
import type { LeituraDoCusto } from '../../../lib/batalha/leituraDaFicha'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'

/** O dano como a tira e a mira o mostram. `valor` null = a ficha não dá um número (a pessoa digita). */
export interface DanoNaTela {
  valor: number | null
  /** "160 Força + 5 Balmung = 165", ou o porquê de não ter número. */
  conta: string
  /** Golpe de suporte ("-"): nenhum dano a digitar. */
  semDano: boolean
  /** F2 (fatia D, Explosão): o dano sai da vida de cada alvo e o app calcula ao lançar; nada a digitar. */
  pelaVida?: true
}

/** B38: uma arma na pergunta "Qual arma?" da mira. */
export interface ArmaNaTela {
  id: string
  nome: string
  /** O dano da técnica com ela, já com a bala do pente. */
  dano: DanoNaTela
  /** "não usa bala", "pente vazio" ou "dano 0"; `null` = serve à fórmula. */
  nota: string | null
  /** O golpe inteiro com ela (a conta, as balas, as prévias): só se faz a conta quando ela é escolhida. */
  comEla: () => GolpeNaTela
}

/** Um golpe que o menu oferece: uma arma (Atacar) ou uma técnica (Habilidades). */
export interface GolpeNaTela {
  /** Chave estável na lista: "arma:<id>", "tecnica:<id>" ou "ataque" (sem arma). */
  chave: string
  /** F2 (fatia C): a técnica sai sem alvo (Armadilhar posiciona a armadilha); a mira não pede ninguém. */
  semAlvo?: true
  /** F2 (fatia F, Giro de Pá): a área da técnica; a mira já abre com quem está nela marcado (quem usa pode mudar). */
  area?: AreaAMao
  /** F2 (fatia F, Lua Incandescente): o dano se divide entre os marcados, até este teto de alvos. */
  divide?: number
  /** B33: só a base se divide, antes das somas (a tabela à mão, e o "Somas inteiras em cada alvo"). Ausente = a conta inteira, no fim. */
  divideABase?: true
  /** L8c: o 2º golpe salta e quem usa escolhe para quem (a mira pergunta cada salto). Ausente = não pergunta (o mais perto). */
  saltoNaMira?: SaltoDoGolpe
  /** Construtor C3: a área da técnica montada marca pela grade (a ficha inteira, a frente de quem age, a mira vira a área). */
  areaPelaGrade?: true
  /** Construtor C3: a técnica montada acerta no máximo tantos alvos (1 alvo, "até N"); a mira avisa antes do host. */
  tetoDeAlvos?: number
  /** Fase 6: até quantas casas de quem usa (o alvo, ou o centro da área longe); a escolha do centro e o host conferem. */
  alcance?: number
  /**
   * Fase C do alcance (ALCANCE.md §3.2): a forma do alcance, sem as condições (`alcanceDoCartao` para
   * qualquer cartão; o Atacar desarmado é o alvo colado). As casas só mostram: o alvo de fora pede o
   * "Fora do alcance, usar mesmo assim?". Ausente = sem alcance definido (nada é conferido).
   */
  formaDoAlcance?: FormaDoAlcance
  /** Fase 6 (H14): só vale em aliado caído; a mira abre nele e recusa quem está de pé, com o motivo. */
  reviver?: true
  /**
   * Kit magnético (lacuna 4, PLANO.md E1 "Mira"): só vale em quem tem o selo OU a etiqueta (basta um); a mira cinza o
   * alvo sem os dois, com o motivo do host (`motivoDoSeloPedido`). Ausente = qualquer alvo.
   */
  soContra?: { nome?: string; etiqueta?: string; motivo: string }
  /** F2 (fatia F, Golpe Baixo): o que a mira lembra (o mestre confere). */
  lembrete?: string
  /** Construtor C1: os multiplicadores extras da técnica montada (furtivo ×3), na ordem; a prévia os mostra na conta. */
  multiplicadores?: readonly { nome: string; vezes: number; soma?: number }[]
  /** L4 (SOS 3): os extras com "só se"; a mira mostra cada um só no alvo que cumpre (`extrasNoAlvo`). */
  multiplicadoresSoSe?: readonly MultiplicadorExtra[]
  /** Construtor C1: a técnica montada não multiplica a Surpresa (o ×1,5). */
  semSurpresa?: true
  /** B38: as armas equipadas da técnica que usa o "Dano da Arma" ou o "Dano da Bala"; a mira pergunta qual, já marcada a do golpe (`armaId`). Ausente = uma arma só, ou a conta não a usa. */
  armas?: readonly ArmaNaTela[]
  /** B38: o que conta 0 com a arma do golpe ("não usa bala: a bala conta 0"); ausente = ela serve à fórmula. */
  avisoDaArma?: string
  tipo: 'atacar' | 'habilidade'
  /** Só na habilidade. */
  cartaoId: string | null
  /** A arma do Atacar; na habilidade, a arma que entra na conta ("Dano da arma"). */
  armaId: string | null
  nome: string
  descricao: string
  /** A transformação ligada de onde a técnica vem. */
  forma?: string
  /** "45 SP", "? SP", "15 SP por turno"; `null` = não custa. */
  custoTexto: string | null
  custo: LeituraDoCusto
  /** A da ficha; `null` = a ficha não diz (a mira pergunta). */
  acao: AcaoDaTecnica | 'passiva' | null
  acaoTexto: string
  /** "Recarga 1", "1/2 usos", "Overload"; `null` = livre. */
  tempoTexto: string | null
  dano: DanoNaTela
  overload: boolean
  /** Q4: o valor inicial do interruptor Perfurante. */
  perfurante: boolean
  /** Quanto perfura, de 1 a 100, quando a habilidade diz ("perfura 50%"); `null` = não diz (a mira começa em 100). */
  perfuracao: number | null
  /** Presente = apagado, com a frase. */
  motivo: string | null
  /** O texto inteiro da ficha, para ler antes de usar (a caixa de leitura da lista). */
  leitura: readonly LinhaDaLeitura[]
  /**
   * F3: o selo que o texto sugere ("Atordoa por 1 turno"); a mira o traz
   * marcado. Ausente = nenhum. Tipos de habilidade F2: Buff e Debuff sempre
   * trazem um, com os mods lidos do Efeito e a natureza (a cor).
   */
  selo?: SeloDoGolpe
  /** Tipos de habilidade F2: as opções das linhas "atributo / delta" do selo (só Buff e Debuff); ausente = o selo sem mods. */
  alvosDeMod?: readonly AlvoDeMod[]
  /** Tipos de habilidade F2: se o alvo reage (Buff "nunca", Debuff "sempre"); ausente = como sempre (reage se há dano). */
  reacao?: ReacaoDoTipo
  /** Tipos de habilidade F2: Buff, a mira começa em quem usa (aliados também marcáveis). */
  alvoEmSi?: boolean
  /** Pedido de 09/11 (a Bolha): a técnica cura; a mira abre nos feridos do lado de quem usa (`feridosParaACura`) e mostra a vida de cada um. */
  cura?: boolean
  /**
   * Contrato do combate (10/11/2026): a peça de alvo mira os INIMIGOS. Mesmo sem reação (a técnica "não erra", ou o
   * teste é rolado ao usar), é golpe, não ajuda: a mira abre no inimigo de pé. Ausente = a regra de sempre.
   */
  contraInimigos?: true
  /**
   * "Ficou da 9b-ACU" (h): a técnica montada que pega todos, não erra e tem dano. Ninguém reage, mas é golpe, não Buff:
   * a nota diz "Não erra" e a mira abre como golpe. Ausente = a regra de sempre.
   */
  golpeCerto?: true
  /** "Ficou da 9b-EMQ" (d): o dano só pega neste lado (o "Pega em" do dano na técnica que pega todos); ausente = em todos. */
  ladoDoDano?: LadoDoEfeito
  /** "Ficou da 9b-FOR" (a) e "9b-EMQ" (d): a cura que a mira mostra alvo a alvo (`curaNoAlvoDaMira`); ausente = não mostra. */
  curaNaMira?: CuraNaMira
  /** Tipos de habilidade F2: o bônus dos selos de quem age que entrou na conta (`bonusDaBatalha`); ausente = nenhum. */
  bonus?: BonusDaBatalha
  /** Atacar com arma: a categoria da ficha ("De fogo"); ausente = a ficha não diz. */
  categoria?: string
  /** Atacar com arma: a capacidade da ficha ("6"), só mostra; ausente = a ficha não diz. */
  capacidade?: string
  /**
   * Os tipos de bala, cada um com o dano já feito; ausente = sem escolha. No
   * Atacar, os da arma de fogo ou híbrida; na habilidade cuja fórmula diz
   * "Dano da Bala", os da arma que entra na conta.
   */
  balas?: readonly BalaNaTela[]
  /** MUNIÇÃO: a arma do Acervo só atira gastando uma das munições que aceita; a mira tira o "Sem bala especial". */
  exigeMunicao?: true
  /**
   * B07 (27/12/2026): a bala que sai sem ninguém escolher (`balaDoPedido`, a conta do host: na arma de pente, a do pente),
   * no Atacar e na técnica que diz "Dano da Bala". O `dano` e o `perfurante` do golpe já são os do tiro com ela, e a mira
   * abre com ela marcada. Ausente = sem bala.
   */
  balaQueSai?: string
  /** Vem com a `balaQueSai`: o dano e o Perfurante do golpe sem bala nenhuma (o "Sem bala especial" da mira). */
  semBala?: Pick<GolpeNaTela, 'dano' | 'perfurante'>
  /** Só na habilidade: o Tipo ("Reação"), o selo pequeno da tira. */
  tipoTexto?: string
  /** Só na habilidade: o Tipo veio da Ação, não do campo Tipo (o selo diz "pela Ação"). */
  tipoInferido?: boolean
  /** Tipos de habilidade F4: a marca e o estado da evolução nesta batalha; ausente = a técnica não evolui nem é evoluída. */
  evolucao?: EvolucaoNaTela
  /** Tipos de habilidade F4: as opções "um ou outro" (a principal primeiro), os chips da mira; ausente = sem escolha. */
  opcoes?: readonly OpcaoNaTela[]
  /**
   * F2 (fatia B): as perguntas na hora da mecânica à mão ("Acertou ponto
   * vital?", "Quantos quadrados empurrou?"); a resposta vai no pedido
   * (`respostas`). Ausente = a técnica não pergunta.
   */
  perguntas?: readonly PerguntaNaHora[]
  /** F2 (fatia B): o que cada resposta muda, com o dano já feito (a última que casa vence). */
  respostasMudam?: readonly RespostaNaTela[]
  /** Invocação F3: a técnica de Tipo Invocação. Abre a mira da invocação (não lança golpe); o `motivo` é o do Invocar. */
  invocacao?: boolean
  /** Fase 8: o item da mochila (a vaga); a mira manda o pedido `item` com ela, não o da técnica. Ausente = golpe da ficha. */
  vagaId?: string
  /**
   * L8h (decisão 34 (c)): o item na mira do JOGADOR: o host não ouve o número, a Surpresa nem o Perfurante dele no item,
   * então a mira não mostra o "Ajustar" e o pedido vai sem `daMira`. Ausente = a mira do mestre (o "Ajustar" dele vale).
   */
  semAjuste?: true
  /** REQUISITOS G: o que falta dos requisitos; com `motivo` igual a ele, o mestre vê "Usar mesmo assim". Ausente = o cinza não é dos requisitos. */
  faltaDosRequisitos?: string
  /** REQUISITOS G: o mestre usou mesmo assim: o pedido vai com `forcarRequisitos` (o host pula o que falta; o custo normal fica). */
  forcarRequisitos?: true
  /** REQUISITOS G: as perguntas dos requisitos na hora de usar (a caixa "Cumpriu?", o "Um destes"), relidas com as respostas. Ausente = não pergunta. */
  perguntasDosRequisitos?: (respostas: RespostasDoPedido) => readonly PerguntaNaHora[]
  /**
   * L4 (ACU 1, nº 9b): o dano do acumulador "pelo que gastou" com as respostas dos requisitos ("Quanto gastar de Carga
   * Magnética?"; sem resposta, o teto), que a mira soma na base de cada alvo como o host. Ausente = a técnica não soma nada assim.
   */
  danoDoGasto?: (respostas: RespostasDoPedido) => readonly ParteDoBonus[]
  /** L4 (ACU 2, nº 9b): as categorias que o golpe testa no alvo (o Mover: deslocamento), para a nota da Resiste. Ausente = nenhuma. */
  categoriasDoTeste?: readonly CategoriaDoTeste[]
  /**
   * Kit magnético (E3): o Mover do golpe com as respostas de agora (a Polaridade troca puxa por empurra), para a prévia
   * por alvo na mira; o mesmo `moverDoGolpe` do host. `undefined` = não move com essas respostas. Ausente = a técnica não move.
   */
  moverNaMira?: (respostas: RespostasDoPedido) => MoverDoGolpe | undefined
  /** Kit magnético (E4): "fica 2 rodadas: inimigo que entrar testa Espírito CD 13" (`textoDaZonaDoGolpe`). Ausente = a técnica não deixa zona. */
  zonaNaMira?: string
  /** REQUISITOS G (ED1): os tipos do golpe montado, o ícone da tira (fogo, veneno, gelo...). Ausente = sem golpe. */
  tiposDoGolpe?: readonly TipoNaTira[]
  /** REQUISITOS G: o que a técnica soma nos acumuladores (o selo dourado "+1 Polaridade"). Ausente = nada. */
  somas?: readonly SomaNaTira[]
  /** B27: os tipos do golpe pelo motor e as formas ligadas de quem usa, para os cortes do alvo (`cortesNaMira`). Ausente = não sei. */
  levaParaOAnula?: OQueOGolpeTem
}

/**
 * Tipos de habilidade F4: a evolução como a tira e o detalhe a mostram.
 * "Evolui" = a base que ainda pode evoluir; "Evoluída" = a versão evoluída
 * (o "Evolui para" de outra) ou a base evoluída sem link; "Evoluiu" = a base
 * com link que já evoluiu (apagada: "Evoluiu: use Y").
 */
export interface EvolucaoNaTela {
  marca: 'Evolui' | 'Evoluída' | 'Evoluiu'
  /** A base ainda não evoluiu nesta batalha: o detalhe dá o botão Evoluir. */
  podeEvoluir: boolean
  /** O nome da técnica do "Evolui para", achada na ficha; `null` = sem link. */
  para: string | null
  /** O nome escrito em "Evolui para" que não acha técnica nenhuma; `null` = achou, ou não escreveu. */
  paraNaoAchada: string | null
  /** Sem link, o texto da Evolution diz OVERLOAD: o uso evoluído é Overload. */
  overload: boolean
  /** "Condições do Evolution" ('' = não tem). O app só mostra. */
  condicoes: string
  /** O título da marca: o que ela quer dizer nesta batalha. */
  dica: string
}

/**
 * Tipos de habilidade F4: uma opção da habilidade na mira (`variantesDe`), com
 * o que ela já preenche (`preenchimentoDaVariante`); tudo segue editável.
 */
export interface OpcaoNaTela {
  /** O que vai no pedido (`variante`). */
  chave: string
  /** O chip: "Efeito principal", "Cirugia". */
  rotulo: string
  texto: string
  principal: boolean
  /** O dano lido do texto da opção; `null` = o do campo Dano (o da técnica). */
  dano: DanoNaTela | null
  /** O selo que o texto da opção traz; `null` = o da técnica. */
  selo: SeloDoGolpe | null
}

/** Um tipo de bala na mira: o texto da ficha e o dano do ataque com ela. */
export interface BalaNaTela {
  id: string
  nome: string
  /** Como a ficha diz: "+15" soma ao dano da arma, "40" troca; vazio = o da arma. */
  danoTexto: string
  efeito: string
  /** Texto livre, só mostra. Com `municao`, a mira mostra a mochila no lugar dele. */
  quantidade: string
  /** MUNIÇÃO (pedido de 16/11/2026): quantas a mochila da ficha tem; 0 = "Sem <nome>", o tiro não sai. Ausente = bala só de texto. */
  municao?: number
  /** ITENS REFEITOS, E6a: o número de `municao` é o do PENTE da arma (a mira diz "6 no pente"). Ausente = o da mochila. */
  doPente?: true
  /** O dano do Atacar com esta bala ("160 Força + 20 Rosa + 15 Prata = 195"). */
  dano: DanoNaTela
  /** Pedido de 26/11: a bala é perfurante; escolhê-la liga o Perfurante da mira. */
  perfurante?: true
  /** Conserto de 27/11/2026: o "Ao acertar" da bala ("Ao acertar: Cura reduzida 50% por 1 turno"); ausente = nada além do dano. */
  aoAcertar?: string
}

/** Uma linha da leitura inteira: o rótulo do campo e o texto como a ficha diz. */
export interface LinhaDaLeitura {
  rotulo: string
  texto: string
  /** O campo da ficha de onde veio ("custo", "tempo"...); ausente nos extras. */
  campo?: string
}

/**
 * "Ficou da 9b-FOR" (a) e "9b-EMQ" (d): a cura da técnica com o contexto de quem usa, para a mira fechar a conta pela
 * vida de cada alvo que quem olha vê ("Vida que falta do alvo / 2") e dizer quem fica sem cura pelo lado. A prévia não
 * conta os selos de quem recebe (a store conta, `curaComOsSelos`).
 */
export interface CuraNaMira {
  limpeza: LimpezaAMao
  personagem: Personagem
  sistema: SistemaDeRpg
  bonus?: BonusDaBatalha
  acumuladores?: Readonly<Record<string, number>>
}

/** F2 (fatia B): uma mudança por resposta, como a mira a usa: o dano já lido e o selo; `null` = a resposta não muda aquilo. */
export interface RespostaNaTela {
  chave: string
  valor: string | number
  dano: DanoNaTela | null
  selo: SeloDoGolpe | null
}
