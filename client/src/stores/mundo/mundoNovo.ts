/** O mundo que nasce com a cena, e o que fica quando o mestre sorteia outro. */
import { ESCOLHAS, ESTILO_DE_FABRICA, deFabrica } from '../../regras/mundo/escolhas'
import { SEMENTE_MAXIMA } from '../../regras/mundo/leitura'
import type { MundoDaCena } from '../../types/mapa/mundo'

/** A folha do mundo em casas: 57 por 40 de 36 px dão 2052 por 1440, e 1 px da cena é 1 `u` do papel. */
export const FOLHA_DO_MUNDO = { width: 57, height: 40, grid: 36 }
export const NOME_DA_CENA_DO_MUNDO = 'Mapa do mundo'

/** De 1 a dois bilhões, pelo sorteio do sistema: a semente de um mundo não se adivinha pela de outro. */
export function sortearSemente(): number {
  const [n] = crypto.getRandomValues(new Uint32Array(1))
  return 1 + (n % SEMENTE_MAXIMA)
}
export const mundoNovo = (): MundoDaCena => ({ semente: sortearSemente(), escolhas: deFabrica(), estilo: ESTILO_DE_FABRICA, pele: sortearSemente() })

/**
 * Outro mundo no mesmo papel: o desenho, os nomes, os segredos e a viagem eram do mundo de antes. O que aparece na folha e o jeito de viajar
 * ficam, e a chave de consultar também. Com a mesma semente e as mesmas escolhas é o mesmo mundo: as cenas dos lugares, as cidades guardadas,
 * os brasões e o grupo já ter estado nele também ficam.
 */
export function outroMundo(antes: MundoDaCena, muda: Partial<MundoDaCena>): MundoDaCena {
  const { escolhas, estilo, ligas, faixa, ritmo, pele, pinos, brasoes, sementesDasCidades, consulta, visitado } = antes, novas = muda.escolhas ?? escolhas
  const oMesmo = (muda.semente ?? antes.semente) === antes.semente && ESCOLHAS.every((e) => novas[e.id] === escolhas[e.id])
  return { semente: antes.semente, escolhas, estilo, pele: oMesmo ? pele : sortearSemente(), ...(oMesmo && { ...(pinos && { pinos }), ...(brasoes && { brasoes }), ...(sementesDasCidades && { sementesDasCidades }), ...(visitado && { visitado }) }), ...(consulta && { consulta }), ...(ligas && { ligas }), ...(faixa !== undefined && { faixa }), ...(ritmo && { ritmo }), ...muda }
}
