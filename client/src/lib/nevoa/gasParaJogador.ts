/**
 * GÁS PINTADO NO RECORTE DO JOGADOR (`types/mapa/gas.ts`): sai só a casa do
 * andar do grupo cujo centro ele conhece (vista agora ou lembrada), fora de
 * lugar escondido e de sala secreta (`mostra`, montado em `faseDoPacote.ts`).
 * O gás marcado "Oculto para jogadores" nunca sai, nem o desligado (a válvula
 * da automação o fechou, `desligado`). Vai só o desenho: a grade,
 * a cor, as casas e a força da nuvem do frasco. Nunca vão o id do mestre (vai um id da ordem do envio), a
 * resposta pronta, a marca de segredo nem as casas de outro andar.
 */
import type { MapData } from '../../types/map'
import type { GasDaCena, GasPintado } from '../../types/mapa/gas'
import { bitsQuePassam, casasDoPiso, gravarBits, lerBits, porBit, temBit } from '../../regras/gas'
import { gasSugado } from '../../regras/ralo'
import { boxOf } from './caixas'
import { chaveDosObjetos } from './cortesDaZona'
import type { Lugar } from './formaNoLugar'

interface Centro {
  x: number
  y: number
}

const centroDe = (gas: GasDaCena, i: number): Centro => ({ x: ((i % gas.colunas) + 0.5) * gas.casa, y: (Math.floor(i / gas.colunas) + 0.5) * gas.casa })

/** Quantas combinações de salas fechadas ficam guardadas por gás: uma por jogadora chega. */
const SALAS_POR_GAS = 12
const peloDeFora = new WeakMap<GasDaCena, Map<string, GasDaCena>>()

/** As casas da grade que ficam nestas salas. */
function casasDeDentro(gas: GasDaCena, salas: readonly Lugar[], dentro: (centro: Centro) => boolean): ReadonlySet<number> {
  const deDentro = new Set<number>()
  for (const { points } of salas) {
    const caixa = boxOf(points)
    if (caixa === null) continue
    const [c0, c1] = [Math.max(0, Math.floor(caixa.minX / gas.casa)), Math.min(gas.colunas - 1, Math.floor(caixa.maxX / gas.casa))]
    const [l0, l1] = [Math.max(0, Math.floor(caixa.minY / gas.casa)), Math.min(gas.linhas - 1, Math.floor(caixa.maxY / gas.casa))]
    for (let l = l0; l <= l1; l += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const i = l * gas.colunas + c
        if (!deDentro.has(i) && dentro(centroDe(gas, i))) deDentro.add(i)
      }
    }
  }
  return deDentro
}

/**
 * O gás do andar `piso` como ele é para quem não sabe dos lugares fechados `salas`, que ali são chão aberto: dentro deles vale o que há em
 * volta. A casa tem gás se ele chega dos dois lados, na linha ou na coluna; se há gás lá dentro ou não, a resposta é a mesma.
 * `lembrado`: o gás é o que ela já viu, casa por casa, e nem sempre os dois lados; fica a casa que ela viu e a que ele chega por algum.
 * Sem sala, volta o mesmo objeto.
 */
export function gasPeloLadoDeFora(gas: GasDaCena, piso: number, salas: readonly Lugar[], dentro: (centro: Centro) => boolean, lembrado = false): GasDaCena {
  if (salas.length === 0) return gas
  const chave = `${lembrado ? 'lembrado|' : ''}${piso}|${chaveDosObjetos(salas.map((r) => r.points))}`
  const guardados = peloDeFora.get(gas) ?? new Map<string, GasDaCena>()
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const total = gas.colunas * gas.linhas
  const deDentro = casasDeDentro(gas, salas, dentro)
  const gases = gas.gases.map((g): GasPintado => {
    const casas = casasDoPiso(g, piso)
    if (casas === undefined) return g
    const emVolta = lerBits(casas.bits, total)
    const chega = (i: number, dc: number, dl: number): boolean => {
      let [c, l] = [i % gas.colunas, Math.floor(i / gas.colunas)]
      while (deDentro.has(l * gas.colunas + c)) {
        c += dc
        l += dl
        if (c < 0 || l < 0 || c >= gas.colunas || l >= gas.linhas) return false
      }
      return temBit(emVolta, l * gas.colunas + c)
    }
    const bits = new Uint8Array(lerBits(casas.bits, total))
    let mudou = false
    for (const i of deDentro) {
      const tem = lembrado
        ? temBit(bits, i) && (chega(i, -1, 0) || chega(i, 1, 0) || chega(i, 0, -1) || chega(i, 0, 1))
        : (chega(i, -1, 0) && chega(i, 1, 0)) || (chega(i, 0, -1) && chega(i, 0, 1))
      if (temBit(bits, i) === tem) continue
      porBit(bits, i, tem)
      mudou = true
    }
    return mudou ? { ...g, casas: g.casas.map((c) => (c === casas ? { ...c, bits: gravarBits(bits) } : c)) } : g
  })
  const saida = gases.every((g, i) => g === gas.gases[i]) ? gas : { ...gas, gases }
  if (guardados.size >= SALAS_POR_GAS) guardados.clear()
  guardados.set(chave, saida)
  peloDeFora.set(gas, guardados)
  return saida
}

/**
 * O gás que vale para ela, antes da lembrança: sem o que os ralos sugam (`regras/ralo.ts`), e com as salas secretas fechadas como chão
 * aberto. Os ralos e as salas vêm do mapa do mestre, nunca do cortado: o ralo na zona oculta (ou secreto) também suga para ela, como a
 * comporta seca o rio.
 */
export function gasQueVale(o: { gas: GasDaCena | undefined; mapaDoMestre: MapData; piso: number; salas: readonly Lugar[]; dentro: (centro: Centro) => boolean }): GasDaCena | undefined {
  const vale = gasSugado(o.gas, o.mapaDoMestre.props, o.mapaDoMestre.regions)
  return vale === undefined ? undefined : gasPeloLadoDeFora(vale, o.piso, o.salas, o.dentro)
}

export function gasParaJogador(gas: GasDaCena | undefined, piso: number, mostra: (centro: Centro) => boolean): GasDaCena | undefined {
  if (gas === undefined) return undefined
  const gases: GasPintado[] = []
  for (const g of gas.gases) {
    if (g.secret === true || g.desligado === true) continue
    const doAndar = casasDoPiso(g, piso)
    const bits = doAndar === undefined ? null : bitsQuePassam(gas, doAndar, mostra)
    if (bits === null) continue
    gases.push({ id: `gas-${gases.length + 1}`, cor: g.cor, ...(g.nuvem === undefined ? {} : { nuvem: g.nuvem }), casas: [{ ...(piso === 0 ? {} : { piso }), bits }] })
  }
  return gases.length > 0 ? { casa: gas.casa, colunas: gas.colunas, linhas: gas.linhas, gases } : undefined
}
