/**
 * A PEÇA QUE SE MEXE (26/12/2026): enquanto alguém mira ou acabou de atirar, a peça do mapa gira para a mira, recua e
 * volta. A conta é do palco do canhão (`components/canhao/PalcoDoCanhao.tsx`); quem desenha é o Pixi de cada tela
 * (`player/estatuasDeslizando.ts` e `pixi/drawProps.ts`). Aqui só passa a pose, por id da peça. Nada disto é gravado no
 * mapa nem vai ao fio: parou, a peça volta ao desenho de sempre.
 */
import type { Prop } from '../../types/map'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'

export interface PoseDaPeca {
  /** Quanto o desenho dela gira, em radianos: o que passa do `quarto`. */
  readonly giro: number
  /** Os quartos de volta que a arte é repintada virada, em graus: a peça de volta inteira não fica de ponta-cabeça na vista 3/4. */
  readonly quarto: number
  /** O recuo, em px do mundo. */
  readonly dx: number
  readonly dy: number
  /** O desenho recuado (tubo para trás, culatra aberta), quando a peça tem. */
  readonly recuada: boolean
}

type Ouvinte = (id: string, pose: PoseDaPeca | null, mudouALista: boolean) => void

/** Passa disto além do quarto de volta, em graus, e a arte vira para o próximo: com folga, para não piscar na beira. */
const TROCA_DE_QUARTO_GRAUS = 52
const EM_GRAUS = 180 / Math.PI

const poses = new Map<string, PoseDaPeca>()
const ouvintes = new Set<Ouvinte>()

export const poseDaPeca = (id: string): PoseDaPeca | undefined => poses.get(id)
export const temPecaViva = (): boolean => poses.size > 0
/** O que obriga a repintar a arte, para a chave do redesenho: quem está vivo, em que quarto de volta e se recuado. */
export const assinaturaDasPoses = (): string => [...poses].map(([id, p]) => `${id}:${p.quarto}:${p.recuada}`).join()

/** `null` = parou. `mudouALista` diz a quem desenha que a peça entrou ou saiu do desenho de todos. */
export function porPose(id: string, nova: Omit<PoseDaPeca, 'quarto'> | null): void {
  const antes = poses.get(id)
  const pose = nova === null ? null : emQuartos(nova, antes?.quarto ?? 0)
  if (pose === null) {
    if (antes === undefined) return
    poses.delete(id)
  } else poses.set(id, pose)
  const mudou = pose === null || antes === undefined || antes.recuada !== pose.recuada || antes.quarto !== pose.quarto
  for (const ouvir of [...ouvintes]) ouvir(id, pose, mudou)
}

/** `nova.giro` é a volta inteira; sai o quarto de volta da arte e o resto do nó. */
function emQuartos(nova: Omit<PoseDaPeca, 'quarto'>, antes: number): PoseDaPeca {
  const graus = nova.giro * EM_GRAUS
  const resto = Math.atan2(Math.sin((graus - antes) / EM_GRAUS), Math.cos((graus - antes) / EM_GRAUS)) * EM_GRAUS
  const quarto = Math.abs(resto) > TROCA_DE_QUARTO_GRAUS ? (antes + Math.sign(resto) * 90 + 360) % 360 : antes
  const giro = (graus - quarto) / EM_GRAUS
  return { ...nova, quarto, giro: Math.atan2(Math.sin(giro), Math.cos(giro)) }
}

export function assinarPoses(ouvir: Ouvinte): () => void {
  ouvintes.add(ouvir)
  return () => ouvintes.delete(ouvir)
}

/** O desenho recuado de cada peça que tem um (`lib/mobilia/versoes.ts`). */
const VERSAO_RECUADA: Readonly<Record<string, string>> = {
  canhaoDeMuralha: 'recuado',
  canhaoColossal: 'culatraAberta',
  canhaoDeCasamata: 'recolhido',
}

/** A peça como ela é desenhada agora: a arte no quarto de volta da pose e, recuada, o desenho recuado quando ela tem um. */
export function propDaPose(p: Prop, pose: PoseDaPeca | undefined): Prop {
  if (pose === undefined) return p
  const virada = pose.quarto === 0 ? p : { ...p, rotation: ((p.rotation ?? 0) + pose.quarto) % 360 }
  return pose.recuada ? comArteRecuada(virada) : virada
}

function comArteRecuada(p: Prop): Prop {
  const versao = p.mobilia === undefined ? undefined : VERSAO_RECUADA[p.mobilia]
  return versao === undefined || p.mobiliaVersao !== undefined ? p : { ...p, mobiliaVersao: versao }
}

/** Só estes modelos abrem a peça no disparo; nos outros a arte recuada nem é pedida. */
export const temArteRecuada = (modelo: ModeloDoCanhao): boolean => modelo === 'muralha' || modelo === 'gigante'
