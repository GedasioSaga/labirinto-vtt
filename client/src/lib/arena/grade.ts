import { lerAura, type AuraDaFicha } from '../auras'
import { CASAS_DO_CORPO_ACIMA, casasQueOJudgeTapa } from '../batalha/judge'
import type { Personagem } from '../personagem'
import { isTokenPhotoData } from '../tokenPhoto'
import type { Token } from '../../types/map'

/**
 * A GRADE DA ARENA DE TESTES, pura: o tamanho da casa, as grades, os lados com
 * a cor deles, onde cada ficha nasce (`tokensDaArena`), onde a ficha solta
 * encaixa e quando a casa está ocupada. Mora fora de `tipos.ts` para o site e
 * o Worker do Lobby (o treino e o duelo com a grade da Arena) poderem importar
 * sem puxar o contrato do app, que pega tipo de `.tsx` e do Pixi: o
 * `lib/nuvem/pureza.test.ts` reprova os dois no fecho, mesmo import só de tipo.
 *
 * Posições iniciais: o Lado A nas 2 colunas da esquerda, o Lado B nas 2 da
 * direita (em zigue-zague, centrados na altura), o boneco no centro-direita.
 *
 * Só importa arquivo puro: sem store, sem React, sem Pixi, sem DOM.
 */

/** Px do mundo por casa da grade da arena (o `gridSize` do desenho das fichas). */
export const CASA_DA_ARENA = 64

/** Colunas x linhas da grade da arena. */
export interface GradeDaArena {
  readonly colunas: number
  readonly linhas: number
}

export const GRADE_PEQUENA: GradeDaArena = { colunas: 12, linhas: 8 }
export const GRADE_MEDIA: GradeDaArena = { colunas: 16, linhas: 10 }

export type TamanhoDaGrade = 'pequena' | 'media'

export const GRADES_DA_ARENA: Readonly<Record<TamanhoDaGrade, GradeDaArena>> = { pequena: GRADE_PEQUENA, media: GRADE_MEDIA }

/** Prefixo do id do token gerado (`arena_tok_<n>`). */
export const PREFIXO_DO_TOKEN = 'arena_tok_'

export type LadoDaArena = 'a' | 'b'

/** As duas equipes virtuais da mesa da arena (o boneco entra na do Lado B). Cor no formato de `Equipe.cor`. */
export const EQUIPE_DO_LADO: Readonly<Record<LadoDaArena, { readonly id: string; readonly nome: string; readonly cor: string }>> = {
  a: { id: 'arena-a', nome: 'Lado A', cor: '#4a78c2' },
  b: { id: 'arena-b', nome: 'Lado B', cor: '#c2524a' },
}

const LADOS: readonly LadoDaArena[] = ['a', 'b']

/** Uma casa da grade: coluna e linha, a partir de 0. */
export interface CasaDaArena {
  col: number
  row: number
}

/** Um ponto em px do mundo. */
interface PontoNaArena {
  x: number
  y: number
}

/** O centro da casa em px do mundo (onde o token fica). */
export function centroDaCasaNaArena(casa: CasaDaArena): PontoNaArena {
  return { x: (casa.col + 0.5) * CASA_DA_ARENA, y: (casa.row + 0.5) * CASA_DA_ARENA }
}

/** Largura e altura da arena em px do mundo. */
export function limitesDaArena(grade: GradeDaArena): { largura: number; altura: number } {
  return { largura: grade.colunas * CASA_DA_ARENA, altura: grade.linhas * CASA_DA_ARENA }
}

/** A casa sob o ponto (px do mundo), sem prender na grade: fora dela dá coluna ou linha negativa ou além da última. */
export function casaSobOPonto(ponto: PontoNaArena): CasaDaArena {
  return { col: Math.floor(ponto.x / CASA_DA_ARENA), row: Math.floor(ponto.y / CASA_DA_ARENA) }
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor))
}

/** O centro da casa sob o ponto, preso dentro da grade: onde a ficha solta no palco encaixa. */
export function centroDaCasaSob(ponto: PontoNaArena, grade: GradeDaArena): PontoNaArena {
  const casa = casaSobOPonto(ponto)
  return centroDaCasaNaArena({
    col: limitar(casa.col, 0, Math.max(0, grade.colunas - 1)),
    row: limitar(casa.row, 0, Math.max(0, grade.linhas - 1)),
  })
}

/** Outra ficha (que não a `tokenId`) está na casa sob o ponto? Na arena não há parede nem terreno: só ficha ocupa casa. */
export function casaOcupadaNaArena(tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[], tokenId: string, ponto: PontoNaArena): boolean {
  const alvo = casaSobOPonto(ponto)
  return tokens.some((outro) => {
    if (outro.id === tokenId) return false
    const casa = casaSobOPonto(outro)
    return casa.col === alvo.col && casa.row === alvo.row
  })
}

/**
 * Quantas casas ACIMA da dos pés o corpo do Judge cobre. O corpo tem `ALTURA_DO_CORPO_EM_CASAS` (2,3) casas acima do
 * centro da casa dos pés (`pixi/judgeDoMapa.ts`, o `acertou`): o alto da cabeça fica 1,8 casa acima da borda de cima da
 * casa dele, então cobre a casa dos pés e as 2 de cima. Mora aqui (puro) e não lá (Pixi): o site e o Worker importam a grade.
 */
export const CASAS_DO_JUDGE_ACIMA = CASAS_DO_CORPO_ACIMA

/**
 * As casas que o Judge cobre de pé em `judge` (px do mundo): a dos pés e as `CASAS_DO_JUDGE_ACIMA` de cima, de cima
 * para baixo. L1 (docs/design/laboratorio-de-mecanicas/PLANO.md, decisão 13): ninguém nasce embaixo dele.
 */
export function casasDoJudge(judge: PontoNaArena): CasaDaArena[] {
  const pes = casaSobOPonto(judge)
  const casas: CasaDaArena[] = []
  for (let acima = CASAS_DO_JUDGE_ACIMA; acima >= 0; acima -= 1) casas.push({ col: pes.col, row: pes.row - acima })
  return casas
}

/**
 * Sobras da L1 (o print L1-03): A FAIXA DO NOME acima da cabeça do Judge. O nome da ficha sai embaixo do círculo dela,
 * e os chifres sobem até 0,2 casa da borda de cima do corpo e abrem para os lados: a ficha na linha logo acima da
 * cabeça, na coluna dele ou numa das duas do lado, ficava com o nome encostado nos chifres. As 3 casas dessa linha, da
 * esquerda para a direita (fora da grade, quando a cabeça está na linha 0 ou na borda).
 */
export function casasDoNomeAcimaDoJudge(judge: PontoNaArena): CasaDaArena[] {
  const pes = casaSobOPonto(judge)
  const row = pes.row - CASAS_DO_JUDGE_ACIMA - 1
  return [-1, 0, 1].map((lado) => ({ col: pes.col + lado, row }))
}

/**
 * O Judge tira a casa: o corpo, a capa, a faixa do nome acima da cabeça ou a fileira logo abaixo dos pés (L11: as
 * pílulas da ficha de lá sobem para a fileira dos pés) (`casasQueOJudgeTapa`). `null` = sem Judge na grade.
 */
function tiradaPeloJudge(casa: CasaDaArena, judge: PontoNaArena | null): boolean {
  return judge !== null && casasQueOJudgeTapa(casaSobOPonto(judge)).some((tirada) => tirada.col === casa.col && tirada.row === casa.row)
}

/**
 * R0 (auditor do bloco 6, print AGR-01): as fichas que o Judge de pé em `judge` tapa agora (a casa dela no corpo, na capa
 * ou na faixa do nome dele), na ordem de `tokens`. Vazio = ninguém embaixo dele. `null` = sem Judge na grade.
 */
export function fichasQueOJudgeTapa(judge: PontoNaArena | null, tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[]): string[] {
  return tokens.filter((token) => tiradaPeloJudge(casaSobOPonto(token), judge)).map((token) => token.id)
}

/**
 * O centro da casa livre mais perto de `origem` (px do mundo), para quem nasce
 * ao lado de alguém (o invocado ao lado do dono, o companion): os anéis em volta
 * da casa de origem, do mais perto ao mais longe, e em cada anel as casas em
 * linha reta antes das diagonais. Casa com ficha, no corpo do `judge` (L1: o
 * corpo dele tem 2,3 casas e tapava quem nascia ali) ou na faixa do nome acima
 * da cabeça dele (`casasDoNomeAcimaDoJudge`) não serve. `null` = nenhuma casa
 * livre na grade.
 */
export function casaLivrePertoDe(tokens: readonly Pick<Token, 'id' | 'x' | 'y'>[], origem: PontoNaArena, grade: GradeDaArena, judge: PontoNaArena | null = null): PontoNaArena | null {
  const centro = casaSobOPonto(origem)
  const alcance = Math.max(grade.colunas, grade.linhas)
  for (let raio = 1; raio <= alcance; raio += 1) {
    const anel: { casa: CasaDaArena; passos: number }[] = []
    for (let dRow = -raio; dRow <= raio; dRow += 1) {
      for (let dCol = -raio; dCol <= raio; dCol += 1) {
        if (Math.max(Math.abs(dRow), Math.abs(dCol)) !== raio) continue
        const casa = { col: centro.col + dCol, row: centro.row + dRow }
        if (casa.col < 0 || casa.row < 0 || casa.col >= grade.colunas || casa.row >= grade.linhas) continue
        anel.push({ casa, passos: Math.abs(dRow) + Math.abs(dCol) })
      }
    }
    anel.sort((a, b) => a.passos - b.passos)
    for (const { casa } of anel) {
      const ponto = centroDaCasaNaArena(casa)
      // Id vazio: nenhuma ficha fica de fora da conta (quem nasce ainda não está no palco).
      if (!casaOcupadaNaArena(tokens, '', ponto) && !tiradaPeloJudge(casa, judge)) return ponto
    }
  }
  return null
}

/** L2: as casas que a ficha cobre: o token de lado N tem o centro no meio do bloco N x N (o círculo do palco). */
export function casasDaFicha(token: Pick<Token, 'x' | 'y' | 'size'>): CasaDaArena[] {
  const lado = Math.max(1, Math.round(token.size))
  const col = Math.round(token.x / CASA_DA_ARENA - lado / 2)
  const row = Math.round(token.y / CASA_DA_ARENA - lado / 2)
  const casas: CasaDaArena[] = []
  for (let dRow = 0; dRow < lado; dRow += 1) for (let dCol = 0; dCol < lado; dCol += 1) casas.push({ col: col + dCol, row: row + dRow })
  return casas
}

/** L2: o centro do bloco de lado `lado` com o canto de cima à esquerda em `canto` (onde o token de lado N fica). */
export function centroDoBloco(canto: CasaDaArena, lado: number): PontoNaArena {
  return { x: (canto.col + lado / 2) * CASA_DA_ARENA, y: (canto.row + lado / 2) * CASA_DA_ARENA }
}

/**
 * L2 (laboratório de mecânicas §3.2, "Nascer"): o centro do bloco livre de lado `lado` (1, 2 ou 3) mais perto de
 * `origem`, para o invocado nascer colado no dono. O bloco inteiro fica dentro da grade, sem casa de outra ficha (pelo
 * tamanho dela, `casasDaFicha`), do corpo do Judge ou da faixa do nome acima da cabeça dele (sobras da L1: o nome do
 * invocado também encostaria nos chifres). Do anel mais perto ao mais longe (a distância da casa do dono à
 * casa do bloco mais perto dela) e, no mesmo anel, em linha reta antes da diagonal. `null` = nenhum bloco livre.
 */
export function blocoLivrePertoDe(tokens: readonly Pick<Token, 'x' | 'y' | 'size'>[], origem: PontoNaArena, lado: number, grade: GradeDaArena, judge: PontoNaArena | null = null): PontoNaArena | null {
  const n = Math.max(1, Math.trunc(lado))
  const dono = casaSobOPonto(origem)
  const ocupadas = new Set(tokens.flatMap((token) => casasDaFicha(token)).map((casa) => `${casa.col},${casa.row}`))
  const candidatos: { canto: CasaDaArena; anel: number; passos: number }[] = []
  for (let row = 0; row + n <= grade.linhas; row += 1) {
    for (let col = 0; col + n <= grade.colunas; col += 1) {
      const dCol = dono.col < col ? col - dono.col : dono.col > col + n - 1 ? dono.col - (col + n - 1) : 0
      const dRow = dono.row < row ? row - dono.row : dono.row > row + n - 1 ? dono.row - (row + n - 1) : 0
      candidatos.push({ canto: { col, row }, anel: Math.max(dCol, dRow), passos: dCol + dRow })
    }
  }
  candidatos.sort((a, b) => a.anel - b.anel || a.passos - b.passos)
  const livre = (canto: CasaDaArena): boolean => {
    for (let dRow = 0; dRow < n; dRow += 1) {
      for (let dCol = 0; dCol < n; dCol += 1) {
        const casa = { col: canto.col + dCol, row: canto.row + dRow }
        if (ocupadas.has(`${casa.col},${casa.row}`) || tiradaPeloJudge(casa, judge)) return false
      }
    }
    return true
  }
  const achado = candidatos.find((candidato) => livre(candidato.canto))
  return achado === undefined ? null : centroDoBloco(achado.canto, n)
}

/** As casas do lado, em zigue-zague nas 2 colunas da borda (a de dentro primeiro), centradas na altura. */
export function casasDoLado(quantas: number, lado: LadoDaArena, grade: GradeDaArena): CasaDaArena[] {
  const dentro = lado === 'a' ? Math.min(1, grade.colunas - 1) : Math.max(0, grade.colunas - 2)
  const fora = lado === 'a' ? 0 : grade.colunas - 1
  const linhas = Math.ceil(quantas / 2)
  const primeira = Math.max(0, Math.floor((grade.linhas - linhas) / 2))
  const casas: CasaDaArena[] = []
  for (let i = 0; i < quantas; i += 1) {
    casas.push({ col: i % 2 === 0 ? dentro : fora, row: Math.min(grade.linhas - 1, primeira + Math.floor(i / 2)) })
  }
  return casas
}

/** As casas da borda da grade, uma volta no sentido horário a partir da quina de cima à esquerda, sem repetir quina. */
function anelDaBorda(grade: GradeDaArena): CasaDaArena[] {
  const { colunas, linhas } = grade
  if (colunas < 1 || linhas < 1) return []
  const anel: CasaDaArena[] = []
  for (let col = 0; col < colunas; col += 1) anel.push({ col, row: 0 })
  for (let row = 1; row < linhas; row += 1) anel.push({ col: colunas - 1, row })
  if (linhas > 1) for (let col = colunas - 2; col >= 0; col -= 1) anel.push({ col, row: linhas - 1 })
  if (colunas > 1) for (let row = linhas - 2; row >= 1; row -= 1) anel.push({ col: 0, row })
  return anel
}

/**
 * As largadas de N lados pelo perímetro (Arena multijogador, plano de
 * 07/11/2026 §1: mais de 2 lados nascem pela borda da grade média): a borda
 * dividida em arcos iguais, um por lado, na ordem de `quantas`; as fichas de
 * cada lado lado a lado no meio do arco dele. Lado com mais fichas que o arco
 * recebe só as casas que cabem (quem chama confere; na grade média, 12 fichas
 * em até 12 lados sempre cabem).
 */
export function casasDoPerimetro(quantas: readonly number[], grade: GradeDaArena): CasaDaArena[][] {
  const anel = anelDaBorda(grade)
  if (quantas.length === 0) return []
  const arco = Math.floor(anel.length / quantas.length)
  return quantas.map((quantasNoLado, i) => {
    const cabem = Math.max(0, Math.min(Math.floor(quantasNoLado), arco))
    const inicio = i * arco + Math.floor((arco - cabem) / 2)
    return anel.slice(inicio, inicio + cabem)
  })
}

/** O boneco: no centro-direita (2 casas à direita do meio), na linha do meio. */
export function casaDoBoneco(grade: GradeDaArena): CasaDaArena {
  return { col: Math.min(grade.colunas - 1, Math.floor(grade.colunas / 2) + 2), row: Math.floor(grade.linhas / 2) }
}

/** Uma ficha que entra na grade: a cópia, de que lado ela é e a aura herdada do mapa (ausente = sem aura). */
export interface FichaNaGrade {
  personagem: Personagem
  lado: LadoDaArena | 'boneco'
  aura?: AuraDaFicha
}

/**
 * A AURA que a cópia herda do mapa (pedido do mestre, 14/11/2026: "Sim, herda
 * do mapa"): a do token da MESMA ficha (`origem`) na cena aberta, tipo e
 * interruptor. Ficha sem token na cena, ou token sem aura = `undefined`.
 */
export function auraDaFichaNaCena(tokens: readonly Pick<Token, 'characterId' | 'aura'>[], origem: string): AuraDaFicha | undefined {
  for (const token of tokens) {
    if (token.characterId !== origem) continue
    const aura = lerAura(token.aura)
    if (aura !== null) return aura
  }
  return undefined
}

/** Os tokens gerados e o lado de cada um. */
export interface TokensDaArena {
  tokens: Token[]
  ladoDe: Record<string, LadoDaArena | 'boneco'>
}

/**
 * Um token por ficha, nas posições iniciais: id `arena_tok_<n>`,
 * `characterId` = a cópia, a cor do lado (o boneco na cor do Lado B), a foto
 * embutida do retrato quando houver (o retrato de mídia fica de fora: o disco
 * com a cor do lado) e a aura herdada do mapa, quando a ficha trouxer uma.
 */
export function tokensDaArena(fichas: readonly FichaNaGrade[], grade: GradeDaArena): TokensDaArena {
  const doLado = (lado: LadoDaArena): FichaNaGrade[] => fichas.filter((ficha) => ficha.lado === lado)
  const casas = new Map<FichaNaGrade, CasaDaArena>()
  for (const lado of LADOS) {
    const lista = doLado(lado)
    const doLadoNaGrade = casasDoLado(lista.length, lado, grade)
    lista.forEach((ficha, i) => {
      const casa = doLadoNaGrade[i]
      if (casa !== undefined) casas.set(ficha, casa)
    })
  }
  const tokens: Token[] = []
  const ladoDe: Record<string, LadoDaArena | 'boneco'> = {}
  fichas.forEach((ficha, i) => {
    const casa = ficha.lado === 'boneco' ? casaDoBoneco(grade) : casas.get(ficha)
    if (casa === undefined) return
    const { x, y } = centroDaCasaNaArena(casa)
    const id = `${PREFIXO_DO_TOKEN}${i + 1}`
    const retrato = ficha.personagem.retrato
    tokens.push({
      id,
      characterId: ficha.personagem.id,
      name: ficha.personagem.nome,
      x,
      y,
      size: 1,
      image: null,
      imageData: isTokenPhotoData(retrato) ? retrato : null,
      color: EQUIPE_DO_LADO[ficha.lado === 'boneco' ? 'b' : ficha.lado].cor,
      ...(ficha.aura === undefined ? {} : { aura: { tipo: ficha.aura.tipo, ligada: ficha.aura.ligada } }),
    })
    ladoDe[id] = ficha.lado
  })
  return { tokens, ladoDe }
}
