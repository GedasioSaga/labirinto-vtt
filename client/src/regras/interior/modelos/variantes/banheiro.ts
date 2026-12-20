import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, POBRE, RICO } from './pecas'

/*
 * AS VARIANTES DO BANHEIRO (pesquisa de 17/12, VARIACOES-CASA.md, B1 a B5). Fora, por FALTA: a tina com dossel, o
 * cabideiro, a banheira de pés, a pia dupla, a latrina coletiva de tábua, a divisória de box e a pia de calha.
 * A ARRUMAÇÃO (20/12/2026, `arrumacaoBanheiro.ts`, banheiro.md §2): cada variante diz as suas em `arrumacaoDoBanheiro`
 * (B1 a tina e latrina ou o quarto de banho, B2 a tina e latrina, B3 e B4 a moderna, B5 a coletiva); a época e a
 * riqueza escolhem entre elas. O que falta no catálogo virou GANCHO em `ganchosDoBanheiro.ts` (`GANCHOS_DO_BANHEIRO`,
 * BF1 a BF16 e os espelhos), fora do mapa até a arte entrar.
 */

export const VARIANTES_DO_BANHEIRO: readonly VarianteDoInterior[] = [
  {
    id: 'banhoDeTina', codigo: 'B1', nome: 'Banho de tina', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [3, 3], ideal: [5, 5], principal: 'tina', arrumacaoDoBanheiro: ['tinaELatrina', 'quartoDeBanho'],
    pecas: [
      peca('tina', 'banheiro', CANTO_LONGE, [1, 1], [c('tinaDeMadeira'), c('banheira', undefined, RICO)], OBRIG),
      peca('fogo', 'fogo', CANTO, [0, 1], [c('braseiro'), c('lareira', undefined, RICO)]),
      peca('baldes', 'guarda', junto('tina'), [0, 2, 8], [c('balde')]),
      peca('banco', 'assento', junto('tina', 'sul'), [0, 1], [c('banqueta')]),
      peca('lavatorio', 'banheiro', PAREDE, [0, 1, 8], [c('lavatorioComJarro')]),
      peca('biombo', 'armario', PAREDE_PERTO, [0, 1, 12], [c('biombo')]),
      peca('toalhas', 'armario', PAREDE, [0, 1, 12], [c('prateleiraDeToalhas')]),
    ],
  },
  {
    id: 'latrina', codigo: 'B2', nome: 'Latrina de parede', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [2, 2], ideal: [2, 2], principal: 'assento', arrumacaoDoBanheiro: ['tinaELatrina'],
    pecas: [
      peca('assento', 'banheiro', PAREDE_LONGE, [1, 1], [c('privada'), c('latrinaDeCela', undefined, POBRE)], OBRIG),
      peca('balde', 'guarda', CANTO, [0, 1, 3], [c('balde')]),
      peca('feno', 'guarda', junto('assento'), [0, 1, 3], [c('cestoDeVime')]),
    ],
  },
  {
    id: 'banheiroEmLinha', codigo: 'B3', nome: 'Banheiro em linha', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [2, 3], ideal: [2, 4], principal: 'vaso', arrumacaoDoBanheiro: ['moderno'],
    pecas: [
      peca('vaso', 'banheiro', PAREDE, [1, 1], [c('vasoSanitarioModerno')], OBRIG),
      peca('banho', 'banheiro', CANTO_LONGE, [1, 1], [c('banheiraModerna', undefined, ['medio']), c('boxDeChuveiro', undefined, POBRE)]),
      peca('pia', 'banheiro', PAREDE_PERTO, [1, 1], [c('gabineteDeBanheiro')]),
      peca('papel', 'enfeite', junto('vaso', 'leste'), [0, 1], [c('portaPapel')]),
      peca('lixeira', 'guarda', junto('vaso', 'oeste'), [0, 1], [c('lixeiraDePedal')]),
      peca('toalha', 'armario', junto('banho'), [0, 1], [c('toalheiro')]),
      peca('tapete', 'enfeite', junto('banho', 'sul'), [0, 1], [c('tapeteDeBanheiro')]),
      peca('cesto', 'guarda', CANTO, [0, 1, 8], [c('cestoDeRoupa')]),
    ],
  },
  {
    id: 'suite', codigo: 'B4', nome: 'Banheiro de suíte', epoca: 'moderno', padroes: ['rico'], minimo: [4, 3], ideal: [5, 4], principal: 'banheira', arrumacaoDoBanheiro: ['moderno'],
    pecas: [
      peca('banheira', 'banheiro', CANTO, [1, 1], [c('banheiraModerna')], OBRIG),
      peca('vaso', 'banheiro', PAREDE, [1, 1], [c('vasoSanitarioModerno')]),
      peca('box', 'banheiro', CANTO_LONGE, [0, 1], [c('boxDeChuveiro')]),
      peca('pias', 'banheiro', PAREDE, [1, 2, 10], [c('gabineteDeBanheiro')]),
      peca('bide', 'banheiro', junto('vaso', 'leste'), [0, 1], [c('bide')]),
      peca('armario', 'armario', PAREDE, [0, 1, 10], [c('armarioDeBanheiro')]),
      peca('frascos', 'estante', PAREDE, [0, 1, 12], [c('prateleiraDeFrascos')]),
      peca('toalha', 'armario', PAREDE, [0, 1], [c('toalheiro')]),
      peca('tapete', 'enfeite', junto('banheira', 'sul'), [0, 1], [c('tapeteDeBanheiro')]),
    ],
  },
  {
    // No medieval, a fila de tinas; a latrina coletiva de tábua falta, então as privadas são só do moderno.
    id: 'banheiroColetivo', codigo: 'B5', nome: 'Banheiro coletivo', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [4, 4], ideal: [6, 5], principal: 'chuveiros', arrumacaoDoBanheiro: ['coletivo'],
    pecas: [
      peca('chuveiros', 'banheiro', PAREDE, [2, 5, 4], [c('chuveiroColetivo', MODERNO), c('tinaDeMadeira', MEDIEVAL)], OBRIG),
      peca('privadas', 'banheiro', PAREDE, [0, 4, 5], [c('vasoSanitarioModerno', MODERNO)]),
      peca('armarios', 'armario', PAREDE_PERTO, [0, 4, 6], [c('armarioDeVestiario', MODERNO)]),
      peca('pias', 'banheiro', PAREDE, [0, 2, 8], [c('gabineteDeBanheiro', MODERNO)]),
      peca('banco', 'assento', MEIO, [0, 2, 10], [c('bancoCorrido')]),
      peca('ralo', 'enfeite', MEIO, [0, 1], [c('raloDeMasmorra')]),
    ],
  },
]
