/**
 * O LABIRINTO DA BOLINHA (28/11, o 9º da `docs/design/puzzles/FILA.md`): uma
 * caixa de madeira entalhada (ou de latão) com um labirinto e uma bolinha de
 * aço. O jogador inclina a caixa para um dos quatro lados e a bolinha rola até
 * bater numa parede. A saída é um buraco de latão: a bolinha que passa por ele
 * cai dentro e o puzzle resolve. Com os buracos ligados, a bolinha que passa
 * por um deles cai e volta (ao começo, ou para onde estava, como o mestre
 * escolher). Por lances: cabe na mesa por turno.
 *
 * O labirinto tem paredes finas entre as casas (um algarismo hexadecimal por
 * casa: 1 em cima, 2 à direita, 4 embaixo, 8 à esquerda). É um dos de fábrica
 * (`labirintos.ts`) ou sai da semente no lado pedido: um labirinto perfeito
 * cavado em profundidade, com algumas paredes a mais abertas, e a saída na casa
 * que pede mais inclinações. A busca em largura confere que a saída se alcança
 * de toda casa aonde a bolinha chega (sempre tem solução, nunca fica presa) e
 * dá o mínimo de inclinações, que só o mestre vê.
 *
 * Mora em `Puzzle.futuro = { tipo: 'bolinha', … }`. A vista leva o labirinto
 * (o jogador o vê), a bolinha e as contas; nunca a semente nem o mínimo.
 *
 * Puro: sem React, sem rede.
 */
import { sementeNova, sorteio } from '../giratorias/giratorias'
import {
  AO_CAIR_NA_BOLINHA,
  DESENHOS_DA_BOLINHA,
  DIRECOES_DA_BOLINHA,
  LABIRINTOS_DE_FABRICA,
  LADO_DA_BOLINHA_MAX,
  LADO_DA_BOLINHA_MIN,
  LADO_DA_BOLINHA_PADRAO,
  MATERIAIS_DA_BOLINHA,
  TEMPO_DA_BOLINHA_MAX,
} from '../tipos'
import type { AoCairNaBolinha, BolinhaDoPuzzle, BolinhaNaVista, BolinhaNoProgresso, DirecaoDaBolinha, LabirintoDeFabrica, MaterialDaBolinha, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { DESENHOS_DE_FABRICA } from './labirintos'

export const NOME_DA_BOLINHA = 'Labirinto da bolinha'

export const NOME_DO_MATERIAL_DA_BOLINHA: Readonly<Record<MaterialDaBolinha, string>> = { madeira: 'Madeira entalhada', latao: 'Latão' }
export const NOME_DO_AO_CAIR: Readonly<Record<AoCairNaBolinha, string>> = { comeco: 'Volta ao começo', antes: 'Volta para onde estava' }
export const NOME_DA_DIRECAO: Readonly<Record<DirecaoDaBolinha, string>> = { cima: 'para cima', direita: 'para a direita', baixo: 'para baixo', esquerda: 'para a esquerda' }
export const SETA_DA_DIRECAO: Readonly<Record<DirecaoDaBolinha, string>> = { cima: '↑', direita: '→', baixo: '↓', esquerda: '←' }

/** As paredes de uma casa, em bits (o algarismo hexadecimal da vista). */
export const BIT_DA_DIRECAO: Readonly<Record<DirecaoDaBolinha, number>> = { cima: 1, direita: 2, baixo: 4, esquerda: 8 }
const OPOSTA: Readonly<Record<DirecaoDaBolinha, DirecaoDaBolinha>> = { cima: 'baixo', direita: 'esquerda', baixo: 'cima', esquerda: 'direita' }
const TODAS_AS_PAREDES = 15

export const INCLINACOES_MAX = 999_999
const SEMENTE_MAX = 0x7fffffff
/** Quantos desenhos o gerador tenta por semente (fica o que pede mais inclinações). */
const TENTATIVAS_DO_GERADOR = 8
/** A fração das paredes de dentro que o gerador abre a mais (laços e salas: a bolinha corre mais longe e escolhe mais). */
const PAREDES_ABERTAS = 0.2

/** Quantas inclinações o gerador procura em cada lado: 7 no 5 x 5 e 23 no 9 x 9 (a dificuldade cresce com o tamanho). */
export function alvoDoLado(lado: number): number {
  return 4 * lado - 13
}

/** O labirinto pronto: as paredes de cada casa, os buracos ligados (em ordem), o começo e a saída. */
export interface Labirinto {
  lado: number
  paredes: readonly number[]
  buracos: readonly number[]
  inicio: number
  saida: number
}

export function bolinhaPadrao(semente: number = sementeNova()): BolinhaDoPuzzle {
  return { tipo: 'bolinha', desenho: 'fabrica', fabrica: 'claustro', lado: LADO_DA_BOLINHA_PADRAO, semente, material: 'madeira', buracos: false, aoCair: 'comeco', tempo: 0, recomecar: true }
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

/** A caixa guardada, campo a campo (campo torto vira o padrão). `null` = não é labirinto da bolinha. */
export function lerBolinha(valor: unknown): BolinhaDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'bolinha') return null
  const desenho = umDaLista(DESENHOS_DA_BOLINHA, valor.desenho) ?? 'fabrica'
  const fabrica = umDaLista(LABIRINTOS_DE_FABRICA, valor.fabrica) ?? 'claustro'
  // O desenhado à mão (29/11): sem um mapa que preste, parte do de fábrica escolhido.
  const mapa = mapaLido(valor.mapa) ?? (desenho === 'mao' ? [...DESENHOS_DE_FABRICA[fabrica].linhas] : null)
  return {
    tipo: 'bolinha',
    desenho,
    fabrica,
    lado: inteiroEntre(valor.lado, LADO_DA_BOLINHA_MIN, LADO_DA_BOLINHA_MAX) ?? LADO_DA_BOLINHA_PADRAO,
    semente: inteiroEntre(valor.semente, 1, SEMENTE_MAX) ?? 1,
    material: umDaLista(MATERIAIS_DA_BOLINHA, valor.material) ?? 'madeira',
    buracos: valor.buracos === true,
    aoCair: umDaLista(AO_CAIR_NA_BOLINHA, valor.aoCair) ?? 'comeco',
    tempo: inteiroEntre(valor.tempo, 0, TEMPO_DA_BOLINHA_MAX) ?? 0,
    recomecar: valor.recomecar !== false,
    // Castigar a queda (29/11) só entra ligado: a caixa salva antes relê igual.
    ...(valor.castigoNaQueda === true ? { castigoNaQueda: true } : {}),
    ...(mapa !== null ? { mapa } : {}),
  }
}

/** As letras do desenho: parede, passagem, começo, saída e buraco. */
const LETRAS_DO_MAPA = '# SEo'

/**
 * O desenho à mão guardado (29/11): (2L+1) linhas de (2L+1) letras, de 5 x 5 a
 * 9 x 9, com um começo e uma saída só. A borda e os pinos (pares nos dois eixos)
 * viram parede; a casa nunca é parede, e o traço entre casas só é parede ou
 * passagem. `null` = torto.
 */
export function mapaLido(valor: unknown): string[] | null {
  if (!Array.isArray(valor)) return null
  const linhasLidas: readonly unknown[] = valor
  const n = linhasLidas.length
  const lado = (n - 1) / 2
  if (!Number.isInteger(lado) || lado < LADO_DA_BOLINHA_MIN || lado > LADO_DA_BOLINHA_MAX) return null
  const linhas: string[] = []
  for (let y = 0; y < n; y++) {
    const linha = linhasLidas[y]
    if (typeof linha !== 'string' || linha.length !== n || [...linha].some((letra) => !LETRAS_DO_MAPA.includes(letra))) return null
    const borda = y === 0 || y === n - 1
    linhas.push(
      [...linha]
        .map((letra, x) => {
          if (borda || x === 0 || x === n - 1 || (x % 2 === 0 && y % 2 === 0)) return '#'
          if (x % 2 === 1 && y % 2 === 1) return letra === '#' ? ' ' : letra
          return letra === '#' ? '#' : ' '
        })
        .join(''),
    )
  }
  const todas = linhas.join('')
  if (todas.split('S').length !== 2 || todas.split('E').length !== 2) return null
  return linhas
}

/** O que a busca diz do desenho à mão: o mínimo de inclinações e se há casa sem volta; `null` = a bolinha não chega à saída. */
export function conferirMapa(mapa: readonly string[], aoCair: AoCairNaBolinha, buracos: boolean): { minimo: number; presa: boolean } | null {
  if (mapa.length === 0) return null
  const desenho = lerDesenho(mapa)
  const labirinto: Labirinto = { ...desenho, buracos: buracos ? desenho.buracos : [] }
  const minimo = minimoDeInclinacoes(labirinto, aoCair)
  if (minimo === null) return null
  return { minimo, presa: !semArmadilha(labirinto, aoCair) }
}

/** O labirinto da bolinha do puzzle; `null` = ele é de outra mecânica. */
export function bolinhaDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): BolinhaDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'bolinha') return null
  return lerBolinha(futuro)
}

// ------------------------------------------------------------------ a geometria e a regra de rolar

export function vizinha(casa: number, direcao: DirecaoDaBolinha, lado: number): number {
  return direcao === 'cima' ? casa - lado : direcao === 'baixo' ? casa + lado : direcao === 'direita' ? casa + 1 : casa - 1
}

export type FimDaRolagem = 'parou' | 'caiu' | 'saiu'

/** As casas por onde a bolinha passa (a de partida primeiro) e como a rolagem acaba. Caminho de uma casa só = não saiu do lugar. */
export interface Rolagem {
  caminho: number[]
  fim: FimDaRolagem
}

/**
 * A bolinha rola de `de` para `direcao` até bater numa parede. A borda é toda
 * parede, então ela nunca sai da caixa; passar pela saída ou por um buraco a
 * derruba ali mesmo. Não há como atravessar parede: só se anda para a casa ao
 * lado quando o lado da casa de agora está aberto.
 */
export function rolar(labirinto: Pick<Labirinto, 'lado' | 'paredes' | 'buracos' | 'saida'>, de: number, direcao: DirecaoDaBolinha): Rolagem {
  const bit = BIT_DA_DIRECAO[direcao]
  const caminho = [de]
  let atual = de
  // Cada casa é visitada uma vez no máximo: o laço sempre acaba.
  for (let passo = 0; passo < labirinto.lado; passo++) {
    if (((labirinto.paredes[atual] ?? TODAS_AS_PAREDES) & bit) !== 0) break
    const proxima = vizinha(atual, direcao, labirinto.lado)
    if (proxima < 0 || proxima >= labirinto.lado * labirinto.lado) break
    caminho.push(proxima)
    if (proxima === labirinto.saida) return { caminho, fim: 'saiu' }
    if (labirinto.buracos.includes(proxima)) return { caminho, fim: 'caiu' }
    atual = proxima
  }
  return { caminho, fim: 'parou' }
}

/** Onde a bolinha fica depois da rolagem: a casa onde parou, a saída, ou para onde ela volta depois de cair. */
export function paradaDaRolagem(rolagem: Rolagem, labirinto: Pick<Labirinto, 'inicio' | 'saida'>, aoCair: AoCairNaBolinha): number {
  if (rolagem.fim === 'saiu') return labirinto.saida
  if (rolagem.fim === 'caiu') return aoCair === 'comeco' ? labirinto.inicio : (rolagem.caminho[0] ?? labirinto.inicio)
  return rolagem.caminho.at(-1) ?? labirinto.inicio
}

// ------------------------------------------------------------------ a busca em largura

/** O caminho mais curto: as inclinações e as casas onde a bolinha para (do começo à saída). */
export interface SolucaoDaBolinha {
  direcoes: DirecaoDaBolinha[]
  paradas: number[]
}

const SAIU = -1

/** As 4 inclinações de cada casa: para onde a bolinha vai (`SAIU` = caiu na saída). Mexer no lugar não conta. */
function transicoes(labirinto: Labirinto, aoCair: AoCairNaBolinha, casa: number): { direcao: DirecaoDaBolinha; destino: number }[] {
  const saida: { direcao: DirecaoDaBolinha; destino: number }[] = []
  for (const direcao of DIRECOES_DA_BOLINHA) {
    const rolagem = rolar(labirinto, casa, direcao)
    if (rolagem.caminho.length === 1) continue
    const destino = rolagem.fim === 'saiu' ? SAIU : paradaDaRolagem(rolagem, labirinto, aoCair)
    if (destino !== casa) saida.push({ direcao, destino })
  }
  return saida
}

/** O caminho mais curto de `de` até a saída; `null` = a saída não se alcança dali. */
export function solucaoDaBolinha(labirinto: Labirinto, aoCair: AoCairNaBolinha, de: number = labirinto.inicio): SolucaoDaBolinha | null {
  const total = labirinto.lado * labirinto.lado
  const veio = new Int32Array(total).fill(-2)
  const pelo: (DirecaoDaBolinha | null)[] = new Array<DirecaoDaBolinha | null>(total).fill(null)
  veio[de] = -1
  const fila = [de]
  for (let i = 0; i < fila.length; i++) {
    const casa = fila[i] ?? de
    for (const { direcao, destino } of transicoes(labirinto, aoCair, casa)) {
      if (destino === SAIU) {
        const direcoes: DirecaoDaBolinha[] = [direcao]
        const paradas: number[] = [labirinto.saida, casa]
        for (let volta = casa; (veio[volta] ?? -1) >= 0; volta = veio[volta] ?? -1) {
          const antes = pelo[volta]
          if (antes !== null && antes !== undefined) direcoes.unshift(antes)
          paradas.push(veio[volta] ?? de)
        }
        return { direcoes, paradas: paradas.reverse() }
      }
      if ((veio[destino] ?? 0) !== -2) continue
      veio[destino] = casa
      pelo[destino] = direcao
      fila.push(destino)
    }
  }
  return null
}

/** O mínimo de inclinações do começo até a saída; `null` = sem solução. */
export function minimoDeInclinacoes(labirinto: Labirinto, aoCair: AoCairNaBolinha, de: number = labirinto.inicio): number | null {
  return solucaoDaBolinha(labirinto, aoCair, de)?.direcoes.length ?? null
}

/**
 * Toda casa aonde a bolinha chega a partir do começo ainda alcança a saída: a
 * bolinha nunca fica presa num canto sem volta. Monta o grafo uma vez e anda
 * para trás a partir da saída.
 */
export function semArmadilha(labirinto: Labirinto, aoCair: AoCairNaBolinha): boolean {
  const total = labirinto.lado * labirinto.lado
  const alcancadas: number[] = [labirinto.inicio]
  const visto = new Uint8Array(total)
  visto[labirinto.inicio] = 1
  const chegam: number[][] = Array.from({ length: total }, () => [])
  const levamASaida = new Uint8Array(total)
  for (let i = 0; i < alcancadas.length; i++) {
    const casa = alcancadas[i] ?? 0
    for (const { destino } of transicoes(labirinto, aoCair, casa)) {
      if (destino === SAIU) {
        levamASaida[casa] = 1
        continue
      }
      chegam[destino]?.push(casa)
      if (visto[destino] === 1) continue
      visto[destino] = 1
      alcancadas.push(destino)
    }
  }
  const fila = alcancadas.filter((casa) => levamASaida[casa] === 1)
  for (let i = 0; i < fila.length; i++) {
    for (const antes of chegam[fila[i] ?? 0] ?? []) {
      if (levamASaida[antes] === 1) continue
      levamASaida[antes] = 1
      fila.push(antes)
    }
  }
  return fila.length === alcancadas.length
}

// ------------------------------------------------------------------ os desenhos: de fábrica e gerado

/**
 * Um desenho em texto: (2L+1) linhas de (2L+1) letras. As casas ficam nas
 * posições ímpares; `#` é parede, espaço é passagem; `S` marca o começo, `E` a
 * saída e `o` um buraco (só vale com os buracos ligados).
 */
export function lerDesenho(linhas: readonly string[]): { lado: number; paredes: number[]; buracos: number[]; inicio: number; saida: number } {
  const lado = Math.floor(linhas.length / 2)
  const letra = (x: number, y: number) => linhas[y]?.[x] ?? '#'
  const paredes: number[] = []
  const buracos: number[] = []
  let inicio = 0
  let saida = lado * lado - 1
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const cx = 2 * x + 1
      const cy = 2 * y + 1
      let bits = 0
      if (letra(cx, cy - 1) === '#') bits |= BIT_DA_DIRECAO.cima
      if (letra(cx + 1, cy) === '#') bits |= BIT_DA_DIRECAO.direita
      if (letra(cx, cy + 1) === '#') bits |= BIT_DA_DIRECAO.baixo
      if (letra(cx - 1, cy) === '#') bits |= BIT_DA_DIRECAO.esquerda
      const casa = y * lado + x
      paredes.push(bits)
      const marca = letra(cx, cy)
      if (marca === 'S') inicio = casa
      else if (marca === 'E') saida = casa
      else if (marca === 'o') buracos.push(casa)
    }
  }
  return { lado, paredes, buracos, inicio, saida }
}

/** O desenho de volta em texto (para gerar os de fábrica e para a prova). */
export function desenhoEmTexto(labirinto: Labirinto, buracosDoDesenho: readonly number[] = labirinto.buracos): string[] {
  const { lado } = labirinto
  const linhas = Array.from({ length: 2 * lado + 1 }, () => Array.from({ length: 2 * lado + 1 }, () => '#'))
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const casa = y * lado + x
      const bits = labirinto.paredes[casa] ?? TODAS_AS_PAREDES
      const linha = linhas[2 * y + 1]
      if (linha === undefined) continue
      linha[2 * x + 1] = casa === labirinto.inicio ? 'S' : casa === labirinto.saida ? 'E' : buracosDoDesenho.includes(casa) ? 'o' : ' '
      if ((bits & BIT_DA_DIRECAO.direita) === 0 && x < lado - 1) linha[2 * x + 2] = ' '
      const embaixo = linhas[2 * y + 2]
      if (embaixo !== undefined && (bits & BIT_DA_DIRECAO.baixo) === 0 && y < lado - 1) embaixo[2 * x + 1] = ' '
    }
  }
  return linhas.map((linha) => linha.join(''))
}

/** Um labirinto perfeito (cada casa alcança cada outra por um só caminho), cavado em profundidade a partir de uma casa sorteada. */
function labirintoPerfeito(lado: number, sortear: () => number): number[] {
  const total = lado * lado
  const paredes = new Array<number>(total).fill(TODAS_AS_PAREDES)
  const visitada = new Uint8Array(total)
  const inicio = Math.floor(sortear() * total)
  const pilha = [inicio]
  visitada[inicio] = 1
  while (pilha.length > 0) {
    const casa = pilha[pilha.length - 1] ?? 0
    const x = casa % lado
    const livres = DIRECOES_DA_BOLINHA.filter((direcao) => {
      if ((direcao === 'esquerda' && x === 0) || (direcao === 'direita' && x === lado - 1)) return false
      const outra = vizinha(casa, direcao, lado)
      return outra >= 0 && outra < total && visitada[outra] === 0
    })
    if (livres.length === 0) {
      pilha.pop()
      continue
    }
    const direcao = livres[Math.floor(sortear() * livres.length)] ?? 'cima'
    const outra = vizinha(casa, direcao, lado)
    paredes[casa] = (paredes[casa] ?? TODAS_AS_PAREDES) & ~BIT_DA_DIRECAO[direcao]
    paredes[outra] = (paredes[outra] ?? TODAS_AS_PAREDES) & ~BIT_DA_DIRECAO[OPOSTA[direcao]]
    visitada[outra] = 1
    pilha.push(outra)
  }
  // Algumas paredes de dentro a mais, abertas: laços e corredores mais longos.
  for (let casa = 0; casa < total; casa++) {
    for (const direcao of ['direita', 'baixo'] as const) {
      const x = casa % lado
      if ((direcao === 'direita' && x === lado - 1) || (direcao === 'baixo' && casa + lado >= total)) continue
      if (((paredes[casa] ?? 0) & BIT_DA_DIRECAO[direcao]) === 0 || sortear() >= PAREDES_ABERTAS) continue
      const outra = vizinha(casa, direcao, lado)
      paredes[casa] = (paredes[casa] ?? TODAS_AS_PAREDES) & ~BIT_DA_DIRECAO[direcao]
      paredes[outra] = (paredes[outra] ?? TODAS_AS_PAREDES) & ~BIT_DA_DIRECAO[OPOSTA[direcao]]
    }
  }
  return paredes
}

/** Por onde as inclinações passam (a casa de partida não conta): os buracos rendem mais onde a bolinha passa muito. */
function trafego(labirinto: Labirinto): number[] {
  const total = labirinto.lado * labirinto.lado
  const conta = new Array<number>(total).fill(0)
  const visto = new Uint8Array(total)
  const fila = [labirinto.inicio]
  visto[labirinto.inicio] = 1
  for (let i = 0; i < fila.length; i++) {
    const casa = fila[i] ?? 0
    for (const direcao of DIRECOES_DA_BOLINHA) {
      const rolagem = rolar(labirinto, casa, direcao)
      for (const passou of rolagem.caminho.slice(1)) conta[passou] = (conta[passou] ?? 0) + 1
      if (rolagem.fim !== 'parou') continue
      const parou = rolagem.caminho.at(-1) ?? casa
      if (visto[parou] === 1) continue
      visto[parou] = 1
      fila.push(parou)
    }
  }
  return conta
}

/**
 * Os buracos: nas casas onde a bolinha mais passa, nunca nas que o caminho mais
 * curto atravessa (então ele continua valendo, e sempre tem solução). De 2 a 7,
 * conforme o lado.
 */
export function buracosParaOLabirinto(labirinto: Labirinto, sortear: () => number): number[] {
  const solucao = solucaoDaBolinha(labirinto, 'comeco')
  if (solucao === null) return []
  const protegidas = new Set<number>([labirinto.inicio, labirinto.saida])
  let de = labirinto.inicio
  for (const direcao of solucao.direcoes) {
    const rolagem = rolar(labirinto, de, direcao)
    for (const casa of rolagem.caminho) protegidas.add(casa)
    de = paradaDaRolagem(rolagem, labirinto, 'comeco')
  }
  const conta = trafego(labirinto)
  const candidatas = conta
    .map((vezes, casa) => ({ casa, vezes, desempate: sortear() }))
    .filter(({ casa, vezes }) => vezes > 0 && !protegidas.has(casa))
    .sort((a, b) => b.vezes - a.vezes || a.desempate - b.desempate)
  const quantos = Math.max(2, Math.min(7, Math.round(labirinto.lado * 0.7)))
  const buracos: number[] = []
  for (const { casa } of candidatas) {
    if (buracos.length >= quantos) break
    // Buracos colados um no outro escondem o desenho: um de cada vez, com uma casa de folga.
    if (buracos.some((outro) => Math.abs((outro % labirinto.lado) - (casa % labirinto.lado)) + Math.abs(Math.floor(outro / labirinto.lado) - Math.floor(casa / labirinto.lado)) < 2)) continue
    buracos.push(casa)
  }
  return buracos.sort((a, b) => a - b)
}

/**
 * O labirinto gerado: alguns desenhos da mesma semente, e fica o que pede mais
 * inclinações com a saída alcançável de toda casa. Os buracos vêm depois e não
 * tocam o caminho mais curto.
 */
export function gerarLabirinto(lado: number, semente: number, comBuracos: boolean): Labirinto {
  const sortear = sorteio(semente)
  const alvo = alvoDoLado(lado)
  // A nota de um desenho: a distância do mínimo até o alvo do lado (curto demais pesa o dobro).
  const nota = (minimo: number) => (minimo < alvo ? 2 * (alvo - minimo) : minimo - alvo)
  let melhor: { labirinto: Labirinto; minimo: number } | null = null
  let reserva: { labirinto: Labirinto; minimo: number } | null = null
  const total = lado * lado
  for (let tentativa = 0; tentativa < TENTATIVAS_DO_GERADOR; tentativa++) {
    const paredes = labirintoPerfeito(lado, sortear)
    const cantos = [0, lado - 1, total - lado, total - 1]
    const inicio = cantos[Math.floor(sortear() * cantos.length)] ?? 0
    const ordem = Array.from({ length: total }, (_, casa) => ({ casa, chave: sortear() })).sort((a, b) => a.chave - b.chave)
    for (const { casa: saida } of ordem) {
      if (saida === inicio) continue
      const labirinto: Labirinto = { lado, paredes, buracos: [], inicio, saida }
      const minimo = minimoDeInclinacoes(labirinto, 'comeco')
      if (minimo === null) continue
      if (reserva === null || nota(minimo) < nota(reserva.minimo)) reserva = { labirinto, minimo }
      if (melhor !== null && nota(minimo) >= nota(melhor.minimo)) continue
      if (semArmadilha(labirinto, 'comeco')) melhor = { labirinto, minimo }
    }
  }
  const escolhido = melhor ?? reserva
  const base: Labirinto = escolhido?.labirinto ?? { lado, paredes: new Array<number>(total).fill(0).map((_, casa) => bordas(casa, lado)), buracos: [], inicio: 0, saida: total - 1 }
  return comBuracos ? { ...base, buracos: buracosParaOLabirinto(base, sortear) } : base
}

/** Só as paredes da borda (o desenho de reserva, que nunca deveria precisar). */
function bordas(casa: number, lado: number): number {
  const x = casa % lado
  const y = Math.floor(casa / lado)
  return (y === 0 ? 1 : 0) | (x === lado - 1 ? 2 : 0) | (y === lado - 1 ? 4 : 0) | (x === 0 ? 8 : 0)
}

const prontos = new Map<string, Labirinto>()
const PRONTOS_MAX = 64

/** O labirinto da caixa (de fábrica ou gerado), com os buracos só quando ligados. Fica em cache. */
export function labirintoDaBolinha(bolinha: Pick<BolinhaDoPuzzle, 'desenho' | 'fabrica' | 'lado' | 'semente' | 'buracos' | 'mapa'>): Labirinto {
  // O desenhado à mão (29/11) lê o mapa como os de fábrica; sem mapa, o de fábrica escolhido.
  const mapa = bolinha.desenho === 'mao' ? (bolinha.mapa ?? DESENHOS_DE_FABRICA[bolinha.fabrica].linhas) : null
  const chave = mapa !== null ? `m|${mapa.join('/')}|${bolinha.buracos ? 1 : 0}` : bolinha.desenho === 'fabrica' ? `f|${bolinha.fabrica}|${bolinha.buracos ? 1 : 0}` : `g|${bolinha.lado}|${bolinha.semente}|${bolinha.buracos ? 1 : 0}`
  const pronto = prontos.get(chave)
  if (pronto !== undefined) return pronto
  let labirinto: Labirinto
  if (mapa !== null || bolinha.desenho === 'fabrica') {
    const desenho = lerDesenho(mapa ?? DESENHOS_DE_FABRICA[bolinha.fabrica].linhas)
    labirinto = { ...desenho, buracos: bolinha.buracos ? desenho.buracos : [] }
  } else {
    labirinto = gerarLabirinto(bolinha.lado, bolinha.semente, bolinha.buracos)
  }
  // Cada traço do desenho à mão é um labirinto novo: o cache não cresce sem fim na ficha.
  if (prontos.size >= PRONTOS_MAX) prontos.clear()
  prontos.set(chave, labirinto)
  return labirinto
}

export const NOME_DO_LABIRINTO_DE_FABRICA: Readonly<Record<LabirintoDeFabrica, string>> = Object.fromEntries(
  LABIRINTOS_DE_FABRICA.map((id) => [id, DESENHOS_DE_FABRICA[id].nome]),
) as Record<LabirintoDeFabrica, string>

// ------------------------------------------------------------------ a caixa no progresso e a inclinação

/** A caixa de agora: a guardada, se casa com o labirinto; senão, a bolinha no começo. */
export function caixaNoProgresso(progresso: Pick<ProgressoDoPuzzle, 'bolinha'>, labirinto: Labirinto): BolinhaNoProgresso {
  const guardada = progresso.bolinha
  const total = labirinto.lado * labirinto.lado
  if (guardada !== undefined && inteiroEntre(guardada.casa, 0, total - 1) !== null && !labirinto.buracos.includes(guardada.casa)) {
    const ultima = guardada.ultima
    return {
      casa: guardada.casa,
      inclinacoes: guardada.inclinacoes,
      quedas: guardada.quedas,
      esgotados: guardada.esgotados,
      desde: guardada.desde,
      ultima: ultima !== null && inteiroEntre(ultima.de, 0, total - 1) !== null ? { ...ultima } : null,
    }
  }
  return { casa: labirinto.inicio, inclinacoes: 0, quedas: 0, esgotados: 0, desde: null, ultima: null }
}

/** A tentativa de agora já passou do tempo (o relógio é o do host). */
export function tempoAcabou(caixa: Pick<BolinhaNoProgresso, 'desde'>, bolinha: Pick<BolinhaDoPuzzle, 'tempo'>, agora: number): boolean {
  return bolinha.tempo > 0 && caixa.desde !== null && agora - caixa.desde >= bolinha.tempo * 1000
}

/** O tempo acabou: a bolinha volta ao começo e a próxima inclinação começa outra tentativa. */
function semTempo(caixa: BolinhaNoProgresso, labirinto: Labirinto): BolinhaNoProgresso {
  return { ...caixa, casa: labirinto.inicio, desde: null, esgotados: Math.min(INCLINACOES_MAX, caixa.esgotados + 1) }
}

/**
 * Inclina a caixa: a bolinha rola até bater, cair num buraco ou cair na saída.
 * Se o tempo da tentativa já acabou, ela volta ao começo antes e rola de lá (é
 * o que a tela do jogador mostra quando o relógio zera). `null` = nada mudou (a
 * bolinha já estava encostada desse lado).
 */
export function inclinarNaCaixa(caixa: BolinhaNoProgresso, bolinha: BolinhaDoPuzzle, labirinto: Labirinto, direcao: DirecaoDaBolinha, quem: QuemMexe, agora: number): { caixa: BolinhaNoProgresso; saiu: boolean } | null {
  const esgotou = tempoAcabou(caixa, bolinha, agora)
  const base = esgotou ? semTempo(caixa, labirinto) : caixa
  const rolagem = rolar(labirinto, base.casa, direcao)
  if (rolagem.caminho.length === 1) return esgotou ? { caixa: base, saiu: false } : null
  const inclinacoes = Math.min(INCLINACOES_MAX, base.inclinacoes + 1)
  const caiu = rolagem.fim === 'caiu'
  // A tentativa começa na primeira inclinação; cair e voltar ao começo recomeça a tentativa.
  const desde = bolinha.tempo === 0 || (caiu && bolinha.aoCair === 'comeco') ? null : (base.desde ?? agora)
  return {
    caixa: {
      casa: paradaDaRolagem(rolagem, labirinto, bolinha.aoCair),
      inclinacoes,
      quedas: Math.min(INCLINACOES_MAX, base.quedas + (caiu ? 1 : 0)),
      esgotados: base.esgotados,
      desde,
      ultima: { n: inclinacoes, de: base.casa, direcao, por: quem },
    },
    saiu: rolagem.fim === 'saiu',
  }
}

/** O jogador põe a bolinha de volta no começo. `null` = já está lá, parada, ou a caixa não deixa. */
export function recomecarNaCaixa(caixa: BolinhaNoProgresso, bolinha: BolinhaDoPuzzle, labirinto: Labirinto): BolinhaNoProgresso | null {
  if (!bolinha.recomecar || (caixa.casa === labirinto.inicio && caixa.desde === null)) return null
  return { ...caixa, casa: labirinto.inicio, desde: null, ultima: null }
}

// ------------------------------------------------------------------ a vista e o que a tela prevê

function paredesEmTexto(paredes: readonly number[]): string {
  return paredes.map((bits) => (bits & TODAS_AS_PAREDES).toString(16)).join('')
}

/**
 * A caixa para o jogador, por lista branca: o labirinto (que ele vê), a bolinha
 * e as contas; nunca a semente nem o mínimo. Com o tempo da tentativa acabado,
 * mostra o que o host fará na próxima inclinação: a bolinha no começo.
 */
export function bolinhaNaVista(bolinha: BolinhaDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'bolinha' | 'resolvido'>, agora?: number): BolinhaNaVista {
  const labirinto = labirintoDaBolinha(bolinha)
  let caixa = caixaNoProgresso(progresso, labirinto)
  const resolvido = progresso.resolvido !== null && progresso.resolvido !== undefined
  if (!resolvido && agora !== undefined && tempoAcabou(caixa, bolinha, agora)) caixa = { ...semTempo(caixa, labirinto), ultima: null }
  const restaMs = resolvido || bolinha.tempo === 0 || caixa.desde === null || agora === undefined ? null : Math.max(0, caixa.desde + bolinha.tempo * 1000 - agora)
  return {
    material: bolinha.material,
    lado: labirinto.lado,
    paredes: paredesEmTexto(labirinto.paredes),
    buracos: [...labirinto.buracos],
    saida: labirinto.saida,
    inicio: labirinto.inicio,
    casa: resolvido ? labirinto.saida : caixa.casa,
    aoCair: bolinha.aoCair,
    recomecar: bolinha.recomecar,
    inclinacoes: caixa.inclinacoes,
    quedas: caixa.quedas,
    tempo: bolinha.tempo,
    restaMs,
    esgotados: caixa.esgotados,
    ultima: caixa.ultima === null ? null : { n: caixa.ultima.n, de: caixa.ultima.de, direcao: caixa.ultima.direcao, por: caixa.ultima.por.nome },
  }
}

const daVista = new Map<string, Labirinto>()

/** O labirinto que a vista traz (a tela rola a bolinha com a mesma regra do host). */
export function labirintoDaVista(vista: Pick<BolinhaNaVista, 'lado' | 'paredes' | 'buracos' | 'inicio' | 'saida'>): Labirinto {
  const chave = `${vista.lado}|${vista.paredes}|${vista.buracos.join(',')}|${vista.inicio}|${vista.saida}`
  const pronto = daVista.get(chave)
  if (pronto !== undefined) return pronto
  const paredes = Array.from({ length: vista.lado * vista.lado }, (_, casa) => Number.parseInt(vista.paredes[casa] ?? 'f', 16) & TODAS_AS_PAREDES)
  const labirinto: Labirinto = { lado: vista.lado, paredes, buracos: [...vista.buracos], inicio: vista.inicio, saida: vista.saida }
  if (daVista.size > 32) daVista.clear()
  daVista.set(chave, labirinto)
  return labirinto
}

/**
 * A inclinação prevista na tela, sem esperar o host: a mesma rolagem, a mesma
 * conta. `null` = a bolinha não sai do lugar (a tela só a encosta, e nada vai
 * pelo fio).
 */
export function preverInclinacao(vista: BolinhaNaVista, direcao: DirecaoDaBolinha): { vista: BolinhaNaVista; rolagem: Rolagem } | null {
  const labirinto = labirintoDaVista(vista)
  const rolagem = rolar(labirinto, vista.casa, direcao)
  if (rolagem.caminho.length === 1) return null
  const inclinacoes = vista.inclinacoes + 1
  const caiu = rolagem.fim === 'caiu'
  const restaMs = vista.tempo === 0 || (caiu && vista.aoCair === 'comeco') ? null : (vista.restaMs ?? vista.tempo * 1000)
  return {
    rolagem,
    vista: {
      ...vista,
      casa: paradaDaRolagem(rolagem, labirinto, vista.aoCair),
      inclinacoes,
      quedas: vista.quedas + (caiu ? 1 : 0),
      restaMs,
      ultima: { n: inclinacoes, de: vista.casa, direcao, por: '' },
    },
  }
}

// ------------------------------------------------------------------ os textos do mestre

export function textoDasInclinacoes(n: number): string {
  return `${n} ${n === 1 ? 'inclinação' : 'inclinações'}`
}

/** A rota em setas ("→ ↓ ← ↓"), para o mestre. */
export function textoDaRota(direcoes: readonly DirecaoDaBolinha[]): string {
  return direcoes.map((direcao) => SETA_DA_DIRECAO[direcao]).join(' ')
}

/** O labirinto numa linha (a ficha do desafio): o desenho, o tamanho, o material, os buracos e o tempo. */
export function textoDoLabirinto(bolinha: BolinhaDoPuzzle): string {
  const labirinto = labirintoDaBolinha(bolinha)
  const desenho = bolinha.desenho === 'fabrica' ? NOME_DO_LABIRINTO_DE_FABRICA[bolinha.fabrica] : `gerado (semente ${bolinha.semente})`
  const buracos = bolinha.buracos ? `${labirinto.buracos.length} buracos (${NOME_DO_AO_CAIR[bolinha.aoCair].toLowerCase()})` : 'sem buracos'
  const tempo = bolinha.tempo === 0 ? 'sem tempo' : `${textoDoTempo(bolinha.tempo)} por tentativa`
  return `${desenho}, ${labirinto.lado} x ${labirinto.lado}, ${NOME_DO_MATERIAL_DA_BOLINHA[bolinha.material].toLowerCase()}, ${buracos}, ${tempo}`
}

/** "45 s", "2 min", "1 min 30 s". */
export function textoDoTempo(segundos: number): string {
  const minutos = Math.floor(segundos / 60)
  const resto = segundos % 60
  if (minutos === 0) return `${resto} s`
  return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`
}

/** O progresso para o mestre (ficha do desafio): as contas e a quantas inclinações da saída a bolinha está. */
export function textoDaCaixa(bolinha: BolinhaDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'bolinha' | 'resolvido'>): string {
  const labirinto = labirintoDaBolinha(bolinha)
  const caixa = caixaNoProgresso(progresso, labirinto)
  const inclinacoes = textoDasInclinacoes(caixa.inclinacoes)
  const quedas = caixa.quedas === 0 ? '' : caixa.quedas === 1 ? ', 1 queda' : `, ${caixa.quedas} quedas`
  if (progresso.resolvido !== null && progresso.resolvido !== undefined) return `Resolvido em ${inclinacoes}${quedas}.`
  const falta = minimoDeInclinacoes(labirinto, bolinha.aoCair, caixa.casa)
  const onde = falta === null ? 'a bolinha está presa (o jogador pode recomeçar)' : `a bolinha está a ${textoDasInclinacoes(falta)} da saída`
  return `${inclinacoes}${quedas}; ${onde}.`
}
