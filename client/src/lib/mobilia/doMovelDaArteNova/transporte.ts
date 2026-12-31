/**
 * O TRANSPORTE (28/12/2026, lote M8 da Cidade viva): as fichas dos nove veículos de hoje, no molde das de `delegacia.ts`.
 * Medidas e fontes em `docs/planos/cidade-viva/lote-M8/LISTA.md`; a escala é a do Carro moderno (o sedã em 3 x 1,5 casas).
 *
 * Todos olham para a DIREITA sem giro: é a frente de quem dirige em "Virar veículo" (`regras/veiculo/corpo.ts`).
 *
 * DECISÕES DO CLAUDE (28/12/2026): os fechados barram a passagem de fábrica, como o carro antigo; a moto e a bicicleta não,
 * porque se passa por elas, e o food truck também não, porque o freguês fica embaixo do toldo, dentro da pegada.
 */
import type { IdDoTransporte } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DO_VEICULO = { redonda: false, grupo: 'veiculos', epoca: 'moderno' } as const

export const FICHAS_DO_TRANSPORTE: Readonly<Record<IdDoTransporte, MovelDaArteNova>> = {
  viaturaDePolicia: {
    ...DO_VEICULO,
    rotulo: 'Viatura de polícia',
    artigo: 'uma viatura de polícia',
    tamanho: { largura: 3.2, altura: 1.6 },
    alturaDaSombra: 0.9,
    barra: true,
    palavras: ['viatura', 'polícia', 'policial', 'patrulha', 'ronda', 'giroflex', 'sirene', 'carro', 'delegacia', 'à paisana', 'perseguição', 'investigação'],
    versoes: [{ id: 'seda', nome: 'Sedã' }, { id: 'suv', nome: 'Utilitário' }, { id: 'aPaisana', nome: 'À paisana' }],
    riscos: [linha(-0.95, -0.78, 0.96, -0.78, 0.96, 0.78, -0.95, 0.78, -0.95, -0.78), linha(-0.5, -0.56, -0.02, -0.56, -0.02, 0.56, -0.5, 0.56, -0.5, -0.56), linha(0.42, -0.7, 0.42, 0.7), linha(-0.16, -0.56, -0.16, 0.56), linha(-0.06, -0.56, -0.06, 0.56), linha(-0.16, 0, -0.06, 0), linha(-0.74, -0.66, -0.74, 0.66)],
  },
  ambulancia: {
    ...DO_VEICULO,
    rotulo: 'Ambulância',
    artigo: 'uma ambulância',
    tamanho: { largura: 3.8, altura: 1.7 },
    alturaDaSombra: 1.2,
    barra: true,
    palavras: ['ambulância', 'socorro', 'resgate', 'emergência', 'hospital', 'maca', 'ferido', 'sirene', 'giroflex', 'furgão', 'médico'],
    versoes: [{ id: 'fechada', nome: 'Fechada' }, { id: 'portasAbertas', nome: 'Portas abertas', tamanho: { largura: 4.6, altura: 1.7 } }],
    riscos: [linha(-0.96, -0.78, 0.96, -0.78, 0.96, 0.78, -0.96, 0.78, -0.96, -0.78), linha(0.36, -0.7, 0.36, 0.7), linha(0.62, -0.74, 0.62, 0.74), linha(0.26, -0.7, 0.26, 0.7), linha(-0.86, -0.6, 0.2, -0.6), linha(-0.86, 0.6, 0.2, 0.6), linha(-0.46, -0.28, -0.14, -0.28, -0.14, 0.28, -0.46, 0.28, -0.46, -0.28), linha(-0.38, -0.28, -0.38, 0.28), linha(-0.22, -0.28, -0.22, 0.28)],
  },
  moto: {
    ...DO_VEICULO,
    rotulo: 'Moto',
    artigo: 'uma moto',
    tamanho: { largura: 1.5, altura: 0.7 },
    alturaDaSombra: 0.4,
    palavras: ['dieselpunk', 'carro lateral', 'fábrica', 'usina', 'sidecar', 'moto', 'motocicleta', 'motoca', 'entrega', 'entregador', 'motoqueiro', 'motoboy', 'baú', 'acidente', 'fuga'],
    versoes: [{ id: 'parada', nome: 'Parada' }, { id: 'entrega', nome: 'Com baú de entrega' }, { id: 'tombada', nome: 'Tombada', tamanho: { largura: 1.5, altura: 1.1 } }, { id: 'comCarroLateral', nome: 'Com carro lateral', tamanho: { largura: 1.9, altura: 1.3 } }],
    riscos: [linha(-0.96, -0.16, -0.4, -0.16, -0.4, 0.16, -0.96, 0.16, -0.96, -0.16), linha(0.56, -0.14, 0.96, -0.14, 0.96, 0.14, 0.56, 0.14, 0.56, -0.14), anel(0.18, 0, 0.26, 0.4), linha(-0.74, -0.22, -0.08, -0.34, -0.08, 0.34, -0.74, 0.22, -0.74, -0.22), linha(0.3, -0.9, 0.46, -0.4, 0.48, 0, 0.46, 0.4, 0.3, 0.9)],
  },
  bicicleta: {
    ...DO_VEICULO,
    rotulo: 'Bicicleta',
    artigo: 'uma bicicleta',
    tamanho: { largura: 1.4, altura: 0.6 },
    alturaDaSombra: 0.3,
    palavras: ['bicicleta', 'bike', 'pedal', 'ciclista', 'cesta', 'passeio', 'criança', 'entrega'],
    versoes: [{ id: 'emPe', nome: 'Em pé' }, { id: 'comCesta', nome: 'Com cesta' }, { id: 'tombada', nome: 'Tombada', tamanho: { largura: 1.4, altura: 0.9 } }],
    riscos: [linha(-0.98, 0, 0.98, 0), linha(-0.98, -0.1, -0.24, -0.1), linha(0.24, 0.1, 0.98, 0.1), anel(-0.33, 0, 0.12, 0.3), linha(0.2, -0.86, 0.36, -0.6, 0.4, 0, 0.36, 0.6, 0.2, 0.86), linha(-0.24, -0.56, -0.24, 0.56)],
  },
  onibus: {
    ...DO_VEICULO,
    rotulo: 'Ônibus',
    artigo: 'um ônibus',
    tamanho: { largura: 7.6, altura: 2 },
    alturaDaSombra: 1.5,
    barra: true,
    palavras: ['ônibus', 'coletivo', 'lotação', 'escolar', 'escola', 'passageiro', 'rodoviária', 'terminal', 'excursão', 'viagem'],
    versoes: [{ id: 'urbano', nome: 'Urbano' }, { id: 'escolar', nome: 'Escolar' }],
    riscos: [linha(-0.97, -0.82, 0.97, -0.82, 0.97, 0.82, -0.97, 0.82, -0.97, -0.82), linha(0.86, -0.8, 0.86, 0.8), linha(-0.3, -0.36, 0.04, -0.36, 0.04, 0.36, -0.3, 0.36, -0.3, -0.36), linha(-0.18, -0.36, -0.18, 0.36), linha(-0.66, -0.18, -0.58, -0.18, -0.58, 0.18, -0.66, 0.18, -0.66, -0.18), linha(0.38, -0.18, 0.46, -0.18, 0.46, 0.18, 0.38, 0.18, 0.38, -0.18)],
  },
  furgao: {
    ...DO_VEICULO,
    rotulo: 'Furgão',
    artigo: 'um furgão',
    tamanho: { largura: 3.7, altura: 1.6 },
    alturaDaSombra: 1.2,
    barra: true,
    palavras: ['furgão', 'van', 'entrega', 'encomenda', 'mudança', 'carga', 'tocaia', 'vigilância', 'sequestro', 'escada', 'técnico', 'encanador'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'portasAbertas', nome: 'Portas abertas', tamanho: { largura: 4.4, altura: 1.6 } }, { id: 'comEscada', nome: 'Com escada no teto' }],
    riscos: [linha(-0.96, -0.78, 0.96, -0.78, 0.96, 0.78, -0.96, 0.78, -0.96, -0.78), linha(0.36, -0.74, 0.36, 0.74), linha(0.62, -0.76, 0.62, 0.76), linha(-0.9, -0.4, 0.28, -0.4), linha(-0.9, 0, 0.28, 0), linha(-0.9, 0.4, 0.28, 0.4)],
  },
  caminhao: {
    ...DO_VEICULO,
    rotulo: 'Caminhão',
    artigo: 'um caminhão',
    tamanho: { largura: 4.8, altura: 1.8 },
    alturaDaSombra: 1.4,
    barra: true,
    palavras: ['caminhão', 'carreta', 'baú', 'carga', 'frete', 'mudança', 'transportadora', 'caminhoneiro', 'lona', 'carroceria', 'estrada'],
    versoes: [{ id: 'bau', nome: 'Baú' }, { id: 'carroceriaAberta', nome: 'Carroceria aberta' }, { id: 'comCarga', nome: 'Com carga' }],
    riscos: [linha(-0.96, -0.86, 0.43, -0.86, 0.43, 0.86, -0.96, 0.86, -0.96, -0.86), linha(0.53, -0.8, 0.96, -0.8, 0.96, 0.8, 0.53, 0.8, 0.53, -0.8), linha(0.82, -0.78, 0.82, 0.78), linha(0.43, -0.26, 0.53, -0.26), linha(0.43, 0.26, 0.53, 0.26), linha(-0.6, -0.86, -0.6, 0.86), linha(-0.26, -0.86, -0.26, 0.86), linha(0.08, -0.86, 0.08, 0.86)],
  },
  carroBatido: {
    ...DO_VEICULO,
    rotulo: 'Carro batido',
    artigo: 'um carro batido',
    tamanho: { largura: 3.2, altura: 1.8 },
    alturaDaSombra: 0.7,
    barra: true,
    palavras: ['carro', 'batido', 'batida', 'acidente', 'colisão', 'capotado', 'amassado', 'destruído', 'ferro-velho', 'sucata', 'perícia', 'investigação', 'frostpunk', 'neve'],
    versoes: [{ id: 'deFrente', nome: 'Batido de frente' }, { id: 'deLado', nome: 'Batido de lado' }, { id: 'capotado', nome: 'Capotado' }, { id: 'soterrado', nome: 'Soterrado de neve' }],
    riscos: [linha(-0.94, -0.7, 0.84, -0.7, 0.6, 0.1, 0.84, 0.7, -0.94, 0.7, -0.94, -0.7), linha(-0.5, -0.5, -0.04, -0.5, -0.04, 0.5, -0.5, 0.5, -0.5, -0.5), linha(0.38, -0.62, 0.38, 0.62), linha(0.2, 0.1, 0.06, -0.3), linha(0.2, 0.1, 0.34, -0.36), linha(0.2, 0.1, 0.1, 0.46), linha(0.2, 0.1, 0.34, 0.4), linha(0.46, -0.5, 0.54, 0, 0.46, 0.5)],
  },
  foodTruck: {
    ...DO_VEICULO,
    rotulo: 'Food truck',
    artigo: 'um food truck',
    tamanho: { largura: 4, altura: 2.4 },
    alturaDaSombra: 1.3,
    palavras: ['food truck', 'lanche', 'lanchonete', 'comida', 'comida de rua', 'cachorro-quente', 'hambúrguer', 'toldo', 'furgão', 'cozinha', 'praça'],
    versoes: [{ id: 'aberto', nome: 'Aberto' }, { id: 'fechado', nome: 'Fechado', tamanho: { largura: 4, altura: 1.8 } }],
    riscos: [linha(-0.96, -0.9, 0.96, -0.9, 0.96, 0.3, -0.96, 0.3, -0.96, -0.9), linha(0.58, -0.88, 0.58, 0.28), linha(0.74, -0.88, 0.74, 0.28), linha(-0.6, 0.3, 0.28, 0.3, 0.28, 0.72, -0.6, 0.72, -0.6, 0.3), linha(-0.42, 0.3, -0.42, 0.72), linha(-0.25, 0.3, -0.25, 0.72), linha(-0.07, 0.3, -0.07, 0.72), linha(0.1, 0.3, 0.1, 0.72), anel(-0.66, -0.5, 0.1, 0.16)],
  },
}
