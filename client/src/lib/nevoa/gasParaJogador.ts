/**
 * GÁS PINTADO NO RECORTE DO JOGADOR (`types/mapa/gas.ts`): sai só a casa do
 * andar do grupo cujo centro ele conhece (vista agora ou lembrada), fora de
 * lugar escondido e de sala secreta (`mostra`, montado em `faseDoPacote.ts`).
 * O gás marcado "Oculto para jogadores" nunca sai, nem o desligado (a válvula
 * da automação o fechou, `desligado`). Vai só o desenho: a grade,
 * a cor, as casas e a força da nuvem do frasco. Nunca vão o id do mestre (vai um id da ordem do envio), a
 * resposta pronta, a marca de segredo nem as casas de outro andar.
 */
import type { CasasDoGas, GasDaCena, GasPintado } from '../../types/mapa/gas'
import { bitsQuePassam, casasDoPiso, lerBits, temBit } from '../../regras/gas'

interface Centro {
  x: number
  y: number
}

/** A sala secreta fechada, que para ela é chão aberto: onde fica, e o que ela conheceria ali sem a sala. */
interface SalaFechada {
  readonly dentro: (centro: Centro) => boolean
  readonly conhece: (centro: Centro) => boolean
}
const NENHUMA_SALA: SalaFechada = { dentro: () => false, conhece: () => false }

/** A casa da sala fechada tem gás para ela se o de fora chega dos dois lados, na linha ou na coluna. */
function temGasDosDoisLados(gas: GasDaCena, casas: CasasDoGas, centro: Centro, dentro: SalaFechada['dentro']): boolean {
  const bits = lerBits(casas.bits, gas.colunas * gas.linhas)
  const deFora = (dc: number, dl: number): boolean => {
    let [c, l] = [Math.floor(centro.x / gas.casa), Math.floor(centro.y / gas.casa)]
    while (c >= 0 && l >= 0 && c < gas.colunas && l < gas.linhas) {
      if (!dentro({ x: (c + 0.5) * gas.casa, y: (l + 0.5) * gas.casa })) return temBit(bits, l * gas.colunas + c)
      c += dc
      l += dl
    }
    return false
  }
  return (deFora(-1, 0) && deFora(1, 0)) || (deFora(0, -1) && deFora(0, 1))
}

export function gasParaJogador(gas: GasDaCena | undefined, piso: number, mostra: (centro: Centro) => boolean, sala: SalaFechada = NENHUMA_SALA): GasDaCena | undefined {
  if (gas === undefined) return undefined
  const gases: GasPintado[] = []
  for (const g of gas.gases) {
    if (g.secret === true || g.desligado === true) continue
    const doAndar = casasDoPiso(g, piso)
    const bits = doAndar === undefined ? null : bitsQuePassam(gas, doAndar, (centro) => mostra(centro) || (sala.dentro(centro) && sala.conhece(centro) && temGasDosDoisLados(gas, doAndar, centro, sala.dentro)))
    if (bits === null) continue
    gases.push({ id: `gas-${gases.length + 1}`, cor: g.cor, ...(g.nuvem === undefined ? {} : { nuvem: g.nuvem }), casas: [{ ...(piso === 0 ? {} : { piso }), bits }] })
  }
  return gases.length > 0 ? { casa: gas.casa, colunas: gas.colunas, linhas: gas.linhas, gases } : undefined
}
