import type { RegionPoint } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { arranjar, EPOCA_PADRAO, PADRAO_PADRAO, TETO_DE_PECAS, type Arranjo, type FaltaDoArranjo, type OpcoesDoArranjo, type ZonaDoArranjo } from './arranjo'
import { faixaLivre } from './faixaLivre'
import { doQuadroAoMundo, noQuadro, type GradeDaSala } from './gradeDaSala'
import { modeloDeInterior, type ModeloDeInterior, type ZonaDoPlano } from './modelos'
import { SALA_GRANDE } from './salaGrande'
import { varianteDaVez, variantesQueServem } from './variantes'
import { dividirEmZonas, recortesDasZonas, type RetanguloDaZona } from './zonas'

/*
 * A CASA INTEIRA (18/12/2026): a sala grande sem divisões vira uma casa. A versão da vez (`modelos/casaInteira.ts`:
 * Casa de família, de um cômodo, do mercador, do senhor, Apartamento) dá o plano das zonas; `zonas.ts` divide a sala
 * sem criar parede; cada zona é arranjada pelo modelo dela (`arranjar`, na grade recortada da zona) como se fosse uma
 * sala. Tudo fica ligado à porta: cada zona liga as portas e as passagens dela, e as passagens formam uma árvore a
 * partir da zona da porta. A faixa livre da sala inteira vale em toda zona. O teto de peças vale por zona (o teto é
 * "por cômodo"). Sala com sub-salas continua com o "Mobiliar a casa" (a tela não oferece a Casa inteira).
 */

/**
 * A partir de quantas casas livres a tela oferece a Casa inteira: 2 vezes a sala ideal da maior sala de estar de casa
 * (o Salão da casa, S1, 8x6 = 48). A sala de 10x10 ganha; a de 9x10, não. A cozinha de castelo (8x7) é de castelo.
 */
export const CASAS_PARA_A_CASA_INTEIRA = 96

/** A sala da casa rica cresce isto perto das outras zonas da faixa dela (o rico ganha "uma sala maior"). */
const PESO_DA_SALA_RICA = 1.4

/**
 * Na zona da Casa inteira, o modelo só fica compacto (ou se repete) quando a zona passa de tantas vezes a sala ideal
 * dele: o quarto de 10x7 é arrumado como um quarto, com a cama no meio da parede e o resto em volta. Com as 2 vezes de
 * fábrica, o Quarto de criança virava um corredor de camas, ou um canto com o resto do chão vazio (volta 3 do conselho,
 * 18/12/2026). A zona `compacta` (a despensa pobre) continua com o valor de fábrica.
 */
const VEZES_DA_ZONA_GRANDE = SALA_GRANDE.maximo

/** A Casa inteira cabe nesta sala: grande o bastante (em casas livres) e sem sub-salas. */
export function casaInteiraServe(casas: number, temSubSalas: boolean): boolean {
  return !temSubSalas && casas >= CASAS_PARA_A_CASA_INTEIRA
}

/** As zonas do plano que valem nesta época e neste padrão, com um modelo que existe e serve à época. */
function zonasDoPlano(zonas: readonly ZonaDoPlano[], epoca: Epoca, padrao: PadraoDaZona): ZonaDoPlano[] {
  return zonas.filter((z) => {
    if (z.epoca !== undefined && z.epoca !== epoca) return false
    if (z.padroes !== undefined && !z.padroes.includes(padrao)) return false
    const m = modeloDeInterior(z.modelo)
    return m !== undefined && (m.epoca === 'ambas' || m.epoca === epoca)
  })
}

/** A variante da zona: a primeira de preferência que serve à zona; nenhuma, a da vez (a semente), como numa sala. */
function varianteDaZona(zona: GradeDaSala, modelo: ModeloDeInterior, z: ZonaDoPlano, epoca: Epoca, padrao: PadraoDaZona, semente: number): string {
  const servem = variantesQueServem(zona, modelo, epoca, padrao)
  const preferida = z.variantes?.find((id) => servem.some((v) => v.id === id))
  return preferida ?? varianteDaVez(zona, modelo, epoca, padrao, semente).id
}

/** Os 4 cantos do retângulo da zona no mundo. */
function cantosDaZona(g: GradeDaSala, r: RetanguloDaZona): RegionPoint[] {
  return [noQuadro(g, r.c, r.l), noQuadro(g, r.c + r.cw, r.l), noQuadro(g, r.c + r.cw, r.l + r.ch), noQuadro(g, r.c, r.l + r.ch)].map((p) => doQuadroAoMundo(g.quadro, p))
}

/** A semente de cada zona: a mesma casa na mesma vez dá a mesma casa; a vez seguinte mexe em todas. */
const sementeDaZona = (semente: number, k: number): number => semente * 97 + k * 13 + 1

/** Arranja a Casa inteira: a versão da vez, as zonas e cada zona pelo modelo dela. */
export function arranjarCasaInteira(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo = {}): Arranjo {
  const semente = opcoes.semente ?? 1
  const epoca = opcoes.epoca ?? EPOCA_PADRAO
  const padrao = opcoes.padrao ?? PADRAO_PADRAO
  const versao = varianteDaVez(grade, modelo, epoca, padrao, semente, opcoes.variante)
  const plano = zonasDoPlano(versao.zonas ?? [], epoca, padrao)
  const pedidas = plano.map((z) => ({ onde: z.onde, peso: (z.peso ?? 1) * (z.onde === 'entrada' && padrao === 'rico' ? PESO_DA_SALA_RICA : 1) }))
  const divisao = dividirEmZonas(grade, pedidas, opcoes.casa?.areaDaZona)
  if (divisao === null) return { pecas: [], faltou: [], variante: versao.id, zonas: [] }
  const reservada = faixaLivre(grade, opcoes.faixa).reservada
  // A versão pode ter um teto por zona menor que o escolhido (a casa pobre): vale o menor.
  const teto = versao.tetoDaZona === undefined ? opcoes.teto : Math.min(versao.tetoDaZona, opcoes.teto ?? TETO_DE_PECAS.padrao)
  const pecas: Arranjo['pecas'][number][] = []
  const faltou: FaltaDoArranjo[] = []
  const zonas: ZonaDoArranjo[] = []
  const recortes = recortesDasZonas(grade, divisao, { ...opcoes.casa, reservada, costasNaDivisa: opcoes.casa?.costasNaDivisa ?? true })
  divisao.zonas.forEach((z, k) => {
    const doPlano = plano[z.pedida]
    const daZona = modeloDeInterior(doPlano.modelo)
    if (daZona === undefined) return
    const recorte = recortes[k]
    const sementeDela = sementeDaZona(semente, k)
    const variante = varianteDaZona(recorte, daZona, doPlano, epoca, padrao, sementeDela)
    const salaGrande = doPlano.compacta === true ? { ...opcoes.salaGrande, repetir: false } : { ...opcoes.salaGrande, vezes: VEZES_DA_ZONA_GRANDE }
    const a = arranjar(recorte, daZona, { ...opcoes, semente: sementeDela, variante, salaGrande, ...(teto === undefined ? {} : { teto }) })
    pecas.push(...a.pecas)
    for (const f of a.faltou) if (!faltou.some((x) => x.peca === f.peca && x.tipo === f.tipo)) faltou.push(f)
    zonas.push({ modelo: daZona.id, variante: a.variante ?? variante, cantos: cantosDaZona(grade, z.r), pecas: a.pecas.length })
  })
  return { pecas, faltou, variante: versao.id, zonas }
}

/** O arranjo de qualquer modelo: a Casa inteira pelas zonas, o resto pelo `arranjar`. */
export function arranjarNaSala(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo = {}): Arranjo {
  return modelo.casaInteira === true ? arranjarCasaInteira(grade, modelo, opcoes) : arranjar(grade, modelo, opcoes)
}
