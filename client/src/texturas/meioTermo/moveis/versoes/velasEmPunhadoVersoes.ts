/**
 * As VERSÕES das velas em punhado (22/12/2026, família "Fogo e vela" do item 16 do goal): a 1ª, as três, é o desenho de
 * `../velasEmPunhado.ts`. As outras: SEIS, amontoadas em volta de uma vela grossa; DOZE, numa poça larga, com duas que já
 * queimaram até o fim; a FILEIRA, para o pé da parede e a beira do altar, que ganha velas quando o mestre a estica; e as
 * APAGADAS, de cera fria e cinzenta, com o pavio torto, uma vela tombada e uma que virou poça.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import type { Cena } from '../motor'
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import { CERA_DE_ABELHA, derramada, ESCURO_DA_CERA, fioDoPavio, pocaDeCera, toco, velaDeitada, type Vela } from '../apoioDoFogoEVela'
import { bolha } from '../fossoDeArena'
import { PEGADA_DAS_VELAS, punhado, type Punhado } from '../velasEmPunhado'
import type { VersoesDesenhadas } from '.'

const SEIS: Punhado = {
  velas: [
    { x: -0.6, y: -1.2, r: 5, alta: 11, escorre: 1.9, derretida: 0.5 },
    { x: -8.2, y: -3.2, r: 3.3, alta: 6, escorre: 3, cera: CERA_DE_ABELHA },
    { x: 7.6, y: -4.6, r: 3.5, alta: 7.4, escorre: -0.5 },
    { x: 8.4, y: 3.6, r: 3.1, alta: 4.2, escorre: 0.5, derretida: 0.7, cera: CERA_DE_ABELHA },
    { x: -6.6, y: 5, r: 3.7, alta: 5, escorre: 2.4, derretida: 0.7 },
    { x: 1.9, y: 7.4, r: 3, alta: 2.6, escorre: 1.3, derretida: 0.9 },
  ],
  pingos: [[-10.6, 8.4, 1], [8.4, 8.8, 1.2], [-3, -8, 1.3]],
  sobra: 1.1,
  clarao: [0, -0.5, 24, 22, 0.64],
  sem: 8300,
}

const DOZE: Punhado = {
  velas: [
    { x: -6, y: -4, r: 3.4, alta: 9, escorre: 3.5, derretida: 0.5 },
    { x: 0.5, y: -5.8, r: 2.7, alta: 6, escorre: -1.6, cera: CERA_DE_ABELHA },
    { x: 6.5, y: -4.1, r: 3.1, alta: 10, escorre: -0.7 },
    { x: 9.4, y: 1.1, r: 2.4, alta: 3.4, escorre: 0.1, derretida: 0.8 },
    { x: -9.3, y: 1.1, r: 2.5, alta: 4, escorre: 2.9, cera: CERA_DE_ABELHA },
    { x: -3, y: 0.7, r: 3.6, alta: 8, escorre: 2.3, derretida: 0.6 },
    { x: 3.7, y: 0.7, r: 2.8, alta: 5, escorre: 0.9 },
    { x: -6.9, y: 5.8, r: 2.7, alta: 3, escorre: 2.5, derretida: 0.8 },
    { x: -0.8, y: 6.2, r: 3, alta: 6, escorre: 1.7, cera: CERA_DE_ABELHA },
    { x: 5, y: 5.6, r: 2.6, alta: 2.4, escorre: 0.8, derretida: 1, gasta: true },
    { x: 9, y: 6.1, r: 2.2, alta: 1.8, escorre: 0.5, derretida: 0.9 },
    { x: 2.4, y: 8.2, r: 2, alta: 1.4, escorre: 1.4, derretida: 1, gasta: true },
  ],
  pingos: [[-10.4, 6.3, 1.1], [-4.2, 8.6, 1.4], [-1.3, 9.4, 0.7]],
  sobra: 1.2,
  clarao: [0, -0.4, 26, 24, 0.68],
  sem: 8400,
}

/** A fileira: o passo entre duas velas (px) e o teto delas, para a fila esticada de ponta a ponta da sala não pesar. */
const PASSO_DA_FILEIRA = 5.4
const VELAS_NO_MAXIMO = 22

function fileira(largura: number): Punhado {
  const n = Math.max(4, Math.min(VELAS_NO_MAXIMO, Math.round((largura - 1.6) / PASSO_DA_FILEIRA)))
  const passo = (largura - 8.8) / (n - 1)
  const velas = Array.from({ length: n }, (_, i): Vela => ({
    x: (i - (n - 1) / 2) * passo,
    y: (hash(i, 1, 8501) - 0.5) * 3.4 + 1,
    r: 2.3 + 0.9 * hash(i, 2, 8501),
    alta: 2.4 + 8 * hash(i, 3, 8501),
    escorre: Math.PI / 2 + (hash(i, 4, 8501) - 0.5) * 1.5,
    derretida: hash(i, 5, 8501),
    cera: hash(i, 6, 8501) > 0.6 ? CERA_DE_ABELHA : undefined,
  }))
  return { velas, pingos: [], sobra: 1.2, clarao: [0, -0.5, largura * 0.5 + 9, 15, 0.6], sem: 8500 }
}

/** A cera fria: sem a luz da chama ela fica mais cinzenta, e a poça também. */
const CERA_FRIA: Rgb = [0xd8, 0xcc, 0xae]
const CERA_FRIA_DE_ABELHA: Rgb = [0xd0, 0xbd, 0x92]
const POCA_FRIA: Rgb = [0xb6, 0xa6, 0x7e]

const APAGADAS: readonly Vela[] = [
  { x: -6, y: -3.8, r: 4.7, alta: 7, escorre: 2.2, derretida: 0.6, cera: CERA_FRIA },
  { x: 8.6, y: 0.8, r: 3.4, alta: 2.4, escorre: 0.9, derretida: 1, cera: CERA_FRIA },
  { x: 2.2, y: -6.4, r: 3.2, alta: 9, escorre: -0.9, cera: CERA_FRIA_DE_ABELHA },
]
/** A que queimou até o fim: só a casca rasa no meio da poça e o pavio caído. */
const NO_FIM = [-7.6, 6.6] as const

function apagadas(c: ContextoDoMovel, cena: Cena): void {
  derramada(c, cena, pocaDeCera(APAGADAS, 1.2, [[...NO_FIM, 3.6], [-3.8, 8.6, 1.7], [-10.6, 3.4, 1.4], [1.6, 0.4, 1.7], [4.6, 3.4, 1.2], [11, 6.6, 1.2]], 8600), 8601, POCA_FRIA)
  cena.partes.push(c.peca(bolha(...NO_FIM, 2.7, 2.4, 8602, 0.16), liso(CERA_FRIA), { tabua: 0, bisel: 0.6, contorno: 0.1, tom: 0.94, semente: 8602, projeta: { dist: 0.6, forca: 0.24, suave: 0.6 } }))
  fioDoPavio(c, cena, ...NO_FIM, 0.4, 2, 8603)
  APAGADAS.forEach((v, i) => toco(c, cena, v, { acesa: false }, 8610 + i * 10))
  velaDeitada(c, cena, { x: -2, y: 7.4, ang: -0.16, longa: 9.8, r: 2.4, cera: CERA_FRIA }, 8650)
}

export const versoesDasVelasEmPunhado: VersoesDesenhadas = {
  seis(c, cena) {
    cena.corDoPiso = ESCURO_DA_CERA
    noTamanho(c, cena, PEGADA_DAS_VELAS, (alvo) => punhado(c, alvo, SEIS, c.variante !== 1))
  },
  doze(c, cena) {
    cena.corDoPiso = ESCURO_DA_CERA
    noTamanho(c, cena, PEGADA_DAS_VELAS, (alvo) => punhado(c, alvo, DOZE, c.variante !== 1))
  },
  fileira(c, cena) {
    cena.corDoPiso = ESCURO_DA_CERA
    // Esticada só no comprido, ela ganha velas; nos dois lados, cresce por igual.
    const k = Math.min(c.w / PEGADA_DAS_VELAS[0], c.h / PEGADA_DAS_VELAS[1])
    noTamanho(c, cena, PEGADA_DAS_VELAS, (alvo) => punhado(c, alvo, fileira(c.w / k), c.variante !== 1))
  },
  apagadas(c, cena) {
    cena.corDoPiso = ESCURO_DA_CERA
    noTamanho(c, cena, PEGADA_DAS_VELAS, (alvo) => apagadas(c, alvo))
  },
}
