/**
 * OS LAÇOS DA VIAGEM (27/12/2026): o que se ouve dentro do veículo que anda, um por jeito de fundo. Feitos por conta, sem
 * arquivo; puros e sempre iguais (semente fixa), então o mestre e as jogadoras ouvem o mesmo e a prova mede a onda sem placa
 * de som. As ferramentas são as dos sons dos objetos (`sonsDosObjetos/prontos.ts`): nenhum laço estala na emenda.
 *
 * Cada laço sai em camadas, com uma pausa entre elas: quem toca faz uma por tarefa, e a tela não para.
 */
import type { FamiliaDoFundo } from '../../../regras/fundoDaCena'
import { afinar, filtrar, pingar, ruido, somar, sorteioDe, type Oficina, type TipoDeFiltro } from '../sonsDosObjetos/prontos'

/** Basta para o que se ouve aqui (nada passa de 6 kHz) e custa metade das contas. */
export const TAXA_DOS_LACOS = 24_000
/** O volume médio de todos: trocar de fundo no meio da viagem não muda a altura. */
export const VOLUME_MEDIO_DA_VIAGEM = 0.1

const VOLTA = 2 * Math.PI
const SEGUNDOS: Readonly<Record<FamiliaDoFundo, number>> = { agua: 9, trilhos: 8, tunel: 8, terra: 6, ar: 8 }
const SEMENTE: Readonly<Record<FamiliaDoFundo, number>> = { agua: 2712, trilhos: 2713, tunel: 2713, terra: 2715, ar: 2716 }

type EmCamadas = Generator<void, Float32Array>
type Filtro = readonly [tipo: TipoDeFiltro, hz: number, q: number]

/** Leva o volume médio da onda para `alvo`, no lugar. */
export function nivelar(onda: Float32Array, alvo: number): Float32Array {
  let soma = 0
  for (const v of onda) soma += v * v
  const ganho = alvo / (Math.sqrt(soma / onda.length) || 1)
  for (let i = 0; i < onda.length; i += 1) onda[i] *= ganho
  return onda
}

/** Chiado filtrado, já no volume médio pedido. */
export const sopro = (oficina: Oficina, filtros: readonly Filtro[], volume: number): Float32Array =>
  nivelar(filtros.reduce((onda, [tipo, hz, q]) => filtrar(onda, oficina.taxa, tipo, hz, q), ruido(oficina)), volume)

/** Uma onda lenta que fecha `voltas` inteiras no laço. */
const lenta = (i: number, total: number, voltas: number, fase = 0): number => Math.sin((VOLTA * voltas * i) / total + fase)

/** Mistura `camada` em `onda`, com o volume de cada instante. */
export function misturar(onda: Float32Array, camada: Float32Array, volume: (i: number) => number): void {
  for (let i = 0; i < onda.length; i += 1) onda[i] += camada[i] * volume(i)
}

/** Tons graves de motor, com o ar da casa de máquinas, batendo devagar. */
export function motor(oficina: Oficina, tons: readonly (readonly [hz: number, forca: number, fase: number])[], ar: number, batidas: number, volume: number): Float32Array {
  const { total, taxa, segundos } = oficina
  const onda = sopro(oficina, [['grave', ar, 0.8]], 0.35)
  for (const [hz, forca, fase] of tons) {
    const w = VOLTA * afinar(hz, segundos)
    somar(onda, taxa, (t) => forca * Math.sin(w * t + fase))
  }
  for (let i = 0; i < total; i += 1) onda[i] *= 0.72 + 0.28 * lenta(i, total, batidas)
  return nivelar(onda, volume)
}

/** O MAR: três ondas compridas por laço com a espuma na crista, a água correndo no casco e o motor lá embaixo. */
function* agua(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = new Float32Array(total)
  const altura = (i: number) => 0.5 + 0.34 * lenta(i, total, 3) + 0.16 * lenta(i, total, 2, 1.1)
  misturar(onda, sopro(oficina, [['grave', 620, 0.6], ['agudo', 90, 0.7]], 0.2), (i) => 0.62 * (0.55 + 0.6 * altura(i)))
  yield
  misturar(onda, sopro(oficina, [['faixa', 2600, 0.5], ['grave', 5200, 0.7]], 0.075), (i) => 0.93 * altura(i) ** 2)
  yield
  const casco = sopro(oficina, [['faixa', 1150, 0.45], ['grave', 3800, 0.7]], 0.17)
  yield
  const mexe = sopro(oficina, [['grave', 5, 0.7]], 0.3)
  misturar(onda, casco, (i) => 0.5 * Math.min(1.5, Math.max(0.35, 0.85 + mexe[i])))
  yield
  misturar(onda, motor(oficina, [[46, 1, 0], [92, 0.5, 0.7], [138, 0.24, 1.9], [184, 0.13, 0.4], [276, 0.05, 2.2]], 210, 58, 0.17), () => 0.5)
  return onda
}

/** De quanto em quanto o trilho tem emenda, no rápido (s), e quando cada uma das quatro rodas do vagão bate nela. */
const ENTRE_EMENDAS_S = 1
const RODAS_S = [0, 0.083, 0.69, 0.773] as const
const FORCA_DA_RODA = [1, 0.8, 0.9, 0.72] as const
const TAC_S = 0.16

/** O TREM: o ronco da roda no trilho com um fio de aço, o ar morno do vagão e o tac-tac das emendas. */
function* trilhos(oficina: Oficina): EmCamadas {
  const { total, taxa, segundos } = oficina
  const onda = new Float32Array(total)
  const mexe = sopro(oficina, [['grave', 3, 0.7]], 0.16)
  const solto = (i: number) => Math.min(1.4, Math.max(0.6, 1 + mexe[i]))
  misturar(onda, sopro(oficina, [['grave', 240, 0.8], ['agudo', 42, 0.7]], 0.2), (i) => 0.9 * solto(i))
  yield
  misturar(onda, sopro(oficina, [['faixa', 820, 1.1], ['grave', 2400, 0.7]], 0.05), (i) => 0.9 * solto(i))
  yield
  misturar(onda, motor(oficina, [[60, 1, 0], [120, 0.35, 0.4], [180, 0.14, 1.2]], 420, 2, 0.12), () => 0.42)
  yield
  const pancada = filtrar(ruido(oficina), taxa, 'faixa', 540, 1.3)
  const metal = filtrar(ruido(oficina), taxa, 'faixa', 1750, 1.6)
  for (let emenda = 0; emenda < segundos / ENTRE_EMENDAS_S; emenda += 1) {
    RODAS_S.forEach((quando, roda) => {
      const desvio = Math.floor(oficina.sorteio() * total)
      const forca = 0.4 * FORCA_DA_RODA[roda]
      pingar(onda, taxa, emenda * ENTRE_EMENDAS_S + quando, TAC_S, (t) => {
        const i = (desvio + Math.round(t * taxa)) % total
        const cai = Math.min(1, t / 0.0025) * Math.exp(-t / 0.034) * Math.min(1, (TAC_S - t) / 0.012)
        return forca * cai * (2.4 * pancada[i] + 0.7 * metal[i] * Math.exp(-t / 0.012) + 0.62 * Math.sin(VOLTA * (92 - 160 * t) * t))
      })
    })
  }
  return onda
}

/** O TÚNEL: o mesmo trem, abafado, com a parede devolvendo o som. */
function* tunel(oficina: Oficina): EmCamadas {
  const { total, taxa } = oficina
  const deFora = yield* trilhos(oficina)
  yield
  const abafado = filtrar(filtrar(deFora, taxa, 'grave', 850, 0.7), taxa, 'faixa', 300, 0.35)
  const onda = new Float32Array(total)
  for (const [atraso, forca] of [[0, 1], [0.07, 0.45], [0.16, 0.28]] as const) {
    const passo = Math.round(atraso * taxa)
    for (let i = 0; i < total; i += 1) onda[i] += forca * abafado[(i - passo + total) % total]
  }
  return onda
}

/** NA TERRA: a carroça, a carruagem, o carro: só o motor baixo e o chão passando. */
function* terra(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = motor(oficina, [[38, 1, 0], [76, 0.6, 0.5], [114, 0.3, 1.4], [152, 0.12, 2.1]], 260, 33, 0.17)
  yield
  misturar(onda, sopro(oficina, [['grave', 520, 0.6], ['agudo', 80, 0.7]], 0.12), (i) => 0.85 + 0.22 * lenta(i, total, 5) + 0.12 * lenta(i, total, 8, 0.8))
  return onda
}

/** NO CÉU: o vento largo, que cresce e cede, e a turbina ao fundo. */
function* ar(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = new Float32Array(total)
  misturar(onda, sopro(oficina, [['faixa', 420, 0.5], ['grave', 1800, 0.7]], 0.2), (i) => 0.8 + 0.2 * lenta(i, total, 2) + 0.12 * lenta(i, total, 5, 0.9))
  yield
  misturar(onda, sopro(oficina, [['faixa', 1500, 0.8], ['grave', 3600, 0.7]], 0.04), (i) => (0.5 + 0.5 * lenta(i, total, 3, 1.7)) ** 2)
  yield
  misturar(onda, motor(oficina, [[104, 1, 0], [208, 0.42, 0.8], [312, 0.16, 1.9]], 190, 24, 0.1), () => 0.6)
  return onda
}

const FEITIO: Readonly<Record<FamiliaDoFundo, (oficina: Oficina) => EmCamadas>> = { agua, trilhos, tunel, terra, ar }

/** Faz o laço camada por camada: cada `next()` é uma, e o último devolve a onda pronta. */
export function* fazerLacoDaViagem(familia: FamiliaDoFundo, taxa: number): EmCamadas {
  const segundos = SEGUNDOS[familia]
  const onda = yield* FEITIO[familia]({ taxa, segundos, total: Math.round(taxa * segundos), sorteio: sorteioDe(SEMENTE[familia]) })
  return nivelar(onda, VOLUME_MEDIO_DA_VIAGEM)
}
