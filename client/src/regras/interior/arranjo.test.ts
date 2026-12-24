import { describe, expect, it } from 'vitest'
import { arranjar, type Arranjo } from './arranjo'
import { faixaLivre } from './faixaLivre'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, noPoligono, OPOSTO, vizinha, type GradeDaSala, gradeDaSala, type Lado } from './gradeDaSala'
import { dividirEmZonas, recortesDasZonas } from './zonas'
import { MODELOS_DE_INTERIOR, modeloDeInterior, type ModeloDeInterior, type PecaDoModelo } from './modelos'
import { EPOCAS, PADROES_DA_ZONA } from '../../types/mapa/epoca'
import { formaDeL, retangulo, salaDeProva, salaDoAnexo, salaGrandeSorteada, salaSorteada, type SalaDeProva } from './salasDeProva.fixture'
import { ESTABULO, PAIOL, QUINTAL } from './modelos/anexos'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { RegionPoint } from '../../types/map'
import { tocaACaixa } from './paredeTorta'
import { varianteDoModelo } from './variantes'
import { arranjarNaSala } from './casaInteira'
import { jogoDe } from './encostado'
import { CASA_INTEIRA } from './modelos/casaInteira'
import { cantos as cantosEmCasas, distancia, ehAssento } from './aceiteNoMundo.testkit'
import { ehTampo } from './regua/comodos'

/*
 * Os 2 testes da I1 (PARTE-4): "nunca bloqueia porta" (200 sementes) e "cabe de 3x3 a 20x20". A conferência aqui não
 * usa o estado do arranjo: lê os móveis como vão ao mapa (centro, giro e pegada em px), refaz as casas que a pegada
 * de verdade cobre e mede a sobreposição pela pegada, não pela casa (a peça "junto" anda até a beira do móvel e entra
 * na sobra do bloco dele; a peça da parede torta gira e entra na sobra da borda).
 */

/** Os cantos da pegada no quadro da grade, em casas, encolhidos 1 px. */
function cantosNaGrade(g: GradeDaSala, p: Arranjo['pecas'][number]): RegionPoint[] {
  return cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
}

/** As casas que a pegada cobre de verdade (-1 = fora da grade). */
function casasDoMovel(g: GradeDaSala, cantos: readonly RegionPoint[]): number[] {
  const xs = cantos.map((c) => c.x)
  const ys = cantos.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.floor(Math.min(...ys)); l <= Math.floor(Math.max(...ys)); l += 1) {
    for (let c = Math.floor(Math.min(...xs)); c <= Math.floor(Math.max(...xs)); c += 1) {
      if (!tocaACaixa(cantos, c, l, c + 1, l + 1)) continue
      out.push(l < 0 || c < 0 || c >= g.colunas || l >= g.linhas ? -1 : l * g.colunas + c)
    }
  }
  return out
}

/** Dois quadriláteros convexos se sobrepõem (encostar não conta): separação por eixos. */
function sobrepoem(a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean {
  for (const q of [a, b]) {
    for (let k = 0; k < 4; k += 1) {
      const ex = -(q[(k + 1) % 4].y - q[k].y)
      const ey = q[(k + 1) % 4].x - q[k].x
      const pa = a.map((p) => p.x * ex + p.y * ey)
      const pb = b.map((p) => p.x * ex + p.y * ey)
      const tam = Math.hypot(ex, ey)
      if (Math.max(...pa) <= Math.min(...pb) + 0.01 * tam || Math.max(...pb) <= Math.min(...pa) + 0.01 * tam) return false
    }
  }
  return true
}

/**
 * As costas na divisa frente a frente (volta 3 do conselho, 18/12/2026): a divisa entre duas zonas da Casa inteira aceita
 * costas nas mesmas casas dos dois lados, então o móvel de uma zona fica de costas para o da outra, nunca de costas para
 * o vão. Conta os pares de casas vizinhas de zonas diferentes, os que aceitam costas e os desencontrados.
 */
function costasNaDivisa(g: GradeDaSala): { pares: number; comCostas: number; desencontradas: number } {
  const pedidas = Array.from({ length: 7 }, (_, k) => ({ onde: k === 0 ? ('entrada' as const) : k % 2 === 1 ? ('frente' as const) : ('fundo' as const), peso: 1 }))
  const d = dividirEmZonas(g, pedidas)
  const out = { pares: 0, comCostas: 0, desencontradas: 0 }
  if (d === null) return out
  const recortes = recortesDasZonas(g, d, { costasNaDivisa: true })
  const dona = new Int32Array(g.dentro.length).fill(-1)
  d.zonas.forEach((z, k) => {
    for (let l = 0; l < z.r.ch; l += 1) for (let c = 0; c < z.r.cw; c += 1) dona[(z.r.l + l) * g.colunas + z.r.c + c] = k
  })
  const local = (i: number, k: number): number => (Math.floor(i / g.colunas) - d.zonas[k].r.l) * d.zonas[k].r.cw + (i % g.colunas) - d.zonas[k].r.c
  for (let i = 0; i < dona.length; i += 1) {
    const a = dona[i]
    if (a < 0 || g.dentro[i] === 0) continue
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      const b = j < 0 ? -1 : dona[j]
      if (b < 0 || b === a || g.dentro[j] === 0) continue
      const daqui = (recortes[a].encosto[local(i, a)] & BIT_DO_LADO[lado]) !== 0
      const dela = (recortes[b].encosto[local(j, b)] & BIT_DO_LADO[OPOSTO[lado]]) !== 0
      out.pares += 1
      if (daqui) out.comCostas += 1
      if (daqui !== dela) out.desencontradas += 1
    }
  }
  return out
}

interface Defeitos {
  fora: number
  sobreposta: number
  chaoSobMovel: number
  naFaixa: number
  portaSemCaminho: number
  semChegada: number
}

/** A peça do modelo que pôs cada peça posta, as peças da variante dela e o modelo (na Casa inteira, os da zona). */
interface DonoDaPeca {
  readonly peca: PecaDoModelo | undefined
  readonly daVariante: readonly PecaDoModelo[]
  readonly modelo: string
}

/**
 * A peça do modelo de cada peça posta, pela variante que a pôs. Na Casa inteira, pela zona: as peças saem zona a zona,
 * na ordem de `Arranjo.zonas`, e cada zona diz o modelo e a variante dela (sem isso, a mesa cercada de cadeiras da
 * cozinha contava como "sem chegada").
 */
function donosDasPecas(modelo: ModeloDeInterior, arranjo: Arranjo): DonoDaPeca[] {
  const dono = (m: ModeloDeInterior | undefined, variante: string | undefined, peca: string): DonoDaPeca => {
    const daVariante = m === undefined ? [] : varianteDoModelo(m, variante).pecas
    return { peca: daVariante.find((x) => x.id === peca.split(':')[0]), daVariante, modelo: m?.id ?? '' }
  }
  if (arranjo.zonas === undefined) return arranjo.pecas.map((p) => dono(modelo, arranjo.variante, p.peca))
  const out: DonoDaPeca[] = []
  for (const z of arranjo.zonas) {
    const daZona = modeloDeInterior(z.modelo)
    for (let k = 0; k < z.pecas; k += 1) out.push(dono(daZona, z.variante, arranjo.pecas[out.length].peca))
  }
  return out
}

/** O tapete `sob` pode dividir o chão com o móvel: o móvel é do jogo da peça de referência do tapete (`jogoDe`, P4). */
function sobOJogo(donos: readonly DonoDaPeca[], arranjo: Arranjo, chao: number, movel: number): boolean {
  const onde = donos[chao].peca?.onde
  if (onde === undefined || onde.em !== 'sob') return false
  return jogoDe(onde.de, donos[chao].daVariante).has(arranjo.pecas[movel].peca.split(':')[0])
}

/** Polimento B (L-17 e L-18 de `quarto.md`, 21/12/2026): o estrado de chão fica sob a cama dele e sob o que encosta nela. */
const ESTRADOS: ReadonlySet<string> = new Set(['estradoDeDossel', 'estradoDeDosselGrande'])
const CAMAS_DO_ESTRADO: ReadonlySet<string> = new Set(['camaDeDossel', 'camaDeCasal'])
/** O móvel encosta na cama a até isto (casas): o criado-mudo, o baú e o penico colados ficam na sobra do estrado. */
const ENCOSTA_NA_CAMA = 0.05

/** O estrado `chao` divide o chão com o `movel`: é a cama em cima dele, ou o que encosta nela. */
function sobOEstrado(arranjo: Arranjo, chao: number, movel: number): boolean {
  const pecas = arranjo.pecas
  if (!ESTRADOS.has(pecas[chao].tipo)) return false
  const estrado = cantosEmCasas(pecas[chao])
  const camas = pecas.filter((p) => CAMAS_DO_ESTRADO.has(p.tipo) && distancia(cantosEmCasas(p), estrado) < 0)
  return camas.some((c) => c === pecas[movel] || distancia(cantosEmCasas(c), cantosEmCasas(pecas[movel])) <= ENCOSTA_NA_CAMA)
}

/** Item 17 (22/12/2026): no escritório o tapete fica sob a mesa de quem trabalha e sob quem senta nela, até a esta distância (casas). */
const SENTA_A_MESA = 0.6

/** O tapete `chao` do escritório divide o chão com o `movel`: é a mesa em cima dele, ou um assento dela. */
function sobAMesa(donos: readonly DonoDaPeca[], arranjo: Arranjo, chao: number, movel: number): boolean {
  if (donos[chao].modelo !== 'escritorio') return false
  const [tapete, dele] = [cantosEmCasas(arranjo.pecas[chao]), arranjo.pecas[movel]]
  const mesas = arranjo.pecas.filter((p) => ehTampo(p.tipo) && distancia(cantosEmCasas(p), tapete) < 0)
  return mesas.some((m) => m === dele || (ehAssento(dele) && distancia(cantosEmCasas(m), cantosEmCasas(dele)) <= SENTA_A_MESA))
}

/** De quantas portas para cima a cela guarda só a frente delas; com uma ou duas, o caminho todo, como as outras salas. */
const PORTAS_DA_CELA_APERTADA = 3

/**
 * A cela de 3 portas ou mais guarda só a casa da frente de cada uma (24/12/2026): na 3x3 de 3 portas (semente 7) e na 3x6
 * de 4 (semente 151) o caminho entre as portas toma todo encosto, e a cama ou o vaso só cabem nele. Quem prova que se
 * passa é o `portaSemCaminho` e o `semChegada`, que seguem valendo para ela.
 */
function frenteDasPortas(g: GradeDaSala): Uint8Array {
  const casas = new Uint8Array(g.dentro.length)
  for (const porta of g.portas) if (!porta.secreta) for (const i of porta.frente[0] ?? []) casas[i] = 1
  return casas
}

/** Confere um arranjo pelos móveis que saem dele. */
function conferir(sala: SalaDeProva, modelo: ModeloDeInterior, arranjo: Arranjo): Defeitos {
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${sala.nome}`)
  const poligono = sala.mapa.regions[0].points
  const contorno = (g.poligono ?? []).map((p) => ({ x: (p.x - g.quadro.origem.x) / g.lado, y: (p.y - g.quadro.origem.y) / g.lado }))
  const casaInteiraNaSala = (i: number): boolean => {
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    return [{ x: c + 0.05, y: l + 0.05 }, { x: c + 0.95, y: l + 0.05 }, { x: c + 0.95, y: l + 0.95 }, { x: c + 0.05, y: l + 0.95 }].every((q) => noPoligono(q, contorno, 0))
  }
  const celaApertada = modelo.id === 'cela' && g.portas.filter((p) => !p.secreta).length >= PORTAS_DA_CELA_APERTADA
  const reservada = celaApertada ? frenteDasPortas(g) : faixaLivre(g).reservada
  const d: Defeitos = { fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
  const bloqueada = new Uint8Array(g.dentro.length)
  const casasDe: number[][] = []
  const cantosDe = arranjo.pecas.map((p) => cantosNaGrade(g, p))
  const donos = donosDasPecas(modelo, arranjo)
  arranjo.pecas.forEach((p, k) => {
    const casas = casasDoMovel(g, cantosDe[k])
    casasDe.push(casas)
    const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    // Fora: um canto fora do contorno, ou uma casa fora da sala que não é a sobra da borda (a sub-sala, por exemplo).
    if (casas.includes(-1) || !cantos.every((c) => noPoligono(c, poligono)) || casas.some((i) => i >= 0 && g.dentro[i] === 0 && casaInteiraNaSala(i))) d.fora += 1
    for (let j = 0; j < k; j += 1) {
      if (!sobrepoem(cantosDe[k], cantosDe[j])) continue
      // Os pratos e a vela da mesa posta (o salão da taverna, 20/12/2026) ficam em cima da mesa: não é sobreposição.
      if (ehMovelDeCimaDaMesa(p.tipo) || ehMovelDeCimaDaMesa(arranjo.pecas[j].tipo)) continue
      const chao = Number(ehMovelDoChao(p.tipo)) + Number(ehMovelDoChao(arranjo.pecas[j].tipo))
      // O tapete `sob` (P4) fica embaixo da peça de referência e do jogo dela; embaixo de outro móvel, é defeito.
      const [oDoChao, oMovel] = ehMovelDoChao(p.tipo) ? [k, j] : [j, k]
      if (chao === 1 && !sobOJogo(donos, arranjo, oDoChao, oMovel) && !sobOEstrado(arranjo, oDoChao, oMovel) && !sobAMesa(donos, arranjo, oDoChao, oMovel)) d.chaoSobMovel += 1
      else if (chao !== 1) d.sobreposta += 1
    }
    if (ehMovelDoChao(p.tipo)) return
    for (const i of casas) {
      if (i < 0 || g.dentro[i] === 0) continue
      bloqueada[i] = 1
      if (reservada[i] === 1) d.naFaixa += 1
    }
  })
  for (let i = 0; i < bloqueada.length; i += 1) if (g.ocupada[i] === 1) bloqueada[i] = 1
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = [g.portas[0].ancora].filter((i) => bloqueada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j < 0 || (g.barra[i] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || bloqueada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  }
  for (const porta of g.portas) if (alcancada[porta.ancora] === 0) d.portaSemCaminho += 1
  arranjo.pecas.forEach((p, k) => {
    const papel = donos[k].peca?.papel
    // A mesa se usa pelas cadeiras em volta: quem precisa de chegada é a cadeira (o id dela termina em ':cadeira').
    const mesaCercada = (papel === 'mesaComCadeiras' && !p.peca.endsWith(':cadeira')) || (ehTampo(p.tipo) && donos[k].modelo === 'delegacia' && arranjo.pecas.some((q) => ehAssento(q) && distancia(cantosEmCasas(p), cantosEmCasas(q)) <= SENTA_A_MESA))
    if (ehMovelDoChao(p.tipo) || ehMovelDeCimaDaMesa(p.tipo) || papel === 'enfeite' || mesaCercada) return
    const chega = casasDe[k].some((i) => i >= 0 && g.dentro[i] === 1 && LADOS.some((lado) => {
      const j = vizinha(g, i, lado)
      return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1
    }))
    if (!chega) d.semChegada += 1
  })
  return d
}

/**
 * O "ENCOSTADO" (P4 da parte 5, 18/12/2026; o dono: "um monte de objeto aleatório"). Medido nos móveis como vão ao
 * mapa, contra as paredes de verdade da sala (a divisa da Casa inteira não conta como parede):
 * - o tapete (`tapete`, `esteiraDePalha` de enfeite; o de banheiro fica de fora) com um móvel em cima: pelo menos 25%
 *   da pegada do móvel sobre ele; só nos arranjos com cama ou sofá;
 * - a cama (fora o berço) com a cabeceira rente a uma parede;
 * - a banheira e a tina únicas (a fila de tinas do banheiro coletivo fica de fora) rentes a duas paredes, no canto;
 * - na cozinha com bancada: toda bancada de parede com as costas na parede, e o fogão, as bancadas e a pia de parede
 *   numa linha só ou num L (cada uma colada a outra); a peça `oposta` (a pia da cozinha corredor) abre a 2ª linha.
 */
interface Encostado {
  tapetes: number
  tapetesSoltos: number
  camas: number
  camasNaParede: number
  /** Só as camas que não ficam em fila (`PecaDoModelo.emFila`): a cama do quarto, uma por parede. */
  camasSos: number
  camasSosNaParede: number
  banhos: number
  banhosNoCanto: number
  cozinhas: number
  cozinhasEmLinha: number
  exemplos: string[]
}

interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

function caixaNaGrade(g: GradeDaSala, p: Arranjo['pecas'][number]): Caixa {
  const cantos = cantosNaGrade(g, p)
  const xs = cantos.map((c) => c.x)
  const ys = cantos.map((c) => c.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

const areaDa = (c: Caixa): number => Math.max(0, c.x2 - c.x1) * Math.max(0, c.y2 - c.y1)
const sobreposicao = (a: Caixa, b: Caixa): number => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))

/** O lado `lado` da caixa está rente a parede lisa da sala, em todas as casas dele (folga de 0,1 casa; 1 px já sai em `cantosNaGrade`). */
function renteAParede(g: GradeDaSala, cx: Caixa, lado: Lado): boolean {
  const borda = lado === 'norte' ? cx.y1 : lado === 'sul' ? cx.y2 : lado === 'oeste' ? cx.x1 : cx.x2
  const linha = Math.round(borda)
  if (Math.abs(borda - linha) > 0.1) return false
  const horizontal = lado === 'norte' || lado === 'sul'
  const [de, ate] = horizontal ? [cx.x1, cx.x2] : [cx.y1, cx.y2]
  const casa = lado === 'norte' || lado === 'oeste' ? linha : linha - 1
  for (let k = Math.floor(de + 0.1); k <= Math.ceil(ate - 0.1) - 1; k += 1) {
    const i = horizontal ? casa * g.colunas + k : k * g.colunas + casa
    if (k < 0 || casa < 0 || (horizontal ? k >= g.colunas || casa >= g.linhas : k >= g.linhas || casa >= g.colunas)) return false
    if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[lado]) === 0) return false
  }
  return true
}

/** O lado do quadro para onde vai o norte da peça (as costas, a cabeceira), pelo giro dela menos o do quadro. */
function costasNoQuadro(g: GradeDaSala, p: Arranjo['pecas'][number]): Lado {
  const passos = Math.round((((p.giro - g.quadro.giro) % 360) + 360) % 360 / 90) % 4
  return LADOS[passos]
}

/** As duas caixas se tocam (folga até 0,1 casa) num lado, com mais de 0,05 casa de lado comum. */
function seTocam(a: Caixa, b: Caixa): boolean {
  const vaoX = Math.max(a.x1 - b.x2, b.x1 - a.x2)
  const vaoY = Math.max(a.y1 - b.y2, b.y1 - a.y2)
  return (vaoX <= 0.1 && -vaoY > 0.05) || (vaoY <= 0.1 && -vaoX > 0.05)
}

/** As duas peças de costas na mesma parede, na mesma linha, com só porta (casas sem encosto) entre elas, até 3 casas. */
function doOutroLadoDaPorta(g: GradeDaSala, a: Caixa, b: Caixa, costasA: Lado, costasB: Lado): boolean {
  if (costasA !== costasB) return false
  const horizontal = costasA === 'norte' || costasA === 'sul'
  const fundoA = costasA === 'norte' ? a.y1 : costasA === 'sul' ? a.y2 : costasA === 'oeste' ? a.x1 : a.x2
  const fundoB = costasA === 'norte' ? b.y1 : costasA === 'sul' ? b.y2 : costasA === 'oeste' ? b.x1 : b.x2
  if (Math.abs(fundoA - fundoB) > 0.1) return false
  const [a1, a2, b1, b2] = horizontal ? [a.x1, a.x2, b.x1, b.x2] : [a.y1, a.y2, b.y1, b.y2]
  // As casas do vão: as que nenhuma das duas toca (a peça andada até a outra da linha entra na casa de fora do bloco).
  const [de, ate] = a2 <= b1 + 0.1 ? [Math.ceil(a2 - 0.1), Math.floor(b1 + 0.1)] : b2 <= a1 + 0.1 ? [Math.ceil(b2 - 0.1), Math.floor(a1 + 0.1)] : [0, 0]
  if (ate - de < 1 || ate - de > 3) return false
  const linha = Math.round(fundoA)
  const fixa = costasA === 'norte' || costasA === 'oeste' ? linha : linha - 1
  for (let k = de; k < ate; k += 1) {
    const i = horizontal ? fixa * g.colunas + k : k * g.colunas + fixa
    if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[costasA]) !== 0) return false
  }
  return true
}

const BANHOS = new Set<string>(['banheira', 'tinaDeMadeira', 'banheiraModerna'])

/**
 * A peça que é da linha do fogo sem ser bancada nem fogo do modelo: a caixa de lenha colada ao fogão a lenha, do lado da
 * fornalha (L-5 da 3ª volta da cozinha, `lote2DaCozinha.ts`), como o forno e o caldeirão `junto` dele. Liga a linha, não
 * conta como bancada. Sem ela (20/12/2026), a D pobre da 4x13 da semente 65 (armário, armário, caixa, fogão, pia, armário,
 * armário, de 0,07 em 0,07 casa na mesma parede) contava 2 linhas, e as cozinhas em linha caíram de 138 para 137 de 139.
 */
const DA_LINHA_DO_FOGO = new Set<string>(['caixaDeLenha'])

function medirEncostado(sala: SalaDeProva, modelo: ModeloDeInterior, arranjo: Arranjo, m: Encostado, comuns: boolean): void {
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) return
  const donos = donosDasPecas(modelo, arranjo)
  const caixas = arranjo.pecas.map((p) => caixaNaGrade(g, p))
  const nome = `${modelo.nome} (${arranjo.variante}) na ${sala.nome}`
  const exemplo = (texto: string): void => {
    if (m.exemplos.length < 8) m.exemplos.push(`${nome}: ${texto}`)
  }
  arranjo.pecas.forEach((p, k) => {
    const dono = donos[k]
    const comCamaOuSofa = dono.daVariante.some((x) => x.papel === 'cama' || x.candidatos.some((c) => c.tipo === 'sofa'))
    if (dono.peca?.papel === 'enfeite' && (p.tipo === 'tapete' || p.tipo === 'esteiraDePalha') && comCamaOuSofa) {
      m.tapetes += 1
      const emCima = arranjo.pecas.some((q, j) => j !== k && !ehMovelDoChao(q.tipo) && sobreposicao(caixas[k], caixas[j]) >= 0.25 * areaDa(caixas[j]) - 1e-6)
      if (!emCima) {
        m.tapetesSoltos += 1
        exemplo(`tapete solto (${dono.peca.id})`)
      }
    }
    if (!comuns) return
    if (dono.peca?.papel === 'cama' && p.tipo !== 'berco') {
      const naParede = renteAParede(g, caixas[k], costasNoQuadro(g, p))
      m.camas += 1
      if (naParede) m.camasNaParede += 1
      // A cama em fila (o dormitório, o alojamento, a cela coletiva) se repete na sala grande, cabeceira com cabeceira na
      // divisa do meio: a fila da enfermaria. A conta da meta é a da cama "uma por parede".
      if (dono.peca.emFila === true) return
      m.camasSos += 1
      if (naParede) m.camasSosNaParede += 1
      else exemplo(`cama sem a cabeceira na parede (${p.tipo})`)
    }
    if (dono.modelo === 'banheiro' && BANHOS.has(p.tipo) && dono.peca?.quantas.max === 1) {
      m.banhos += 1
      const rente = LADOS.filter((lado) => renteAParede(g, caixas[k], lado))
      if (rente.some((a) => rente.some((b) => a !== b && a !== OPOSTO[b]))) m.banhosNoCanto += 1
      else exemplo(`${p.tipo} fora do canto`)
    }
  })
  if (!comuns || !donos.some((d) => d.modelo === 'cozinha')) return
  // A cozinha: as peças de trabalho de parede (fogo e bancada que não ficam no meio), as que estão rentes à parede.
  const deParede = arranjo.pecas.map((_, k) => k).filter((k) => {
    const pk = donos[k].peca
    if (DA_LINHA_DO_FOGO.has(arranjo.pecas[k].tipo)) return true
    return pk !== undefined && (pk.papel === 'bancada' || pk.papel === 'fogo') && pk.onde.em !== 'meio'
  })
  const bancadas = deParede.filter((k) => donos[k].peca?.papel === 'bancada')
  if (bancadas.length === 0) return
  m.cozinhas += 1
  const rentes = deParede.filter((k) => renteAParede(g, caixas[k], costasNoQuadro(g, arranjo.pecas[k])))
  const soltas = bancadas.filter((k) => !rentes.includes(k))
  // As linhas: os pedaços ligados por peças que se tocam, ou na mesma parede com só uma porta entre elas. Conta só a
  // linha que tem bancada (o forno do outro lado da cozinha não é linha de bancada).
  const ligadas = (a: number, b: number): boolean => seTocam(caixas[a], caixas[b]) || doOutroLadoDaPorta(g, caixas[a], caixas[b], costasNoQuadro(g, arranjo.pecas[a]), costasNoQuadro(g, arranjo.pecas[b]))
  const grupo = new Map<number, number>()
  let linhas = 0
  for (const k of rentes) {
    if (grupo.has(k)) continue
    const fila = [k]
    grupo.set(k, -1)
    for (let i = 0; i < fila.length; i += 1) {
      for (const j of rentes) {
        if (grupo.has(j) || !ligadas(fila[i], j)) continue
        grupo.set(j, -1)
        fila.push(j)
      }
    }
    if (fila.some((j) => bancadas.includes(j))) linhas += 1
  }
  const opostas = rentes.filter((k) => {
    const onde = donos[k].peca?.onde
    return donos[k].peca?.papel === 'bancada' && onde !== undefined && (onde.em === 'parede' || onde.em === 'canto') && onde.oposta !== undefined
  }).length
  if (soltas.length === 0 && linhas <= 1 + opostas) m.cozinhasEmLinha += 1
  else exemplo(`cozinha com ${soltas.length} bancada(s) fora da parede e ${linhas} linha(s) (${rentes.map((k) => arranjo.pecas[k].peca).join(' ')})`)
}

/**
 * OS ANEXOS DO P4b (parte 5, 18/12/2026): Estábulo, Paiol e Quintal, na sala que a planta dá a eles (da ideal ao teto de
 * 1,5 vez, `salaDoAnexo`), sem a sala grande, como a planta pede. Metas escritas antes de codar: pelo menos 4 peças, 0
 * defeitos do teste 1 (nada cruzando parede, nada sobreposto, toda porta e toda chegada alcançáveis) e a densidade (casas
 * com móvel que não é de chão ÷ casas da sala) entre 15% e 45%; o quintal, aberto, entre 10% e 35%. O estábulo vai até 65%
 * desde 22/12/2026 (item 17): é o que as baias tomam nas plantas medidas (ES-11 de `referencias-casas/estabulo.md`), e com o
 * teto de 45% a régua do Mobiliar caía de 99% para 70% das salas sem falta (a sala saía com o meio vazio).
 */
interface MedidaDoAnexo {
  arranjos: number
  menosPecas: number
  densidades: number[]
  maiorVazio: number
  defeitos: number
  exemplos: string[]
}

const ANEXOS: readonly ModeloDeInterior[] = [ESTABULO, PAIOL, QUINTAL]
const FAIXA_DA_DENSIDADE: Readonly<Record<string, readonly [number, number]>> = { estabulo: [0.15, 0.65], paiol: [0.15, 0.45], quintal: [0.1, 0.35] }

/** A densidade (as casas que um móvel que não é de chão cobre ÷ as casas livres da sala) e o lado do maior quadrado vazio. */
function densidadeEVazio(g: GradeDaSala, arranjo: Arranjo): { densidade: number; vazio: number } {
  const cheia = new Uint8Array(g.dentro.length)
  for (const p of arranjo.pecas) {
    if (ehMovelDoChao(p.tipo)) continue
    for (const i of casasDoMovel(g, cantosNaGrade(g, p))) if (i >= 0) cheia[i] = 1
  }
  let casas = 0
  let comMovel = 0
  let vazio = 0
  const lado = new Int32Array(g.dentro.length)
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] === 0 || g.ocupada[i] === 1) continue
    casas += 1
    if (cheia[i] === 1) {
      comMovel += 1
      continue
    }
    const c = i % g.colunas
    lado[i] = c === 0 || i < g.colunas ? 1 : 1 + Math.min(lado[i - 1], lado[i - g.colunas], lado[i - g.colunas - 1])
    vazio = Math.max(vazio, lado[i])
  }
  return { densidade: casas === 0 ? 0 : comMovel / casas, vazio }
}

function medirAnexo(semente: number, modelo: ModeloDeInterior, m: MedidaDoAnexo): void {
  const epocas = modelo.epoca === 'ambas' ? EPOCAS : [modelo.epoca]
  const epoca = epocas[semente % epocas.length]
  const padrao = PADROES_DA_ZONA[semente % 3]
  const sala = salaDoAnexo(semente, varianteDoModelo(modelo, undefined).ideal, modelo.nome)
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(sala.nome)
  const a = arranjar(g, modelo, { semente, epoca, padrao, salaGrande: { ligada: false } })
  const d = conferir(sala, modelo, a)
  const { densidade, vazio } = densidadeEVazio(g, a)
  const [min, max] = FAIXA_DA_DENSIDADE[modelo.id]
  const defeitos = Object.values(d).reduce((s, n) => s + n, 0)
  m.arranjos += 1
  m.menosPecas = Math.min(m.menosPecas, a.pecas.length)
  m.densidades.push(densidade)
  m.maiorVazio = Math.max(m.maiorVazio, vazio)
  m.defeitos += defeitos
  if ((defeitos > 0 || a.pecas.length < 4 || densidade < min || densidade > max) && m.exemplos.length < 6) {
    m.exemplos.push(`${sala.nome} ${epoca} ${padrao} semente ${semente}: ${a.pecas.length} peças (${a.pecas.map((p) => p.tipo).join(' ')}), ${Math.round(densidade * 100)}%, faltou ${JSON.stringify(a.faltou)}, ${JSON.stringify(d)}`)
  }
}

/** Os prazos, em ms: com a máquina cheia (24/12/2026) o teste 1 levou 160 s e o teste 2, de 5 a 8 s. */
const PRAZO = { teste1: 300_000, teste2: 60_000 } as const

describe('arranjo dos interiores (I1 e I2, os 15 modelos com os anexos do P4b)', () => {
  it('teste 1, nunca bloqueia porta: 200 sementes, 15 modelos nas 2 épocas e 3 padrões, salas de 3x3 a 20x20 e em L, de 1 a 4 portas; a Casa inteira em salas de 96 casas para cima; e os 3 anexos na sala que a planta dá a eles', () => {
    const total: Defeitos = { fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
    const exemplos: string[] = []
    let pecas = 0
    const versoes = new Set<string>()
    const divisas = { pares: 0, comCostas: 0, desencontradas: 0 }
    const enc: Encostado = { tapetes: 0, tapetesSoltos: 0, camas: 0, camasNaParede: 0, camasSos: 0, camasSosNaParede: 0, banhos: 0, banhosNoCanto: 0, cozinhas: 0, cozinhasEmLinha: 0, exemplos: [] }
    const anexos = new Map(ANEXOS.map((m): [string, MedidaDoAnexo] => [m.id, { arranjos: 0, menosPecas: Number.POSITIVE_INFINITY, densidades: [], maiorVazio: 0, defeitos: 0, exemplos: [] }]))
    for (let semente = 1; semente <= 200; semente += 1) {
      for (const anexo of ANEXOS) {
        const m = anexos.get(anexo.id)
        if (m !== undefined) medirAnexo(semente, anexo, m)
      }
      const sala = salaSorteada(semente)
      // A Casa inteira só aparece na sala de 96 casas livres para cima: a dela é outra, do mesmo sorteio.
      const casa = salaGrandeSorteada(semente)
      const gDaCasa = gradeDaSala(casa.mapa, casa.salaId)
      if (gDaCasa !== null) {
        const n = costasNaDivisa(gDaCasa)
        divisas.pares += n.pares
        divisas.comCostas += n.comCostas
        divisas.desencontradas += n.desencontradas
      }
      for (const [daVez, modelos] of [[sala, MODELOS_DE_INTERIOR], [casa, [CASA_INTEIRA]]] as const) {
        const g = gradeDaSala(daVez.mapa, daVez.salaId)
        expect(g, daVez.nome).not.toBeNull()
        if (g === null) continue
        for (const modelo of modelos) {
          const arranjo = arranjarNaSala(g, modelo, { semente, epoca: EPOCAS[semente % 2], padrao: PADROES_DA_ZONA[semente % 3] })
          pecas += arranjo.pecas.length
          if (modelo.casaInteira === true) versoes.add(arranjo.variante ?? '')
          const d = conferir(daVez, modelo, arranjo)
          for (const chave of Object.keys(total) as (keyof Defeitos)[]) total[chave] += d[chave]
          if (Object.values(d).some((v) => v > 0) && exemplos.length < 5) exemplos.push(`${modelo.nome} (${arranjo.variante}) na ${daVez.nome}, semente ${semente}: ${JSON.stringify(d)}`)
          medirEncostado(daVez, modelo, arranjo, enc, modelo.casaInteira !== true)
        }
      }
    }
    const { exemplos: foraDoLugar, ...numeros } = enc
    console.info(`encostado (P4): ${JSON.stringify(numeros)}`)
    for (const [id, m] of anexos) {
      const ds = [...m.densidades].sort((x, y) => x - y)
      const pct = (v: number | undefined): number => Math.round((v ?? 0) * 100)
      console.info(`anexo ${id} (P4b): ${m.arranjos} arranjos, menos peças ${m.menosPecas}, densidade ${pct(ds[0])}% a ${pct(ds[ds.length - 1])}% (mediana ${pct(ds[Math.floor(ds.length / 2)])}%), maior vazio ${m.maiorVazio}x${m.maiorVazio}, defeitos ${m.defeitos}`)
      const [min, max] = FAIXA_DA_DENSIDADE[id]
      expect(m.exemplos, `anexo ${id}`).toEqual([])
      expect(m.arranjos).toBe(200)
      expect(m.menosPecas, `anexo ${id}`).toBeGreaterThanOrEqual(4)
      expect(m.defeitos, `anexo ${id}`).toBe(0)
      expect(ds[0], `anexo ${id}`).toBeGreaterThanOrEqual(min)
      expect(ds[ds.length - 1], `anexo ${id}`).toBeLessThanOrEqual(max)
    }
    expect(exemplos).toEqual([])
    expect(total).toEqual({ fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 })
    expect(pecas).toBeGreaterThan(200 * 12 * 2)
    // As 5 versões da Casa inteira passaram pelo laço (cada uma serve a uma época e a uma riqueza).
    expect([...versoes].sort()).toEqual((CASA_INTEIRA.variantes ?? []).map((v) => v.id).sort())
    // As costas na divisa ficam frente a frente nas duas zonas, e a divisa aceita costas de verdade (não é vazio).
    expect(divisas.desencontradas, `costas desencontradas na divisa (de ${divisas.pares} pares)`).toBe(0)
    expect(divisas.comCostas).toBeGreaterThan(divisas.pares / 4)
    // O encostado (P4, metas escritas antes de codar): nenhum tapete solto, 90% das camas com a cabeceira na parede, 90%
    // das banheiras no canto e 100% das cozinhas com as bancadas numa linha ou num L. Antes do P4 (18/12): 613 de 613
    // tapetes soltos, 1564 de 1855 camas na parede (a fila na sala grande, 285 delas, fica na divisa do meio), 6 de 95
    // banhos no canto e 15 de 145 cozinhas em linha. Depois: 0 de 606, 219 de 230 camas sós (1564 de 1860 com a fila),
    // 93 de 94 banhos (a que falta é a da zona do meio da sala de 18x4, sem canto de verdade) e 140 de 141 cozinhas. A
    // cozinha que falta (a pobre da sala de 20x13, semente 41) é a zona da porta da sala grande repetida, de 5 casas de
    // largura, com a porta no meio da única parede de verdade: nenhum lugar do fogão deixa 2 casas para a mesa de corte,
    // e ela vai à divisa. A linha que pula a porta conta como linha (a bancada do outro lado da porta, na mesma parede).
    // A caixa de lenha colada ao fogão liga a linha (`DA_LINHA_DO_FOGO`, 20/12/2026): 137 de 139 sem ela, 138 com ela.
    expect(enc.tapetesSoltos, `tapetes sem móvel em cima (de ${enc.tapetes}): ${foraDoLugar.join(' | ')}`).toBe(0)
    expect(enc.tapetes).toBeGreaterThan(200)
    expect(enc.camasSosNaParede / enc.camasSos, foraDoLugar.join(' | ')).toBeGreaterThanOrEqual(0.9)
    // 0,84 até 19/12/2026; a faixa da porta da rua de 2 casas (3 no salão grande) tira paredes da cama no salão:
    // 0,8409 com a faixa de 1 casa e 0,8381 com a de 2-3 (medido com a faixa desligada e ligada, mesma semente).
    // 0,82 desde 23/12/2026: a enfermaria do templo, com as camas todas na parede, saiu do sorteio (7eee00cce). Medido:
    // 1336 de 1629 sem ela; devolvendo só ela, volta a passar de 0,83. As camas sós, acima, não mudaram de meta.
    expect(enc.camasNaParede / enc.camas, 'todas as camas, com a fila da sala grande').toBeGreaterThanOrEqual(0.82)
    expect(enc.banhosNoCanto / enc.banhos, foraDoLugar.join(' | ')).toBeGreaterThanOrEqual(0.9)
    expect(enc.cozinhasEmLinha / enc.cozinhas, foraDoLugar.join(' | ')).toBeGreaterThanOrEqual(0.99)
  }, PRAZO.teste1)

  it('teste 2, cabe de 3x3 a 20x20: a principal sai ou é nomeada em faltou; mesma semente, mesmo arranjo; 20x20 em até 50 ms', () => {
    const salas = [
      salaDeProva({ nome: '3x3', pontos: retangulo(3, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '4x3', pontos: retangulo(4, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '6x5', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 2 }] }),
      salaDeProva({ nome: 'L 8x7', pontos: formaDeL(8, 7), portas: [{ aresta: 5, casa: 3 }, { aresta: 3, casa: 1 }] }),
      salaDeProva({ nome: '20x20', pontos: retangulo(20, 20), portas: [{ aresta: 2, casa: 9 }, { aresta: 1, casa: 4 }] }),
    ]
    for (const sala of salas) {
      const g = gradeDaSala(sala.mapa, sala.salaId)
      if (g === null) throw new Error(sala.nome)
      for (const modelo of MODELOS_DE_INTERIOR) {
        for (const epoca of EPOCAS) {
          const a = arranjar(g, modelo, { semente: 7, epoca })
          const principal = varianteDoModelo(modelo, a.variante).principal
          const temPrincipal = a.pecas.some((p) => p.peca === principal) || a.faltou.some((f) => f.peca === principal)
          expect(temPrincipal, `${modelo.nome} (${epoca}) na ${sala.nome}`).toBe(true)
          expect(arranjar(g, modelo, { semente: 7, epoca })).toEqual(a)
        }
      }
    }
    const grande = salas[4]
    const tempos: number[] = []
    for (let k = 0; k < 6; k += 1) {
      for (const modelo of MODELOS_DE_INTERIOR) {
        const t0 = performance.now()
        const g = gradeDaSala(grande.mapa, grande.salaId)
        if (g !== null) arranjar(g, modelo, { semente: k + 1 })
        if (k > 0) tempos.push(performance.now() - t0)
      }
    }
    tempos.sort((x, y) => x - y)
    const mediana = tempos[Math.floor(tempos.length / 2)]
    console.info(`20x20: mediana ${mediana.toFixed(1)} ms, pior ${tempos[tempos.length - 1].toFixed(1)} ms`)
    expect(mediana).toBeLessThanOrEqual(50)
  }, PRAZO.teste2)

  it('cada variante tem a sua peça principal na sala ideal, sem defeito', () => {
    const erros: string[] = []
    let variantes = 0
    for (const modelo of MODELOS_DE_INTERIOR) {
      for (const v of modelo.variantes ?? []) {
        variantes += 1
        const [w, h] = v.ideal
        const sala = salaDeProva({ nome: `${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] })
        const g = gradeDaSala(sala.mapa, sala.salaId)
        if (g === null) throw new Error(sala.nome)
        for (const epoca of v.epoca === 'ambas' ? EPOCAS : [v.epoca]) {
          const a = arranjar(g, modelo, { semente: 1, epoca, padrao: v.padroes?.[0] ?? 'medio', variante: v.id })
          const d = conferir(sala, modelo, a)
          if (!a.pecas.some((p) => p.peca === v.principal)) erros.push(`${v.codigo} ${v.nome} (${epoca}): sem a principal; faltou ${JSON.stringify(a.faltou)}`)
          if (Object.values(d).some((n) => n > 0)) erros.push(`${v.codigo} ${v.nome} (${epoca}): ${JSON.stringify(d)}`)
        }
      }
    }
    expect(erros).toEqual([])
    expect(variantes).toBeGreaterThanOrEqual(60)
  })
})
