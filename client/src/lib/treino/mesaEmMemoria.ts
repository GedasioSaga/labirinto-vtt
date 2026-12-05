import { casasDoLado, casasDoPerimetro, GRADE_MEDIA, GRADE_PEQUENA, type GradeDaArena, type TamanhoDaGrade } from '../arena/grade'
import type { MapaDoAlcance } from '../batalha/alcance/quemEntra'
import { DIRECOES, type Direcao } from '../batalha/area'
import type { Casa } from '../batalha/blocos'
import { caminhoDoDeslocamento, passoComAMuralha, type PassoDoDeslocamento } from '../batalha/deslocamento'
import type { Equipe } from '../batalha/equipes'
import { pecasDoCartao } from '../batalha/mecanica/leitura'
import { registrarCopiaDaFicha } from '../batalha/mecanicasAMao'
import type { DeslocamentoNaMesa, MesaDaBatalha, PedidoDeDeslocamento } from '../batalha/mesa'
import type { CondicaoPropria, Token } from '../../types/map'
import { fichaComOsCompanions } from '../caracteristicas/naBatalha'
import { gruposDeCompanion } from '../caracteristicas/tipos'
import { ehInvocadoTemporario, fichaSemHp } from '../livros/combate'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'

/**
 * A MESA EM MEMÓRIA DO TREINO (LOBBY v2, fatia T2 de
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2): a `MesaDaBatalha` da luta
 * de treino, com CÓPIAS das fichas (a liberada pelo mestre, a do jogador ou o
 * rascunho de build). A batalha do treino lê e grava só aqui; a ficha de
 * verdade nunca é tocada (lei: "treino nunca altera a ficha real").
 *
 * ID DETERMINÍSTICO POR VAGA (achado Tr8, "mesmo inimigo duas vezes", §11):
 * cada vaga é o lado e a posição nele (`a1`, `a2`, `b1`), e a cópia e o token
 * dela levam o id da vaga (`treino_a1`, `treino_tok_a1`). Assim o mesmo
 * inimigo duas vezes não colide, e a mesma escolha dá os mesmos ids: a luta
 * repetida com a mesma semente, a pausada em JSON e o duelo nos dois lados da
 * rede falam dos mesmos combatentes. (A arena do app usa `arena_<uuid>`,
 * `lib/arena/copias.ts`: lá ninguém precisa repetir a luta.)
 *
 * As equipes são as duas virtuais, "Lado A" e "Lado B"; trocar de equipe não
 * existe no treino, nem invocação (como a arena).
 *
 * A GRADE (fatia M1, pedido de 06/11: o treino e o duelo com a cara da Arena
 * de testes do app): a pequena da Arena, 12 x 8. Cada vaga nasce numa casa
 * determinística, como a Arena monta (`casasDoLado` de `lib/arena/grade.ts`):
 * o Lado A nas 2 colunas da esquerda, o B nas 2 da direita, em zigue-zague e
 * centrados na altura. A mesma escolha dá as mesmas casas.
 *
 * N LADOS (Arena multijogador, fatia F2 de
 * docs/planos/arena-multijogador-2026-11-07.md §1): a luta aceita até 12
 * lados, uma letra cada (`LadoDaLuta`, `a` a `l`); o treino e o duelo de hoje
 * são o atalho de 2 lados (`LadoDoTreino`, só `a` e `b`), com a grade, as casas
 * e as equipes de sempre. Com mais de 2 lados as fichas nascem pelo perímetro
 * (`casasDoPerimetro`); a luta v4 escolhe a grade média com mais de 2 lados ou
 * mais de 6 fichas (`tamanhoDaLuta`). Ids `a1`/`b1` seguem valendo.
 *
 * Puro: sem store, sem DOM, sem Tauri.
 */

/** Os lados da luta: até 12, uma letra cada. */
export type LadoDaLuta = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l'

export const LADOS_DA_LUTA: readonly LadoDaLuta[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']

/** Os dois lados do treino e do duelo: o atalho de 2 lados da luta. */
export type LadoDoTreino = 'a' | 'b'

export const LADOS_DO_TREINO: readonly LadoDoTreino[] = ['a', 'b']

/** Fichas num lado, contando as repetidas (o mesmo teto da arena, `FICHAS_POR_LADO_MAX`). */
export const VAGAS_POR_LADO_MAX = 6

/** Fichas numa luta, somando todos os lados (plano da Arena multijogador §2). */
export const FICHAS_DA_LUTA_MAX = 12

/** Fichas acima disso, ou mais de 2 lados, levam a luta v4 para a grade média. */
const FICHAS_NA_GRADE_PEQUENA_MAX = 6

const PREFIXO_DA_COPIA = 'treino_'
const PREFIXO_DO_TOKEN = 'treino_tok_'

/** Uma equipe virtual. Cor no formato de `Equipe.cor`. */
interface EquipeVirtual {
  readonly id: string
  readonly nome: string
  readonly cor: string
}

/** A equipe virtual de cada lado da luta: a e b são as de sempre; as outras cores ficam longe do azul e do vermelho delas. */
export const EQUIPE_DA_LUTA: Readonly<Record<LadoDaLuta, EquipeVirtual>> = {
  a: { id: 'treino-a', nome: 'Lado A', cor: '#4a78c2' },
  b: { id: 'treino-b', nome: 'Lado B', cor: '#c2524a' },
  c: { id: 'treino-c', nome: 'Lado C', cor: '#3f9a5b' },
  d: { id: 'treino-d', nome: 'Lado D', cor: '#c29a2e' },
  e: { id: 'treino-e', nome: 'Lado E', cor: '#8a5cc2' },
  f: { id: 'treino-f', nome: 'Lado F', cor: '#2e9fae' },
  g: { id: 'treino-g', nome: 'Lado G', cor: '#c2652e' },
  h: { id: 'treino-h', nome: 'Lado H', cor: '#c24f8f' },
  i: { id: 'treino-i', nome: 'Lado I', cor: '#6f8a2e' },
  j: { id: 'treino-j', nome: 'Lado J', cor: '#5a6f9e' },
  k: { id: 'treino-k', nome: 'Lado K', cor: '#9e6f4f' },
  l: { id: 'treino-l', nome: 'Lado L', cor: '#7a7a7a' },
}

/** As duas equipes virtuais do treino e do duelo. */
export const EQUIPE_DO_LADO: Readonly<Record<LadoDoTreino, EquipeVirtual>> = { a: EQUIPE_DA_LUTA.a, b: EQUIPE_DA_LUTA.b }

/** Uma ficha escolhida para um lado (a mesma ficha pode vir mais de uma vez). */
export interface EscolhaDaVaga<L extends LadoDaLuta = LadoDoTreino> {
  ficha: Personagem
  lado: L
  /** A conta que joga esta ficha (luta v4: no time, cada conta só joga a própria). Ausente no treino e no duelo. */
  contaId?: string
}

export interface VagaDaLuta<L extends LadoDaLuta = LadoDaLuta> {
  /** O lado e a posição nele, 1 em diante: `a1`, `a2`, `b1`. */
  id: string
  lado: L
  /** O id da cópia: `treino_<vaga>`. */
  personagemId: string
  /** O id do token da cópia: `treino_tok_<vaga>`. */
  tokenId: string
  /** O id da ficha de onde a cópia veio. */
  origem: string
  /**
   * Como o robô reage por esta vaga (fatia J): `'parado'` = nunca reage, todo
   * golpe entra cheio (o Judge com "Fica parado", como o boneco da Arena);
   * ausente = rola o d20 e fica com a melhor defesa que o dado liberar.
   */
  reage?: 'parado'
  /** A conta que joga a vaga (luta v4). Ausente = a vaga é do lado inteiro (o treino e o duelo). */
  contaId?: string
  /** A vaga saiu da luta (a conta sumiu 3 min ou saiu): fora da ordem e fora da conta de quem está de pé. */
  fora?: true
  /**
   * B8 do balanceador: a vaga é companion da ficha da vaga `companionDe` (`a1c1` é companion de `a1`). Nasce quando o
   * dono leva os companions, antes da 1ª vez, e o dano dela soma na linha do dono no balanço. Ausente = vaga de sempre.
   */
  companionDe?: string
}

/** A vaga do treino e do duelo: só os lados `a` e `b`. */
export type VagaDoTreino = VagaDaLuta<LadoDoTreino>

/** A grade do treino e do duelo: a pequena da Arena (12 colunas x 8 linhas). */
export const GRADE_DO_TREINO: GradeDaArena = GRADE_PEQUENA

/** Uma casa da grade do treino (coluna e linha, de 0). */
export type CasaDoTreino = Casa

/**
 * O token da vaga, no formato que `combatentesIniciais` e `incluirCombatente`
 * (`lib/batalha/turnos.ts`) leem, com a casa onde a vaga nasce na grade.
 */
export interface TokenDaVaga {
  id: string
  characterId: string
  name: string
  col: number
  row: number
}

/** Quem luta: as vagas e as cópias. Só dados: vai a JSON (a luta pausada) e volta por `criarMesaEmMemoria`. */
export interface LutadoresDaLuta<L extends LadoDaLuta = LadoDaLuta> {
  vagas: readonly VagaDaLuta<L>[]
  personagens: readonly Personagem[]
  /**
   * B8 do balanceador (`comOsCompanionsDasFichas`): as vagas dos companions que ainda não entraram, cada uma com a cópia
   * dela já em `personagens`. A mesa com a opção `companions` as põe na grade quando o dono os leva. Ausente = nenhum.
   */
  companions?: readonly VagaDaLuta<L>[]
}

/** Quem luta no treino e no duelo (2 lados). */
export type LutadoresDoTreino = LutadoresDaLuta<LadoDoTreino>

export type MontagemNosLados<L extends LadoDaLuta> =
  | { ok: true; lutadores: LutadoresDaLuta<L> }
  /** `vazio` = o lado não tem ninguém; `cheio` = passou de `VAGAS_POR_LADO_MAX`. */
  | { ok: false; motivo: 'vazio' | 'cheio'; lado: L }

export type MontagemDoTreino = MontagemNosLados<LadoDoTreino>

/** A montagem da luta v4: `poucosLados` = menos de 2 lados com ficha; `demais` = passou de `FICHAS_DA_LUTA_MAX`. */
export type MontagemDaLuta = MontagemNosLados<LadoDaLuta> | { ok: false; motivo: 'poucosLados' | 'demais' }

export interface MesaDaLuta<L extends LadoDaLuta = LadoDaLuta> extends MesaDaBatalha {
  /** As vagas, Lado A primeiro, na ordem da escolha. */
  vagas(): readonly VagaDaLuta<L>[]
  /** Um token por vaga, na ordem das vagas, com o nome da cópia. */
  tokens(): readonly TokenDaVaga[]
  /** As vagas e as cópias de AGORA (com o que a luta já mudou nelas), para gravar a luta pausada. */
  lutadores(): LutadoresDaLuta<L>
  /** A grade da luta (a do treino com 2 lados, a média com mais). */
  grade(): GradeDaArena
  /**
   * B7 do balanceador (a opção `mapa`): põe o token na casa (o andar do robô), FORA do registro da batalha (quem anda soma
   * o caminho na store). `false` = token que não está na mesa, casa fora da grade ou ocupada. Ausente = a mesa sem mapa.
   * B7b: quem anda vira para onde andou (`frenteDoPasso`); `virar` `false` = levado sem virar (o agarrado arrastado).
   * Bloco 18: `pisavel` = o ocupante que não tapa a casa (a opção `contornar`: quem caiu); ausente = todo ocupante tapa.
   */
  andar?(tokenId: string, para: CasaDoTreino, virar?: boolean, pisavel?: (ocupanteId: string) => boolean): boolean
}

/** B7: o mapa do alcance da luta de teste: a grade real, sem paredes (1 unidade = 1 casa, como `pontoDaCasaDoTreino`). */
export function mapaDaGrade(grade: GradeDaArena): MapaDoAlcance {
  return { segmentos: [], colunas: grade.colunas, linhas: grade.linhas, grade: 1 }
}

/** B7: a casa de cada token, pelo id (a luta gravada v2 leva isto para voltar com as fichas onde estavam). */
export type PosicoesDaLuta = Readonly<Record<string, CasaDoTreino>>

/** B7b: a frente de cada token, pelo id (a luta gravada v2 leva isto junto das casas; o "pelas costas" lê a frente). */
export type FrentesDaLuta = Readonly<Record<string, Direcao>>

/**
 * B7b (o "pelas costas" no treino, sobra da L4 SOS): para onde a ficha olha depois de ir de `de` para `para`: o eixo que
 * mais andou (empate: o da linha, leste ou oeste). `null` = não andou (a frente fica). Começando, a ficha olha para o meio
 * da grade, com a mesma conta (`frenteParaOMeio`).
 */
export function frenteDoPasso(de: CasaDoTreino, para: CasaDoTreino): Direcao | null {
  const col = para.col - de.col
  const row = para.row - de.row
  if (col === 0 && row === 0) return null
  if (Math.abs(col) >= Math.abs(row)) return col > 0 ? 'leste' : 'oeste'
  return row > 0 ? 'sul' : 'norte'
}

/** B7b: a frente de quem começa a luta na `casa`: para o meio da grade (os dois lados se olham); no meio exato, leste. */
export function frenteParaOMeio(casa: CasaDoTreino, grade: GradeDaArena): Direcao {
  return frenteDoPasso(casa, { col: (grade.colunas - 1) / 2, row: (grade.linhas - 1) / 2 }) ?? 'leste'
}

/** A mesa do treino e do duelo (2 lados). */
export type MesaEmMemoria = MesaDaLuta<LadoDoTreino>

/** O nome que ainda não está em `usados`: o da ficha, ou com número ("Marinheiro 2", "Marinheiro 3"). A montagem na grade do site numera com o mesmo. */
export function nomeLivre(nome: string, usados: ReadonlySet<string>): string {
  if (!usados.has(nome)) return nome
  let n = 2
  while (usados.has(`${nome} ${n}`)) n += 1
  return `${nome} ${n}`
}

/**
 * As vagas e as cópias da escolha: Lado A primeiro, depois o B, cada lado na
 * ordem em que as fichas foram escolhidas. A cópia é a ficha inteira (clone
 * fundo) com o id da vaga, o histórico zerado e o nome sem repetir entre todas
 * as cópias dos dois lados: o registro nunca fica com dois nomes iguais.
 * Lado sem ninguém ou acima de `VAGAS_POR_LADO_MAX` = recusa, com o lado.
 */
export function montarLutadores(escolhas: readonly EscolhaDaVaga[]): MontagemDoTreino {
  return montarNosLados(escolhas, LADOS_DO_TREINO)
}

/**
 * As vagas e as cópias da luta v4: cada lado que tem ficha, na ordem das
 * letras (`LADOS_DA_LUTA`), e em cada lado a ordem da escolha, com a conta de
 * cada ficha na vaga. Recusa: menos de 2 lados (`poucosLados`), mais de
 * `FICHAS_DA_LUTA_MAX` fichas (`demais`) ou um lado acima de
 * `VAGAS_POR_LADO_MAX` (`cheio`).
 */
export function montarLutadoresDaLuta(escolhas: readonly EscolhaDaVaga<LadoDaLuta>[]): MontagemDaLuta {
  const lados = LADOS_DA_LUTA.filter((lado) => escolhas.some((escolha) => escolha.lado === lado))
  if (lados.length < 2) return { ok: false, motivo: 'poucosLados' }
  if (escolhas.length > FICHAS_DA_LUTA_MAX) return { ok: false, motivo: 'demais' }
  return montarNosLados(escolhas, lados)
}

/**
 * Conserto das fichas F2 (fatia A, resposta da Saga: "FICA DE FORA E AVISA
 * ficha sem HP"): a primeira ficha da escolha com HP máximo 0
 * (`fichaSemHp`), com o lado e o nome, para quem cria a luta recusar e dizer
 * qual; `null` = todas lutam. Sem isto ela entraria na grade sem carta na
 * ordem (`combatentesIniciais` a pula), parada e calada.
 */
/**
 * G1 (L2, "Molde" na luta de teste): a montagem com os NPCs do bestiário que as peças de Invocação das fichas citam
 * (`molde.bestiario`), sem vaga: ninguém luta com eles, só o Colocar acha neles a ficha do molde (`moldeDaPendencia`).
 * O NPC que cita outro leva o outro junto; o que nenhuma peça cita fica de fora. Sem molde do bestiário = a mesma montagem.
 */
export function comOsMoldesDoBestiario<L extends LadoDaLuta>(lutadores: LutadoresDaLuta<L>, bestiario: readonly Personagem[]): LutadoresDaLuta<L> {
  const presentes = new Set(lutadores.personagens.map((personagem) => personagem.id))
  const extras: Personagem[] = []
  const aOlhar = [...lutadores.personagens]
  for (let ficha = aOlhar.pop(); ficha !== undefined; ficha = aOlhar.pop()) {
    for (const id of moldesDoBestiarioDa(ficha)) {
      const npc = bestiario.find((candidato) => candidato.id === id)
      if (npc === undefined || presentes.has(id)) continue
      presentes.add(id)
      extras.push(npc)
      aOlhar.push(npc)
    }
  }
  return extras.length === 0 ? lutadores : { ...lutadores, personagens: [...lutadores.personagens, ...extras] }
}

/**
 * B8 do balanceador ("Rei Lázaro (com companions)"): a montagem com os companions das fichas. Para cada vaga cuja ficha
 * tem grupo de companion (o dela, ou o do modelo: `fichaComOsCompanions`), cada ficha ligada que existe em `livro` ganha
 * a cópia dela (`treino_a1c1`, `treino_a1c2`... na ordem dos grupos, o nome sem repetir) e a vaga que espera
 * (`companions`, com `companionDe`); os grupos da cópia do dono passam a apontar para as cópias, com a última escolha
 * junto. Ficha sem companion, ou companion que não está no livro, fica como estava: sem companion = a mesma montagem.
 */
export function comOsCompanionsDasFichas<L extends LadoDaLuta>(lutadores: LutadoresDaLuta<L>, livro: readonly Personagem[]): LutadoresDaLuta<L> {
  const porId = new Map(livro.map((personagem) => [personagem.id, personagem]))
  const usados = new Set(lutadores.personagens.map((personagem) => personagem.nome))
  const novas: Personagem[] = []
  const esperando: VagaDaLuta<L>[] = []
  const donos = new Map<string, Personagem>()
  for (const vaga of lutadores.vagas) {
    const copia = lutadores.personagens.find((personagem) => personagem.id === vaga.personagemId)
    if (copia === undefined || vaga.companionDe !== undefined) continue
    const comGrupos = fichaComOsCompanions(copia, livro)
    const doCompanion = new Map<string, string>()
    for (const grupo of gruposDeCompanion(comGrupos.caracteristicas)) {
      for (const ligado of grupo.ligados) {
        const ficha = porId.get(ligado.personagemId)
        if (ficha === undefined || doCompanion.has(ligado.personagemId)) continue
        const id = `${vaga.id}c${doCompanion.size + 1}`
        const personagemId = `${PREFIXO_DA_COPIA}${id}`
        const nome = nomeLivre(ficha.nome, usados)
        usados.add(nome)
        doCompanion.set(ligado.personagemId, personagemId)
        novas.push({ ...structuredClone(ficha), id: personagemId, nome, historico: [] })
        esperando.push({ id, lado: vaga.lado, personagemId, tokenId: `${PREFIXO_DO_TOKEN}${id}`, origem: ficha.id, companionDe: vaga.id })
      }
    }
    if (doCompanion.size === 0) continue
    const trocar = (id: string): string => doCompanion.get(id) ?? id
    const caracteristicas = (comGrupos.caracteristicas ?? []).map((caracteristica) =>
      caracteristica.tipo !== 'companion'
        ? caracteristica
        : {
            ...caracteristica,
            ligados: caracteristica.ligados.map((ligado) => ({ ...ligado, personagemId: trocar(ligado.personagemId) })),
            ...(caracteristica.ultimaEscolha === undefined ? {} : { ultimaEscolha: caracteristica.ultimaEscolha.map(trocar) }),
          },
    )
    donos.set(copia.id, { ...comGrupos, caracteristicas })
  }
  if (esperando.length === 0) return lutadores
  return {
    ...lutadores,
    personagens: [...lutadores.personagens.map((personagem) => donos.get(personagem.id) ?? personagem), ...novas],
    companions: [...(lutadores.companions ?? []), ...esperando],
  }
}

/**
 * A casa livre mais perto do token do dono (anel a anel, de cima para baixo e da esquerda para a direita), na grade da
 * luta: onde o invocado (L2, o "Colocar" do robô) e o companion (B8) nascem, "colados" no dono. `null` = grade cheia.
 */
export function casaParaOInvocado(tokens: readonly TokenDaVaga[], donoTokenId: string, grade: GradeDaArena): CasaDoTreino | null {
  const dono = tokens.find((token) => token.id === donoTokenId)
  if (dono === undefined) return null
  const ocupadas = new Set(tokens.map((token) => `${token.col},${token.row}`))
  const raioMax = Math.max(grade.colunas, grade.linhas)
  for (let raio = 1; raio <= raioMax; raio += 1) {
    for (let dRow = -raio; dRow <= raio; dRow += 1) {
      for (let dCol = -raio; dCol <= raio; dCol += 1) {
        if (Math.max(Math.abs(dCol), Math.abs(dRow)) !== raio) continue
        const casa = { col: dono.col + dCol, row: dono.row + dRow }
        if (casa.col < 0 || casa.row < 0 || casa.col >= grade.colunas || casa.row >= grade.linhas || ocupadas.has(`${casa.col},${casa.row}`)) continue
        return casa
      }
    }
  }
  return null
}

/** Os ids dos NPCs que as peças de Invocação da ficha usam de molde (os cartões e subcartões de todas as abas). */
function moldesDoBestiarioDa(ficha: Personagem): string[] {
  const ids: string[] = []
  const olhar = (cartoes: readonly CartaoDaFicha[]): void => {
    for (const cartao of cartoes) {
      // Sem mecânica de peças (a de texto, a da tabela) não há molde: a lista vazia é o caso de sempre.
      for (const peca of pecasDoCartao(cartao)?.pecas ?? []) if (peca.tipo === 'invocacao' && peca.molde !== undefined && 'bestiario' in peca.molde) ids.push(peca.molde.bestiario)
      olhar(cartao.subcartoes)
    }
  }
  for (const cartoes of Object.values(ficha.abas)) olhar(cartoes)
  return ids
}

export function fichaSemHpNaEscolha<L extends LadoDaLuta>(escolhas: readonly EscolhaDaVaga<L>[], sistema: SistemaDeRpg | null): { lado: L; nome: string } | null {
  const achada = escolhas.find((escolha) => fichaSemHp(escolha.ficha, sistema))
  return achada === undefined ? null : { lado: achada.lado, nome: achada.ficha.nome }
}

/** A montagem nos `lados` pedidos, nesta ordem: cada um com alguém e até `VAGAS_POR_LADO_MAX`. Escolha de outro lado fica de fora. */
function montarNosLados<L extends LadoDaLuta>(escolhas: readonly EscolhaDaVaga<L>[], lados: readonly L[]): MontagemNosLados<L> {
  for (const lado of lados) {
    const noLado = escolhas.filter((escolha) => escolha.lado === lado).length
    if (noLado === 0) return { ok: false, motivo: 'vazio', lado }
    if (noLado > VAGAS_POR_LADO_MAX) return { ok: false, motivo: 'cheio', lado }
  }
  const vagas: VagaDaLuta<L>[] = []
  const personagens: Personagem[] = []
  const usados = new Set<string>()
  for (const lado of lados) {
    let posicao = 0
    for (const { ficha, lado: ladoDaEscolha, contaId } of escolhas) {
      if (ladoDaEscolha !== lado) continue
      posicao += 1
      const id = `${lado}${posicao}`
      const personagemId = `${PREFIXO_DA_COPIA}${id}`
      const nome = nomeLivre(ficha.nome, usados)
      usados.add(nome)
      const vaga: VagaDaLuta<L> = { id, lado, personagemId, tokenId: `${PREFIXO_DO_TOKEN}${id}`, origem: ficha.id }
      // Só a luta v4 diz a conta: as vagas do treino e do duelo saem iguais às de antes (o JSON gravado não muda).
      if (contaId !== undefined) vaga.contaId = contaId
      vagas.push(vaga)
      personagens.push({ ...structuredClone(ficha), id: personagemId, nome, historico: [] })
    }
  }
  return { ok: true, lutadores: { vagas, personagens } }
}

/** Os lados que têm vaga, na ordem das letras. */
export function ladosDasVagas(vagas: readonly VagaDaLuta[]): LadoDaLuta[] {
  return LADOS_DA_LUTA.filter((lado) => vagas.some((vaga) => vaga.lado === lado))
}

/** Só os lados `a` e `b` (o treino e o duelo de hoje, ou a luta v4 de 2 lados): as casas e as equipes de sempre. */
export function soOsDoisLados(vagas: readonly VagaDaLuta[]): boolean {
  return vagas.every((vaga) => vaga.lado === 'a' || vaga.lado === 'b')
}

/** A grade da luta v4: a média com mais de 2 lados ou mais de 6 fichas; senão a pequena do treino (o duelo de hoje). */
export function tamanhoDaLuta(vagas: readonly VagaDaLuta[]): TamanhoDaGrade {
  return ladosDasVagas(vagas).length > 2 || vagas.length > FICHAS_NA_GRADE_PEQUENA_MAX ? 'media' : 'pequena'
}

/**
 * A casa onde cada vaga nasce, pelo id do token. Só os lados `a` e `b`: cada
 * lado em `casasDoLado` da Arena, na ordem das vagas dele (`VAGAS_POR_LADO_MAX`
 * = 6 cabe em 2 colunas x 3 linhas). Mais lados: pelo perímetro
 * (`casasDoPerimetro`), um arco por lado na ordem das letras. Vaga que não cabe
 * fica sem casa (`criarMesaEmMemoria` recusa).
 */
export function casasIniciais(vagas: readonly VagaDaLuta[], grade: GradeDaArena = GRADE_DO_TREINO): ReadonlyMap<string, CasaDoTreino> {
  const casas = new Map<string, CasaDoTreino>()
  const porLado = (doLado: readonly VagaDaLuta[], naGrade: readonly CasaDoTreino[]): void => {
    doLado.forEach((vaga, i) => {
      const casa = naGrade[i]
      if (casa !== undefined) casas.set(vaga.tokenId, casa)
    })
  }
  if (soOsDoisLados(vagas)) {
    for (const lado of LADOS_DO_TREINO) {
      const doLado = vagas.filter((vaga) => vaga.lado === lado)
      porLado(doLado, casasDoLado(doLado.length, lado, grade))
    }
    return casas
  }
  const lados = ladosDasVagas(vagas)
  const doLado = lados.map((lado) => vagas.filter((vaga) => vaga.lado === lado))
  const arcos = casasDoPerimetro(doLado.map((lista) => lista.length), grade)
  doLado.forEach((lista, i) => porLado(lista, arcos[i] ?? []))
  return casas
}

/** As equipes virtuais com as cópias de cada lado: as duas de sempre no treino e no duelo; na luta de mais lados, uma por lado que tem vaga. O robô (`robo.ts`) lê as mesmas para o alvo. */
export function equipesDasVagas(vagas: readonly VagaDaLuta[]): Equipe[] {
  const lados: readonly LadoDaLuta[] = soOsDoisLados(vagas) ? LADOS_DO_TREINO : ladosDasVagas(vagas)
  return lados.map((lado) => ({
    ...EQUIPE_DA_LUTA[lado],
    membros: vagas.filter((vaga) => vaga.lado === lado).map((vaga) => vaga.personagemId),
  }))
}

/**
 * A mesa da luta, sobre os lutadores (de `montarLutadores` ou de uma luta
 * pausada) e o sistema do livro. `personagens()` devolve a mesma lista até a
 * batalha ajustar alguém; o ajuste troca a lista inteira (a de antes fica como
 * estava). Vaga sem a cópia dela (luta gravada torta) = `RangeError`: a luta
 * não começa pela metade. `grade` ausente: a do treino com 2 lados (a de
 * sempre), a média com mais.
 *
 * R6 (unificação do combate, 10/11/2026): cada mesa diz à batalha de qual
 * ficha cada cópia veio (`registrarCopiaDaFicha`), para a mecânica presa à
 * ficha (`ficha:<id>`: a esquiva da Ryoko, a arma do Siegfried) valer na
 * cópia. É AQUI, e não só ao criar a cópia, porque o id da cópia se repete
 * de luta em luta (`copia-a1`...) e o registro é do módulo: cada jogada monta
 * a mesa dela e regrava a origem antes de a regra ler (a jogada é síncrona),
 * e a luta que volta do servidor reiniciado também. Por isso ninguém chama
 * `esquecerCopiaDaFicha`: os ids são poucos e fixos, o registro não cresce.
 */
export function criarMesaEmMemoria<L extends LadoDaLuta>(
  sistema: SistemaDeRpg | null,
  lutadores: LutadoresDaLuta<L>,
  grade?: GradeDaArena,
  comInvocados = false,
  /**
   * B4 do balanceador: o catálogo do mestre (as condições criadas), só de leitura, pelo `catalogoDeCondicoes` da mesa
   * (o contrato da Arena, L1). Nunca `condicoesCriadas`: aquela liga o "guarda a condição na ficha", e o treino não
   * deixa marca. Ausente = a condição criada vale só pelo nome.
   */
  catalogo?: readonly CondicaoPropria[],
  /**
   * B7 do balanceador (a opção `mapa`): ausente = a mesa sem mapa (ninguém sabe onde ninguém está, como antes). Presente, a
   * mesa diz a casa de cada ficha (`posicaoDoToken`), o mapa do alcance (a grade, sem paredes) e move pelo empurrão, pelo
   * deslocamento e pelo andar do robô; `posicoes` (a luta gravada v2) põe cada token onde estava, os outros nas casas iniciais.
   * L7h do laboratório (fila nº 14e (b)): `metal` = as casas de um objeto Metálico (a grade de ferro), para o "há metal ali?"
   * (`casasDeMetal`); ausente ou vazia = só as fichas contam, como antes.
   */
  comMapa?: { posicoes?: PosicoesDaLuta; frentes?: FrentesDaLuta; metal?: readonly CasaDoTreino[] },
  /**
   * B8 do balanceador (a opção `companions`): a mesa põe os companions na grade (`porCompanionsAoLado`) quando o dono os
   * leva; a batalha então pergunta quem vai no Iniciar. Desligada (o padrão): a mesa sem companion, como antes.
   */
  comCompanions = false,
): MesaDaLuta<L> {
  let vagas = lutadores.vagas
  let esperando = lutadores.companions ?? []
  for (const vaga of [...vagas, ...esperando]) registrarCopiaDaFicha(vaga.personagemId, vaga.origem)
  const porId = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  const daGrade = grade ?? (soOsDoisLados(vagas) ? GRADE_DO_TREINO : GRADE_MEDIA)
  const casas = casasIniciais(vagas, daGrade)
  let tokens: readonly TokenDaVaga[] = vagas.map((vaga) => {
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) throw new RangeError(`vaga ${vaga.id} do treino sem a cópia ${vaga.personagemId}`)
    const casa = comMapa?.posicoes?.[vaga.tokenId] ?? casas.get(vaga.tokenId)
    if (casa === undefined) throw new RangeError(`vaga ${vaga.id} do treino sem casa na grade`)
    return { id: vaga.tokenId, characterId: vaga.personagemId, name: copia.nome, col: casa.col, row: casa.row }
  })
  const equipes = equipesDasVagas(vagas)
  let personagens = lutadores.personagens

  // B7: o mapa da mesa. Toda ficha (de pé ou caída, invocado inclusive) ocupa a casa dela, como na Arena (`findOccupant`).
  const naGrade = (casa: CasaDoTreino): boolean => Number.isSafeInteger(casa.col) && Number.isSafeInteger(casa.row) && casa.col >= 0 && casa.row >= 0 && casa.col < daGrade.colunas && casa.row < daGrade.linhas
  const ocupante = (casa: CasaDoTreino, menos: string): TokenDaVaga | undefined => tokens.find((token) => token.id !== menos && token.col === casa.col && token.row === casa.row)
  const porEm = (tokenId: string, casa: CasaDoTreino): void => {
    tokens = tokens.map((token) => (token.id === tokenId ? { ...token, col: casa.col, row: casa.row } : token))
  }
  // B7b: a frente de cada ficha. Só o andar a vira (para onde andou); o empurrão e o deslocamento não (a ficha é levada).
  // A frente gravada vem de JSON: a que não é um dos 4 lados vira a de começo.
  const frenteGravada = (tokenId: string): Direcao | undefined => DIRECOES.find((lado) => lado === comMapa?.frentes?.[tokenId])
  const frentes = new Map<string, Direcao>(tokens.map((token) => [token.id, frenteGravada(token.id) ?? frenteParaOMeio(token, daGrade)]))
  const deslocar = (tokenId: string, pedido: PedidoDeDeslocamento): DeslocamentoNaMesa | null => {
    const movido = tokens.find((token) => token.id === tokenId)
    if (movido === undefined) return null
    let referencia: CasaDoTreino
    let referenciaId: string | null = null
    if (typeof pedido.de === 'string') {
      const deQuem = tokens.find((token) => token.id === pedido.de)
      if (deQuem === undefined) return null
      referencia = { col: deQuem.col, row: deQuem.row }
      referenciaId = deQuem.id
    } else referencia = pedido.de
    // O caminho único do empurrão, do puxão e do "leva quem usa" (`caminhoDoDeslocamento`), como `deslocarNaArena`.
    const passo = (_de: CasaDoTreino, para: CasaDoTreino): PassoDoDeslocamento => {
      if (!naGrade(para)) return 'borda'
      const outro = ocupante(para, tokenId)
      if (outro === undefined) return 'livre'
      return outro.id === referenciaId ? 'colado' : { ficha: outro.id }
    }
    const caminho = caminhoDoDeslocamento(referencia, { col: movido.col, row: movido.row }, pedido.casas, pedido.rumo, passoComAMuralha(passo, pedido.muralha))
    const de = pontoDaCasaDoTreino(movido)
    const ultima = caminho.casas[caminho.casas.length - 1]
    if (ultima === undefined) return { de, para: de, casas: 0, parou: caminho.parou }
    porEm(tokenId, ultima)
    return { de, para: pontoDaCasaDoTreino(ultima), casas: caminho.casas.length, parou: caminho.parou }
  }
  // L7h: a grade de ferro, só as casas dentro da grade (a gravada torta não põe metal fora dela).
  const metalDaGrade: readonly CasaDoTreino[] = (comMapa?.metal ?? []).filter(naGrade).map((casa) => ({ col: casa.col, row: casa.row }))
  const doMapa: Partial<MesaDaLuta<L>> = comMapa === undefined
    ? {}
    : {
        posicaoDoToken: (_sceneKey, tokenId) => {
          const token = tokens.find((candidato) => candidato.id === tokenId)
          return token === undefined ? null : { casa: { col: token.col, row: token.row }, direcao: frentes.get(token.id) ?? null }
        },
        mapaDoAlcance: () => mapaDaGrade(daGrade),
        ...(comMapa.metal === undefined || comMapa.metal.length === 0 ? {} : { casasDeMetal: () => metalDaGrade }),
        deslocarToken: (_sceneKey, tokenId, pedido) => deslocar(tokenId, pedido),
        empurrarToken: (_sceneKey, tokenId, deQuemTokenId, casas) => {
          const feito = deslocar(tokenId, { de: deQuemTokenId, rumo: 'longe', casas })
          return feito === null ? null : { de: feito.de, para: feito.para, casas: feito.casas }
        },
        voltarEmpurrao: (_sceneKey, tokenId, empurrao) => {
          const token = tokens.find((candidato) => candidato.id === tokenId)
          const para = casaDoPontoDoTreino(empurrao.para)
          const de = casaDoPontoDoTreino(empurrao.de)
          // Quem se mexeu depois fica onde está (como na Arena); a casa de antes ocupada também segura.
          if (token === undefined || token.col !== para.col || token.row !== para.row || ocupante(de, tokenId) !== undefined) return false
          porEm(tokenId, de)
          return true
        },
        andar: (tokenId, para, virar = true, pisavel) => {
          const token = tokens.find((candidato) => candidato.id === tokenId)
          // Bloco 18 (opção `contornar` do robô): `pisavel` = o ocupante que não tapa a casa (quem caiu); todos os da casa precisam ser.
          const tapada = pisavel === undefined ? ocupante(para, tokenId) !== undefined : tokens.some((outro) => outro.id !== tokenId && outro.col === para.col && outro.row === para.row && !pisavel(outro.id))
          if (!naGrade(para) || tapada || token === undefined) return false
          const frente = virar ? frenteDoPasso(token, para) : null
          if (frente !== null) frentes.set(tokenId, frente)
          porEm(tokenId, para)
          return true
        },
      }

  const mesa: MesaDaLuta<L> = {
    ...doMapa,
    personagens: () => personagens,
    sistema: () => sistema,
    equipes: () => equipes,
    ajustarPersonagem: (personagemId, ajustar) => {
      const atual = personagens.find((personagem) => personagem.id === personagemId)
      if (atual === undefined) return false
      const novo = ajustar(atual)
      if (novo !== atual) personagens = personagens.map((personagem) => (personagem.id === personagemId ? novo : personagem))
      return true
    },
    trocarEquipe: () => false,
    vagas: () => vagas,
    tokens: () => tokens,
    lutadores: () => (esperando.length === 0 ? { vagas, personagens } : { vagas, personagens, companions: esperando }),
    grade: () => daGrade,
    ...(catalogo === undefined ? {} : { catalogoDeCondicoes: () => catalogo }),
  }

  // B8 do balanceador: o companion que o dono leva vira vaga (a que esperava, `a1c1`) na casa livre mais perto dele, como
  // o `porCompanionsAoLado` da Arena (L1). A ficha que já tem token na luta usa o dela (`criado: false`). Sem casa livre,
  // ou dono fora da mesa = `null`, e nada fica.
  const comOsCompanions: Pick<MesaDaBatalha, 'porCompanionsAoLado'> = !comCompanions
    ? {}
    : {
        porCompanionsAoLado: (_sceneKey, donoTokenId, quem) => {
          if (!tokens.some((token) => token.id === donoTokenId)) return null
          let novosTokens = tokens
          let novasVagas = vagas
          let aindaEsperando = esperando
          const postos: { personagemId: string; tokenId: string; criado: boolean }[] = []
          for (const { personagemId } of quem) {
            const ja = novosTokens.find((token) => token.characterId === personagemId)
            if (ja !== undefined) {
              postos.push({ personagemId, tokenId: ja.id, criado: false })
              continue
            }
            const vaga = aindaEsperando.find((candidata) => candidata.personagemId === personagemId)
            const copia = personagens.find((personagem) => personagem.id === personagemId)
            const casa = casaParaOInvocado(novosTokens, donoTokenId, daGrade)
            if (vaga === undefined || copia === undefined || casa === null) return null
            novosTokens = [...novosTokens, { id: vaga.tokenId, characterId: personagemId, name: copia.nome, col: casa.col, row: casa.row }]
            frentes.set(vaga.tokenId, frenteParaOMeio(casa, daGrade))
            novasVagas = [...novasVagas, vaga]
            aindaEsperando = aindaEsperando.filter((candidata) => candidata !== vaga)
            postos.push({ personagemId, tokenId: vaga.tokenId, criado: true })
          }
          tokens = novosTokens
          vagas = novasVagas
          esperando = aindaEsperando
          return postos
        },
      }
  if (!comInvocados) return { ...mesa, ...comOsCompanions }

  // L2 parte 2 (laboratório §3.3, Balanceador): a opção `invocacao` do robô liga a invocação na luta de teste. O
  // invocado é mais uma vaga do lado do dono (`a1i1`, `a1i2`...), com a cópia e o token dele, e sai pelo `tirarInvocado`
  // (vida 0 do dono com "some quando o dono cai", o Ultra que tira os comuns, o Desfazer) ou no fim da luta. A luta
  // retomada de JSON reconhece os dela pela marca da ficha (`invocadoPor`).
  const nascidos = new Map<string, number>()
  const donoDaVaga = (personagem: Personagem): VagaDaLuta<L> | undefined => vagas.find((vaga) => vaga.personagemId === personagem.combate?.invocadoPor)
  const ehNascido = (vaga: VagaDaLuta<L>): boolean => {
    const copia = personagens.find((personagem) => personagem.id === vaga.personagemId)
    return copia !== undefined && ehInvocadoTemporario(copia)
  }
  const tirar = (tokenId: string): { personagem: Personagem | null; token: Token | null } => {
    const vaga = vagas.find((candidata) => candidata.tokenId === tokenId && ehNascido(candidata))
    const token = tokens.find((candidato) => candidato.id === tokenId)
    if (vaga === undefined || token === undefined) return { personagem: null, token: null }
    const personagem = personagens.find((candidato) => candidato.id === vaga.personagemId) ?? null
    vagas = vagas.filter((candidata) => candidata !== vaga)
    tokens = tokens.filter((candidato) => candidato !== token)
    personagens = personagens.filter((candidato) => candidato.id !== vaga.personagemId)
    return { personagem, token: { id: token.id, characterId: token.characterId, name: token.name, x: token.col, y: token.row, size: 1, image: null } }
  }
  return {
    ...mesa,
    ...comOsCompanions,
    criarInvocado: (_sceneKey, personagem, token) => {
      if (personagem === null || token === null || tokens.some((candidato) => candidato.id === token.id)) return false
      const dono = donoDaVaga(personagem)
      if (dono === undefined) return false
      let numero = (nascidos.get(dono.id) ?? 0) + 1
      // A luta retomada de JSON já traz os dela: o número segue depois do maior.
      while (vagas.some((vaga) => vaga.id === `${dono.id}i${numero}`)) numero += 1
      nascidos.set(dono.id, numero)
      const casa = casaDoPontoDoTreino(token)
      vagas = [...vagas, { id: `${dono.id}i${numero}`, lado: dono.lado, personagemId: personagem.id, tokenId: token.id, origem: personagem.id, reage: 'parado' }]
      tokens = [...tokens, { id: token.id, characterId: personagem.id, name: token.name, col: casa.col, row: casa.row }]
      personagens = [...personagens, personagem]
      return true
    },
    tirarInvocado: (_sceneKey, _personagemId, tokenId) => tirar(tokenId),
    limparInvocados: () => {
      for (const vaga of vagas.filter(ehNascido)) tirar(vaga.tokenId)
    },
  }
}

/**
 * A casa de um ponto da luta de teste: a grade dela não tem pixels (1 unidade = 1 casa), então o "Colocar" do robô
 * manda a coluna e a linha como x e y (`pontoDaCasaDoTreino`).
 */
export function casaDoPontoDoTreino(ponto: { x: number; y: number }): CasaDoTreino {
  return { col: Math.round(ponto.x), row: Math.round(ponto.y) }
}

/** O ponto que o "Colocar" da luta de teste manda para nascer na `casa`. */
export function pontoDaCasaDoTreino(casa: CasaDoTreino): { x: number; y: number } {
  return { x: casa.col, y: casa.row }
}
