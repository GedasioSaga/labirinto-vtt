import { ROTULO_MOBILIA } from '../../lib/doMobilia/catalogo'
import type { MapData, Prop, TipoMobilia } from '../../types/map'

/*
 * OS LEITOS (População usa os cômodos, 26/12/2026): a tabela ÚNICA de quantos dormem em cada cama e para que lado fica a
 * cabeça de quem dorme. "Esta casa dorme N" soma daqui, e o arranjo do quarto (`interior/planta/camasDoQuarto.ts`) lê a
 * mesma conta. O berço não entra: é de bebê, e o morador é gente grande (DECISÃO DO CLAUDE).
 */

/** O lado do móvel, sem giro, em que fica o travesseiro: em cima (as camas em pé) ou à esquerda (as desenhadas deitadas). */
type LadoDaCabeca = 'cima' | 'esquerda'

interface Leitos {
  readonly vagas: 1 | 2
  /** As duas vagas são lado a lado (casal) ou uma em cima da outra (beliche). */
  readonly juntas?: 'ladoALado' | 'empilhadas'
  readonly cabeca: LadoDaCabeca
}

const DE_UM: Leitos = { vagas: 1, cabeca: 'cima' }

const LEITOS: Readonly<Partial<Record<TipoMobilia, Leitos>>> = {
  camaDeCasal: { vagas: 2, juntas: 'ladoALado', cabeca: 'cima' },
  camaDeDossel: { vagas: 2, juntas: 'ladoALado', cabeca: 'cima' },
  camaBox: { vagas: 2, juntas: 'ladoALado', cabeca: 'cima' },
  beliche: { vagas: 2, juntas: 'empilhadas', cabeca: 'cima' },
  catre: DE_UM,
  catreDesarrumado: DE_UM,
  camaDeCaixotes: DE_UM,
  camaDeTrapos: DE_UM,
  camaDesfeita: DE_UM,
  esteiraDePalha: DE_UM,
  camaArmario: DE_UM,
  leitoHospitalar: DE_UM,
  sacoDeDormir: DE_UM,
  catreDeFerro: { vagas: 1, cabeca: 'esquerda' },
  redeDeDormir: { vagas: 1, cabeca: 'esquerda' },
}

/** Quantos dormem no móvel; 0 = não é cama. De casal conta 2, beliche conta 2. */
export function leitosDoMovel(tipo: TipoMobilia | undefined): number {
  return tipo === undefined ? 0 : (LEITOS[tipo]?.vagas ?? 0)
}

/** Um lugar de dormir: uma vaga de uma cama do mapa. */
export interface Leito {
  /** `<id do objeto>#<n>`: única no mapa. */
  readonly chave: string
  readonly propId: string
  readonly tipo: TipoMobilia
  readonly piso: number
  /** O peito de quem dorme (o ponto do boneco), com a cabeça no travesseiro, em px de mundo. */
  readonly x: number
  readonly y: number
  /** Para onde a cabeça aponta, em radianos (0 = leste, o y cresce para baixo). */
  readonly cabeca: number
  /** A 2ª vaga da cama de casal: só entra depois de todas as outras ("ninguém divide sem querer"). */
  readonly dividida: boolean
}

const QUARTO_DE_VOLTA = Math.PI / 2

/** As vagas de uma cama; `[]` se o móvel não é cama. Quem dorme no beliche dorme no mesmo ponto: um em cima, um embaixo. */
export function leitosDaCama(prop: Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'piso'>): Leito[] {
  const tipo = prop.mobilia
  const dele = tipo === undefined ? undefined : LEITOS[tipo]
  if (tipo === undefined || dele === undefined) return []
  const giro = ((prop.rotation ?? 0) * Math.PI) / 180
  const cabeca = giro + (dele.cabeca === 'cima' ? -QUARTO_DE_VOLTA : Math.PI)
  // Do meio da cama para a cabeceira: na cama de 2 casas, a cabeça fica a uma mão do fim dela.
  const subida = (dele.cabeca === 'cima' ? prop.height : prop.width) * 0.23
  const [centroX, centroY] = [prop.x + Math.cos(cabeca) * subida, prop.y + Math.sin(cabeca) * subida]
  const leitos: Leito[] = []
  for (let n = 0; n < dele.vagas; n += 1) {
    // Lado a lado: cada um no meio da sua metade da largura, contando no referencial da cama.
    const lado = dele.juntas === 'ladoALado' ? (n === 0 ? -1 : 1) * prop.width * 0.23 : 0
    leitos.push({
      chave: `${prop.id}#${n}`,
      propId: prop.id,
      tipo,
      piso: prop.piso ?? 0,
      x: centroX + Math.cos(giro) * lado,
      y: centroY + Math.sin(giro) * lado,
      cabeca,
      dividida: n === 1 && dele.juntas === 'ladoALado',
    })
  }
  return leitos
}

/** As camas do mapa: os objetos em que alguém dorme. O escondido pelo mestre não conta (não está na cena). */
export function camasDoMapa(map: Pick<MapData, 'props'>): Prop[] {
  return map.props.filter((p) => leitosDoMovel(p.mobilia) > 0 && p.hidden !== true)
}

/** "cama de casal", "beliche": o nome do móvel no meio da frase. */
export function nomeDaCama(tipo: TipoMobilia): string {
  const rotulo = ROTULO_MOBILIA[tipo]
  return rotulo.charAt(0).toLowerCase() + rotulo.slice(1)
}
