/** O item: os dados dele, o efeito, a luz e o item no pino e na mochila (saíram do `types/map.ts`, Fase 3). */

import type { PenteDaVaga, RegraDaVaga, TipoDoItem } from '../../lib/itens/modelo'

/**
 * ITEM PEGÁVEL: o pino (ou o objeto no chão, `Prop.item`) é uma coisa que o
 * jogador pode pegar ("Chave do Escudo"). `nome` é o que vai para a mochila;
 * `livre` = "Pega direto", sem pedir ao mestre. Ausente (e `livre` ausente) é
 * o de sempre — pino que só se lê, e "pede ao mestre" —, sem migração: mapa
 * salvo antes do campo abre igual.
 *
 * ITEM NO MAPA (entrega 5): os dados do acervo (`DadosDoItem`) vão junto —
 * imagem por referência de mídia, descrição, categoria, preço, quantidade —, e
 * pegar os leva inteiros para a mochila. O pino "!" com só o nome, de antes,
 * continua valendo: os dados são todos opcionais (`readPinItem`).
 */
export interface PinItem extends DadosDoItem {
  nome: string
  livre?: true
}

/**
 * ACERVO DE ITENS (entrega 4 dos sistemas de RPG): o que um item do acervo do
 * app (`lib/acervoDeItens.ts`) leva consigo quando vai para uma mochila. Tudo
 * opcional: o item pego de um pino ("!") continua só com id e nome, e a
 * mochila gravada antes abre igual (`readCarriedItems`). É o molde que o item
 * no mapa (entrega 5: pino ou imagem de item) deve reusar.
 */
export interface DadosDoItem {
  /** O item do acervo de onde veio (`ItemDoCatalogo.id`): dar de novo o mesmo, empilhável, soma. */
  itemId?: string
  /**
   * Referência de mídia (`midia:<id>`, `lib/midia.ts`), que o jogador busca por
   * URL da sala. Nunca a imagem embutida: a mochila vai em todo snapshot.
   */
  imagem?: string
  descricao?: string
  /** Arma, Armadura, Consumível… — a lista editável do acervo. */
  categoria?: string
  /** Preço em berries (loja), inteiro de 0 para cima. */
  preco?: number
  /** Quantos estão nesta vaga; ausente = 1. Passa de 1 só no empilhável. */
  quantidade?: number
  /** O item empilha: o mesmo `itemId` dado de novo soma em `quantidade` em vez de abrir outra vaga. */
  empilhavel?: true
  /**
   * ITEM QUE ILUMINA (pedido de 18/11/2026: "na criação do item dê para
   * colocar se o item ilumina ou não, qual cor e quanto"): no chão ele clareia
   * em volta; na mochila, só aceso (`CarriedItem.acesa`), e a luz anda com a
   * ficha. A luz não é gravada no mapa: nasce na leitura (`lib/luzDoItem.ts`).
   * Ausente = não ilumina, sem migração.
   */
  luz?: LuzDoItem
  /**
   * MUNIÇÃO (pedido de 16/11/2026): as munições que a arma de fogo do Acervo
   * aceita, copiadas ao ser dada — id do item de Munição e o nome. A vaga
   * leva a lista porque o app do jogador não vê o Acervo do mestre: assim ele
   * vê "Balas de prata" na mira mesmo com 0. Ausente = a vaga não declara (a
   * batalha cai no Acervo de agora, `lib/batalha/municoesDoAcervo.ts`). Desde
   * 18/11/2026 a lista anda por toda porta do item (chão, baú, loja, mochila).
   */
  municoes?: { itemId: string; nome: string }[]
  /**
   * EFEITO DO ITEM (Fase 7 de docs/design/habilidades/SISTEMA.md §5.1): as
   * MESMAS peças da técnica (`mecanica`, lidas por `lerMecanica`), quanto
   * gasta e onde vale. Vai com a cópia dada, como a luz e as munições, e fica
   * no mapa do mestre: o recorte do jogador tira o campo e deixa só a frase
   * (`efeitoResumo`, decisão C8). Ausente = item sem efeito, sem migração.
   */
  efeito?: EfeitoDoItem
  /** A frase do efeito ("Cura 100 de HP. Gasta 1."), até 200 letras numa linha: o que o jogador lê na vaga. */
  efeitoResumo?: string
  /**
   * REQUISITOS (fase A de docs/design/habilidades/REQUISITOS.md §3.2): o bloco do item do Acervo,
   * copiado como o `efeito` ("Atualizar as cópias"); o host lê da cópia dele. Opaco aqui; quem lê é
   * `lerRequisitos` (lib/batalha/requisitos/ler.ts). Ausente = sem requisito, sem migração.
   */
  requisitos?: RequisitosNaVaga
  /**
   * SISTEMA DE ITENS REFEITO (docs/design/itens-rework/PLANO.md §1.3): o tipo do item do Acervo,
   * copiado como o nome e a foto (cópia de exibição, só derivada do Acervo). Ausente = vaga de antes
   * da conversão (o leitor não inventa; quem preenche é `lib/itens/conversao/`).
   */
  tipo?: TipoDoItem
  /**
   * A REGRA do item em instantâneo (A1 do plano): os blocos, sem a imagem, para o Worker do Lobby,
   * que roda a batalha do treino sem o Acervo. Só o app do mestre escreve. Ausente = sem instantâneo.
   */
  regra?: RegraDaVaga
  /**
   * O texto que o mestre editou só nesta vaga (A4 do plano): o nome ou a descrição de antes, quando
   * diferiam do Acervo. Mostrado embaixo do item. Só o mestre escreve. Ausente = nenhum.
   */
  notaDaVaga?: string
  /**
   * ITEM DE UM VERBETE DO PRELÚDIO (24/12/2026, `regras/nomeDoVerbete.ts`): só do mestre, nunca vai no fio nem à nuvem
   * (`semAsPecasDoEfeito`). Ausente = o item não segue verbete nenhum, sem migração.
   */
  doVerbete?: ItemDoVerbete
}

/**
 * `guardado`: o item de verdade enquanto o verbete está oculto; ausente = já revelado, e o item é ele mesmo.
 * `aindaOculto`: mostrado só com o nome e o retrato, o que ainda é só do mestre: tudo o que diz o que o item é ou faz (e a
 * imagem, se ela também espera). Vazio = o item não tem nada disso, mas segue mostrado pela metade.
 * `solto` (28/12/2026): o mestre deu outro nome ao que os jogadores não conheciam por inteiro. O item é dele e não segue mais
 * nem o verbete nem o Acervo: sem o `itemId` à vista, nada de lá volta a ele. `peca` = que item do Acervo ele ainda é, só para
 * o puzzle que o pede e para as contas do mestre.
 * Dos três, um item só tem um. `type`: viaja como JSON.
 */
export type ItemDoVerbete = {
  verbeteId: string
  guardado?: { nome: string } & Omit<DadosDoItem, 'doVerbete' | 'quantidade' | 'luz'>
  aindaOculto?: Omit<DadosDoItem, 'doVerbete' | 'quantidade' | 'luz' | 'itemId' | 'empilhavel'>
  solto?: { peca?: string }
}

/** O bloco de requisitos guardado no item e na vaga: JSON puro (a vaga viaja como JSON da nuvem, como as peças do efeito). */
export type RequisitosNaVaga = { [chave: string]: ValorDasPecas }

/**
 * O que o item faz (SISTEMA.md §5.1). `mecanica` fica opaca aqui (como a do
 * cartão da ficha, `MecanicaGuardada`): quem usa relê pelas peças. `gasta`:
 * 'um' tira 1 da pilha a cada uso (poção), 'nada' não acaba (amuleto).
 * `type` (não `interface`): viaja como JSON da nuvem, como a luz.
 */
export type EfeitoDoItem = {
  mecanica: PecasDoEfeito
  gasta: 'um' | 'nada'
  onde: 'sempre' | 'soNaBatalha' | 'soFora'
}

/** As peças guardadas do efeito: JSON puro (a vaga viaja como JSON da nuvem, `lib/nuvem/json.ts`). */
export type PecasDoEfeito = { [chave: string]: ValorDasPecas }
export type ValorDasPecas = null | boolean | number | string | ValorDasPecas[] | { [chave: string]: ValorDasPecas }

/**
 * A luz que o item dá: o tom, o alcance em casas da grade, a força (0 a 1) e
 * se treme como fogo. `type` (não `interface`): a mochila viaja como JSON da
 * nuvem (`lib/nuvem/json.ts`), e só o alias aceita a assinatura de índice.
 */
export type LuzDoItem = {
  /** `#rrggbb`. A luz entra multiplicando o mapa: tom forte escurece o chão (`lib/luzDoFogo.ts`). */
  cor: string
  /** Do meio do item (ou da ficha que o leva) até onde a luz chega, em casas. */
  alcanceEmCasas: number
  /** Quanto do claro entra no centro, de 0,1 a 1. */
  forca: number
  /** "Crepita como fogo": o claro treme. Ausente = parado. */
  crepita?: true
}

/**
 * Um item na mochila da ficha. `id` é o id do pino de onde ele saiu (ou um id
 * novo, quando o mestre deu do acervo) — único no mapa, e a ficha que viaja
 * entre cenas leva a mochila junto. A mochila é o INVENTÁRIO do personagem:
 * a ficha de personagem lê a do token ligado a ela (`Token.characterId`).
 */
export interface CarriedItem extends DadosDoItem {
  id: string
  nome: string
  /**
   * ITEM QUE ILUMINA: a vaga está acesa (o "Acender" da mochila, do mestre ou
   * do dono). Só vale com `luz`; a luz anda com a ficha. Largar no chão, dar ou
   * trocar o item não leva o aceso. Ausente = apagada, sem migração.
   */
  acesa?: true
  /**
   * SISTEMA DE ITENS REFEITO (PLANO §1.3): a arma, o arremesso ou o equipamento está em uso. O limite
   * é o "Armas por batalha" da ficha (uma pilha de granadas conta 1, decisão 5). Ausente = guardado.
   */
  equipado?: true
  /**
   * Rodada 3 (28/11/2026): a ARMA PADRÃO, a que a técnica com "Dano da Arma" usa quando há mais de uma
   * equipada (o toque "Arma padrão" no cartão da arma equipada). Só vale na vaga equipada; uma por mochila;
   * guardar tira. Ausente = nenhuma marcada: vale a primeira equipada.
   */
  armaPadrao?: true
  /** O pente carregado (só De fogo e Híbrida): que bala e quantas. As do pente não contam na vaga da munição. Ausente = vazio. */
  pente?: PenteDaVaga
}
