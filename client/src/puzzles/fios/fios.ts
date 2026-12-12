/**
 * FIOS E CONEXÕES (28/11, o 11º da `docs/design/puzzles/FILA.md`): um painel
 * elétrico na parede, com uma grade de 4 x 4 a 8 x 8, em dois modos.
 *
 * GIRAR: cada casa tem uma peça de fio de cobre (reta, curva, tê ou cruz), uma
 * fonte (o borne que dá a corrente) ou uma lâmpada. Duas casas vizinhas se ligam
 * quando as duas têm saída uma para a outra, e a corrente corre por tudo o que
 * está ligado a uma fonte. Resolve quando todas as lâmpadas acendem. Com as
 * cores, cada lâmpada pede a fonte da cor dela, e uma rede com fontes de duas
 * cores dá curto (nada acende nela).
 *
 * PARES: terminais de cor aos pares. O jogador puxa o fio de um terminal até o
 * outro da mesma cor, de casa vizinha em casa vizinha; um fio não passa por casa
 * de outro nem por terminal de outra cor (não cruza). Resolve com todos os pares
 * ligados e, com `cobrir`, com toda casa com fio.
 *
 * Tudo à vista: a tela calcula a corrente e os fios com a mesma regra do host
 * (`energiaDaPlaca`, `estadoDosPares`, `conferirCaminho`). Só o host guarda a
 * semente, o embaralho e a solução.
 *
 * Puro: sem React, sem rede.
 *
 * Os pedaços de baixo moram em `doFios/` (a grade e as peças, a corrente, os
 * pares, a placa e a busca dos pares); este arquivo é a porta e reexporta tudo.
 */
import { comUltima, ENCAIXE_DA_PECA_QUE_FALTA } from '../deslizantes/deslizantes'
import { sementeNova, sorteio } from '../giratorias/giratorias'
import { CORES_DOS_FIOS, DESENHOS_DOS_FIOS, FONTES_DOS_FIOS_MAX, FORMAS_DO_FIO, GIROS_DO_FIO, LADO_DOS_FIOS_MAX, LADO_DOS_FIOS_MIN, LADO_DOS_FIOS_PADRAO, MATERIAIS_DOS_FIOS, MODOS_DOS_FIOS, PARES_DOS_FIOS_MIN, PLACAS_DE_FABRICA, TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_MIN, ULTIMAS_DESLIZADAS_MAX } from '../tipos'
import type { EncaixeDoPuzzle, FiosDoPuzzle, FiosNaVista, FiosNoProgresso, FormaDoFio, MaterialDosFios, ModoDosFios, PecaDeFio, PecaQueFaltaNaVista, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { ALTURA_DO_QUADRO, GRADE, LARGURA_DO_QUADRO } from './arte'
import { buscarPares, type BuscaDosPares } from './doFios/buscaDosPares'
import { energiaDaPlaca, todasAcesas, type EnergiaDaPlaca } from './doFios/corrente'
import { formaQueGira, lampadasMaxDoLado, paresMaxDoLado, periodoDaForma } from './doFios/grade'
import { conferirCaminho, estadoDosPares, paresDaPlaca, terminaisSemPar, type EstadoDosPares } from './doFios/pares'
import { placaDosFios, type PlacaDosFios } from './doFios/placa'
import { PLACAS } from './placas'

export { buscarPares, type BuscaDosPares } from './doFios/buscaDosPares'
export { energiaDaPlaca, todasAcesas, type EnergiaDaPlaca, type LigacaoComCorrente } from './doFios/corrente'
export { formaQueGira, ladoEntre, lampadasMaxDoLado, paresMaxDoLado, periodoDaForma, saidasDaPeca, SEM_COR } from './doFios/grade'
export { conferirCaminho, estadoDosPares, paresDaPlaca, parLigado, terminaisSemPar, type EstadoDosPares, type ParDeFios } from './doFios/pares'
export { placaDosFios, placaSemFusivel, type PlacaDosFios } from './doFios/placa'

export const NOME_DOS_FIOS = 'Fios e conexões'
export const NOME_DO_MATERIAL_DOS_FIOS: Readonly<Record<MaterialDosFios, string>> = { latao: 'Latão', ferro: 'Ferro' }
export const NOME_DO_MODO_DOS_FIOS: Readonly<Record<ModoDosFios, string>> = { girar: 'Girar peças', pares: 'Ligar pares' }
export const NOME_DA_FORMA_DO_FIO: Readonly<Record<FormaDoFio, string>> = { fonte: 'Fonte', destino: 'Lâmpada', reta: 'Reta', curva: 'Curva', te: 'Tê', cruz: 'Cruz', terminal: 'Terminal' }
/** O nome de cada cor, no masculino ("fio vermelho", "terminal azul"). */
export const NOME_DA_COR_DO_FIO: readonly string[] = ['vermelho', 'azul', 'verde', 'amarelo', 'violeta', 'laranja']
export const NOME_DO_LADO_DO_FIO: readonly string[] = ['para cima', 'para a direita', 'para baixo', 'para a esquerda']
export const MOVIMENTOS_DOS_FIOS_MAX = 1_000_000

const SEMENTE_MAX = 0x7fffffff

export function fiosPadrao(embaralho: number = sementeNova()): FiosDoPuzzle {
  const semente = ((Math.imul(embaralho, 2654435761) >>> 0) % SEMENTE_MAX) || 1
  return { tipo: 'fios', modo: 'girar', desenho: 'fabrica', fabrica: 'elevador', lado: LADO_DOS_FIOS_PADRAO, quantos: 2, fontes: 1, semente, pecas: [], material: 'latao', cores: false, cobrir: true, embaralho }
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

/**
 * As peças guardadas, uma a uma: casa fora da grade ou repetida some; cada modo
 * fica só com as dele (no de pares, só terminais, e no máximo dois por cor).
 */
export function lerPecasDeFio(valor: unknown, lado: number, modo: ModoDosFios): PecaDeFio[] {
  if (!Array.isArray(valor)) return []
  const total = lado * lado
  const usadas = new Set<number>()
  const porCor = new Map<number, number>()
  const pecas: PecaDeFio[] = []
  for (const bruta of valor.slice(0, total)) {
    if (!isRecord(bruta)) continue
    const forma = umDaLista(FORMAS_DO_FIO, bruta.forma)
    const casa = inteiroEntre(bruta.casa, 0, total - 1)
    if (forma === undefined || casa === null || usadas.has(casa) || (modo === 'pares') !== (forma === 'terminal')) continue
    const temCor = forma === 'fonte' || forma === 'destino' || forma === 'terminal'
    const cor = temCor ? (inteiroEntre(bruta.cor, 0, CORES_DOS_FIOS - 1) ?? 0) : 0
    if (forma === 'terminal') {
      const ja = porCor.get(cor) ?? 0
      if (ja >= 2) continue
      porCor.set(cor, ja + 1)
    }
    usadas.add(casa)
    pecas.push({ forma, casa, giro: forma === 'terminal' || forma === 'cruz' ? 0 : (inteiroEntre(bruta.giro, 0, GIROS_DO_FIO - 1) ?? 0), fixa: !formaQueGira(forma) || bruta.fixa === true, cor })
  }
  return pecas
}

/** Os fios guardados, campo a campo (campo torto vira o padrão). `null` = não é fios e conexões. */
export function lerFios(valor: unknown): FiosDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'fios') return null
  const desenho = umDaLista(DESENHOS_DOS_FIOS, valor.desenho) ?? 'fabrica'
  const fabrica = umDaLista(PLACAS_DE_FABRICA, valor.fabrica) ?? 'elevador'
  // A placa de fábrica decide o modo.
  const modo = desenho === 'fabrica' ? PLACAS[fabrica].modo : (umDaLista(MODOS_DOS_FIOS, valor.modo) ?? 'girar')
  const lado = inteiroEntre(valor.lado, LADO_DOS_FIOS_MIN, LADO_DOS_FIOS_MAX) ?? LADO_DOS_FIOS_PADRAO
  const quantos = modo === 'pares' ? (inteiroEntre(valor.quantos, PARES_DOS_FIOS_MIN, paresMaxDoLado(lado)) ?? Math.min(4, paresMaxDoLado(lado))) : (inteiroEntre(valor.quantos, 1, lampadasMaxDoLado(lado)) ?? Math.min(2, lampadasMaxDoLado(lado)))
  return {
    tipo: 'fios',
    modo,
    desenho,
    fabrica,
    lado,
    quantos,
    fontes: inteiroEntre(valor.fontes, 1, FONTES_DOS_FIOS_MAX) ?? 1,
    semente: inteiroEntre(valor.semente, 1, SEMENTE_MAX) ?? 1,
    pecas: lerPecasDeFio(valor.pecas, lado, modo),
    material: umDaLista(MATERIAIS_DOS_FIOS, valor.material) ?? 'latao',
    cores: valor.cores === true,
    cobrir: valor.cobrir !== false,
    embaralho: inteiroEntre(valor.embaralho, 1, SEMENTE_MAX) ?? 1,
    // Só o `true` vale; ausente (o puzzle salvo antes de 29/11) continua sem o campo, igual ao que era.
    ...(valor.pecaFora === true ? { pecaFora: true as const } : {}),
  }
}

/** Os fios do puzzle; `null` = ele é de outra mecânica. */
export function fiosDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): FiosDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'fios') return null
  return lerFios(futuro)
}

// ------------------------------------------------------------------ o começo, o progresso e a regra (só no host)

/** O índice (na placa) de cada peça que o jogador gira: o número dela nas ações é a posição nesta lista. */
export function indicesQueGiram(pecas: readonly Pick<PecaDeFio, 'forma' | 'fixa'>[]): number[] {
  return pecas.flatMap((peca, i) => (!peca.fixa && formaQueGira(peca.forma) ? [i] : []))
}

/** As peças como estão: as que giram no giro do estado, as fixas como o mestre deixou. */
export function pecasNoEstado(placa: Pick<PlacaDosFios, 'pecas'>, giros: readonly number[]): PecaDeFio[] {
  const pecas = placa.pecas.map((peca) => ({ ...peca }))
  indicesQueGiram(placa.pecas).forEach((indice, m) => {
    const peca = pecas[indice]
    if (peca !== undefined) pecas[indice] = { ...peca, giro: giros[m] ?? peca.giro }
  })
  return pecas
}

function resolvidoNosGiros(placa: PlacaDosFios, cores: boolean, giros: readonly number[]): boolean {
  return todasAcesas(energiaDaPlaca(placa.lado, pecasNoEstado(placa, giros), cores))
}

/** O começo: no modo girar, cada peça que gira num giro sorteado (nunca resolvido); no de pares, sem fio nenhum. */
export function comecoDosFios(fios: FiosDoPuzzle): FiosNoProgresso {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') return { giros: [], caminhos: paresDaPlaca(placa.pecas).map(() => []), movimentos: 0, ultimas: [] }
  const moveis = indicesQueGiram(placa.pecas)
  let giros = moveis.map((indice) => placa.pecas[indice]?.giro ?? 0)
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const sortear = sorteio(((fios.embaralho + tentativa * 0x9e3779b1) >>> 0) || 1)
    giros = moveis.map(() => Math.floor(sortear() * GIROS_DO_FIO))
    for (let volta = 0; volta < moveis.length * GIROS_DO_FIO && resolvidoNosGiros(placa, fios.cores, giros); volta++) {
      const m = volta % moveis.length
      giros[m] = ((giros[m] ?? 0) + 1) % GIROS_DO_FIO
    }
    if (!resolvidoNosGiros(placa, fios.cores, giros)) break
  }
  return { giros, caminhos: [], movimentos: 0, ultimas: [] }
}

/** Os pares: a solução conhecida (gerada e de fábrica) ou a que a busca acha (montada). */
export function solucaoDosPares(fios: FiosDoPuzzle): BuscaDosPares {
  const placa = placaDosFios(fios)
  if (placa.solucao !== null) return { tipo: 'achou', caminhos: placa.solucao.map((fio) => [...fio]) }
  return buscarPares(placa.lado, paresDaPlaca(placa.pecas), fios.cobrir)
}

/** A placa resolvida (o "Ver resolvido" do editor); `null` = a placa não tem solução (ou não deu para conferir). */
export function fiosResolvidos(fios: FiosDoPuzzle): FiosNoProgresso | null {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') {
    const busca = solucaoDosPares(fios)
    return busca.tipo === 'achou' ? { giros: [], caminhos: busca.caminhos, movimentos: 0, ultimas: [] } : null
  }
  const moveis = indicesQueGiram(placa.pecas)
  const giros = moveis.map((indice) => placa.pecas[indice]?.giro ?? 0)
  return moveis.length > 0 && resolvidoNosGiros(placa, fios.cores, giros) ? { giros, caminhos: [], movimentos: 0, ultimas: [] } : null
}

/** A placa de agora: o guardado, se casa com o puzzle (giros no lugar, fios que valem sem cruzar); senão, o começo. */
export function fiosNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'fios'>, fios: FiosDoPuzzle): FiosNoProgresso {
  const guardado = progresso.fios
  if (guardado === undefined) return comecoDosFios(fios)
  const placa = placaDosFios(fios)
  const ultimas = (n: number) => guardado.ultimas.filter((ultima) => ultima.peca >= 0 && ultima.peca < n)
  if (placa.modo === 'girar') {
    const moveis = indicesQueGiram(placa.pecas)
    if (guardado.giros.length === moveis.length && guardado.giros.every((giro) => inteiroEntre(giro, 0, GIROS_DO_FIO - 1) !== null)) {
      return { giros: [...guardado.giros], caminhos: [], movimentos: guardado.movimentos, ultimas: ultimas(moveis.length) }
    }
    return comecoDosFios(fios)
  }
  const pares = paresDaPlaca(placa.pecas)
  if (guardado.caminhos.length === pares.length) {
    const caminhos: number[][] = pares.map(() => [])
    const valem = guardado.caminhos.every((caminho, i) => {
      const conferido = conferirCaminho(placa.lado, pares, caminhos, i, caminho)
      if (conferido === null || conferido === 'ocupado') return false
      caminhos[i] = conferido
      return true
    })
    if (valem) return { giros: [], caminhos, movimentos: guardado.movimentos, ultimas: ultimas(pares.length) }
  }
  return comecoDosFios(fios)
}

function contar(estado: FiosNoProgresso, mudou: boolean, peca: number, quem: QuemMexe): Pick<FiosNoProgresso, 'movimentos' | 'ultimas'> {
  return { movimentos: Math.min(MOVIMENTOS_DOS_FIOS_MAX, estado.movimentos + (mudou ? 1 : 0)), ultimas: mudou ? comUltima(estado.ultimas, peca, quem).slice(-ULTIMAS_DESLIZADAS_MAX) : estado.ultimas }
}

/** Gira a peça `peca` (o número dela entre as que giram) para o giro absoluto `giro`. `null` = pedido torto (outro modo, peça que não existe). */
export function girarNaPlaca(estado: FiosNoProgresso, fios: FiosDoPuzzle, peca: number, giro: number, quem: QuemMexe): FiosNoProgresso | null {
  const placa = placaDosFios(fios)
  if (placa.modo !== 'girar' || inteiroEntre(giro, 0, GIROS_DO_FIO - 1) === null || indicesQueGiram(placa.pecas)[peca] === undefined) return null
  const giros = [...estado.giros]
  const mudou = giros[peca] !== giro
  giros[peca] = giro
  return { ...estado, giros, ...contar(estado, mudou, peca, quem) }
}

/** O fio do par `par` passa a ser `caminho`. `null` = torto; `ocupado` = cruza outro fio ou passa por terminal de outra cor. */
export function ligarNaPlaca(estado: FiosNoProgresso, fios: FiosDoPuzzle, par: number, caminho: readonly number[], quem: QuemMexe): FiosNoProgresso | 'ocupado' | null {
  const placa = placaDosFios(fios)
  if (placa.modo !== 'pares') return null
  const conferido = conferirCaminho(placa.lado, paresDaPlaca(placa.pecas), estado.caminhos, par, caminho)
  if (conferido === null || conferido === 'ocupado') return conferido
  const caminhos = estado.caminhos.map((fio) => [...fio])
  const antes = caminhos[par] ?? []
  const mudou = antes.length !== conferido.length || antes.some((casa, k) => casa !== conferido[k])
  caminhos[par] = conferido
  return { ...estado, caminhos, ...contar(estado, mudou, par, quem) }
}

/** A placa resolvida (a regra do host): todas as lâmpadas acesas, ou todos os pares ligados (e a placa coberta). */
export function fiosCertos(estado: Pick<FiosNoProgresso, 'giros' | 'caminhos'>, fios: FiosDoPuzzle, falta: PecaQueFaltaNaVista | null = null): boolean {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') return estadoDosPares(placa.lado, placa.pecas, estado.caminhos, fios.cobrir).resolvido
  // Sem o fusível no soquete, a corrente para ali: nada resolve.
  if (falta !== null && !falta.posta) return false
  return resolvidoNosGiros(placa, fios.cores, estado.giros)
}

// ------------------------------------------------------------------ o fusível que falta, fora do painel (29/11)

type EncaixeDePeca = Extract<EncaixeDoPuzzle, { jeito: 'peca' }>

/** O índice (na placa) do fusível que falta; `null` = sem `pecaFora`, no modo pares, ou a corrente não passa por cano nenhum. */
export function fusivelQueFalta(fios: FiosDoPuzzle): number | null {
  if (fios.pecaFora !== true) return null
  return placaDosFios(fios).fusivel ?? null
}

/** O id do item: o mesmo fusível para o mesmo metal em todos os painéis. */
export function idDoItemDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  return `item_fusivel_${fios.material}`
}

export function nomeDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  return fios.material === 'ferro' ? 'Fusível de ferro' : 'Fusível de latão'
}

export function descricaoDoFusivelQueFalta(fios: Pick<FiosDoPuzzle, 'material'>): string {
  const de = fios.material === 'ferro' ? 'de ferro' : 'de latão'
  return `Um fusível de vidro com as pontas ${de} e um fio fino por dentro. Parece faltar num painel de fios e conexões.`
}

/** O encaixe do fusível que falta: a peça certa é o item dele; `x`, `y` e `t` ficam no soquete, para o app que não conhece o fusível mostrar ao menos um encaixe no lugar. */
export function encaixeDoFusivelQueFalta(fios: FiosDoPuzzle): EncaixeDePeca | null {
  const indice = fusivelQueFalta(fios)
  const placa = placaDosFios(fios)
  const peca = indice === null ? undefined : placa.pecas[indice]
  if (peca === undefined) return null
  const passo = GRADE.lado / placa.lado
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return {
    id: ENCAIXE_DA_PECA_QUE_FALTA,
    x: arredondar(((GRADE.x + ((peca.casa % placa.lado) + 0.5) * passo) / LARGURA_DO_QUADRO) * 100),
    y: arredondar(((GRADE.y + (Math.floor(peca.casa / placa.lado) + 0.5) * passo) / ALTURA_DO_QUADRO) * 100),
    t: arredondar(Math.min(TAMANHO_DO_ENCAIXE_MAX, Math.max(TAMANHO_DO_ENCAIXE_MIN, (passo / LARGURA_DO_QUADRO) * 100))),
    forma: 'quadrado',
    jeito: 'peca',
    itemId: idDoItemDoFusivelQueFalta(fios),
  }
}

/** O encaixe do fusível guardado no puzzle; `null` = o painel não tem fusível fora (ou o arquivo veio sem ele). */
export function encaixeDoFusivelNoPuzzle(puzzle: Pick<Puzzle, 'encaixes'>, fios: FiosDoPuzzle): EncaixeDePeca | null {
  if (fusivelQueFalta(fios) === null) return null
  return puzzle.encaixes.find((encaixe): encaixe is EncaixeDePeca => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA && encaixe.jeito === 'peca') ?? null
}

/** O puzzle com o encaixe do fusível em dia com a placa (o metal muda o item; o modo pares e o fusível no painel tiram o encaixe). */
export function comFusivelQueFalta(puzzle: Puzzle): Puzzle {
  const fios = fiosDoPuzzle(puzzle)
  const outros = puzzle.encaixes.filter((encaixe) => encaixe.id !== ENCAIXE_DA_PECA_QUE_FALTA)
  const encaixe = fios === null ? null : encaixeDoFusivelQueFalta(fios)
  if (encaixe === null) return outros.length === puzzle.encaixes.length ? puzzle : { ...puzzle, encaixes: outros }
  return { ...puzzle, encaixes: [encaixe, ...outros] }
}

/** O fusível que falta agora: o índice dele e se já foi encaixado; `null` = nada falta (ou o arquivo veio sem o encaixe). */
export function faltaNosFios(puzzle: Pick<Puzzle, 'encaixes'>, fios: FiosDoPuzzle, progresso: Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): PecaQueFaltaNaVista | null {
  const encaixe = encaixeDoFusivelNoPuzzle(puzzle, fios)
  const peca = fusivelQueFalta(fios)
  if (encaixe === null || peca === null) return null
  const encaixes = progresso.encaixes ?? {}
  return { peca, posta: Object.hasOwn(encaixes, encaixe.id) && (encaixes[encaixe.id] ?? null) !== null }
}

// ------------------------------------------------------------------ a vista e o que a tela prevê

/** A placa para o jogador, por lista branca: as peças no giro de agora e os fios, nunca a semente nem a solução. */
export function fiosNaVista(fios: FiosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'fios'>, estado: FiosNoProgresso = fiosNoProgresso(progresso, fios), falta: PecaQueFaltaNaVista | null = null): FiosNaVista {
  const placa = placaDosFios(fios)
  const moveis = indicesQueGiram(placa.pecas)
  const vista: FiosNaVista = {
    modo: placa.modo,
    material: fios.material,
    lado: placa.lado,
    cores: fios.cores,
    cobrir: fios.cobrir,
    pecas: placa.pecas.map((peca, i) => {
      const m = moveis.indexOf(i)
      return { forma: peca.forma, casa: peca.casa, giro: m >= 0 ? (estado.giros[m] ?? peca.giro) : peca.giro, cor: peca.cor, movel: m >= 0 ? m : null }
    }),
    caminhos: placa.modo === 'pares' ? estado.caminhos.map((fio) => [...fio]) : [],
    movimentos: estado.movimentos,
    ultimas: estado.ultimas.map((ultima) => ({ peca: ultima.peca, por: ultima.por.nome })),
  }
  if (falta !== null) vista.pecaQueFalta = { ...falta }
  return vista
}

/** O índice do fusível que ainda falta na vista; `null` = está no soquete (ou não há). */
export function fusivelForaDaVista(vista: Pick<FiosNaVista, 'pecaQueFalta'>): number | null {
  return vista.pecaQueFalta === undefined || vista.pecaQueFalta.posta ? null : vista.pecaQueFalta.peca
}

/** A corrente da vista (a tela calcula a mesma que o host); o soquete vazio não conduz. */
export function energiaDaVista(vista: Pick<FiosNaVista, 'lado' | 'pecas' | 'cores' | 'pecaQueFalta'>): EnergiaDaPlaca {
  const fora = fusivelForaDaVista(vista)
  return energiaDaPlaca(vista.lado, fora === null ? vista.pecas : vista.pecas.map((peca, i) => (i === fora ? { ...peca, casa: -1 } : peca)), vista.cores)
}

/** Os pares da vista: quais estão ligados e quantas casas têm fio. */
export function paresDaVista(vista: Pick<FiosNaVista, 'lado' | 'pecas' | 'caminhos' | 'cobrir'>): EstadoDosPares {
  return estadoDosPares(vista.lado, vista.pecas, vista.caminhos, vista.cobrir)
}

/** O giro previsto na tela, sem esperar o host: `null` = a peça não gira. */
export function preverGiro(vista: FiosNaVista, peca: number, giro: number): FiosNaVista | null {
  const atual = vista.pecas.find((p) => p.movel === peca)
  if (atual === undefined || !formaQueGira(atual.forma)) return null
  if (atual.giro === giro) return vista
  return { ...vista, movimentos: vista.movimentos + 1, pecas: vista.pecas.map((p) => (p === atual ? { ...p, giro } : p)) }
}

/** O fio previsto na tela: `null` = torto, `ocupado` = cruza (o host recusaria). */
export function preverCaminho(vista: FiosNaVista, par: number, caminho: readonly number[]): FiosNaVista | 'ocupado' | null {
  const conferido = conferirCaminho(vista.lado, paresDaPlaca(vista.pecas), vista.caminhos, par, caminho)
  if (conferido === null || conferido === 'ocupado') return conferido
  const antes = vista.caminhos[par] ?? []
  if (antes.length === conferido.length && antes.every((casa, k) => casa === conferido[k])) return vista
  return { ...vista, movimentos: vista.movimentos + 1, caminhos: vista.caminhos.map((fio, i) => (i === par ? conferido : fio)) }
}

/** A vista resolvida (a tela acende tudo). */
export function vistaResolvida(vista: FiosNaVista): boolean {
  return vista.modo === 'pares' ? paresDaVista(vista).resolvido : todasAcesas(energiaDaVista(vista))
}

// ------------------------------------------------------------------ os textos do mestre

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** O nome da placa: a de fábrica, "Gerada" ou "Montada por você". */
export function nomeDaPlaca(fios: Pick<FiosDoPuzzle, 'desenho' | 'fabrica'>): string {
  return fios.desenho === 'fabrica' ? PLACAS[fios.fabrica].nome : fios.desenho === 'gerado' ? 'Gerada' : 'Montada por você'
}

/** A placa numa linha (a barra do editor e a ficha): "Painel do elevador, 5 x 5: girar peças, 1 fonte e 2 lâmpadas". */
export function textoDaPlaca(fios: FiosDoPuzzle): string {
  const placa = placaDosFios(fios)
  const nome = nomeDaPlaca(fios)
  if (placa.modo === 'pares') return `${nome}, ${placa.lado} x ${placa.lado}: ligar ${plural(paresDaPlaca(placa.pecas).length, 'par', 'pares')}${fios.cobrir ? ', cobrindo a placa toda' : ''}`
  const fontes = placa.pecas.filter((peca) => peca.forma === 'fonte').length
  const lampadas = placa.pecas.filter((peca) => peca.forma === 'destino').length
  return `${nome}, ${placa.lado} x ${placa.lado}: girar peças, ${plural(fontes, 'fonte', 'fontes')} e ${plural(lampadas, 'lâmpada', 'lâmpadas')}${fios.cores && fontes > 1 ? ', com cores' : ''}`
}

/** Quantos giros de 90 graus (pelo lado mais curto) separam o começo da placa resolvida. */
export function girosAteResolver(fios: FiosDoPuzzle): number {
  const placa = placaDosFios(fios)
  const comeco = comecoDosFios(fios)
  return indicesQueGiram(placa.pecas).reduce((soma, indice, m) => {
    const peca = placa.pecas[indice]
    if (peca === undefined) return soma
    const periodo = periodoDaForma(peca.forma)
    const d = ((((peca.giro - (comeco.giros[m] ?? 0)) % periodo) + periodo) % periodo)
    return soma + Math.min(d, periodo - d)
  }, 0)
}

/** A conferência do editor: tem solução e qual, ou o que falta. */
export function textoDaConferencia(fios: FiosDoPuzzle): string {
  const placa = placaDosFios(fios)
  if (placa.modo === 'pares') {
    const soltos = terminaisSemPar(placa.pecas)
    const pares = paresDaPlaca(placa.pecas)
    if (soltos.length > 0) return `Falta o outro terminal ${soltos.map((cor) => NOME_DA_COR_DO_FIO[cor] ?? '').join(', ')}: cada cor precisa de dois.`
    if (pares.length === 0) return 'Ponha pelo menos um par de terminais da mesma cor na grade.'
    const busca = solucaoDosPares(fios)
    if (busca.tipo === 'sem') return `Sem solução: não há como ligar todos os pares sem cruzar${fios.cobrir ? ' cobrindo a placa toda' : ''}. Mude um terminal de lugar${fios.cobrir ? ' ou desligue "Toda casa com fio"' : ''}.`
    if (busca.tipo === 'incerto') return 'Terminais demais para conferir tudo: teste como jogador antes de usar.'
    return `Tem solução: Ver resolvido mostra um jeito de ligar ${pares.length === 1 ? 'o par' : `os ${pares.length} pares`}${fios.cobrir ? ' cobrindo a placa toda' : ''}.`
  }
  if (!placa.pecas.some((peca) => peca.forma === 'fonte')) return 'Falta a fonte: ponha uma na grade.'
  if (!placa.pecas.some((peca) => peca.forma === 'destino')) return 'Falta uma lâmpada: ponha pelo menos uma na grade.'
  if (indicesQueGiram(placa.pecas).length === 0) return 'Nenhuma peça gira: deixe o jogador girar pelo menos uma.'
  const energia = energiaDaPlaca(placa.lado, placa.pecas, fios.cores)
  if (!todasAcesas(energia)) return `Sem solução: com as peças como você montou, ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acende', 'lâmpadas acendem')}${energia.emCurto.length > 0 ? ' e há curto entre cores' : ''}. Monte a placa já resolvida.`
  return `Tem solução: a placa resolvida pede ${plural(girosAteResolver(fios), 'giro', 'giros')} de 90 graus a partir do começo.`
}

/** O progresso para o mestre (ficha do desafio): os movimentos e quantas lâmpadas (ou pares) estão prontos. */
export function textoDosFios(fios: FiosDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'fios' | 'resolvido'> & Partial<Pick<ProgressoDoPuzzle, 'encaixes'>>): string {
  // O mestre não tem o puzzle aqui: o fusível conta pelo campo da placa e pelo encaixe no progresso.
  const indice = fusivelQueFalta(fios)
  const encaixes = progresso.encaixes ?? {}
  const posto = Object.hasOwn(encaixes, ENCAIXE_DA_PECA_QUE_FALTA) && (encaixes[ENCAIXE_DA_PECA_QUE_FALTA] ?? null) !== null
  const vista = fiosNaVista(fios, progresso, undefined, indice === null ? null : { peca: indice, posta: posto })
  if (indice !== null && !progresso.resolvido) {
    const energia = energiaDaVista(vista)
    return `${plural(vista.movimentos, 'movimento', 'movimentos')}; ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acesa', 'lâmpadas acesas')}${posto ? '; o fusível que faltava está no soquete' : '; o fusível que falta ainda não foi encaixado'}.`
  }
  const movimentos = plural(vista.movimentos, 'movimento', 'movimentos')
  if (progresso.resolvido) return `Resolvido em ${movimentos}.`
  if (vista.modo === 'pares') {
    const pares = paresDaVista(vista)
    return `${movimentos}; ${pares.ligados.filter(Boolean).length} de ${plural(pares.pares.length, 'par ligado', 'pares ligados')}${vista.cobrir ? `, ${pares.cobertas} de ${pares.total} casas com fio` : ''}.`
  }
  const energia = energiaDaVista(vista)
  return `${movimentos}; ${energia.acesas.length} de ${plural(energia.lampadas.length, 'lâmpada acesa', 'lâmpadas acesas')}${energia.emCurto.length > 0 ? ', com curto' : ''}.`
}
