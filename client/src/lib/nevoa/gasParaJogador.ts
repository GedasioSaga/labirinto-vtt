/**
 * GÁS PINTADO NO RECORTE DO JOGADOR (`types/mapa/gas.ts`): sai só a casa do
 * andar do grupo cujo centro ele conhece (vista agora ou lembrada), fora de
 * lugar escondido e de sala secreta (`mostra`, montado em `faseDoPacote.ts`).
 * O gás marcado "Oculto para jogadores" nunca sai, nem o desligado (a válvula
 * da automação o fechou, `desligado`). Vai só o desenho: a grade,
 * a cor, as casas e a força da nuvem do frasco. Nunca vão o id do mestre (vai um id da ordem do envio), a
 * resposta pronta, a marca de segredo nem as casas de outro andar.
 */
import type { GasDaCena, GasPintado } from '../../types/mapa/gas'
import { bitsQuePassam, casasDoPiso } from '../../regras/gas'

export function gasParaJogador(gas: GasDaCena | undefined, piso: number, mostra: (centro: { x: number; y: number }) => boolean): GasDaCena | undefined {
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
