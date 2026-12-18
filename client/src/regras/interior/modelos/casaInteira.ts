import type { ModeloDeInterior, TamanhoEmCasas, VarianteDoInterior, ZonaDoPlano } from '../modelos'

/*
 * A CASA INTEIRA (18/12/2026; o pedido do dono: "na vila tasmaturi tem duas casa não tem nada"): as duas casas da
 * Vila Tasmaturi são salas únicas e grandes (31x15 e 13x19), sem divisões. Um modelo comum, feito para 6x5, punha 11
 * peças nos cantos e deixava o meio vazio. A Casa inteira divide a sala em zonas retangulares, sem parede (sala perto
 * da porta, cozinha, quartos, no Moderno o banheiro), e cada zona é arrumada pelo modelo dela como se fosse uma sala.
 *
 * Cada versão é um plano: as zonas na ordem da prioridade (a casa pequena fica só com as primeiras) e, em cada uma, as
 * variantes de preferência. Quem divide é `zonas.ts`; quem arruma, `casaInteira.ts`. Só dados.
 */

/** A menor sala em que o plano faz sentido (3 zonas de 4x4 para cima) e a casa em que ele foi pensado. */
const MINIMO: TamanhoEmCasas = [8, 8]
const IDEAL: TamanhoEmCasas = [20, 14]

const RICO_E_MEDIO = ['rico', 'medio'] as const
const RICO = ['rico'] as const

/** As zonas que toda casa de família tem, nesta ordem: a sala é a da porta. */
const SALA: ZonaDoPlano = { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.3, variantes: ['salaoDaCasa', 'salaDaTv', 'cantoEmL'] }
const COZINHA: ZonaDoPlano = { modelo: 'cozinha', onde: 'frente', variantes: ['cozinhaDeFazenda', 'cozinhaEmU', 'cozinhaDoCampones'] }
const QUARTO_DO_CASAL: ZonaDoPlano = { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira', 'casalModerno', 'catreEBau'] }
// Na casa de família, cada quarto é um quarto (volta 3 do conselho, 18/12/2026: o Dormitório punha camas em fila e a
// parede de cima virava um dormitório). Na casa pobre, o Quarto de base: as duas camas de trapos em paredes diferentes.
const QUARTO_DAS_CRIANCAS: ZonaDoPlano = { modelo: 'quarto', onde: 'fundo', variantes: ['quartoDeCrianca', 'base'] }
const DESPENSA: ZonaDoPlano = { modelo: 'deposito', onde: 'frente', padroes: RICO_E_MEDIO, variantes: ['despensa', 'poraoDeRaizes'] }
// Na casa pobre, a despensa é um canto compacto no fundo da zona: o porão inteiro ficava sem a prateleira (as
// prateleiras só encostam em parede de verdade; a prova na Vila Tasmaturi, 18/12/2026). Pobre tem menos.
const DESPENSA_POBRE: ZonaDoPlano = { ...DESPENSA, padroes: ['pobre'], compacta: true }
const BANHEIRO_MODERNO: ZonaDoPlano = { modelo: 'banheiro', onde: 'fundo', epoca: 'moderno', variantes: ['banheiroEmLinha', 'suite'] }

const CASA_DE_FAMILIA: VarianteDoInterior = {
  id: 'casaDeFamilia',
  codigo: 'CI1',
  nome: 'Casa de família',
  epoca: 'ambas',
  minimo: MINIMO,
  ideal: IDEAL,
  principal: '',
  pecas: [],
  zonas: [
    SALA,
    COZINHA,
    QUARTO_DO_CASAL,
    BANHEIRO_MODERNO,
    QUARTO_DAS_CRIANCAS,
    DESPENSA,
    DESPENSA_POBRE,
    { modelo: 'quarto', onde: 'fundo', padroes: RICO_E_MEDIO, variantes: ['quartoDeCrianca', 'casalModerno'] },
    { modelo: 'banheiro', onde: 'fundo', epoca: 'medieval', padroes: RICO, variantes: ['banhoDeTina'] },
    { modelo: 'quarto', onde: 'fundo', padroes: RICO, variantes: ['camaraDoNobre', 'casalModerno'] },
    // A casa grande ganha a sala de jantar, não uma segunda cozinha.
    { modelo: 'salaDeEstar', onde: 'frente', variantes: ['salaoDaCasa'] },
  ],
}

/**
 * O pobre: um cômodo só, com cantos de uso (o fogo, onde a família dorme, a comida guardada), sem quarto de casal. Até a
 * volta 2 do conselho (18/12/2026) ela tinha 8 zonas e saía com 85 peças na casa de 31x15, mais cheia que a do senhor.
 * Agora são 3 cantos com o teto mínimo de peças: o fogo com a mesa (compacto: nada nele se repete), as camas da família
 * e a comida guardada (compacta, num canto do fundo).
 */
const CASA_DE_UM_COMODO: VarianteDoInterior = {
  id: 'casaDeUmComodo',
  codigo: 'CI2',
  nome: 'Casa de vila de um cômodo',
  epoca: 'medieval',
  padroes: ['pobre'],
  minimo: MINIMO,
  ideal: IDEAL,
  principal: '',
  pecas: [],
  tetoDaZona: 8,
  zonas: [
    { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.2, variantes: ['casaDeUmComodo'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['dormitorio', 'catreEBau'] },
    { modelo: 'deposito', onde: 'frente', compacta: true, variantes: ['poraoDeRaizes', 'despensa'] },
  ],
}

/** O medieval: a loja na frente, com a porta, e a casa atrás. */
const CASA_DO_MERCADOR: VarianteDoInterior = {
  id: 'casaDoMercador',
  codigo: 'CI3',
  nome: 'Casa do mercador',
  epoca: 'medieval',
  padroes: RICO_E_MEDIO,
  minimo: MINIMO,
  ideal: IDEAL,
  principal: '',
  pecas: [],
  zonas: [
    // A loja maior que as outras zonas: as estantes e os expositores só encostam em parede de verdade.
    // As armas e armaduras (de parede); as lojas de estante no meio do chão (a livraria, o penhor) não entram.
    { modelo: 'loja', onde: 'entrada', peso: 1.6, variantes: ['armasEArmaduras', 'boticario'] },
    { modelo: 'deposito', onde: 'frente', variantes: ['armazemDoMercador', 'despensa'] },
    { modelo: 'salaDeEstar', onde: 'fundo', variantes: ['salaoDaCasa'] },
    { modelo: 'cozinha', onde: 'fundo', variantes: ['cozinhaDeFazenda', 'cozinhaEmU'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira'] },
    { modelo: 'escritorio', onde: 'frente', peso: 1.5, variantes: ['casaDeContas'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['quartoDeCrianca'] },
    { modelo: 'quarto', onde: 'fundo', padroes: RICO, variantes: ['camaraDoNobre'] },
    { modelo: 'deposito', onde: 'frente', variantes: ['adega', 'despensa'] },
  ],
}

/** O rico: a sala maior, vários quartos, o banho e o escritório. */
const CASA_DO_SENHOR: VarianteDoInterior = {
  id: 'casaDoSenhor',
  codigo: 'CI4',
  nome: 'Casa do senhor',
  epoca: 'ambas',
  padroes: RICO,
  minimo: MINIMO,
  ideal: IDEAL,
  principal: '',
  pecas: [],
  zonas: [
    // A sala rica: o Salão no medieval (a mesa de banquete e a tapeçaria) e a Sala de visitas vitoriana no moderno. Até
    // 18/12/2026 ela pedia as variantes da Loja (copiar e colar da Casa do mercador) e saía sorteada.
    { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.6, variantes: ['salaoDaCasa', 'salaVitoriana'] },
    { modelo: 'cozinha', onde: 'frente', variantes: ['cozinhaComIlha', 'cozinhaDeFazenda'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['camaraDoNobre', 'casalModerno'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira', 'casalModerno'] },
    { modelo: 'banheiro', onde: 'fundo', variantes: ['banhoDeTina', 'suite'] },
    { modelo: 'escritorio', onde: 'frente', peso: 1.5, variantes: ['casaDeContas'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['quartoDeCrianca'] },
    { modelo: 'deposito', onde: 'frente', variantes: ['adega'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira', 'casalModerno'] },
    { modelo: 'banheiro', onde: 'fundo', epoca: 'moderno', variantes: ['banheiroEmLinha'] },
  ],
}

/** O moderno: sala, cozinha, banheiro e quartos. */
const APARTAMENTO: VarianteDoInterior = {
  id: 'apartamento',
  codigo: 'CI5',
  nome: 'Apartamento',
  epoca: 'moderno',
  minimo: MINIMO,
  ideal: IDEAL,
  principal: '',
  pecas: [],
  zonas: [
    { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.3, variantes: ['salaDaTv', 'cantoEmL', 'salaVitoriana'] },
    { modelo: 'cozinha', onde: 'frente', variantes: ['cozinhaComIlha', 'cozinhaEmU', 'cozinhaCorredor'] },
    { modelo: 'banheiro', onde: 'fundo', variantes: ['suite', 'banheiroEmLinha'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalModerno'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['quartoDeCrianca'] },
    { modelo: 'escritorio', onde: 'frente' },
    { modelo: 'quarto', onde: 'fundo', padroes: RICO_E_MEDIO, variantes: ['casalModerno', 'quartoDeCrianca'] },
    { modelo: 'banheiro', onde: 'fundo', padroes: RICO, variantes: ['banheiroEmLinha'] },
  ],
}

export const CASA_INTEIRA: ModeloDeInterior = {
  id: 'casaInteira',
  nome: 'Casa inteira',
  epoca: 'ambas',
  principal: '',
  pecas: [],
  casaInteira: true,
  variantes: [CASA_DE_FAMILIA, CASA_DE_UM_COMODO, CASA_DO_MERCADOR, CASA_DO_SENHOR, APARTAMENTO],
}
