import { booleano, ehRegistro, intacto, lista, numero, objeto, opcional, qualquer, texto, umDe, type Molde, type Valor } from './molde'

/**
 * OS ARQUIVOS DO PRELÚDIO (docs/planos/preludio-2026-11-08.md §2), um molde
 * por pedaço. O tipo de cada um sai do próprio molde (`Valor<typeof X>`), então
 * o que o TypeScript conhece é exatamente o que a leitura confere.
 *
 *   <appData>/preparo/preparo.json             o índice: as campanhas
 *   <appData>/preparo/verbetes/<id>.json       1 arquivo por verbete (sessão e página também são verbetes)
 *   <appData>/preparo/ligacoes.json            as ligações entre verbetes
 *   <appData>/preparo/tempo.json               eras, faixas e eventos
 *   <appData>/preparo/quadros/<id>.json        o quadro (mapa mental), com a foto do tldraw intacta
 *   <appData>/preparo/versoes/<id do quadro>/  como o quadro estava antes, um arquivo por versão (`versoesDoQuadro.ts`)
 *   <appData>/preparo/atlas/<id>.json          a imagem do mapa-múndi e os marcadores
 *   <appData>/preparo/revelado/<campanha>.json o que foi revelado, e a quem
 *
 * Todo arquivo tem `formato`, a versão. Só acrescentou campo opcional: o
 * formato fica (a versão antiga guarda a chave nova em `extras`). Mudou o
 * sentido ou o tipo de um campo: o formato sobe, e a versão antiga passa a
 * abrir o arquivo só para leitura (`disco.ts`).
 */

// ─── Texto do editor ─────────────────────────────────────────────────────────

/**
 * O texto rico é o documento do editor (TipTap) em JSON, não HTML: com JSON dá
 * para tirar o segredo e desenhar no site sem HTML (a ideia de `lib/marcacaoLeve.ts`).
 * Fica guardado inteiro; aqui só a casca é conferida, e quem anda pelos nós
 * (o filtro do revelado, a busca) confere cada um.
 */
export interface TextoRico {
  type: 'doc'
  content?: unknown[]
}

/** As 3 peças nossas dentro do texto (plano §2). */
export const PECAS_DO_TEXTO = Object.freeze({
  /** Bloco de segredo: nunca sai do PC. */
  segredo: 'segredo',
  /** @menção a um verbete; `attrs.verbeteId`. */
  mencao: 'mencao',
  /** Link para a mesa; `attrs` com a cena, o pino ou a ficha. */
  ligacaoMesa: 'ligacaoMesa',
  /** Citação de um quadro (F3b); `attrs.quadroId` e, se for um ponto dele, `attrs.formaId`. Nunca vai ao jogador. */
  citacaoQuadro: 'citacaoQuadro',
})

function ehTextoRico(bruto: unknown): bruto is TextoRico {
  return ehRegistro(bruto) && bruto.type === 'doc' && (bruto.content === undefined || Array.isArray(bruto.content))
}

const TEXTO_RICO: Molde<TextoRico> = intacto(ehTextoRico, 'um documento do editor de texto')

// ─── Origem: de onde veio o que foi importado ────────────────────────────────

export const ORIGEM_NO_GRIMORIO = objeto({
  id: texto(),
  /** Caminho do arquivo dentro do cofre do Grimório (`vinculos.json` para a ligação). */
  caminho: texto(),
  /**
   * SHA-256 do que foi importado (verbete, quadro, ligação ou campanha), sem
   * `origem` e sem `formato` (`importar/reimportar.ts`). Na reimportação: o que
   * não bate mais com este hash foi editado no Prelúdio e fica como está. Quem
   * salva nunca recalcula este campo.
   */
  hash: opcional(texto()),
})

/** De onde veio, para a reimportação achar o mesmo (verbete, quadro, ligação e campanha). */
export const ORIGEM = objeto({
  grimorio: opcional(ORIGEM_NO_GRIMORIO),
})

// ─── Índice: preparo.json ────────────────────────────────────────────────────

export const TIPO_DE_VERBETE = umDe('personagem', 'lugar', 'item', 'faccao', 'pagina', 'sessao')

/** As campanhas são etiquetas (como o "participa" do Grimório); cada uma pode apontar para 1 pasta do Labirinto. */
export const CAMPANHA = objeto({
  id: texto(),
  nome: texto(),
  /** A pasta de mapas (que é a campanha do Lobby). Ausente = "sem pasta". Só existe no Prelúdio: a reimportação nunca mexe. */
  pastaId: opcional(texto()),
  /**
   * O sistema de RPG da campanha SEM pasta de mapas (E3, decisão do mestre de
   * 16/11): o sistema mora na pasta (`rpg.json`), e a campanha guarda o dela só
   * enquanto não tem pasta, ou enquanto a pasta escolhida ainda não tem sistema
   * (`lib/preparo/campanhaESistema.ts`). Id da biblioteca (`stores/rpgStore.ts`
   * sistemaPorId). Ausente = nenhum. Como o `pastaId`, a reimportação não mexe.
   */
  sistemaId: opcional(texto()),
  origem: opcional(ORIGEM),
})

/**
 * PASTA DE VERBETES (E3, 16/11): a pasta de verdade da lista de Personagens
 * (e de Itens e Facções). Pasta dentro de pasta em quantos níveis o mestre
 * quiser (17/11), pelo `paiId`. O verbete aponta para ela
 * pelo `pastaId`; o que veio do Grimório sem `pastaId` mora na pasta que o
 * `organizacao` dele descreve (`lib/preparo/pastasDeVerbetes.ts`).
 */
export const PASTA_DE_VERBETES = objeto({
  id: texto(),
  nome: texto(),
  /** O tipo de verbete que a pasta guarda: a de personagens não aparece em Itens. */
  tipo: TIPO_DE_VERBETE,
  /** A pasta de cima; ausente = pasta de cima. */
  paiId: opcional(texto()),
})

export const INDICE_DO_PREPARO = objeto({
  formato: numero(),
  campanhas: lista(CAMPANHA),
  /**
   * A SESSÃO EM JOGO (P2 do estudo de 15/11): o id do verbete de sessão que o
   * mestre marcou com "Jogar esta sessão". O Roteiro do Livro do mestre segue
   * esta, sem adivinhar pela mais recente. Uma de cada vez. Ausente = nenhuma.
   * Campo opcional novo: o formato fica.
   */
  emJogo: opcional(texto()),
  /**
   * As pastas de verbetes que o mestre criou, renomeou ou já mexeu (E3). As do
   * Grimório que ninguém mexeu nem precisam estar aqui: saem do `organizacao`
   * dos verbetes. Ausente = nenhuma. Campo opcional novo: o formato fica.
   */
  pastas: opcional(lista(PASTA_DE_VERBETES)),
  /**
   * A SESSÃO DE CADA MAPA (24/12/2026): a que o mestre escolheu para aquele
   * mapa e que volta sempre com ele (`lib/preparo/sessaoDoMapa.ts`). `chave` é
   * a do mapa na lista, a mesma da `LigaCena`. Ausente = nenhuma. Campo
   * opcional novo: o formato fica, e o app de antes o devolve igual ao salvar.
   */
  sessoesDosMapas: opcional(lista(objeto({ chave: texto(), sessaoId: texto() }))),
  /**
   * A SESSÃO DE UMA CENA SÓ (28/12/2026): quando molduras de sessões diferentes
   * usam cenas do mesmo mapa. Vence a do mapa naquela cena. `sceneId` como em
   * `mapasDasMolduras`. Ausente = nenhuma. Campo opcional novo: o formato fica.
   */
  sessoesDasCenas: opcional(lista(objeto({ chave: texto(), sceneId: texto(), sessaoId: texto() }))),
  /**
   * O MAPA DE CADA MOLDURA (24/12/2026, `lib/preparo/mapaDaMoldura.ts`): qual
   * mapa, ou qual cena dele, é de qual moldura de qual quadro, e os verbetes
   * dela que o mestre ainda quer pôr nele. Ausente = nenhum. Campo opcional novo: o formato fica.
   */
  mapasDasMolduras: opcional(
    lista(
      objeto({
        chave: texto(),
        quadroId: texto(),
        /** O id da forma no tldraw (`shape:…`). */
        molduraId: texto(),
        /** O nome da moldura quando o mapa nasceu, ou foi ligado a ela: diz de onde ele veio, mesmo sem ela. */
        moldura: texto(),
        /** Os verbetes da lista "Para posicionar". */
        itens: lista(texto()),
        /** Os que o mestre tirou da lista: abrir o mapa pela moldura não os traz de volta. */
        foraDaLista: opcional(lista(texto())),
        /** A imagem da moldura que virou o fundo do mapa: a miniatura a mostra. */
        fundo: opcional(texto()),
        /** A cena do mapa (28/12/2026): `''` = a que mora no map.json da raiz. Ausente = o elo de antes das cenas, que vale no mapa inteiro. */
        sceneId: opcional(texto()),
      }),
    ),
  ),
})

// ─── Verbete: verbetes/<id>.json ─────────────────────────────────────────────

export const SECAO = objeto({
  /** A seção se revela sozinha (plano: "verbete e partes, uma a uma"), então tem id próprio. */
  id: texto(),
  titulo: texto(),
  texto: TEXTO_RICO,
  /** Seção de segredo: nunca sai do PC. */
  segredo: booleano(),
  /**
   * "MOSTRAR OS NOMES" (24/12/2026): os verbetes ocultos que o mestre deixou
   * citar pelo nome NESTE texto. Por id, e não um "sim": a menção escrita
   * depois a outro oculto não vai junto. Campo opcional novo: o formato fica.
   */
  nomesMostrados: opcional(lista(texto())),
})

export const IMAGEM_DA_FORMA = objeto({
  /** `midia/<sha256>.<ext>` dentro de preparo/. */
  midia: texto(),
  legenda: texto(),
})

export const ITEM_DO_ACERVO = objeto({
  itemId: texto(),
  qtd: numero(),
})

/** Formas do mesmo verbete (Dia/Noite, Bruce/Hulk): revelar uma não revela a outra. */
export const FORMA = objeto({
  id: texto(),
  nome: texto(),
  /** `midia/<sha256>.<ext>`. */
  retrato: opcional(texto()),
  /**
   * O retrato já foi outro (28/12/2026): o item e o "!" que estão no mapa podem
   * guardar a cópia do de antes (`preludioDaMesa.ts`). Só do mestre. Campo opcional novo: o formato fica.
   */
  retratoTrocado: opcional(booleano()),
  resumo: texto(),
  secoes: lista(SECAO),
  imagens: lista(IMAGEM_DA_FORMA),
  acervo: opcional(lista(ITEM_DO_ACERVO)),
})

/** Verbete ↔ ficha do Livro: pelo `Personagem.id` do `rpg.json` da pasta. */
export const LIGA_FICHA = objeto({
  pastaId: texto(),
  personagemId: texto(),
})

/** Verbete ↔ cena e pino: chave do mapa em `<appData>/maps`, cena e, se houver, o pino. */
export const LIGA_CENA = objeto({
  chave: texto(),
  sceneId: texto(),
  pinoId: opcional(texto()),
})

export const LIGA = objeto({
  fichas: lista(LIGA_FICHA),
  cenas: lista(LIGA_CENA),
})

export const RECOMPENSA = objeto({
  valor: numero(),
  moeda: texto(),
  quando: texto(),
})

/** Cartaz de procurado (F9). */
export const CARTAZ = objeto({
  /** O histórico da recompensa, em ordem. */
  recompensas: lista(RECOMPENSA),
  situacao: texto(),
  crime: texto(),
})

// ─── Para quem (revelado e sessão) ───────────────────────────────────────────

const TODOS = 'todos'
const CONTAS = lista(texto())

/** `'todos'` = o grupo inteiro; senão, os ids das contas dos jogadores escolhidos. */
export const PARA_QUEM: Molde<typeof TODOS | string[]> = {
  ler: (bruto, onde) => (bruto === TODOS ? { ok: true, valor: TODOS } : CONTAS.ler(bruto, onde)),
  gravar: (valor) => valor,
}

// ─── Sessão (F4) ─────────────────────────────────────────────────────────────

/**
 * Um verbete da lista "Revelar hoje". O "Mostrar tudo" revela, de uma vez, o
 * verbete, a forma (a escolhida aqui, senão a ativa na hora do clique) e as
 * seções comuns dela, para quem está em `para` (`lib/preparo/sessoes.ts`); o
 * "Mostrar nome e retrato", só isso (`lib/preparo/mostrarOVerbete.ts`).
 */
export const PARA_REVELAR = objeto({
  verbeteId: texto(),
  formaId: opcional(texto()),
  para: PARA_QUEM,
})

/** Uma linha de "O que aconteceu". Virar evento grava em tempo.json um evento com este mesmo id. */
export const ACONTECIMENTO = objeto({
  id: texto(),
  texto: texto(),
})

// ─── O fluxo da sessão (25/12/2026) ─────────────────────────────────────────

/** Uma caixa do fluxo: o que pode acontecer. O nome do mapa e do verbete ligados não se copia: vem deles na hora. */
export const CAIXA_DO_FLUXO = objeto({
  id: texto(),
  tipo: umDe('cena', 'escolha', 'encontro', 'pista', 'fim'),
  /** O que acontece ali; vazio = vale o nome do que está ligado. */
  texto: texto(),
  /** O meio da caixa na folha. */
  x: numero(),
  y: numero(),
  /** Cena e encontro: onde se joga. */
  cena: opcional(LIGA_CENA),
  /** Pista: o verbete que ela revela. Encontro: quem está nele. */
  verbetes: opcional(lista(texto())),
})

export const SETA_DO_FLUXO = objeto({
  id: texto(),
  de: texto(),
  para: texto(),
  /** "se confiarem no capitão"; vazio = segue direto. */
  rotulo: texto(),
})

/** O FLUXOGRAMA DA SESSÃO: é do mestre, e nada dele vai à mesa nem ao jogador. */
export const FLUXO = objeto({
  caixas: lista(CAIXA_DO_FLUXO),
  setas: lista(SETA_DO_FLUXO),
  /** As caixas por onde o grupo passou, na ordem. */
  caminho: lista(texto()),
})

/** O que só a sessão tem: o roteiro é o texto das seções dela, como na página. */
export const DADOS_DA_SESSAO = objeto({
  revelarHoje: lista(PARA_REVELAR),
  aconteceu: lista(ACONTECIMENTO),
  /** O fluxograma (25/12/2026). Ausente = sem fluxo. Campo opcional novo: o formato fica. */
  fluxo: opcional(FLUXO),
})

export const VERBETE = objeto({
  formato: numero(),
  id: texto(),
  tipo: TIPO_DE_VERBETE,
  titulo: texto(),
  apelidos: lista(texto()),
  /** Ids das campanhas (etiquetas) do índice. */
  campanhas: lista(texto()),
  /** Lugar dentro de lugar, página dentro de página. */
  paiId: opcional(texto()),
  /** Os nomes das pastas do Grimório onde o verbete morava, de cima para baixo. Fica como veio: a pasta de agora é o `pastaId`. */
  organizacao: opcional(lista(qualquer())),
  /**
   * A pasta do verbete na lista (E3), id de `IndiceDoPreparo.pastas`. Ausente
   * = a pasta que o `organizacao` descreve (o comportamento de antes); `''` =
   * "Sem pasta" de propósito, mesmo com `organizacao`. Campo opcional novo: o
   * formato fica.
   */
  pastaId: opcional(texto()),
  formas: lista(FORMA),
  formaAtivaId: texto(),
  liga: opcional(LIGA),
  cartaz: opcional(CARTAZ),
  /** Só no verbete de tipo sessão (F4). Campo opcional novo: o formato fica (`disco.ts`). */
  sessao: opcional(DADOS_DA_SESSAO),
  origem: opcional(ORIGEM),
  /**
   * Na Lixeira desde (data e hora, ISO), como o quadro (`QUADRO.lixeira`). O
   * arquivo continua no lugar, inteiro; as listas, a busca, as escolhas e o
   * pacote do jogador o deixam de fora até o mestre restaurar
   * (`lib/preparo/lixeira.ts`). Campo opcional novo: o formato fica.
   */
  lixeira: opcional(texto()),
  /**
   * O lugar de cima de verdade, quando ele está na Lixeira: enquanto isso, o
   * `paiId` aponta para o lugar vivo mais perto acima dele (ou some). Restaurar
   * o lugar de cima devolve o `paiId` e tira este campo (`lib/preparo/lixeira.ts`).
   * Campo opcional novo: o formato fica.
   */
  paiNaLixeira: opcional(texto()),
})

// ─── Ligações: ligacoes.json ─────────────────────────────────────────────────

export const LIGACAO = objeto({
  id: texto(),
  /** Id do verbete de onde a ligação sai. */
  de: texto(),
  /** Id do verbete aonde ela chega. */
  para: texto(),
  tipo: texto(),
  notas: texto(),
  segredo: booleano(),
  /** Ausente = criada no Prelúdio: a reimportação não toca. */
  origem: opcional(ORIGEM),
})

export const LIGACOES = objeto({
  formato: numero(),
  ligacoes: lista(LIGACAO),
})

// ─── Linha do tempo: tempo.json ──────────────────────────────────────────────

/** A ordem das eras é a ordem da lista (a de cada campanha, filtrada dela). */
export const ERA = objeto({
  id: texto(),
  nome: texto(),
  /**
   * A campanha dona da era (E3c: uma linha do tempo por campanha). Ausente =
   * era de antes: fica na linha "Sem campanha". Campo opcional novo: o formato fica.
   */
  campanhaId: opcional(texto()),
})

export const FAIXA = objeto({
  id: texto(),
  nome: texto(),
})

/** Era + ano, mês e dia opcionais, rótulo livre (resposta do mestre, 08/11). */
export const QUANDO = objeto({
  /** Id da era. */
  era: texto(),
  ano: numero(),
  mes: opcional(numero()),
  dia: opcional(numero()),
  rotulo: opcional(texto()),
})

export const EVENTO = objeto({
  id: texto(),
  titulo: texto(),
  quando: QUANDO,
  ate: opcional(QUANDO),
  /** Id da faixa. */
  faixa: opcional(texto()),
  /** Ids dos verbetes do evento. */
  verbetes: lista(texto()),
  resumo: texto(),
  segredo: booleano(),
  sessaoId: opcional(texto()),
  /**
   * A campanha do evento (E3c). Ausente = evento de antes: vale a campanha da
   * era, ou a da sessão de onde veio; sem nenhuma, "Sem campanha"
   * (`linhaDoTempo.ts`). Dentro de um ano, a ordem é a da lista. Campo opcional
   * novo: o formato fica.
   */
  campanhaId: opcional(texto()),
})

export const TEMPO = objeto({
  formato: numero(),
  eras: lista(ERA),
  faixas: lista(FAIXA),
  eventos: lista(EVENTO),
})

// ─── Quadro: quadros/<id>.json ───────────────────────────────────────────────

export const QUADRO = objeto({
  formato: numero(),
  nome: texto(),
  campanhaId: opcional(texto()),
  sessaoId: opcional(texto()),
  /** A foto do documento do tldraw, intacta: o tldraw tem esquema e migração próprios. */
  tldraw: qualquer(),
  origem: opcional(ORIGEM),
  /**
   * Na lixeira desde (data e hora, ISO). O quadro continua no lugar e com tudo
   * dentro; a lista e a sessão o deixam de fora até o mestre restaurar (F3c).
   * Campo opcional novo: o formato fica.
   */
  lixeira: opcional(texto()),
})

/** Uma versão do quadro: só o desenho. O resto é do quadro de agora. */
export const VERSAO_DO_QUADRO = objeto({
  formato: numero(),
  /** A foto do tldraw, como em `QUADRO`. */
  tldraw: qualquer(),
})

// ─── Atlas: atlas/<id>.json ──────────────────────────────────────────────────

export const MARCADOR = objeto({
  id: texto(),
  /** De 0 a 1, da esquerda para a direita da imagem. */
  x: numero(),
  /** De 0 a 1, de cima para baixo. */
  y: numero(),
  verbeteId: opcional(texto()),
  /** Mapa dentro de mapa: o atlas que este marcador abre. */
  atlasFilhoId: opcional(texto()),
  rotulo: texto(),
})

export const ATLAS = objeto({
  formato: numero(),
  /** `midia/<sha256>.<ext>`. */
  imagem: texto(),
  paiId: opcional(texto()),
  marcadores: lista(MARCADOR),
})

// ─── Revelado: revelado/<campanhaId>.json ────────────────────────────────────

export const ALVO_DA_REVELACAO = objeto({
  tipo: umDe('verbete', 'forma', 'secao', 'ligacao', 'evento', 'marcador', 'atlas', 'cartaz'),
  id: texto(),
  /**
   * Forma e seção: o verbete dono. O id de forma e o de seção só são únicos
   * dentro do verbete (o Grimório repete o id da versão entre personagens), e
   * revelar a forma de um não pode revelar a de outro (`revelado.ts`).
   */
  verbeteId: opcional(texto()),
  /** Seção: a forma dona. */
  formaId: opcional(texto()),
})

/** Tudo começa oculto: só o que tem revelação aqui chega ao jogador. */
export const REVELACAO = objeto({
  alvo: ALVO_DA_REVELACAO,
  para: PARA_QUEM,
  /** Quando foi revelado (ISO 8601). */
  quando: texto(),
  sessaoId: opcional(texto()),
  /**
   * O que foi revelado só em parte (28/12/2026). Na forma: vão o nome do verbete e o retrato dela, sem resumo, galeria nem
   * o nome da forma. No verbete: vai só o nome, e o item dele espera, para quem ainda não vê forma nenhuma. Ausente = inteiro.
   */
  so: opcional(umDe('nomeERetrato')),
  /**
   * Só no alvo `verbete` (28/12/2026): o nome já se lia no boneco do mapa quando a página nasceu dele, e ler não é receber
   * um cartão. O nome continua de quem o lia, e cartão nenhum nasce até o mestre mostrar uma forma. Campo opcional novo: o
   * formato fica, e a versão antiga, que não o conhece, trata o verbete como oculto.
   */
  semCartao: opcional(booleano()),
})

export const REVELADO = objeto({
  formato: numero(),
  revelacoes: lista(REVELACAO),
})

// ─── O que veio do Grimório e é só leitura no Prelúdio ───────────────────────
//
// O chat de IA, as posições da Teia do Grimório e a lixeira dele entram como
// vieram (plano §4, passo 4) e a reimportação troca inteiros. As posições da
// Teia DAQUI (`TEIA.posicoes`) são do Prelúdio, e a reimportação as mantém.

/** Um arquivo do cofre guardado como veio: o caminho dele no cofre e o JSON. */
export const ARQUIVO_COMO_VEIO = objeto({
  caminho: texto(),
  conteudo: qualquer(),
})

/** chats/<donoId>.json: o chat de IA da sessão, do caderno ou do quadro dono (pode haver mais de um com o mesmo dono). */
export const CHATS = objeto({
  formato: numero(),
  donoId: texto(),
  chats: lista(ARQUIVO_COMO_VEIO),
})

/** `{ x, y }` em fração da moldura, por escopo (`cofre` ou `campanha:<id>`) e id: o `layout-teia.json` com os ids do Prelúdio. */
function ehPosicoesDaTeia(bruto: unknown): bruto is Readonly<Record<string, Readonly<Record<string, { x: number; y: number }>>>> {
  if (!ehRegistro(bruto)) return false
  return Object.values(bruto).every(
    (escopo) =>
      ehRegistro(escopo) &&
      Object.values(escopo).every((posicao) => ehRegistro(posicao) && typeof posicao.x === 'number' && Number.isFinite(posicao.x) && typeof posicao.y === 'number' && Number.isFinite(posicao.y)),
  )
}

/** `{ x, y }` por id de verbete, em px da parede (o zero é o meio dela). */
function ehPosicoesNaParede(bruto: unknown): bruto is Readonly<Record<string, { readonly x: number; readonly y: number }>> {
  return ehRegistro(bruto) && ehPosicoesDaTeia({ parede: bruto })
}

/** teia.json: onde cada rosto fica na Teia do Prelúdio, e as posições que vieram da do Grimório. */
export const TEIA = objeto({
  formato: numero(),
  /** Ausente = a parede ainda não foi aberta. Campo opcional novo: o formato fica. */
  posicoes: opcional(intacto(ehPosicoesNaParede, 'as posições na parede (id → {x, y})')),
  porEscopo: intacto(ehPosicoesDaTeia, 'as posições da Teia (escopo → id → {x, y})'),
  origem: opcional(ORIGEM),
})

/** lixeira/do-grimorio/<id>.json: uma entrada da lixeira do Grimório (`.lixeira/<id>/`), com o que foi apagado. */
export const ENTRADA_DA_LIXEIRA = objeto({
  formato: numero(),
  id: texto(),
  arquivos: lista(ARQUIVO_COMO_VEIO),
  origem: opcional(ORIGEM),
})

/**
 * importacoes/vindos-do-grimorio.json: os ids que alguma importação aplicada
 * gravou. Veio do Grimório, está aqui e não está mais no Prelúdio = o mestre
 * apagou, e a reimportação não traz de volta (plano §4, passo 7).
 */
export const VINDOS_DO_GRIMORIO = objeto({
  formato: numero(),
  verbetes: lista(texto()),
  quadros: lista(texto()),
  ligacoes: lista(texto()),
  campanhas: lista(texto()),
})

// ─── Os tipos ────────────────────────────────────────────────────────────────

export type Chats = Valor<typeof CHATS>
export type Teia = Valor<typeof TEIA>
export type EntradaDaLixeiraNoPreludio = Valor<typeof ENTRADA_DA_LIXEIRA>
export type VindosDoGrimorio = Valor<typeof VINDOS_DO_GRIMORIO>
export type Campanha = Valor<typeof CAMPANHA>
export type PastaDeVerbetes = Valor<typeof PASTA_DE_VERBETES>
export type IndiceDoPreparo = Valor<typeof INDICE_DO_PREPARO>
export type TipoDeVerbete = Valor<typeof TIPO_DE_VERBETE>
export type Secao = Valor<typeof SECAO>
export type ImagemDaForma = Valor<typeof IMAGEM_DA_FORMA>
export type ItemDoAcervo = Valor<typeof ITEM_DO_ACERVO>
export type Forma = Valor<typeof FORMA>
export type LigaFicha = Valor<typeof LIGA_FICHA>
export type LigaCena = Valor<typeof LIGA_CENA>
export type ParaRevelar = Valor<typeof PARA_REVELAR>
export type Acontecimento = Valor<typeof ACONTECIMENTO>
export type DadosDaSessao = Valor<typeof DADOS_DA_SESSAO>
export type Origem = Valor<typeof ORIGEM>
export type Verbete = Valor<typeof VERBETE>
export type Ligacao = Valor<typeof LIGACAO>
export type Ligacoes = Valor<typeof LIGACOES>
export type Era = Valor<typeof ERA>
export type Quando = Valor<typeof QUANDO>
export type Evento = Valor<typeof EVENTO>
export type Tempo = Valor<typeof TEMPO>
export type Quadro = Valor<typeof QUADRO>
export type VersaoDoQuadro = Valor<typeof VERSAO_DO_QUADRO>
export type Atlas = Valor<typeof ATLAS>
export type CaixaDoFluxo = Valor<typeof CAIXA_DO_FLUXO>
export type SetaDoFluxo = Valor<typeof SETA_DO_FLUXO>
export type Fluxo = Valor<typeof FLUXO>
export type AlvoDaRevelacao = Valor<typeof ALVO_DA_REVELACAO>
export type Revelacao = Valor<typeof REVELACAO>
export type Revelado = Valor<typeof REVELADO>

// ─── Os arquivos ─────────────────────────────────────────────────────────────

/** Um tipo de arquivo de preparo/: o molde e o formato que esta versão do app escreve e entende por inteiro. */
export interface ArquivoDoPreparo<T extends { formato: number }> {
  readonly formato: number
  readonly molde: Molde<T>
}

export const ARQUIVO_DO_INDICE: ArquivoDoPreparo<IndiceDoPreparo> = { formato: 1, molde: INDICE_DO_PREPARO }
export const ARQUIVO_DO_VERBETE: ArquivoDoPreparo<Verbete> = { formato: 1, molde: VERBETE }
export const ARQUIVO_DAS_LIGACOES: ArquivoDoPreparo<Ligacoes> = { formato: 1, molde: LIGACOES }
export const ARQUIVO_DO_TEMPO: ArquivoDoPreparo<Tempo> = { formato: 1, molde: TEMPO }
export const ARQUIVO_DO_QUADRO: ArquivoDoPreparo<Quadro> = { formato: 1, molde: QUADRO }
export const ARQUIVO_DA_VERSAO: ArquivoDoPreparo<VersaoDoQuadro> = { formato: 1, molde: VERSAO_DO_QUADRO }
export const ARQUIVO_DO_ATLAS: ArquivoDoPreparo<Atlas> = { formato: 1, molde: ATLAS }
export const ARQUIVO_DO_REVELADO: ArquivoDoPreparo<Revelado> = { formato: 1, molde: REVELADO }
export const ARQUIVO_DOS_CHATS: ArquivoDoPreparo<Chats> = { formato: 1, molde: CHATS }
export const ARQUIVO_DA_TEIA: ArquivoDoPreparo<Teia> = { formato: 1, molde: TEIA }
export const ARQUIVO_DA_LIXEIRA: ArquivoDoPreparo<EntradaDaLixeiraNoPreludio> = { formato: 1, molde: ENTRADA_DA_LIXEIRA }
export const ARQUIVO_DOS_VINDOS: ArquivoDoPreparo<VindosDoGrimorio> = { formato: 1, molde: VINDOS_DO_GRIMORIO }
