import type { VarianteDoInterior } from '../../modelos'
import { c, CANTO, CANTO_LONGE, CANTO_PERTO, cadaLado, junto, MEIO, OBRIG, PAREDE, PAREDE_LONGE, PAREDE_PERTO, peca } from './pecas'

/*
 * AS VARIANTES DA FERRARIA (pesquisa de 17-18/12, VARIACOES-COMERCIO.md, F1 a F6; a F8, a oficina de banca, é o cômodo da planta, fora do sorteio). A F6, a oficina mecânica, é a
 * única do moderno: a Ferraria vira Oficina nessa época. Fora, por FALTA: as tenazes, o martelo de pedal, o tronco de
 * ferrar, o painel de ferraduras, o elevador do carro e o carrinho de ferramentas. Os ≈ entram: a tina de madeira
 * como tina de têmpera e os troncos como o monte de carvão da F1. A F7, a carpintaria, entrou em 20/12/2026 com a
 * arrumação da oficina (`arrumacaoOficina.ts`); cada variante diz as arrumações dela (`arrumacaoDaOficina`), menos a F5.
 */

export const VARIANTES_DA_FERRARIA: readonly VarianteDoInterior[] = [
  {
    id: 'ferrariaDeVila', codigo: 'F1', nome: 'Ferraria de vila', epoca: 'medieval', padroes: ['medio'], minimo: [5, 5], ideal: [8, 7], principal: 'bigorna',
    arrumacaoDaOficina: ['ferraria', 'mestre'],
    pecas: [
      peca('fornalha', 'fogo', PAREDE_LONGE, [1, 1], [c('fornalha')], OBRIG),
      peca('bigorna', 'bancada', MEIO, [1, 1], [c('bigorna')], OBRIG),
      // O fole de um lado da fornalha, encostado na mesma parede; a tina do outro.
      peca('fole', 'bancada', cadaLado('fornalha'), [0, 1], [c('fole')]),
      peca('tina', 'guarda', junto('fornalha'), [0, 1], [c('tinaDeMadeira')]),
      peca('balde', 'guarda', junto('bigorna'), [0, 1], [c('balde')]),
      peca('bancadas', 'bancada', PAREDE, [1, 2, 12], [c('bancadaDeFerramentas')]),
      peca('ferro', 'guarda', CANTO, [0, 1], [c('pilhaDeLingotes')]),
      peca('carvao', 'guarda', CANTO, [0, 1], [c('troncos')]),
    ],
  },
  {
    id: 'oficinaDupla', codigo: 'F2', nome: 'Oficina de dois ferreiros', epoca: 'medieval', padroes: ['medio', 'rico'], minimo: [8, 6], ideal: [11, 8], principal: 'bigornas',
    arrumacaoDaOficina: ['mestre', 'ferraria'],
    pecas: [
      peca('fornalhas', 'fogo', PAREDE_LONGE, [2, 2], [c('fornalha')], OBRIG),
      peca('bigornas', 'bancada', MEIO, [2, 2], [c('bigorna')], OBRIG),
      peca('tinas', 'guarda', junto('fornalhas'), [1, 2], [c('tinaDeMadeira')]),
      peca('bancadas', 'bancada', PAREDE, [2, 4, 8], [c('bancadaDeFerramentas')]),
      peca('amolar', 'bancada', CANTO_PERTO, [0, 1], [c('pedraDeAmolar')]),
    ],
  },
  {
    // Metade da sala livre para o cavalo: o meio fica vazio.
    id: 'ferrador', codigo: 'F3', nome: 'Ferrador', epoca: 'medieval', padroes: ['pobre', 'medio'], minimo: [6, 5], ideal: [9, 7], principal: 'fornalha', meioLivre: 2,
    arrumacaoDaOficina: ['ferraria'],
    pecas: [
      peca('fornalha', 'fogo', CANTO_LONGE, [1, 1], [c('fornalha')], OBRIG),
      peca('bigorna', 'bancada', junto('fornalha'), [1, 1], [c('bigorna')]),
      peca('amarrar', 'guarda', PAREDE_PERTO, [1, 1], [c('posteDeAmarrarCavalos')]),
      peca('feno', 'guarda', CANTO, [0, 2], [c('feno')]),
      peca('cocho', 'guarda', PAREDE, [0, 1], [c('cocho')]),
      peca('balde', 'guarda', junto('bigorna'), [0, 1], [c('balde')]),
      peca('roda', 'enfeite', PAREDE, [0, 1], [c('rodaDeCarroca')]),
      // P5.1 (18/12/2026): o Ferrador ficava com 22% de casas com móvel na sala ideal. Apoio encostado: os barris de
      // água e a pilha de caixas.
      peca('barris', 'guarda', CANTO, [0, 2], [c('barril')]),
      peca('caixas', 'guarda', PAREDE, [0, 1], [c('pilhaDeCaixas')]),
    ],
  },
  {
    id: 'armeiro', codigo: 'F4', nome: 'Armeiro', epoca: 'medieval', padroes: ['rico'], minimo: [6, 5], ideal: [9, 7], principal: 'bigorna',
    arrumacaoDaOficina: ['mestre', 'ferraria'],
    pecas: [
      peca('bigorna', 'bancada', MEIO, [1, 1], [c('bigorna')], OBRIG),
      peca('fornalha', 'fogo', PAREDE_LONGE, [1, 1], [c('fornalha')]),
      peca('manequins', 'armario', PAREDE, [1, 3, 10], [c('manequimComArmadura'), c('armadura')]),
      peca('armasProntas', 'armario', PAREDE, [1, 2], [c('suporteDeArmas'), c('panoplia')]),
      peca('amolar', 'bancada', CANTO, [1, 1], [c('pedraDeAmolar')]),
      peca('bancada', 'bancada', PAREDE, [1, 1], [c('bancadaDeFerramentas')]),
      peca('conserto', 'guarda', CANTO, [0, 1], [c('armaduraEnferrujada'), c('armaduraDespedacada')]),
      peca('balcao', 'balcao', PAREDE_PERTO, [0, 1], [c('balcao')]),
      peca('tina', 'guarda', junto('fornalha'), [0, 1], [c('tinaDeMadeira')]),
    ],
  },
  {
    id: 'fundicaoAna', codigo: 'F5', nome: 'Fundição anã', epoca: 'medieval', padroes: ['rico'], minimo: [8, 8], ideal: [12, 10], principal: 'cadinho',
    pecas: [
      peca('cadinho', 'fogo', MEIO, [1, 1], [c('cadinhoDeFundicao')], OBRIG),
      peca('bigorna', 'bancada', MEIO, [1, 2], [c('bigorna')]),
      peca('fornalhas', 'fogo', PAREDE, [1, 2], [c('fornalha')]),
      peca('minerio', 'guarda', CANTO, [1, 2], [c('pilhaDeMinerio')]),
      peca('carrinho', 'guarda', junto('minerio'), [0, 1], [c('carrinhoDeMina'), c('trilhoDeMina')]),
      peca('lingotes', 'guarda', PAREDE, [1, 2], [c('pilhaDeLingotes')]),
      peca('luz', 'fogo', CANTO, [0, 2], [c('pilarComBraseiro'), c('braseiro')]),
      peca('tina', 'guarda', junto('bigorna'), [0, 1], [c('tinaDeMadeira')]),
    ],
  },
  {
    id: 'oficinaMecanica', codigo: 'F6', nome: 'Oficina mecânica', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [6, 6], ideal: [10, 8], principal: 'carro',
    arrumacaoDaOficina: ['garagem'],
    pecas: [
      peca('carro', 'bancada', MEIO, [1, 1], [c('carroModerno'), c('carroAntigo')], OBRIG),
      peca('bancada', 'bancada', PAREDE_LONGE, [1, 2], [c('bancadaDeFerramentas')]),
      // A prateleira de canos (4x3) engolia a oficina: só a de depósito.
      peca('pecas', 'estante', PAREDE, [1, 3, 10], [c('prateleiraDeDeposito')]),
      peca('tambores', 'guarda', CANTO, [0, 2], [c('tamborQuimico')]),
      peca('sucata', 'guarda', CANTO, [0, 1], [c('sucataEngrenagens'), c('sucataTambores')]),
      peca('gerador', 'bancada', CANTO, [0, 1], [c('gerador')]),
      peca('balcao', 'balcao', PAREDE_PERTO, [0, 1], [c('balcao')]),
      peca('espera', 'assento', PAREDE_PERTO, [0, 2], [c('cadeiraDePlastico')]),
    ],
  },
  {
    // A CARPINTARIA (20/12/2026, a arrumação B de `docs/design/referencias-casas/oficina.md` §2: F07, A06, A01, D2). A
    // pesquisa de 17-18/12 não tinha oficina de banca (§5: "não há variante de carpintaria"); sem ela, a B nunca saía.
    // As bancas compridas de costas nas paredes com os banquinhos, a madeira encostada, a serra e a pedra de amolar na
    // parede e a roda em obra. A banca de carpinteiro de 3 casas, as tábuas e o painel de parede são ganchos
    // (`ganchosDaOficina.ts`). Decisão do Claude: a bancada de ferramentas de 2 faz a banca, como no `ferraria.ts`.
    id: 'carpintaria', codigo: 'F7', nome: 'Carpintaria', epoca: 'medieval', padroes: ['medio'], minimo: [5, 4], ideal: [8, 7], principal: 'bancas',
    arrumacaoDaOficina: ['banca'],
    pecas: [
      peca('bancas', 'bancada', PAREDE, [1, 3, 14], [c('bancadaDeFerramentas')], OBRIG),
      peca('assentos', 'assento', junto('bancas', 'sul'), [0, 2], [c('banqueta')]),
      peca('madeira', 'guarda', PAREDE, [0, 2], [c('troncos')]),
      peca('serra', 'bancada', PAREDE, [0, 1], [c('serra')]),
      peca('amolar', 'bancada', CANTO, [0, 1], [c('pedraDeAmolar')]),
      peca('obra', 'guarda', PAREDE, [0, 1], [c('rodaDeCarroca')]),
      peca('estante', 'estante', PAREDE, [0, 1], [c('prateleiraDeDeposito')]),
    ],
  },
  {
    // A OFICINA DE CASA (24/12/2026): o cômodo de 4x4 da casa moderna não comporta o carro da F6 (sala de 6x6), e saía com
    // dois móveis e nenhum lugar de trabalho. Aqui é a banca do dono: as bancadas, a prateleira e o armário. Fora do
    // sorteio: o Mobiliar continua a oferecer a oficina mecânica primeiro, e esta fica na lista de versões.
    id: 'oficinaDeBanca', codigo: 'F8', nome: 'Oficina de casa', epoca: 'moderno', padroes: ['pobre', 'medio'], minimo: [3, 3], ideal: [4, 4], principal: 'bancas', foraDoSorteio: true,
    arrumacaoDaOficina: ['banca'],
    pecas: [
      peca('bancas', 'bancada', PAREDE, [1, 3, 12], [c('bancadaDeFerramentas')], OBRIG),
      peca('assentos', 'assento', junto('bancas', 'sul'), [0, 1], [c('banqueta')]),
      peca('pecas', 'estante', PAREDE, [1, 2, 12], [c('prateleiraDeDeposito')]),
      peca('armario', 'guarda', PAREDE, [0, 1], [c('armarioDeFerro')]),
      peca('tambores', 'guarda', CANTO, [0, 1], [c('tamborQuimico')]),
      peca('caixas', 'guarda', CANTO, [0, 1], [c('engradados')]),
    ],
  },
]
