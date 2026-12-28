/**
 * A MESA DA BATALHA (pedido de 18/11/2026: "esse negócio de batalha é para ter
 * um menu separado que dá até para abrir uma janela nova fora, para ter o
 * controle total"). Uma tela só, em dois lugares: encostada na direita do
 * mapa do app (o protótipo aprovado em 19/11, docs/design/mesa-da-batalha/) e
 * numa janela do Windows à parte (`batalha.html`, que vai para o segundo
 * monitor, onde vira duas colunas).
 *
 * A janela principal é a fonte da verdade: as stores, a mesa, o disco e a sala
 * moram nela. A tela lê só o ESPELHO (dado puro, clonável pelo
 * `BroadcastChannel`) e manda PEDIDOS de uma lista fechada; quem aplica é sempre
 * a principal (`mesa.ts`), com as mesmas ações das stores que o livro usa. Por
 * isso o estado nunca diverge entre as janelas.
 */

import type { DivisaoDoGolpe, ExtraNaConta } from '../components/batalha/doMenu/contaDoGolpe'
import type { CortesNaMira } from '../components/batalha/doMenu/cortesNaMira'
import type { Direcao, LadoDaMira } from '../lib/batalha/area'
import type { VidaNaLinha } from '../lib/batalha/registro'
import type { ProximoCtrlZ } from '../regras/batalha/desfazerAUltima'

/** O motor da batalha da cena aberta. */
export type SistemaDaMesa = 'op' | 'dbt'

/** Um recurso de atual e máximo (HP, SP, Escudo, PV, Ki). */
export interface RecursoNoEspelho {
  rotulo: string
  atual: number
  maximo: number
  tom: 'vida' | 'energia' | 'escudo' | 'neutro'
}

/**
 * Um item do MENU DA CARTA do mestre (o mesmo da faixa do alto: `itensDaCartaDoMestre`,
 * `itensDaCartaDoMestreDBT`), sem a função: escolhido na tela, vira o pedido `itemDaCarta`.
 */
export interface ItemDaCartaNoEspelho {
  id: string
  rotulo: string
  /** Segunda linha apagada: o que o item faz, ou por que está desligado; `null` = nada. */
  detalhe: string | null
  /** Começa um trecho com este título ("Equipe"); `null` = segue o anterior. */
  secao: string | null
  perigo: boolean
  desabilitado: boolean
  /** Escolha única (equipe, lado, situação): `true` = a atual; `null` = item de ação. */
  marcado: boolean | null
  cor: string | null
  /** Abre uma janela do app (perfil, ficha, diálogo): na janela à parte, ela abre na principal. */
  abreNoApp: boolean
}

/** Uma carta da ordem. */
export interface CartaNoEspelho {
  /** One Piece: o id da carta (a extra tem o seu). Dragon Ball: o id do combatente. */
  id: string
  nome: string
  npc: boolean
  /** A cor da equipe (One Piece); `null` = sem cor. */
  cor: string | null
  /** A equipe (One Piece) ou o lado (Dragon Ball); `null` = sem. */
  lado: string | null
  /** O total da iniciativa (Dragon Ball); `null` = não rolou, ou o motor não tem número (One Piece ordena pela Agilidade). */
  iniciativa: number | null
  recursos: readonly RecursoNoEspelho[]
  caiu: boolean
  vez: boolean
  proxima: boolean
  /** Selos, condições, forma, carta extra: o que a carta mostra em pílulas. */
  marcas: readonly string[]
  /** A posição na ordem, de 1 em diante. */
  posicao: number
  /** Já passou nesta rodada (vem antes da vez na ordem). */
  agiu: boolean
  /** O menu da carta do mestre (dar a vez, agir de novo, ajustar, selo, tirar da batalha…). */
  menu: readonly ItemDaCartaNoEspelho[]
}

/** Uma ação do combatente da vez (técnica, arma, ação do motor). */
export interface GolpeNoEspelho {
  chave: string
  nome: string
  /** "Simples · dano 120 · 45 SP". */
  detalhe: string
  /** Presente = a regra apaga a ação agora (recarga, custo, ação gasta), com a frase. */
  motivo: string | null
  /** Presente = a ação pede escolhas que só o menu do mapa faz (custo à mão, opção, pergunta), com a frase. */
  noMapa: string | null
  /** B38: com que arma a técnica sai, o que conta 0 com ela e onde trocar. Ausente = não há o que dizer. */
  arma?: string
  /**
   * REQUISITOS G: o cinza é só dos requisitos (o `motivo` é o que falta): o mestre usa mesmo assim, e o
   * pedido vai com `forcar`. Com `noMapa`, o "mesmo assim" é pelo menu do mapa.
   */
  forcavel: boolean
  alvo: 'nenhum' | 'um' | 'varios'
  alvosMax: number
  /** Os alvos que valem para esta ação; `null` = todos os da lista sem motivo. */
  alvosPermitidos: readonly string[] | null
  /** O dano da ficha (o Dano base do ajuste); `null` = sem dano, ou o motor não diz número. */
  dano: number | null
  /** Perfurante da técnica (o ajuste começa por ele). */
  perfurante: boolean
  /** O ajuste do dano (Dano base, Surpresa, Perfurante) vale nesta ação: só o One Piece, golpe com dano. */
  ajustavel: boolean
  /**
   * Conserto de 25/11/2026 (levantamento das mecânicas duplicadas, item 16): o lado da forma, contado pela
   * regra do menu da vez (`regraDaMira`). `aoAbrir` = a frente de quem usa, ou o lado que a área montada pega
   * mais; `vira` = a forma olha para um lado (a mesa mostra as setas e segue o mouse no mapa). Ausente = o
   * pedido vai sem lado (a forma não olha, ou o motor não tem alcance: Dragon Ball).
   */
  lado?: {
    aoAbrir: Direcao
    vira: boolean
    /** A linha reta com "Inclui diagonal" (29/11/2026): as 8 setas, e o mouse no mapa vira nas diagonais. */
    diagonal?: true
  }
  /**
   * Item 16: a área montada que marca sozinha pela grade (`alvosNaAreaPelaGrade`, a regra do menu da vez):
   * quem ela pega virada para cada lado e a casa de quem usa (andou, a mesa remarca). Ausente = os alvos
   * são marcados à mão.
   */
  /** `pega` tem os 4 lados retos e, na linha com "Inclui diagonal" (`lado.diagonal`), também as 4 diagonais. */
  area?: {
    pega: Readonly<Partial<Record<LadoDaMira, readonly string[]>>>
    casa: string
    /** O ataque de oportunidade: quem fugiu de perto. Marcado, o golpe o pega mesmo fora das casas acesas. Ausente = não é um. */
    oportunidade?: string
  }
  /**
   * L8e (o "Ficou da L8c" (b) do laboratório): o 2º golpe que salta com "quem usa escolhe". A mesa não tem a grade: a
   * principal conta, de cada ficha, para quem o salto pode ir dali (`opcoesDoSalto`, a conta do host). Ausente = o golpe
   * não salta com escolha (ou ninguém está na grade): o host salta para o mais perto, como antes.
   */
  salto?: SaltoNoEspelho
  /**
   * B27: quem o golpe não pega de onde quem usa está (o id da ficha → "fora do alcance"), pela regra da mira. A área que vira
   * não entra aqui: quem fica fora dela muda com o lado (`area.pega`). B33: e quem o dano não fere ("sem dano: só nos
   * inimigos"). Ausente = ninguém.
   */
  notas?: Readonly<Record<string, string>>
  /**
   * B33: o que corta ou soma no dano em cada ficha (o id dela → a conta, `cortesNaMira`). A janela faz a frase com o Dano base e
   * a Surpresa do ajuste. Ausente = nada corta em ninguém. Os três últimos campos são o resto da conta: só vêm com ela ou com a divisão.
   */
  cortes?: Readonly<Record<string, CortesNaMira>>
  /** B33: o dano se divide entre os marcados: até quantos, e se é só a base. Ausente = cada um toma inteiro. */
  divide?: DivisaoDoGolpe
  /** Os multiplicadores da técnica em cada ficha com corte, ou em todas no golpe que se divide ("× 2 Execução"). */
  extras?: Readonly<Record<string, readonly ExtraNaConta[]>>
  /** A concentração guardada de quem bate; ausente = nenhuma. */
  carga?: number
  /** A técnica montada não multiplica a Surpresa. */
  semSurpresa?: true
}

/** L8e: o salto que a mesa pergunta: quantos no máximo e, de cada ficha, quem cabe (do mais perto ao mais longe, com as casas). */
export interface SaltoNoEspelho {
  saltos: number
  vizinhos: Readonly<Record<string, readonly { id: string; casas: number }[]>>
}

/** Um alvo possível da vez. */
export interface AlvoNoEspelho {
  id: string
  nome: string
  lado: 'eu' | 'aliado' | 'outro'
  caiu: boolean
  /** Presente = não pode ser alvo, com a frase. */
  motivo: string | null
  /** "CA 14, EP 3, PV 40"; `null` = nada a dizer. */
  detalhe: string | null
}

/** O combatente da vez. */
export interface VezNoEspelho {
  /** A identidade da vez (rodada, carta, turno): o pedido leva esta chave e a principal recusa se a vez já andou. */
  chave: string
  quem: string
  npc: boolean
  /** "NPC · Marinha", "Jogador". */
  descricao: string
  recursos: readonly RecursoNoEspelho[]
  golpes: readonly GolpeNoEspelho[]
  alvos: readonly AlvoNoEspelho[]
  sugestao: { golpe: string | null; alvo: string | null }
  /** Uma frase no lugar das ações (o jogador escolhe na tela dele; a trava do Atordoado); `null` = nada. */
  aviso: string | null
  /** A posição na ordem, de 1 em diante. */
  posicao: number
  /** Quando a vez começou (a linha da vez no registro); `null` = não se sabe. */
  desde: number | null
  /** O que sobrou da vez ("Simples 1", "Mov 0/1"); `gasto` = acabou. */
  pips: readonly { texto: string; gasto: boolean }[]
  /** O que já aconteceu nesta vez, a mais nova primeiro (as linhas do registro desde a vez). */
  feitos: readonly string[]
  /** One Piece, vez de NPC: o menu da vez pode abrir sobre o mapa (para o golpe que pede escolha a mais). */
  menuDoMapa: boolean
  /**
   * Pedido do dono de 26/11/2026 ("na versão reduzida to sentindo falta do concentração, transformação e
   * usar item"): as ações da vez do NPC além do golpe. `null` = a vez não é de NPC (jogador, bando) ou o motor
   * não tem (Dragon Ball).
   */
  outras: OutrasAcoesNoEspelho | null
}

/** As telas do menu da vez sobre o mapa que a mesa abre direto (as mesmas do menu completo, sem regra duplicada). */
export type TelaDoMenuDoMapa = 'formas' | 'passivas' | 'itens'

/**
 * As ações da vez do NPC que não são golpe. O Concentrar sai daqui mesmo (o mesmo pedido do menu da vez);
 * Transformação, Passivas e Usar item abrem o menu da vez sobre o mapa já na tela delas, e só existem quando
 * a ficha tem (`null` = não tem).
 */
export interface OutrasAcoesNoEspelho {
  /** Sempre na vez do NPC: `motivo` = por que está apagado (ação gasta, já concentrou, travado); `carga` = a de agora. */
  concentrar: { motivo: string | null; carga: number }
  /** As formas da ficha; `ativa` = o nome da forma ligada. */
  transformacao: { quantas: number; ativa: string | null; motivo: string | null } | null
  /** As passivas da ficha; `ativas` = quantas estão ligadas. */
  passivas: { quantas: number; ativas: number; motivo: string | null } | null
  /** Os itens com efeito da mochila. */
  itens: { quantos: number; motivo: string | null } | null
}

/** Uma resposta que o mestre dá daqui a um pedido que espera. */
export interface RespostaNoEspelho {
  chave: string
  rotulo: string
  bloqueio: string | null
}

/** Um pedido esperando alguém (reação de jogador ou de NPC, teste, Choque). */
export interface PendenteNoEspelho {
  id: string
  titulo: string
  /** Quem responde: "Lia (jogador)", "Você". */
  quem: string
  doMestre: boolean
  /** `Date.now()` de quando começou a esperar; `null` = não se sabe. */
  desde: number | null
  /** A primeira da fila (Dragon Ball resolve uma por vez); no One Piece todas valem. */
  ativa: boolean
  respostas: readonly RespostaNoEspelho[]
  /** O que a resposta daqui não cobre ("Rolar a esquiva: na carta REAÇÃO do mapa"); `null` = nada. */
  nota: string | null
  /** One Piece: o golpe que espera a reação (o quadro da troca e a régua do d20); `null` = outro pedido (Dragon Ball). */
  golpe: {
    nome: string
    de: string
    alvo: string
    chega: number | null
    rolou: { d20: number; total: number } | null
    /** O que cai na ficha por saída do d20 (a régua), pela regra (`danoFinal`), antes das reduções da forma; `null` = golpe sem dano. */
    danos: { critico: number; cheio: number; metade: number } | null
  } | null
}

/** O contra-ataque (20 na reação) que segura a vez: quem ganhou escolhe o golpe, depois a vez volta. */
export interface ContraNoEspelho {
  /** O golpe em que o contra nasceu (a chave do pedido). */
  golpeId: string
  quem: string
  /** Quem atacou primeiro: o alvo sugerido, e para quem a vez volta. */
  de: string
  doMestre: boolean
  desde: number | null
  /** As ações de quem contra-ataca (NPC); jogador = vazio, ele escolhe na tela dele. */
  golpes: readonly GolpeNoEspelho[]
  alvos: readonly AlvoNoEspelho[]
  /** O alvo sugerido: quem atacou. */
  alvoSugerido: string | null
  /**
   * L7g (fila nº 14d (a)): de quem é a vez que esta troca segura, para quem ela volta. No 20 na reação é quem atacou (`de`);
   * no "age fora da vez" de um gatilho, `de` é o próprio dono e a vez é de quem disparou (a Iris que fugiu do Vigia).
   */
  vezDe: string
  /** L7g: por que age fora da vez. 'reacao' = tirou 20 na reação; 'tecnica' = a técnica de `de` deu a ação; 'gatilho' = um gatilho do próprio dono. */
  motivo: MotivoDoContra
  /** L7g: o nome da técnica ou do gatilho que deu a ação ("Sentinela"); `null` no 20 na reação. */
  origem: string | null
}

/** L7g: de onde veio a ação fora da vez (ver `ContraNoEspelho.motivo`). */
export type MotivoDoContra = 'reacao' | 'tecnica' | 'gatilho'

/** Uma linha do registro, a mais nova primeiro. */
export interface LinhaNoEspelho {
  id: string
  rodada: number
  autor: string
  texto: string
  desfeita: boolean
  podeDesfazer: boolean
  /** O HP e o Escudo antes e depois, como no painel do registro. Ausente = a linha não mexeu em vida (Dragon Ball: a conta vem no texto). */
  vidas?: readonly VidaNaLinha[]
}

/** Tudo o que a tela mostra, de uma cena. */
export interface EspelhoDaBatalha {
  sistema: SistemaDaMesa
  sceneKey: string
  fase: 'iniciativa' | 'combate'
  rodada: number
  turno: { n: number; m: number } | null
  vez: VezNoEspelho | null
  ordem: readonly CartaNoEspelho[]
  pendentes: readonly PendenteNoEspelho[]
  registro: readonly LinhaNoEspelho[]
  /** A linha que o Desfazer do pé desfaz; `null` = nada a desfazer. */
  desfazer: { linhaId: string; texto: string } | null
  /**
   * O que o Ctrl+Z volta com a mesa encostada no mapa: a última coisa que o mestre fez, no mapa ou na batalha
   * (`ctrlZDaBatalha.ts`). Na janela à parte a tecla é só da batalha (`desfazer`). `null` = nada dele para voltar.
   */
  ctrlZ?: ProximoCtrlZ | null
  /** O Passar a vez vale (há vez e a fase é de combate). */
  podePassar: boolean
  /** A frase da confirmação do Encerrar. */
  avisoDoEncerrar: string
  /** Avisos do motor ("Lado Saiyajin sem ninguém de pé"). */
  avisos: readonly string[]
  /** One Piece: o contra-ataque que segura a vez agora; `null` = nenhum. */
  contra: ContraNoEspelho | null
  /** Alguma ficha andou com a batalha ligada (o Zerar caminhos tem o que zerar). */
  temCaminhos: boolean
  /** One Piece: a ordem pode ser refeita pela Agilidade. */
  podeOrdenar: boolean
  /** O menu da vez está aberto sobre o mapa do app (pedido pela mesa). */
  menuDoMapaAberto: boolean
  /** As chaves do combate deste computador (One Piece), no "Mais"; `null` = o motor não tem (Dragon Ball). */
  chaves: ChavesNoEspelho | null
  /**
   * O que o mestre deixou para depois pelo "Seguir sem esperar" em qualquer tela do app (as chaves dos pendentes e
   * `contra:<golpe>`): a mesa soma ao que ela mesma deixou. Dragon Ball: vazio (a fila dele mora só na mesa).
   */
  deixados: readonly string[]
  /**
   * Item 16 do levantamento (25/11/2026): o lado do mouse no mapa do app em relação a quem usa, enquanto a
   * mira no chão é a da mesa; a forma que olha vira com ele, como no menu da vez. `null` ou ausente = nenhum.
   */
  ladoNoMapa?: LadoDaMira | null
  /**
   * MIRA TRAVADA NA MESA (05/12/2026): o último clique no mapa do app com a mira da mesa no chão. A mesa vira a
   * forma para `lado` e trava (o mouse não vira mais) quando `vez` muda. `null` ou ausente = nenhum clique.
   */
  cliqueNoMapa?: CliqueNoMapaDaMesa | null
}

/** O clique no mapa do app que vira a mira da mesa: o lado do clique e a vez (sobe a cada clique). */
export interface CliqueNoMapaDaMesa {
  lado: LadoDaMira
  vez: number
}

/** As chaves do combate, guardadas no computador do mestre (as mesmas do painel da batalha). */
export interface ChavesNoEspelho {
  /** A câmera traz a ficha da vez para a vista. */
  camera: boolean
  /** Os sons do combate tocam. */
  som: boolean
}

/** O ajuste do golpe na mesa (o mesmo da mira do mapa): `dano` `null` = o da ficha. */
export interface AjusteDoGolpe {
  dano: number | null
  surpresa: boolean
  perfurante: boolean
}

/**
 * Item 16 do levantamento (25/11/2026): o alcance do golpe que a mesa lança, como o menu da vez manda. `direcao`
 * = o lado da forma (só no golpe com `GolpeNoEspelho.lado`); `foraDoAlcance` = o mestre confirmou o "Fora do
 * alcance, usar mesmo assim?".
 */
export interface AlcanceDoPedido {
  direcao?: LadoDaMira
  foraDoAlcance?: true
}

/** L8e: o lance da mesa: o alcance e, no golpe que salta com escolha, para quem cada salto vai (vazio = não saltar). */
export interface LanceDaMesa extends AlcanceDoPedido {
  saltos?: readonly string[]
}

/** O que a tela pede. Lista fechada: a principal confere cada campo antes de aplicar (`protocolo.ts`). */
export type PedidoDaMesa =
  | { acao: 'passar'; sceneKey: string; vez: string }
  | { acao: 'darVez'; sceneKey: string; cartaId: string }
  /** Um item do menu da carta (`CartaNoEspelho.menu`): a principal remonta o menu e aplica o item com este id. */
  | { acao: 'itemDaCarta'; sceneKey: string; cartaId: string; item: string }
  /** `forcar` (REQUISITOS G): o "Usar mesmo assim" do golpe cinza só pelos requisitos (`GolpeNoEspelho.forcavel`). */
  | ({ acao: 'agir'; sceneKey: string; vez: string; golpe: string; alvos: readonly string[]; ajuste?: AjusteDoGolpe; forcar?: true } & LanceDaMesa)
  /** O contra-ataque do NPC: o golpe dele fora da vez. */
  | ({ acao: 'contra'; sceneKey: string; golpeId: string; golpe: string; alvos: readonly string[]; ajuste?: AjusteDoGolpe; forcar?: true } & LanceDaMesa)
  /** O contra-ataque gasto em se mover (o jeito de abrir mão dele). */
  | { acao: 'abrirMao'; sceneKey: string; golpeId: string }
  | { acao: 'ordenar'; sceneKey: string }
  | { acao: 'zerarCaminhos'; sceneKey: string }
  /** Abre a página Batalha do livro no app (dano, selos, extras, regras, formas). */
  | { acao: 'abrirLivro'; sceneKey: string }
  /** Liga ou desliga o menu da vez sobre o mapa do app; `tela` = abre já nela (Transformação, Passivas, Itens). */
  | { acao: 'menuDoMapa'; sceneKey: string; ligar: boolean; tela?: TelaDoMenuDoMapa }
  /** O Concentrar do NPC da vez (o mesmo `{ tipo: 'concentrar' }` do menu da vez). */
  | { acao: 'concentrar'; sceneKey: string; vez: string }
  /** Liga ou desliga uma chave do combate (a câmera que segue a vez, o som). */
  | { acao: 'chave'; sceneKey: string; chave: keyof ChavesNoEspelho; ligar: boolean }
  /** O "Seguir sem esperar" da mesa: as chaves dos pendentes (e `contra:<golpe>`) ficam para depois nas telas do app também. */
  | { acao: 'seguir'; sceneKey: string; chaves: readonly string[] }
  | { acao: 'responder'; sceneKey: string; pendente: string; resposta: string }
  | { acao: 'desfazer'; sceneKey: string; linhaId: string }
  | { acao: 'iniciativa'; sceneKey: string; passo: 'rolar' | 'comecar' }
  | { acao: 'encerrar'; sceneKey: string }
  /** A escolha da mesa acende as casas do alcance no mapa do app (só One Piece); `null` = apagar (lançou, cancelou, saiu). */
  | { acao: 'mira'; sceneKey: string; mira: MiraDaMesa | null }

/**
 * O golpe e os alvos marcados na mesa, para a principal montar a mira no mapa com a mesma conta do menu da vez.
 * `tipo` diz de onde vem a escolha: a vez do NPC (`id` = a chave da vez) ou o contra-ataque dele (`id` = o golpe que ele responde).
 */
export interface MiraDaMesa {
  tipo: 'vez' | 'contra'
  id: string
  golpe: string
  alvos: readonly string[]
  /** Item 16: o lado que a mesa virou (a diagonal, só na linha com "Inclui diagonal"); ausente = o lado de abrir do menu da vez. */
  direcao?: LadoDaMira
}

/** A volta de um pedido: `ok`, ou a frase do porquê não. */
export interface RespostaDaMesa {
  ok: boolean
  motivo: string | null
  /**
   * Item 16: a recusa é só o alcance (alguém fora das casas acesas): o mesmo pedido com `foraDoAlcance` sai.
   * A mesa abre o "Fora do alcance, usar mesmo assim?" do menu da vez com o `motivo`. Ausente = recusa de sempre.
   */
  foraDoAlcance?: true
}
