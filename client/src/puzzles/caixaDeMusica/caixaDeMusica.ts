/**
 * A CAIXA DE MÚSICA (29/11, o 8º da `docs/design/puzzles/FILA.md`): um
 * cilindro de latão com uma grade de furos (passos x lâminas do pente). O
 * jogador põe e tira pinos até a volta do cilindro tocar a melodia da
 * partitura; aí a tampa destrava. Ideia do RE3 e do Village; a arte, as
 * melodias e os nomes são nossos.
 *
 * O pino da casa `passo * notas + nota` toca a lâmina `nota` no passo `passo`.
 * A melodia tem uma nota (ou pausa) por passo; a caixa cede quando os pinos
 * ligados são exatamente os da melodia (nem um a mais, nem um a menos).
 *
 * O começo sai da semente (`embaralho`): parte dos pinos certos caiu e alguns
 * estão em furos errados, nunca já resolvido. Se o mestre trocar a melodia, a
 * escala ou os passos no meio do jogo, a grade muda e o cilindro volta ao
 * começo (o progresso guarda a forma da grade).
 *
 * Os tipos moram em `tipos.ts` (o contrato); a música e as receitas do som,
 * em `musica.ts`.
 *
 * Puro: sem React, sem rede.
 */
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { comUltima } from '../deslizantes/deslizantes'
import { ESCALAS_DA_CAIXA_DE_MUSICA, MATERIAIS_DA_CAIXA_DE_MUSICA, MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX } from '../tipos'
import type { AcaoNoPuzzle, CaixaDeMusicaDoPuzzle, CaixaDeMusicaNaVista, CaixaDeMusicaNoProgresso, EscalaDaCaixaDeMusica, MaterialDaCaixaDeMusica, PassosDaCaixaDeMusica, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { FABRICA_DA_CAIXA_DE_MUSICA, MELODIAS_DE_FABRICA, NOTAS_DA_ESCALA, PASSOS_DA_CAIXA_DE_MUSICA, PAUSA } from './musica'

export { sementeNova }

/** O nome da mecânica no editor e no painel do mestre. */
export const NOME_DA_CAIXA_DE_MUSICA = 'Caixa de música'
export const NOME_DO_MATERIAL_DA_CAIXA: Readonly<Record<MaterialDaCaixaDeMusica, string>> = { nogueira: 'Nogueira', ebano: 'Ébano' }
export const NOME_DA_ESCALA: Readonly<Record<EscalaDaCaixaDeMusica, string>> = { pentatonica: '5 lâminas (pentatônica)', maior: '8 lâminas (escala maior)' }

type AcaoNaCaixaDeMusica = Extract<AcaoNoPuzzle, { tipo: 'pino' }>

/** A caixa de música do puzzle; `null` = é outra mecânica. */
export function caixaDeMusicaDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): CaixaDeMusicaDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'caixaDeMusica') return null
  return lerCaixaDeMusica(futuro)
}

/** O teto da semente (o mesmo das peças giratórias). */
const SEMENTE_MAX = 0x7fffffff
/** Os pinos em furo errado no começo. */
const PINOS_ERRADOS_NO_COMECO = 3
const TENTATIVAS_DO_EMBARALHO = 24

export function caixaDeMusicaPadrao(embaralho: number = sementeNova()): CaixaDeMusicaDoPuzzle {
  const ninar = FABRICA_DA_CAIXA_DE_MUSICA.ninar
  return {
    tipo: 'caixaDeMusica',
    desenho: 'fabrica',
    fabrica: 'ninar',
    passos: ninar.passos,
    escala: ninar.escala,
    melodia: [...ninar.melodia],
    nomesDasNotas: true,
    partituraNaTampa: true,
    material: 'nogueira',
    embaralho,
  }
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string | number>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

/** A melodia guardada no tamanho da grade: nota fora do pente ou torta vira pausa. */
function melodiaLida(valor: unknown, passos: number, notas: number): number[] {
  const lida: readonly unknown[] = Array.isArray(valor) ? valor : []
  return Array.from({ length: passos }, (_, i) => {
    const nota = lida[i]
    return typeof nota === 'number' && Number.isInteger(nota) && nota >= 0 && nota < notas ? nota : PAUSA
  })
}

/** A caixa guardada, campo a campo (campo torto vira o padrão). `null` = não é caixa de música. */
export function lerCaixaDeMusica(valor: unknown): CaixaDeMusicaDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'caixaDeMusica') return null
  const passos = umDaLista(PASSOS_DA_CAIXA_DE_MUSICA, valor.passos) ?? 8
  const escala = umDaLista(ESCALAS_DA_CAIXA_DE_MUSICA, valor.escala) ?? 'pentatonica'
  const embaralho = typeof valor.embaralho === 'number' && Number.isInteger(valor.embaralho) && valor.embaralho > 0 && valor.embaralho <= SEMENTE_MAX ? valor.embaralho : 1
  return {
    tipo: 'caixaDeMusica',
    desenho: valor.desenho === 'montado' ? 'montado' : 'fabrica',
    fabrica: umDaLista(MELODIAS_DE_FABRICA, valor.fabrica) ?? 'ninar',
    passos,
    escala,
    melodia: melodiaLida(valor.melodia, passos, NOTAS_DA_ESCALA[escala].length),
    nomesDasNotas: valor.nomesDasNotas !== false,
    partituraNaTampa: valor.partituraNaTampa !== false,
    material: umDaLista(MATERIAIS_DA_CAIXA_DE_MUSICA, valor.material) ?? 'nogueira',
    embaralho,
  }
}

// ------------------------------------------------------------------ a grade e a melodia

export interface GradeDaCaixa {
  passos: PassosDaCaixaDeMusica
  escala: EscalaDaCaixaDeMusica
  notas: number
  melodia: readonly number[]
}

/** A melodia que vale: a de fábrica (com a escala e os passos dela) ou a do mestre. */
export function gradeDaCaixa(caixa: Pick<CaixaDeMusicaDoPuzzle, 'desenho' | 'fabrica' | 'passos' | 'escala' | 'melodia'>): GradeDaCaixa {
  const daFabrica = FABRICA_DA_CAIXA_DE_MUSICA[caixa.fabrica]
  const { passos, escala, melodia } = caixa.desenho === 'fabrica' ? daFabrica : caixa
  return { passos, escala, notas: NOTAS_DA_ESCALA[escala].length, melodia: melodiaLida(melodia, passos, NOTAS_DA_ESCALA[escala].length) }
}

export function formaDaGrade(grade: Pick<GradeDaCaixa, 'passos' | 'notas'>): string {
  return `${grade.passos}x${grade.notas}`
}

/** As casas que a melodia pede, em ordem. Vazio = a melodia só tem pausas (a caixa não fecha). */
export function pinosDaMelodia(grade: GradeDaCaixa): number[] {
  return grade.melodia.flatMap((nota, passo) => (nota === PAUSA ? [] : [passo * grade.notas + nota]))
}

/** As lâminas que tocam em cada passo, pelos pinos ligados (a volta do cilindro). */
export function notasPorPasso(pinos: readonly number[], grade: Pick<GradeDaCaixa, 'passos' | 'notas'>): number[][] {
  const porPasso = Array.from({ length: grade.passos }, (): number[] => [])
  for (const casa of pinos) porPasso[Math.floor(casa / grade.notas)]?.push(casa % grade.notas)
  return porPasso.map((notas) => notas.sort((a, b) => a - b))
}

function emOrdem(casas: Iterable<number>): number[] {
  return [...new Set(casas)].sort((a, b) => a - b)
}

/** Pôr ou tirar o pino de uma casa. Devolve uma cópia; casa fora da grade não muda nada. */
export function ligarPino(pinos: readonly number[], casa: number, ligado: boolean, grade: Pick<GradeDaCaixa, 'passos' | 'notas'>): number[] {
  if (!Number.isInteger(casa) || casa < 0 || casa >= grade.passos * grade.notas) return [...pinos]
  return ligado ? emOrdem([...pinos, casa]) : pinos.filter((outra) => outra !== casa)
}

function mesmasCasas(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((casa, i) => casa === b[i])
}

/** A volta toca a melodia: os pinos são exatamente os dela (e ela tem pelo menos uma nota). */
export function melodiaBate(pinos: readonly number[], grade: GradeDaCaixa): boolean {
  const alvo = pinosDaMelodia(grade)
  return alvo.length > 0 && mesmasCasas(emOrdem(pinos), alvo)
}

/**
 * O começo: cada pino certo fica ou cai pela semente (pelo menos um cai, se
 * houver dois ou mais) e alguns pinos vão para furos errados. Nunca começa
 * resolvido.
 */
export function comecoDaCaixa(caixa: Pick<CaixaDeMusicaDoPuzzle, 'desenho' | 'fabrica' | 'passos' | 'escala' | 'melodia' | 'embaralho'>): number[] {
  const grade = gradeDaCaixa(caixa)
  const alvo = pinosDaMelodia(grade)
  const total = grade.passos * grade.notas
  const livres = Array.from({ length: total }, (_, casa) => casa).filter((casa) => !alvo.includes(casa))
  const proximo = sorteio(caixa.embaralho)
  for (let tentativa = 0; tentativa < TENTATIVAS_DO_EMBARALHO; tentativa++) {
    const ficam = alvo.filter(() => proximo() < 0.5)
    const errados = new Set<number>()
    while (errados.size < Math.min(PINOS_ERRADOS_NO_COMECO, livres.length)) errados.add(livres[Math.floor(proximo() * livres.length)] ?? 0)
    const comeco = emOrdem([...ficam, ...errados])
    if (!melodiaBate(comeco, grade) && (alvo.length < 2 || ficam.length < alvo.length)) return comeco
  }
  // Um pino errado sempre desfaz a melodia (a grade tem mais furos que notas).
  return emOrdem(livres.slice(0, 1))
}

/** Os pinos de agora: os guardados, se a grade é a mesma; senão, o começo. */
export function pinosNoProgresso(progresso: CaixaDeMusicaNoProgresso | undefined, caixa: CaixaDeMusicaDoPuzzle): number[] {
  const grade = gradeDaCaixa(caixa)
  if (progresso !== undefined && progresso.grade === formaDaGrade(grade)) {
    const total = grade.passos * grade.notas
    return emOrdem(progresso.pinos.filter((casa) => Number.isInteger(casa) && casa >= 0 && casa < total))
  }
  return comecoDaCaixa(caixa)
}

/** Quantos furos já estão como a melodia pede (com pino ou vazios), só para o mestre. */
export function furosCertos(pinos: readonly number[], grade: GradeDaCaixa): { certos: number; total: number } {
  const alvo = new Set(pinosDaMelodia(grade))
  const postos = new Set(pinos)
  const total = grade.passos * grade.notas
  let certos = 0
  for (let casa = 0; casa < total; casa++) if (alvo.has(casa) === postos.has(casa)) certos += 1
  return { certos, total }
}

/** O último furo de cada pessoa na grade de agora (a grade trocou = ninguém mexeu nela ainda). */
function ultimasNoProgresso(progresso: CaixaDeMusicaNoProgresso | undefined, grade: GradeDaCaixa): { peca: number; por: QuemMexe }[] {
  if (progresso?.grade !== formaDaGrade(grade)) return []
  const total = grade.passos * grade.notas
  return (progresso.ultimas ?? []).filter((ultima) => ultima.peca >= 0 && ultima.peca < total)
}

/**
 * O jogador pôs ou tirou um pino: o progresso novo (o movimento só conta se
 * mudou algo). `quem` mexeu passa a ter este furo como o último dele (sem
 * `quem`, como nos testes do cilindro, ninguém fica marcado).
 */
export function aplicarPino(progresso: CaixaDeMusicaNoProgresso | undefined, caixa: CaixaDeMusicaDoPuzzle, acao: AcaoNaCaixaDeMusica, quem?: QuemMexe): CaixaDeMusicaNoProgresso {
  const grade = gradeDaCaixa(caixa)
  const antes = pinosNoProgresso(progresso, caixa)
  const depois = ligarPino(antes, acao.casa, acao.ligado, grade)
  const mudou = !mesmasCasas(antes, depois)
  const movimentos = Math.min(MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX, (progresso?.grade === formaDaGrade(grade) ? progresso.movimentos : 0) + (mudou ? 1 : 0))
  const ultimas = ultimasNoProgresso(progresso, grade)
  return { grade: formaDaGrade(grade), pinos: depois, movimentos, ultimas: mudou && quem !== undefined ? comUltima(ultimas, acao.casa, quem) : ultimas }
}

/** O cilindro resolvido (os pinos da melodia), para o Ver resolvido do editor e a vitrine. `null` = a melodia só tem pausas. */
export function caixaDeMusicaResolvida(caixa: CaixaDeMusicaDoPuzzle): CaixaDeMusicaNoProgresso | null {
  const grade = gradeDaCaixa(caixa)
  const pinos = pinosDaMelodia(grade)
  return pinos.length === 0 ? null : { grade: formaDaGrade(grade), pinos, movimentos: 0 }
}

/** A melodia em uma linha, para a ficha e o painel do mestre ("Canção de ninar, 8 passos, 5 lâminas"). */
export function textoDaMelodia(caixa: CaixaDeMusicaDoPuzzle): string {
  const grade = gradeDaCaixa(caixa)
  const nome = caixa.desenho === 'fabrica' ? FABRICA_DA_CAIXA_DE_MUSICA[caixa.fabrica].nome : 'Melodia do mestre'
  const notas = pinosDaMelodia(grade).length
  return `${nome}, ${grade.passos} passos, ${grade.notas} lâminas, ${notas} ${notas === 1 ? 'nota' : 'notas'}`
}

/** O andamento para o mestre: os movimentos e quantos furos já estão como a melodia pede. */
export function textoDaCaixaDeMusica(caixa: CaixaDeMusicaDoPuzzle, progresso: ProgressoDoPuzzle): string {
  const grade = gradeDaCaixa(caixa)
  const doCilindro = progresso.caixaDeMusica?.grade === formaDaGrade(grade) ? progresso.caixaDeMusica : undefined
  const movimentos = doCilindro?.movimentos ?? 0
  const { certos, total } = furosCertos(pinosNoProgresso(doCilindro, caixa), grade)
  return `${movimentos} ${movimentos === 1 ? 'movimento' : 'movimentos'}; ${certos} de ${total} furos como a partitura pede`
}

/** A melodia nas notas da escala ("Lá Mi Sol Ré Mi Dó Ré —"), para o leitor de tela e a ficha. */
export function melodiaEmNotas(melodia: readonly number[], escala: EscalaDaCaixaDeMusica): string {
  const notas = NOTAS_DA_ESCALA[escala]
  return melodia.map((nota) => (nota === PAUSA ? 'pausa' : notas[nota]?.falado ?? 'pausa')).join(', ')
}

/** A caixa para o jogador, por lista branca: os pinos e a partitura (se está na tampa), nunca a semente. */
export function caixaDeMusicaNaVista(caixa: CaixaDeMusicaDoPuzzle, progresso: CaixaDeMusicaNoProgresso | undefined): CaixaDeMusicaNaVista {
  const grade = gradeDaCaixa(caixa)
  return {
    material: caixa.material,
    passos: grade.passos,
    escala: grade.escala,
    nomesDasNotas: caixa.nomesDasNotas,
    partitura: caixa.partituraNaTampa ? [...grade.melodia] : null,
    pinos: pinosNoProgresso(progresso, caixa),
    movimentos: progresso?.grade === formaDaGrade(grade) ? progresso.movimentos : 0,
    ultimas: ultimasNoProgresso(progresso, grade).map((ultima) => ({ peca: ultima.peca, por: ultima.por.nome })),
  }
}
