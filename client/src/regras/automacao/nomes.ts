/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: o NOME de cada alvo como a frase o diz (fatia d1, 19/12/2026). O alvo do efeito é um id
 * da mesma cena; aqui ele vira "a Grande Comporta", "a porta entre Salão e Cozinha", "o Canal do coletor", "a luz
 * (Salão)", "a sala Corredor do vapor". O que não mora no mapa (o estado, o relógio) chega por `NomesDeFora`.
 * Pura: só o mapa e os nomes que já existem (`nomeDaAgua`, `nomeDaPorta`, o catálogo de mobília).
 */
import { nomeDaAgua } from '../../lib/agua/dados'
import { NOME_COM_ARTIGO, ROTULO_MOBILIA } from '../../lib/doMobilia/catalogo'
import { versoesDoMovel } from '../../lib/mobilia/versoes'
import type { EfeitoDaAutomacao, MapData, Prop } from '../../types/map'
import { nomeDaPorta, salaEm } from '../mundoQueMuda'
import { pecaQueAbre } from '../abreEFecha/tabela'
import { verbosNaFrase } from '../abreEFecha/textos'
import { ehRalo } from '../ralo'
import { vulcaoDoAlvo } from './efeitos/vulcao'
import type { GestoDoAcionavel, NomeNaFrase } from './frases'
import { nomeDoLugarEscondido } from './lugarEscondido'

/** Os nomes que moram fora do mapa: os estados da aventura e os cronômetros da mesa. */
export interface NomesDeFora {
  estados?: readonly { id: string; nome: string }[]
  relogios?: readonly { id: string; nome: string }[]
}

/** O artigo definido tirado do indefinido do catálogo ("uma comporta" → "a"). */
const artigoDoCatalogo = (tipo: string | undefined): 'o' | 'a' => {
  const comArtigo = tipo === undefined ? undefined : (NOME_COM_ARTIGO as Readonly<Record<string, string>>)[tipo]
  return comArtigo?.startsWith('uma ') === true ? 'a' : 'o'
}

/**
 * O nome do objeto: o rótulo que o mestre deu ("Grande Comporta", o mesmo que os jogadores leem) ou o do catálogo, em
 * minúscula ("comporta"). PALPITE do Claude: o objeto não tem nome só do mestre; o rótulo dos jogadores é o que a mesa
 * já usa para chamá-lo.
 */
export function nomeDoObjeto(prop: Pick<Prop, 'playerLabel' | 'mobilia'>): NomeNaFrase {
  const rotulo = prop.playerLabel?.trim() ?? ''
  const artigo = artigoDoCatalogo(prop.mobilia)
  if (rotulo !== '') return { artigo, nome: rotulo }
  const doCatalogo = prop.mobilia === undefined ? undefined : (ROTULO_MOBILIA as Readonly<Record<string, string>>)[prop.mobilia]
  return doCatalogo === undefined ? { artigo: 'o', nome: 'objeto' } : { artigo, nome: doCatalogo.charAt(0).toLowerCase() + doCatalogo.slice(1) }
}

/** O gesto de quem aciona: a roda e a válvula giram, o disjuntor e o detonador se acionam, na placa se pisa, o resto se puxa (o pino Alavanca também). */
export function gestoDoAcionavel(mobilia: string | undefined): GestoDoAcionavel {
  if (mobilia === 'manivelaDeValvula' || mobilia === 'painelDeValvulas' || mobilia === 'rodaDeEmpurrar') return 'girar'
  if (mobilia === 'quadroDeDisjuntores' || mobilia === 'detonador') return 'acionar'
  if (mobilia === 'placaDePressao') return 'pisar'
  return 'puxar'
}

function nomeDaSala(map: MapData, id: string): NomeNaFrase | null {
  const sala = map.regions.find((r) => r.id === id)
  if (sala === undefined) return null
  const nome = sala.room?.name.trim() ?? ''
  return { artigo: 'a', nome: nome === '' ? 'sala' : `sala ${nome}` }
}

function nomeDaAguaNaFrase(map: MapData, id: string): NomeNaFrase | null {
  const agua = (map.aguas ?? []).find((a) => a.id === id)
  if (agua === undefined) return null
  // Rio, lago e mar: todos "o". O nome conta só as águas do mesmo piso, como o painel da Água.
  const doPiso = (map.aguas ?? []).filter((a) => (a.piso ?? 0) === (agua.piso ?? 0))
  return { artigo: 'o', nome: nomeDaAgua(agua, doPiso) }
}

/** O nome do alvo do efeito; `null` = o alvo sumiu do mapa (a frase diz "que sumiu", sem id). */
export function nomeDoAlvo(map: MapData, efeito: EfeitoDaAutomacao, fora: NomesDeFora = {}): NomeNaFrase | null {
  switch (efeito.tipo) {
    case 'comporta': {
      const prop = map.props.find((p) => p.id === efeito.alvo)
      return prop === undefined ? null : nomeDoObjeto(prop)
    }
    case 'ralo': {
      // O ralo que sumiu, ou a peça que deixou de ser ralo: "o ralo que sumiu".
      const prop = map.props.find((p) => p.id === efeito.alvo)
      return prop === undefined || !ehRalo(prop) ? null : nomeDoObjeto(prop)
    }
    case 'vulcao':
      return vulcaoDoAlvo(map, efeito.alvo) === null ? null : { artigo: 'o', nome: 'vulcão' }
    case 'passagem': {
      const prop = map.props.find((p) => p.id === efeito.alvo)
      if (prop === undefined || pecaQueAbre(prop.mobilia) === undefined) return null
      const verbos = verbosNaFrase(prop)
      return { ...nomeDoObjeto(prop), ...(verbos === undefined ? {} : { verbos }) }
    }
    case 'versao': {
      const prop = map.props.find((p) => p.id === efeito.alvo)
      if (prop === undefined) return null
      const versao = prop.mobilia === undefined ? undefined : versoesDoMovel(prop.mobilia)?.opcoes.find((o) => o.id === efeito.valor)?.nome
      return { ...nomeDoObjeto(prop), ...(versao === undefined ? {} : { valor: `a versão ${versao}` }) }
    }
    case 'porta': {
      const parede = map.walls.find((w) => w.id === efeito.alvo && w.door !== null)
      if (parede === undefined) return null
      const nome = nomeDaPorta(map, parede)
      return { artigo: 'a', nome: nome.charAt(0).toLowerCase() + nome.slice(1) }
    }
    case 'nivel':
    case 'enchente':
      return nomeDaAguaNaFrase(map, efeito.alvo)
    case 'luz': {
      const luz = map.lights.find((l) => l.id === efeito.alvo)
      if (luz === undefined) return null
      const sala = salaEm(map, luz.piso ?? 0, luz)?.room?.name.trim()
      return { artigo: 'a', nome: sala === undefined ? 'luz' : `luz (${sala})` }
    }
    case 'perigo':
    case 'esteira':
      return nomeDaSala(map, efeito.alvo)
    case 'avisar':
      return efeito.valor === 'quemTocou' ? { artigo: 'o', nome: 'quem tocou' } : nomeDaSala(map, efeito.alvo)
    case 'gas': {
      const gases = map.gas?.gases ?? []
      const i = gases.findIndex((g) => g.id === efeito.alvo)
      return i < 0 ? null : { artigo: 'o', nome: gases.length > 1 ? `gás ${i + 1}` : 'gás' }
    }
    case 'relogio': {
      // Com a lista da mesa (fatia d2): o relógio pelo nome que o mestre deu; o que saiu da mesa é "que sumiu". Sem a
      // lista (quem não a tem à mão), só "o relógio".
      if (fora.relogios === undefined) return { artigo: 'o', nome: 'relógio' }
      const relogio = fora.relogios.find((r) => r.id === efeito.alvo)
      if (relogio === undefined) return null
      const nome = relogio.nome.trim()
      return { artigo: 'o', nome: nome === '' ? 'relógio' : nome }
    }
    case 'estado': {
      const estado = fora.estados?.find((e) => e.id === efeito.alvo)
      return estado === undefined ? null : { artigo: 'o', nome: estado.nome }
    }
    case 'revelar':
      return nomeDoLugarEscondido(map, efeito.alvo)
    // Os outros do pino: o alvo é ele mesmo, que não some.
    case 'mostrar':
    case 'som':
    case 'darItem':
    case 'guardar':
    case 'aparecer':
    case 'batalha':
    case 'avisarMestre':
    case 'levar':
      return { artigo: 'o', nome: 'pino' }
  }
}
