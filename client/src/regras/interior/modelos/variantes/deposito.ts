import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, cadeiras, FILEIRA, junto, MEDIEVAL, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca } from './pecas'

/*
 * AS VARIANTES DO DEPÓSITO (pesquisa de 17/12, VARIACOES-CASA.md, D1 a D5). Fora, por FALTA: a garrafeira, a caixa de
 * areia com raízes, a estante de aço e a bicicleta.
 * A ADEGA (20/12/2026, `arrumacaoAdega.ts`): a D1 aceita as 4 arrumações de `docs/design/referencias-casas/adega.md` §2
 * (a época e a riqueza escolhem); a D2 e a D3 só o porão (A), que a §5 diz que elas cobrem. A D4 e a D5 seguem peça a peça.
 */

export const VARIANTES_DO_DEPOSITO: readonly VarianteDoInterior[] = [
  {
    id: 'adega', codigo: 'D1', nome: 'Adega de barris', epoca: 'ambas', padroes: ['medio', 'rico'], minimo: [3, 4], ideal: [5, 7], principal: 'barris', arrumacaoDaAdega: ['fileiras', 'caveRica', 'garrafas', 'porao'],
    pecas: [
      peca('barris', 'guarda', PAREDE, [2, 6, 5], [c('barrisDeitados')], OBRIG),
      peca('tonel', 'guarda', PAREDE_LONGE, [0, 1, 20], [c('tonelDeAdega')]),
      peca('prova', 'mesaComCadeiras', PAREDE_PERTO, [0, 1, 15], [c('mesaRedonda')], { cadeiras: cadeiras([c('banqueta')], 1, 2) }),
      peca('soltos', 'guarda', CANTO, [0, 2, 10], [c('barril')]),
      peca('luz', 'enfeite', PAREDE, [0, 1], [c('tochaDeParede', MEDIEVAL)]),
    ],
  },
  {
    id: 'despensa', codigo: 'D2', nome: 'Despensa', epoca: 'ambas', padroes: ['medio'], minimo: [2, 2], ideal: [3, 4], principal: 'potes', arrumacaoDaAdega: ['porao'],
    pecas: [
      peca('potes', 'estante', PAREDE, [1, 4, 4], [c('prateleiraDePotes'), c('prateleiraDeDeposito', MODERNO)], OBRIG),
      peca('carne', 'guarda', PAREDE, [0, 2, 8], [c('ganchoComCarne', MEDIEVAL)]),
      peca('graos', 'guarda', CANTO, [0, 2, 8], [c('sacosDeGrao')]),
      peca('cestos', 'guarda', CANTO, [0, 2, 8], [c('cestoDeVime')]),
      peca('anforas', 'guarda', PAREDE, [0, 1, 10], [c('anforasDeBarro', MEDIEVAL)]),
      // A geladeira fica na cozinha, perto da pia e do fogão, não aqui (24/12/2026).
      peca('salga', 'guarda', CANTO, [0, 1, 12], [c('barrilDePeixe')]),
    ],
  },
  {
    id: 'poraoDeRaizes', codigo: 'D3', nome: 'Porão de raízes', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [2, 3], ideal: [3, 4], principal: 'prateleiras', arrumacaoDaAdega: ['porao'],
    pecas: [
      peca('prateleiras', 'estante', PAREDE, [1, 3, 5], [c('prateleiraDePotes'), c('prateleiraDeDeposito')], OBRIG),
      peca('sacos', 'guarda', CANTO, [0, 2, 8], [c('sacosDeGrao')]),
      peca('potes', 'guarda', CANTO, [0, 1, 10], [c('anforasDeBarro')]),
      peca('cestos', 'guarda', CANTO, [0, 1, 10], [c('cestoDeVime')]),
      peca('escada', 'enfeite', PAREDE_PERTO, [0, 1], [c('escadaDeMao'), c('alcapao')]),
    ],
  },
  {
    id: 'armazemDoMercador', codigo: 'D4', nome: 'Armazém do mercador', epoca: 'medieval', padroes: ['rico'], minimo: [5, 5], ideal: [7, 7], principal: 'pilhas',
    pecas: [
      peca('pilhas', 'guarda', FILEIRA, [2, 6, 8], [c('pilhaDeCaixas'), c('caixa')], OBRIG),
      peca('tecidos', 'estante', PAREDE, [0, 3, 10], [c('rolosDeTecido')]),
      peca('anforas', 'guarda', CANTO, [0, 2, 12], [c('anforasDeBarro'), c('barril')]),
      peca('balanca', 'bancada', PAREDE_PERTO, [0, 1], [c('balancaDeMercador')]),
      peca('escrivao', 'mesaComCadeiras', PAREDE_PERTO, [0, 1, 16], [c('escrivaninha')], { cadeiras: cadeiras([c('cadeira')], 1, 1) }),
      peca('cofre', 'guarda', CANTO_LONGE, [0, 1, 20], [c('cofre')]),
      peca('baus', 'guarda', PAREDE, [0, 2, 12], [c('bau')]),
    ],
  },
  {
    id: 'garagem', codigo: 'D5', nome: 'Garagem e quartinho de bagunça', epoca: 'moderno', padroes: ['medio'], minimo: [3, 3], ideal: [5, 4], principal: 'estantes',
    pecas: [
      peca('estantes', 'estante', PAREDE, [1, 4, 6], [c('prateleiraDeDeposito')], OBRIG),
      peca('bancada', 'bancada', PAREDE_LONGE, [0, 1], [c('bancadaDeFerramentas')]),
      peca('armario', 'armario', junto('bancada', 'leste'), [0, 1], [c('armarioDeFerro')]),
      peca('caixas', 'guarda', CANTO, [0, 3, 6], [c('caixa'), c('pilhaDeCaixas'), c('paletesDeMadeira')]),
      peca('lixo', 'guarda', PAREDE_PERTO, [0, 1], [c('lixeiraDePedal')]),
      peca('carrinho', 'guarda', CANTO, [0, 1, 14], [c('carrinhoDeMao')]),
      peca('lavar', 'bancada', PAREDE, [0, 1, 14], [c('maquinaDeLavar')]),
    ],
  },
]
