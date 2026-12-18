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
const QUARTO_DAS_CRIANCAS: ZonaDoPlano = { modelo: 'quarto', onde: 'fundo', variantes: ['quartoDeCrianca', 'dormitorio'] }
const DESPENSA: ZonaDoPlano = { modelo: 'deposito', onde: 'frente', variantes: ['despensa', 'poraoDeRaizes'] }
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
    { modelo: 'quarto', onde: 'fundo', padroes: RICO_E_MEDIO, variantes: ['quartoDeCrianca', 'casalModerno'] },
    { modelo: 'banheiro', onde: 'fundo', epoca: 'medieval', padroes: RICO, variantes: ['banhoDeTina'] },
    { modelo: 'quarto', onde: 'fundo', padroes: RICO, variantes: ['camaraDoNobre', 'casalModerno'] },
    // A casa grande ganha a sala de jantar, não uma segunda cozinha.
    { modelo: 'salaDeEstar', onde: 'frente', variantes: ['salaoDaCasa'] },
  ],
}

/** O pobre: um cômodo só, com cantos de uso (o fogo, onde a família dorme, a comida guardada), sem quarto de casal. */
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
  zonas: [
    { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.2, variantes: ['casaDeUmComodo'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['dormitorio', 'catreEBau'] },
    { modelo: 'cozinha', onde: 'frente', variantes: ['cozinhaDoCampones'] },
    { modelo: 'deposito', onde: 'fundo', variantes: ['poraoDeRaizes'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['catreEBau'] },
    { modelo: 'deposito', onde: 'frente', variantes: ['despensa', 'poraoDeRaizes'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['catreEBau'] },
    { modelo: 'quarto', onde: 'frente', variantes: ['dormitorio'] },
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
    { modelo: 'loja', onde: 'entrada', peso: 1.3 },
    { modelo: 'deposito', onde: 'frente', variantes: ['armazemDoMercador', 'despensa'] },
    { modelo: 'salaDeEstar', onde: 'fundo', variantes: ['salaoDaCasa'] },
    { modelo: 'cozinha', onde: 'fundo', variantes: ['cozinhaDeFazenda', 'cozinhaEmU'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira'] },
    { modelo: 'escritorio', onde: 'frente', variantes: ['casaDeContas'] },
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
    { modelo: 'salaDeEstar', onde: 'entrada', peso: 1.6, variantes: ['salaoDaCasa', 'salaVitoriana'] },
    { modelo: 'cozinha', onde: 'frente', variantes: ['cozinhaComIlha', 'cozinhaDeFazenda'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['camaraDoNobre', 'casalModerno'] },
    { modelo: 'quarto', onde: 'fundo', variantes: ['casalComLareira', 'casalModerno'] },
    { modelo: 'banheiro', onde: 'fundo', variantes: ['banhoDeTina', 'suite'] },
    { modelo: 'escritorio', onde: 'frente', variantes: ['casaDeContas'] },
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
