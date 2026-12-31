import { chaveDoMorador, moradiaDaCena, type Morador } from '../../../regras/moradia/quemMoraOnde'
import { semOMorador } from '../../../regras/moradia/semOMorador'
import type { MapData, Token } from '../../../types/map'
import type { DiaDaFicha } from '../../../types/mapa/diaDaFicha'
import type { CensoDaFicha } from '../../../types/populacao'
import { vidaComJeito } from '../jeitos/palpite'
import { atendeNo, diaDoLojista, dormeNo, emCasa, semCamasDosMoradores } from './horasDoLojista'

/**
 * "FALO COM AQUELE ALI" NUM MORADOR (População, fatia 3): ele vira ficha no mesmo lugar, com o nome que o censo dá a ele e a mesma vida de
 * antes. Dorme na cama dele e, se cuidava de uma loja, segue no balcão nas horas dela (`horasDoLojista.ts`). A casa perde um morador: ele é
 * a ficha agora. Puro: quem consulta o censo é a tela, e quem aplica com desfazer é `stores/mapa/fatiaDaGente.ts`.
 */
export interface MoradorQueViraFicha {
  readonly morador: Morador
  /** Onde ele está agora. `naPonte`: em cima dela, no meio da travessia. */
  readonly ponto: { readonly x: number; readonly y: number; readonly piso: number; readonly naPonte?: string }
  readonly tokenId: string
  readonly cor: string
  readonly nome: string
  readonly censo: CensoDaFicha
}

/** O mapa com a ficha dele; quem não mora mais ali: o MESMO mapa. */
export function comFichaDoMorador(map: MapData, e: MoradorQueViraFicha): MapData {
  const { casas, lojas } = moradiaDaCena(map)
  const casa = casas.find((c) => c.casa.id === e.morador.casa && c.quem.includes(e.morador.n))
  if (casa === undefined || map.tokens.some((t) => t.id === e.tokenId)) return map
  const leito = casa.camas.get(e.morador.n)
  const loja = lojas.find((l) => l.dono !== null && chaveDoMorador(l.dono) === chaveDoMorador(e.morador)) ?? null
  const semEle = semOMorador(map, e.morador, loja === null ? null : { lojaId: loja.loja.id, fichaId: e.tokenId })
  const { piso, naPonte } = e.ponto
  const aqui = { x: Math.round(e.ponto.x), y: Math.round(e.ponto.y) }
  // O nome do censo é do mestre até ele o mostrar em "Nome para os jogadores".
  const ficha: Token = { id: e.tokenId, characterId: null, name: e.nome, ...aqui, size: 1, image: null, color: e.cor, npc: true, publicName: null, censo: e.censo, ...(piso === 0 ? {} : { piso }), ...(naPonte === undefined ? {} : { naPonte }) }
  const { vida } = vidaComJeito(semCamasDosMoradores(semEle), ficha, loja === null ? 'morador' : 'vendedor')
  const sala = casa.lugar !== null && 'sala' in casa.lugar.ref ? casa.lugar.ref.sala : undefined
  const dorme = leito === undefined || casa.lugar === null ? null : dormeNo(leito, casa.lugar, map.grid)
  const dentroDeCasa = emCasa(sala, dorme, aqui)
  const posto = loja?.posto ?? null
  const diaDele = (dia: DiaDaFicha): DiaDaFicha => {
    if (loja !== null && posto !== null) {
      // O palpite procura o balcão mais perto, que pode ser de outra loja: parte do dele, o dia todo, e as horas da loja tiram o resto.
      const atende = atendeNo(posto)
      return diaDoLojista({ dia: atende, tarde: atende, noite: atende }, { abre: loja.abre, abria: loja.abre, ehOBalcao: (id) => id === posto.propId, atende, dorme, emCasa: dentroDeCasa })
    }
    // Quem estava na fila de uma loja passeia em casa, e não na loja. Sem cama e sem uma livre por perto, a noite também é em casa.
    return { ...dia, ...(dia.dia.faz === 'passeia' ? { dia: dentroDeCasa } : {}), noite: dorme ?? (dia.noite.onde.t === 'movel' ? dia.noite : dentroDeCasa) }
  }
  return { ...semEle, tokens: [...semEle.tokens, { ...ficha, vida: { ...vida, ...(sala === undefined ? {} : { sala }), ...(vida.dia === undefined ? {} : { dia: diaDele(vida.dia) }) } }] }
}
