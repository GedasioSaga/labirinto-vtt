/**
 * O NÍVEL DA MÚSICA (22/12/2026, item 12): o quanto o som ao vivo desta página está batendo, para a luz que segue a música.
 * Cada página mede o que ELA toca: o mestre a música dele, a jogadora a que chegou nela. Nada disso vai pela rede.
 *
 * O medidor pendura um `AnalyserNode` na saída dos sons ao vivo, sem ligá-lo a lugar nenhum: o som sai igual. O YouTube
 * toca num quadro de outro site, que o navegador não deixa medir.
 */
import { MARGEM_DA_BATIDA_MS } from '../../regras/luz/compasso'
import { obterSaidaAoVivoDoNavegador } from './contexto'

/** Cerca de 43 ms de som: menos que o passo do desenho da luz, então nenhuma batida cai entre duas leituras. */
export const AMOSTRAS_POR_LEITURA = 2048

/** Abaixo disto não há som. */
const SURDO = 0.0008
/** Depois deste tempo calado, não há o que seguir. */
const CALADO_MS = 1500
/** O volume da música é aprendido: o teto e o piso das batidas voltam devagar para perto do som de agora. */
const ESQUECE_O_TETO_MS = 4000
const ESQUECE_O_PISO_MS = 5000
/** Música sem batida (um coro parado) não vira pisca-pisca: a faixa medida nunca é menor que isto do teto. */
const FAIXA_MINIMA = 0.4
/** Clareia quase na hora e apaga devagar: é o que o olho lê como batida. */
const CLAREIA_MS = 20
const APAGA_MS = 130
/** O bumbo manda mais que o prato: o quanto do som abaixo de `GRAVE_HZ` conta. */
const GRAVE_HZ = 160
const PESO_DO_GRAVE = 0.7
/** Uma subida maior que esta conta como batida nova. */
const SUBIDA_QUE_CONTA = 0.12

function forcaDoSom(amostras: Float32Array, taxa: number): number {
  const passo = 1 - Math.exp((-2 * Math.PI * GRAVE_HZ) / taxa)
  let grave = 0
  let somaDoGrave = 0
  let soma = 0
  for (const amostra of amostras) {
    grave += (amostra - grave) * passo
    somaDoGrave += grave * grave
    soma += amostra * amostra
  }
  return PESO_DO_GRAVE * Math.sqrt(somaDoGrave / amostras.length) + (1 - PESO_DO_GRAVE) * Math.sqrt(soma / amostras.length)
}

const chega = (passouMs: number, em: number): number => 1 - Math.exp(-passouMs / em)

/**
 * Segue as batidas de um som: devolve o nível de 0 a 1 a cada leitura, ou `null` no silêncio. Pura de relógio: quem chama
 * diz a hora. O volume não importa: a música baixinha bate igual à alta.
 *
 * SEGURANÇA DOS OLHOS: entre uma batida e a próxima que ela mostra passam `MARGEM_DA_BATIDA_MS`; numa música mais rápida
 * que isso, a luz pula batidas em vez de piscar.
 */
export function criarSeguidorDoSom(taxa: number): (amostras: Float32Array, agoraMs: number) => number | null {
  let antes: number | null = null
  let teto = 0
  let piso = 0
  let nivel = 0
  let ouviuEm = 0
  let subiuEm = -Infinity
  let subindo = false
  return (amostras, agoraMs) => {
    const som = forcaDoSom(amostras, taxa)
    const passou = antes === null ? 0 : Math.min(250, Math.max(0, agoraMs - antes))
    if (som > SURDO) ouviuEm = agoraMs
    if (antes === null || agoraMs - ouviuEm > CALADO_MS) {
      antes = som > SURDO ? agoraMs : null
      teto = som
      piso = som
      nivel = 0
      return antes === null ? null : 0
    }
    antes = agoraMs
    teto = Math.max(som, teto - (teto - som) * chega(passou, ESQUECE_O_TETO_MS))
    piso = Math.min(som, piso + (som - piso) * chega(passou, ESQUECE_O_PISO_MS))
    const alvo = Math.min(1, Math.max(0, (som - piso) / Math.max(teto - piso, FAIXA_MINIMA * teto, SURDO)))
    const novaBatida = !subindo && alvo - nivel > SUBIDA_QUE_CONTA
    if (novaBatida && agoraMs - subiuEm >= MARGEM_DA_BATIDA_MS) {
      subindo = true
      subiuEm = agoraMs
    }
    if (alvo <= nivel) subindo = false
    if (alvo > nivel && (subindo || !novaBatida)) nivel += (alvo - nivel) * chega(passou, CLAREIA_MS)
    else nivel -= (nivel - Math.min(alvo, nivel)) * chega(passou, APAGA_MS)
    // Batida que veio cedo demais: a luz segue apagando, como se ela não tivesse tocado.
    if (novaBatida && !subindo) nivel *= 1 - chega(passou, APAGA_MS)
    return nivel
  }
}

interface Medidor {
  no: AnalyserNode
  amostras: Float32Array<ArrayBuffer>
  seguir: (amostras: Float32Array, agoraMs: number) => number | null
  leuEm: number
  nivel: number | null
}

let medidor: Medidor | null = null

/** O medidor só nasce quando uma luz pergunta, e depois do primeiro toque na página (antes dele não há som). */
function medidorDaPagina(): Medidor | null {
  if (medidor !== null) return medidor
  const saida = obterSaidaAoVivoDoNavegador()
  if (saida === null) return null
  const no = saida.ctx.createAnalyser()
  no.fftSize = AMOSTRAS_POR_LEITURA
  saida.aoVivo.connect(no)
  medidor = { no, amostras: new Float32Array(AMOSTRAS_POR_LEITURA), seguir: criarSeguidorDoSom(saida.ctx.sampleRate), leuEm: -Infinity, nivel: null }
  return medidor
}

/** Dois desenhos no mesmo quadro leem o mesmo nível. */
const MESMO_QUADRO_MS = 12

/** De 0 a 1. `null` = não dá para medir (sem toque na página ainda, silêncio, YouTube). */
export function nivelDaMusicaAgora(): number | null {
  const m = medidorDaPagina()
  if (m === null) return null
  const agora = performance.now()
  if (agora - m.leuEm < MESMO_QUADRO_MS) return m.nivel
  m.leuEm = agora
  m.no.getFloatTimeDomainData(m.amostras)
  m.nivel = m.seguir(m.amostras, agora)
  return m.nivel
}
