/**
 * AS SALAS SÓ DE PAREDES (31/12/2026): para a ATMOSFERA, o espaço fechado por paredes é dentro de casa, com a porta aberta ou fechada, mesmo sem Sala
 * desenhada nem telhado. Maior que o limite do mestre, é pátio, a céu aberto. A ferramenta Clima não passa por aqui: o que o mestre liga nela cai
 * onde sempre caiu. A conta de quem está fechado é a mesma da População (`moradia/espacoDeParedes.ts`), e a mureta por cima da qual se vê (o parapeito
 * do terraço, a grade, a amurada) não fecha: a janela e a porta, sim. Pura.
 *
 * CONTRA VAZAMENTO: a parede que a jogadora não pode receber (a invisível, a da sala secreta, a da camada escondida) não fecha nada para ela, e só as
 * casas que ela conhece, com as paredes como ela as viu, vão no recorte (`MapData.atmosferaSeca`). A invisível também não fecha para o mestre: as duas telas mostram o mesmo.
 */
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { soNaImagem } from '../../lib/importarMapa/paredesDaImagem'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { dentroDosFechados, espacoDoPiso } from '../moradia/espacoDeParedes'
import { LIMITES_DO_JOGO } from './limites'

/** As casinhas de dentro, com a beira de fora de `EspacoDoPiso`. `null` = nenhuma sala assim neste andar. */
interface CasinhasDeDentro {
  readonly passo: number
  readonly colunas: number
  readonly linhas: number
  readonly dentro: Uint8Array
}

const NENHUMA: RegionPoint[][] = []

/** Até quantos quadrados o espaço fechado é sala nesta cena; 0 = nenhum: o mestre deixou o tempo entrar. `semAtmosfera` vale na cena sem ela. */
const salasAte = (map: Pick<MapData, 'atmosferaNaTela'>, semAtmosfera = 0): number => (map.atmosferaNaTela === undefined ? semAtmosfera : (map.atmosferaNaTela.salasAte ?? LIMITES_DO_JOGO.patio.padrao))

/** A que fecha uma sala: tapa a vista, ou é janela ou porta. */
const fechaASala = ({ blocksLight, janela, door }: Wall): boolean => blocksLight || janela === true || door !== null

const contadas = new WeakMap<readonly Wall[], Map<string, CasinhasDeDentro | null>>()
/** Contas lembradas por lista de paredes: a do mestre e a de cada jogadora. */
const CONTAS = 12

/** Guardada pela lista de paredes: a ficha que anda não refaz a conta. `lembradas`: as que ela ainda tem como eram. */
function casinhasDeDentro(map: MapData, piso: number, ate: number, escondidas: readonly Wall[], lembradas: readonly Wall[] = []): CasinhasDeDentro | null {
  if (ate <= 0 || map.walls.length + lembradas.length === 0 || !(map.grid > 0)) return null
  const chave = `${map.width}x${map.height}@${map.grid}:${piso}:${ate}:${escondidas.map((w) => w.id).join(',')}:${lembradas.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, fechaASala(w)].join(' ')).join(',')}`
  const doMapa = contadas.get(map.walls) ?? new Map<string, CasinhasDeDentro | null>()
  contadas.set(map.walls, doMapa)
  const antes = doMapa.get(chave)
  if (antes !== undefined) return antes
  const fora = new Set(escondidas)
  const espaco = espacoDoPiso({ ...map, walls: [...map.walls.filter((w) => !fora.has(w)), ...lembradas].filter(fechaASala) }, piso)
  const dentro = dentroDosFechados(espaco, ate)
  const nova = dentro.includes(1) ? { passo: espaco.passo, colunas: espaco.colunas, linhas: espaco.linhas, dentro } : null
  if (doMapa.size >= CONTAS) doMapa.clear()
  doMapa.set(chave, nova)
  return nova
}

const fechaIgual = (a: Wall, b: Wall): boolean => a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2 && fechaASala(a) === fechaASala(b)

/** O que muda da lista do mestre para a dela: a parede posta, movida ou tirada onde ela conhece e não está olhando vale como ela a viu. */
function comoElaViu(map: MapData, escondidas: readonly Wall[], dela: readonly Wall[], conhecida: (ponto: RegionPoint) => boolean): { readonly saem: readonly Wall[]; readonly lembradas: readonly Wall[] } {
  const porId = new Map(dela.map((w) => [w.id, w]))
  const [jaFora, doMapa] = [new Set(escondidas), new Set(map.walls.map((w) => w.id))]
  const saem = [...escondidas]
  const lembradas = dela.filter((w) => !doMapa.has(w.id))
  for (const w of map.walls) {
    if (jaFora.has(w)) continue
    const comEla = porId.get(w.id)
    if (comEla === undefined ? !conhecida({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }) : fechaIgual(w, comEla)) continue
    saem.push(w)
    if (comEla !== undefined) lembradas.push(comEla)
  }
  return { saem, lembradas }
}

/** As casinhas viram retângulos: as seguidas de uma linha, e as linhas iguais uma embaixo da outra. */
function emRetangulos({ passo, colunas, linhas, dentro }: CasinhasDeDentro, vale: (coluna: number, linha: number) => boolean): RegionPoint[][] {
  const prontos: RegionPoint[][] = []
  let abertos = new Map<string, { readonly c0: number; readonly c1: number; readonly l0: number }>()
  const fechar = ({ c0, c1, l0 }: { readonly c0: number; readonly c1: number; readonly l0: number }, l1: number): void => {
    // A beira de fora conta uma casinha: a primeira do mapa é a 1.
    const [x0, y0, x1, y1] = [c0 - 1, l0 - 1, c1 - 1, l1 - 1].map((v) => v * passo)
    prontos.push([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }])
  }
  for (let l = 0; l <= linhas; l += 1) {
    const daLinha = new Map<string, { readonly c0: number; readonly c1: number; readonly l0: number }>()
    for (let c = 0; l < linhas && c < colunas; c += 1) {
      if (dentro[l * colunas + c] !== 1 || !vale(c, l)) continue
      const c0 = c
      while (c < colunas && dentro[l * colunas + c] === 1 && vale(c, l)) c += 1
      const chave = `${c0}:${c}`
      daLinha.set(chave, abertos.get(chave) ?? { c0, c1: c, l0: l })
    }
    for (const [chave, r] of abertos) if (!daLinha.has(chave)) fechar(r, l)
    abertos = daLinha
  }
  return prontos
}

const doMestre = new WeakMap<CasinhasDeDentro, RegionPoint[][]>()

/** As da tela de quem pergunta, em px de mundo: a do mestre sai das paredes; a da jogadora já veio pronta no recorte. A mesma cena devolve a MESMA lista. */
export function salasDeParedes(map: MapData, piso: number, semAtmosfera = 0): RegionPoint[][] {
  if (map.atmosferaSeca !== undefined) return map.atmosferaSeca
  const ate = salasAte(map, semAtmosfera)
  if (ate <= 0) return NENHUMA
  const { jogadorVeItem } = contextoDeCamadas(map)
  const casinhas = casinhasDeDentro(map, piso, ate, map.walls.filter((w) => (w.hidden === true && !soNaImagem(w)) || !jogadorVeItem('parede', w)))
  if (casinhas === null) return NENHUMA
  const prontas = doMestre.get(casinhas) ?? emRetangulos(casinhas, () => true)
  doMestre.set(casinhas, prontas)
  return prontas
}

/** O que vai no recorte: só as casas que ela conhece, fechadas pelas paredes da tela dela (`dela`). `undefined` = a cena não tem atmosfera. */
export function salasDeParedesParaJogador(map: MapData, piso: number, escondidas: readonly Wall[], dela: readonly Wall[], conhecida: (centro: RegionPoint) => boolean): RegionPoint[][] | undefined {
  if (map.atmosferaNaTela === undefined) return undefined
  const { saem, lembradas } = comoElaViu(map, escondidas, dela, conhecida)
  const casinhas = casinhasDeDentro(map, piso, salasAte(map), saem, lembradas)
  if (casinhas === null) return NENHUMA
  // Uma pergunta por quadrado, e não por casinha: ela conhece o chão de quadrado em quadrado.
  const { colunas, linhas, passo } = casinhas
  const [largura, porQuadrado] = [Math.ceil(map.width) + 1, map.grid / passo]
  const sabidas = new Uint8Array(largura * (Math.ceil(linhas / porQuadrado) + 1))
  return emRetangulos(casinhas, (c, l) => {
    if (c < 1 || l < 1 || c >= colunas - 1 || l >= linhas - 1) return false
    const [col, lin] = [Math.floor((c - 1) / porQuadrado), Math.floor((l - 1) / porQuadrado)]
    const q = lin * largura + col
    if (sabidas[q] === 0) sabidas[q] = conhecida({ x: (col + 0.5) * map.grid, y: (lin + 0.5) * map.grid }) ? 1 : 2
    return sabidas[q] === 1
  })
}
