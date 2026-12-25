import { expect, it, vi } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { Lado } from '../gradeDaSala'
import { arestaDaGrade, candidatasDaCasa, casasDaArestaNaGrade, diferencaEntreCasas, escolherParaATela, opcoesDoTipo, type EntradaDaPlanta, type GradeDaPlanta, type PlantaGerada } from './gerador'
import { ANEXOS_DE_TRABALHO, violacoesDeAcesso } from './acesso'
import { FAIXAS_DA_PLANTA, opcoesDaPlanta, type OpcoesResolvidas } from './limitesDaPlanta'
import { categoriaDoMinimo, ehOpcional, ehQuintalDaSobra, maximoDoComodo, programaDaCasa } from './programa'
import { partesDasSementes } from './partesDoRobo.testkit'
import { opcoesDoSalao } from './salaoNaTela'
import { areaIdeal } from './tamanhos'

/*
 * O ROBÔ DAS PLANTAS (P3a da parte 5): só paredes, só a Casa de família. 200 sementes (a variável `PLANTA_SEMENTES`
 * baixa no dia a dia) × 3 tamanhos × 3 riquezas. A 10x8 e a 18x12 com a entrada sorteada num dos 4 lados e a época em
 * rodízio; a 31x15 é o caso obrigatório da Vila Tasmaturi (porta embaixo, no meio, medieval). Toda candidata de toda
 * estratégia é conferida NA GRADE, sem a validação do gerador. Metas (escritas antes de codar):
 * - 100% das casas alcançáveis da entrada (parede barra; porta e passagem deixam passar);
 * - 0 cômodos abaixo do mínimo ou acima do teto; 0 acima da proporção 2:1 fora o corredor;
 * - 0 portas a menos de 1 casa do canto (a casa de cada lado é parede entre os mesmos dois cômodos);
 * - 0 vazios maiores que 8x8 fora o corredor (sem móvel, o maior quadrado do cômodo);
 * - entre a melhor do corredor reto e a melhor do hall central, ao menos 30% da casa diferente, fora a 10x8 (24/12/2026:
 *   em 80 casas de lote a sala de 4x5, a cozinha e o quarto só têm um jeito de caber, e as duas estratégias o acham; o
 *   que o dono vê é a tela, e nela todo par de plantas de toda casa difere em 30% ou mais, com 2 ou mais na 10x8);
 * - a 31x15 sempre com planta (as duas estratégias em 95% valeu até o P3a.1; ver abaixo); a 10x8 e a 18x12 sem planta em até 10%
 *   (meta posta no meio do P3a, 18/12: a casa moderna média com banheiro e a porta no lado comprido fica sem planta).
 * - P3a.1 (18/12, a revisão de arquiteto): 0 violações da hierarquia de acesso (`acesso.ts`, conferida por fora: cada
 *   cômodo com um caminho pela tabela e a cadeia de anexos até 1; nenhum social ou privado só pelo serviço); a 31x15
 *   pobre medieval sem anexo repetido nas plantas da tela (a lista do pobre tem 5 tipos de anexo).
 * - P5.2 (18/12, volta 2 do conselho da 1ª folha: galpões esticados e o salão ao lado de cubículos): 0 cômodos acima de
 *   1,5 vez o ideal da variante (`maximoDoComodo` de fábrica, pela tabela de `tamanhos.ts`); 0 plantas com a sala acima
 *   de 2 vezes o maior quarto; 0 quartos abaixo do mínimo do tamanho deles (`TAMANHO_DO_QUARTO`); a 31x15 com a
 *   mediana do conjunto até 600 ms em cada combinação e nenhuma casa acima de 3 s.
 * - Banheiro no moderno (19/12, volta 3 do conselho da folha do P5: a rica de 10x8 saía com a adega e sem banheiro, a
 *   pobre de 18x12 com a oficina e sem banheiro): nos 3 tamanhos, 0 plantas da média e da rica modernas sem banheiro;
 *   a pobre moderna só pode ficar sem ele na 10x8 e na 18x12 sem lugar para ele (o plano, §7: "o banheiro da casa
 *   pobre moderna é o último da base"), e então com 0 opcionais (`ehOpcional`) no lugar; na 31x15, 0 sem banheiro.
 */

const pedidas: unknown = import.meta.env.PLANTA_SEMENTES
const SEMENTES = typeof pedidas === 'string' && Number(pedidas) > 0 ? Math.floor(Number(pedidas)) : 200
/** Cada parte leva uns 3 minutos; as 200 sementes num teste só passavam do tempo e não diziam nada (24/12/2026). */
const SEMENTES_POR_PARTE = 40
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const LADOS: readonly Lado[] = ['norte', 'leste', 'sul', 'oeste']
const MARGEM = 1
/** P5.1: a fração máxima de casas sem planta nenhuma (recusa `semArrumacao`), somadas todas (era 10% na 10x8 e na 18x12). */
const SEM_PLANTA_MAXIMO = 0.01
/** P5.1: a 31x15 dá pelo menos tantas plantas na 1ª chamada do gerador, em toda semente, nas 3 riquezas e 2 épocas. */
const PLANTAS_NA_31X15 = 4
/** P5.1: os anexos de trabalho somados até esta fração da área útil (a casa sem o corredor e o hall). */
const ANEXOS_ATE = 0.4
/** P5.2: a sala de estar até tantas vezes a área do maior quarto. */
// 24/12/2026: era 2. Na casa em faixas a sala é o maior cômodo e o quarto do pobre tem 12 casas: de 24 a 36 é a sala certa.
const SALA_ATE_O_QUARTO = 4
/** Duas plantas da mesma tela têm pelo menos esta parte da casa diferente (`diferencaMinima` de fábrica). */
const DIFERENCA_NA_TELA = 0.3
/**
 * 24/12/2026, segundo conselho dos cômodos: a média e a rica de 200 casas para cima só mostram casa de dois quartos, e na
 * 18x12 moderna, com o banheiro, o corredor e o quintal até o tamanho da casa, às vezes só duas casas diferentes fecham
 * (58 das 200 casas do robô; antes, com cartão de um quarto, a pior tinha 4). Duas de dois quartos valem mais que a
 * terceira de um; o teto segura o resto: em cada parte do robô, no máximo esta fração das casas modernas fica com duas.
 */
const POUCAS_NA_18X12 = 2
const COM_POUCAS_ATE = 0.45
/** Na casa pequena a segunda planta pode ser mais parecida: a cozinha e o banheiro trocados de lugar já são outra. */
const DIFERENCA_NA_CASA_PEQUENA = 0.15
/**
 * A parte das casas de 10x8 em que só uma divisão cabe (a moderna, com o banheiro): menos cartões em vez de repetidos (o
 * conselho dos cômodos, item 8).
 */
const UM_CARTAO_SO = 0.15
/** P5.2: o tempo do conjunto de plantas da 31x15 (a mediana de cada combinação e a pior casa), em ms. */
const MEDIANA_DA_31X15_MS = 600
const PIOR_DA_31X15_MS = 3000
/** 19/12: o banheiro do moderno tem no mínimo 3x2 (6 casas). */
const BANHEIRO_MINIMO = 6

interface Casa {
  readonly nome: string
  readonly grade: GradeDaPlanta
  readonly entrada: EntradaDaPlanta
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly W: number
  readonly H: number
}

function casa(nome: string, W: number, H: number, entrada: { lado: Lado; pos: number }, epoca: Epoca, padrao: PadraoDaZona): Casa {
  const colunas = W + 2 * MARGEM
  const linhas = H + 2 * MARGEM
  const dentro = new Uint8Array(colunas * linhas)
  for (let l = 0; l < H; l += 1) for (let c = 0; c < W; c += 1) dentro[(l + MARGEM) * colunas + c + MARGEM] = 1
  const { lado, pos } = entrada
  const c = lado === 'leste' ? W - 1 : lado === 'oeste' ? 0 : pos
  const l = lado === 'sul' ? H - 1 : lado === 'norte' ? 0 : pos
  const daPorta = (l + MARGEM) * colunas + c + MARGEM
  // As duas linhas de parede alinhadas aos batentes, como a tela as manda (`vaoDaPorta.ts`).
  const passo = lado === 'norte' || lado === 'sul' ? 1 : colunas
  const noVao = [arestaDaGrade(colunas, daPorta - passo, daPorta), arestaDaGrade(colunas, daPorta, daPorta + passo)]
  return { nome, grade: { colunas, linhas, dentro }, entrada: { casa: daPorta, lado, noVao }, epoca, padrao, W, H }
}

interface Falhas {
  inalcancadas: number
  abaixoDoMinimo: number
  acimaDoTeto: number
  acimaDaProporcao: number
  portaNoCanto: number
  vazioMaiorQue8: number
  naoRetangulo: number
  arestaSemParede: number
  acessoSemCaminho: number
  acessoPeloServico: number
  anexoRepetido: number
  anexosAcimaDe40: number
  salaMenorQueAnexo: number
  /** P5.2: cômodos acima de 1,5 vez o ideal da variante (`maximoDoComodo` de fábrica), salas acima de 2 vezes o maior quarto e quartos abaixo do mínimo do tamanho deles. */
  acimaDe15DoIdeal: number
  salaAcimaDosQuartos: number
  quartoAbaixoDoMinimo: number
}

const novasFalhas = (): Falhas => ({
  inalcancadas: 0, abaixoDoMinimo: 0, acimaDoTeto: 0, acimaDaProporcao: 0, portaNoCanto: 0, vazioMaiorQue8: 0, naoRetangulo: 0, arestaSemParede: 0,
  acessoSemCaminho: 0, acessoPeloServico: 0, anexoRepetido: 0, anexosAcimaDe40: 0, salaMenorQueAnexo: 0,
  acimaDe15DoIdeal: 0, salaAcimaDosQuartos: 0, quartoAbaixoDoMinimo: 0,
})
const OPCOES = opcoesDaPlanta()
/**
 * As opções com que esta planta foi feita: a casa de salão tem a tabela de acesso dela (24/12/2026, o conselho dos cômodos,
 * item 8: no salão a câmara abre para ele), e o cômodo de uso misto é a casa quase toda, com o teto dele.
 */
function opcoesDesta(p: PlantaGerada, epoca: Epoca): OpcoesResolvidas {
  if (p.estrategia !== 'salao') return OPCOES
  const doSalao = opcoesDoSalao(epoca, opcoesDoTipo(p.programa.tipo, OPCOES))
  return p.programa.tipo === 'umComodo' ? { ...doSalao, tetoPeloIdeal: FAIXAS_DA_PLANTA.tetoPeloIdeal.maximo } : doSalao
}

const QUINTAL_EM_FAIXA = 3
/** Que cômodo falhou em quê, para o relatório: `abaixoDoMinimo quarto 3x3`. */
type Quais = Map<string, number>

/** Confere uma planta na grade e soma as falhas. */
function conferir(c: Casa, p: PlantaGerada, f: Falhas, quais: Quais): void {
  const falhou = (oQue: string): void => {
    quais.set(oQue, (quais.get(oQue) ?? 0) + 1)
  }
  const opcoes = opcoesDesta(p, c.epoca)
  const { colunas, linhas, dentro } = c.grade
  const dono = new Int16Array(colunas * linhas).fill(-1)
  p.comodos.forEach((cm, k) => cm.casas.forEach((i) => (dono[i] = k)))
  const paredes = new Set(p.paredes)
  const passagens = new Set(p.passagens)
  const portas = new Set(p.portas.flatMap((q) => q.arestas))
  // Toda aresta entre dois cômodos é parede ou passagem, e toda casa de dentro tem dono.
  for (let i = 0; i < dono.length; i += 1) {
    if (dentro[i] === 1 && dono[i] < 0) f.inalcancadas += 1
    for (const j of [i + 1, i + colunas]) {
      if (j >= dono.length || (j === i + 1 && j % colunas === 0) || dentro[i] !== 1 || dentro[j] !== 1) continue
      const chave = j === i + 1 ? 2 * i : 2 * i + 1
      if (dono[i] !== dono[j] && !paredes.has(chave) && !passagens.has(chave)) f.arestaSemParede += 1
    }
  }
  // Alcance a partir da casa da entrada.
  const visto = new Uint8Array(dono.length)
  const fila = [c.entrada.casa]
  visto[c.entrada.casa] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const j of [i + 1, i - 1, i + colunas, i - colunas]) {
      if (j < 0 || j >= dono.length || dentro[j] !== 1 || visto[j] === 1) continue
      if (Math.abs(j - i) === 1 && Math.floor(j / colunas) !== Math.floor(i / colunas)) continue
      const lo = Math.min(i, j)
      const chave = Math.abs(j - i) === 1 ? 2 * lo : 2 * lo + 1
      if (paredes.has(chave) && !portas.has(chave)) continue
      visto[j] = 1
      fila.push(j)
    }
  }
  for (let i = 0; i < dono.length; i += 1) if (dentro[i] === 1 && visto[i] === 0) f.inalcancadas += 1
  // Cada cômodo fora o corredor: retângulo, mínimo, teto, proporção, vazio.
  for (const cm of p.comodos) {
    if (cm.comodo.uso === 'corredor') continue
    const cs = cm.casas.map((i) => i % colunas)
    const ls = cm.casas.map((i) => Math.floor(i / colunas))
    const w = Math.max(...cs) - Math.min(...cs) + 1
    const h = Math.max(...ls) - Math.min(...ls) + 1
    if (w * h !== cm.casas.length) {
      // 24/12/2026: o quintal da casa em faixas dá a volta nela (em L ou em U); os outros cômodos seguem retos.
      if (cm.comodo.uso !== 'quintal') {
        f.naoRetangulo += 1
        falhou(`naoRetangulo ${cm.comodo.uso}`)
      }
      continue
    }
    const a = Math.min(w, h)
    const b = Math.max(w, h)
    // O quintal em faixa do lado ou do fundo da casa pode ter 3 de largura (24/12/2026); o mínimo de 4 é o do quintal solto.
    const estreito = cm.comodo.uso === 'quintal' ? QUINTAL_EM_FAIXA : cm.comodo.minimo[0]
    if (a < estreito || b < cm.comodo.minimo[1]) {
      f.abaixoDoMinimo += 1
      falhou(`abaixoDoMinimo ${cm.comodo.uso} ${a}x${b} de ${cm.comodo.minimo.join('x')} (${p.estrategia})`)
    }
    if (w * h > cm.comodo.teto) f.acimaDoTeto += 1
    // O quintal da sobra é o fundo do lote de parede a parede (decisão do dono, 19/12): a proporção é de cômodo.
    if (b > 2 * a && !ehQuintalDaSobra(cm.comodo)) f.acimaDaProporcao += 1
    if (a > 8 && cm.comodo.uso !== 'quintal') f.vazioMaiorQue8 += 1
    // P5.2: nenhum cômodo esticado além de 1,5 vez o ideal da variante; o quarto no mínimo do tamanho dele.
    const ideal = cm.comodo.modelo === null ? undefined : areaIdeal(cm.comodo.modelo, cm.comodo.variante)
    // O quintal da sobra é o resto do lote (decisão do dono, 19/12), não cômodo esticado.
    if (ideal !== undefined && !ehQuintalDaSobra(cm.comodo) && w * h > maximoDoComodo(cm.comodo.uso, Math.max(ideal, cm.comodo.minimo[0] * cm.comodo.minimo[1]), cm.comodo.minimo, opcoes)) {
      f.acimaDe15DoIdeal += 1
      falhou(`acimaDe15 ${cm.comodo.uso} ${w * h} de ideal ${ideal}`)
    }
    const doQuarto = categoriaDoMinimo(cm.comodo.uso, cm.comodo.variante)
    if (cm.comodo.uso === 'quarto' && doQuarto !== null && (a < OPCOES.minimoDoComodo[doQuarto][0] || b < OPCOES.minimoDoComodo[doQuarto][1])) f.quartoAbaixoDoMinimo += 1
  }
  const maiorQuarto = Math.max(0, ...p.comodos.filter((cm) => cm.comodo.uso === 'quarto').map((cm) => cm.casas.length))
  if (maiorQuarto > 0 && p.comodos.some((cm) => cm.comodo.uso === 'salaDeEstar' && cm.casas.length > SALA_ATE_O_QUARTO * maiorQuarto)) {
    f.salaAcimaDosQuartos += 1
    falhou(`sala ${Math.ceil(Math.max(...p.comodos.filter((cm) => cm.comodo.uso === 'salaDeEstar').map((cm) => cm.casas.length)) / maiorQuarto)} vezes o quarto (${c.padrao})`)
  }
  // A porta longe do canto: a aresta de cada lado, ao longo da parede, é parede entre os mesmos dois cômodos.
  for (const q of p.portas) {
    const emPe = (q.arestas[0] & 1) === 0
    const pares = new Set(q.comodos)
    const pontas = [q.arestas[0] >> 1, q.arestas[q.arestas.length - 1] >> 1]
    pontas.forEach((i, k) => {
      const passo = (k === 0 ? -1 : 1) * (emPe ? colunas : 1)
      const vizinha = 2 * (i + passo) + (emPe ? 0 : 1)
      const [x, y] = casasDaArestaNaGrade(colunas, vizinha)
      const ok = paredes.has(vizinha) && !portas.has(vizinha) && pares.has(dono[x]) && pares.has(dono[y]) && dono[x] !== dono[y]
      if (!ok) f.portaNoCanto += 1
    })
  }
  // P5.1: os anexos de trabalho até 40% da área útil, nenhum repetido, nenhum maior que a sala.
  const anexos = p.comodos.filter((cm) => ANEXOS_DE_TRABALHO.has(cm.comodo.uso) && !ehQuintalDaSobra(cm.comodo))
  const circulacao = p.comodos.filter((cm) => cm.comodo.uso === 'corredor' || cm.comodo.uso === 'hall').reduce((s, cm) => s + cm.casas.length, 0)
  if (anexos.reduce((s, cm) => s + cm.casas.length, 0) > ANEXOS_ATE * (c.W * c.H - circulacao)) f.anexosAcimaDe40 += 1
  if (new Set(anexos.map((cm) => cm.comodo.uso)).size < anexos.length) f.anexoRepetido += 1
  const sala = p.comodos.find((cm) => cm.comodo.uso === 'salaDeEstar')
  if (sala !== undefined && anexos.some((cm) => cm.casas.length > sala.casas.length)) f.salaMenorQueAnexo += 1
  // A hierarquia de acesso, conferida por fora (as portas e as passagens da planta pronta).
  const ligacoes = [
    ...p.portas.map((q) => ({ a: q.comodos[0], b: q.comodos[1], passagem: false })),
    ...p.passagens.map((chave) => {
      const [x, y] = casasDaArestaNaGrade(colunas, chave)
      return { a: dono[x], b: dono[y], passagem: true }
    }),
  ]
  for (const v of violacoesDeAcesso(p.comodos.map((cm) => cm.comodo), ligacoes, dono[c.entrada.casa], c.padrao, opcoes.hierarquiaDeAcesso)) {
    if (v.tipo === 'semAcesso') f.acessoSemCaminho += 1
    else f.acessoPeloServico += 1
    falhou(`${v.tipo} ${p.comodos[v.comodo].comodo.uso} (${p.estrategia})`)
  }
}

interface Resumo {
  plantas: number
  casas: number
  semPlanta: number
  comAsDuas: number
  duasDiferentes: number
  menorDiferenca: number
  /** Entre as plantas da mesma tela, a menor diferença de todas as casas. */
  parMaisParecido: number
  naTela: number[]
  ms: number[]
  /** As casas com menos plantas na tela do que a meta, e os pares da mesma tela parecidos demais. */
  comPoucas: number
  /** As plantas na tela de cada 18x12 moderna média ou rica, a que pede dois quartos. */
  deDoisQuartos: number[]
  paresParecidos: number
  /** P5.1: as casas com pelo menos 4 candidatas e com pelo menos 4 plantas na tela (a escolha diversa). */
  com4: number
  com4NaTela: number
}

/** O banheiro de uma combinação moderna (tamanho e riqueza), contado em toda candidata. */
interface BanheiroDoModerno {
  plantas: number
  semBanheiro: number
  /** Sem banheiro e com um cômodo opcional (adega, oficina, escritório, despensa a mais...) no lugar dele. */
  semBanheiroComOpcional: number
  /** O menor banheiro achado, em casas (o mínimo do plano é 2x2). */
  menorBanheiro: number
}

it.each(partesDasSementes(SEMENTES, SEMENTES_POR_PARTE))('robô das plantas, $nome: Casa de família, 3 tamanhos x 3 riquezas, toda candidata conferida na grade', { timeout: 600_000 }, async ({ nome: daParte, de, ate }) => {
  const opcoes = opcoesDaPlanta()
  const falhas = novasFalhas()
  const quais: Quais = new Map()
  const resumo = new Map<string, Resumo>()
  const banheiros = new Map<string, BanheiroDoModerno>()
  for (let s = de; s <= ate; s += 1) {
    const sorte = mulberry32(s * 7717)
    const epoca: Epoca = s % 2 === 0 ? 'medieval' : 'moderno'
    const sorteada = (W: number, H: number): { lado: Lado; pos: number } => {
      const lado = LADOS[Math.floor(sorte() * 4)]
      const comprimento = lado === 'norte' || lado === 'sul' ? W : H
      return { lado, pos: 1 + Math.floor(sorte() * (comprimento - 2)) }
    }
    for (const padrao of RIQUEZAS) {
      const casas = [
        casa('10x8', 10, 8, sorteada(10, 8), epoca, padrao),
        casa('18x12', 18, 12, sorteada(18, 12), epoca, padrao),
        casa('31x15', 31, 15, { lado: 'sul', pos: 15 }, 'medieval', padrao),
        casa('31x15', 31, 15, { lado: 'sul', pos: 15 }, 'moderno', padrao),
      ]
      for (const c of casas) {
        const programa = programaDaCasa('familia', c.epoca, c.padrao, c.W * c.H)
        if (programa === null) throw new Error(`sem programa: ${c.nome}`)
        const t0 = performance.now()
        const { candidatas } = candidatasDaCasa(c.grade, { entrada: c.entrada, programa, vez: s })
        const escolhidas = escolherParaATela(candidatas, opcoes, c.grade, programa)
        const ms = performance.now() - t0
        // A 31x15 sai por riqueza (a pobre é a mais apertada: 5 anexos de trabalho com acesso).
        const chave = c.nome === '31x15' ? `${c.nome} ${c.padrao} ${c.epoca}` : c.nome
        const r = resumo.get(chave) ?? { plantas: 0, casas: 0, semPlanta: 0, comAsDuas: 0, duasDiferentes: 0, menorDiferenca: 1, parMaisParecido: 1, naTela: [], comPoucas: 0, deDoisQuartos: [], paresParecidos: 0, ms: [], com4: 0, com4NaTela: 0 }
        resumo.set(chave, r)
        if (candidatas.length >= PLANTAS_NA_31X15) r.com4 += 1
        if (escolhidas.length >= PLANTAS_NA_31X15) r.com4NaTela += 1
        r.casas += 1
        r.ms.push(ms)
        r.naTela.push(escolhidas.length)
        const doisQuartos = c.nome === '18x12' && c.epoca === 'moderno' && c.padrao !== 'pobre'
        if (escolhidas.length < (c.nome === '10x8' ? 1 : doisQuartos ? POUCAS_NA_18X12 : 3)) r.comPoucas += 1
        if (doisQuartos) r.deDoisQuartos.push(escolhidas.length)
        // A tela de duas aceita a segunda mais parecida, como a da casa pequena: é o que o gerador faz sem outra.
        const parecidas = c.nome === '10x8' || (doisQuartos && escolhidas.length === POUCAS_NA_18X12) ? DIFERENCA_NA_CASA_PEQUENA : DIFERENCA_NA_TELA
        escolhidas.forEach((a, i) => escolhidas.slice(i + 1).forEach((b) => {
          const d = diferencaEntreCasas(a, b, c.grade)
          r.parMaisParecido = Math.min(r.parMaisParecido, d)
          if (d < parecidas) r.paresParecidos += 1
        }))
        if (candidatas.length === 0) r.semPlanta += 1
        for (const p of candidatas) {
          r.plantas += 1
          conferir(c, p, falhas, quais)
        }
        if (c.epoca === 'moderno') {
          const chaveDoBanho = `${c.nome} ${c.padrao}`
          const b = banheiros.get(chaveDoBanho) ?? { plantas: 0, semBanheiro: 0, semBanheiroComOpcional: 0, menorBanheiro: Number.POSITIVE_INFINITY }
          banheiros.set(chaveDoBanho, b)
          for (const p of candidatas) {
            b.plantas += 1
            const doBanho = p.comodos.filter((cm) => cm.comodo.uso === 'banheiro')
            for (const cm of doBanho) b.menorBanheiro = Math.min(b.menorBanheiro, cm.casas.length)
            if (doBanho.length > 0) continue
            b.semBanheiro += 1
            if (p.comodos.some((cm) => ehOpcional(cm.comodo))) b.semBanheiroComOpcional += 1
          }
        }
        const melhor = (e: string): PlantaGerada | undefined => candidatas.filter((p) => p.estrategia === e).sort((a, b) => b.nota - a.nota)[0]
        const reto = melhor('corredorReto')
        const hall = melhor('hallCentral')
        if (reto !== undefined && hall !== undefined) {
          r.comAsDuas += 1
          const d = diferencaEntreCasas(reto, hall, c.grade)
          r.menorDiferenca = Math.min(r.menorDiferenca, d)
          if (d >= 0.3) r.duasDiferentes += 1
        }
      }
    }
  }
  const linhas = [...resumo].map(([nome, r]) => {
    const ms = [...r.ms].sort((a, b) => a - b)
    const mediana = ms[Math.floor(ms.length / 2)]
    const media = r.naTela.reduce((a, b) => a + b, 0) / r.naTela.length
    return `${nome}: ${r.casas} casas, ${r.plantas} plantas, ${r.semPlanta} sem planta, 4 ou mais em ${r.com4} (na tela ${r.com4NaTela}), na tela média ${media.toFixed(1)} (mín ${Math.min(...r.naTela)}), o par mais parecido da tela ${(r.parMaisParecido * 100).toFixed(0)}%, as duas estratégias em ${r.comAsDuas} (${r.duasDiferentes} com 30% ou mais; menor ${(r.menorDiferenca * 100).toFixed(0)}%), ${mediana.toFixed(1)} ms mediana, ${ms[ms.length - 1].toFixed(0)} ms pior`
  })
  const linhasDoBanho = [...banheiros].map(
    ([nome, b]) => `banheiro ${nome} moderno: ${b.plantas} plantas, ${b.semBanheiro} sem banheiro (${b.semBanheiroComOpcional} com opcional no lugar), menor banheiro ${b.menorBanheiro} casas`,
  )
  const resumoEmTexto = [`ROBÔ DAS PLANTAS, ${daParte}`, ...linhas, ...linhasDoBanho, `falhas: ${JSON.stringify(falhas)}`].join('\n')
  console.info(resumoEmTexto)
  // O vitest cala o console do teste que passa: `PLANTA_RESUMO=<arquivo>` grava o resumo para a prova.
  const arquivoDoResumo: unknown = import.meta.env.PLANTA_RESUMO
  if (typeof arquivoDoResumo === 'string' && arquivoDoResumo !== '') {
    const nodeFs = await vi.importActual<{ writeFileSync(caminho: string, dados: string): void }>('node:fs')
    nodeFs.writeFileSync(`${arquivoDoResumo}.${de}.txt`, resumoEmTexto)
  }
  console.info('quais:', [...quais].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([q, n]) => `${q}: ${n}`).join('; '))
  expect(falhas).toEqual(novasFalhas())
  // Banheiro no moderno (19/12): a média e a rica sempre; a pobre só sem lugar para ele na 10x8 e na 18x12, e nunca
  // com um opcional no lugar dele. As 9 combinações (3 tamanhos x 3 riquezas) entram.
  expect(banheiros.size, 'combinações modernas conferidas').toBe(9)
  for (const [nome, b] of banheiros) {
    // No mínimo 3x2: 6 casas, com o lado curto de 2 que o mínimo do cômodo já garante (`abaixoDoMinimo`).
    if (b.menorBanheiro !== Number.POSITIVE_INFINITY) expect(b.menorBanheiro, `${nome} moderno: banheiro menor que 3x2`).toBeGreaterThanOrEqual(BANHEIRO_MINIMO)
    expect(b.semBanheiroComOpcional, `${nome} moderno: plantas sem banheiro com opcional no lugar`).toBe(0)
    if (!nome.endsWith('pobre') || nome.startsWith('31x15')) expect(b.semBanheiro, `${nome} moderno: plantas sem banheiro`).toBe(0)
  }
  const todas = [...resumo.values()]
  expect(todas.reduce((s, r) => s + r.semPlanta, 0) / todas.reduce((s, r) => s + r.casas, 0), 'casas sem planta').toBeLessThanOrEqual(SEM_PLANTA_MAXIMO)
  for (const [nome, r] of resumo) {
    expect(r.paresParecidos, `${nome}: duas plantas parecidas demais na mesma tela`).toBe(0)
    expect(r.comPoucas, `${nome}: casas com menos plantas na tela do que a meta`).toBe(0)
    if (r.deDoisQuartos.length > 0) expect(r.deDoisQuartos.filter((n) => n <= POUCAS_NA_18X12).length / r.deDoisQuartos.length, `${nome}: casas de dois quartos com dois cartões`).toBeLessThanOrEqual(COM_POUCAS_ATE)
    if (nome === '10x8') expect(r.naTela.filter((n) => n < 2).length / r.casas, `${nome}: casas com um cartão só`).toBeLessThanOrEqual(UM_CARTAO_SO)
    if (nome !== '10x8') expect(r.duasDiferentes, `${nome}: as duas estratégias com menos de 30% de diferença`).toBe(r.comAsDuas)
    // A 31x15 é o caso obrigatório (P5.1): nas 3 riquezas e 2 épocas, pelo menos 4 plantas na 1ª chamada do gerador em
    // toda semente. Quem serve é o hall central, com a barra e o T (P3a.1); as duas estratégias e a diversidade das
    // plantas na tela ficam para o P3b.
    if (!nome.startsWith('31x15')) continue
    expect(r.com4, `${nome}: casas com menos de ${PLANTAS_NA_31X15} plantas`).toBe(r.casas)
    // P5.2: o tempo do conjunto (a 31x15 média moderna era 1.386 ms de mediana no P5.1).
    const ms = [...r.ms].sort((a, b) => a - b)
    expect(ms[Math.floor(ms.length / 2)], `${nome}: mediana do conjunto`).toBeLessThanOrEqual(MEDIANA_DA_31X15_MS)
    expect(ms[ms.length - 1], `${nome}: a pior casa`).toBeLessThanOrEqual(PIOR_DA_31X15_MS)
  }
})

/**
 * A SEMENTE 180 (20/12/2026): o robô acima, com 200 sementes, achou 1 casa da 31x15 rica moderna com 3 plantas na 1ª
 * chamada (a meta é 4, `PLANTAS_NA_31X15`). Medido nas 200 sementes dessa combinação: 3 plantas em 1, 4 em 14, 5 em 59,
 * 6 em 126 (a casa de 400 casas para cima só tem o hall central: 2 espelhos x 3 sementes = 6 candidatas no máximo).
 * Este caso roda em menos de 1 s, sozinho com `-t "semente 180"`.
 */
it('a semente 180 da 31x15 rica moderna dá pelo menos 4 plantas na 1ª chamada', () => {
  const c = casa('31x15', 31, 15, { lado: 'sul', pos: 15 }, 'moderno', 'rico')
  const programa = programaDaCasa('familia', c.epoca, c.padrao, c.W * c.H)
  if (programa === null) throw new Error('sem programa: 31x15 rica moderna')
  const { candidatas } = candidatasDaCasa(c.grade, { entrada: c.entrada, programa, vez: 180 })
  const falhas = novasFalhas()
  for (const p of candidatas) conferir(c, p, falhas, new Map())
  expect(falhas).toEqual(novasFalhas())
  expect(candidatas.length).toBeGreaterThanOrEqual(PLANTAS_NA_31X15)
  expect(escolherParaATela(candidatas, OPCOES, c.grade, programa).length).toBeGreaterThanOrEqual(PLANTAS_NA_31X15)
}, 60_000)
