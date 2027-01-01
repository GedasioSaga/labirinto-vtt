/**
 * OS MOINHOS (P46): cada um de pé num lugar alto e aberto perto do mar. O cartão pede quantos, e o que ele mostra é quantos estão de
 * pé. O tamanho pedido vale para todos; onde não cabe um tão grande, aquele nasce menor. A casa no chão dele sai, e volta com ele fora.
 * O que o mestre pegou na mão não obedece a estas réguas: quem mexe nele é `gestoDoMoinho.ts`. Pura.
 */
import type { EscolhasDosMoinhos, MoinhoDaCidade } from '../../types/mapa/estiloDaCidade'
import { Blocos, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, sorte, type Caixa, type Ponto } from './contas'
import { MENOR_MOINHO, MOINHOS_DE_FABRICA, QUANTOS_MOINHOS } from './estilo'
import { abrirEEncher, type TracoDaRua } from './gestosDaRua'
import { aguaEm } from './mar/campo'
import { campoDaCena } from './mar/campoDaCena'
import { MARCAS, MODELO, X, Y, ehArmazem } from './modelos'
import { abrirMoinho, fecharMoinho } from './moinho'
import { semMudar, type ResultadoDoGesto } from './resultado'
import { RAIO_DO_MOINHO, linhaDaMuralha, type CenaDaCidade } from './terreno'

export interface GestoDosMoinhos {
  readonly tipo: 'mudarMoinhos'
  readonly muda: Partial<EscolhasDosMoinhos>
}

/** Entre um e outro cabem as pás dos dois. */
const LONGE_DO_OUTRO = 29
/** Do mar ele fica perto o bastante para o vento, com a torre em chão seco. */
const LONGE_DO_MAR = -17
export const SECO = 1.6
/** A varanda pode passar por cima da areia e da água, com os postes nela: numa vila pequena o moinho grande só cabe na beira. */
export const PARTE_EM_TERRA = 0.62
const PASSO_DO_TAMANHO = 0.05
/** Um armazém no caminho pesa muito mais do que uma casa: o número deles também foi escolhido. */
const [PESO_DA_CASA, PESO_DO_ARMAZEM, MEIO_ARMAZEM] = [0.7, 20, 6]
const PASSO_DA_BUSCA = 2.5
/** Até onde de uma casa o moinho ainda é da cidade. */
const PERTO_DE_CASA = 26
/** O vento só muda as pás: nenhum chão se refaz. */
const LUGAR_NENHUM: Caixa = [0, 0, 0, 0]

const moinhosDe = (cena: CenaDaCidade): readonly MoinhoDaCidade[] => cena.moinhos?.lugares ?? []
export const pesDoMoinho = ([, x, y, tam]: MoinhoDaCidade): TracoDaRua => ({ linha: [[x, y], [x + 0.01, y]], largura: RAIO_DO_MOINHO * tam * 2, folga: 0 })

export function comLugares(cena: CenaDaCidade, lugares: readonly MoinhoDaCidade[], { tamanho, vento }: Pick<EscolhasDosMoinhos, 'tamanho' | 'vento'>): CenaDaCidade {
  const { moinhos: _antes, ...resto } = cena
  return lugares.length === 0 ? resto : { ...resto, moinhos: { tamanho, vento, lugares } }
}

/** O que os moinhos desta cena têm hoje, como o cartão os pede. */
export const escolhasDosMoinhosDaqui = ({ moinhos }: Pick<CenaDaCidade, 'moinhos'>): EscolhasDosMoinhos =>
  (moinhos === undefined ? MOINHOS_DE_FABRICA : { quantos: moinhos.lugares.length, tamanho: moinhos.tamanho, vento: moinhos.vento })

export function mudarMoinhos(cena: CenaDaCidade, { muda }: GestoDosMoinhos): ResultadoDoGesto {
  const antes = escolhasDosMoinhosDaqui(cena)
  const quantos = muda.quantos ?? antes.quantos
  // Quem pôs mais do que a régua alcança não perde nenhum por mudar o vento.
  const pedido: EscolhasDosMoinhos = { ...antes, ...muda, quantos: quantos <= antes.quantos ? quantos : Math.max(antes.quantos, Math.min(QUANTOS_MOINHOS.maximo, quantos)) }
  if (antes.quantos === 0 && pedido.quantos <= 0) return semMudar(cena)
  const base = comLugares(cena, moinhosDe(cena), pedido)
  if (pedido.quantos === antes.quantos && pedido.tamanho === antes.tamanho) return pedido.vento === antes.vento ? semMudar(cena) : { ...semMudar(base), mexida: LUGAR_NENHUM }
  const doTamanho = pedido.tamanho === antes.tamanho ? { ...semMudar(base), mexida: LUGAR_NENHUM } : comOTamanho(base, pedido)
  const r = pedido.quantos < antes.quantos ? comMenos(doTamanho.cena, pedido) : porMais(doTamanho.cena, pedido, pedido.quantos - moinhosDe(doTamanho.cena).length)
  const { mexida: _parte, ...somado } = somar(doTamanho, r)
  // O chão de vários moinhos fica espalhado pela cidade: o quintal inteiro se refaz.
  return somado
}

const somar = (a: ResultadoDoGesto, b: ResultadoDoGesto): ResultadoDoGesto => ({ ...a, cena: b.cena, nasceram: a.nasceram + b.nasceram, sairam: a.sairam + b.sairam, avisos: [...a.avisos, ...b.avisos] })

/** Os que sobram saem do último para o primeiro, os que o mestre pôs ou moveu só no fim, e o chão deles volta a ter casas. */
function comMenos(cena: CenaDaCidade, pedido: EscolhasDosMoinhos): ResultadoDoGesto {
  const ha = moinhosDe(cena)
  const ficam = new Set([...ha].sort((a, b) => Number(abrirMoinho(b).mexido) - Number(abrirMoinho(a).mexido)).slice(0, pedido.quantos))
  const saem = ha.filter((m) => !ficam.has(m))
  return { ...semMudar(cena), ...abrirEEncher(comLugares(cena, ha.filter((m) => ficam.has(m)), pedido), saem.map(pesDoMoinho), [], 'O moinho') }
}

/** Mais `faltam`, do tamanho pedido: primeiro um em cada ilha com casas. `zona` = só nesta parte do mapa. */
export function porMais(cena: CenaDaCidade, pedido: EscolhasDosMoinhos, faltam: number, zona?: Caixa): ResultadoDoGesto {
  if (faltam <= 0) return semMudar(cena)
  const procura = lugaresParaMoinho(cena, pedido.tamanho, zona)
  let r = semMudar(cena)
  let postos = 0
  while (postos < faltam) {
    const lugar = procura.melhor(r.cena, null)
    if (lugar === null) break
    r = somar(r, porAqui(r.cena, lugar, pedido))
    postos += 1
  }
  const quantos = moinhosDe(r.cena).length
  return postos < faltam ? { ...r, avisos: [...r.avisos, quantos === 0 ? 'Não há lugar para um moinho neste mapa.' : `Só há lugar para ${quantos === 1 ? '1 moinho' : `${quantos} moinhos`} neste mapa.`] } : r
}

/** De quanto em quanto se afasta do meio à procura do lugar do moinho, em casas. */
const VOLTAS_DO_MEIO = [0, 4, 6, 8, 11, 14] as const // as const: as distâncias exatas

/** Um moinho no meio da ilha ou, com a rua passando ali, o mais perto dele que couber. Na ilha sem casas ninguém procura lugar por ele. */
export function moinhoNoMeio(cena: CenaDaCidade, [cx, cy]: Ponto, pedido: EscolhasDosMoinhos, zona: Caixa): ResultadoDoGesto {
  const lugares = lugaresParaMoinho(cena, pedido.tamanho, zona)
  for (const d of VOLTAS_DO_MEIO) {
    for (let k = 0; k < (d === 0 ? 1 : 8); k += 1) {
      const [x, y] = [cx + Math.cos((k * Math.PI) / 4) * d, cy + Math.sin((k * Math.PI) / 4) * d]
      const tam = lugares.tamanhoEm(cena, x, y)
      if (tam > 0) return porAqui(cena, { x, y, tam }, pedido)
    }
  }
  return semMudar(cena, 'A ilha é pequena demais para um moinho: aumente o tamanho dela.')
}

interface LugarDoMoinho {
  readonly x: number
  readonly y: number
  readonly tam: number
}

/** Põe o moinho aqui. `quem` = o que já existia e só mudou de lugar ou de tamanho. */
function porAqui(cena: CenaDaCidade, { x, y, tam }: LugarDoMoinho, pedido: EscolhasDosMoinhos, quem?: MoinhoDaCidade): ResultadoDoGesto {
  const novo: MoinhoDaCidade = quem === undefined ? [cena.proximo, curto(x), curto(y), tam] : fecharMoinho({ ...abrirMoinho(quem), x: curto(x), y: curto(y), tam })
  const comEle = comLugares({ ...cena, proximo: cena.proximo + (quem === undefined ? 1 : 0) }, [...moinhosDe(cena), novo], pedido)
  // Em volta dele fica aberto: só o chão de um que saiu volta a encher.
  return { ...semMudar(cena), ...abrirEEncher(comEle, quem === undefined ? [] : [pesDoMoinho(quem)], [pesDoMoinho(novo)], 'O moinho') }
}

/** O tamanho de todos. Cada um cresce onde está; onde não cabe, vai para o melhor lugar da mesma ilha. */
function comOTamanho(cena: CenaDaCidade, pedido: EscolhasDosMoinhos): ResultadoDoGesto {
  const procura = lugaresParaMoinho(cena, pedido.tamanho)
  let menores = 0
  const fim = moinhosDe(cena).filter((m) => !abrirMoinho(m).mexido).reduce((r, m): ResultadoDoGesto => {
    const sem = comLugares(r.cena, moinhosDe(r.cena).filter(([id]) => id !== m[0]), pedido)
    const aqui = { x: m[1], y: m[2], tam: procura.tamanhoEm(sem, m[1], m[2]) }
    const outro = aqui.tam < pedido.tamanho ? procura.melhor(sem, m) : null
    const lugar = outro !== null && outro.tam > aqui.tam + PASSO_DO_TAMANHO ? outro : aqui
    if (lugar.tam === 0) return r
    if (lugar.tam < pedido.tamanho - PASSO_DO_TAMANHO) menores += 1
    return somar(r, porAqui(sem, lugar, pedido, m))
  }, semMudar(cena))
  if (menores === 0) return fim
  return { ...fim, avisos: [...fim.avisos, `${menores === 1 ? '1 moinho ficou menor' : `${menores} moinhos ficaram menores`}: não há chão livre desse tamanho entre as ruas.`] }
}

/** De que ilha é o ponto; `-1` = de nenhuma, ou o mapa não tem mar. */
function donoDaTerra({ mar }: CenaDaCidade): (x: number, y: number) => number {
  const terras = (mar?.ilhas ?? []).map((xy) => {
    const p = xy.flatMap((x, i): Ponto[] => (i % 2 === 0 ? [[x, xy[i + 1]]] : []))
    return { p, caixa: caixaDosPontos(p) }
  })
  return (x, y) => terras.findIndex(({ p, caixa: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && dentroDoContorno(p, x, y))
}

interface Candidato {
  readonly x: number
  readonly y: number
  readonly terra: number
  readonly moradores: number
  readonly raio: number
  readonly nota: number
}

/**
 * Quem acha lugar para moinho: `melhor` devolve um ponto longe das ruas e dos outros, com poucas casas no chão dele (`junto` = na mesma
 * ilha deste moinho); `tamanhoEm` diz o maior que cabe num ponto, ou `0`.
 */
function lugaresParaMoinho(cena: CenaDaCidade, maior: number, zona?: Caixa): { readonly tamanhoEm: (c: CenaDaCidade, x: number, y: number) => number; readonly melhor: (c: CenaDaCidade, junto: MoinhoDaCidade | null) => LugarDoMoinho | null } {
  const campo = campoDaCena(cena)
  const dono = donoDaTerra(cena)
  const teto = RAIO_DO_MOINHO * maior
  const menor = RAIO_DO_MOINHO * MENOR_MOINHO
  const [x0, y0, x1, y1]: Caixa = zona ?? (cena.terreno === undefined ? caixaDosPontos(cena.casas.map((c): Ponto => [c[X], c[Y]]), PERTO_DE_CASA) : [0, 0, cena.terreno.largura, cena.terreno.altura])
  const riscos = new Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly folga: number }>(16)
  const riscar = (p: readonly Ponto[], folga: number): void => {
    for (let k = 0; k < Math.max(1, p.length - 1); k += 1) {
      const [a, b] = [p[k], p[k + 1] ?? p[k]]
      riscos.por(caixaDosPontos([a, b], folga + teto), { a, b, folga })
    }
  }
  for (const r of cena.ruas) if (r.obra?.feitio !== 'quebramar') riscar(r.linha, r.largura / 2 + 0.2)
  for (const m of cena.muralhas ?? []) riscar(linhaDaMuralha(m), m.largura / 2 + 0.4)
  for (const { p, r, passageiro } of cena.barrado.linhas) if (passageiro !== true) riscar(p, r)
  for (const { p } of cena.barrado.areas) if (p.length > 0) riscar([...p, p[0]], 0.5)
  const casas = new Blocos<(typeof cena.casas)[number]>(16)
  const moradoresDe = new Map<number, number>()
  for (const c of cena.casas) {
    casas.por([c[X], c[Y], c[X], c[Y]], c)
    const terra = dono(c[X], c[Y])
    moradoresDe.set(terra, (moradoresDe.get(terra) ?? 0) + 1)
    // A casa aberta ou mudada à mão não sai: o moinho é que procura outro lugar.
    if (c[MARCAS] !== 0) riscar([[c[X], c[Y]]], MEIO_ARMAZEM)
  }

  /** O raio livre em volta do ponto, até o teto. */
  const raioEm = (x: number, y: number): number => {
    const seco = campo === null ? teto : (-aguaEm(campo, x, y) - SECO) / PARTE_EM_TERRA
    let raio = Math.min(teto, seco, Math.min(x - x0, y - y0, x1 - x, y1 - y) - 3)
    for (const s of raio < menor ? [] : riscos.perto([x, y, x, y])) raio = Math.min(raio, distanciaAoTrecho(x, y, ...s.a, ...s.b) - s.folga)
    return raio < menor || cena.barrado.areas.some(({ p, chao }) => chao !== true && dentroDoContorno(p, x, y)) ? 0 : raio
  }
  /** O tamanho que os outros deixam, do raio que o chão deixa. */
  const tamanho = (c: CenaDaCidade, x: number, y: number, raio: number): number => {
    const t = moinhosDe(c).reduce((livre, [, mx, my, tam]) => Math.min(livre, (2 * comprimento(mx - x, my - y)) / LONGE_DO_OUTRO - tam), raio / RAIO_DO_MOINHO)
    if (t < MENOR_MOINHO) return 0
    return t >= maior ? maior : curto(Math.floor(t / PASSO_DO_TAMANHO + 1e-6) * PASSO_DO_TAMANHO)
  }

  const procurar = (): Candidato[] => {
    const achados: Candidato[] = []
    for (let y = y0 + 4; y < y1 - 4; y += PASSO_DA_BUSCA) {
      for (let x = x0 + 4; x < x1 - 4; x += PASSO_DA_BUSCA) {
        const raio = raioEm(x, y)
        if (raio < menor) continue
        const terra = dono(x, y)
        const moradores = moradoresDe.get(terra) ?? 0
        if (moradores === 0) continue
        const vizinhas = casas.perto([x - PERTO_DE_CASA, y - PERTO_DE_CASA, x + PERTO_DE_CASA, y + PERTO_DE_CASA]).map((c) => ({ armazem: ehArmazem(c[MODELO]), d: comprimento(c[X] - x, c[Y] - y) }))
        const tira = vizinhas.reduce((n, { armazem, d }) => (d >= raio + (armazem ? MEIO_ARMAZEM : 2.6) ? n : n + (armazem ? PESO_DO_ARMAZEM : PESO_DA_CASA)), 0)
        const daAgua = campo === null ? LONGE_DO_MAR : aguaEm(campo, x, y)
        achados.push({ x, y, terra, moradores, raio, nota: tira + (teto - raio) * 3 + Math.max(0, LONGE_DO_MAR - daAgua) * 0.22 + (vizinhas.some(({ d }) => d < PERTO_DE_CASA) ? 0 : 6) + sorte(41, Math.round(x), Math.round(y)) * 2.4 })
      }
    }
    return achados
  }

  let candidatos: readonly Candidato[] | null = null
  return {
    tamanhoEm: (c, x, y) => tamanho(c, x, y, raioEm(x, y)),
    melhor(c, junto) {
      candidatos ??= procurar()
      const postos = moinhosDe(c).map(([, x, y]) => dono(x, y))
      const daqui = junto === null ? null : dono(junto[1], junto[2])
      let melhor: { readonly nota: number; readonly lugar: LugarDoMoinho } | null = null
      for (const v of candidatos) {
        if (daqui !== null && v.terra !== daqui) continue
        // Primeiro um em cada ilha, da mais povoada para a menos; só depois o segundo.
        const nota = v.nota + (junto === null ? postos.filter((t) => t === v.terra).length * 60 - Math.min(12, v.moradores / 12) : comprimento(v.x - junto[1], v.y - junto[2]) * 0.5)
        if (melhor !== null && nota >= melhor.nota) continue
        const tam = tamanho(c, v.x, v.y, v.raio)
        if (tam === 0) continue
        // O vizinho pode ter encolhido este: menor, ele vale menos do que o chão prometia.
        const comPerda = nota + Math.max(0, v.raio - tam * RAIO_DO_MOINHO) * 3
        if (melhor === null || comPerda < melhor.nota) melhor = { nota: comPerda, lugar: { x: v.x, y: v.y, tam } }
      }
      return melhor === null ? null : melhor.lugar
    },
  }
}
