import { idDaRefDeAudio } from '../lib/midia'
import { parseSomHostMessage } from './protocol'
import { parseDancaHostMessage } from './protocoloDaDanca'
import { parseSomPelaPortaHostMessage } from './protocoloDoSomPelaPorta'

/** Quantos arquivos de objeto uma tela libera. O servidor recusa a mensagem inteira acima de 32 ids: fica folga. */
export const SONS_DE_OBJETO_LIBERADOS_MAX = 24

/**
 * SONS AO VIVO, fatia F5 (contrato em `docs/planos/sons-f5-plano-tecnico-2026-10-23.md`,
 * seção 2): os áudios que uma mensagem LIBERA para a conexão que a recebe. O
 * servidor da sala só entrega `/sons/<id>` a quem o host liberou aquele id, e
 * a liberação vai no mesmo `net_send` da mensagem: assim o liberado é, por
 * construção, exatamente o que saiu para aquela conexão, na ordem dela.
 *
 * `som.tocar` libera a fonte; `som.precarregar`, os ids da pré-carga;
 * `danca.convite` com música importada, a música (F5d: o jogador a baixa por
 * `/sons/<id>` assim que o convite chega, bem antes do `danca.comecar`). A
 * tela (`snapshot`, `delta`, `patch`) libera os arquivos dos objetos que fazem
 * som e que ela leva (0.6.41). O resto não libera nada. Quem chama passa a mensagem ORIGINAL, nunca o
 * envelope comprimido (o convite com a coreografia passa fácil do limiar do
 * gzip). A mensagem passa pelo MESMO parser do jogador: id torto não vira
 * liberação.
 */
export function midiasDaMensagem(carga: object): string[] {
  const tipo: unknown = Reflect.get(carga, 'type')
  if (tipo === 'danca.convite') return musicaDoConvite(carga)
  if (tipo === 'snapshot' || tipo === 'delta' || tipo === 'patch') return sonsDosObjetosDaTela(carga)
  // SOM PELA PORTA: o arquivo do som da sala que chega a ESTA jogadora (o pronto não baixa nada).
  if (tipo === 'somPelaPorta') return arquivosDoSomPelaPorta(carga)
  const msg = parseSomHostMessage(carga)
  if (msg === null) return []
  // O YouTube não passa pelo servidor da sala (cada aparelho abre o player dele): não libera nada.
  if (msg.type === 'som.tocar') return msg.fonte.tipo === 'arquivo' ? [msg.fonte.midia] : []
  if (msg.type === 'som.precarregar') return [...msg.midias]
  return []
}

function campo(de: unknown, nome: string): unknown {
  return typeof de === 'object' && de !== null ? Reflect.get(de, nome) : undefined
}

/** Os arquivos dos objetos com som que a tela leva: os do mapa inteiro, ou só os que o remendo trouxe. */
function sonsDosObjetosDaTela(carga: object): string[] {
  const map = campo(carga, 'map')
  // Os objetos, e as águas do relevo que caem em cachoeira.
  const listas = ['props', 'aguas'].flatMap((nome) => [campo(map, nome), campo(campo(map, 'set'), nome), campo(campo(campo(map, 'items'), nome), 'change')])
  const ids = new Set<string>()
  for (const lista of listas) {
    if (!Array.isArray(lista)) continue
    for (const prop of lista) {
      const id = idDaRefDeAudio(campo(campo(prop, 'som'), 'fonte'))
      if (id !== null) ids.add(id)
      if (ids.size >= SONS_DE_OBJETO_LIBERADOS_MAX) return [...ids]
    }
  }
  return [...ids]
}

/** Os arquivos dos sons de sala que a lista leva, pelo mesmo leitor do jogador. */
function arquivosDoSomPelaPorta(carga: object): string[] {
  const msg = parseSomPelaPortaHostMessage(carga)
  if (msg === null) return []
  const ids = msg.lista.map((item) => idDaRefDeAudio(item.som.fonte)).filter((id): id is string => id !== null)
  return [...new Set(ids)]
}

/** A música importada do convite, pelo id que `/sons/<id>` serve; faixa demo ou convite torto, nada. */
function musicaDoConvite(carga: object): string[] {
  const msg = parseDancaHostMessage(carga)
  if (msg === null || msg.type !== 'danca.convite' || msg.musica.tipo !== 'arquivo') return []
  const id = idDaRefDeAudio(msg.musica.midia)
  return id === null ? [] : [id]
}
