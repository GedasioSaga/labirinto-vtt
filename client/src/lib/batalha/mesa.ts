import type { CarriedItem, CondicaoPropria, Token } from '../../types/map'
import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { Casa, Direcao, PegadaNaGrade } from './area'
import type { MapaDoAlcance } from './alcance/quemEntra'
import type { ParadaDoDeslocamento, RumoDoDeslocamento } from './deslocamento'
import type { Equipe } from './equipes'
import type { TelaDoPedido } from './ponte'

/**
 * A MESA DA BATALHA (fase 0 de docs/planos/batalha-arena-de-testes-plano.md,
 * seção 4.2): de onde a store da batalha lê as fichas e onde grava o que a
 * luta muda nelas. A store (`criarBatalhaStore` em `stores/batalhaStore.ts`)
 * recebe uma mesa e não conhece mais nada: a batalha da mesa de verdade usa a
 * aventura (`stores/mesaDaAventura.ts`); a arena de testes usa as cópias dela,
 * e nada chega às fichas de verdade.
 *
 * Toda leitura é na hora (a ficha de AGORA): a store pergunta de novo a cada
 * ação, nunca guarda a lista.
 *
 * Só o contrato: sem store, sem disco.
 */
export interface MesaDaBatalha {
  /** Os personagens em uso; referência estável enquanto nada muda. */
  personagens(): readonly Personagem[]
  /** O sistema em uso; `null` = sem sistema (a batalha não mexe em ficha). */
  sistema(): SistemaDeRpg | null
  /** As equipes em uso (o membro é personagem). */
  equipes(): readonly Equipe[]
  /**
   * Troca o personagem pelo que `ajustar` devolve; `ajustar` recebe o de
   * AGORA. Devolver o mesmo = nada muda. `false` = personagem que não existe
   * (ou não há onde gravar, ou a gravação foi recusada: a pasta publicada que o
   * Lobby não aceitaria). Com `false` a ficha ficou como estava.
   */
  ajustarPersonagem(personagemId: string, ajustar: (atual: Personagem) => Personagem): boolean
  /** Põe o personagem na equipe `equipeId` (ou em nenhuma, `null`). `false` = não deu (equipe que não existe, nada onde gravar). */
  trocarEquipe(personagemId: string, equipeId: string | null): boolean
  /**
   * Grava a lista inteira de equipes: por aqui a equipe automática dos
   * jogadores nasce e some (`lib/batalha/equipes.ts`). `false` = não há onde
   * gravar. Opcional: a mesa de equipes fixas (a arena, o treino) não troca
   * o lado de ninguém.
   */
  salvarEquipes?(equipes: readonly Equipe[]): boolean
  /**
   * INVOCAÇÃO (docs/planos/batalha-invocacao-plano.md): o personagem
   * temporário e o token do invocado entram juntos na cena `sceneKey` (o que
   * já existe com o mesmo id fica como está; `null` = só o outro). `false` =
   * não deu, e nada fica. Opcional: a mesa que não tem onde pôr o token não
   * invoca. A arena invoca no palco dela, com cópias em memória.
   */
  criarInvocado?(sceneKey: string, personagem: Personagem | null, token: Token | null): boolean
  /** Invocação: tira o token e o personagem temporário. Devolve como estavam (`null` = já não existia). */
  tirarInvocado?(sceneKey: string, personagemId: string, tokenId: string): { personagem: Personagem | null; token: Token | null }
  /** Invocação, fim da batalha: tira todo personagem temporário nascido nesta cena (`invocadoNaCena`) e os tokens ligados a eles. */
  limparInvocados?(sceneKey: string): void
  /**
   * L2 (laboratório §3.3, "nasce colado no dono"): o ponto do mundo (o centro, como o clique do Colocar) da casa livre
   * mais perto do token do dono, com a área `lado` x `lado` inteira livre no piso dele (os tokens que acabaram de nascer
   * já estão no mapa). `null` = cena fora de alcance ou nenhuma casa em volta: o mestre coloca pelo aviso, como sempre.
   * Opcional: a mesa sem mapa (a arena e a luta de teste) põe pelo caminho dela.
   */
  casaAoLadoDoDono?(sceneKey: string, donoTokenId: string, lado: number): { x: number; y: number; piso?: number } | null
  /**
   * G1 (L2, "nasce colado"): a imagem `midia:` do cartão que ninguém resolveu antes do Colocar (o invocado que nasce
   * sozinho, sem a janela do mestre). A mesa que lê arquivo carrega e põe a foto no token depois; não carregou = o
   * token fica como está (o disco de iniciais). Opcional: a mesa em memória não tem foto.
   */
  fotoDoInvocado?(sceneKey: string, tokenId: string, imagem: string): void
  /**
   * COMPANION (PLANO-COMPANION.md): põe um token para cada ficha em casas
   * livres coladas no token do dono (a ficha que já tem token na cena usa o
   * dela, `criado: false`). O personagem não muda. `null` = cena fora de
   * alcance, e nada fica. Opcional: a mesa sem mapa (a arena) não leva companion.
   */
  porCompanionsAoLado?(sceneKey: string, donoTokenId: string, quem: readonly { personagemId: string; nome: string }[]): { personagemId: string; tokenId: string; criado: boolean }[] | null
  /** COMPANION, fim da batalha: tira os tokens criados para ela (fora do desfazer do mapa). O personagem fica. */
  tirarTokensDosCompanions?(sceneKey: string, tokenIds: readonly string[]): void
  /**
   * F2 (fatia B, o "perto" do Aplauso): a casa do token na grade da cena e
   * para onde ele olha (`null` = o mestre nunca deu frente). `null` = token
   * ou cena fora de alcance. Opcional: a mesa sem mapa (a arena, o duelo) não
   * sabe onde ninguém está, e nada depende de "perto" lá.
   */
  posicaoDoToken?(sceneKey: string, tokenId: string): PosicaoNaGrade | null
  /**
   * Fase C do alcance (ALCANCE.md §5): as paredes (da visão) e a grade da cena no piso de
   * `tokenId`, para o host conferir as casas acesas. O mapa inteiro: o pedido do jogador chega com
   * a tela dele (`TelaDoPedido`), que vence isto. Opcional: sem ele, só a distância (a Arena).
   */
  mapaDoAlcance?(sceneKey: string, tokenId: string): MapaDoAlcance | null
  /**
   * L7h do laboratório (o "há metal ali?" do Passo de Tração, fila nº 14e (a)): as casas que os objetos Metálicos do mapa
   * cobrem no piso de `tokenId` (`casasDeMetal` de `lib/metalDoMapa.ts`). Opcional: sem ele, só as fichas contam como metal
   * (a Arena; o treino só com a grade de ferro da luta gravada).
   */
  casasDeMetal?(sceneKey: string, tokenId: string): readonly Casa[]
  /**
   * REQUISITOS E5: a ficha `tokenId` está na luz agora (o mapa inteiro da cena, `lib/luzNaFicha.ts`).
   * `null` = ficha ou cena fora de alcance. Opcional: sem ele o requisito de luz sai "não sei".
   */
  naLuz?(sceneKey: string, tokenId: string): boolean | null
  /**
   * O DANO A CÉU ABERTO (a chuva de fogo da mecânica 7, 15/12/2026, e as pedras do vulcão, 30/12/2026): quanto de vida a
   * ficha `tokenId` perde no começo da vez por estar fora de sala seca ou coberta, e de onde veio, para a linha da luta
   * (`regras/danoDoCeu.ts`). 0 = nada. Opcional: sem ele, nada cai (o site; o balanceador só com a opção `chuvaDeFogo` e
   * o dano da cena no pedido).
   */
  danoDoCeu?(sceneKey: string, tokenId: string): { readonly dano: number; readonly de: string }
  /** A LAVA QUE FERE (31/12/2026, `regras/lavaQueFere.ts`): quanto a ficha perde no começo da vez por estar na lava. À parte do teto do céu. */
  danoDaLava?(sceneKey: string, tokenId: string): number
  /**
   * B26 (28/12/2026): a mesa sem as passivas que disparam sozinhas: nem o "Ao ser atingido (antes do dano)" (o "Anula o dano"
   * e o "Liga a forma"), nem os outros gatilhos. Só o balanceador a liga, com "Passivas e lembretes" desligada; a passiva que
   * vale sempre (o atributo, a raça) continua. Ausente = todas valem.
   */
  semPassivasQueDisparam?: true
  /** B26: a passiva `cartaoId` de `personagemId` disparou sozinha agora. Só para contar (o balanceador); ninguém decide por ela. */
  passivaDisparou?(personagemId: string, cartaoId: string): void
  /**
   * Fase C (prazo das condições, `lib/prazoDaCondicao.ts`): a ficha `tokenId`
   * da cena como está AGORA, para a vida por turno no começo da vez e o
   * desconto do prazo no fim. `null` = ficha ou cena fora de alcance.
   * Opcional: a mesa sem mapa (a arena, o duelo) não tem prazo.
   */
  fichaDaCena?(sceneKey: string, tokenId: string): Token | null
  /**
   * Todas as fichas da cena como estão AGORA (18/11/2026): na virada da rodada, o prazo das condições de quem
   * está FORA da ordem (o refém envenenado) também anda. Opcional, como `fichaDaCena`: sem ele, só a ordem anda.
   */
  fichasDaCena?(sceneKey: string): readonly Token[]
  /**
   * Fase C: troca a ficha pelo que `mudar` devolve, FORA do Ctrl+Z do mestre
   * (como a ponte das condições). `mudar` é reaplicado nos passos guardados do
   * Ctrl+Z: precisa valer para qualquer versão da ficha (pôr campos, não somar).
   */
  mudarFichaDaCena?(sceneKey: string, tokenId: string, mudar: (token: Token) => Token): void
  /**
   * MUNIÇÃO na aventura que ainda não migrou a mochila para a ficha
   * (`mochilaMigrada` ausente): lá a dona é a mochila do BONECO `tokenId` da
   * cena, e a da ficha não vale. `null` = quem manda é a ficha (ou o boneco
   * não está na cena). Opcional: a mesa sem mapa (a arena, o duelo) só tem a
   * ficha.
   */
  mochilaDoBoneco?(sceneKey: string, tokenId: string): readonly CarriedItem[] | null
  /** Grava a mochila do boneco dono (aventura não migrada), pelo mesmo caminho dos itens do mapa. `false` = não gravou. */
  gravarMochilaDoBoneco?(sceneKey: string, tokenId: string, mochila: CarriedItem[]): boolean
  /**
   * ITENS REFEITOS, E6c (PLANO §1.5): as condições criadas pelo mestre (as de fábrica valem sempre).
   * PRESENTE = esta mesa guarda as condições na FICHA (o jogador: a ficha; o NPC: a cópia daquele token):
   * o acerto as põe lá, a batalha as lê pelo espelho e o fim da vez e da batalha as descontam. AUSENTE (o
   * treino do Lobby, a Arena; A10: o treino não deixa marca) = a condição do acerto vira selo da batalha.
   */
  condicoesCriadas?(): readonly CondicaoPropria[]
  /**
   * L1 do laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/PLANO.md §6): o CATÁLOGO das condições
   * criadas, só para ler (o nome, as peças e a cor de cada uma), SEM querer dizer "guarda na ficha" como o
   * `condicoesCriadas`. A Arena lê o catálogo do mestre por aqui e a condição dela vira selo da batalha. Quem
   * resolve o selo lê `catalogoDaMesa` (este, senão o `condicoesCriadas`). Opcional: sem nenhum dos dois, só as de fábrica.
   */
  catalogoDeCondicoes?(): readonly CondicaoPropria[]
  /**
   * E6c (A5): empurra o token `tokenId` até `casas` casas para longe de `deQuemTokenId`, uma por vez, pela
   * casa livre e sem atravessar parede, FORA do Ctrl+Z do mestre (o Desfazer da batalha o volta). `null` =
   * ficha ou cena fora de alcance; `casas: 0` = não saiu do lugar (nada mudou). Opcional:
   * a mesa sem mapa (a Arena, o duelo) não move ninguém.
   */
  empurrarToken?(sceneKey: string, tokenId: string, deQuemTokenId: string, casas: number): EmpurraoNaMesa | null
  /**
   * Kit magnético (PLANO.md D6, E3): o deslocamento geral (o empurrão é o `longe` dele). Anda o token `tokenId` até
   * `casas` casas para longe da referência `de` (um token ou uma casa) ou na direção dela, pelo caminho único
   * (`caminhoDoDeslocamento`): sem sair do mapa, sem cair em cima de outra ficha do mesmo piso e sem atravessar
   * parede, FORA do Ctrl+Z do mestre (o Desfazer da batalha o volta por `voltarEmpurrao`). `parou` diz onde parou
   * (a ficha batida, para a colisão). `null` = ficha ou cena fora de alcance. Opcional: a mesa sem mapa (a Arena, o
   * treino, o duelo) não move ninguém, e o registro diz "sem mapa: o mestre move".
   */
  deslocarToken?(sceneKey: string, tokenId: string, pedido: PedidoDeDeslocamento): DeslocamentoNaMesa | null
  /**
   * Só na tela de quem pede este deslocamento anda: pelas paredes e fichas da `tela` ela sairia do lugar, e pelo mapa do mestre não sai.
   * Só lê. `saiAntes`: a ficha que já deixou a casa dela quando esta anda (a outra da troca de lugar). Opcional: a mesa sem mapa não move
   * ninguém.
   */
  soNaTelaDela?(sceneKey: string, tokenId: string, pedido: PedidoDeDeslocamento, tela: TelaDoPedido, saiAntes?: string): boolean
  /**
   * A NUVEM DO FRASCO DE GÁS (a alquimia, 25/12/2026): o item jogado em volta de um ponto estourou ali. Só desenho: o golpe já pegou
   * quem pegou. Opcional: a mesa sem mapa (a Arena, o treino, o duelo) não desenha nada.
   */
  nuvemDoFrasco?(sceneKey: string, estouro: FrascoQueEstourou): void
  /** E6c: o Desfazer do empurrão: o token volta a `de`, só se ainda está em `para` (o mestre o arrastou depois: fica). `false` = não voltou. */
  voltarEmpurrao?(sceneKey: string, tokenId: string, empurrao: EmpurraoNaMesa): boolean
}

/**
 * As condições criadas que a batalha usa para resolver o selo (o nome, as peças, a cor): o catálogo só de leitura
 * (`catalogoDeCondicoes`, a Arena) ou, sem ele, as da mesa que guarda na ficha (`condicoesCriadas`, a aventura).
 * Nenhum dos dois (o treino, o duelo) = só as de fábrica.
 */
export function catalogoDaMesa(mesa: Pick<MesaDaBatalha, 'catalogoDeCondicoes' | 'condicoesCriadas'>): readonly CondicaoPropria[] {
  return mesa.catalogoDeCondicoes?.() ?? mesa.condicoesCriadas?.() ?? []
}

/** O item que estourou: em volta de que casa (ou de que ficha), quantas casas pegou e quem jogou. */
export interface FrascoQueEstourou {
  itemId: string
  centro: Casa | string
  casas: number
  quemTokenId: string
}

/** Um ponto do mapa (px de mundo, o centro do token). */
export interface PontoNoMapa {
  x: number
  y: number
}

/** O que o empurrão fez: de onde, para onde e quantas casas andou (0 = ficou). */
export interface EmpurraoNaMesa {
  de: PontoNoMapa
  para: PontoNoMapa
  casas: number
  /** Parou numa parede (ou caiu num relevo) que nenhuma jogadora conhece (a sala secreta fechada, a zona oculta): o registro delas não diz. */
  paredeEscondida?: true
  /** Saiu de cima de uma ponte do relevo: o Desfazer a devolve lá, e não embaixo dela. */
  daPonte?: true
}

/** O que o Desfazer precisa do deslocamento, sem o motivo da parada. */
export const paraODesfazer = ({ de, para, casas, daPonte }: EmpurraoNaMesa): EmpurraoNaMesa => ({ de, para, casas, ...(daPonte === true ? { daPonte } : {}) })

/** Kit magnético (E3): de onde (o token ou a casa de referência), para que lado e quantas casas. */
export interface PedidoDeDeslocamento {
  de: string | Casa
  rumo: RumoDoDeslocamento
  casas: number
  /** L7 (MUR): as casas da Muralha agora (`casasDaMuralha`): parede para o caminho (`passoComAMuralha`). */
  muralha?: readonly Casa[]
}

/** Kit magnético (E3): o que o deslocamento fez, e onde parou. */
export interface DeslocamentoNaMesa extends EmpurraoNaMesa {
  parou: ParadaDoDeslocamento
}

/** F2 (fatia B): onde o token está na grade e para onde olha. */
export interface PosicaoNaGrade {
  casa: Casa
  direcao: Direcao | null
  /**
   * A ficha inteira como o alcance a confere (`pegadaDaFichaEm`, com o corpo fora do centro da casa),
   * a mesma da mira. Ausente = a mesa só sabe a casa (a Arena): vale a pegada da casa.
   */
  pegada?: PegadaNaGrade
}
