/**
 * As VERSÕES da panela solta (22/12/2026, família "Balcão e fogo da taverna"). A 1ª, `cabo`, é a de partida e mora em
 * `../panelasSoltas.ts`. As outras são outra coisa, e não a mesma panela mudada:
 *
 * - `duasAlcas`: a panela vazia, de duas alças, com o fundo raspado à vista;
 * - `caneca`: a caneca de estanho sozinha, com a espuma transbordando, maior que a do trio para ler do mesmo tanto;
 * - `colher`: a colher de pau comprida, deitada de través;
 * - `trio`: a panelinha de arame, a caneca e a colher de quem acampou.
 */
import type { VersoesDesenhadas } from '.'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import type { Cena } from '../motor'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { alcaDeLado, arameCaido, beicoDaPanela, bojoDaPanela, canecaDeEstanho, colherDePau, ESCURO_DA_PANELA, fundoVazio } from '../apoioDoBalcaoEFogo'
import { ALTURA_DA_PANELA, caldoComDoisPedacos, panelaRasa, PEGADA_DAS_PANELAS } from '../panelasSoltas'

const naPegada = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => noTamanho(c, cena, PEGADA_DAS_PANELAS, (alvo) => {
  alvo.corDoPiso = ESCURO_DA_PANELA
  desenhar(c, alvo)
})

const duasAlcas = naPegada((c, cena) => {
  const panela = panelaRasa(c, [0, 0.2], 11.2, 10501)
  bojoDaPanela(c, cena, panela)
  fundoVazio(c, cena, panela, 0.72, 10510)
  beicoDaPanela(c, cena, panela, 2.6)
  for (const [i, ang] of [-0.2, Math.PI - 0.2].entries()) alcaDeLado(c, cena, panela, { ang, perto: 9.9, longe: 15.2, abre: 3.9, r: 1.15 }, 10520 + i)
})

const caneca = naPegada((c, cena) => {
  canecaDeEstanho(c, cena, { x: -3.2, y: 1, r: 8.8, asa: -0.42, dentro: 'espuma', alta: ALTURA_DA_PANELA, metal: c.m.metal, sem: 10540 })
})

const colher = naPegada((c, cena) => {
  colherDePau(c, cena, { x: 0, y: 0, ang: -0.56, k: 1.05 }, c.m.madeira, 10560)
})

const trio = naPegada((c, cena) => {
  const panela = panelaRasa(c, [-6, 2.4], 9, 10601)
  bojoDaPanela(c, cena, panela)
  caldoComDoisPedacos(c, cena, { meio: panela.meio, r: panela.boca }, 0.8, 10610)
  beicoDaPanela(c, cena, panela, 1.7)
  arameCaido(c, cena, panela, -1.9, 11.8, 0.62, 10620)
  colherDePau(c, cena, { x: 5.6, y: -6.4, ang: -0.3, k: 0.64 }, c.m.madeira, 10630, 1.8)
  canecaDeEstanho(c, cena, { x: 8.2, y: 5.6, r: 4.5, asa: 0.5, dentro: 'cerveja', alta: ALTURA_DA_PANELA * 0.8, metal: c.m.metal, sem: 10640 })
})

export const versoesDasPanelasSoltas: VersoesDesenhadas = { duasAlcas, caneca, colher, trio }
