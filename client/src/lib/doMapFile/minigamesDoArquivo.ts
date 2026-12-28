import { ehJogoDoRegistro, padraoDoJogo, type MinigamesPorJogo } from '../../minigames/registro'
import type { JogoDoMinigame, MinigameDoPino } from '../../minigames/tipos'
import { APOSTAS_MINIMAS, cassinoDaPeca, FORCA_CHEIA, MINIGAME_CASSINO_PADRAO, type MinigameCassino } from '../../minigames/cassino/tipos'
import { lerOpcoesDoBingo } from '../../regras/cassino/bingo/opcoes'
import { lerPartesDaFesta } from '../../regras/cassino/festa'
import { PECAS_DO_CASSINO } from '../../regras/cassino/maquinas'
import { NIVEIS_DO_CASSINO } from '../../regras/cassino/niveis'
import { lerOpcoesDoPachinko } from '../../regras/cassino/pachinko/opcoes'
import { DIFICULDADES_ALQUIMIA, MINIGAME_ALQUIMIA_PADRAO, receitasLidas, type MinigameAlquimia } from '../../minigames/alquimia/tipos'
import { lerPuzzleDoArquivo } from '../../puzzles/leitor'
import type { MinigamePuzzle } from '../../puzzles/tipos'
import {
  DIFICULDADES_DANCA,
  FALA_MAX_LENGTH,
  LETRAS_DANCA,
  MINIGAME_PADRAO,
  NPC_MAX_LENGTH,
  PREMIO_TEXTO_MAX_LENGTH,
  type ConsequenciaDanca,
  type DificuldadeDanca,
  type MinigameDanca,
  type MusicaDaDanca,
  type NotaDaDanca,
  type PremioDanca,
  type TrilhaDanca,
} from '../../minigames/danca/tipos'
import {
  DIFICULDADES_PESCA,
  ENTRADAS_PESCA,
  LAGO_MAX_LENGTH,
  LANCES_MAX,
  LANCES_MIN,
  MINIGAME_PESCA_PADRAO,
  PESCA_TEXTO_MAX_LENGTH,
  type DificuldadePesca,
  type MinigamePesca,
} from '../../minigames/pesca/tipos'
import {
  BARRACA_MAX_LENGTH,
  DIFICULDADES_TIRO,
  ENTRADAS_TIRO,
  MEDALHAS_TIRO,
  MINIGAME_TIRO_PADRAO,
  TENTATIVAS_MAX,
  TENTATIVAS_MIN,
  TIRO_TEXTO_MAX_LENGTH,
  type DificuldadeTiro,
  type MinigameTiro,
} from '../../minigames/tiro/tipos'
import {
  DIFICULDADES_FOGO,
  FLORESTA_MAX_LENGTH,
  FOGO_TEXTO_MAX_LENGTH,
  MINIGAME_FOGO_PADRAO,
  type DificuldadeFogo,
  type MinigameFogo,
} from '../../minigames/fogo/tipos'
import {
  BOLHA_TEXTO_MAX_LENGTH,
  CENARIOS_BOLHA,
  DIFICULDADES_BOLHA,
  MINIGAME_BOLHA_PADRAO,
  type DificuldadeBolha,
  type EntradaBolha,
  type MinigameBolha,
} from '../../minigames/bolha/tipos'
import {
  ALAVANCA_FALA_MAX_LENGTH,
  ALAVANCA_LUGAR_MAX_LENGTH,
  cenaDaAlavanca,
  DIFICULDADES_ALAVANCA,
  ENTRADAS_ALAVANCA,
  MINIGAME_ALAVANCA_PADRAO,
  tempoDaAlavanca,
  type MinigameAlavanca,
} from '../../minigames/alavanca/tipos'
import { campoDoArquivo, ehNumeroFinito, ehObjetoDoArquivo, textoDoArquivo, umDaLista } from './leituraDoArquivo'

/*
 * MINIGAMES do `map.json`, jogo a jogo (saíram de `lib/mapFile.ts` na Fase 3
 * da arrumação). O pino de minigame e o desafio passam pela mesma leitura.
 */

const PREMIOS_DANCA: readonly PremioDanca[] = ['item', 'pista', 'bonus', 'nada']
const CONSEQUENCIAS_DANCA: readonly ConsequenciaDanca[] = ['teste', 'barulho', 'espera', 'nada']
const PERMITIDAS_DANCA: readonly ('escolha' | DificuldadeDanca)[] = ['escolha', ...DIFICULDADES_DANCA]
const PERMITIDAS_PESCA: readonly ('escolha' | DificuldadePesca)[] = ['escolha', ...DIFICULDADES_PESCA]
const TRILHAS_DANCA: readonly TrilhaDanca[] = [0, 1, 2, 3]
const SUBDIVISOES_DANCA: readonly NotaDaDanca['sub'][] = [4, 8, 16]
/** A batida que abre o compasso: uma das quatro. */
const FASES_DO_COMPASSO: readonly number[] = [0, 1, 2, 3]
/**
 * Teto do nome da música importada. `tipos.ts` não tem um e o nome é do
 * arquivo do mestre: o corte só impede que um nome gigante estoure o painel.
 * A consequência usa o teto do prêmio, que é o texto irmão dela no painel.
 */
const NOME_DA_MUSICA_MAX_LENGTH = 80
/**
 * A música importada mora na mídia da mesa: `midia:<64 hex minúsculos>.<ext>`
 * de áudio. Mesma forma de `lib/midia.ts` (que hoje só conhece imagem): nada
 * de caminho, URL ou texto solto chega ao jogador como endereço de música.
 */
const FORMA_DA_MUSICA_NA_MIDIA = /^midia:[0-9a-f]{64}\.(mp3|ogg|wav|m4a)$/

/** Uma seta da coreografia; qualquer campo torto descarta a seta inteira. */
function lerNotaDaDanca(valor: unknown): NotaDaDanca | undefined {
  if (!ehObjetoDoArquivo(valor)) return undefined
  const t = campoDoArquivo(valor, 't')
  const len = campoDoArquivo(valor, 'len')
  const lane = umDaLista(TRILHAS_DANCA, campoDoArquivo(valor, 'lane'))
  const sub = umDaLista(SUBDIVISOES_DANCA, campoDoArquivo(valor, 'sub'))
  if (!ehNumeroFinito(t) || t < 0 || !ehNumeroFinito(len) || len < 0 || lane === undefined || sub === undefined) return undefined
  return { t, lane, len, sub }
}

/** A coreografia: lista obrigatória; a seta torta cai e as boas ficam. */
function lerCoreografia(valor: unknown): NotaDaDanca[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const notas: unknown[] = valor
  return notas.flatMap((nota) => {
    const lida = lerNotaDaDanca(nota)
    return lida === undefined ? [] : [lida]
  })
}

/**
 * A música do desafio. Qualquer peça torta da importada (mídia fora da forma,
 * ritmo que não é número, coreografia que não é lista) devolve a DEMO: na
 * dúvida o desafio continua jogável, com a faixa que todo aparelho sintetiza.
 */
function lerMusicaDaDanca(valor: unknown): MusicaDaDanca {
  const demo: MusicaDaDanca = { tipo: 'demo' }
  if (!ehObjetoDoArquivo(valor) || campoDoArquivo(valor, 'tipo') !== 'arquivo') return demo
  const midia = campoDoArquivo(valor, 'midia')
  const bpm = campoDoArquivo(valor, 'bpm')
  const primeiraBatida = campoDoArquivo(valor, 'primeiraBatida')
  const duracaoS = campoDoArquivo(valor, 'duracaoS')
  const fase4 = umDaLista(FASES_DO_COMPASSO, campoDoArquivo(valor, 'fase4'))
  const coreografias = campoDoArquivo(valor, 'coreografias')
  if (typeof midia !== 'string' || !FORMA_DA_MUSICA_NA_MIDIA.test(midia)) return demo
  if (!ehNumeroFinito(bpm) || bpm <= 0 || !ehNumeroFinito(primeiraBatida) || primeiraBatida < 0) return demo
  if (!ehNumeroFinito(duracaoS) || duracaoS <= 0 || fase4 === undefined || !ehObjetoDoArquivo(coreografias)) return demo
  const diversao = lerCoreografia(campoDoArquivo(coreografias, 'diversao'))
  const expert = lerCoreografia(campoDoArquivo(coreografias, 'expert'))
  if (diversao === undefined || expert === undefined) return demo
  return {
    tipo: 'arquivo',
    midia,
    nome: textoDoArquivo(campoDoArquivo(valor, 'nome'), NOME_DA_MUSICA_MAX_LENGTH, ''),
    bpm,
    primeiraBatida,
    fase4,
    duracaoS,
    coreografias: { diversao, expert },
  }
}

/**
 * MINIGAME do pino, como vem do disco. Campo a campo, como `readPinLock`: o
 * torto cai no valor padrão do jogo (`MINIGAME_PADRAO` na dança,
 * `MINIGAME_PESCA_PADRAO` na pesca) e o resto do desafio fica. Só volta
 * `undefined` (e o pino ganha o padrão inteiro) quando não há desafio nenhum
 * — não é objeto, ou o jogo não é um que este app conheça (versão futura).
 * Campo desconhecido não entra: o desafio é montado aqui, nunca copiado.
 */
export function lerMinigameDoArquivo(valor: unknown): MinigameDoPino | undefined {
  if (!ehObjetoDoArquivo(valor)) return undefined
  const jogo = campoDoArquivo(valor, 'jogo')
  return ehJogoDoRegistro(jogo) ? LEITORES_DO_ARQUIVO[jogo](valor) : undefined
}

/** Um leitor por jogo do registro (`minigames/registro.ts`): jogo novo sem leitor não compila. */
const LEITORES_DO_ARQUIVO: { readonly [J in JogoDoMinigame]: (valor: object) => MinigamesPorJogo[J] } = {
  danca: lerDancaDoArquivo,
  pesca: lerPescaDoArquivo,
  tiro: lerTiroDoArquivo,
  fogo: lerFogoDoArquivo,
  bolha: lerBolhaDoArquivo,
  alavanca: lerAlavancaDoArquivo,
  alquimia: lerAlquimiaDoArquivo,
  cassino: lerCassinoDoArquivo,
  puzzle: lerPuzzleDoDisco,
}

/**
 * A MESA DE ALQUIMIA do disco: a dificuldade fora da lista volta o padrão, o preparo só fica desligado com `false` escrito, e a
 * lista de receitas guarda só as que a tabela conhece (ausente = todas). Sem `livre` escrito, a mesa é a de "Só receitas".
 */
function lerAlquimiaDoArquivo(valor: object): MinigameAlquimia {
  const padrao = MINIGAME_ALQUIMIA_PADRAO
  const receitas = receitasLidas(campoDoArquivo(valor, 'receitas'))
  return {
    jogo: 'alquimia',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    dificuldade: umDaLista(DIFICULDADES_ALQUIMIA, campoDoArquivo(valor, 'dificuldade')) ?? padrao.dificuldade,
    jogarOPreparo: campoDoArquivo(valor, 'jogarOPreparo') !== false,
    ...(campoDoArquivo(valor, 'livre') === true ? { livre: true as const } : {}),
    ...(receitas === undefined ? {} : { receitas }),
  }
}

/** UMA PEÇA DO CASSINO do disco: a peça, o nível e a aposta fora da lista voltam o padrão; som, festa e as partes dela tortos voltam ao cheio. */
function lerCassinoDoArquivo(valor: object): MinigameCassino {
  const peca = umDaLista(PECAS_DO_CASSINO, campoDoArquivo(valor, 'peca')) ?? MINIGAME_CASSINO_PADRAO.peca
  const padrao = cassinoDaPeca(peca)
  const premioItemId = campoDoArquivo(valor, 'premioItemId')
  const partes = lerPartesDaFesta(campoDoArquivo(valor, 'partes'))
  const bingo = peca === 'bingo' ? lerOpcoesDoBingo(campoDoArquivo(valor, 'bingo')) : undefined
  const pachinko = peca === 'pachinko' ? lerOpcoesDoPachinko(campoDoArquivo(valor, 'pachinko')) : undefined
  const forca = (campo: 'som' | 'festa') => {
    const lida = campoDoArquivo(valor, campo)
    return typeof lida === 'number' && Number.isInteger(lida) && lida >= 0 && lida < FORCA_CHEIA ? { [campo]: lida } : {}
  }
  return {
    jogo: 'cassino',
    peca,
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    nivel: umDaLista(NIVEIS_DO_CASSINO, campoDoArquivo(valor, 'nivel')) ?? padrao.nivel,
    apostaMinima: APOSTAS_MINIMAS.find((aposta) => aposta === campoDoArquivo(valor, 'apostaMinima')) ?? padrao.apostaMinima,
    ...(typeof premioItemId === 'string' && premioItemId !== '' && premioItemId.length <= ID_DO_ITEM_MAX ? { premioItemId } : {}),
    ...forca('som'),
    ...forca('festa'),
    ...(partes === undefined ? {} : { partes }),
    ...(bingo === undefined ? {} : { bingo }),
    ...(pachinko === undefined ? {} : { pachinko }),
  }
}

/** O id de um item do Acervo: mais que isto é lixo no arquivo. */
const ID_DO_ITEM_MAX = 200

/**
 * O PUZZLE do disco, pela leitura dele (`puzzles/leitor.ts`): campo torto vira
 * o padrão do modelo, a mecânica de uma leva futura fica como veio. O `jogo`
 * já foi conferido em `lerMinigameDoArquivo`, então o leitor sempre devolve
 * um puzzle; o padrão é só a rede de segurança do tipo.
 */
function lerPuzzleDoDisco(valor: object): MinigamePuzzle {
  return lerPuzzleDoArquivo(valor) ?? padraoDoJogo('puzzle')
}

const PERMITIDAS_BOLHA: readonly ('escolha' | DificuldadeBolha)[] = ['escolha', ...DIFICULDADES_BOLHA]
const ENTRADAS_BOLHA: readonly EntradaBolha[] = ['mestre', 'pino']

/**
 * A BOLHA do disco, pelo caminho do fogo: textos aparados e cortados nos
 * tetos de `bolha/tipos.ts`; `cenario`, `entrada` e `permitida` fora da lista
 * voltam o padrão.
 */
function lerBolhaDoArquivo(valor: object): MinigameBolha {
  const padrao = MINIGAME_BOLHA_PADRAO
  return {
    jogo: 'bolha',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    cenario: umDaLista(CENARIOS_BOLHA, campoDoArquivo(valor, 'cenario')) ?? padrao.cenario,
    entrada: umDaLista(ENTRADAS_BOLHA, campoDoArquivo(valor, 'entrada')) ?? padrao.entrada,
    permitida: umDaLista(PERMITIDAS_BOLHA, campoDoArquivo(valor, 'permitida')) ?? padrao.permitida,
    premio: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'premio'), padrao.premio.texto, BOLHA_TEXTO_MAX_LENGTH) },
    consequencia: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'consequencia'), padrao.consequencia.texto, BOLHA_TEXTO_MAX_LENGTH) },
  }
}

/**
 * A ALAVANCA DA PONTE do disco: textos aparados e cortados nos tetos de
 * `alavanca/tipos.ts`; `entrada` e `dificuldade` fora da lista voltam o
 * padrão; o tempo fica entre 8 e 40 s, ou o padrão da dificuldade (`null`).
 * A cena que falta (mapa de antes das cenas) ou que não se conhece é a ponte.
 */
function lerAlavancaDoArquivo(valor: object): MinigameAlavanca {
  const padrao = MINIGAME_ALAVANCA_PADRAO
  return {
    jogo: 'alavanca',
    cena: cenaDaAlavanca(campoDoArquivo(valor, 'cena')),
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    lugar: textoDoArquivo(campoDoArquivo(valor, 'lugar'), ALAVANCA_LUGAR_MAX_LENGTH, padrao.lugar),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), ALAVANCA_FALA_MAX_LENGTH, padrao.fala),
    entrada: umDaLista(ENTRADAS_ALAVANCA, campoDoArquivo(valor, 'entrada')) ?? padrao.entrada,
    dificuldade: umDaLista(DIFICULDADES_ALAVANCA, campoDoArquivo(valor, 'dificuldade')) ?? padrao.dificuldade,
    tempo: tempoDaAlavanca(campoDoArquivo(valor, 'tempo')),
  }
}

const PERMITIDAS_FOGO: readonly ('escolha' | DificuldadeFogo)[] = ['escolha', ...DIFICULDADES_FOGO]

/**
 * O FOGO do disco, pelo caminho do tiro: textos aparados e cortados nos tetos
 * de `fogo/tipos.ts`; `permitida` fora da lista volta o padrão. A entrada é
 * sempre o mestre (jogo de equipe), venha o que vier no arquivo.
 */
function lerFogoDoArquivo(valor: object): MinigameFogo {
  const padrao = MINIGAME_FOGO_PADRAO
  return {
    jogo: 'fogo',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    floresta: textoDoArquivo(campoDoArquivo(valor, 'floresta'), FLORESTA_MAX_LENGTH, padrao.floresta),
    entrada: 'mestre',
    permitida: umDaLista(PERMITIDAS_FOGO, campoDoArquivo(valor, 'permitida')) ?? padrao.permitida,
    premio: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'premio'), padrao.premio.texto, FOGO_TEXTO_MAX_LENGTH) },
    consequencia: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'consequencia'), padrao.consequencia.texto, FOGO_TEXTO_MAX_LENGTH) },
  }
}

const PERMITIDAS_TIRO: readonly ('escolha' | DificuldadeTiro)[] = ['escolha', ...DIFICULDADES_TIRO]

/**
 * O TIRO do disco, pelo caminho da pesca: textos aparados e cortados nos
 * tetos de `tiro/tipos.ts`; `tentativas` fora de 1..5 vem para a ponta mais
 * perto (o quebrado, para o inteiro mais perto) e o que não é número volta o
 * padrão; `entrada`, `permitida` e `meta` fora da lista voltam o padrão.
 * Prêmio e consequência são só texto.
 */
function lerTiroDoArquivo(valor: object): MinigameTiro {
  const padrao = MINIGAME_TIRO_PADRAO
  const tentativas = campoDoArquivo(valor, 'tentativas')
  return {
    jogo: 'tiro',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    barraca: textoDoArquivo(campoDoArquivo(valor, 'barraca'), BARRACA_MAX_LENGTH, padrao.barraca),
    entrada: umDaLista(ENTRADAS_TIRO, campoDoArquivo(valor, 'entrada')) ?? padrao.entrada,
    tentativas: ehNumeroFinito(tentativas) ? Math.min(TENTATIVAS_MAX, Math.max(TENTATIVAS_MIN, Math.round(tentativas))) : padrao.tentativas,
    permitida: umDaLista(PERMITIDAS_TIRO, campoDoArquivo(valor, 'permitida')) ?? padrao.permitida,
    meta: umDaLista(MEDALHAS_TIRO, campoDoArquivo(valor, 'meta')) ?? padrao.meta,
    premio: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'premio'), padrao.premio.texto, TIRO_TEXTO_MAX_LENGTH) },
    consequencia: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'consequencia'), padrao.consequencia.texto, TIRO_TEXTO_MAX_LENGTH) },
  }
}

/**
 * A PESCA do disco. Textos aparados e cortados nos tetos de `pesca/tipos.ts`;
 * `lances` fora de 1..5 vem para a ponta mais perto (e o quebrado, para o
 * inteiro mais perto) — o mestre que gravou 9 queria muitos, não o padrão;
 * o que não é número volta o padrão. `entrada` e `permitida` fora da lista
 * voltam o padrão. Prêmio e consequência são só texto: um `tipo` que viesse
 * no arquivo não entra.
 */
function lerPescaDoArquivo(valor: object): MinigamePesca {
  const padrao = MINIGAME_PESCA_PADRAO
  return {
    jogo: 'pesca',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    lago: textoDoArquivo(campoDoArquivo(valor, 'lago'), LAGO_MAX_LENGTH, padrao.lago),
    entrada: umDaLista(ENTRADAS_PESCA, campoDoArquivo(valor, 'entrada')) ?? padrao.entrada,
    lances: lancesDoArquivo(campoDoArquivo(valor, 'lances'), padrao.lances),
    permitida: umDaLista(PERMITIDAS_PESCA, campoDoArquivo(valor, 'permitida')) ?? padrao.permitida,
    premio: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'premio'), padrao.premio.texto) },
    consequencia: { texto: textoDeObjetoDoArquivo(campoDoArquivo(valor, 'consequencia'), padrao.consequencia.texto) },
  }
}

/** Lances da pesca: número finito, arredondado e preso em `LANCES_MIN`..`LANCES_MAX`; o resto, o padrão. */
function lancesDoArquivo(valor: unknown, padrao: number): number {
  if (!ehNumeroFinito(valor)) return padrao
  return Math.min(LANCES_MAX, Math.max(LANCES_MIN, Math.round(valor)))
}

/** O `{ texto }` do prêmio e da consequência da pesca e do tiro: objeto que não é objeto, ou texto que não é texto, volta o padrão. */
function textoDeObjetoDoArquivo(valor: unknown, padrao: string, max = PESCA_TEXTO_MAX_LENGTH): string {
  if (!ehObjetoDoArquivo(valor)) return padrao
  return textoDoArquivo(campoDoArquivo(valor, 'texto'), max, padrao)
}

/** A DANÇA do disco, como sempre foi lida (mapa antigo abre igual). */
function lerDancaDoArquivo(valor: object): MinigameDanca {
  const padrao = MINIGAME_PADRAO
  const premio = campoDoArquivo(valor, 'premio')
  const consequencia = campoDoArquivo(valor, 'consequencia')
  return {
    jogo: 'danca',
    npc: textoDoArquivo(campoDoArquivo(valor, 'npc'), NPC_MAX_LENGTH, padrao.npc),
    fala: textoDoArquivo(campoDoArquivo(valor, 'fala'), FALA_MAX_LENGTH, padrao.fala),
    musica: lerMusicaDaDanca(campoDoArquivo(valor, 'musica')),
    permitida: umDaLista(PERMITIDAS_DANCA, campoDoArquivo(valor, 'permitida')) ?? padrao.permitida,
    notaMin: umDaLista(LETRAS_DANCA, campoDoArquivo(valor, 'notaMin')) ?? padrao.notaMin,
    premio: ehObjetoDoArquivo(premio)
      ? {
          tipo: umDaLista(PREMIOS_DANCA, campoDoArquivo(premio, 'tipo')) ?? padrao.premio.tipo,
          texto: textoDoArquivo(campoDoArquivo(premio, 'texto'), PREMIO_TEXTO_MAX_LENGTH, padrao.premio.texto),
        }
      : { ...padrao.premio },
    consequencia: ehObjetoDoArquivo(consequencia)
      ? {
          tipo: umDaLista(CONSEQUENCIAS_DANCA, campoDoArquivo(consequencia, 'tipo')) ?? padrao.consequencia.tipo,
          texto: textoDoArquivo(campoDoArquivo(consequencia, 'texto'), PREMIO_TEXTO_MAX_LENGTH, padrao.consequencia.texto),
        }
      : { ...padrao.consequencia },
  }
}
