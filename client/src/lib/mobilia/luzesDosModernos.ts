/**
 * AS LUZES DAS PEÇAS MODERNAS (28/12/2026, lotes M2 a M6 e M8 a M10 da Cidade viva, e a sala de rádio e o subsolo de 29/12/2026): o giroflex da viatura e da ambulância, o brilho das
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
const DA_CUPULA = '#ffe2ae'
const DO_FOCO = '#f4fbff'
const DO_GAS = '#5aa8ff'
const DA_PA = '#e4edf1'
const DO_ROTOR = '#c3cdd2'
const DA_MASSA = '#6d6862'
const DA_BANCADA = '#eef7f4'

/**
 * O clarão que o giroflex joga no chão, na beira do carro. Quem dirige senta no meio do teto, e a ficha tapa a barra: é por ele que
 * se vê a luz ligada.
 */
const NO_CHAO = { claro: 0.46, clarao: 1.15 } as const
const RAIO_NO_CHAO = 52
/** Quanto a tela clareia em volta dela. */
const EM_VOLTA_DA_TELA = 0.5

/** As lâmpadas da festa: um claro passeia de uma em uma. */
const emSequencia = (pontos: readonly PontoDeLuz[]): LampadasDoObjeto => ({ nome: 'Luzes andando', cor: DA_CUPULA, corre: 'volta', pontos })
const emCirculo = (quantas: number, cx: number, cy: number, raioDaVolta: number, raio: number, alto: number): PontoDeLuz[] =>
  Array.from({ length: quantas }, (_, i) => { const a = ((i + 0.5) / quantas) * 2 * Math.PI; return lampada(cx + Math.cos(a) * raioDaVolta, cy + Math.sin(a) * raioDaVolta, raio, alto) })
const DA_RODA = emSequencia(emCirculo(20, 0, -20, 152, 3.6, 0))
/** O contorno da tábua do portal: a beira de cima sobe no meio, a de baixo é reta. */
const DO_PORTAL = emSequencia([
  ...Array.from({ length: 11 }, (_, i) => { const x = -100 + i * 20; return lampada(x, -25.6 - 9 * (1 - (x / 114) ** 2), 3.8, 54) }),
  ...Array.from({ length: 11 }, (_, i) => lampada(100 - i * 20, 21.6, 3.8, 54)),
])
/** A beira arredondada do palco. */
/** A 2ª parte (31/12/2026): as lanternas do arco e da barraca, os refletores da torre, as lâmpadas em volta do placar e o foco da vitrine. */
const lanternasDePapel = (pontos: readonly PontoDeLuz[]): LampadasDoObjeto => ({ nome: 'Lanternas acesas', cor: DA_CUPULA, corre: 'fixa', pontos })
const DO_ARCO_DE_LANTERNAS = lanternasDePapel(Array.from({ length: 7 }, (_, i) => { const t = (i + 0.5) / 7; return lampada(-150 + 300 * t, -9 + 13 * Math.sin(t * Math.PI), 13, 54, { claro: 0.5, clarao: 1.6 }) }))
const DA_BARRACA = lanternasDePapel([-72, 72].map((x) => lampada(x, 17, 13, 58, { claro: 0.55, clarao: 1.8 })))
const osRefletores = (pontos: readonly PontoDeLuz[]): LampadasDoObjeto => ({ nome: 'Refletores acesos', cor: '#fff4d8', corre: 'fixa', pontos })
const DO_PLACAR = emSequencia([...Array.from({ length: 12 }, (_, i) => lampada(-121 + i * 22, -30.4, 3, 54)), lampada(129, -10, 3, 54), lampada(129, 10, 3, 54), ...Array.from({ length: 12 }, (_, i) => lampada(121 - i * 22, 30.4, 3, 54)), lampada(-129, 10, 3, 54), lampada(-129, -10, 3, 54)])
const DA_RIBALTA: LampadasDoObjeto = { nome: 'Luzes da ribalta', cor: DA_CUPULA, corre: 'fixa', pontos: Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.14 + (0.72 * i) / 12); return lampada(Math.cos(a) * 200, 20 + Math.sin(a) * 88, 4, 16) }) }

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

/** A luz de uma luminária: a lâmpada na boca da cúpula, a cúpula clareada por dentro e o halo em volta. `raio` = o da cúpula. */
const daLuminaria = (x: number, raio: number, alto: number): LampadasDoObjeto => ({
  nome: 'Luz da luminária',
  cor: DA_CUPULA,
  corre: 'fixa',
  pontos: [lampada(x, 0, raio * 1.25, alto, { claro: 0.8, clarao: 1 }), lampada(x, 0, raio * 2.4, alto, { claro: 0.42, clarao: 1 }), lampada(x, 0, 2.4, alto)],
})

/** O foco de sala de operação: seis lâmpadas em roda de uma, e o claro que cai no campo. `FOCO`, no desenho, é o centro dele. */
const DO_FOCO_CIRURGICO: LampadasDoObjeto = {
  nome: 'Foco aceso',
  cor: DO_FOCO,
  corre: 'fixa',
  pontos: [
    lampada(2, -5, 30, 82, { claro: 0.6, clarao: 1.1 }),
    lampada(2, -5, 2.6, 82),
    ...Array.from({ length: 7 }, (_nada, i) => lampada(2 + 10.6 * Math.cos((i * 2 * Math.PI) / 7 + 0.3), -5 + 10.6 * Math.sin((i * 2 * Math.PI) / 7 + 0.3), 2.1, 82)),
  ],
}

const PAS_DO_VENTILADOR = 3
/** As três pás, presas no meio da grade. Elas são o desenho, e não uma luz: paradas, continuam à vista. */
const DO_VENTILADOR: LampadasDoObjeto = {
  nome: 'Girando',
  rotuloDaForca: 'Velocidade',
  cor: DA_PA,
  corre: 'gira',
  pontos: Array.from({ length: PAS_DO_VENTILADOR }, () => lampada(0, -2, 3.3, 54.4, { claro: 0.86, clarao: 1.5 })),
}

/** A tela do monitor cardíaco, na régua dele: a beira de baixo, a altura dela, quanto recua até o alto, e onde a linha corre. */
const TELA_DA_LINHA = { x0: -14, x1: 5.6, y: 12.3, z: 43.6, recuo: 16.5, sobe: 20.8 } as const
/** A distância de um ponto da linha ao seguinte, em px: menor que a lâmpada, para a linha sair inteira. */
const PASSO_DA_LINHA = 1.3
/** A linha reta de quem não tem pulso, e a altura em que a do batimento descansa. */
const LINHA_RETA = 0.66
/** Os joelhos da linha do batimento, `[onde, altura]`, um batimento só: a ondinha, o pico e o vale. */
const BATIMENTO = [[0, 0.66], [0.18, 0.66], [0.25, 0.71], [0.32, 0.66], [0.4, 0.66], [0.48, 0.93], [0.58, 0.51], [0.64, 0.66], [1, 0.66]] as const

function alturaDoBatimento(onde: number): number {
  const t = (onde * 2) % 1
  const i = BATIMENTO.findIndex(([ate]) => t < ate)
  const [[x0, a0], [x1, a1]] = [BATIMENTO[i - 1], BATIMENTO[i]]
  return a0 + ((a1 - a0) * (t - x0)) / (x1 - x0)
}

/**
 * Onde pôr os pontos da linha, de 0 a 1 da largura dela: a distâncias iguais AO LONGO do traço. A distâncias iguais na largura, o pico,
 * que sobe quase em pé, sairia pontilhado.
 */
function lugaresNaLinha(altura: (onde: number) => number): readonly number[] {
  const { x0, x1, recuo, sobe } = TELA_DA_LINHA
  const PEDACOS = 400
  const lugares = [0]
  let andado = 0
  for (let i = 1; i <= PEDACOS; i += 1) {
    andado += Math.hypot((x1 - x0) / PEDACOS, (recuo + sobe) * (altura(i / PEDACOS) - altura((i - 1) / PEDACOS)))
    if (andado < PASSO_DA_LINHA) continue
    lugares.push(i / PEDACOS)
    andado -= PASSO_DA_LINHA
  }
  return lugares
}

/** A linha do monitor: ela é só esta luz, e o desenho não tem outra embaixo. Desligada na ficha, a tela fica sem linha. */
function naTelaDoMonitor(altura: (onde: number) => number): LampadasDoObjeto {
  const { x0, x1, y, z, recuo, sobe } = TELA_DA_LINHA
  const linha = lugaresNaLinha(altura).map((onde) => {
    const v = altura(onde)
    return lampada(x0 + (x1 - x0) * onde, y - recuo * v, 0.62, z + sobe * v)
  })
  return { nome: 'Linha do monitor', cor: VERDE, corre: 'pulso', pontos: [lampada(0, 4, 17, 54, { claro: 0.3, clarao: 1.25 }), ...linha] }
}

/**
 * O que dá volta em cima de uma peça: `quantas` pás presas em `x, y`, de comprimento `alcance`, na altura `alto`. Desligadas, param à
 * vista. `fina` = quantas larguras cabem no comprimento: com menos de 2 ela parece a pá do ventilador.
 */
function girando(quantas: number, [x, y]: readonly [number, number], alcance: number, alto: number, fina: number, cor: string, voltaMs?: number): LampadasDoObjeto {
  return {
    nome: 'Girando',
    rotuloDaForca: 'Velocidade',
    cor,
    corre: 'gira',
    ...(voltaMs === undefined ? {} : { voltaMs }),
    pontos: Array.from({ length: quantas }, () => lampada(x, y, alcance / 2 / fina, alto, { claro: 0.8, clarao: fina })),
  }
}

/** A massa dá a volta devagar: o tambor de verdade faz menos de trinta por minuto. */
const VOLTA_DA_BETONEIRA_MS = 2400

/** O tampo aceso da mesa de luz, e o que ele clareia em volta. */
const DA_MESA_DE_LUZ: LampadasDoObjeto = {
  nome: 'Luz da mesa',
  cor: '#f3f9ff',
  corre: 'fixa',
  pontos: [lampada(0, 0, 21, 36, { claro: 0.62, clarao: 1.55 }), lampada(0, 0, 36, 36, { claro: 0.3, clarao: 1.4 })],
}

/** O tubo de luz no teto da capela (`LUZ_DA_CAPELA`, no desenho) e o claro que cai na bancada. */
const DA_CAPELA: LampadasDoObjeto = {
  nome: 'Luz da capela',
  cor: DA_BANCADA,
  corre: 'fixa',
  pontos: [lampada(0, -3.4, 3.4, 73, { claro: 1, clarao: 9 }), lampada(0, 8, 15, 36, { claro: 0.5, clarao: 2.6 })],
}

/** Os dois faróis do cavalete (`FAROIS`, no desenho), um de cada vez, com o claro em volta de cada um. */
const DO_CAVALETE: LampadasDoObjeto = {
  nome: 'Pisca-alerta',
  cor: AMBAR,
  corre: 'alterna',
  pontos: [
    lampada(-24, -4.6, 3, 60), lampada(24, -4.6, 3, 60),
    lampada(-24, -4.6, 15, 60, { claro: 0.45, clarao: 1 }), lampada(24, -4.6, 15, 60, { claro: 0.45, clarao: 1 }),
  ],
}

/** Uma boca do fogão acesa, em casas (o fogão é imagem): a coroa de chaminhas azuis e o claro no meio. */
const CHAMAS_POR_BOCA = 8
const RAIO_DA_COROA = 0.052
const daBoca = (x: number, y: number): readonly PontoDeLuz[] => [
  [x, y, 0.12, { claro: 0.55, clarao: 1 }],
  ...Array.from({ length: CHAMAS_POR_BOCA }, (_nada, i): PontoDeLuz => {
    const giro = (i * 2 * Math.PI) / CHAMAS_POR_BOCA
    return [x + RAIO_DA_COROA * Math.cos(giro), y + RAIO_DA_COROA * Math.sin(giro), 0.0125]
  }),
]

const DO_CELULAR = [[0, 0, 0.24, { claro: EM_VOLTA_DA_TELA, clarao: 1.5 }]] as const satisfies readonly PontoDeLuz[]
const TELEFONE_CRESCEU = 0.55 / 0.45
const CAMERA_CRESCEU = 0.65 / 0.5
const DOMO_CRESCEU = 0.5 / 0.4

// ---------- a transmissão e a sala de rádio (29/12/2026) ----------

/** O visor verde da bancada e o que ele clareia no tampo (`Y_DO_VISOR` e `Z_DO_VISOR`, no desenho). */
const DO_VISOR_DO_RADIO: LampadasDoObjeto = { ...daTela([lampada(0, -14.6, 11, 44, { claro: EM_VOLTA_DA_TELA, clarao: 3.1 })], 'respira', VERDE), nome: 'Luz do visor' }
/** A janela do mostrador do rádio (`MOSTRADOR_DO_RADIO`). */
const DO_MOSTRADOR: LampadasDoObjeto = { nome: 'Luz do mostrador', cor: AMBAR, corre: 'fixa', pontos: [lampada(9, 0.4, 7, 16, { claro: 0.55, clarao: 1.5 })] }
const DO_CONSOLE = daTela([lampada(0, -4.4, 9, 40, { claro: EM_VOLTA_DA_TELA, clarao: 1.8 })], 'respira', AMBAR)

/** As três janelas de cada rolo do gravador, uma de um rolo e outra do outro (`ROLOS`, `Z_DOS_ROLOS` e `JANELA_DO_ROLO`): giram os dois juntos. */
const MEIOS_DOS_ROLOS = [-10.8, 10.8] as const
const DO_GRAVADOR: LampadasDoObjeto = {
  nome: 'Rolos girando',
  rotuloDaForca: 'Velocidade',
  cor: '#5a544e',
  corre: 'gira',
  voltaMs: 2600,
  pontos: Array.from({ length: 6 }, (_nada, i) => lampada(MEIOS_DOS_ROLOS[i % 2], -6.6, 2.6, 14, { clarao: 1.24 })),
}

/** Com a força de fábrica (0,8) o ponteiro dá uma volta em 4 segundos. */
const VOLTA_DO_RADAR_MS = 3200
/** Os pontos da tela, na régua do desenho médio: enfeite, nunca o lugar de ninguém no mapa. */
const PONTOS_DO_RADAR = [[9.8, -20.3], [-12.4, -14.1], [-5.3, -26.5], [16, -0.8], [-17.7, 1], [3.5, 9]] as const
/** O ponteiro no meio da tela (`TELA_DO_RADAR`) e os pontos. A peça é vista de frente e não sobe na 3/4: tudo fica na altura 0. */
const doRadar = (cresceu: number): LampadasDoObjeto => ({
  nome: 'Radar ligado',
  rotuloDaForca: 'Velocidade',
  cor: VERDE,
  corre: 'radar',
  voltaMs: VOLTA_DO_RADAR_MS,
  pontos: [lampada(0, -8.4, 25.2, 0, { claro: 0.85, clarao: 1 }, cresceu), ...PONTOS_DO_RADAR.map(([x, y]) => lampada(x, y, 1.5, 0, {}, cresceu))],
})

/** O prato da antena é peça do desenho (`antenaGiratoria.ts`): daqui saem só a chave e a velocidade. */
const DO_PRATO: LampadasDoObjeto = { nome: 'Girando', rotuloDaForca: 'Velocidade', cor: CLARO, corre: 'peca', pontos: [] }

/** A cúpula de latão não deixa a luz passar: ela aparece em volta. `CUPULA` e `CUPULA_DO_BRACO`, no desenho. */
const daCupulaDeLatao = (x: number, y: number, raio: number, alto: number): LampadasDoObjeto => ({
  nome: 'Luz da luminária',
  cor: DA_CUPULA,
  corre: 'fixa',
  pontos: [lampada(x, y, raio * 2.3, alto - 7, { claro: 0.5, clarao: 1 }), lampada(x, y, raio * 1.2, alto, { claro: 0.3, clarao: 1 })],
})

/** O vidro de uma lanterna de latão e o claro em volta dela. */
const daLanterna = (x: number, y: number, raio: number, alto: number): readonly PontoDeLuz[] => [
  lampada(x, y, raio * 1.25, alto + 4, { claro: 0.6, clarao: 1 }), lampada(x, y, raio * 2.4, alto + 4, { claro: 0.34, clarao: 1 }),
]
const luzDaLanterna = (pontos: readonly PontoDeLuz[], nome = 'Luz da lanterna'): LampadasDoObjeto => ({ nome, cor: DA_CUPULA, corre: 'fixa', pontos })
/** As seis do lustre, em roda (`LANTERNAS_DO_LUSTRE` e `Z_DO_LUSTRE`). */
const DO_LUSTRE = luzDaLanterna(Array.from({ length: 6 }, (_nada, i) => {
  const giro = (i / 6) * Math.PI * 2 + 0.26
  return daLanterna(42 * Math.cos(giro), 42 * Math.sin(giro), 10.6, 74)
}).flat(), 'Luz do lustre')

/** O tom de cada cristal e cogumelo, na cor da versão. */
const DA_GRUTA = { azul: '#9fd0ff', lilas: '#cbb8ff', verde: '#a4f0ca', ambar: '#ffd48c', rosa: '#ffb8d0', brasa: '#ff9a62' } as const
const DA_CHAMA = '#ffcf8a'

/** O que brilha sozinho no escuro: o clarão no pé e o miolo claro nas pontas mais altas, subindo e descendo devagar. */
const brilhoDaGruta = (cor: string, pontos: readonly PontoDeLuz[]): LampadasDoObjeto => ({ nome: 'Brilho', rotuloDaForca: 'Força do brilho', cor, corre: 'respira', pontos })
/** `FEIXE`, no desenho: o cristal do meio e os dois maiores dos lados. */
const dosCristais = (cor: string): LampadasDoObjeto => brilhoDaGruta(cor, [
  lampada(0, 2, 38, 14, { claro: 0.5, clarao: 1.1 }), lampada(-1, -5, 5, 40, { claro: 0.6 }), lampada(24, 0, 3.6, 24, { claro: 0.5 }), lampada(-25, -2, 3.4, 22, { claro: 0.5 }),
])
/** O chapéu grande e os três pequenos. */
const doCogumelo = (cor: string): LampadasDoObjeto => brilhoDaGruta(cor, [
  lampada(-2, -5, 56, 50, { claro: 0.5, clarao: 1 }), lampada(-38, 31, 20, 18, { claro: 0.5, clarao: 1 }), lampada(39, 36, 17, 14, { claro: 0.5, clarao: 1 }), lampada(25, 43, 11, 9, { claro: 0.5, clarao: 1 }),
])
/** A `MOITA`: um clarão por punhado. */
const daMoita = (cor: string): LampadasDoObjeto => brilhoDaGruta(cor, [
  lampada(-9, 2, 24, 14, { claro: 0.5, clarao: 1 }), lampada(8, -6, 20, 20, { claro: 0.5, clarao: 1 }), lampada(21, 8, 17, 12, { claro: 0.5, clarao: 1 }),
])
/** A chama do lampião e do capacete: o miolo firme e o clarão curto em volta. */
const daChama = (nome: string, x: number, y: number, alto: number, raio: number): LampadasDoObjeto => ({
  nome, cor: DA_CHAMA, corre: 'fixa', pontos: [lampada(x, y, raio * 0.3, alto, { claro: 0.8 }), lampada(x, y, raio, alto, { claro: 0.55, clarao: 1 })],
})
/** O claro que desce pela abertura do teto, do tamanho do mato (`RAIO`, no desenho). */
const peloBuraco = (nome: string, cor: string): LampadasDoObjeto => ({ nome, cor, corre: 'fixa', pontos: [lampada(0, 0, 58, 0, { claro: 0.42, clarao: 1 }), lampada(0, 0, 30, 0, { claro: 0.34, clarao: 1 })] })
/** Dois anéis, um atrás do outro, no ponto em que o pingo bate (`PINGO`, no desenho). */
const DO_PINGO: LampadasDoObjeto = { nome: 'Pingando', rotuloDaForca: 'Velocidade', cor: '#e4f2f4', corre: 'pinga', voltaMs: 2400, pontos: [lampada(-6, -3, 17, 0), lampada(-6, -3, 11, 0)] }
/** O tambor do guincho e a cuba do britador são peças do desenho: daqui saem só a chave e a velocidade. */
const DA_MAQUINA: LampadasDoObjeto = { nome: 'Girando', rotuloDaForca: 'Velocidade', cor: CLARO, corre: 'peca', pontos: [] }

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
  // A casa e o hospital (28/12/2026). O monitor desligado, o ventilador tombado e a mesa sem foco não têm luz.
  ventiladorDePe: { dePe: DO_VENTILADOR },
  luminariaDeChao: { deCupula: daLuminaria(0, 13, 66), arco: daLuminaria(23.4, 11.8, 54), tripe: daLuminaria(0, 12, 62) },
  monitorCardiaco: { batendo: naTelaDoMonitor(alturaDoBatimento), semPulso: naTelaDoMonitor(() => LINHA_RETA) },
  mesaDeCirurgia: { comFoco: DO_FOCO_CIRURGICO },
  // O laboratório e a obra (28/12/2026). A capela derramada continua acesa; o cavalete tombado quebrou o farol e não pisca.
  centrifuga: { girando: girando(6, [0, -3.4], 8.6, 17.6, 3.4, DO_ROTOR) },
  mesaDeLuz: { comNegativos: DA_MESA_DE_LUZ, limpa: DA_MESA_DE_LUZ },
  capelaDeExaustao: { acesa: DA_CAPELA, vidroFechado: DA_CAPELA, derramada: DA_CAPELA },
  betoneira: { girando: girando(3, [-8, 0], 8, 61.6, 2.8, DA_MASSA, VOLTA_DA_BETONEIRA_MS) },
  cavaleteDeObra: { listrado: DO_CAVALETE, dePolicia: DO_CAVALETE },
  // A transmissão e a sala de rádio (29/12/2026). As versões desligada, quebrada, tombada e caída não têm luz; o gravador parado, rolo que gire.
  bancadaDeRadio: { ligada: DO_VISOR_DO_RADIO, deMetal: DO_VISOR_DO_RADIO },
  radioDeMesa: { ligado: DO_MOSTRADOR, deMadeira: DO_MOSTRADOR },
  consoleDeControle: { ligado: DO_CONSOLE, deMetal: DO_CONSOLE },
  gravadorDeRolo: { gravando: DO_GRAVADOR, deMadeira: DO_GRAVADOR },
  radarDeParede: { medio: doRadar(1), grande: doRadar(1.5) },
  antenaGiratoria: { grande: DO_PRATO, pequena: DO_PRATO, colossal: DO_PRATO },
  torreDeHastes: { inteira: { nome: 'Luz do topo', cor: VERMELHO, corre: 'fixa', pontos: [lampada(0, 0, 3.4, 104), lampada(0, 0, 18, 104, { claro: 0.5, clarao: 1 })] }, grande: { nome: 'Luz do topo', cor: VERMELHO, corre: 'fixa', pontos: [lampada(0, 0, 3.4, 104), lampada(0, 0, 18, 104, { claro: 0.5, clarao: 1 })] } },
  luminariaDeLatao: { deCupula: daCupulaDeLatao(0, -1.6, 10.4, 24), deBraco: daCupulaDeLatao(4.6, -5, 7.6, 28) },
  lustreDeLanternas: { pendurado: DO_LUSTRE },
  lanternaDeLatao: { naParede: luzDaLanterna(daLanterna(0, 3.6, 10.6, 50)), pendurada: luzDaLanterna(daLanterna(0, 0.6, 12.4, 62)) },
  // A mina e a caverna (29/12/2026). O apagado, o cortado, a poça parada, o parado e o emperrado não têm linha.
  cristaisQueBrilham: { azul: dosCristais(DA_GRUTA.azul), lilas: dosCristais(DA_GRUTA.lilas), verde: dosCristais(DA_GRUTA.verde), ambar: dosCristais(DA_GRUTA.ambar), brasa: dosCristais(DA_GRUTA.brasa) },
  cogumeloGigante: { azul: doCogumelo(DA_GRUTA.azul), verde: doCogumelo(DA_GRUTA.verde), rosado: doCogumelo(DA_GRUTA.rosa) },
  cogumelosQueBrilham: { azul: daMoita(DA_GRUTA.azul), verde: daMoita(DA_GRUTA.verde), rosa: daMoita(DA_GRUTA.rosa) },
  lampiaoDeMineiro: { aceso: daChama('Luz do lampião', 0, 0, 12, 14), pendurado: daChama('Luz do lampião', 0, 10, 40, 14) },
  capaceteDeMineiro: { comVela: daChama('Luz do capacete', 0, 9.6, 20, 9), comLampiao: daChama('Luz do capacete', 0, 12, 12, 11), comPicareta: daChama('Luz do capacete', -13.6, 6.4, 20, 9) },
  buracoComLuz: { sol: peloBuraco('Luz do sol', '#ffe7a6'), luar: peloBuraco('Luar', '#c6dcff') },
  pocaQuePinga: { pingando: DO_PINGO, comMusgo: DO_PINGO },
  guinchoDeMina: { girando: DA_MAQUINA },
  britador: { girando: DA_MAQUINA },
  // Os pontos turísticos (30/12/2026). A roda e o carrossel de madeira, os enferrujados, a concha e os portais sem lâmpada não têm linha.
  rodaGigante: { deFerro: DA_RODA, colorida: DA_RODA },
  carrossel: { grande: emSequencia(emCirculo(16, 0, 0, 160, 3.4, 60)), doisAndares: emSequencia(emCirculo(16, 0, 0, 160, 3.4, 60)) },
  portalDoPasseio: { comLuzes: DO_PORTAL },
  palcoDeTeatro: { cortinaAberta: DA_RIBALTA, cortinaFechada: DA_RIBALTA },
  arcoDeLanternas: { redondas: DO_ARCO_DE_LANTERNAS, compridas: DO_ARCO_DE_LANTERNAS, estrelas: DO_ARCO_DE_LANTERNAS },
  barracaDaFeira: { comida: DA_BARRACA, tecidos: DA_BARRACA, brinquedos: DA_BARRACA },
  torreDeLuz: {
    quatro: osRefletores([[-26, 0], [26, 0], [-26, 27], [26, 27]].map(([x, y]) => lampada(x, y, 15, 88, { claro: 0.7, clarao: 1.8 }))),
    aro: osRefletores(emCirculo(6, 0, 12, 25, 10, 88)),
  },
  placarDoEstadio: { eletrico: DO_PLACAR },
}

/**
 * As luzes dos móveis de IMAGEM que não vieram com elas do estúdio (as do Cassino moram na ficha gerada). As bocas do fogão a gás
 * foram medidas na imagem dele: a grande de trás e a da frente, sem panela em cima. Ele já estava nos mapas: nasce apagado.
 */
export const LUZES_DOS_MOVEIS_DE_IMAGEM: Partial<Record<TipoMobilia, LampadasDoObjeto>> = {
  fogaoAGas: { nome: 'Boca acesa', rotuloDaForca: 'Força da chama', cor: DO_GAS, corre: 'respira', nasceDesligada: true, pontos: [...daBoca(-0.1875, -0.1185), ...daBoca(0.189, 0.1315)] },
}
