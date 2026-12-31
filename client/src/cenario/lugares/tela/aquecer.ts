/**
 * A PLACA PRONTA ANTES DA HORA. Abrir a placa de vídeo pela primeira vez e compilar o que quase toda animação usa prende a página por até 0,8 s.
 * Isso acontece aqui, numa folga, numa tela que não aparece; a revelação usa essa mesma tela. Roda em toda página, tenha ou não pino com animação:
 * se só rodasse por causa de um pino, o preparo contaria que ele existe.
 */
import { OPCOES_DE_FABRICA } from '../dados'
import { ESTILOS } from '../estilos/indice'
import { encenar } from '../motor/encenar'
import { motorDe, respiro } from '../motor/motor'
import type { Passo } from '../motor/tipos'

const TONS = { sombra: [0.1, 0.1, 0.1], luz: [0.8, 0.8, 0.8], vivo: [0.6, 0.5, 0.4], brilho: 0.5 }
const INSTANTES = [0.05, 0.35, 0.65, 1]
/** Um desenho que aparece em tantas das catorze vale ficar pronto; os outros compilam ao lado quando a animação deles é escolhida. */
const COMUM_A_PARTIR_DE = 4

let tela: HTMLCanvasElement | null = null
let emUso = false
let aquecendo: Promise<void> | null = null
let comuns: ReadonlySet<string> = new Set()

const chaveDe = ({ p, s }: Passo): string => (s ? `${p}+` : p)

async function preparar(): Promise<void> {
  const nova = document.createElement('canvas')
  nova.width = 2
  nova.height = 2
  const motor = motorDe(nova)
  if (motor === null) return
  motor.segura()
  tela = nova
  const vezes = new Map<string, { quantas: number; passo: Passo }>()
  for (const estilo of ESTILOS) {
    const cena = encenar(estilo, { W: 320, H: 180, proporcao: 1.6, tons: TONS, opcoes: { ...OPCOES_DE_FABRICA, nome: 'Lugar' } })
    const passos = [...cena.assados, ...INSTANTES.flatMap((u) => cena.quadro(u * cena.duracaoS).passos)]
    for (const [chave, passo] of new Map(passos.map((um) => [chaveDe(um), um]))) vezes.set(chave, { quantas: (vezes.get(chave)?.quantas ?? 0) + 1, passo })
    await respiro()
  }
  const usados = [...vezes].filter(([, { quantas }]) => quantas >= COMUM_A_PARTIR_DE)
  comuns = new Set(usados.map(([chave]) => chave))
  // Um por vez, com um quadro de folga entre eles: juntos, a placa seguraria o mapa que está por baixo.
  for (const [, { passo }] of usados) {
    await motor.preparar([passo])
    await respiro()
  }
}

/** Pode ser chamada à vontade: só a primeira trabalha. Sem placa de vídeo, ou se ela recusar um desenho, nada fica pronto e nada quebra. */
export function aquecerLugares(): Promise<void> {
  aquecendo ??= preparar().catch(() => undefined)
  return aquecendo
}

/** A tela já pronta, ou uma nova quando a pronta está em uso ou perdeu a placa. */
export function pegarTela(): HTMLCanvasElement {
  if (tela !== null && !emUso && motorDe(tela) !== null) {
    emUso = true
    return tela
  }
  return document.createElement('canvas')
}

/** Devolve a tela: fica só o que é comum a quase todas, num ponto de tamanho. */
export function devolverTela(canvas: HTMLCanvasElement): void {
  canvas.remove()
  canvas.removeAttribute('style')
  if (canvas !== tela) return
  emUso = false
  motorDe(canvas)?.soFica(comuns)
  canvas.width = 2
  canvas.height = 2
}
