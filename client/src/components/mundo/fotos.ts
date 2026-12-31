import type { EstiloDoMundo } from '../../types/mapa/mundo'
import ilustrado from '../../mundo/fotos/estilo-ilustrado.webp'
import pergaminho from '../../mundo/fotos/estilo-pergaminho.webp'
import tematico from '../../mundo/fotos/estilo-tematico.webp'
import satelite from '../../mundo/fotos/estilo-satelite.webp'
import atlasDoEstilo from '../../mundo/fotos/estilo-atlas.webp'
import politico from '../../mundo/fotos/estilo-politico.webp'
import atlas from '../../mundo/fotos/pronto-atlas.webp'
import coroas from '../../mundo/fotos/pronto-coroas.webp'
import crateras from '../../mundo/fotos/pronto-crateras.webp'
import elementos from '../../mundo/fotos/pronto-elementos.webp'
import fronteira from '../../mundo/fotos/pronto-fronteira.webp'
import gelo from '../../mundo/fotos/pronto-gelo.webp'
import ilhas from '../../mundo/fotos/pronto-ilhas.webp'
import planeta from '../../mundo/fotos/pronto-planeta.webp'

export const FOTO_DO_ESTILO: Record<EstiloDoMundo, string> = { ilustrado, pergaminho, tematico, satelite, atlas: atlasDoEstilo, politico }
export const FOTO_DO_PRONTO: Readonly<Record<string, string>> = { atlas, coroas, crateras, elementos, fronteira, gelo, ilhas, planeta }
