import type { VarianteDoInterior } from '../../modelos'
import { c, cadaLado, cadeiras, CANTO, CANTO_LONGE, defronte, junto, MEDIEVAL, MEIO, MODERNO, OBRIG, OBRIG_EM_FILA, OBRIG_UNICA, oposta, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca, POBRE, RICO, sob } from './pecas'

/*
 * AS VARIANTES DO QUARTO (pesquisa de 17/12, `docs/planos/cidade-viva/variacoes/VARIACOES-CASA.md`, Q1 a Q6). O que a
 * pesquisa marcou FALTA ficou de fora (o penico, a cômoda, a TV, o cabideiro, a cadeira e o cavalinho de balanço).
 * A ARRUMAÇÃO (20/12/2026, `arrumacaoQuarto.ts`): Q1, Q3, Q4 e Q6 saem pela arrumação das referências da época e da
 * riqueza (`arrumacaoDoQuarto`); o Dormitório (Q2) e o Quarto de criança (Q5) ficam peça a peça. O que a referência
 * (`docs/design/referencias-casas/quarto.md` §5) pede e o catálogo ainda não tem (a cômoda, a penteadeira, o penico, a
 * cama-armário, o berço de balanço e o de vime, o cabide de parede, o closet embutido, o estrado, o esquentador, a mala
 * e o criado-mudo moderno) é GANCHO em `ganchosDoQuarto.ts`: desenhado no estúdio, fora do mapa até o OK do dono.
 */

export const VARIANTES_DO_QUARTO: readonly VarianteDoInterior[] = [
  {
    id: 'casalComLareira', codigo: 'Q1', nome: 'Casal com lareira', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [4, 4], ideal: [6, 5], principal: 'cama', arrumacaoDoQuarto: ['dossel'],
    pecas: [
      peca('cama', 'cama', PAREDE_LONGE, [1, 1], [c('camaDeCasal')], OBRIG_UNICA),
      // A lareira na parede de frente para a cama: o quarto é também a sala da noite.
      peca('lareira', 'fogo', oposta('cama'), [1, 1], [c('lareira')], OBRIG),
      peca('criados', 'guarda', cadaLado('cama'), [0, 2, 8], [c('criadoMudo')]),
      peca('poltronas', 'assento', defronte('lareira', 1), [0, 2, 12], [c('poltrona'), c('cadeiraDeEspaldarAlto', undefined, RICO)]),
      peca('bau', 'guarda', junto('cama', 'sul'), [0, 1, 10], [c('bau')]),
      // O guarda-roupa do casal, na parede (volta 3 do conselho, 18/12/2026).
      peca('guardaRoupa', 'armario', PAREDE, [0, 1, 14], [c('guardaRoupa')]),
      peca('tapete', 'enfeite', sob('cama'), [0, 1, 16], [c('tapete')]),
    ],
  },
  {
    // A pesquisa não tem o beliche medieval; o conceito (o catre da estalagem rural, os colchões do dormitório dos
    // monges) é o catre em fila nas paredes.
    id: 'dormitorio', codigo: 'Q2', nome: 'Dormitório de beliches', epoca: 'ambas', padroes: ['pobre', 'medio'], minimo: [5, 4], ideal: [7, 6], principal: 'camas',
    pecas: [
      peca('camas', 'cama', PAREDE, [2, 4, 8], [c('catre', MEDIEVAL), c('beliche', MODERNO)], OBRIG_EM_FILA),
      peca('baus', 'guarda', junto('camas', 'sul'), [0, 4, 8], [c('bau', undefined, ['medio']), c('bauDeFerro', MODERNO), c('trouxaDeRoupa', undefined, POBRE)]),
      peca('armarios', 'armario', PAREDE_PERTO, [0, 2, 12], [c('armarioDeFerro', MODERNO), c('guardaRoupa', MEDIEVAL)]),
      peca('mesa', 'mesaComCadeiras', MEIO, [0, 1, 24], [c('mesa', undefined, ['medio']), c('mesaDeCaixote', undefined, POBRE)], { cadeiras: cadeiras([c('banqueta')], 2, 4) }),
      peca('luz', 'enfeite', PAREDE, [0, 1, 16], [c('lampiao')]),
    ],
  },
  {
    id: 'catreEBau', codigo: 'Q3', nome: 'Quarto pobre de catre e baú', epoca: 'ambas', padroes: ['pobre'], minimo: [2, 2], ideal: [3, 3], principal: 'catre', arrumacaoDoQuarto: ['catreNoCanto', 'ferroPobre'],
    pecas: [
      peca('catre', 'cama', CANTO_LONGE, [1, 1], [c('camaDeTrapos'), c('catreDesarrumado'), c('camaDeCaixotes'), c('esteiraDePalha', MEDIEVAL)], OBRIG_UNICA),
      peca('bau', 'guarda', junto('catre', 'sul'), [0, 1], [c('caixa'), c('trouxaDeRoupa')]),
      peca('vela', 'enfeite', junto('catre', 'leste'), [0, 1], [c('velaNoPires')]),
      peca('banco', 'assento', PAREDE, [0, 1, 8], [c('bancoDeTronco', MEDIEVAL), c('cadeiraDePlastico', MODERNO)]),
    ],
  },
  {
    id: 'camaraDoNobre', codigo: 'Q4', nome: 'Câmara do nobre', epoca: 'medieval', padroes: ['rico'], minimo: [5, 5], ideal: [7, 6], principal: 'cama', arrumacaoDoQuarto: ['dossel'],
    pecas: [
      peca('cama', 'cama', PAREDE_LONGE, [1, 1], [c('camaDeDossel')], OBRIG_UNICA),
      peca('candelabros', 'enfeite', cadaLado('cama'), [0, 2, 8], [c('candelabroDeChao')]),
      peca('bau', 'guarda', junto('cama', 'sul'), [1, 1], [c('bau'), c('cofre')]),
      peca('biombo', 'armario', CANTO, [0, 1, 16], [c('biombo')]),
      peca('guardaRoupa', 'armario', PAREDE, [0, 1, 14], [c('guardaRoupa')]),
      peca('tapecarias', 'enfeite', PAREDE, [0, 2, 12], [c('tapecariaDeParede')]),
      peca('lareira', 'fogo', PAREDE, [0, 1, 25], [c('lareira')]),
      peca('assento', 'assento', defronte('lareira', 1), [0, 1], [c('cadeiraDeEspaldarAlto')]),
      peca('tapete', 'enfeite', sob('cama'), [0, 1, 20], [c('tapete')]),
    ],
  },
  {
    id: 'quartoDeCrianca', codigo: 'Q5', nome: 'Quarto de criança', epoca: 'ambas', padroes: ['medio', 'rico'], minimo: [3, 3], ideal: [5, 4], principal: 'camas',
    pecas: [
      peca('camas', 'cama', PAREDE, [1, 2, 10], [c('catre')], OBRIG),
      peca('criado', 'guarda', junto('camas', 'leste'), [0, 1], [c('criadoMudo')]),
      peca('berco', 'cama', CANTO, [0, 1, 12], [c('berco')]),
      peca('brinquedos', 'guarda', PAREDE, [0, 1, 10], [c('bau')]),
      peca('livros', 'estante', PAREDE, [0, 1, 14], [c('estanteDeLivros')]),
      peca('tapete', 'enfeite', sob('camas'), [0, 1, 12], [c('tapete')]),
      // A mesinha de brincar e estudar, com as banquetas em volta (volta 3 do conselho, 18/12/2026: o quarto de 10x7 da
      // Casa de família ficava com o chão vazio depois que as camas pararam de se repetir).
      peca('mesinha', 'mesaComCadeiras', MEIO, [0, 1, 16], [c('mesaQuadrada'), c('mesa')], { repetivel: false, cadeiras: cadeiras([c('banqueta')], 1, 2) }),
    ],
  },
  {
    id: 'casalModerno', codigo: 'Q6', nome: 'Casal moderno com cantinho de trabalho', epoca: 'moderno', padroes: ['medio', 'rico'], minimo: [4, 4], ideal: [5, 5], principal: 'cama', arrumacaoDoQuarto: ['casalComCriados'],
    pecas: [
      peca('cama', 'cama', PAREDE_LONGE, [1, 1], [c('camaDeCasal')], OBRIG_UNICA),
      peca('criados', 'guarda', cadaLado('cama'), [0, 2, 8], [c('criadoMudo')]),
      peca('trabalho', 'mesaComCadeiras', CANTO, [0, 1, 14], [c('mesaComComputador')], { repetivel: false, cadeiras: cadeiras([c('cadeiraGiratoria')], 1, 1) }),
      peca('guardaRoupa', 'armario', PAREDE, [0, 1, 12], [c('guardaRoupa')]),
      peca('tapete', 'enfeite', sob('cama'), [0, 1, 16], [c('tapete')]),
    ],
  },
]
