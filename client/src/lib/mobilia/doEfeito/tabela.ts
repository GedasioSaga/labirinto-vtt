/**
 * QUE VERSÃO TEM QUE EFEITO (29/12/2026, `../efeitosDaPeca.ts`): o nome dele na ficha e, na fornalha, na janela e na faísca, onde ele
 * acende, na régua do desenho (px de 56 por casa, a partir do meio da peça). O giro mora no desenho (`texturas/meioTermo/moveis/pecasQueMexem.ts`), e o
 * vapor e a fumaça saem da boca que a animação deles diz.
 *
 * A peça de antes do lote que já girava, fumegava ou acendia ganhou só a chave: sem ponto de luz a mais, e sem mexer na chave ela fica como sempre foi.
 */
import type { CorDaFumaca, NomeDoEfeito } from '../../../types/mapa/objetos'
import { DESTRUIDO } from '../destrocos'
import type { TipoMobilia } from '../tipos'

/** Um ponto que acende: onde, o raio do clarão e a altura dele no desenho, que a 3/4 sobe. Tudo em casas. */
export interface PontoDoEfeito {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly alto: number
  /** Quanto o clarão é achatado de través: 1 = redondo. */
  readonly achata?: number
  /** O ponto dá a volta com a peça que gira (a lente do holofote). */
  readonly noGiro?: true
}

export interface DoEfeito {
  /** Como a chave se chama na ficha. */
  readonly nome: string
  readonly pontos?: readonly PontoDoEfeito[]
  /** O nome da barra, quando não é o de sempre ("Força do gás"). */
  readonly barra?: string
  /** O claro do objeto no escuro (`lib/luzDoFogo.ts`) segue este efeito: desligado, ele não ilumina a sala. */
  readonly ilumina?: true
  /** Faz parte do desenho da peça (a brasa, o vidro aceso, a baforada): desligado, ela é pintada apagada (`desenhoApagado`, `../efeitosDaPeca.ts`). */
  readonly pintado?: true
  /** Só acontece no veículo que está no ar: a ficha do objeto parado não o mostra. */
  readonly soNoAr?: true
  /** Só no giro: a peça vai e volta em linha reta, e andar ao contrário daria no mesmo. */
  readonly semSentido?: true
  /** Começa desligado: só acontece se o mestre pedir. */
  readonly nasceDesligado?: true
  /** A força de fábrica desta versão, quando não é a de sempre. */
  readonly forca?: number
  /** Só no vapor e na fumaça: a cor de fábrica, e a ficha deixa trocar. Ausente (o gás) = a cor é a dele e pronto. */
  readonly cor?: CorDaFumaca
  /** Só na fornalha: o clarão sobe e desce devagar, inteiro, como um coração (o gerador central). */
  readonly pulsa?: true
  /** Só no giro: o nome de cada sentido, quando a peça não roda (a nuvem que passa). */
  readonly sentidos?: readonly [direto: string, aoContrario: string]
}

export type EfeitosDaVersao = Readonly<Partial<Record<NomeDoEfeito, DoEfeito>>>

const PX_POR_CASA = 56
/** Do desenho (px) para casas. */
const ponto = (x: number, y: number, raio: number, alto = 0, mais: Pick<PontoDoEfeito, 'achata' | 'noGiro'> = {}): PontoDoEfeito => ({
  x: x / PX_POR_CASA, y: y / PX_POR_CASA, raio: raio / PX_POR_CASA, alto: alto / PX_POR_CASA, ...mais,
})

const GIRA: DoEfeito = { nome: 'Gira' }
const VAPOR: DoEfeito = { nome: 'Vapor', cor: 'branca' }
const FUMACA: DoEfeito = { nome: 'Fumaça', cor: 'cinza' }
const fornalha = (...pontos: readonly PontoDoEfeito[]): DoEfeito => ({ nome: 'Fornalha acesa', pontos, ilumina: true, pintado: true })
const luz = (nome: string, ...pontos: readonly PontoDoEfeito[]): DoEfeito => ({ nome, pontos, ilumina: true })
const vidroAceso = (nome: string, ...pontos: readonly PontoDoEfeito[]): DoEfeito => ({ ...luz(nome, ...pontos), pintado: true })
const faisca = (...pontos: readonly PontoDoEfeito[]): DoEfeito => ({ nome: 'Faíscas', pontos, ilumina: true })

const GIRO_SO: EfeitosDaVersao = { giro: GIRA }
const GIRA_E_SOLTA_VAPOR: EfeitosDaVersao = { giro: GIRA, vapor: VAPOR }
const VAPOR_SO: EfeitosDaVersao = { vapor: VAPOR }
const FUMACA_SO: EfeitosDaVersao = { fumaca: FUMACA }

/** A de antes: o fogo dela já é o do desenho, sem clarão por cima, e a força só aparece no escuro. */
const FORNALHA_DE_ANTES: DoEfeito = { nome: 'Fornalha acesa', barra: 'Força da luz no escuro', ilumina: true, pintado: true }
const FORNALHA_E_VAPOR: EfeitosDaVersao = { fornalha: FORNALHA_DE_ANTES, vapor: VAPOR }

const CALDEIRA_ACESA: EfeitosDaVersao = { fornalha: fornalha(ponto(-84, 0, 44, 50, { achata: 1.2 })), fumaca: FUMACA }
const PISTOES: EfeitosDaVersao = { giro: { nome: 'Bate', semSentido: true }, vapor: VAPOR }
const NA_BOBINA: EfeitosDaVersao = { faisca: faisca(...([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, y]) => ponto(x * 23.3, y * 23.3, 22, 38)), ponto(0, 0, 26, 58)) }
const MESA_ACESA: EfeitosDaVersao = { janela: vidroAceso('Vidros acesos', ponto(17, -11, 15, 39), ponto(33, -11, 15, 39)) }
const LUMINARIA: EfeitosDaVersao = { janela: luz('Luminária', ponto(41, -14, 32, 30)) }
const HOLOFOTE: EfeitosDaVersao = { giro: GIRA, janela: vidroAceso('Luz do holofote', ponto(0, 26, 24, 42, { noGiro: true })) }

/** As bases no céu (30/12/2026): as janelas em volta, o clarão do lanternim, a água que brilha e a nuvem, que têm chave e barra próprias. */
const noLanternim = (k: number): EfeitosDaVersao => ({ janela: vidroAceso('Janelas acesas', ponto(16.8 * k, 7 * k, 32 * k, 30), ponto(-16.8 * k, -7 * k, 32 * k, 30)) })
const NO_DOMO: EfeitosDaVersao = { janela: vidroAceso('Janelas acesas', ponto(-18, -16, 66, 66)) }
const LUZ_DO_POCO: DoEfeito = vidroAceso('Luz da torre', ponto(-38, 14, 44, 10), ponto(38, -14, 44, 10))
/** Os pontos turísticos (30/12/2026): o trenzinho no trilho, o barco e os jatos da fonte. */
const ANDA_NO_TRILHO: EfeitosDaVersao = { giro: { nome: 'Anda', barra: 'Velocidade', sentidos: ['Para a frente', 'Ao contrário'] } }
const VAI_E_VEM: EfeitosDaVersao = { giro: { nome: 'Balança', barra: 'Rapidez', semSentido: true } }
const JATOS: EfeitosDaVersao = { giro: { nome: 'Dança', barra: 'Rapidez', semSentido: true }, agua: { nome: 'Água', barra: 'Força da água' } }
/** A 2ª parte (31/12/2026): a bandeira e o mostrador da torre, a água das termas, os bichos, as lanternas no vento e os refletores. */
const DA_TORRE: EfeitosDaVersao = { bandeira: { nome: 'Bandeira tremula', barra: 'Força do vento' }, janela: luz('Mostrador aceso', ponto(0, 0, 58, 92)) }
const DAS_TERMAS: EfeitosDaVersao = { agua: { nome: 'Luz na água', barra: 'Força da luz' }, giro: { nome: 'Ondula', barra: 'Rapidez', semSentido: true }, vapor: VAPOR }
const ANDA_NO_RECINTO: EfeitosDaVersao = { giro: { nome: 'Anda', barra: 'Velocidade', sentidos: ['Para a frente', 'Ao contrário'] } }
const NO_VENTO: EfeitosDaVersao = { giro: { nome: 'Balança', barra: 'Força do vento', semSentido: true } }
const QUEDA: EfeitosDaVersao = { agua: { nome: 'Água', barra: 'Força da água', ilumina: true }, giro: { nome: 'Correnteza', semSentido: true } }
const PASSA: EfeitosDaVersao = { nuvem: { nome: 'Nuvem' }, giro: { nome: 'Passa', sentidos: ['Para a direita', 'Para a esquerda'] } }
const VOAM: EfeitosDaVersao = { giro: { nome: 'Voam em círculo', semSentido: true } }

/** A base de transmissão por fora (30/12/2026): a lente que gira, a cabeça que varre, o motor, a hélice e o que acende. */
const DO_FAROL: EfeitosDaVersao = { giro: { nome: 'A luz gira' }, janela: vidroAceso('Luz do farol', ponto(0, 57.5, 34, 104, { noGiro: true }), ponto(0, -57.5, 34, 104, { noGiro: true })) }
const NA_GUARITA: EfeitosDaVersao = { janela: vidroAceso('Janela acesa', ponto(0, 49, 16, 20), ponto(49, 0, 16, 20), ponto(-49, 0, 16, 20)) }
const NO_MASTRO = (x = 0, y = 0): EfeitosDaVersao => ({ janela: luz('Luz do topo', ponto(x, y, 20, 110)) })
const DO_GERADOR: EfeitosDaVersao = { giro: { nome: 'Ventoinha' }, fumaca: FUMACA }
const VARRE: EfeitosDaVersao = { giro: { nome: 'Varre', barra: 'Velocidade da varredura', semSentido: true }, janela: vidroAceso('Luz do holofote', ponto(0, 30, 30, 42, { noGiro: true })) }
/** As doze luzes da beira. No círculo gasto, uma em cada três queimou, e ali não há claro. */
const naBeira = (queimadas = false): EfeitosDaVersao => ({
  janela: vidroAceso('Luzes da beira', ...Array.from({ length: 12 }, (_nada, i) => i).filter((i) => !queimadas || i % 3 !== 1).map((i) => ponto(153 * Math.cos(((i + 0.5) / 6) * Math.PI), 153 * Math.sin(((i + 0.5) / 6) * Math.PI), 18, 4))),
})
const NA_BEIRA = naBeira()
const DA_CHAPA: EfeitosDaVersao = { janela: vidroAceso('Painel aceso', ponto(0, 0, 30, 6, { achata: 0.8 })) }

/** O vulcão (30/12/2026): a lava acesa, que apaga o desenho e a luz juntos, e a correnteza da crosta no canal. */
const lava = (nome: string, ...pontos: readonly PontoDoEfeito[]): DoEfeito => ({ nome, barra: 'Força do calor', pontos, ilumina: true, pintado: true })
/** Os pontos do clarão caem em cima do fundido de cada desenho, e não numa placa da crosta. */
const naPoca = (x: number, y: number): EfeitosDaVersao => ({ fornalha: lava('Lava acesa', ponto(x, y, 44, 4, { achata: 1.3 })) })
const NO_ALTAR: EfeitosDaVersao = { fornalha: lava('Lava acesa', ponto(-1, 12, 26, 26, { achata: 1.3 })) }
const naForja = (x: number): EfeitosDaVersao => ({ fornalha: lava('Lava acesa', ponto(x, 6, 34, 24, { achata: 1.2 })) })
const NO_CANAL: DoEfeito = { nome: 'Correnteza', semSentido: true }
/** No respiradouro e na ponte, como nas caldeiras de antes, o fogo é o do desenho, sem clarão por cima, e a força só aparece no escuro. */
const LAVA_DE_ANTES: DoEfeito = { ...FORNALHA_DE_ANTES, nome: 'Lava acesa' }
const FUMACA_DA_TERRA: EfeitosDaVersao = { vapor: { nome: 'Fumaça', cor: 'cinza' } }

/** O dieselpunk (31/12/2026): a fumaça preta, a esteira, a prensa, o forno e o que acende. Os pontos são os do desenho de cada peça. */
const calor = (casas: number): DoEfeito => ({ nome: 'Calor que derrete a neve', forca: casas })
/** O frostpunk (31/12/2026): as oito bocas e o miolo do gerador pulsam juntos. `lado` = o da peça, em casas; `casas` = até onde ele derrete a neve. */
function doGerador(lado: number, casas: number): EfeitosDaVersao {
  const raio = (lado * PX_POR_CASA) / 2 - 8
  const bocas = Array.from({ length: 8 }, (_nada, i) => ponto(Math.cos(((i + 0.5) / 8) * 2 * Math.PI) * raio * 0.87, Math.sin(((i + 0.5) / 8) * 2 * Math.PI) * raio * 0.87, raio * 0.17, 16))
  return { giro: { nome: 'Engrenagem gira' }, fornalha: { ...fornalha(ponto(0, 0, raio * 0.42, 60), ...bocas), nome: 'Fornalhas acesas', pulsa: true }, vapor: VAPOR, calor: calor(casas) }
}
const DA_TORRE_DE_CALOR: EfeitosDaVersao = { fornalha: { ...fornalha(ponto(0, 0, 62, 44)), nome: 'Brasa acesa' }, vapor: VAPOR, calor: calor(5) }
/** As lanternas são azuis: o clarão laranja das outras não serve, e a luz delas é só a do escuro. */
const LANTERNAS_FRIAS: EfeitosDaVersao = { janela: { nome: 'Lanternas azuis', ilumina: true, pintado: true } }
const DA_SERRARIA: EfeitosDaVersao = { giro: { nome: 'Serra', barra: 'Velocidade da serra', semSentido: true }, fornalha: fornalha(ponto(-120, -52, 20, 47)), vapor: VAPOR }
const DO_TRENO: EfeitosDaVersao = { janela: vidroAceso('Farol aceso', ponto(87, 0, 28, 26)), vapor: VAPOR }
const DA_CASA_DE_LATA: EfeitosDaVersao = { janela: vidroAceso('Janela acesa', ponto(24, 72, 26, 24), ponto(52, 72, 26, 24)), fumaca: FUMACA }
const SINO_QUE_BATE: EfeitosDaVersao = { giro: { nome: 'Toca', barra: 'Rapidez do sino', semSentido: true } }
const DO_AUTOMATO: EfeitosDaVersao = { fornalha: { ...fornalha(ponto(-29, 4, 20, 58), ponto(92, 0, 20, 50)), nome: 'Olho e fornalha acesos' }, vapor: VAPOR }
const FUMACA_PRETA: DoEfeito = { ...FUMACA, cor: 'escura' }
const CHAMINE_FUMEGANDO: EfeitosDaVersao = { fumaca: FUMACA_PRETA }
const DO_DIESEL: EfeitosDaVersao = { giro: GIRA, fumaca: FUMACA_PRETA }
const DA_ESTEIRA: EfeitosDaVersao = { giro: { nome: 'Anda', barra: 'Velocidade da esteira', sentidos: ['Para a direita', 'Para a esquerda'] } }
const DA_PRENSA: EfeitosDaVersao = { giro: { nome: 'Bate', barra: 'Rapidez da batida', semSentido: true }, fornalha: { nome: 'Peça quente', pontos: [ponto(0, 22, 24, 26)], pintado: true } }
const DO_FORNO: EfeitosDaVersao = { fornalha: { ...fornalha(ponto(-45, -4, 44, 44), ponto(60, 46, 26, 24)), nome: 'Metal derretido' }, fumaca: FUMACA_PRETA }
const DA_PONTE: EfeitosDaVersao = { giro: { nome: 'Anda', barra: 'Velocidade', semSentido: true } }
const DO_LETREIRO: EfeitosDaVersao = { janela: vidroAceso('Letreiro aceso', ...[-96, -48, 0, 48, 96].map((x) => ponto(x, -24, 44, 24, { achata: 0.8 }))) }
const BOMBEIA: EfeitosDaVersao = { giro: { nome: 'Bombeia', barra: 'Rapidez', semSentido: true } }
const GLOBO_ACESO: EfeitosDaVersao = { janela: vidroAceso('Globo aceso', ponto(0, 0, 24, 50)) }
const farois = (x: number, y: number): DoEfeito => vidroAceso('Faróis acesos', ponto(x, -y, 26, 20), ponto(x, y, 26, 20))
const DO_CAMINHAO: EfeitosDaVersao = { janela: farois(118, 30) }
const DA_MEIA_LAGARTA: EfeitosDaVersao = { janela: farois(118, 32) }
const HELICES_NO_CHAO: EfeitosDaVersao = { giro: { nome: 'Hélices', barra: 'Velocidade das hélices', semSentido: true } }

/**
 * Quem voa (30/12/2026): as hélices, o vapor (no avariado, a fumaça), as lanternas, a bandeira e o balanço leve de quem fica parado no ar. O
 * destruído não tem mais nada disso: só a fumaça fraca e o fogo, que nasce apagado, nos lugares em que o desenho dele queimou (`fogo`).
 */
const HELICES: DoEfeito = { nome: 'Hélices', barra: 'Velocidade das hélices' }
const TREMULA: DoEfeito = { nome: 'Bandeira tremula', barra: 'Força do vento' }
const BALANCA: DoEfeito = { nome: 'Balança no ar', barra: 'Força do balanço', soNoAr: true }
const quemVoa = (efeitos: EfeitosDaVersao, ...fogo: readonly PontoDoEfeito[]): Readonly<Record<string, EfeitosDaVersao>> => {
  const { vapor, ...semVapor } = { ...efeitos, balanco: BALANCA }
  const inteiro = vapor === undefined ? semVapor : { ...semVapor, vapor }
  return { novo: inteiro, gasto: inteiro, avariado: vapor === undefined ? semVapor : { ...semVapor, fumaca: FUMACA }, [DESTRUIDO]: { fogo: { nome: 'Fogo', pontos: fogo, ilumina: true, nasceDesligado: true }, fumaca: { ...FUMACA, cor: 'escura', forca: 0.6 } } }
}
const lanternas = (...pontos: readonly PontoDoEfeito[]): DoEfeito => luz('Lanternas', ...pontos)

/** As megaestruturas (31/12/2026): o gigante de pedra é um castelo, e só vira outra coisa se o mestre ligar. Nada disto nasce ligado. */
const DO_COLOSSO: EfeitosDaVersao = {
  giro: { nome: 'Respira', barra: 'Rapidez', semSentido: true, nasceDesligado: true },
  vapor: { ...VAPOR, nome: 'Bafo', nasceDesligado: true },
  janela: { ...luz('Olhos acesos', ponto(-92, -1, 42, 46, { achata: 0.7 }), ponto(92, -1, 42, 46, { achata: 0.7 })), nasceDesligado: true },
  tremor: { nome: 'O chão treme', nasceDesligado: true },
}
/** Um clarão por quarteirão, no meio de uma janela dele, e o da vidraça da ponte de comando. */
const JANELAS_DA_CIDADE: readonly (readonly [number, number])[] = [[-400, -157], [-335, 126], [-239, -162], [-229, 133], [-86, -161], [-96, 128], [72, -154], [82, 128], [238, -150], [240, 123], [367, -114], [373, 124]]
const DA_CIDADE: EfeitosDaVersao = {
  giro: { nome: 'Engrenagem da popa', barra: 'Rapidez' },
  fumaca: FUMACA,
  janela: vidroAceso('Janelas acesas', ...JANELAS_DA_CIDADE.map(([x, y]) => ponto(x, y, 92, 60)), ponto(574, 4, 90, 80)),
}

export const EFEITOS_DA_PECA: Readonly<Partial<Record<TipoMobilia, Readonly<Record<string, EfeitosDaVersao>>>>> = {
  // ---------- as de antes, só com a chave ----------
  engrenagem: { simples: GIRO_SO, par: GIRO_SO, catraca: GIRO_SO, pequena: GIRO_SO, grande: GIRO_SO, gigante: GIRO_SO },
  cano: { juntaVazando: VAPOR_SO },
  bombaDePistao: { vazando: VAPOR_SO },
  painelDeValvulas: { estourado: VAPOR_SO },
  mostradorDeRelogio: { inteiro: { giro: { nome: 'Andando' } } },
  caldeiraAVapor: { ligada: FORNALHA_E_VAPOR, rachada: VAPOR_SO },
  caldeiraColossal: { acesa: FORNALHA_E_VAPOR },
  chamineIndustrial: { aco: FUMACA_SO, tijolo: FUMACA_SO, deLatao: FUMACA_SO },
  dinamoGigante: { girando: GIRO_SO },
  destiladorIndustrial: { fervendo: VAPOR_SO },
  respiroBlindado: { soltandoGas: { vapor: { nome: 'Gás', barra: 'Força do gás', pintado: true } }, soltandoVapor: VAPOR_SO },
  colunaDeDescarga: { ativa: { faisca: { nome: 'Descarga', barra: 'Força da descarga', ilumina: true, pintado: true } } },
  // ---------- a casa de máquinas ----------
  caldeiraDeFornalha: { acesa: CALDEIRA_ACESA, gasta: CALDEIRA_ACESA, rachada: VAPOR_SO },
  motorAVapor: { girando: GIRA_E_SOLTA_VAPOR, gasto: GIRA_E_SOLTA_VAPOR },
  turbinaAVapor: { girando: GIRA_E_SOLTA_VAPOR, gasta: GIRA_E_SOLTA_VAPOR },
  geradorDeCobre: { girando: GIRO_SO, gasto: GIRO_SO },
  compressorDeAr: { ligado: GIRO_SO, gasto: GIRO_SO, furado: VAPOR_SO },
  prensaAVapor: { girando: GIRA_E_SOLTA_VAPOR, gasta: GIRA_E_SOLTA_VAPOR },
  pistoesEmFila: { batendo: PISTOES, gastos: PISTOES },
  tanqueDeVapor: { furado: VAPOR_SO },
  torreDeResfriamento: { nova: VAPOR_SO, gasta: VAPOR_SO, deConcreto: VAPOR_SO },
  condensador: { novo: VAPOR_SO, gasto: VAPOR_SO },
  mesaDeComando: { ligada: MESA_ACESA, gasta: MESA_ACESA, deUsina: { janela: vidroAceso('Vidros acesos', ponto(54, -18, 24, 34), ponto(70, -18, 24, 34)) } },
  bobinaDeCobre: { ligada: NA_BOBINA, gasta: NA_BOBINA },
  paraRaios: { comGlobo: { faisca: faisca(ponto(0, 0, 20, 78)) } },
  holofoteGiratorio: { aceso: HOLOFOTE, gasto: HOLOFOTE },
  relogioDeEngrenagens: { andando: { giro: { nome: 'Andando' } }, gasto: { giro: { nome: 'Andando' } } },
  bancadaDeInventor: { emUso: LUMINARIA, arrumada: LUMINARIA },
  ventiladorDeChao: { girando: GIRO_SO, gasto: GIRO_SO },
  // ---------- os canos e as engrenagens ----------
  canoGrosso: { juntaVazando: VAPOR_SO },
  engrenagemDeParede: { media: GIRO_SO, pequena: GIRO_SO, grande: GIRO_SO, gigante: GIRO_SO, conjunto: GIRO_SO },
  // ---------- o céu ----------
  dirigivelDeGomos: quemVoa({ giro: HELICES, vapor: VAPOR, janela: lanternas(ponto(-366, 0, 40, 30), ponto(372, 0, 24, 40)), bandeira: TREMULA }, ponto(-58, -34, 46, 20), ponto(56, -10, 58, 14), ponto(-226, 26, 34, 40), ponto(10, 36, 38, 10)),
  dirigivelPequeno: quemVoa({ giro: HELICES, vapor: VAPOR, janela: lanternas(ponto(188, 0, 20, 15)), bandeira: TREMULA }, ponto(-36, -20, 28, 16), ponto(10, -14, 34, 16), ponto(-72, -34, 20, 14)),
  dirigivelDeCarga: quemVoa({ giro: HELICES, vapor: VAPOR, janela: lanternas(ponto(304, 0, 32, 30), ponto(-356, 0, 22, 16)), bandeira: TREMULA }, ponto(-100, 8, 60, 6), ponto(-52, 56, 46, 6), ponto(66, 124, 48, 16), ponto(-60, -116, 36, 18)),
  dirigivelDeGuerra: quemVoa({ giro: HELICES, vapor: VAPOR, janela: lanternas(ponto(-354, 26, 18, 18), ponto(-354, -26, 18, 18), ponto(352, 0, 22, 20)), bandeira: TREMULA }, ponto(-112, 0, 56, 18), ponto(-44, 22, 64, 18), ponto(-66, -30, 46, 18), ponto(300, 34, 38, 12)),
  balaoDeCesto: {
    ...quemVoa({ janela: lanternas(ponto(-111, 0, 26, 20)), bandeira: TREMULA }, ponto(-52, 14, 34, 8), ponto(-22, -20, 24, 6), ponto(98, 74, 24, 4)),
    // Amarrado na neve: só a lanterna.
    deExploracao: { janela: lanternas(ponto(-111, 0, 26, 20)) },
  },
  planadorAVapor: quemVoa({ giro: HELICES, vapor: VAPOR, janela: lanternas(ponto(78, 0, 18, 22)) }, ponto(-28, 4, 34, 14), ponto(4, 8, 22, 12), ponto(-66, 62, 22, 4)),
  heliceDeAeronave: { girando: GIRO_SO },
  motorDeAeronave: { ligado: GIRA_E_SOLTA_VAPOR, gasto: GIRA_E_SOLTA_VAPOR, avariado: FUMACA_SO },
  // ---------- as bases no céu ----------
  cupulaDeCobre: { media: noLanternim(1), pequena: noLanternim(0.6), grande: noLanternim(1.5), gasta: noLanternim(1) },
  predioRedondo: { baixo: NO_DOMO, comTorre: { janela: vidroAceso('Janelas acesas', ponto(32, 13.4, 34, 60), ponto(-32, -13.4, 34, 60)) }, gasto: NO_DOMO },
  campanario: { comSino: { giro: { nome: 'O sino toca', barra: 'Rapidez', semSentido: true }, janela: LUZ_DO_POCO }, gasto: { janela: LUZ_DO_POCO } },
  turbinaDeSustentacao: { aberta: GIRO_SO, comGrade: GIRO_SO },
  cascataDoCeu: { cortina: QUEDA, fios: QUEDA, comCalha: QUEDA, deLava: { ...QUEDA, agua: { nome: 'Lava', barra: 'Força do calor', ilumina: true } } },
  nuvemSolta: { branca: PASSA, daNoite: PASSA, carregada: PASSA, rente: PASSA },
  passarosLonge: { gaivotas: VOAM, escuros: VOAM, revoada: VOAM },
  // ---------- a Marinha de guerra ----------
  torreDeComando: { nova: GIRO_SO, comEmblema: GIRO_SO },
  // ---------- a base de transmissão por fora ----------
  torreFarol: { comEmblema: DO_FAROL, lisa: DO_FAROL, gasta: DO_FAROL, imagemSua: DO_FAROL },
  guaritaDePedra: { comTelhado: NA_GUARITA, comAmeias: NA_GUARITA, gasta: NA_GUARITA },
  antenaMastro: { comTravessas: NO_MASTRO(), comHastes: NO_MASTRO(), comPratos: NO_MASTRO(), torta: NO_MASTRO(44, -26) },
  geradorDeFora: { ligado: DO_GERADOR, antigo: DO_GERADOR },
  caixaDeForca: { queimada: { faisca: faisca(ponto(2, 12, 20, 12)) } },
  holofoteDeVigia: { noTripe: VARRE, comGrade: VARRE, gasto: VARRE, deBusca: { ...VARRE, janela: vidroAceso('Luz do holofote', ponto(0, 33, 38, 42, { noGiro: true })) } },
  heliceDeVento: { tresPas: GIRO_SO, seisPas: GIRO_SO, gasta: GIRO_SO },
  circuloDePouso: { comEmblema: NA_BEIRA, comH: NA_BEIRA, lisa: NA_BEIRA, gasta: naBeira(true), imagemSua: NA_BEIRA },
  canosDeParede: { vazando: VAPOR_SO },
  radiografia: { torax: DA_CHAPA, mao: DA_CHAPA, cranio: DA_CHAPA },
  // ---------- os pontos turísticos ----------
  rodaGigante: { deFerro: GIRO_SO, colorida: GIRO_SO },
  carrossel: { grande: GIRO_SO, doisAndares: GIRO_SO },
  montanhaRussa: { madeira: ANDA_NO_TRILHO, ferro: ANDA_NO_TRILHO },
  barcoQueBalanca: { dragao: VAI_E_VEM, listrado: VAI_E_VEM },
  fonteDancante: { redonda: JATOS, estrela: JATOS },
  // ---------- o vulcão ----------
  respiradouroVulcanico: { ativo: { fornalha: LAVA_DE_ANTES, ...FUMACA_DA_TERRA }, soFumaca: FUMACA_DA_TERRA },
  ponteDeCorrente: { emBrasa: { fornalha: { ...FORNALHA_DE_ANTES, nome: 'Brasa' } } },
  ossadaGigante: { emBrasa: { fornalha: lava('Brasa', ponto(-79, 10, 16, 12), ponto(-79, -10, 16, 12), ponto(-10, 2, 26, 8), ponto(41, 0, 20, 8)) } },
  geiserDeVapor: { vapor: VAPOR_SO, enxofre: VAPOR_SO },
  pocaDeLava: { viva: naPoca(9, -4), crosta: naPoca(-1, 6) },
  bombaVulcanica: { emBrasa: { fornalha: lava('Brasa', ponto(0, 2, 24, 20)) }, partida: { fornalha: lava('Brasa', ponto(3, 4, 24, 14)) } },
  colunaDeBasalto: { comBrasa: { fornalha: lava('Brasa na junta', ponto(-1, -6, 34, 24)) } },
  pedraEmCorda: { comBrasa: { fornalha: lava('Brasa', ponto(52, -13, 34, 6)) } },
  altarDeLava: { aceso: NO_ALTAR, rachado: NO_ALTAR },
  forjaDeLava: { acesa: naForja(-1), emBrasa: naForja(-12) },
  canalDeLava: { correndo: { fornalha: lava('Lava acesa', ponto(-70, 10, 30, 2), ponto(-12, 18, 30, 2), ponto(39, -12, 30, 2)), giro: NO_CANAL }, comComporta: { fornalha: lava('Lava acesa', ponto(-54, -12, 30, 2), ponto(-12, 18, 30, 2)), giro: NO_CANAL } },
  estatuaDePedraNegra: { olhosAcesos: { fornalha: lava('Olhos acesos', ponto(3.4, 0.4, 10, 62)) } },
  // ---------- o dieselpunk ----------
  chamineDeFabrica: { media: CHAMINE_FUMEGANDO, baixa: CHAMINE_FUMEGANDO, alta: CHAMINE_FUMEGANDO },
  turbogerador: { girando: { ...GIRA_E_SOLTA_VAPOR, janela: vidroAceso('Vidro aceso', ponto(48, -41, 14, 26)) }, gasto: GIRA_E_SOLTA_VAPOR },
  motorADiesel: { girando: { ...DO_DIESEL, janela: vidroAceso('Lâmpada do painel', ponto(-153, 21, 8, 26)) }, gasto: DO_DIESEL },
  esteiraDeCarga: { caixas: DA_ESTEIRA, carvao: DA_ESTEIRA, pecas: DA_ESTEIRA },
  prensaHidraulica: { batendo: DA_PRENSA, gasta: DA_PRENSA },
  fornoDeFundicao: { aceso: DO_FORNO, gasto: DO_FORNO },
  ponteRolante: { andando: DA_PONTE, comCarga: DA_PONTE },
  letreiroDeco: { aceso: DO_LETREIRO, gasto: DO_LETREIRO },
  sirene: { tocando: { giro: GIRA, janela: vidroAceso('Luz da sirene', ponto(16, 0, 26, 30, { noGiro: true })) } },
  relogioDePonto: { deAco: { giro: { nome: 'Andando' } }, deMadeira: { giro: { nome: 'Andando' } } },
  bombaDePetroleo: { bombeando: BOMBEIA, gasta: BOMBEIA },
  bombaDeGasolina: { nova: GLOBO_ACESO, gasta: GLOBO_ACESO },
  caminhaoAntigo: { deLona: DO_CAMINHAO, deCarga: DO_CAMINHAO, deTanque: DO_CAMINHAO },
  meiaLagarta: { aberta: DA_MEIA_LAGARTA, deLona: DA_MEIA_LAGARTA },
  tanqueDeGuerra: { medio: { giro: { nome: 'A torre procura', barra: 'Rapidez', semSentido: true }, janela: farois(113, 35) }, deDoisCanhoes: { giro: { nome: 'A torre procura', barra: 'Rapidez', semSentido: true } } },
  aviaoAHelice: { ligado: HELICES_NO_CHAO },
  torreDoRelogio: { pedra: DA_TORRE, tijolo: DA_TORRE, gasta: { janela: { ...luz('Mostrador aceso', ponto(0, 0, 58, 92)), nasceDesligado: true } } },
  piscinaDeTermas: { mosaico: DAS_TERMAS, redonda: DAS_TERMAS, dePedra: DAS_TERMAS },
  bichoDoZoologico: { leao: ANDA_NO_RECINTO, elefante: ANDA_NO_RECINTO, girafa: ANDA_NO_RECINTO, pinguins: ANDA_NO_RECINTO, tartaruga: ANDA_NO_RECINTO, aves: ANDA_NO_RECINTO },
  arcoDeLanternas: { redondas: NO_VENTO, compridas: NO_VENTO, estrelas: NO_VENTO },
  // ---------- o frostpunk ----------
  geradorCentral: { medio: doGerador(10, 11), baixo: doGerador(8, 8), alto: doGerador(12, 14) },
  torreDeCalor: { nova: DA_TORRE_DE_CALOR, gasta: DA_TORRE_DE_CALOR },
  tuboGigante: { vazando: VAPOR_SO },
  portaoDeEngrenagem: { fechado: LANTERNAS_FRIAS, aberto: LANTERNAS_FRIAS, congelado: LANTERNAS_FRIAS, arrombado: LANTERNAS_FRIAS },
  serrariaAVapor: { serrando: DA_SERRARIA, gasta: DA_SERRARIA },
  trenoAVapor: { novo: DO_TRENO, gasto: DO_TRENO },
  casaDeLata: { nova: DA_CASA_DE_LATA, gasta: DA_CASA_DE_LATA, soterrada: DA_CASA_DE_LATA },
  panelaoDoRefeitorio: { cheio: { fornalha: fornalha(ponto(-59, 0, 22, 28)), vapor: VAPOR } },
  sinoDeTurno: { tocando: SINO_QUE_BATE, gasto: SINO_QUE_BATE },
  automatoDeQuatroPatas: { andando: { giro: { nome: 'Anda no lugar', barra: 'Rapidez do passo', semSentido: true }, ...DO_AUTOMATO }, parado: DO_AUTOMATO },
  // ---------- as megaestruturas ----------
  rostoDoColosso: { inteiro: DO_COLOSSO },
  cidadeQueAnda: { deEsteiras: DA_CIDADE, dePernas: DA_CIDADE, queimada: { fumaca: FUMACA_PRETA } },
}
