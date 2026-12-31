/** O pino e o que ele carrega: destino, saídas, passe, fechadura, coleção, loja e cartas (saíram do `types/map.ts`, Fase 3). */

import type { VitrineDaLoja } from './loja'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { CenarioDoPino } from '../../cenario/catalogo'
import type { FalaDoPino, FalaParaJogador, QuandoDoCenario } from '../cenarioEFalas'
import type { MinigameDoPino, MinigameVisivel } from '../../minigames/tipos'
import type { AutomacaoDoAcionavel } from './automacao'
import type { NaCamada, PlayerSecret } from './camadas'
import type { GatilhoDoMundo, RegraDeEstado } from './estadoDoMundo'
import type { DadosDoItem, PinItem } from './itens'
import type { NoPiso } from './pisos'
import type { EstiloDoPino, PinoNaMesa, PinoNaTela, RegraDoPino } from './pinosDeIntencao'

/**
 * "!" (aqui tem algo), "?" (investigue aqui), o pino de VIAGEM (a passagem
 * que leva de uma cena da aventura para outra), a ALAVANCA (abre ou fecha a
 * porta ligada em `Pin.portaLigada`) e o MINIGAME (o desafio de dança gravado
 * em `Pin.minigame`; se todos passarem, abre a mesma `Pin.portaLigada`). Os
 * três últimos são aditivos — pino gravado antes deles continua sendo "!" ou "?".
 */
export type PinKind = 'exclamacao' | 'interrogacao' | 'viagem' | 'alavanca' | 'minigame'

/**
 * Para onde um pino de viagem leva: a cena de destino e o pino PAR dela, que é
 * o ponto de chegada. A ligação é gravada nos DOIS pinos (mão dupla), então o
 * par sempre leva de volta.
 */
export interface PinDestination {
  sceneId: string
  pinId: string
}

/**
 * Uma saída como o JOGADOR a enxerga: o id que o pedido leva de volta e o
 * rótulo que o mestre escreveu. Nunca o destino — o nome ou o id da cena
 * diria ao jogador que a outra cena existe antes de o mestre deixar passar.
 */
export interface PinExitLabel {
  id: string
  rotulo: string
  /**
   * SÓ NO RECORTE DO JOGADOR: o par desta saída é a chegada oculta (mão
   * única) — o cartão marca "Só ida". Quem monta é o host (`lib/fogFilter.ts`);
   * o mestre nunca grava. Ausente = a saída de sempre, com volta.
   * Ausência documentada, sem linha de migração: `escolhas` inteiro (e o
   * `soIda` de cada saída junto) já volta ausente do disco (`lib/mapFile.ts`).
   */
  soIda?: true
  /**
   * MODO POR SAÍDA: como o jogador passa por ESTA saída. Ausente = o modo do
   * pino (`Pin.passagem`), que é o da principal — mapa gravado antes disto
   * abre igual, sem linha de migração (`readPinExits` confere a forma). No
   * mapa do mestre só a saída EXTRA o grava; no recorte do jogador
   * (`lib/fogFilter.ts`) ele vai só quando difere do modo do pino.
   */
  passagem?: ExitPassage
}

/**
 * Os modos que uma saída pode ter por conta própria. O passe fica de fora: o
 * item e as fichas que abrem a catraca são do pino inteiro (`Pin.passe`).
 */
export type ExitPassage = Extract<PinPassage, 'pede' | 'livre' | 'trancada'>

/**
 * ENCRUZILHADA (G8): uma saída EXTRA do pino de viagem. A saída principal
 * continua em `Pin.destino` (e o rótulo dela em `Pin.rotulo`), para mapa
 * gravado antes das encruzilhadas abrir igual; as outras moram aqui, cada uma
 * ligada em mão dupla ao próprio pino par.
 */
export interface PinExit extends PinExitLabel {
  destino: PinDestination
}

/**
 * Como o pino de viagem deixa o jogador passar. Numa mesa de 4 a 7 jogadores
 * espalhados por várias cenas, aprovar cada passagem vira gargalo do mestre:
 * - `pede`: o jogador pede e o mestre decide ("Deixar ir"). É o de sempre;
 * - `livre`: o jogador passa sozinho, e o mestre só lê que ele chegou;
 * - `trancada`: ninguém passa sozinho; o jogador pode pedir ao mestre, que
 *   libera ou não (a menos que o pino seja `mudo`: aí nada chega);
 * - `passe`: crachá, catraca — a ficha com o passe (`Pin.passe`) passa
 *   sozinha, e a sem passe gera o pedido "sem passe" ao mestre. Deixar uma
 *   passar não muda o modo: a catraca continua fechada para as outras.
 * Cada pino do par tem o seu: a porta pode ser livre para ir e trancada para
 * voltar.
 */
export type PinPassage = 'pede' | 'livre' | 'trancada' | 'passe'

/**
 * O que abre um pino no modo `passe`: um ITEM na mochila da ficha (pelo nome,
 * sem ligar para maiúscula e acento — "Crachá") e/ou a MARCA do mestre, as
 * fichas que ele deixou passar por id. Os dois ausentes = ninguém tem passe.
 * NUNCA sai no recorte do jogador (`lib/fogFilter.ts`): diria o que abre a
 * catraca e quem já pode passar.
 */
export interface PinPass {
  /** Nome do item que abre. `undefined` === o passe não pede item. */
  item?: string
  /** Ids das fichas marcadas. `undefined` === nenhuma marcada — sem linha de
   *  migração: quem lê do disco é `readPinPass` (`lib/pinPass.ts`), que
   *  confere `item` e `fichas` juntos. */
  fichas?: string[]
}

/**
 * POR QUE a passagem trancada não deixa passar. A AUSÊNCIA é "Está trancada"
 * (a chave, o de sempre); os outros dizem ao jogador que não é questão de
 * achar a chave. Lista curta de propósito: texto livre do mestre seria mais
 * um lugar para escapar o que ele não quer contar.
 */
export type PinBlockReason = 'desabou' | 'alagada' | 'em-chamas' | 'sem-energia'

/**
 * CABINE DE TRANSPORTE, como a PARADA a diz ao jogador: a cabine está `aqui`;
 * está aqui mas `ocupada` (alguém embarcou e espera o mestre); não está e
 * esta parada já a `chamada`; ou está `longe` — nunca qual cabine é, em que
 * parada ela está nem quem está dentro. A cabine mora na aventura (`lib/cabine.ts`).
 */
export type CabineNaParada = 'aqui' | 'ocupada' | 'longe' | 'chamada'

/**
 * Símbolo desenhado DENTRO da cabeça do pino, no lugar do glifo. Os seis que o
 * usuário pediu: o mestre crava "aqui tem um baú" e "aqui tem uma armadilha" e
 * enxerga a diferença no mapa, sem abrir os dois para lembrar qual é qual.
 *
 * O campo é OPCIONAL no `Pin` de propósito: a AUSÊNCIA é o padrão, e ausente
 * desenha exatamente o pino de hoje ("!" ou "?"). Mapa salvo antes deste campo
 * abre com a cara que tinha — mesma regra de `locked` e de `FloorPiece.fillColor`.
 */
export type PinIcon = 'bau' | 'armadilha' | 'chave' | 'perigo' | 'escada' | 'agua' | 'item'

/**
 * FECHADURA COM SEGREDO — como o jogador entra com a combinação no cartão:
 * `teclado` (digita, aceita letras) ou `volantes` (gira uma rodinha de 0 a 9
 * por casa).
 */
export type PinLockForm = 'teclado' | 'volantes'

/**
 * A fechadura como o MESTRE a grava. Mora só no mapa do mestre: o recorte do
 * jogador (`lib/fogFilter.ts`) nunca a copia, e quem confere a tentativa é o
 * host (`net/hostSession.ts`). Ver `lib/pinLock.ts`.
 */
export interface PinLock {
  /** A combinação. Conferida sem espaço, traço, ponto, barra nem caixa (`normalizeLockAnswer`). */
  resposta: string
  forma: PinLockForm
  /** Um jogador acertou. Ausente = fechada, sem linha de migração; do disco só `true` volta (`readPinLock`). */
  aberta?: true
  /** Id da parede-porta DESTA cena que acertar destranca junto (não abre: só destranca). Ausente = nenhuma, sem linha de migração. */
  abrePorta?: string
}

/**
 * O que o JOGADOR sabe da fechadura fechada: a forma e, SÓ nos volantes,
 * quantas casas ela tem — o que qualquer um vê olhando um cadeado de volantes.
 * O teclado não mostra o tamanho da senha, então ele nem viaja. Nunca a
 * resposta nem a porta ligada. Montado por `lib/fogFilter.ts`; o mestre nunca grava.
 */
export type PinLockPublic = { forma: 'teclado' } | { forma: 'volantes'; casas: number }

/**
 * COLEÇÃO DE PISTAS — o pino é a peça `parte` de `total` da coleção `nome`
 * ("Letreiro", peça 5 de 12). Mora só no mapa do mestre: o recorte do jogador
 * (`lib/fogFilter.ts`) nunca a copia. Quem lê o cartão ganha a peça, e o host
 * (`net/hostSession.ts`) manda ao jogador só o nome, o total e as peças que
 * ELE tem; `inteira` só vai com todas juntas. Ver `lib/colecao.ts`.
 */
export interface PinColecao {
  nome: string
  /** Número desta peça, de 1 a `total`. */
  parte: number
  total: number
  /**
   * A frase ou o item inteiro, lido por quem juntar todas. Ausente = só a
   * contagem, sem linha de migração: quem confere a forma do disco é
   * `readPinColecao` (`lib/colecao.ts`), chamada por `lib/mapFile.ts`.
   */
  inteira?: string
}

/**
 * DE ONDE VEM O TEXTO de uma coisa do mapa ligada ao Prelúdio (P3 do estudo
 * de 15/11): o verbete e a seção. O texto mora no Prelúdio e é editado só lá;
 * a coisa do mapa aponta. Hoje só o pino (`Pin.fonte`); objeto, sala e desafio
 * ganham o mesmo campo, uma fatia cada.
 *
 * Só do mestre: NUNCA sai no recorte do jogador (`pinForPlayer` é lista do que
 * vai, e este campo não está nela). O `description` do pino é a cópia do
 * MESTRE, que a janela do mapa mantém em dia com a seção já passada pelo
 * limpador do pacote do jogador (`lib/preparo/pinoLigado.ts`): sem bloco de
 * segredo, sem link da mesa. Ela fica no pino se ele o desligar do Prelúdio. A
 * JOGADORA só recebe o que foi REVELADO A ELA (`regras/reveladoNoPino.ts`,
 * 24/12/2026): oculto, segredo, verbete apagado ou Prelúdio não lido = nada.
 * Ausente = o pino de sempre, com texto próprio — sem migração. O
 * disco só aceita a forma certa (`readFonteNoPreludio`, `lib/mapFile.ts`).
 */
export interface FonteNoPreludio {
  /** O verbete (`preparo/verbetes/<id>.json`). */
  verbeteId: string
  /** A forma do verbete onde a seção mora (Dia/Noite). */
  formaId: string
  secaoId: string
  /** Cópia do nome do verbete e do título da seção: o mestre reconhece a ligação com o Prelúdio fechado. */
  verbete: string
  secao: string
  /**
   * Posto no mapa já com a regra de 24/12/2026 (só vai ao jogador o que foi
   * revelado). Ausente = pino de antes, cujo texto os jogadores liam mesmo
   * oculto: ao abrir o mapa o mestre é avisado e escolhe.
   */
  soRevelado?: true
  /**
   * Só no pino de antes: o texto que ele tinha no arquivo quando a cópia foi
   * trocada pela do verbete de agora. É o que as jogadoras liam, e é o que
   * "Manter o que já se lia" devolve (`preludio/mesa/reveladoNaMesa.ts`).
   * Ausente = o texto do pino ainda é o de antes.
   */
  textoDeAntes?: string
  /** Só no pino de antes: o título que o verbete tinha no arquivo, se já trocou. O texto de antes pode citá-lo. */
  verbeteDeAntes?: string
}

/**
 * Ponto de interesse cravado pelo mestre. O jogador toca o pino no mapa e lê o
 * cartão: imagem em cima, descrição embaixo.
 *
 * `image` guarda a imagem EM DATA URL (`data:image/...;base64,...`), nunca um
 * caminho do disco — é a única forma de o cartão chegar ao jogador sem abrir o
 * computador do mestre (o recorte de `lib/fogFilter.ts` recusa qualquer valor
 * que não comece em `data:image/`). `null` = cartão sem foto: o jogador vê o
 * cartão compacto, só com a cabeça do pino, o texto e os botões
 * (`player/PlayerPinCard.tsx`).
 */
export interface Pin extends PlayerSecret, NoPiso, NaCamada {
  id: string
  x: number
  y: number
  /**
   * Só no pino de minigame DERIVADO do desafio (`lib/desafios.ts`): o giro do
   * selo em graus (`Desafio.angulo`). Ausente = 0. Vai ao jogador (é forma, como `escala`).
   */
  anguloDoSelo?: number
  kind: PinKind
  /**
   * Símbolo dentro da cabeça. `undefined` === sem símbolo: o pino desenha o
   * glifo de `kind`, que é a cara de todo pino já gravado. Sem migração.
   */
  icon?: PinIcon
  /** O que o jogador lê no cartão. Vazio = o mestre ainda não escreveu nada. No pino ligado ao Prelúdio (`fonte`), a cópia em dia da seção. */
  description: string
  /** PINO LIGADO AO PRELÚDIO (P3): o verbete e a seção de onde vem o texto. Ver `FonteNoPreludio`. */
  fonte?: FonteNoPreludio
  /**
   * De que verbete do Prelúdio veio o `nome` (24/12/2026): o "?" posto pelo Prelúdio, que não tem `fonte`. À jogadora o
   * nome só vai com o verbete revelado a ela (`regras/reveladoNoPino.ts`). Ausente = o nome é do mestre. Só do mestre.
   */
  nomeDoVerbete?: string
  /** O título de onde o `nome` saiu, no "?" (o pino com `fonte` tem a cópia nela): enquanto o nome for ele, segue o título de agora. Só do mestre. */
  tituloCopiado?: string
  /**
   * "!" CENÁRIO (P4): quando o texto abre para o jogador (`lib/cenarioDoPino.ts`).
   * Ausente = "Ao tocar", o "!" de sempre — sem migração. Só do mestre: NUNCA
   * sai no recorte (a névoa aplica a regra e manda só o resultado).
   */
  quando?: QuandoDoCenario
  /** Só com `quando: 'chegar'`: a quantas casas abre. Ausente = `CHEGAR_CASAS_PADRAO`. Só do mestre. */
  chegarCasas?: number
  /**
   * SÓ NO RECORTE DO JOGADOR: "!" Ao chegar ainda não lido, com o texto
   * chegando agora — a tela dele abre a revelação sozinha, uma vez. O mestre
   * nunca grava este campo.
   */
  abreAoChegar?: true
  /**
   * "?" FALAS E PISTAS (P5): as entradas, cada uma oculta até o mestre dizer
   * (`lib/falasDoPino.ts`). Ausente = o "?" de sempre: o `description` é uma
   * entrada livre, sem migração. Só do mestre: NUNCA sai no recorte.
   */
  falas?: FalaDoPino[]
  /**
   * SÓ NO RECORTE DO JOGADOR: as entradas do "?" ditas a ELE ou livres, em
   * ordem. Nunca a contagem das ocultas. O mestre nunca grava este campo.
   */
  falasVisiveis?: FalaParaJogador[]
  /**
   * NOME DO LOCAL ("Base da Marinha"): o que distingue sete "?" iguais no
   * editor — desenhado ao lado do pino e na lista "Pinos" — e o título que o
   * jogador lê no painel da revelação. Chega ao jogador SÓ junto com a
   * descrição (`lib/fogFilter.ts`): pino longe, sem texto, vai sem nome.
   * Ausente = sem nome, o pino de sempre — sem migração. O disco só aceita
   * texto não vazio, aparado e com até `PIN_NOME_MAX_LENGTH` letras
   * (`lib/mapFile.ts`). A antiga "Nota do mestre" do pino saiu em 09/10/2026
   * (decisão do usuário): o disco a descarta ao abrir.
   */
  nome?: string
  image: string | null
  /** Pino não pode ser movido/editado. `undefined` === false — sem migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR (organização de cena do mestre). `undefined` === false. */
  hidden?: boolean
  /**
   * Só do pino de viagem: a cena e o pino par para onde ele leva. Ausente ou
   * `null` = pino ainda não ligado; mapa salvo antes deste campo abre igual (a
   * migração de `lib/mapFile.ts` confere a forma). NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts`): revelaria que a outra cena existe.
   */
  destino?: PinDestination | null
  /**
   * Só do pino de viagem: a TRANSIÇÃO ESPECIAL (animação 3D, `transicoes/`)
   * que o jogador vê ao atravessar. Ausente = sem animação, como sempre — sem
   * migração. O disco só aceita id do catálogo e duração dentro do teto.
   */
  transicao?: TransicaoEscolhida
  /**
   * Só do pino "!" com imagem: a ANIMAÇÃO DO CENÁRIO (`cenario/`), a imagem
   * animada que o jogador vê ao abrir o cartão. Ausente = o cartão de sempre —
   * sem migração. O disco só aceita a forma do catálogo (`parseCenario`).
   */
  cenario?: CenarioDoPino
  /**
   * Só do pino de viagem: se o jogador pede, passa livre ou encontra trancado.
   * `undefined` === 'pede' — todo pino gravado antes deste campo continua
   * pedindo ao mestre, sem migração. Ao contrário de `destino`, SAI no recorte
   * do jogador: o cartão dele precisa saber se oferece "Passar", "Pedir para
   * passar" ou "Está trancada", e o modo não diz nada da outra cena.
   */
  passagem?: PinPassage
  /**
   * Só do pino de viagem TRANCADO: o mestre desligou "Aceita tentativas". Mudo,
   * o jogador lê "Está trancada" sem botão e nenhum pedido chega ao mestre.
   * Ausente = aceita: o jogador pode "Pedir ao mestre" e o mestre responde
   * "Liberar uma vez", "Passar para pede" ou "Não". Sai no recorte do jogador
   * só no pino trancado (o cartão precisa saber se oferece o botão). O disco
   * só aceita `true` (`lib/mapFile.ts`).
   */
  mudo?: true
  /**
   * Só do pino de viagem trancado: o motivo ("Desabou", "Alagada"...).
   * Ausente = "Está trancada", o de sempre — sem migração. Fica gravado se o
   * mestre reabrir o pino (volta junto quando ele tranca de novo), mas só SAI
   * no recorte do jogador enquanto a passagem é `trancada` (`lib/fogFilter.ts`).
   */
  motivo?: PinBlockReason
  /**
   * Só do pino de viagem no modo `passe`: o item e as fichas que passam sem
   * pedir. Ausente = ninguém tem passe (todo pedido vai ao mestre como "sem
   * passe"). Sem migração: mapa salvo antes do campo abre igual. Ao contrário
   * de `passagem`, NUNCA sai no recorte do jogador.
   */
  passe?: PinPass
  /**
   * BARRA DO JOGADOR — só existe no RECORTE, nunca no mapa do mestre nem no
   * disco: um jogador desta cena barrou a passagem deste lado (a barra mora na
   * sessão do host, `net/hostSession.ts`). Chega a quem joga nesta cena e vê o
   * pino, para o cartão dizer "barrada" e oferecer "Tirar a barra"; quem está
   * na cena do outro lado não recebe nada (`lib/fogFilter.ts`). `undefined` ===
   * sem barra; nunca vem do disco, então sem linha de migração.
   */
  barradaDaqui?: true
  /**
   * Só do pino de viagem com VÁRIAS saídas: como o mestre chama a saída
   * principal (a de `destino`) — "Porta da cripta". Ausente = sem nome; o
   * jogador lê "Saída 1". Não sai no recorte do jogador: vai dentro de `escolhas`.
   */
  rotulo?: string
  /**
   * Só do pino de viagem: as saídas além da principal. Ausente ou vazio = o
   * pino de uma saída de sempre. NUNCA sai no recorte do jogador (leva destino).
   */
  saidas?: PinExit[]
  /**
   * Só do pino de viagem: é a CHEGADA OCULTA de uma ligação de MÃO ÚNICA
   * (alçapão, teleporte, porta que fecha atrás). O mestre marca "Mão única"
   * no pino de ORIGEM e é o par, aqui, que ganha a marca. A ligação continua
   * gravada nos dois lados (a mão dupla segue sabendo quem é o par), mas o
   * jogador nunca recebe este pino (`lib/fogFilter.ts`), o host recusa pedido
   * de viagem por ele (`net/hostSession.ts`) e o painel diz "Só chegada".
   * Ausente = o par de sempre, visível e de mão dupla — sem migração. O disco
   * só aceita `true` (`lib/mapFile.ts`).
   */
  soChegada?: true
  /**
   * Só do pino de viagem: o pino é a PASSAGEM de uma escada — o "Leva a…" da
   * escada `escadaId` desta cena (`lib/stairTravel.ts`). Não se desenha nem
   * entra em lista: o mestre vê a escada, o jogador toca a escada. Mora na
   * boca dela e anda junto quando a escada é arrastada. Ao jogador SÓ vai
   * junto com a escada (`lib/fogFilter.ts`): escada escondida, pino escondido.
   * Ausente = o pino de sempre, sem migração.
   */
  escadaId?: string
  /**
   * Só do pino derivado de um desafio preso a um objeto (`lib/desafios.ts`): o objeto em que ele está. Quem encosta em
   * qualquer lado do objeto alcança o pino, que mora no centro (`alcancaPeloObjeto`). Nunca vai ao disco, e ao jogador só
   * chega junto com o objeto.
   */
  objetoId?: string
  /**
   * Junto de `objetoId` (28/12/2026): o `y` em que o desenho do objeto acaba em cima (`regras/topoDoObjeto.ts`). O selo se
   * desenha e se toca logo acima dele (`alturaDaCabeca`); `x` e `y` seguem no meio do objeto. Nunca vai ao disco.
   */
  topoDoObjeto?: number
  /**
   * PINO PRESO A UMA FICHA (navio, carroça, elevador): o id da ficha DESTA
   * cena que o pino acompanha. Quando a ficha anda, o pino anda o mesmo tanto
   * (`lib/pinAttach.ts`, chamado de `setTokenPosition` e `moveAreaSelection`),
   * e a viagem por ele segue valendo, do lugar novo. Ausente = pino parado, o
   * de sempre — sem migração. Ficha que saiu da cena deixa o pino onde está.
   *
   * NUNCA sai no recorte do jogador (`lib/fogFilter.ts`), e o pino preso só
   * sai quando a ficha dele também sai: preso, o pino conta onde a ficha está,
   * então segue a visão da ficha, não a memória do explorado.
   */
  presoA?: string
  /**
   * MARCO ("todos veem"): o pino chega ao jogador mesmo na névoa, sem ele ter
   * visto ou explorado o lugar — o Templo que a cidade inteira conhece. Só o
   * pino atravessa: o que está em volta continua preto. Não fura nada que o
   * mestre esconde (oculto, zona oculta, sala secreta, teto, "Só estes").
   * Ausente = o pino de sempre, que só aparece à vista ou explorado. O disco
   * só aceita `true` (`lib/mapFile.ts`); o campo não vai ao jogador.
   */
  marco?: true
  /**
   * LER SÓ DE PERTO: a quantas casas uma ficha do jogador precisa estar (e
   * enxergando o pino) para o texto e a imagem entrarem no pacote. Longe, o
   * jogador recebe o pino com `longe` e sem descrição — nem o "Revelar planta"
   * entrega o que está escrito (`lib/fogFilter.ts`). Inteiro de
   * `PIN_LER_DE_PERTO_MIN` a `PIN_LER_DE_PERTO_MAX`; ausente = lê de onde vir o
   * pino, como sempre. O campo não vai ao jogador.
   */
  lerDePerto?: number
  /**
   * SÓ O CÍRCULO, SEM HASTE: o pino aparece só com a cabeça (o círculo com o
   * glifo ou o ícone), sem a haste escura embaixo. É só forma: a ponta continua
   * em `x`/`y` e a cabeça fica exatamente onde estava — ligar e desligar não
   * move nada, e névoa, "ler de perto" e viagem medem do mesmo ponto. O toque
   * acompanha o desenho (só a cabeça, `lib/pins.ts`). Ausente = o pino de
   * sempre, com haste, sem migração. O disco só aceita `true`
   * (`lib/mapFile.ts`). VAI ao jogador (`lib/fogFilter.ts`): o mapa dele usa o
   * mesmo desenho e o mesmo toque, e a marca não conta nada da cena.
   */
  semHaste?: true
  /**
   * COR DO PINO (fatia 14): pinta a cabeça (`#rrggbb`, minúsculo). O glifo, o
   * símbolo e o contorno trocam sozinhos para tinta clara ou escura pelo
   * contraste (`pixi/drawPins.ts`). Ausente = o latão de sempre, sem migração.
   * O disco só aceita hex válido (`lib/mapFile.ts`). VAI ao jogador
   * (`lib/fogFilter.ts`): é forma, não conta nada da cena.
   */
  cor?: string
  /**
   * TAMANHO DO PINO (fatia 14): multiplica o desenho e o toque, de 0,5 a 3
   * (`PIN_ESCALA_MIN`/`PIN_ESCALA_MAX`, `lib/pins.ts`). A ponta continua em
   * `x`/`y`. Ausente = 1, o tamanho de sempre; o disco grava só valor na faixa
   * e diferente de 1. VAI ao jogador, como a cor.
   */
  escala?: number
  /**
   * SÓ NO RECORTE DO JOGADOR: o pino é "só de perto" e a ficha dele está
   * longe, então a descrição e a imagem ficaram no host. O cartão diz "Chegue
   * mais perto para ler". O mestre nunca grava este campo.
   */
  longe?: true
  /**
   * SÓ NO RECORTE DO JOGADOR: o pino chegou SÓ por ser marco — não está à
   * vista nem explorado. Ver o Templo de longe não é estar lá: a passagem não
   * vale daqui (o host recusa em `validTravel`) e o cartão não oferece o
   * botão. O mestre nunca grava este campo.
   */
  soMarco?: true
  /**
   * SÓ NO RECORTE DO JOGADOR: o pino é a porta de um veículo (`regras/veiculo/passagem.ts`), e o cartão diz "Entrar".
   * `minhas` = as fichas DELE que vão nesse veículo, que passam sem descer e sem encostar; `perto` = as fichas DELE que
   * encostam no veículo, e por isso alcançam a porta de qualquer lado dele; `meu` = o id do próprio veículo,
   * só quando ele também é ficha DELE (não passa pela própria porta). Nunca vai a lotação, quem mais está lá nem para onde
   * leva. O mestre nunca grava este campo.
   */
  doVeiculo?: { minhas: string[]; perto?: string[]; meu?: string }
  /**
   * Só do pino de viagem: "Dá vista (N casas)" — grade, fresta, boca do poço.
   * Com a ficha encostada, o jogador espia o outro lado da saída PRINCIPAL por
   * alguns segundos, até N casas em volta do pino par, sem guardar na memória
   * (`lib/espiar.ts`). Ausente = não dá vista, que é todo pino gravado antes
   * deste campo. SAI no recorte do jogador: o cartão precisa oferecer "Espiar",
   * e o número de casas não diz nada da outra cena.
   */
  daVista?: number
  /**
   * SÓ NO RECORTE DO JOGADOR, e só quando o pino tem mais de uma saída: o id e
   * o rótulo de cada uma, na ordem (a principal primeiro). O mestre nunca grava
   * este campo; `lib/fogFilter.ts` o monta a partir de `rotulo` e `saidas`.
   */
  escolhas?: PinExitLabel[]
  /**
   * ITEM PEGÁVEL (pino "!"/"?", nunca o de viagem): o que o jogador pega com
   * "Pegar". Pego, o pino sai do mapa e o item vai à mochila da ficha dele.
   * Ausente = pino que só se lê. Sai no recorte do jogador (o cartão precisa
   * do nome e de saber se pede ao mestre), sempre numa cópia limpa.
   */
  item?: PinItem
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de viagem que é parada de uma
   * cabine (elevador, cesto): se a cabine está nele. O mestre nunca grava este
   * campo (a cabine mora na aventura); o host o monta a cada envio
   * (`comCabineParaJogador`, `lib/fogFilter.ts`) e `lib/mapFile.ts` o apaga
   * de um arquivo que o traga.
   */
  cabine?: CabineNaParada
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino que é o balcão de uma loja da aba População: se há quem atenda agora. O host o monta a cada
   * envio (`comBalcaoParaJogador`, `regras/populacao/loja/balcao.ts`) e a leitura do arquivo o apaga.
   */
  balcao?: { aberta: boolean }
  /**
   * ESTADO DO MUNDO — a `passagem` do pino obedece a um estado da aventura.
   * Trocar o valor grava o efeito em `passagem`. NUNCA sai no recorte do
   * jogador (`pinForPlayer` é lista do que vai). Ausente = pino de sempre.
   */
  porEstado?: RegraDeEstado<PinPassage>
  /**
   * CHAVE ABRE PORTA, no pino de viagem TRANCADO: o nome do item da mochila
   * que deixa quem o carrega passar sem pedir ao mestre (`lib/doorKey.ts`).
   * Só do mestre: NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   * Ausente = trancado para todos, como sempre. Só vale com `passagem: 'trancada'`.
   */
  abreCom?: string
  /**
   * SÓ NO RECORTE DO JOGADOR: o nome da chave que ELE carrega numa ficha
   * encostada neste pino trancado — o cartão oferece "Usar <chave>". O mestre
   * nunca grava este campo; `lib/fogFilter.ts` o monta, e só para quem tem.
   */
  chave?: string
  /**
   * Só da ALAVANCA ou do MINIGAME: o id da parede-porta DESTE mapa que ela
   * abre ou fecha (a alavanca) ou que abre quando todos passam no desafio (o
   * minigame) — pode ser de outra sala (`lib/lever.ts`). Ausente = pino solto,
   * que não move nada; porta apagada depois vale o mesmo. NUNCA sai no recorte
   * do jogador (`lib/fogFilter.ts`): a porta pode estar atrás da névoa, e o id
   * dela diria que ela existe. Sem migração: mapa antigo não tem nenhum dos dois.
   */
  portaLigada?: string
  /**
   * Só da ALAVANCA (pedido de 08/12/2026): o id da ÁGUA deste mapa cujo nível
   * ela troca (Baixa ↔ Alta). Uma alavanca liga a uma porta OU a uma água:
   * escolher uma limpa a outra (`lib/lever.ts`). NUNCA sai no recorte do
   * jogador, como `portaLigada`. A 0.6.30 ignora: a alavanca fica solta.
   */
  aguaLigada?: string
  /**
   * O MUNDO QUE MUDA (ideia 8), só da ALAVANCA: o estado da aventura que ela troca ao ser puxada
   * (`regras/mundoQueMuda.ts`). Vale junto com a porta ou a água ligada. NUNCA sai no recorte do jogador: ele só vê
   * o mundo depois da mudança. Ausente = a alavanca não mexe em estado nenhum, que é todo mapa de antes.
   */
  mudaOMundo?: GatilhoDoMundo
  /**
   * A AUTOMAÇÃO DOS ACIONÁVEIS (19/12/2026), só da ALAVANCA: a lista de efeitos que ela roda ao ser puxada
   * (`regras/automacao.ts`). Vale junto da porta, da água e do `mudaOMundo` (o antigo primeiro, a lista depois). NUNCA
   * sai no recorte do jogador. Ausente = como todo mapa de antes.
   */
  automacao?: AutomacaoDoAcionavel
  /** AVISO DE QUE DÁ PARA USAR (23/12/2026), só da ALAVANCA: como no objeto (`Prop.avisoDeUso`). Só do mestre. */
  avisoDeUso?: import('./avisoDeUso').AvisoDeUso
  /** Um jogador já usou e o aviso é dos que somem. */
  avisoUsado?: true
  /** Campo de FIO, só no recorte do jogador: o que desenhar agora. A leitura do disco o descarta. */
  avisoNaTela?: import('./avisoDeUso').AvisoNaTela
  /** O ECO DO MECANISMO (27/12/2026), só da ALAVANCA: como no objeto (`Prop.eco`). Só do mestre. */
  eco?: import('./eco').EcoDoMecanismo
  /**
   * Só do MINIGAME: o desafio inteiro do jogo escolhido — a dança (NPC, fala,
   * música, nota mínima, prêmio e consequência) ou a pesca (NPC, fala, lago,
   * como começa, lances, prêmio e consequência) ou o tiro (NPC, fala, barraca,
   * como começa, tentativas, dificuldade, meta, prêmio e consequência). Lido campo a campo do disco
   * (`lib/mapFile.ts`); pino de minigame sem ele recebe `MINIGAME_PADRAO` (a
   * dança). NUNCA sai no recorte do jogador (`lib/fogFilter.ts`): o prêmio e
   * a consequência são do mestre, e o convite leva aos chamados só o que eles
   * precisam. Sem migração: mapa antigo não tem.
   */
  minigame?: MinigameDoPino
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de minigame: o jogo e como ele
   * começa (`{ jogo, entrada }`), para o cartão saber se oferece "Pescar" ou
   * avisa que o mestre chama. `lib/fogFilter.ts` o monta a partir de
   * `minigame`; o mestre nunca o grava e `lib/mapFile.ts` o apaga de um
   * arquivo que o traga.
   */
  minigameVisivel?: MinigameVisivel
  /**
   * FECHADURA COM SEGREDO, de qualquer tipo de pino. Fechada, o cartão do
   * jogador pede a combinação e o pino de viagem não deixa passar. NUNCA sai no
   * recorte do jogador. Ausente = sem fechadura, sem migração.
   */
  segredo?: PinLock
  /**
   * SÓ NO RECORTE DO JOGADOR, e só com a fechadura fechada: forma e, nos volantes, casas.
   * `lib/fogFilter.ts` o monta a partir de `segredo`; o mestre nunca o grava.
   * Chamava `fechadura` até 01/12/2026: renomeado para não se confundir com
   * `DoorState.fechadura`, o minigame da porta (docs/design/fechaduras/PLANO.md, G3b).
   */
  segredoPublico?: PinLockPublic
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de UMA saída: o par dela é a
   * chegada oculta (`soChegada`), então não há volta por aqui. O cartão mostra
   * "Só ida" e a pergunta avisa antes de o jogador cair. É um booleano e nada
   * mais: o destino continua fora do recorte. Quem monta é o host, que enxerga
   * a outra cena (`oneWayExitsOf` em `lib/pinTravel.ts`); o mestre nunca grava.
   * Numa encruzilhada o aviso vai por saída, em `escolhas[].soIda`.
   */
  semVolta?: true
  /**
   * COLEÇÃO DE PISTAS, de qualquer tipo de pino: esta é uma peça. NUNCA sai no
   * recorte do jogador. Ausente = pino avulso, sem migração.
   */
  colecao?: PinColecao
  /**
   * LOJA COM PREÇOS (pino "!"/"?", nunca o de viagem nem a alavanca): as
   * mercadorias da banca, na ordem do mestre. O jogador vê a lista no cartão e
   * toca "Quero", que vira pedido ao mestre (`net/hostSession.ts`). Sai no
   * recorte só como `lib/loja.ts` a monta (lista do que vai). Ausente = sem
   * loja, sem migração.
   */
  loja?: LojaItem[]
  /** A VITRINE DA LOJA (30/12/2026): o lugar, as prateleiras e as regras. Só do mestre; ausente = a loja de antes, que abre de fábrica. */
  vitrine?: VitrineDaLoja
  /** SÓ NO RECORTE DO JOGADOR: esta loja abre na vitrine. O mestre de antes não o manda, e o cartão fica como era. */
  vitrineNaTela?: true
  /**
   * CABINE CONTÍNUA (paternoster). No pino "!"/"?": o id do PRÓXIMO pino desta
   * cena; no pino de viagem: o id do PAR em outra cena. A cada "Avançar
   * esteiras" (e a cada "Próximo apito"), a ficha parada na casa deste pino é
   * levada até lá (`lib/cabins.ts`). Ausente = pino sem cabine, sem migração;
   * o disco só aceita texto não vazio (`readCabin`). NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts` copia o pino por lista do que vai): diria onde
   * fica a próxima parada antes de ele chegar lá. Não confundir com `cabine`,
   * a CABINE DE TRANSPORTE chamada pelo jogador, que mora na aventura.
   */
  cabineContinua?: string
  /** O PINO DE INTENÇÃO (31/12/2026): a cara nova. Ausente = o pino de antes, com o desenho e o efeito dele. Grava o formato 67. */
  estilo?: EstiloDoPino
  /** As frases e para quem ele existe. Só do mestre. */
  regra?: RegraDoPino
  /** Quem achou, quem abriu, usado, resolvido e as notas. Só do mestre; quem escreve é a sessão. */
  mesa?: PinoNaMesa
  /** SÓ NO RECORTE: como ela está com o pino novo. Nunca no arquivo. */
  naMesa?: PinoNaTela
}

/**
 * Uma mercadoria da banca. `preco` tem três formas (`lib/loja.ts`, que converte
 * o texto livre antigo na leitura): '' segue o Acervo (sem preço lá, `semPreco`),
 * só dígitos = preço próprio em berries, outro texto = preço antigo que o mestre
 * confere ("uma vela"). `estoque`: quantas restam; ausente = sem conta
 * (não acaba), 0 = acabou. "Vender" tira um (`lib/loja.ts`).
 */
export interface LojaItem {
  id: string
  nome: string
  preco: string
  /**
   * Ausente = sem conta, sem linha de migração: a loja inteira é lida item a
   * item por `lerLojaDoArquivo` (`lib/loja.ts`), que deixa o estoque torto ausente.
   */
  estoque?: number
  /**
   * UMA PORTA PARA CRIAR ITEM (Fase 5 da melhoria geral): a coisa do Acervo
   * que a mercadoria vende. A cópia de quando o mestre a escolheu é a reserva:
   * enquanto a coisa está no Acervo, a banca mostra, cobra e entrega a de agora
   * (`mercadoriaDeAgora`, `lib/loja.ts`). Vendida, chega
   * inteira na mochila (foto, pilha, `itemId`) pela regra do "Dar a…", e o
   * `preco` em número dela sai da bolsa de quem comprou. Ausente = mercadoria
   * digitada, como antes: só o nome, e o preço em texto não cobra nada.
   */
  acervo?: DadosDoItem & { itemId: string }
  /** DEBAIXO DO BALCÃO (27/12/2026): só o mestre vê; nunca sai ao jogador e ninguém a compra. Ausente = à vista. */
  escondida?: true
  /*
   * NA VITRINE (30/12/2026). Tudo opcional e só do mestre: o que ela lê sai por `regras/loja/vista.ts`.
   */
  /** O id da prateleira. Ausente ou de uma que saiu = a primeira. */
  prateleira?: string
  destaque?: true
  /** Em pé na tábua ou com moldura. Ausente = pela imagem. */
  expor?: 'pe' | 'moldura'
  novidade?: true
  /** O que só se acha olhando de perto: serve de argumento na pechincha. */
  defeito?: string
  /** Quantas costuma haver: a falta, a sobra e o estoque que renova contam daqui. */
  comum?: number
  /** Só aparece a partir desta faixa da amizade (`RegrasDaCasa.amizade`). Ausente = para todo mundo. */
  faixa?: string
}

/**
 * "MOSTRAR AGORA A…": o cartão de um ponto de interesse que o mestre abre
 * direto na tela de um jogador. É só o conteúdo do cartão — sem posição (o
 * pino pode estar onde o jogador nunca viu), sem destino e sem regra do
 * mestre. Quem monta é `pinCardForPlayer` (`lib/fogFilter.ts`); só "!" e "?"
 * viram cartão mostrado — viagem e alavanca nunca.
 */
export interface PinCard {
  id: string
  kind: Extract<PinKind, 'exclamacao' | 'interrogacao'>
  icon?: PinIcon
  description: string
  image: string | null
  /** PINO NOVO mostrado a quem não o tem na tela: a cara e o nome, sem lugar nenhum. */
  nome?: string
  cor?: string
  estilo?: EstiloDoPino
}
