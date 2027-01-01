/**
 * A PINTURA DE CIMA (29/12/2026): o Chão com material é desenhado por cima das Texturas (`lib/camadas/ordem.ts`), e a pincelada
 * dada em cima da grama não aparecia. A que nasce num piso com Chão com material, ou com caverna, vai para uma faixa acima dele.
 *
 * A ordem entre a tinta e o Chão que veio depois dela fica em números, os dois opcionais: a tinta leva a demão (`sobreOChao`, de 1
 * em diante) e a peça posta depois, a demão que ela cobre (`sobreAPintura`). Peça sem número está embaixo de toda pintura de cima;
 * tinta sem número, a de antes disto, segue embaixo do Chão. Nas faixas de cima a peça numerada é desenhada de novo no lugar dela
 * da ordem, e a faixa do Chão continua com todas: onde a borracha passa, é ela que se vê. A peça "embaixo de tudo" (`noFundo`, a grama
 * da cidade) já fica embaixo das Texturas de sempre: ela não sobe a tinta, e nunca volta por cima dela.
 *
 * O PISO DA CAVERNA cobre o Chão, a tinta e o caminho que já estavam ali. O que se pinta ou se põe no cavado depois (`naCaverna`)
 * sobe mais uma faixa. Sem nenhum desses itens não há faixa nem conta. Pura.
 */
import { CELULAS, DESCONHECIDA, SEM, celulaEm, ehAberta, lerBlocos, type LeituraDaCaverna } from '../regras/caverna/malha'
import type { Drawing, FloorPiece, MapData, PinceladaDeTextura, Region, RegionPoint } from '../types/map'
import { caixaDoAlvo } from './baldeDeTextura'
import { pointInRing } from './floorContour'
import { pieceBounds } from './floorSdf'
import { pisoDe } from './pisoDaEntidade'
import { amostrasDoTerreno, temMaterial } from './terrenoDoChao'
import { caixaDoCaminho, caixasSeTocam, type Caixa } from './texturas'

/** As duas faixas de cima, na ordem em que são desenhadas; o piso da caverna fica entre elas. */
export const ALTURAS_DA_PINTURA = ['sobreOChao', 'naCaverna'] as const
export type AlturaDaPintura = (typeof ALTURAS_DA_PINTURA)[number]

type Tinta = Extract<PinceladaDeTextura, { tipo: 'pincel' | 'balde' }>
export const ehTinta = (passo: PinceladaDeTextura): passo is Tinta => passo.tipo === 'pincel' || passo.tipo === 'balde'

const demaoDe = (passo: PinceladaDeTextura): number => (ehTinta(passo) ? (passo.sobreOChao ?? 0) : 0)
const nivelDe = (peca: FloorPiece): number => peca.sobreAPintura ?? 0
const ehDeCima = (passo: PinceladaDeTextura): boolean => ehTinta(passo) && passo.sobreOChao !== undefined

/** A peça que cobre a tinta de antes dela e fica embaixo da de depois. */
const entraNaOrdem = (peca: FloorPiece): boolean => peca.op === 'add' && temMaterial(peca) && peca.noFundo !== true

function alturaDaTinta(tinta: Tinta): AlturaDaPintura | null {
  if (tinta.sobreOChao === undefined) return null
  return tinta.naCaverna === true ? 'naCaverna' : 'sobreOChao'
}

/** Só a peça que a tela mostra com material volta a ser desenhada em cima. */
function alturaDaPeca(peca: FloorPiece): AlturaDaPintura | null {
  if (peca.hidden === true || !entraNaOrdem(peca)) return null
  return peca.naCaverna === true ? 'naCaverna' : peca.sobreAPintura === undefined ? null : 'sobreOChao'
}

const deBaixo = new WeakMap<readonly PinceladaDeTextura[], readonly PinceladaDeTextura[]>()

/** Os passos da faixa de sempre, embaixo do Chão com material: sem a tinta de cima. Sem nenhuma, a própria lista. */
export function passosDeBaixo(texturas: readonly PinceladaDeTextura[] | undefined): readonly PinceladaDeTextura[] | undefined {
  if (texturas === undefined || !texturas.some(ehDeCima)) return texturas
  let passos = deBaixo.get(texturas)
  if (passos === undefined) {
    passos = texturas.filter((passo) => !ehDeCima(passo))
    deBaixo.set(texturas, passos)
  }
  return passos
}

/** Um pedaço da lista de uma faixa: o passo da ferramenta, ou as peças de uma demão, desenhadas de novo ali. */
export type ParteDaPintura = { readonly tipo: 'passo'; readonly passo: PinceladaDeTextura } | { readonly tipo: 'pecas'; readonly nivel: number; readonly pecas: readonly FloorPiece[] }

function pecasPorNivel(floor: readonly FloorPiece[], altura: AlturaDaPintura): { readonly nivel: number; readonly pecas: readonly FloorPiece[] }[] {
  const daqui = floor.filter((peca) => alturaDaPeca(peca) === altura)
  const niveis = [...new Set(daqui.map(nivelDe))].sort((a, b) => a - b)
  // O buraco tira das peças de antes dele: vai junto, na ordem da lista.
  return niveis.map((nivel) => ({ nivel, pecas: floor.filter((peca) => peca.op === 'subtract' || (alturaDaPeca(peca) === altura && nivelDe(peca) === nivel)) }))
}

/** O que esta faixa pinta, na ordem. Vazia = a faixa não existe neste mapa. */
export function partesDaPintura(altura: AlturaDaPintura, texturas: readonly PinceladaDeTextura[] | undefined, floor: readonly FloorPiece[]): readonly ParteDaPintura[] {
  const temPeca = floor.some((peca) => alturaDaPeca(peca) === altura)
  const temTinta = texturas?.some((passo) => ehTinta(passo) && alturaDaTinta(passo) === altura) === true
  // Sobre o Chão, a peça sem tinta embaixo já está desenhada na faixa do Chão.
  if (altura === 'sobreOChao' ? !temTinta : !temTinta && !temPeca) return []
  const niveis = temPeca ? pecasPorNivel(floor, altura) : []
  const partes: ParteDaPintura[] = []
  const porAsPecas = (abaixoDe: number): void => {
    while (niveis.length > 0 && niveis[0].nivel < abaixoDe) {
      const parte = niveis.shift()
      if (parte !== undefined && (altura === 'naCaverna' || partes.length > 0)) partes.push({ tipo: 'pecas', ...parte })
    }
  }
  for (const passo of texturas ?? []) {
    if (ehTinta(passo)) {
      if (alturaDaTinta(passo) !== altura) continue
      porAsPecas(demaoDe(passo))
      partes.push({ tipo: 'passo', passo })
    } else if (partes.length > 0) partes.push({ tipo: 'passo', passo })
  }
  porAsPecas(Infinity)
  return partes
}

// ---------------------------------------------------------------------------
// Encosta no cavado?

/** O cavado de um andar: `tem` diz se o ponto (px de mundo) é piso de caverna, em qualquer nível. */
interface Cavado {
  readonly lado: number
  readonly tem: (p: RegionPoint) => boolean
}

function cavadoDe(leitura: LeituraDaCaverna, grade: number): Cavado {
  const lado = grade / CELULAS
  return { lado, tem: (p) => ehAberta(celulaEm(leitura, Math.floor(p.x / lado), Math.floor(p.y / lado))) }
}

/** O chão aberto da caverna que a jogadora conhece. */
export const cavadoDela = ({ cavernaVista, caraDaCaverna }: Pick<MapData, 'cavernaVista' | 'caraDaCaverna'>): Cavado | null =>
  cavernaVista === undefined || caraDaCaverna === undefined ? null : cavadoDe(lerBlocos(cavernaVista, DESCONHECIDA), caraDaCaverna.grade)

type MapaComPintura = Pick<MapData, 'grid' | 'width' | 'height' | 'floor' | 'texturas' | 'regions' | 'drawings' | 'cavernas' | 'cavernaVista' | 'caraDaCaverna'>

/** O chão aberto da caverna deste andar: a rocha em volta dele não conta. */
export function cavadoDoPiso(map: Pick<MapData, 'cavernas'>, piso: number): Cavado | null {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === piso)
  return caverna === undefined ? null : cavadoDe(lerBlocos(caverna.blocos, SEM), caverna.grade)
}

/** Amostras por lado da forma de um balde. */
const AMOSTRAS_DO_BALDE = 48

function contornoDoAlvo(tinta: Extract<Tinta, { tipo: 'balde' }>, regioes: readonly Region[]): readonly RegionPoint[] | null {
  const { alvo } = tinta
  if (alvo.tipo === 'area') return alvo.pontos
  return alvo.tipo === 'regiao' ? (regioes.find((r) => r.id === alvo.id)?.points ?? null) : null
}

function pincelNoCavado({ pontos, raio }: Extract<Tinta, { tipo: 'pincel' }>, { lado, tem }: Cavado): boolean {
  const passo = Math.max(lado, raio / 3)
  const n = Math.floor(raio / passo)
  const disco = (x: number, y: number): boolean => {
    for (let j = -n; j <= n; j += 1) for (let i = -n; i <= n; i += 1) if (Math.hypot(i, j) * passo <= raio && tem({ x: x + i * passo, y: y + j * passo })) return true
    return false
  }
  return pontos.some((p, k) => {
    const antes = pontos[k - 1] ?? p
    const quantos = Math.max(1, Math.ceil(Math.hypot(p.x - antes.x, p.y - antes.y) / raio))
    for (let q = 1; q <= quantos; q += 1) if (disco(antes.x + ((p.x - antes.x) * q) / quantos, antes.y + ((p.y - antes.y) * q) / quantos)) return true
    return false
  })
}

function baldeNoCavado(tinta: Extract<Tinta, { tipo: 'balde' }>, caixa: Caixa, regioes: readonly Region[], { lado, tem }: Cavado): boolean {
  const contorno = contornoDoAlvo(tinta, regioes)
  const anel = contorno === null ? null : [...contorno]
  const passo = Math.max(lado, (caixa.maxX - caixa.minX) / AMOSTRAS_DO_BALDE, (caixa.maxY - caixa.minY) / AMOSTRAS_DO_BALDE)
  for (let y = caixa.minY + passo / 2; y < caixa.maxY; y += passo) {
    for (let x = caixa.minX + passo / 2; x < caixa.maxX; x += passo) if (tem({ x, y }) && (anel === null || pointInRing({ x, y }, anel))) return true
  }
  return false
}

const caixaDaTinta = (tinta: Tinta, regioes: readonly Region[], desenhos: readonly Drawing[]): Caixa | null =>
  tinta.tipo === 'pincel' ? caixaDoCaminho(tinta.pontos, tinta.raio) : caixaDoAlvo(tinta.alvo, regioes, desenhos)

const tintaNoCavado = (tinta: Tinta, caixa: Caixa, regioes: readonly Region[], cavado: Cavado): boolean =>
  tinta.tipo === 'pincel' ? pincelNoCavado(tinta, cavado) : baldeNoCavado(tinta, caixa, regioes, cavado)

/** O que forra mais que isto do mapa é o fundo da cena, e não algo posto dentro da caverna (`regras/caverna/reservas.ts`). */
const PARTE_QUE_JA_E_FUNDO = 0.5

function forraOMapa({ width, height, grid }: Pick<MapData, 'width' | 'height' | 'grid'>, { minX, minY, maxX, maxY }: Caixa): boolean {
  return (maxX - minX) * (maxY - minY) >= width * height * grid * grid * PARTE_QUE_JA_E_FUNDO
}

/** As caixas do que já está na faixa de cima do piso da caverna: quem encosta nelas depois também sobe, para não ficar embaixo. */
function caixasNaCaverna(map: MapaComPintura, piso: number): Caixa[] {
  const daTinta = (map.texturas ?? []).flatMap((passo) => (ehTinta(passo) && passo.naCaverna === true && pisoDe(passo) === piso ? (caixaDaTinta(passo, map.regions, map.drawings) ?? []) : []))
  return [...daTinta, ...map.floor.flatMap((peca) => (peca.naCaverna === true && entraNaOrdem(peca) && pisoDe(peca) === piso ? pieceBounds(peca) : []))]
}

// ---------------------------------------------------------------------------
// O que nasce

/** A maior demão e o maior nível do piso, e se ele tem Chão com material. */
function alturasDoPiso(map: Pick<MapData, 'floor' | 'texturas'>, piso: number): { readonly demao: number; readonly nivel: number; readonly temChao: boolean } {
  let [demao, nivel, temChao] = [0, 0, false]
  for (const passo of map.texturas ?? []) if (pisoDe(passo) === piso) demao = Math.max(demao, demaoDe(passo))
  for (const peca of map.floor) {
    if (pisoDe(peca) !== piso || !entraNaOrdem(peca)) continue
    temChao = true
    nivel = Math.max(nivel, nivelDe(peca))
  }
  return { demao, nivel, temChao }
}

/**
 * O passo que nasce agora na lista do piso: a tinta vai por cima do Chão com material e do piso da caverna que já estão ali. Sem
 * nenhum dos dois, ela é como sempre foi, e o que for posto depois a cobre.
 */
export function porCimaDoChao(map: MapaComPintura, piso: number, passo: PinceladaDeTextura): PinceladaDeTextura {
  if (!ehTinta(passo)) return passo
  const { demao, nivel, temChao } = alturasDoPiso(map, piso)
  const cavado = cavadoDoPiso(map, piso)
  if (!temChao && cavado === null && demao === 0) return passo
  const deCima: Tinta = { ...passo, sobreOChao: Math.max(1, demao, nivel + 1) }
  const caixa = cavado === null ? null : caixaDaTinta(passo, map.regions, map.drawings)
  if (cavado === null || caixa === null || (passo.tipo === 'balde' && forraOMapa(map, caixa))) return deCima
  const sobe = caixasNaCaverna(map, piso).some((outra) => caixasSeTocam(outra, caixa)) || tintaNoCavado(passo, caixa, map.regions, cavado)
  return sobe ? { ...deCima, naCaverna: true } : deCima
}

/** O começo do número do chão que o mestre põe no Construtor: ele entra por baixo das ruas, e quem conta a altura dele é `regras/construtor/chaoNaMao.ts`. */
export const CHAO_DA_MAO = 'chao-'

export function comAltura(peca: FloorPiece, nivel: number, naCaverna: boolean): FloorPiece {
  if (nivelDe(peca) === nivel && (peca.naCaverna === true) === naCaverna) return peca
  const { sobreAPintura: _nivel, naCaverna: _alto, ...resto } = peca
  return { ...resto, ...(nivel > 0 ? { sobreAPintura: nivel } : {}), ...(naCaverna ? { naCaverna: true as const } : {}) }
}

/**
 * A peça de Chão com material que nasceu no passo fica por cima da pintura e do piso da caverna que já estavam ali. Roda em todo
 * passo do mestre (`comOsAcertosDoPasso`), para valer na ferramenta, no colar e na rua da cidade. Nada mudou: `depois` ele mesmo.
 * `soOndeCobre` = só a peça que passa por alguma pintura ganha o número: a cidade pronta põe 2.000 ruas de uma vez, e o contorno de
 * cada rua com número é contado de novo na faixa de cima (48 s com todas).
 */
export function pecasPorCimaDaPintura(antes: MapData, depois: MapData, { soOndeCobre = false } = {}): MapData {
  if (antes.floor === depois.floor) return depois
  const existiam = new Set(antes.floor.map((peca) => peca.id))
  const porPiso = new Map<number, { readonly demao: number; readonly cavado: Cavado | null; readonly altas: Caixa[] }>()
  const doPiso = (piso: number) => {
    let pronto = porPiso.get(piso)
    if (pronto === undefined) {
      const cavado = cavadoDoPiso(depois, piso)
      pronto = { demao: alturasDoPiso({ floor: [], texturas: depois.texturas }, piso).demao, cavado, altas: cavado === null ? [] : caixasNaCaverna({ ...depois, floor: antes.floor }, piso) }
      porPiso.set(piso, pronto)
    }
    return pronto
  }
  const pintadas = soOndeCobre ? (depois.texturas ?? []).flatMap((passo) => (ehTinta(passo) && passo.sobreOChao !== undefined ? (caixaDaTinta(passo, depois.regions, depois.drawings) ?? []) : [])) : []
  const floor = depois.floor.map((peca) => {
    if (existiam.has(peca.id) || !entraNaOrdem(peca) || peca.id.startsWith(CHAO_DA_MAO)) return peca
    const { demao: aMaior, cavado, altas } = doPiso(pisoDe(peca))
    const caixa = pieceBounds(peca)
    const demao = soOndeCobre && !pintadas.some((outra) => caixasSeTocam(outra, caixa)) ? 0 : aMaior
    if (cavado === null) return comAltura(peca, demao, false)
    const forra = peca.shape.kind !== 'corridor' && forraOMapa(depois, caixa)
    const sobe = !forra && (altas.some((outra) => caixasSeTocam(outra, caixa)) || amostrasDoTerreno(peca, depois.grid).some(cavado.tem))
    if (sobe) altas.push(caixa)
    return comAltura(peca, demao, sobe)
  })
  return floor.every((peca, i) => peca === depois.floor[i]) ? depois : { ...depois, floor }
}

/** Há pintura deste piso embaixo de alguma peça de Chão com material? É quando o botão do painel tem o que fazer. */
export function temPinturaEmbaixoDoChao(map: Pick<MapData, 'floor' | 'texturas'>, piso: number): boolean {
  const { nivel, temChao } = alturasDoPiso(map, piso)
  return temChao && (map.texturas ?? []).some((passo) => ehTinta(passo) && pisoDe(passo) === piso && demaoDe(passo) <= nivel)
}

/** A pintura toda do piso por cima de todo o Chão com material que ele tem agora, na ordem em que foi feita. O piso da caverna continua cobrindo a que ele cobria. */
export function pinturaTrazidaParaCima(map: Pick<MapData, 'floor' | 'texturas'>, piso: number): PinceladaDeTextura[] {
  const demao = alturasDoPiso(map, piso).nivel + 1
  return (map.texturas ?? []).map((passo) => (ehTinta(passo) && pisoDe(passo) === piso ? { ...passo, sobreOChao: demao } : passo))
}

// ---------------------------------------------------------------------------
// Jogadora

/** O mesmo item com os mesmos números volta o MESMO objeto: o pacote só leva o que mudou. */
function guardarProntos<T extends object>(): (item: T, numero: number, naCaverna: boolean, fazer: () => T) => T {
  const prontos = new WeakMap<T, { readonly numero: number; readonly naCaverna: boolean; readonly pronto: T }>()
  return (item, numero, naCaverna, fazer) => {
    const antes = prontos.get(item)
    if (antes !== undefined && antes.numero === numero && antes.naCaverna === naCaverna) return antes.pronto
    const pronto = fazer()
    prontos.set(item, { numero, naCaverna, pronto })
    return pronto
  }
}

const tintaDela = guardarProntos<PinceladaDeTextura>()
const pecaDela = guardarProntos<FloorPiece>()

/**
 * Os números do recorte dela saem SÓ do que ela recebe: as demãos viram postos seguidos, a peça sem tinta conhecida embaixo perde o
 * número, e "por cima do piso da caverna" só fica no que encosta no cavado que ela conhece. Assim nenhum deles conta que há mais
 * pintura, mais chão ou uma caverna onde ela não viu.
 */
export function pinturaDeCimaParaJogador<T extends MapaComPintura>(recorte: T): T {
  const { texturas, floor } = recorte
  const tintas = (texturas ?? []).filter(ehTinta)
  if (!tintas.some(ehDeCima) && !floor.some((peca) => peca.sobreAPintura !== undefined || peca.naCaverna === true)) return recorte
  const niveis = [...new Set(floor.flatMap((peca) => (entraNaOrdem(peca) ? [nivelDe(peca)] : [])))].sort((a, b) => a - b)
  const demaos = [...new Set(tintas.map(demaoDe).filter((n) => n > 0))].sort((a, b) => a - b)
  // Duas demãos sem peça conhecida entre elas são a mesma.
  const degraus = demaos.filter((n, i) => i === 0 || niveis.some((k) => k >= demaos[i - 1] && k < n))
  const posto = (n: number): number => degraus.filter((d) => d <= n).length

  const cavado = cavadoDela(recorte)
  const altos = new Set<object>()
  if (cavado !== null) {
    const candidatos = [
      ...tintas.flatMap((tinta) => {
        const caixa = tinta.naCaverna === true ? caixaDaTinta(tinta, recorte.regions, recorte.drawings) : null
        return caixa === null ? [] : [{ item: tinta, caixa, toca: () => tintaNoCavado(tinta, caixa, recorte.regions, cavado) }]
      }),
      ...floor.flatMap((peca) => (peca.naCaverna === true && entraNaOrdem(peca) ? [{ item: peca, caixa: pieceBounds(peca), toca: () => amostrasDoTerreno(peca, recorte.grid).some(cavado.tem) }] : [])),
    ]
    let faltam = candidatos.filter((c) => !c.toca())
    let sobem = candidatos.filter((c) => !faltam.includes(c))
    while (sobem.length > 0) {
      for (const { item } of sobem) altos.add(item)
      const daVez = sobem
      sobem = faltam.filter((c) => daVez.some((outra) => caixasSeTocam(outra.caixa, c.caixa)))
      faltam = faltam.filter((c) => !sobem.includes(c))
    }
  }
  return {
    ...recorte,
    ...(texturas === undefined ? {} : {
      texturas: texturas.map((passo) => {
        if (!ehTinta(passo) || passo.sobreOChao === undefined) return passo
        const [numero, alta] = [Math.max(1, posto(passo.sobreOChao)), altos.has(passo)]
        const { naCaverna: _alta, ...resto } = passo
        return tintaDela(passo, numero, alta, () => ({ ...resto, sobreOChao: numero, ...(alta ? { naCaverna: true as const } : {}) }))
      }),
    }),
    floor: floor.map((peca) => {
      if (peca.sobreAPintura === undefined && peca.naCaverna === undefined) return peca
      const dela = entraNaOrdem(peca)
      const [numero, alta] = [dela ? posto(nivelDe(peca)) : 0, dela && altos.has(peca)]
      return pecaDela(peca, numero, alta, () => comAltura(peca, numero, alta))
    }),
  }
}
