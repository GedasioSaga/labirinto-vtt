/** O ESTADO DA BASE: o que o tempo e a batalha fizeram com ela. Nova e Em uso mudam pouco; Abandonada perde a luz e ganha mato; Destruída cai. Puro. */
import type { TipoMobilia } from '../../types/map'
import type { EscolhasDaBase, EstadoDaBase } from '../../types/mapa/marinha'
import { sorteioDaSemente } from '../interior/arranjo'
import { cantosDoReto, longe, type CarimboDaBase, type ObjetoDaBase, type PlantaDaBase } from './obra'
import { dentroDoContorno, type Ponto } from '../cidade/contas'
import { semCaminho } from './vistoria'

type Versoes = Readonly<Partial<Record<TipoMobilia, string>>>
/** A versão gasta e a quebrada de cada peça. */
const GASTAS: Versoes = {
  muralhaReta: 'gasta', muralhaPortao: 'gasta', torreaoComFaixa: 'gasto', muralhaTorre: 'gasta', bateriaEmArco: 'gasta', casamata: 'gasta', torreDeComando: 'gasta', guindasteDeCais: 'gasto', torreFarol: 'gasta', circuloDePouso: 'gasta',
  obstaculosDeTreino: 'gasto', arquibancadaDeFormatura: 'gasta', holofoteDeVigia: 'gasto', bandeiraComprida: 'gasta', tapeteComBarra: 'gasto', bancadaDeRancho: 'limpa', armarioDeArmas: 'vazio', painelDeComando: 'desligado',
  consoleDeControle: 'desligado', geradorDeFora: 'enferrujado', docaSeca: 'vazia', posteDeAltoFalantes: 'torto', periscopio: 'recolhido',
}
const QUEBRADAS: Versoes = {
  ...GASTAS, muralhaReta: 'rompida', portaoDaBase: 'arrombado', portaoDoMar: 'arrombado', correnteDoPorto: 'partida', canhaoGiratorioDuplo: 'quebrado', estatuaDoAlmirante: 'derrubada', holofoteDeVigia: 'quebrado',
  bancadaDeRancho: 'revirada', armarioDeArmas: 'arrombado', painelDeComando: 'quebrado', antenaMastro: 'torta', torreDeHastes: 'enferrujada', antenaGiratoria: 'enferrujada', periscopio: 'quebrado', sireneDeAlarme: 'quebrada',
}
/** Quanto da base muda, em cada estado. */
const PARTE: Readonly<Record<EstadoDaBase, { readonly gastas: number; readonly quebradas: number; readonly semTeto: number; readonly entulho: number; readonly mato: number }>> = {
  nova: { gastas: 0, quebradas: 0, semTeto: 0, entulho: 0, mato: 0 },
  emUso: { gastas: 0.12, quebradas: 0, semTeto: 0, entulho: 0, mato: 0 },
  abandonada: { gastas: 0.9, quebradas: 0.12, semTeto: 0.12, entulho: 0.25, mato: 1 },
  destruida: { gastas: 0.5, quebradas: 0.42, semTeto: 0.5, entulho: 1, mato: 0.2 },
}
/** Quanto falta da mobília. */
export const VAZIO: Readonly<Record<EstadoDaBase, number>> = { nova: 0, emUso: 0, abandonada: 0.4, destruida: 0.3 }

const ENTULHOS: readonly (readonly [TipoMobilia, Ponto])[] = [['escombrosDePedra', [2, 2]], ['monteDeEntulho', [1.5, 1.3]], ['vigaCaida', [2, 1]], ['escombrosDePedra', [1.6, 1.6]]]
const MATOS = ['touceira-de-capim', 'moita-em-roseta', 'touceira-de-capim-tripla', 'moita-densa', 'ilha-de-mato'] as const // as const: ids fixos
/** Só o que tem a versão gasta muda na Em uso; a peça que diz o que a base faz (o navio, o painel) continua inteira. */
const DE_QUEM_USA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['muralhaReta', 'torreaoComFaixa', 'obstaculosDeTreino', 'holofoteDeVigia', 'bateriaEmArco', 'guindasteDeCais'])

/** O que fechou o caminho de alguma porta sai (o entulho, a coisa solta do pátio): primeiro o de perto dela, depois o de mais longe, e por fim tudo. */
const PERTO_DA_PORTA = [3, 8, Infinity]
export function semFechar(planta: PlantaDaBase, restos: readonly ObjetoDaBase[]): readonly ObjetoDaBase[] {
  let ficam = restos
  for (const raio of PERTO_DA_PORTA) {
    const presas = semCaminho({ ...planta, objetos: [...planta.objetos, ...ficam] })
    if (presas.length === 0) return ficam
    ficam = ficam.filter((o) => presas.every((p) => longe(p, o.em) > raio))
  }
  return ficam
}

export function comOEstado(planta: PlantaDaBase, { estado, semente, emblema }: Pick<EscolhasDaBase, 'estado' | 'semente' | 'emblema'>): PlantaDaBase {
  const sorte = sorteioDaSemente(semente * 31 + 17)
  const { gastas, quebradas, semTeto, entulho, mato } = PARTE[estado]
  const escada = (o: ObjetoDaBase): boolean => o.tipo === 'muralhaTorre' && o.versao === 'comEscada'
  const objetos = planta.objetos.map((o): ObjetoDaBase => {
    const [a, b] = [sorte(), sorte()]
    const quebrada = QUEBRADAS[o.tipo]
    // A torre com escada nunca cai: sem ela, ninguém sobe à muralha.
    if (quebrada !== undefined && a < quebradas && !escada(o)) return { ...o, versao: quebrada }
    const gasta = GASTAS[o.tipo]
    if (gasta !== undefined && b < gastas && !escada(o) && (estado !== 'emUso' || DE_QUEM_USA.has(o.tipo))) return o.tipo === 'muralhaTorre' ? o : { ...o, versao: gasta }
    // O portão só tem lugar para o nosso emblema: com a imagem do mestre ou sem nenhum, ele fica liso.
    if (o.tipo === 'muralhaPortao' && emblema === 'nosso') return { ...o, versao: 'comEmblema' }
    return o
  })
  const predios = planta.predios.map((p) => (sorte() < semTeto && p.tipo !== 'torre' ? { ...p, semTeto: true as const } : p)) // as const: a marca só existe ligada
  const restos: ObjetoDaBase[] = []
  const livre = (em: Ponto, raio: number): boolean => ![...objetos, ...restos].some((o) => o.andar === undefined && longe(o.em, em) < raio + Math.min(o.lados[0], o.lados[1]) / 2 + 0.2) && !planta.visitas.some((v) => longe(v, em) < 2.4)
  if (entulho > 0) {
    for (const p of predios) {
      if (p.andar !== undefined || (p.semTeto !== true && sorte() > entulho * 0.4)) continue
      const cantos = cantosDoReto(p)
      for (let t = 0, feitos = 0; t < 24 && feitos < Math.round(4 * entulho); t += 1) {
        const [a, b] = [cantos[Math.floor(sorte() * 4)], cantos[Math.floor(sorte() * 4)]]
        const k = sorte()
        const em: Ponto = [Math.round((a[0] + (b[0] - a[0]) * k + (sorte() - 0.5) * 3) * 100) / 100, Math.round((a[1] + (b[1] - a[1]) * k + (sorte() - 0.5) * 3) * 100) / 100]
        const [tipo, lados] = ENTULHOS[Math.floor(sorte() * ENTULHOS.length)]
        if (!livre(em, Math.max(...lados) / 2)) continue
        restos.push({ tipo, em, giro: Math.floor(sorte() * 360), lados })
        feitos += 1
      }
    }
  }
  const carimbos: CarimboDaBase[] = []
  if (mato > 0) {
    const quantos = Math.round((planta.largura * planta.altura * mato) / 60)
    for (let t = 0; t < quantos * 5 && carimbos.length < quantos; t += 1) {
      const em: Ponto = [Math.round((3 + sorte() * (planta.largura - 6)) * 100) / 100, Math.round((3 + sorte() * (planta.altura - 6)) * 100) / 100]
      const casas = 0.9 + sorte() * 0.9
      if (predios.some((p) => em[0] > p.de[0] - 0.6 && em[0] < p.ate[0] + 0.6 && em[1] > p.de[1] - 0.6 && em[1] < p.ate[1] + 0.6) || !livre(em, casas / 2) || (planta.terra !== null && !planta.terra.some((t) => dentroDoContorno(t, em[0], em[1])))) continue
      carimbos.push({ tipo: MATOS[Math.floor(sorte() * MATOS.length)], em, casas: Math.round(casas * 100) / 100, giro: Math.floor(sorte() * 360) })
    }
  }
  return { ...planta, predios, objetos: [...objetos, ...semFechar({ ...planta, predios, objetos }, restos)], carimbos: [...planta.carimbos, ...carimbos], gente: estado === 'abandonada' || estado === 'destruida' ? [] : planta.gente }
}
