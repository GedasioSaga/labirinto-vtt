/** O objeto do mapa (Prop): armadilha, conteúdo, abertura e as formas da mobília (saíram do `types/map.ts`, Fase 3). */

import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { AutomacaoDoAcionavel } from './automacao'
import type { NaCamada, PlayerSecret } from './camadas'
import type { GatilhoDoMundo } from './estadoDoMundo'
import type { PinItem } from './itens'
import type { RitmoDaLuz } from './luzes'
import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'
import type { VideoDoObjeto } from './video'

/** A armadilha de um baú, caixa ou barril (pedido de 15/11/2026): surpresa total, só dispara ao abrir. */
export type TipoDeArmadilha = 'cobra' | 'aranha'

/**
 * A ARMADILHA gravada no objeto, já com os números (o padrão do tipo só
 * preenche; o mestre ajusta). `efeito` é o NOME da pastilha (`lib/condicaoPorNome.ts`):
 * a cobra põe "Envenenado" (perde `porVez` de vida por turno), a aranha "Lento".
 */
export interface ArmadilhaDoObjeto {
  tipo: TipoDeArmadilha
  /** Vida tirada na picada, no ato. */
  dano: number
  efeito: string
  /** Turnos do efeito (o prazo da pastilha, `Token.prazosDasCondicoes`). */
  turnos: number
  /** Vida tirada a cada turno do efeito; 0 = só conta os turnos (Lento). */
  porVez: number
}

/** Um item do Acervo dentro do objeto: a cópia do que vai para a mochila (`itemParaDar`, com o `itemId`) e quantos. */
export interface ItemNoConteudo {
  item: PinItem
  quantidade: number
}

/**
 * O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026): uma linha da lista do mestre. O item é a cópia do Acervo, como no
 * conteúdo do baú; `desconhecido` = o jogador lê "Item desconhecido", no objeto e na mochila, até o mestre revelar.
 */
export interface ItemDaColheita extends ItemNoConteudo {
  /** Estável e sem relação com o item: é o que o pedido do jogador cita. */
  id: string
  desconhecido?: true
}

/** O que alguém já colheu neste objeto, no período que vale. Guarda o que SAIU, e não o que resta: o mestre muda a lista e a conta segue certa. */
export interface ColheitaFeita {
  /** De quem é a conta: `COLHEITA_DO_GRUPO`, ou a chave da jogadora (`regras/colheita/registro.ts`). */
  de: string
  /** O nome de quem colheu por último, para o mestre ler. */
  quem: string
  /** O dia do mapa em que colheu. */
  dia: number
  levou: { id: string; quantidade: number }[]
  /** "Um sorteado": a linha que saiu. Fica anotada mesmo quando não coube, para o sorteio não ser refeito. */
  sorteado?: string
}

/**
 * O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026; `regras/colheita/`): o objeto só dá o que o mestre pôs na lista. Lista
 * vazia = enfeite, como sempre, a água inclusive. SÓ DO MESTRE: o recorte da jogadora leva só `colheNaTela`, e a lista só
 * chega a quem está encostada e pediu, sem o nome do que é desconhecido.
 */
export interface ColheitaDoObjeto {
  itens: ItemDaColheita[]
  /** Quantas vezes dá: uma só, de novo a cada dia do mapa, ou sem limite. */
  vezes: 'uma' | 'dia' | 'sempre'
  /** A conta é de cada jogador, ou uma só para o grupo. */
  para: 'jogador' | 'grupo'
  /** Sai a lista toda, ou um item dela, sorteado. */
  sai: 'tudo' | 'sorteado'
  /** O mestre desligou sem apagar a lista. Ausente = ligada. */
  desligada?: true
  /** Ausente = ninguém colheu ainda. */
  feitas?: ColheitaFeita[]
}

/** Quem abriu (ou quebrou) o objeto, e quando. Ausente = fechado. */
export interface AberturaDoObjeto {
  /** O nome de quem abriu, para a ficha e a página Jogos do mestre. */
  por: string
  /** Quando, em ms desde 1970 no relógio do mestre. */
  em: number
  /**
   * A caixa e o barril quebrados viram destroços (`mobilia: 'caixaQuebrada'` e `'barrilQuebrado'`; antes de
   * 16/11/2026, os dois viravam `'destrocosDeMadeira'`): o tipo de antes, para o "Fechar e repor".
   */
  quebradoDe?: 'caixa' | 'barril'
  /**
   * O tamanho do objeto inteiro (px de mundo), só com `quebradoDe`: os destroços são maiores, no mesmo centro
   * (`lib/conteudoDoObjeto.ts`), e o "Fechar e repor" devolve este. Ausente = os destroços têm o tamanho do
   * objeto (os de antes de 16/11/2026), sem linha de migração.
   */
  pegadaDeAntes?: { width: number; height: number }
  /** O gaveteiro e o armário de evidências ficam desenhados abertos (29/12/2026): a versão de antes, para o "Fechar e repor". */
  versaoDeAntes?: string
}

/**
 * CONTEÚDO de baú, cofre, caixa e barril (Fase C do pedido de 15/11/2026): itens do
 * Acervo, moedas e a armadilha. Ausente = vazio (o objeto se abre do mesmo
 * jeito, sem nada dentro); sem linha de migração. NUNCA vai ao jogador: o
 * recorte (`lib/fogFilter.ts`) leva só `abrivel`. Regras em `lib/conteudoDoObjeto.ts`.
 */
export interface ConteudoDoObjeto {
  itens: ItemNoConteudo[]
  moedas: number
  armadilha: ArmadilhaDoObjeto | null
  aberto?: AberturaDoObjeto
  /**
   * MINIGAME PARA O JOGADOR (pedido de 16/11/2026): o mestre liga por objeto.
   * Ausente = o objeto de antes do interruptor: com algo dentro, ligado; vazio,
   * desligado (`minigameLigado` em `lib/conteudoDoObjeto.ts`), sem migração.
   */
  minigame?: boolean
  /**
   * DOCUMENTOS (plano dos puzzles, §1.7): os `Documento.id` da biblioteca que
   * o objeto entrega ao ser aberto. Ausente = nenhum, sem linha de migração.
   * Lido por `lerConteudoDoArquivo` (`lib/conteudoDoObjeto.ts`), posto pela
   * ficha do objeto e entregue por `net/objetoNoHost.ts` (ligação L1). Só do
   * mestre, como o resto do conteúdo: o recorte do jogador nunca o leva.
   */
  documentos?: string[]
  /**
   * A SENHA (23/12/2026), só no cofre e no baú: a fechadura de senha ou a de disco, a mesma das portas, no lugar do
   * minigame. Ausente = sem senha, sem linha de migração. Só do mestre: quem confere é `net/senhaDoObjetoNoHost.ts`, e
   * o jogador recebe só qual tela abrir e a dica.
   */
  fechadura?: Fechadura
  /**
   * "GUARDA ITENS" DESLIGADO (29/12/2026), só no gaveteiro, no armário de evidências e na mesa de escritório: o mestre desligou
   * sem perder a lista. Ausente = guarda. Grava o formato 36.
   */
  naoGuarda?: true
  /** ABRE COM (29/12/2026), só no que se abre: o nome do item que serve de chave, como na porta. Ausente = sem chave. Só do mestre. Grava o formato 36. */
  abreCom?: string
}

/** A luz que sai do objeto (0.6.41, `lib/brilhoESomDoObjeto.ts`): nasce no meio dele e anda com ele. */
export interface BrilhoDoObjeto {
  /** `#rrggbb`. */
  cor: string
  /** Em casas. */
  alcance: number
  /** De 0,1 a 1. */
  forca: number
  /** Como a luz bate (`lib/ritmoDaLuz.ts`). Ausente = parada. */
  ritmo?: RitmoDaLuz
  /** TINGE O OBJETO: de 0,1 a 1, quanto o próprio objeto toma a cor no pico do brilho. É o que faz o alarme se ver de
   *  dia, quando o halo sozinho é só um rosado no chão. Ausente = o objeto não muda de cor. */
  tinge?: number
  /** Apagado pelo mestre sem perder as escolhas. Ausente = aceso. */
  desligado?: true
}

/** O som que sai do objeto (0.6.41, `lib/brilhoESomDoObjeto.ts`): mais alto perto, some no alcance. */
export interface SomDoObjeto {
  /** `pronto:<nome>`, um som que o programa faz (`lib/sons/sonsDosObjetos/`), `midia:<id>`, um arquivo da biblioteca de sons, ou `youtube:<id>`, um vídeo dela (`lib/sons/youtube/refDoYoutube.ts`). */
  fonte: string
  /** De 0 a 1. */
  volume: number
  /** Em casas. */
  alcance: number
  /** "De vez em quando": de quantos em quantos segundos ele toca. Ausente = sem parar. */
  aCada?: { min: number; max: number }
  /** O trecho do arquivo ou do vídeo, copiado do som da biblioteca. Ausente = o som inteiro. */
  corte?: { inicioS: number; fimS?: number }
  /** O nome do som na biblioteca. Só do mestre: nunca sai no recorte. */
  nome?: string
  /** Calado pelo mestre sem perder as escolhas. Ausente = tocando. */
  desligado?: true
}

/**
 * COMPORTA QUE CORTA A ÁGUA (pedido de 14/12/2026, `lib/agua/comporta.ts`): a comporta fechada sobre um rio seca o
 * rio da comporta até a foz. Aberta ou fechada é a versão do desenho (`mobiliaVersao`: `'aberta'`; ausente =
 * fechada). Só do mestre: o recorte do jogador nunca leva o campo, só o rio seco (`RecorteDaAgua.seco`).
 */
export interface CorteDaAgua {
  /** Quanto o canal leva para esvaziar (e para encher de volta), de 1 a 5 s. */
  segundos: number
  /** Desligado pelo mestre sem perder o valor. Ausente = ligado. */
  desligado?: true
}

/**
 * "ESTE É UM ALARME" (R4.3 da rotina de NPC, `regras/vida/alarme.ts`): qualquer peça que o mestre pendurar. O guarda
 * com "Vai ao alarme" corre até ele e leva 3 s para tocar; o som anda `alcance` casas pela onda do barulho. Só do
 * mestre: o recorte do jogador nunca leva o campo (`lib/nevoa/pecasParaJogador.ts` é lista branca).
 */
export interface AlarmeDoObjeto {
  /** Até onde o toque se ouve, em casas (`ALCANCE_DO_ALARME`). */
  alcance: number
  /** Desligado pelo mestre sem perder o valor. Ausente = ligado. */
  desligado?: true
}

/**
 * "O RALO QUE SUGA O GÁS" (21/12/2026, `regras/ralo.ts`; plano `docs/planos/ralo-que-suga/PLANO.md`): o ralo ligado
 * esconde o gás pintado em volta dele, sem apagar o dado (o gás que vale é derivado, `gasSugado`). Só do mestre: o
 * recorte do jogador nunca leva o campo (`lib/nevoa/pecasParaJogador.ts` é lista branca); ela só deixa de receber as
 * casas sugadas. Ausente = o ralo de antes, que não faz nada.
 */
export interface RaloDoObjeto {
  /** "Este ralo suga gás": liga/desliga sem apagar. Desligado, nem a lista o liga. */
  ligado: boolean
  /** Sugando agora (pela ficha ou pela lista "Ao acionar"). Ausente = parado. */
  sugando?: true
  /** Até onde suga, em casas da grade do gás (`RALO_ALCANCE`). */
  alcance: number
  /** `'todos'` (os gases no alcance) ou o id de um gás da cena. */
  gas: string
  /** Só as casas da sala do ralo (a parede segura). */
  paraNaParede: boolean
}

/** As especialidades do canhão que atira (`regras/canhao.ts`, `MODELOS_DO_CANHAO`). */
export type ModeloDoCanhao = 'muralha' | 'morteiro' | 'orgao' | 'antiaereo' | 'jato' | 'gigante'

/**
 * "CANHÃO QUE ATIRA" (ideia 18 da imersão, protótipo `docs/design/imersao/canhao/`): o mestre marca num objeto-canhão a
 * especialidade, o alcance, o dano, o tremor, de que lado ele é e quem pode pegar. Cada número é opção: ausente = o do
 * modelo. Só do mestre: o recorte do jogador nunca leva o campo (`lib/nevoa/pecasParaJogador.ts` é lista branca).
 */
export interface CanhaoDoObjeto {
  modelo: ModeloDoCanhao
  /** Do grupo (a jogadora perto pode pegar, se `quem` deixa) ou inimigo (só o mestre pega). */
  lado: 'grupo' | 'inimigo'
  /** Quem pode pegar: só o mestre, ou o mestre e as jogadoras perto. */
  quem: 'mestre' | 'todos'
  /** O alcance máximo, em casas. Ausente = o do modelo. */
  alcance?: number
  /** O dano de cada bala. Ausente = o do modelo. */
  dano?: number
  /** O tremor da queda: 0 nada, 1 leve, 2 médio, 3 o andar inteiro. Ausente = o do modelo. */
  tremor?: 0 | 1 | 2 | 3
  /** A RECARGA (25/12/2026), em s: depois de um tiro este canhão não atira antes disto, seja quem for que o pegue. Ausente = desligada. */
  recarga?: number
  /** A MUNIÇÃO (25/12/2026): cada tiro da jogadora gasta um item com este nome, da mochila dela. Ausente = desligada. */
  municao?: string
  /** A FORÇA de cada efeito do tiro (25/12/2026), de 0 (desligado) a 1. Ausente = 1. */
  efeitos?: Partial<Record<EfeitoDoCanhao, number>>
  /** "Para na parede" desligada (25/12/2026): a bala e o estrago atravessam. Ausente = ligada. */
  paraNaParede?: false
  /** "Arromba porta" desligada (25/12/2026): a porta segura a bala e continua fechada. Ausente = ligada. */
  arrombaPorta?: false
  /** Desligado pelo mestre sem perder os valores. Ausente = ligado. */
  desligado?: true
}

/**
 * O som do canhão, o aviso do tiro inimigo na tela da jogadora, a fumaça da boca e da queda, o clarão com as brasas, o coice
 * da peça e da tela, e a vista da jogadora que abre ao pegar (26/12/2026).
 */
export type EfeitoDoCanhao = 'som' | 'aviso' | 'fumaca' | 'clarao' | 'coice' | 'vista'

/**
 * A MARCA DA PLANTA no móvel (Cidade viva, parte 5, `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5): o móvel que a
 * planta da casa pôs, com o id da Sala. É o que deixa o "Tirar a planta" de outro dia tirar só os móveis dela; o móvel
 * posto à mão nunca tem a marca.
 */
export interface MarcaDaPlantaNoMovel {
  casa: string
  /**
   * Onde a planta o pôs (24/12/2026): por ele a tela sabe que o mestre o tirou do lugar, e avisa antes de trocar a planta.
   * Ausente = planta de antes disso: não se sabe.
   */
  posto?: { x: number; y: number; giro: number }
}

export interface Prop extends PlayerSecret, NoPiso, NaCamada {
  id: string
  src: string
  /**
   * A PLANTA DA CASA (`MarcaDaPlantaNoMovel`). Só do mestre: o recorte da jogadora é lista branca e não leva o campo
   * (`lib/nevoa/pecasParaJogador.ts`), e o móvel copiado sozinho o perde (`lib/entityClone.ts`); o que vem com a casa
   * inteira passa a ser da casa nova (`stores/mapa/copias.ts`). Ausente = móvel
   * comum, inclusive em mapa de antes; torta sai na leitura (`lib/doMapFile/marcasDaPlanta.ts`).
   */
  planta?: MarcaDaPlantaNoMovel
  /** R4.3: a peça é um alarme (`AlarmeDoObjeto`). Ausente = não é. */
  alarme?: AlarmeDoObjeto
  /** Ideia 18: a peça é um canhão que atira (`CanhaoDoObjeto`). Ausente = só enfeite. */
  canhao?: CanhaoDoObjeto
  /** Só nas peças de muralha: de quantos quadrados ela sobe, de 2 a 5. Ausente = 3. É do mestre: a altura vai ao jogador pelo relevo, só onde ele vê. */
  alturaDaMuralha?: number
  /** 21/12/2026: o ralo que suga o gás (`RaloDoObjeto`). Só no ralo de masmorra; ausente = não suga. */
  ralo?: RaloDoObjeto
  /**
   * "Corta a água" da comporta (`CorteDaAgua`). Só na comporta. A comporta nova nasce com ele ligado; ausente =
   * desligado (a comporta de antes de 14/12/2026 não mexe na água, então mapa antigo abre igual).
   */
  cortaAgua?: CorteDaAgua
  /**
   * O MUNDO QUE MUDA (ideia 8): o objeto (alavanca, roda de válvula, painel, disjuntor; `OBJETOS_QUE_MUDAM_O_MUNDO`)
   * troca um estado da aventura quando o jogador o aciona (`regras/mundoQueMuda.ts`). Só do mestre: nunca sai no
   * recorte. Ausente = enfeite, como todo mapa de antes.
   */
  mudaOMundo?: GatilhoDoMundo
  /**
   * A AUTOMAÇÃO DOS ACIONÁVEIS (19/12/2026): a lista de efeitos que o objeto roda quando acionado
   * (`regras/automacao.ts`). Vale junto do `mudaOMundo` (o antigo primeiro, a lista depois). Só do mestre: nunca sai
   * no recorte. Ausente = como todo mapa de antes.
   */
  automacao?: AutomacaoDoAcionavel
  x: number
  y: number
  width: number
  height: number
  /**
   * O ITEM QUE A JOGADORA SOLTOU NUMA ZONA OCULTA (28/12/2026): onde caiu, como o veículo (`Token.largadaNaZona`). Parado ali, segue à
   * vista (`lib/nevoa/largadoNaZona.ts`); mudou de lugar, não vale mais. Nunca vai ao jogador.
   */
  largadaNaZona?: { x: number; y: number }
  linkedMapPath: string | null
  /** CONTEÚDO do baú, da caixa e do barril (`ConteudoDoObjeto`). Só do mestre: nunca sai no recorte. */
  conteudo?: ConteudoDoObjeto
  /**
   * Campo de FIO, só no recorte do jogador: o objeto se abre com um minigame
   * (`'fechado'`, só com o minigame ligado pelo mestre) ou já foi aberto ou
   * quebrado (`'aberto'`). Desligado e fechado: ausente. Nada do que há
   * dentro. `deserializeMap` o descarta se um arquivo trouxer.
   */
  abrivel?: 'fechado' | 'aberto'
  /**
   * Campo de FIO, só no recorte do jogador (01/12): a estátua de uma galeria NO
   * MAPA ainda não resolvida (`puzzles/estatuas/estatuasQueAndam.ts`); a tela
   * dele mostra "Empurrar" (e "Puxar", com `'puxar'`) com a ficha encostada.
   * Nada da galeria além disso. A leitura do disco o descarta.
   */
  empurravel?: 'empurrar' | 'puxar'
  /**
   * Campo de FIO, só no recorte do jogador (25/12/2026): o canhão do grupo que atira. `'todos'` = ela pega com a ficha
   * encostada; `'mestre'` = só o mestre usa; `'trancado'` = um puzzle por resolver em cima. O inimigo e o desligado
   * chegam sem marca. A leitura do disco o descarta.
   */
  canhaoNaTela?: 'todos' | 'mestre' | 'trancado'
  /** O QUE SE COLHE AQUI (25/12/2026): a lista e as regras do mestre (`regras/colheita/`). Ausente = só enfeite. */
  colheita?: ColheitaDoObjeto
  /** Campo de FIO: "aqui se colhe". O jogador não recebe a lista: pede encostado. No mapa do mestre fica sempre ausente (`propForPlayer`). */
  colheNaTela?: true
  /** ABRE E FECHA (26/12/2026, `./abreEFecha.ts`): as regras do mestre. Ausente = só enfeite. O estado é a `mobiliaVersao`. Grava o formato 15. */
  abreEFecha?: import('./abreEFecha').AbreEFecha
  /** Campo de FIO, só no recorte do jogador: a peça que ele vê abre e fecha. A leitura do disco o descarta. */
  passagemNaTela?: import('./abreEFecha').PassagemNaTela
  /** O QUADRO DE INVESTIGAÇÃO (29/12/2026, `./quadro.ts`): o que o mestre prendeu. Ausente = enfeite. SÓ DO MESTRE. Grava o formato 36. */
  quadro?: import('./quadro').QuadroDaPeca
  /** Campo de FIO, só no recorte do jogador: este quadro se olha. Igual com nada ou com vinte coisas presas. A leitura do disco o descarta. */
  quadroNaTela?: true
  /** O EXTINTOR QUE APAGA (29/12/2026, `./quadro.ts`). Ausente = enfeite. Só do mestre. Grava o formato 36. */
  extintor?: import('./quadro').ExtintorDaPeca
  /** Campo de FIO, só no recorte do jogador: este extintor ainda apaga. A leitura do disco o descarta. */
  extintorNaTela?: true
  /** A PLACA DE PRESSÃO (29/12/2026, `./placa.ts`): as escolhas do mestre. Ausente = só enfeite. O estado é a `mobiliaVersao`. Nunca vai à jogadora. Grava o formato 37. */
  placa?: import('./placa').PlacaDePressao
  /** "DAQUI SE PILOTA" (V2 dos veículos, 26/12/2026): o timão, o painel, no mapa de dentro. Só do mestre: a página sabe pelo aviso do volante. */
  comando?: true
  /** AVISO DE QUE DÁ PARA USAR (23/12/2026, `./avisoDeUso.ts`), só do objeto que se aciona. Ausente = segue a cena. Só do mestre. */
  avisoDeUso?: import('./avisoDeUso').AvisoDeUso
  /** Um jogador já usou e o aviso é dos que somem. Gravada pelo mestre; ausente = ainda não. */
  avisoUsado?: true
  /** Campo de FIO, só no recorte do jogador: o contorno e a seta a desenhar agora. A leitura do disco o descarta. */
  avisoNaTela?: import('./avisoDeUso').AvisoNaTela
  /** O ECO DO MECANISMO (27/12/2026, `./eco.ts`), só do objeto que se aciona. Ausente = desligado. Só do mestre. Grava o formato 17. */
  eco?: import('./eco').EcoDoMecanismo
  /** ÚNICO override de camada do schema. 'objetos' vs 'decoracao' é a
   *  única distinção que o tipo da entidade não deriva sozinho.
   *  undefined = 'objetos'. */
  layer?: 'objetos' | 'decoracao'
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). */
  rotation?: number
  /** Prop não pode ser movido/editado. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** "Oculto no editor": fantasma transparente no mapa do mestre, e o
   *  jogador nunca o recebe (`lib/nevoa/`). `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** MOBÍLIA DESENHADA: o objeto é um móvel do catálogo (`lib/mobilia.ts`),
   *  sem imagem (`src: ''`), desenhado como silhueta chapada com o glifo do
   *  tipo por cima, no editor e na tela do jogador. `undefined` = objeto
   *  comum de imagem (comportamento de sempre) — sem linha de migração; tipo
   *  fora do catálogo vindo do disco some na leitura (`deserializeMap`).
   *  Vai ao jogador junto do móvel que ele enxerga: o tipo É o desenho. */
  mobilia?: TipoMobilia
  /** "Preencher" do móvel: `false` = só o contorno fino e o glifo, fundo
   *  transparente. Ausente (ou `true`) = preenchido, a silhueta chapada de
   *  sempre; só o `false` é gravado, o `true` some na leitura e na edição.
   *  Vale só com `mobilia`; vai ao jogador junto do tipo. */
  mobiliaPreenchido?: boolean
  /** Cor do preenchimento do móvel, sempre `#rrggbb` minúsculo (`lib/mobilia.ts`
   *  normaliza e recusa o resto na leitura e na travessia). Ausente = o preto
   *  translúcido de sempre; presente = chapado na cor, opaco. Só com `mobilia`. */
  mobiliaCor?: string
  /** Cor do contorno e do glifo do móvel, `#rrggbb` como `mobiliaCor`. Ausente =
   *  o fio claro translúcido de sempre; presente = a cor, opaca, mesma espessura. */
  mobiliaCorDaLinha?: string
  /** "Vista" do móvel: `'lado'` desenha o perfil (a cadeira em L, o baú com a
   *  tampa em arco, a frente do armário de cozinha e a do aparador, as pedras
   *  da fogueira) na pegada de lado. Ausente = de frente, o desenho de sempre
   *  — sem linha de migração; só o `'lado'` é gravado. Vale só nos tipos com
   *  vista (`TIPOS_COM_VISTA` em `lib/mobilia.ts`): em outro tipo some na leitura
   *  e na travessia, e o desenho ignora. Vai ao jogador junto do tipo. */
  mobiliaVista?: VistaMobilia
  /** CERCA CURVA (pedido de 13/10/2026): a volta do arco da cerca, em GRAUS com
   *  sinal — positivo arqueia para baixo (+y) na cerca deitada sem giro e
   *  para a esquerda (−x) na cerca em pé —, até meia volta (±180). Em graus, e não em px
   *  de flecha como `Stair.curva`: esticada pelos cantos do objeto, a cerca
   *  mantém a volta e a flecha cresce com a corda. Ausente = reta, o desenho
   *  de sempre — sem linha de migração. Vale só na cerca (`lib/mobilia.ts`
   *  recusa o resto na leitura e na travessia); vai ao jogador junto do tipo. */
  mobiliaCurva?: number
  /** MURO DE FOGO (pedido de 15/11/2026): a linha traçada pelo mestre (à mão
   *  ou ponto a ponto), em frações 0..1 da caixa do objeto, sem girar; mover,
   *  esticar e girar com as alças de sempre levam o traço junto. Aberto (não
   *  fecha), 2 pontos ou mais. Vale só no muro de fogo e nos fios (`lib/mobilia/fio.ts`); ausente
   *  = reta pelo meio da caixa, no lado comprido. */
  tracado?: RegionPoint[]
  /** TAPETE (pedido de 15/10/2026): a "Forma" do tapete. Só `'redondo'` é
   *  gravado; ausente = retangular — sem linha de migração. Vale só no tapete
   *  (`lib/mobilia.ts` recusa o resto na leitura e na travessia); vai ao
   *  jogador junto do tipo. Os PRATOS (mesa posta, 28/10/2026) usam o mesmo
   *  campo para a forma deles: só `'vazio'` e `'pilha'` são gravados; ausente =
   *  prato cheio. A LAREIRA e a FORNALHA (29/10/2026) guardam aqui o fogo:
   *  só `'apagado'` é gravado; ausente = aceso. Os TRONCOS e o FENO
   *  (29/10/2026) guardam a forma: só `'lenha'` (troncos) e `'monte'` (feno);
   *  ausente = a pilha de toras e os fardos. O CHAFARIZ (02/11/2026) guarda a
   *  forma e a água juntas: `'quadrado'`, `'desligada'` ou
   *  `'quadrado-desligada'`; ausente = redondo com a água ligada. Os objetos de
   *  VENTO (02/11/2026: cata-vento de fazenda, moinho, cata-vento de brinquedo)
   *  guardam `'parado'`; ausente = as pás girando. O moinho guarda também a
   *  forma Torre (03/11/2026): `'torre'` ou `'torre-parado'`; ausente = o
   *  Clássico. A PONTE (03/11/2026) guarda `'pedra'` ou `'corda'`; ausente =
   *  a ponte de madeira. A COVA (07/11/2026) guarda a versão do Atual:
   *  `'antiga'` ou `'pedras'`; ausente = a fresca. */
  mobiliaForma?: import('../../lib/mobilia/dirigivel').FormaGravadaDoDirigivel | Extract<FormaDoTapete, 'redondo'> | Exclude<FormaDosPratos, 'cheio'> | Exclude<FogoDoMovel, 'aceso'> | FormaGravadaDaPilha | FormaGravadaDoChafariz | FormaGravadaDoVento | FormaGravadaDaPonte | FormaGravadaDaCova | FormaGravadaDaMontanha | FormaGravadaDaPintura
  /** VERSÃO DENTRO DO OBJETO (I0-a do plano de arte por tema, 28/11/2026,
   *  `docs/design/arte-temas/PLANO.md`): o id de uma das versões do tipo na
   *  tabela `lib/mobilia/versoes.ts` (nicho funerário `'aberto'`, pirâmide em
   *  degraus `'alagada'`...). Só a versão que difere da 1ª é gravada; ausente =
   *  a 1ª, o desenho de sempre, então mapa antigo abre igual, sem linha de
   *  migração. Versão que o tipo não conhece some na leitura e na travessia
   *  (`lib/mobilia.ts`). Separada de `mobiliaForma` e da `variante` da imagem
   *  (o fogo, a pilha, a lápide): as duas coisas convivem no mesmo objeto. */
  mobiliaVersao?: string
  /** A IMAGEM DO MESTRE na pintura de parede (28/11/2026, `lib/mobilia/pintura.ts`): a referência de mídia
   *  `midia:<id>` (o mesmo caminho dos retratos das fichas) e o enquadramento (o ponto do meio e a aproximação).
   *  Só na pintura; fica guardada quando o mestre volta para uma pintura de fábrica e só viaja ao jogador na
   *  versão "Imagem sua" (`mobiliaParaJogador`). */
  mobiliaImagem?: ImagemDaPintura
  /** CAMA EM TRÊS CORES (pedido de 15/10/2026): cor do travesseiro, `#rrggbb`
   *  minúsculo como `mobiliaCor`. Ausente = o travesseiro pinta com a cama,
   *  o desenho de sempre — sem linha de migração. Vale só nas camas (`catre`
   *  e, desde 11/11/2026, `camaDeCasal`; `ehCama` em `lib/mobilia.ts`): em
   *  outro tipo some na leitura e na travessia. Vai ao jogador junto do tipo.
   *  Com textura, o desenho lê o material de tecido mais perto da cor. */
  mobiliaCorDoTravesseiro?: string
  /** Cor do cobertor da cama, da dobra ao pé (a madeira fica à vista nos
   *  lados e no pé), `#rrggbb` com as mesmas regras de `mobiliaCorDoTravesseiro`.
   *  Ausente = o desenho de sempre. */
  mobiliaCorDoCobertor?: string
  /** DESENHO DO MÓVEL (Meio-Termo, retoque Q): `'linhas'` = a versão antiga, de
   *  linhas, mesmo com o Meio-Termo ligado (o catálogo a oferece na MT12).
   *  Ausente = o desenho do estilo da casa, sem linha de migração. Só `'linhas'`
   *  num tipo do catálogo é lido e atravessa (`lib/mobilia.ts`); vai ao jogador
   *  junto do tipo. */
  mobiliaDesenho?: 'linhas'
  /** VISTA 3/4 DESTE MÓVEL (pedido de 15/11/2026: ligar 3/4 num objeto mudava
   *  todos). `true` = este móvel em 3/4, `false` = este móvel de cima, mesmo
   *  com o mapa em 3/4. Ausente = segue `MapData.vistaDosMoveis`, então mapa
   *  antigo abre igual, sem linha de migração. Só existe quando difere do mapa;
   *  ligar ou desligar o mapa inteiro apaga as escolhas por objeto. A vista
   *  efetiva sai de uma função só (`lib/mobilia/vistaTresQuartos.ts`); vai ao
   *  jogador junto do tipo. */
  mobiliaTresQuartos?: boolean
  /** COISA EM CIMA (22/12/2026, item 15): esta peça está em cima de um móvel e é desenhada por cima dele, fora da
   *  sombra de chão. Só `true` existe. Ausente = segue o tipo, como sempre. Vai ao jogador. Grava o formato 8. */
  emCima?: true
  /** DESGASTE (22/12/2026, item 19): a tinta da peça na sala abandonada ou queimada. Ausente = a cor de sempre. Vai ao jogador. Grava o formato 8. */
  desgaste?: DesgasteDoObjeto
  /** AS LUZES QUE ANDAM E O LETREIRO (26/12/2026, o Cassino): o que o mestre mudou nas lâmpadas e no texto do néon
   *  (`lib/mobilia/luminosos.ts`). Só nos tipos que os têm. Ausente = como nasce. Vai ao jogador. Grava o formato 8. */
  luminoso?: LuminosoDoObjeto
  /** O PÓRTICO DETECTOR (28/12/2026): o tempo aceso, a força da luz e o volume do apito que o mestre mudou
   *  (`lib/mobilia/detector.ts`). Só no pórtico. Ausente = como nasce. Vai ao jogador. Grava o formato 28. */
  detector?: DetectorDoObjeto
  /** OS EFEITOS DA MÁQUINA (29/12/2026): o giro, o vapor, a fumaça, a faísca, a fornalha e a luz de janela, cada um com a chave e a barra dele
   *  (`lib/mobilia/efeitosDaPeca.ts`). Ausente = como nasce. Vai ao jogador. Grava o formato 43. */
  efeitos?: EfeitosDaPeca
  /** O RELÓGIO parado (31/12/2026): a hora em que os ponteiros ficam. Ausente = marcam a hora da cena. Vai ao jogador. Grava o formato 63. */
  relogio?: { readonly hora: number }
  /** A CORRIDA DE ANIMAIS (31/12/2026, `./corrida.ts`): o que o mestre escolheu na pista. Só dele: diz quem ganha. Grava o formato 63. */
  corrida?: import('./corrida').CorridaDeAnimais
  /** A largada dada, só com o app aberto (`stores/corridasEmCurso.ts`). Não vai ao arquivo nem ao jogador. */
  largada?: import('./corrida').LargadaDaCorrida
  /** Campo de FIO, só no recorte do jogador: onde cada animal está nos próximos segundos. A leitura do disco o descarta. */
  corridaNaTela?: import('./corrida').CorridaNaTela
  /** A LUZ DA PEÇA (29/12/2026, `lib/mobilia/luzDaPeca.ts`): a cor, o alcance e a força que o mestre escolheu. Só na peça que ilumina.
   *  Ausente = a luz da tabela. Vai ao jogador. Grava o formato 45. */
  luz?: LuzDaPeca
  /** A ferramenta Caverna pôs esta peça (a tocha, o cristal): o modo Apagar dela só tira o que tem esta marca. SÓ DO MESTRE. Grava o formato 45. */
  daCaverna?: true
  /** "Rótulo para jogadores": nome curto escrito na silhueta que o jogador vê
   *  ("Guarda-roupa"). Ausente = só a silhueta, como antes deste campo — sem
   *  linha de migração. ATRAVESSA para o jogador só junto com o objeto, aparado
   *  e no teto de `lib/propPlayerLook.ts`. */
  playerLabel?: string
  /** "Mostrar imagem ao jogador": cópia pequena e AUTO-CONTIDA da imagem do
   *  objeto (`data:image/...;base64,...`), a mesma regra e o mesmo teto da foto
   *  da ficha (`lib/tokenPhoto.ts`). `src` é caminho do disco do mestre e nunca
   *  sai; esta cópia é a única imagem do objeto que atravessa o recorte.
   *  Ausente = interruptor desligado (só a silhueta). */
  playerImage?: string
  /** ITEM NO CHÃO (entrega 5): o objeto é um item que o jogador pega — a
   *  IMAGEM do item deitada no mapa, que o mestre arrasta e redimensiona como
   *  qualquer objeto. `src` fica vazio: a imagem é `item.imagem`, referência de
   *  mídia que o mestre lê do disco e o jogador pela URL da sala (nunca
   *  embutida no snapshot). Vai ao jogador só numa cópia limpa
   *  (`itemParaJogador`, `lib/itemNoMapa.ts`), junto do objeto que ele enxerga.
   *  Ausente = objeto comum — sem linha de migração (`readPinItem` no disco). */
  item?: PinItem
  /** ESTRELA DO ITEM (17/11/2026, `lib/itemNoMapa.ts`): o item no chão aparece
   *  como uma estrelinha dourada brilhando (`pixi/estrelasDosItens.ts`) em vez
   *  da imagem. Fica no OBJETO, nunca no `item`: o `item` inteiro vai à mochila
   *  ao pegar, e a marca não é do item. Só vale junto de `item`. O jogador
   *  recebe só a marca e "Algo brilha aqui" (`itemDoBrilho`), ou o nome que
   *  todos já conhecem (`nomeNaEstrela`): o resto chega só quando ele pega.
   *  Ausente = a imagem, como antes. */
  marcaDoItem?: 'estrela'
  /** BARRA A PASSAGEM (12/11/2026, `lib/obstaculosDeObjeto.ts`): a ficha do
   *  JOGADOR não atravessa este objeto (o mestre atravessa sempre). Só é
   *  gravado quando difere do padrão do tipo (`ehMovelQueBarra`: o moinho barra,
   *  a mesa e a imagem solta não): ausente = o padrão do tipo, e voltar ao
   *  padrão apaga o campo. Mapa de antes abre e salva igual. Vai ao jogador
   *  junto do objeto que ele enxerga: a tela dele planeja o caminho com ele. */
  barraPassagem?: boolean
  /** TAPA A VISÃO (construções, 12/11/2026, `lib/obstaculosDeObjeto.ts`): a
   *  construção segura o olhar do jogador como parede (a forma da colisão), e
   *  aparece para ele como o telhado da casa (viu um pedaço, sai inteira e fica
   *  lembrada). Só construção (`lib/mobilia/construcoes.ts`) e o portão de rocha têm a chave. Só é
   *  gravado quando difere do padrão do tipo (liga na torre de pedra, moinho,
   *  mausoléu e blocos de inscrições): ausente = o padrão. Mapa de antes abre
   *  e salva igual; a 0.5.61 ignora o campo. Vai ao jogador junto da construção
   *  que ele recebe: a luz da tela dele é contada com ele. */
  tapaVisao?: boolean
  /** METÁLICO (L7g, 04/12/2026, `lib/metalDoMapa.ts`): o objeto é de metal para o
   *  "Há metal ali?" do Passo de Tração (a grade de ferro, o portão). Só o `true` é
   *  gravado; ausente = não é metal, e mapa de antes abre e salva igual. Fica só com o
   *  mestre: a conta é do host, e o recorte do jogador não leva o campo. */
  metalico?: true
  /** BRILHA (0.6.41, pedido do dono de 14/12/2026): o objeto acende uma luz, que pode pulsar. A luz nasce na
   *  leitura (`luzesDosItens`) e vai ao jogador como luz; este campo fica com o mestre. Ausente = não brilha,
   *  e mapa de antes abre e salva igual. */
  brilho?: BrilhoDoObjeto
  /** FAZ SOM (0.6.41, o mesmo pedido). Vai ao jogador junto do objeto que ele recebe, sem o nome do arquivo
   *  (`somParaJogador`). Ausente = mudo, e mapa de antes abre e salva igual. */
  som?: SomDoObjeto
  /** Altura para a sombra, em casas (22/12/2026, item 3), 0 a 8, passo 0,05. Ausente = a do tipo; 0 = sem sombra, não rasteiro. Grava o formato 8. */
  alturaDaSombra?: number
  /** VÍDEO COMO PEÇA (22/12/2026, item 29, `lib/videoDoObjeto.ts`). Ausente = objeto de sempre. Vai ao jogador só com o objeto à vista. Grava o formato 8. */
  video?: VideoDoObjeto
}

/** Como a peça está gasta: o tempo da sala abandonada ou o fogo da queimada. */
export type DesgasteDoObjeto = 'velho' | 'queimado'

/** O que o mestre mudou nas luzes que andam e no letreiro (`lib/mobilia/luminosos.ts`). Campo ausente = como nasce. */
export interface LuminosoDoObjeto {
  /** O texto do letreiro, até 24 letras; vazio = placa sem texto. */
  texto?: string
  /** De 0,1 a 1. */
  forca?: number
  /** As lâmpadas não acendem nem andam. `false` = o mestre ligou a que nasce desligada (o celular aceso). */
  desligado?: boolean
}

/** O que o mestre mudou no pórtico detector (`lib/mobilia/detector.ts`). Campo ausente = como nasce. */
export interface DetectorDoObjeto {
  /** Quanto tempo fica aceso depois que alguém passa, de 0,5 a 6 segundos. */
  segundos?: number
  /** De 0 (sem luz) a 1. */
  luz?: number
  /** De 0 (sem apito) a 1. */
  som?: number
  /** SÓ APITA COM METAL (29/12/2026): quem decide é o mestre, pela mochila de quem passou. Ausente = apita para todos. Grava o formato 36. */
  soMetal?: true
}

export type NomeDoEfeito = 'giro' | 'vapor' | 'fumaca' | 'faisca' | 'fornalha' | 'janela' | 'bandeira' | 'balanco' | 'agua' | 'nuvem' | 'fogo' | 'calor' | 'tremor'

/** O que o mestre mudou num efeito da máquina. Campo ausente = como nasce. */
export interface EfeitoDaPeca {
  desligado?: true
  /** Só no efeito que nasce apagado (o fogo dos destroços): o mestre o acendeu. */
  ligado?: true
  /** No giro, vezes a velocidade de fábrica (0,25 a 3); nos outros, a força (0,1 a 1). */
  valor?: number
  /** Só no giro: anda no sentido contrário. */
  aoContrario?: true
  /** Só no vapor e na fumaça: a cor, quando não é a de fábrica. Grava o formato 58. */
  cor?: CorDaFumaca
  /** Só no vapor e na fumaça: para onde o vento os leva. Ausente = o vento da cena. Grava o formato 58. */
  vento?: import('./ambiente').DirecaoDoVento
}

/** As cores da fumaça na ficha (`lib/mobilia/efeitosDaPeca.ts`). */
export type CorDaFumaca = 'escura' | 'cinza' | 'branca'

/** O que o mestre mudou nos efeitos de uma máquina (`lib/mobilia/efeitosDaPeca.ts`). */
export type EfeitosDaPeca = { [K in NomeDoEfeito]?: EfeitoDaPeca }

/** A luz que o mestre escolheu para uma peça que ilumina (`lib/mobilia/luzDaPeca.ts`). Campo ausente = o da peça. */
export interface LuzDaPeca {
  /** `#rrggbb`. */
  cor?: string
  /** Até onde vai além da borda da peça, em casas: de 0,5 a 20. */
  alcance?: number
  /** De 0,1 a 1. A peça com lâmpada guarda a dela em `Prop.luminoso`. */
  forca?: number
}

/** Móveis do catálogo da mobília desenhada (`lib/mobilia.ts`). */
export type TipoMobilia = import('../../lib/mobilia/tipos').TipoMobilia

/** Vista de um móvel com vista (`lib/mobilia.ts`): de frente (o padrão) ou de lado. */
export type VistaMobilia = 'frente' | 'lado'

/** "Forma" do tapete (`lib/mobilia.ts`): retangular (o padrão) ou redondo. Só o redondo é gravado. */
export type FormaDoTapete = 'retangular' | 'redondo'

/** "Forma" dos pratos, a mesa posta (`lib/mobilia.ts`): prato cheio (o padrão), vazio ou a pilha. Só vazio e pilha são gravados. */
export type FormaDosPratos = 'cheio' | 'vazio' | 'pilha'

/** "Fogo" da lareira e da fornalha (`lib/mobilia/fogoDeCasa.ts`): aceso (o padrão) ou apagado. Só o apagado é gravado. */
export type FogoDoMovel = import('../../lib/mobilia/fogoDeCasa').FogoDoMovel

/** "Forma" dos troncos e do feno (`lib/mobilia/pilhas.ts`): a pilha de toras ou a lenha; os fardos ou o monte. */
export type FormaDaPilha = import('../../lib/mobilia/pilhas').FormaDaPilha
/** A forma dos troncos e do feno que o mapa grava: só a segunda de cada um. */
export type FormaGravadaDaPilha = import('../../lib/mobilia/pilhas').FormaGravadaDaPilha
/** O chafariz (`lib/mobilia/chafariz.ts`): a forma (Redondo | Quadrado), a água (Ligada | Desligada) e o que o mapa grava. */
export type FormaDoChafariz = import('../../lib/mobilia/chafariz').FormaDoChafariz
export type AguaDoChafariz = import('../../lib/mobilia/chafariz').AguaDoChafariz
export type FormaGravadaDoChafariz = import('../../lib/mobilia/chafariz').FormaGravadaDoChafariz
/** Os objetos de vento (`lib/mobilia/cataVento.ts`): as pás Girando ou Paradas. */
export type VentoDoMovel = import('../../lib/mobilia/cataVento').VentoDoMovel
/** O moinho (`lib/mobilia/cataVento.ts`): Clássico ou Torre; com o vento, no mesmo campo. */
export type FormaDoMoinho = import('../../lib/mobilia/cataVento').FormaDoMoinho
export type FormaGravadaDoVento = import('../../lib/mobilia/cataVento').FormaGravadaDoVento
/** A ponte (`lib/mobilia/ponte.ts`): Madeira, Pedra ou Corda; o mapa grava só a pedra e a corda. */
export type FormaDaPonte = import('../../lib/mobilia/ponte').FormaDaPonte
export type FormaGravadaDaPonte = import('../../lib/mobilia/ponte').FormaGravadaDaPonte
/** A cova (`lib/mobilia/cova.ts`): Fresca, Antiga ou Com pedras; o mapa grava só a antiga e a com pedras. */
export type FormaDaCova = import('../../lib/mobilia/cova').FormaDaCova
export type FormaGravadaDaCova = import('../../lib/mobilia/cova').FormaGravadaDaCova
/** A montanha (`lib/mobilia/montanha.ts`): sem neve ou com neve; o mapa grava só a com neve. */
export type FormaGravadaDaMontanha = import('../../lib/mobilia/montanha').FormaGravadaDaMontanha
/** A pintura (`lib/mobilia/pintura.ts`): a moldura e o tamanho que não são os de partida, e a imagem do mestre. */
export type FormaGravadaDaPintura = import('../../lib/mobilia/pintura').FormaGravadaDaPintura
export type ImagemDaPintura = import('../../lib/mobilia/pintura').ImagemDaPintura
