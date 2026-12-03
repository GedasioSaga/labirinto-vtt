import type { Token } from '../../types/map'
import { casasQueOJudgeTapa, judgeInicial, type JudgeNaCena } from '../batalha/judge'
import type { Personagem } from '../personagem'
import { vezesValidas } from './copias'
import {
  CASA_DA_ARENA,
  CASAS_DO_JUDGE_ACIMA,
  casaOcupadaNaArena,
  casaSobOPonto,
  centroDaCasaNaArena,
  limitesDaArena,
  type CasaDaArena,
  type GradeDaArena,
  type LadoDaArena,
} from './grade'
import { FICHAS_POR_LADO_MAX, type EscolhaNaMontagem, type ModoDaArena, type MontagemDaArena, type QuemRecuperaNaRodada, type SessaoDaArena } from './tipos'

/**
 * A MONTAGEM DA ARENA (seção 4.3 do plano): as escolhas da página (quem entra
 * em cada lado, quantas vezes) e quando dá para começar. Onde cada ficha nasce
 * na grade mora em `grade.ts` (`tokensDaArena`).
 *
 * O Judge árbitro (modo "lados") nasce ao norte da 1ª ficha da ordem
 * (`judgeDoArbitro`); no modo "boneco" ele É o boneco.
 *
 * Puro: sem store.
 */

/** Montagem vazia: dois lados, grade pequena, o boneco que vier. */
export function montagemVazia(boneco: MontagemDaArena['boneco']): MontagemDaArena {
  return { modo: 'lados', escolhas: [], grade: 'pequena', boneco }
}

/** Quantas fichas o lado já tem (contando as repetidas). */
export function fichasNoLado(montagem: MontagemDaArena, lado: LadoDaArena): number {
  return montagem.escolhas.reduce((soma, escolha) => (escolha.lado === lado ? soma + vezesValidas(escolha.vezes) : soma), 0)
}

/**
 * A montagem com a ficha no lado e `vezes` cópias (já estava = troca as
 * vezes). Respeita `VEZES_MAX` e `FICHAS_POR_LADO_MAX`: sem lugar no lado,
 * volta a MESMA montagem.
 */
export function comEscolha(montagem: MontagemDaArena, personagemId: string, lado: LadoDaArena, vezes = 1): MontagemDaArena {
  const atual = montagem.escolhas.find((escolha) => escolha.personagemId === personagemId && escolha.lado === lado)
  const ocupadas = fichasNoLado(montagem, lado) - (atual === undefined ? 0 : vezesValidas(atual.vezes))
  const cabe = Math.min(vezesValidas(vezes), FICHAS_POR_LADO_MAX - ocupadas)
  if (cabe < 1 || (atual !== undefined && vezesValidas(atual.vezes) === cabe)) return montagem
  const escolhas =
    atual === undefined
      ? [...montagem.escolhas, { personagemId, lado, vezes: cabe }]
      : montagem.escolhas.map((escolha) => (escolha === atual ? { ...escolha, vezes: cabe } : escolha))
  return { ...montagem, escolhas }
}

/** A montagem sem a ficha naquele lado (todas as cópias). Não estava: a MESMA montagem. */
export function semEscolha(montagem: MontagemDaArena, personagemId: string, lado: LadoDaArena): MontagemDaArena {
  const escolhas = montagem.escolhas.filter((escolha) => !(escolha.personagemId === personagemId && escolha.lado === lado))
  return escolhas.length === montagem.escolhas.length ? montagem : { ...montagem, escolhas }
}

/**
 * P5 (pedido de 30/11/2026): a montagem com o "Recupera tudo no começo de cada rodada" de `quem` ligado ou desligado.
 * Uma ficha: a escolha dela naquele lado (todas as cópias); a escolha que não existe ou já está assim = a MESMA montagem.
 */
export function comRecuperacaoNaRodada(montagem: MontagemDaArena, quem: QuemRecuperaNaRodada, liga: boolean): MontagemDaArena {
  if (quem === 'todos') return (montagem.recuperaTodosACadaRodada === true) === liga ? montagem : { ...montagem, recuperaTodosACadaRodada: liga }
  const atual = montagem.escolhas.find((escolha) => escolha.personagemId === quem.personagemId && escolha.lado === quem.lado)
  if (atual === undefined || (atual.recuperaACadaRodada === true) === liga) return montagem
  return { ...montagem, escolhas: montagem.escolhas.map((escolha) => (escolha === atual ? { ...escolha, recuperaACadaRodada: liga } : escolha)) }
}

/**
 * A escolha da montagem de onde veio a ficha do palco: a cópia diz a ficha real (`origemDe`), o token diz o lado
 * (`ladoDe`). O boneco, o token sem ficha e a cópia que não veio de uma escolha daquele lado (companion, invocado): nenhuma.
 */
export function escolhaDoToken(sessao: Pick<SessaoDaArena, 'montagem' | 'tokens' | 'origemDe' | 'ladoDe'>, tokenId: string): EscolhaNaMontagem | undefined {
  const token = sessao.tokens.find((candidato) => candidato.id === tokenId)
  const lado = sessao.ladoDe[tokenId]
  const origem = token === undefined || token.characterId === null ? undefined : sessao.origemDe[token.characterId]
  if (origem === undefined || lado === undefined || lado === 'boneco') return undefined
  return sessao.montagem.escolhas.find((escolha) => escolha.personagemId === origem && escolha.lado === lado)
}

/** Dá para "Começar o teste"? Dois lados: 1 de cada; contra o boneco: 1 no Lado A. Conta só as fichas que ainda existem. */
export function montagemPronta(montagem: MontagemDaArena, fichas: readonly Pick<Personagem, 'id'>[]): boolean {
  const existe = new Set(fichas.map((ficha) => ficha.id))
  const temNoLado = (lado: LadoDaArena): boolean => montagem.escolhas.some((escolha) => escolha.lado === lado && existe.has(escolha.personagemId))
  return modoPronto(montagem.modo, temNoLado('a'), temNoLado('b'))
}

function modoPronto(modo: ModoDaArena, temA: boolean, temB: boolean): boolean {
  return modo === 'boneco' ? temA : temA && temB
}

/** Casas ao norte da 1ª ficha onde o árbitro nasce (o `CASAS_AO_NORTE` do `judgeInicial`). */
const NORTE_DO_ARBITRO = 2
/**
 * Ao sul, a 1ª casa em que o corpo (a dos pés e as 2 de cima) não tapa a ficha e os chifres não encostam no nome dela:
 * 4 abaixo, com a linha do nome livre entre os dois (sobras da L1, o print L1-03; com 3, os chifres tocavam o nome).
 */
const SUL_DO_ARBITRO = CASAS_DO_JUDGE_ACIMA + 2

/**
 * L11 ("Ficou da F1" (a)): a coluna de folga de cada lado do que o Judge árbitro tapa. O quadro da folha dele tem as 3 casas
 * de largura inteiras, e o nome e as pílulas (AGARRADO) da ficha na coluna logo depois passam um pouco da casa dela: na
 * jornada do agarrão, o Judge que saía da frente com o Goblin a 2 colunas ficava com o sprite encostado nas pílulas dele.
 */
const FOLGA_DO_ARBITRO = 1

/** As casas da folga: as das colunas do lado (`casasQueOJudgeTapa`) afastadas `FOLGA_DO_ARBITRO` para fora. */
function casasDaFolga(pes: CasaDaArena): CasaDaArena[] {
  return casasQueOJudgeTapa(pes)
    .filter((casa) => casa.col !== pes.col)
    .map((casa) => ({ col: casa.col + Math.sign(casa.col - pes.col) * FOLGA_DO_ARBITRO, row: casa.row }))
}

/**
 * O Judge de pé em `pes` cabe? Dentro da grade, a cabeça sem passar da borda de cima, nenhuma ficha no corpo e nenhuma
 * na faixa do nome acima da cabeça (`casasDoNomeAcimaDoJudge`: o nome dela encostaria nos chifres), nem na coluna de
 * folga de cada lado (`casasDaFolga`).
 */
function judgeCabe(pes: CasaDaArena, grade: GradeDaArena, tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[]): boolean {
  if (pes.col < 0 || pes.col >= grade.colunas || pes.row < CASAS_DO_JUDGE_ACIMA || pes.row >= grade.linhas) return false
  // R0: o corpo, a capa dos lados, a faixa do nome e a fileira abaixo dos pés (`casasQueOJudgeTapa`), não só a coluna dele.
  return ![...casasQueOJudgeTapa(pes), ...casasDaFolga(pes)].some((casa) => casaOcupadaNaArena(tokens, '', centroDaCasaNaArena(casa)))
}

/** A casa em que o Judge cabe mais perto de `origem` (no empate, a de cima, depois a da esquerda); `null` = nenhuma (a grade cheia). */
function casaMaisPertoEmQueCabe(origem: CasaDaArena, grade: GradeDaArena, tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[]): CasaDaArena | null {
  const todas: CasaDaArena[] = []
  for (let row = 0; row < grade.linhas; row += 1) for (let col = 0; col < grade.colunas; col += 1) todas.push({ col, row })
  const distancia = (casa: CasaDaArena) => Math.max(Math.abs(casa.col - origem.col), Math.abs(casa.row - origem.row))
  return todas.filter((pes) => judgeCabe(pes, grade, tokens)).sort((a, b) => distancia(a) - distancia(b) || a.row - b.row || a.col - b.col)[0] ?? null
}

/**
 * R0 (auditor do bloco 6, print AGR-01: o arrasto do agarrão levou as duas fichas para baixo do árbitro): o Judge
 * árbitro sai da frente quando alguém anda para o que ele tapa. Onde está ainda cabe: fica (o MESMO ponto). Senão, a
 * casa mais perto dele em que cabe; nenhuma (a grade cheia): fica onde está.
 */
export function judgeForaDoCaminho(judge: JudgeNaCena, grade: GradeDaArena, tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[]): JudgeNaCena {
  const pes = casaSobOPonto(judge)
  if (judgeCabe(pes, grade, tokens)) return judge
  const outra = casaMaisPertoEmQueCabe(pes, grade, tokens)
  return outra === null ? judge : centroDaCasaNaArena(outra)
}

/**
 * O Judge árbitro. Sem ficha: o centro da grade. Com a 1ª ficha da ordem: 2 casas ao norte dela; quando o norte
 * cairia nas linhas 0 e 1 (a cabeça, 2,3 casas acima, passava da borda de cima) ou o corpo tapava alguém, ao sul, 4
 * casas abaixo (o corpo fica entre ele e a ficha, sem tapá-la nem encostar os chifres no nome dela); sem nenhum dos
 * dois, a casa mais perto da ficha em que ele cabe (L1, decisão 13 do plano do laboratório: o corpo de 2,3 casas não
 * ocupa nem tapa casa de ninguém; sobras da L1: nem encosta no nome de quem está logo acima da cabeça). Nenhuma
 * casa serve (a grade cheia): 2 ao norte preso na grade, como antes. `tokens` ausente = como antes (sem conferir o corpo).
 */
export function judgeDoArbitro(primeiraFicha: { x: number; y: number } | null, grade: GradeDaArena, tokens?: readonly Pick<Token, 'id' | 'x' | 'y'>[]): JudgeNaCena {
  const centro = centroDaCasaNaArena({ col: Math.floor(grade.colunas / 2), row: Math.floor(grade.linhas / 2) })
  const comoAntes = judgeInicial(null, primeiraFicha, centro, CASA_DA_ARENA, limitesDaArena(grade))
  if (primeiraFicha === null || tokens === undefined) return comoAntes
  const ficha = casaSobOPonto(primeiraFicha)
  const preferidas: CasaDaArena[] = [
    { col: ficha.col, row: ficha.row - NORTE_DO_ARBITRO },
    { col: ficha.col, row: ficha.row + SUL_DO_ARBITRO },
  ]
  const preferida = preferidas.find((pes) => judgeCabe(pes, grade, tokens))
  if (preferida !== undefined) return centroDaCasaNaArena(preferida)
  // A grade inteira (12x8 ou 16x10): a casa em que o corpo cabe, da mais perto da ficha à mais longe; no empate, a de cima.
  const cabe = casaMaisPertoEmQueCabe(ficha, grade, tokens)
  return cabe === null ? comoAntes : centroDaCasaNaArena(cabe)
}
