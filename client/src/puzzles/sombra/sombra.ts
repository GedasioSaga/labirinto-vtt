/**
 * A SOMBRA PROJETADA (28/11, o 8º da `docs/design/puzzles/FILA.md`): um lampião
 * numa bancada diante de uma parede de pedra e, entre os dois, de 1 a 4
 * recortes, cada um no trilho da sua fileira. Cada recorte é uma faixa da
 * figura. O jogador gira os recortes (de 45 em 45 graus) e corre cada um pelo
 * trilho até as sombras, juntas, formarem a figura na moldura da parede; com
 * `luzMove`, o lampião também corre.
 *
 * A física é a de verdade, em uma dimensão: a sombra de um ponto a `a` do
 * lampião, numa parede a `D`, aumenta `D / a` vezes. Na fileira de aumento `m`,
 * correr o recorte uma casa anda a sombra `PASSO_DA_SOMBRA`; correr o lampião
 * uma casa anda a sombra `(1 - m) × PASSO_DA_LUZ` (ao contrário, e mais na
 * fileira da frente). Os aumentos foram escolhidos para nenhum lance do lampião
 * ser compensado por casas inteiras: com o lampião fora do lugar, as sombras
 * nunca fecham juntas, e o certo é um só.
 *
 * Mora em `Puzzle.futuro = { tipo: 'sombra', … }`. O SEGREDO (em que fileira vai
 * cada faixa, a casa certa de cada uma e a do lampião) sai da semente e fica no
 * host; a vista leva só o `desvio` de cada sombra, que é o que a parede mostra.
 * O certo existe por construção: sempre tem solução.
 *
 * Puro: sem React, sem rede.
 */
import { comUltima } from '../deslizantes/deslizantes'
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { ALVO_DA_LUZ, CASAS_DA_LUZ, CASAS_DO_TRILHO, FIGURAS_DA_SOMBRA, GIROS_DA_SOMBRA, MATERIAIS_DA_SOMBRA, PECAS_DA_SOMBRA_MAX, PECAS_DA_SOMBRA_MIN, PECAS_DA_SOMBRA_PADRAO } from '../tipos'
import type { FiguraDaSombra, MaterialDaSombra, ProgressoDoPuzzle, Puzzle, QuemMexe, SombraDoPuzzle, SombraNaVista, SombraNoProgresso } from '../tipos'

export const NOME_DA_SOMBRA = 'Sombra projetada'

export const NOME_DA_FIGURA_DA_SOMBRA: Readonly<Record<FiguraDaSombra, string>> = {
  corvo: 'Corvo no galho',
  gato: 'Gato no muro',
  lobo: 'Lobo uivando',
  chave: 'Chave antiga',
  imagem: 'Imagem sua',
}

export const NOME_DO_MATERIAL_DA_SOMBRA: Readonly<Record<MaterialDaSombra, string>> = { madeira: 'Madeira', ferro: 'Ferro batido' }

/** Quanto a sombra anda na parede a cada casa do trilho (unidades do quadro, 1600 x 1000). */
export const PASSO_DA_SOMBRA = 64
/** Quanto o lampião anda a cada casa do trilho dele, medido na parede. */
export const PASSO_DA_LUZ = 64
/**
 * Quantas vezes a sombra de cada fileira aumenta: 0 = a do fundo, junto da
 * parede (sombra nítida, quase do tamanho); 3 = a da frente, junto do lampião
 * (sombra grande e de borda mole). Com estes, `(m - 1) × d` nunca é inteiro para
 * d de 1 a 4: só a casa certa do lampião fecha a figura.
 */
export const AUMENTO_DA_FILEIRA: readonly number[] = [1.3, 1.6, 1.9, 2.2]
export const FILEIRAS = AUMENTO_DA_FILEIRA.length
/** A casa do meio do trilho do lampião (onde ele fica quando não corre). */
export const MEIO_DA_LUZ = (CASAS_DA_LUZ - 1) / 2
export const MOVIMENTOS_MAX = 1_000_000

const SEMENTE_MAX = 0x7fffffff
const IMAGEM_MAX = 200
/** A sombra conta como no lugar com menos que isto de desvio (unidades do quadro). */
const FOLGA = 0.5

export function sombraPadrao(embaralho: number = sementeNova()): SombraDoPuzzle {
  return { tipo: 'sombra', figura: 'corvo', imagem: null, material: 'madeira', pecas: PECAS_DA_SOMBRA_PADRAO, luzMove: false, embaralho }
}

/** O aumento da sombra na fileira (a de fora da tabela conta como a do fundo). */
export function aumentoDaFileira(fileira: number): number {
  return AUMENTO_DA_FILEIRA[fileira] ?? AUMENTO_DA_FILEIRA[0] ?? 1
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : null
}

function imagemCurta(valor: unknown): string | null {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= IMAGEM_MAX ? valor : null
}

/** A sombra guardada, campo a campo (campo torto vira o padrão). `null` = não é sombra projetada. */
export function lerSombra(valor: unknown, lerImagem: (valor: unknown) => string | null = imagemCurta): SombraDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'sombra') return null
  return {
    tipo: 'sombra',
    figura: umDaLista(FIGURAS_DA_SOMBRA, valor.figura) ?? 'corvo',
    imagem: lerImagem(valor.imagem),
    material: umDaLista(MATERIAIS_DA_SOMBRA, valor.material) ?? 'madeira',
    pecas: inteiroEntre(valor.pecas, PECAS_DA_SOMBRA_MIN, PECAS_DA_SOMBRA_MAX) ?? PECAS_DA_SOMBRA_PADRAO,
    luzMove: valor.luzMove === true,
    embaralho: inteiroEntre(valor.embaralho, 1, SEMENTE_MAX) ?? 1,
  }
}

/** A sombra projetada do puzzle; `null` = ele é de outra mecânica. */
export function sombraDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): SombraDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'sombra') return null
  return lerSombra(futuro)
}

// ------------------------------------------------------------------ o segredo e o começo (só no host)

export interface SegredoDaSombra {
  /** A fileira de cada faixa (as da frente, embaralhadas). */
  fileiras: number[]
  casasCertas: number[]
  luzCerta: number
}

/** Em que fileira vai cada faixa, a casa certa de cada uma e a do lampião: tudo da semente. */
export function segredoDaSombra(sombra: Pick<SombraDoPuzzle, 'pecas' | 'luzMove' | 'embaralho'>): SegredoDaSombra {
  const sortear = sorteio(sombra.embaralho)
  // As fileiras da frente: com 1 recorte, a sombra dele é a que mais anda com o lampião.
  const fileiras = Array.from({ length: sombra.pecas }, (_, i) => FILEIRAS - sombra.pecas + i)
  for (let i = fileiras.length - 1; i > 0; i--) {
    const j = Math.floor(sortear() * (i + 1))
    const a = fileiras[i] ?? 0
    fileiras[i] = fileiras[j] ?? 0
    fileiras[j] = a
  }
  // A casa certa nunca é a da ponta: sempre dá para errar para os dois lados.
  const casasCertas = fileiras.map(() => 1 + Math.floor(sortear() * (CASAS_DO_TRILHO - 2)))
  const luzCerta = sombra.luzMove ? Math.floor(sortear() * CASAS_DA_LUZ) : MEIO_DA_LUZ
  return { fileiras, casasCertas, luzCerta }
}

function outraQue(sortear: () => number, certa: number, total: number): number {
  return (certa + 1 + Math.floor(sortear() * (total - 1))) % total
}

/** O começo: cada recorte tombado (giro 1 a 7) numa casa que não é a dele, e o lampião fora do lugar quando corre. */
export function comecoDaSombra(sombra: SombraDoPuzzle): SombraNoProgresso {
  const segredo = segredoDaSombra(sombra)
  const sortear = sorteio((sombra.embaralho ^ 0x5bd1e995) >>> 0 || 1)
  const giros = segredo.casasCertas.map(() => 1 + Math.floor(sortear() * (GIROS_DA_SOMBRA - 1)))
  const casas = segredo.casasCertas.map((certa) => outraQue(sortear, certa, CASAS_DO_TRILHO))
  const luz = sombra.luzMove ? outraQue(sortear, segredo.luzCerta, CASAS_DA_LUZ) : MEIO_DA_LUZ
  return { giros, casas, luz, movimentos: 0, ultimas: [] }
}

/** A bancada resolvida (o "Ver resolvido" do editor): tudo em pé, na casa certa, e o lampião no lugar. */
export function bancadaResolvida(sombra: SombraDoPuzzle): SombraNoProgresso {
  const segredo = segredoDaSombra(sombra)
  return { giros: segredo.casasCertas.map(() => 0), casas: [...segredo.casasCertas], luz: segredo.luzCerta, movimentos: 0, ultimas: [] }
}

/** A bancada de agora: a guardada, se casa com o puzzle; senão, o começo. Lampião parado fica no meio. */
export function bancadaNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'sombra'>, sombra: SombraDoPuzzle): SombraNoProgresso {
  const guardada = progresso.sombra
  const k = sombra.pecas
  if (
    guardada !== undefined &&
    guardada.giros.length === k &&
    guardada.casas.length === k &&
    guardada.giros.every((giro) => inteiroEntre(giro, 0, GIROS_DA_SOMBRA - 1) !== null) &&
    guardada.casas.every((casa) => inteiroEntre(casa, 0, CASAS_DO_TRILHO - 1) !== null) &&
    inteiroEntre(guardada.luz, 0, CASAS_DA_LUZ - 1) !== null
  ) {
    return {
      giros: [...guardada.giros],
      casas: [...guardada.casas],
      luz: sombra.luzMove ? guardada.luz : MEIO_DA_LUZ,
      movimentos: guardada.movimentos,
      ultimas: guardada.ultimas.filter((ultima) => ultima.peca === ALVO_DA_LUZ || (ultima.peca >= 0 && ultima.peca < k)),
    }
  }
  return comecoDaSombra(sombra)
}

// ------------------------------------------------------------------ a regra

/** Quanto a sombra de cada recorte está fora do lugar, em unidades do quadro (0 = no lugar). */
export function desviosDaSombra(bancada: Pick<SombraNoProgresso, 'casas' | 'luz'>, segredo: SegredoDaSombra): number[] {
  return bancada.casas.map((casa, i) => (casa - (segredo.casasCertas[i] ?? 0)) * PASSO_DA_SOMBRA + (1 - aumentoDaFileira(segredo.fileiras[i] ?? 0)) * (bancada.luz - segredo.luzCerta) * PASSO_DA_LUZ)
}

/** A figura fecha: todo recorte em pé e toda sombra no lugar dela na moldura. */
export function sombraCerta(bancada: Pick<SombraNoProgresso, 'giros' | 'casas' | 'luz'>, sombra: SombraDoPuzzle): boolean {
  if (!bancada.giros.every((giro) => giro % GIROS_DA_SOMBRA === 0)) return false
  return desviosDaSombra(bancada, segredoDaSombra(sombra)).every((desvio) => Math.abs(desvio) < FOLGA)
}

/**
 * Mexe um recorte (ou o lampião, `ALVO_DA_LUZ`): a casa e o giro novos, em
 * valores absolutos (dois jogadores no mesmo recorte: vale o último). `null` =
 * pedido torto (fora do trilho, giro no lampião, lampião que não corre). Pedido
 * que não muda nada vale, mas não conta movimento.
 */
export function mexerNaBancada(bancada: SombraNoProgresso, sombra: SombraDoPuzzle, alvo: number, casa: number | undefined, giro: number | undefined, quem: QuemMexe): SombraNoProgresso | null {
  if (alvo === ALVO_DA_LUZ) {
    if (!sombra.luzMove || giro !== undefined || casa === undefined || inteiroEntre(casa, 0, CASAS_DA_LUZ - 1) === null) return null
    const mudou = casa !== bancada.luz
    return { ...bancada, luz: casa, movimentos: Math.min(MOVIMENTOS_MAX, bancada.movimentos + (mudou ? 1 : 0)), ultimas: mudou ? comUltima(bancada.ultimas, ALVO_DA_LUZ, quem) : bancada.ultimas }
  }
  if (inteiroEntre(alvo, 0, sombra.pecas - 1) === null || (casa === undefined && giro === undefined)) return null
  if (casa !== undefined && inteiroEntre(casa, 0, CASAS_DO_TRILHO - 1) === null) return null
  if (giro !== undefined && inteiroEntre(giro, 0, GIROS_DA_SOMBRA - 1) === null) return null
  const casas = [...bancada.casas]
  const giros = [...bancada.giros]
  if (casa !== undefined) casas[alvo] = casa
  if (giro !== undefined) giros[alvo] = giro
  const mudou = casas[alvo] !== bancada.casas[alvo] || giros[alvo] !== bancada.giros[alvo]
  return { ...bancada, casas, giros, movimentos: Math.min(MOVIMENTOS_MAX, bancada.movimentos + (mudou ? 1 : 0)), ultimas: mudou ? comUltima(bancada.ultimas, alvo, quem) : bancada.ultimas }
}

// ------------------------------------------------------------------ a vista e o que a tela prevê

/** A bancada para o jogador, por lista branca: o desvio de cada sombra (o que a parede mostra), nunca o segredo. */
export function sombraNaVista(sombra: SombraDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'sombra'>, bancada: SombraNoProgresso = bancadaNoProgresso(progresso, sombra)): SombraNaVista {
  const segredo = segredoDaSombra(sombra)
  const desvios = desviosDaSombra(bancada, segredo)
  return {
    figura: sombra.figura,
    imagem: sombra.figura === 'imagem' ? sombra.imagem : null,
    material: sombra.material,
    luzMove: sombra.luzMove,
    luz: bancada.luz,
    movimentos: bancada.movimentos,
    pecas: bancada.casas.map((casa, i) => ({ fileira: segredo.fileiras[i] ?? 0, casa, giro: bancada.giros[i] ?? 0, desvio: Math.round((desvios[i] ?? 0) * 10) / 10 })),
    ultimas: bancada.ultimas.map((ultima) => ({ peca: ultima.peca, por: ultima.por.nome })),
  }
}

/**
 * O lance previsto na tela, sem esperar o host e sem o segredo: uma casa do
 * trilho anda a sombra `PASSO_DA_SOMBRA`; uma casa do lampião anda a sombra de
 * cada fileira `(1 - m) × PASSO_DA_LUZ`.
 */
export function preverNaVista(vista: SombraNaVista, alvo: number, casa: number | undefined, giro: number | undefined): SombraNaVista {
  if (alvo === ALVO_DA_LUZ) {
    if (casa === undefined || casa === vista.luz) return vista
    const lances = casa - vista.luz
    return { ...vista, luz: casa, movimentos: vista.movimentos + 1, pecas: vista.pecas.map((peca) => ({ ...peca, desvio: peca.desvio + (1 - aumentoDaFileira(peca.fileira)) * lances * PASSO_DA_LUZ })) }
  }
  const atual = vista.pecas[alvo]
  if (atual === undefined) return vista
  const nova = { ...atual, casa: casa ?? atual.casa, giro: giro ?? atual.giro, desvio: atual.desvio + ((casa ?? atual.casa) - atual.casa) * PASSO_DA_SOMBRA }
  if (nova.casa === atual.casa && nova.giro === atual.giro) return vista
  return { ...vista, movimentos: vista.movimentos + 1, pecas: vista.pecas.map((peca, i) => (i === alvo ? nova : peca)) }
}

/** Quantos recortes estão em pé e com a sombra no lugar (só para o mestre). */
export function recortesNoLugar(vista: Pick<SombraNaVista, 'pecas'>): number {
  return vista.pecas.filter((peca) => peca.giro === 0 && Math.abs(peca.desvio) < FOLGA).length
}

/** O progresso para o mestre (ficha do desafio): os movimentos e quantos recortes já estão no lugar. */
export function textoDaBancada(sombra: SombraDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'sombra' | 'resolvido'>): string {
  const vista = sombraNaVista(sombra, progresso)
  const movimentos = `${vista.movimentos} ${vista.movimentos === 1 ? 'movimento' : 'movimentos'}`
  if (progresso.resolvido) return `Resolvido em ${movimentos}.`
  const certos = recortesNoLugar(vista)
  const luz = sombra.luzMove ? (bancadaNoProgresso(progresso, sombra).luz === segredoDaSombra(sombra).luzCerta ? '; o lampião está no lugar' : '; o lampião está fora do lugar') : ''
  return `${movimentos}; ${certos} de ${sombra.pecas} ${sombra.pecas === 1 ? 'recorte' : 'recortes'} no lugar${luz}.`
}
