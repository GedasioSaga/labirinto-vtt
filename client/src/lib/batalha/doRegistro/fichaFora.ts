import type { DadosDaCarta, FichaForaDoMapa } from '../cartaDeVolta'
import { turnosVazios, type AcoesExtras, type TurnosDaCena } from '../turnos'
import { reverterTurnos } from './reverter'
import type { LinhaDoRegistro } from './tipos'

/**
 * O DESFAZER COM A FICHA FORA DO MAPA (22/12/2026). O que uma ficha apagada levou da batalha espera guardado por ela
 * (`FichaForaDoMapa`), e o Desfazer de uma linha só mexe nos turnos de agora: a ficha voltava com o golpe, as ações extras
 * ou a carta que a linha riscada tinha dado. Aqui a mesma reversão (`reverterTurnos`) corre sobre o que ela guardou. Mora
 * fora de `cartaDeVolta.ts` porque o `reverter.ts` importa aquele.
 */

/** O que ela guardou, na forma dos turnos: só as cartas, os selos e os golpes dela. */
function comoTurnos({ cartas, selos, golpes, contras, vez, rodada }: FichaForaDoMapa): TurnosDaCena {
  const extras: Record<string, AcoesExtras> = {}
  for (const { carta, dados } of cartas) if (dados?.extras !== undefined) extras[carta.id] = dados.extras
  return { ...turnosVazios(), cartas: cartas.map(({ carta }) => carta), vez, rodada, extras, selos, golpes, contras }
}

function comExtras(dados: DadosDaCarta | undefined, extras: AcoesExtras | undefined): { dados?: DadosDaCarta } {
  const { extras: _antes, ...resto } = dados ?? {}
  const novos: DadosDaCarta = extras === undefined ? resto : { ...resto, extras }
  return Object.keys(novos).length === 0 ? {} : { dados: novos }
}

/** O que a ficha guardou, sem o que deram as linhas desfeitas enquanto ela estava fora. Nenhuma = o MESMO objeto. */
export function semOQueFoiDesfeito(fora: FichaForaDoMapa, registro: readonly LinhaDoRegistro[]): FichaForaDoMapa {
  const desfeitas = registro.filter((linha) => linha.desfeita !== undefined && linha.seq <= fora.ultimaLinha && !fora.jaDesfeitas.includes(linha.id))
  if (desfeitas.length === 0) return fora
  // Na ordem em que o mestre as desfez: as ações extras voltam ao valor de antes de cada linha.
  const dela = desfeitas
    .sort((a, b) => (a.desfeita?.quando ?? 0) - (b.desfeita?.quando ?? 0) || b.seq - a.seq)
    .reduce((turnos, linha) => reverterTurnos(turnos, linha.reversao), comoTurnos(fora))
  const ficam = new Set(dela.cartas.map((carta) => carta.id))
  const sairam = fora.cartas.filter(({ carta }) => !ficam.has(carta.id))
  /** O lugar guardado contava a carta que não volta: quem vinha depois dela anda um para a frente. */
  const lugar = (indice: number): number => indice - sairam.filter((outra) => outra.indice < indice).length
  const { tokenId } = fora
  return {
    ...fora,
    cartas: fora.cartas.filter(({ carta }) => ficam.has(carta.id)).map(({ carta, indice, dados }) => ({ carta, indice: lugar(indice), ...comExtras(dados, dela.extras[carta.id]) })),
    selos: (dela.selos ?? []).filter((selo) => selo.tokenId === tokenId),
    golpes: (dela.golpes ?? []).filter((golpe) => golpe.atacanteTokenId === tokenId || golpe.alvos.some((alvo) => alvo.tokenId === tokenId)),
    contras: (dela.contras ?? []).filter((contra) => contra.tokenId === tokenId),
  }
}
