/**
 * NEM O NOME DE UM VERBETE OCULTO (24/12/2026): o que o "Pôr no mapa" do Prelúdio crava, pelo caminho de verdade
 * (`stores/colocacaoDoPreludio.ts`), procurado em toda mensagem que sai para a jogadora. Dados inventados.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { lerPinoDoArquivo } from '../lib/doMapFile/pinoDoArquivo'
import { montarPreludioDaMesa } from '../lib/preparo/preludioDaMesa'
import { alvoDoVerbete, comRevelacoes, reveladoVazio, type ParaQuem } from '../lib/preparo/revelado'
import type { Verbete } from '../lib/preparo/tipos'
import { verbeteNovo } from '../lib/preparo/enciclopedia'
import { comecarColocacao, pinoDaColocacao, terminarColocacao } from '../stores/colocacaoDoPreludio'
import type { MapData, Pin } from '../types/map'
import { createHostSession } from './hostSession'

const VERBETE: Verbete = { ...verbeteNovo('lugar', 'vb-um', { campanhas: ['camp'], ordem: 1 }), titulo: 'ISCA-NOME', formas: [{ id: 'f', nome: '', resumo: '', imagens: [], secoes: [{ id: 's', titulo: '', segredo: false, texto: { type: 'doc' } }] }], formaAtivaId: 'f' }
const FONTE = { verbeteId: VERBETE.id, formaId: 'f', secaoId: 's', verbete: 'ISCA-NOME', secao: '', soRevelado: true } as const
const CRU: Pin = { id: 'p1', x: 240, y: 200, kind: 'exclamacao', description: '', image: null }

function mesa(pins: Pin[]) {
  let n = 0
  let verbetes = new Map([[VERBETE.id, VERBETE]])
  let revelado = reveladoVazio()
  const montar = () => montarPreludioDaMesa({ campanhaId: 'camp', verbetes, revelados: new Map([['camp', { revelado }]]), imagemDe: () => null })
  let preludio = montar()
  const s = createHostSession({ code: 'PR12AB', visionRadius: 600, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPreludio: () => preludio })
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 200, y: 200, size: 1, image: null }], pins }
  const mundo = { open: { sceneId: 's', name: 'Cena', map }, background: [] }
  const welcome = s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return {
    dizer: (pinId: string, falaId: string) => JSON.stringify(s.dizerFala(pinId, falaId, null, mundo).result.outbound.map((o) => o.msg)),
    /** Cai e volta com a mesma conta: tudo o que ela recebe na entrada. */
    voltar() {
      s.disconnect('c-ana')
      const { outbound } = s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo)
      return JSON.stringify([...outbound, ...s.broadcast(mundo).outbound].map((o) => o.msg))
    },
    /** Tudo o que sai agora, como texto. */
    fio: () => JSON.stringify(s.broadcast(mundo).outbound.map((o) => o.msg)),
    revelarONome(para: ParaQuem | null) {
      revelado = comRevelacoes(revelado, [{ alvo: alvoDoVerbete(VERBETE.id), para }], '2026-12-24T10:00:00.000Z')
      preludio = montar()
    },
    apagarOVerbete() {
      verbetes = new Map()
      preludio = montar()
    },
  }
}

it('o "?" posto pelo Prelúdio não leva o nome do verbete oculto, nem depois de o verbete ser apagado; revelado, o nome aparece', () => {
  comecarColocacao({ pedido: 1, fonte: FONTE, kind: 'interrogacao', texto: 'ISCA-TEXTO', nome: 'ISCA-NOME' })
  // Vai ao disco e volta: a ligação tem de sobreviver ao salvar e reabrir.
  const posto = lerPinoDoArquivo(pinoDaColocacao(CRU))
  terminarColocacao('cancelado')
  expect(posto.nome).toBe('ISCA-NOME') // o mestre continua lendo

  const { fio, revelarONome, apagarOVerbete } = mesa([posto])
  const oculto = fio()
  expect(oculto).toContain('"p1"')
  expect(oculto).not.toContain('ISCA')
  revelarONome('todos')
  expect(fio()).toContain('ISCA-NOME')
  apagarOVerbete()
  expect(fio()).not.toContain('ISCA')
})

it('"?" de antes, sem a ligação: o nome igual ao do verbete da fala ligada é dele; o nome que o mestre deu continua', () => {
  const fala = { id: 'f1', etiqueta: 'Pista', texto: 'ISCA-TEXTO', fonte: { ...FONTE } } as const
  const dele: Pin = { ...CRU, id: 'dele', kind: 'interrogacao', nome: 'ISCA-NOME', falas: [fala] }
  const doMestre: Pin = { ...dele, id: 'do-mestre', nome: 'Beco do Gato' }
  const fora = mesa([dele, doMestre]).fio()
  expect(fora).not.toContain('ISCA')
  expect(fora).toContain('Beco do Gato')
})

it('quem diz, ocultado depois de a fala ser dita, sai do caderno na hora e não volta ao reconectar; o que foi dito fica', () => {
  const dela: Pin = { ...CRU, kind: 'interrogacao', falas: [{ id: 'f1', etiqueta: 'Fala', texto: 'O poço secou.', quem: 'ISCA-NOME', quemVerbeteId: VERBETE.id }] }
  const { fio, dizer, voltar, revelarONome } = mesa([dela])
  revelarONome('todos')
  fio()
  expect(dizer('p1', 'f1')).toContain('ISCA-NOME')

  revelarONome(null)
  const ocultado = fio()
  expect(ocultado).not.toContain('ISCA')
  expect(ocultado).toContain('"clues.book"')
  const volta = voltar()
  expect(volta).not.toContain('ISCA')
  expect(volta).toContain('"title":"Fala"')
  expect(volta).toContain('O poço secou.')
})
