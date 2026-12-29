/**
 * AS LUZES DAS PEÇAS MODERNAS (28/12/2026, lotes M2, M3, M8 e M9 da Cidade viva): o giroflex da viatura e da ambulância, o brilho das
 * telas e as luzinhas. É a mesma luz do Cassino (`luminosos.ts` e `pixi/luzesQueAndam.ts`), com o mesmo liga e desliga e a mesma
 * força da ficha: aqui mora só onde cada lâmpada fica. A imagem da tela é a VERSÃO da peça, pintada no desenho; esta luz é o
 * clarão em volta. Versão sem linha não tem luz, e a ficha não mostra chave nenhuma.
 *
 * As medidas vêm do desenho de cada peça (`texturas/meioTermo/moveis/<tipo>.ts`), na régua dele. Mudou o desenho? Confira aqui.
 */
import type { TipoMobilia } from '../../types/mapa/objetos'
import type { JeitoDaLampada, LampadasDoObjeto, PontoDeLuz } from './luminosos'

/** A régua dos desenhos: px por casa. */
const REGUA = 56

/**
 * Uma lâmpada na régua do desenho: `x` e `y` a partir do meio da peça, o raio e a altura do chão. `cresceu` = quanto a ficha pôs
 * a peça maior do que o desenho dela.
 */
function lampada(x: number, y: number, raio: number, alto: number, jeito: Omit<JeitoDaLampada, 'alto'> = {}, cresceu = 1): PontoDeLuz {
  const casas = (px: number): number => (px * cresceu) / REGUA
  return [casas(x), casas(y), casas(raio), { ...jeito, alto: casas(alto) }]
}

const VERMELHO = '#ff4b3e'
const AZUL = '#4180ff'
const CLARO = '#fff4da'
const DA_TELA = '#b4d8ff'
const DO_AVISO = '#ffd29a'
const VERDE = '#92f0a0'
const AMBAR = '#ffc470'
const LEITOSA = '#fff1cf'

/**
 * O clarão que o giroflex joga no chão, na beira do carro. Quem dirige senta no meio do teto, e a ficha tapa a barra: é por ele que
 * se vê a luz ligada.
 */
const NO_CHAO = { claro: 0.46, clarao: 1.15 } as const
const RAIO_NO_CHAO = 52
/** Quanto a tela clareia em volta dela. */
const EM_VOLTA_DA_TELA = 0.5

/** Do giroflex, a lâmpada par bate num tempo e a ímpar no outro: por isso os pares desta lista andam juntos. */
function daViatura(x: number, alto: number): LampadasDoObjeto {
  return {
    nome: 'Giroflex',
    cor: VERMELHO,
    corre: 'alterna',
    pontos: [
      lampada(x, -19, 3.6, alto), lampada(x, 19, 3.6, alto, { cor: AZUL }),
      lampada(x, -11, 3.6, alto), lampada(x, 11, 3.6, alto, { cor: AZUL }),
      lampada(x, -43, RAIO_NO_CHAO, 0, NO_CHAO), lampada(x, 43, RAIO_NO_CHAO, 0, { ...NO_CHAO, cor: AZUL }),
    ],
  }
}

/** `dx` = quanto o carro anda na pegada maior das portas abertas. */
function daAmbulancia(dx: number): LampadasDoObjeto {
  const [barra, atras] = [29.2 + dx, -98.4 + dx]
  return {
    nome: 'Giroflex',
    cor: VERMELHO,
    corre: 'alterna',
    pontos: [
      lampada(barra, -24, 3.8, 85), lampada(barra, -3.4, 3.4, 85, { cor: CLARO }),
      lampada(barra, 24, 3.8, 85), lampada(barra, 3.4, 3.4, 85, { cor: CLARO }),
      lampada(barra, -15, 3.8, 85), lampada(atras, -27, 3.2, 84),
      lampada(barra, 15, 3.8, 85), lampada(atras, 27, 3.2, 84),
      lampada(barra, -45, RAIO_NO_CHAO, 0, NO_CHAO), lampada(barra, -45, RAIO_NO_CHAO, 0, { ...NO_CHAO, cor: CLARO }),
      lampada(barra, 45, RAIO_NO_CHAO, 0, NO_CHAO), lampada(barra, 45, RAIO_NO_CHAO, 0, { ...NO_CHAO, cor: CLARO }),
    ],
  }
}

/** O brilho de uma tela: `raio` = a meia altura do clarão; `clarao` = quantas vezes ele é mais largo que alto. */
function daTela(pontos: readonly PontoDeLuz[], corre: 'fixa' | 'respira' = 'fixa', cor = DA_TELA): LampadasDoObjeto {
  return { nome: 'Brilho da tela', cor, corre, pontos }
}

function luzinha(pontos: readonly PontoDeLuz[], cor: string, nome = 'Luzinha'): LampadasDoObjeto {
  return { nome, cor, corre: 'respira', pontos }
}

/** O clarão que cobre o acrílico do letreiro, mais o que ele joga em volta, na parede. */
function doLetreiro(pontos: readonly PontoDeLuz[]): LampadasDoObjeto {
  return { nome: 'Luz do letreiro', cor: LEITOSA, corre: 'fixa', pontos }
}

/** De dia a luz quase branca sumia no branco do freezer: ela é azul de gelo e vaza forte para o chão em volta. */
const DO_FREEZER: LampadasDoObjeto = {
  nome: 'Luz do freezer',
  cor: '#b4e2ff',
  corre: 'fixa',
  estica: true,
  pontos: [lampada(0, 0, RAIO_NO_CHAO, 0, { claro: 0.8, clarao: 1.6 }), ...[-21, 21].map((x) => lampada(x, 0, 22, 32, { claro: 0.35, clarao: 1.4 }))],
}

/** Quatro das luzinhas da frente do rack, em volta de `x`. A frente dele deita: a mais alta é a mais para trás. */
const doRack = (x: number): readonly PontoDeLuz[] => [
  lampada(x + 8, 25.4, 1.4, 13),
  lampada(x + 11.5, 21, 1.4, 31, { cor: AMBAR }),
  lampada(x + 11.5, 16.7, 1.4, 49),
  lampada(x + 15, 12.4, 1.4, 67),
]

const DO_CELULAR = [[0, 0, 0.24, { claro: EM_VOLTA_DA_TELA, clarao: 1.5 }]] as const satisfies readonly PontoDeLuz[]
const TELEFONE_CRESCEU = 0.55 / 0.45
const CAMERA_CRESCEU = 0.65 / 0.5
const DOMO_CRESCEU = 0.5 / 0.4

export const LUZES_DOS_MODERNOS: Partial<Record<TipoMobilia, Readonly<Record<string, LampadasDoObjeto>>>> = {
  viaturaDePolicia: {
    seda: daViatura(-7.3, 58),
    suv: daViatura(1.6, 70),
    // A luz de ímã é uma só: vermelha num tempo, azul no outro.
    aPaisana: {
      nome: 'Giroflex',
      cor: VERMELHO,
      corre: 'alterna',
      pontos: [
        lampada(-9.3, -15.3, 4, 60), lampada(-9.3, -15.3, 4, 60, { cor: AZUL }),
        lampada(-9.3, -43, RAIO_NO_CHAO, 0, NO_CHAO), lampada(-9.3, -43, RAIO_NO_CHAO, 0, { ...NO_CHAO, cor: AZUL }),
      ],
    },
  },
  ambulancia: { fechada: daAmbulancia(0), portasAbertas: daAmbulancia(22.4) },
  televisao: {
    ligada: daTela([lampada(0, -1, 36, 26, { claro: EM_VOLTA_DA_TELA, clarao: 1.7 })], 'respira'),
    semSinal: daTela([lampada(0, -1, 36, 26, { claro: EM_VOLTA_DA_TELA, clarao: 1.7 })]),
    deTubo: daTela([lampada(0, 8, 30, 18, { claro: EM_VOLTA_DA_TELA, clarao: 1.3 })], 'respira'),
  },
  notebook: { aceso: daTela([lampada(0, -6, 20, 12, { claro: EM_VOLTA_DA_TELA, clarao: 1.35 })]) },
  telefoneDeMesa: {
    tocando: luzinha([lampada(9.6, -10, 1.6, 5.2, {}, TELEFONE_CRESCEU), lampada(4.3, -6.3, 11, 4, { claro: EM_VOLTA_DA_TELA, clarao: 1.5 }, TELEFONE_CRESCEU)], AMBAR),
  },
  monitorComTeclado: {
    ligado: daTela([lampada(0, -8, 27, 20, { claro: EM_VOLTA_DA_TELA, clarao: 1.35 })]),
    doisMonitores: daTela([lampada(-19, -7, 24, 20, { claro: EM_VOLTA_DA_TELA, clarao: 1.2 }), lampada(19, -7, 24, 20, { claro: EM_VOLTA_DA_TELA, clarao: 1.2 })]),
  },
  copiadora: { copiando: { nome: 'Luz do vidro', cor: '#dcffe6', corre: 'respira', pontos: [lampada(3, -1, 27, 42, { claro: EM_VOLTA_DA_TELA, clarao: 1.25 })] } },
  cameraDeSeguranca: {
    deParede: luzinha([lampada(4.8, 3.9, 1.5, 9.2, {}, CAMERA_CRESCEU)], VERMELHO),
    domo: luzinha([lampada(7.6, 5, 1.5, 3.4, {}, DOMO_CRESCEU)], VERMELHO),
  },
  caixaEletronico: {
    ligado: daTela([lampada(0, -4, 25, 49, { claro: EM_VOLTA_DA_TELA, clarao: 1.3 })]),
    foraDoAr: daTela([lampada(0, -4, 25, 49, { claro: EM_VOLTA_DA_TELA, clarao: 1.3 })], 'respira', DO_AVISO),
  },
  rackDeServidor: {
    fechado: luzinha(doRack(0), VERDE, 'Luzinhas'),
    aberto: luzinha([lampada(10, 25.8, 1.6, 71.4)], VERDE),
    fileira: luzinha([-43.4, 0, 43.4].flatMap(doRack), VERDE, 'Luzinhas'),
  },
  painelDeMonitores: {
    ligado: daTela([lampada(0, 1, 44, 43, { claro: EM_VOLTA_DA_TELA, clarao: 1.8 })], 'respira'),
    semSinal: daTela([lampada(0, 1, 44, 43, { claro: EM_VOLTA_DA_TELA, clarao: 1.8 })]),
    comMesa: daTela([lampada(0, -13, 40, 43, { claro: EM_VOLTA_DA_TELA, clarao: 2 })], 'respira'),
  },
  // A loja e a rua (28/12/2026): a versão com a tampa cega, a vazia e o letreiro quebrado não têm luz.
  letreiroLuminoso: {
    caixa: { ...doLetreiro([...[-42, -14, 14, 42].map((x) => lampada(x, 0.8, 15, 33.6, { claro: 0.85, clarao: 1.7 })), lampada(0, 0.8, 34, 33.6, { claro: 0.4, clarao: 2.3 })]), estica: true },
    bandeira: doLetreiro([lampada(0, 1.6, 26, 33.6, { claro: 0.9, clarao: 1 }), lampada(0, 1.6, 42, 33.6, { claro: 0.35, clarao: 1 })]),
  },
  freezerHorizontal: { sorvetes: DO_FREEZER, tampaAberta: DO_FREEZER },
  parquimetro: { digital: luzinha([lampada(5.4, 5.6, 1.6, 51.6)], VERDE) },
  maquinaDeCafe: { profissional: luzinha([lampada(0, 4, 1.7, 18.5)], VERMELHO), automatica: luzinha([lampada(9.6, 3.8, 1.5, 28.4)], VERDE) },
  // A tela acesa e a que toca já estavam nos mapas antes de o celular ter brilho; a inteira é nova.
  celularNoChao: {
    aceso: { ...daTela(DO_CELULAR), nasceDesligada: true },
    tocando: { ...daTela(DO_CELULAR, 'respira'), nasceDesligada: true },
    inteiro: daTela(DO_CELULAR),
  },
}
