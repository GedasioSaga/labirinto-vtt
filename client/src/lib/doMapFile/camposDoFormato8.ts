/**
 * OS CAMPOS DO FORMATO 8 DO MAPA (22/12/2026, `docs/planos/goal-2026-12-22/CONTRATO.md`): um lugar só para a leitura do que
 * entrou no 8. Ausente continua ausente, e a peça sem campo novo volta na MESMA referência; torto sai e o resto abre.
 */
import { avisosDeUsoDoArquivo, objetoComAvisoDoArquivo } from '../../regras/avisoDeUso'
import { objetoComEcoDoArquivo } from '../../regras/ecoDoMecanismo'
import { fichaComPonteDoArquivo } from './alturasDoArquivo'
import { areaComCustoDoArquivo, efeitosNasFichasDoArquivo, fichaComMovimentoDoArquivo } from '../../regras/movimento/leitura'
import { lerAlturaDaSombra, sombrasDoArquivo } from '../../regras/sombra/leitura'
import type { MapData, Prop, Region, Token, Wall } from '../../types/map'
import { fundoDoJogadorDoArquivo } from '../fundoDoJogador'
import { janelaDePertoDoArquivo, luzVivaDoArquivo } from '../luzViva'
import { fichaComMolduraDoArquivo } from '../molduras'
import { lerVideoDoObjeto } from '../videoDoObjeto'
import { fichaComAreasDoArquivo, golpesDoArquivo } from './areasDoArquivo'
import { bordasDoArquivo } from './bordasDoArquivo'
import { coberturasDoArquivo } from './coberturasDoArquivo'
import { salaComEstadoDoArquivo } from './estadoDoInterior'
import { visualDasFichasDoArquivo } from './visualDasFichasDoArquivo'

type CamposNovos = 'sombras' | 'luzViva' | 'bordas' | 'coberturas' | 'fundoDoJogador' | 'efeitosNasFichas' | 'visualDasFichas' | 'golpes' | 'avisosDeUso'

export function camposNovosDoMapa(parsed: Partial<Record<keyof MapData, unknown>>): Pick<MapData, CamposNovos> {
  return {
    ...sombrasDoArquivo(parsed.sombras),
    ...luzVivaDoArquivo(parsed.luzViva),
    ...bordasDoArquivo(parsed.bordas),
    ...coberturasDoArquivo(parsed.coberturas),
    ...fundoDoJogadorDoArquivo(parsed.fundoDoJogador),
    ...efeitosNasFichasDoArquivo(parsed.efeitosNasFichas),
    ...visualDasFichasDoArquivo(parsed.visualDasFichas),
    ...golpesDoArquivo(parsed.golpes),
    ...avisosDeUsoDoArquivo(parsed.avisosDeUso),
  }
}

/** `alturaDaSombra` e `janelaDePerto`. */
export function paredeDoFormato8(parede: Wall): Wall {
  return lerAlturaDaSombra(janelaDePertoDoArquivo(parede))
}

/** `alturaDaSombra`, `video`, o aviso de uso e o eco. `emCima` e `desgaste` são do móvel (`propMobiliaFromFile`). */
export function objetoDoFormato8(objeto: Prop): Prop {
  return lerAlturaDaSombra(lerVideoDoObjeto(objetoComEcoDoArquivo(objetoComAvisoDoArquivo(objeto))))
}

/** `movimento`, `moldura`, `areas` e, do formato 42, `naPonte`; tira as marcas de fio `molduraNaTela` e `segundaBarra`. */
export function fichaDoFormato8(ficha: Token): Token {
  return fichaComPonteDoArquivo(fichaComAreasDoArquivo(fichaComMolduraDoArquivo(fichaComMovimentoDoArquivo(ficha))))
}

/** `room.tetoAberto` é do recorte do jogador: um arquivo mexido à mão o perde. */
function semTetoAberto(sala: Region): Region {
  if (sala.room === undefined || sala.room === null || !Object.hasOwn(sala.room, 'tetoAberto')) return sala
  const { tetoAberto: _doRecorte, ...room } = sala.room
  return { ...sala, room }
}

/** `custoDeAndar` e `estadoDoInterior`; tira `room.tetoAberto`. */
export function salaDoFormato8(sala: Region, lerObjeto: (bruto: Prop) => Prop): Region {
  return salaComEstadoDoArquivo(areaComCustoDoArquivo(semTetoAberto(sala)), lerObjeto)
}
