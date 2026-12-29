/**
 * LUSTRE DE LANTERNAS visto de cima (29/12/2026): a roda de latão pendurada no teto por seis braços, com uma lanterna de vidro na ponta de
 * cada um e a corrente no meio.
 *
 * Acende pela luz do objeto (`lib/mobilia/luzesDosModernos.ts`), uma lâmpada por lanterna (`LANTERNAS_DO_LUSTRE`), e clareia o mapa em volta.
 * Material: nenhum. O caído mora em `versoes/lustreDeLanternasVersoes.ts`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { aro, DE_LATAO, LATAO, LATAO_FUNDO, porHaste, porLanterna } from './apoioDaTransmissao'
import { elipse, type Ponto } from './formas'

const RAIO = 42
export const Z_DO_LUSTRE = 74
/** O meio de cada lanterna, na régua do desenho. */
export const LANTERNAS_DO_LUSTRE: readonly Ponto[] = Array.from({ length: 6 }, (_nada, i): Ponto => [Math.cos((i / 6) * Math.PI * 2 + 0.26) * RAIO, Math.sin((i / 6) * Math.PI * 2 + 0.26) * RAIO])

interface DoLustre {
  readonly z: number
  /** Quais lanternas ainda estão inteiras; as outras perderam o vidro. */
  readonly inteiras?: readonly number[]
}

export function porLustre(o: Obra, { z, inteiras = [0, 1, 2, 3, 4, 5] }: DoLustre): void {
  o.bloco(aro(0, 0, RAIO + 2, 4.4), z, z + 3.4, DE_LATAO, 1, { camada: 3, bisel: 1.6, contorno: 0.46 })
  o.bloco(aro(0, 0, 22, 2.4), z + 1, z + 3.6, DE_LATAO, 2, { camada: 3, bisel: 1, contorno: 0.44 })
  for (const [i, [x, y]] of LANTERNAS_DO_LUSTRE.entries()) {
    porHaste(o, [x * 0.14, y * 0.14], [x * 0.86, y * 0.86], 1.7, z + 2, 6 + i, LATAO, 4)
    if (inteiras.includes(i)) porLanterna(o, x, y, 10.6, z, 14 + i * 5, { camada: 5 })
    else porLanterna(o, x, y, 10.6, z, 14 + i * 5, { camada: 5, vidro: [0x7a, 0x74, 0x66], metal: LATAO_FUNDO })
  }
  o.bloco(elipse(0, 0, 8.4, 8.4), z + 2, z + 8, DE_LATAO, 50, { camada: 6, bisel: 2.6, contorno: 0.46 })
  o.bloco(elipse(0, 0, 3, 3), z + 8, z + 13, LATAO_FUNDO, 52, { camada: 7, bisel: 1.2, contorno: 0.44 })
}

export const montarLustreDeLanternas = naPegada(2, 2, (o) => {
  o.sombra(aro(0, 0, RAIO + 2, 5), Z_DO_LUSTRE, 0.16, true)
  for (const [x, y] of LANTERNAS_DO_LUSTRE) o.sombra(elipse(x, y, 10, 10), Z_DO_LUSTRE, 0.16, true)
  porLustre(o, { z: Z_DO_LUSTRE })
})
