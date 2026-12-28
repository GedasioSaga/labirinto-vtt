import { PIN_NOME_MAX_LENGTH } from '../../lib/pins'
import { quemDizEmDia, situacaoDaFonte } from '../../lib/preparo/pinoLigado'
import type { LigaFicha } from '../../lib/preparo/tipos'
import { itemEmDia } from '../../regras/nomeDoVerbete'
import { comecarColocacao, type CoisaDoVerbete } from '../../stores/colocacaoDoPreludio'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { usePreludio } from '../estado/preludio'
import { useMapaNaTela } from '../mesa/mapaNaTela'
import { rumoDoNome } from '../mesa/nomesEmDia'
import { ligarReveladoNaMesa } from '../mesa/reveladoNaMesa'
import { contarIdaAoMapa } from './mesaNaJanela'
import type { ComoVaiAoMapa, SecaoParaOMapa, TipoParaOMapa, VerbeteParaOMapa } from './protocolo'
import { prepararVerbeteNaMesa } from './verbeteNaMesa'

/**
 * "PÔR NO MAPA", do lado do mapa: confere, prepara e põe a ferramenta na mão do
 * mestre, esperando o clique. O mesmo caminho para os dois Prelúdios: a janela
 * própria pede pelo fio (`mesaDoPreludio.ts`), e o de tela cheia chama daqui
 * depois de abrir o mapa (`mesaNaJanela.ts`). Devolve o motivo da recusa;
 * `null` = esperando o clique.
 */

const SEM_MAPA = 'Nenhum mapa aberto. Escolha um mapa e ele abre pronto para o clique.'

function haMapaNaTela(): boolean {
  return useMapaNaTela.getState().editor
}

/**
 * O item já vai para a mão do mestre como os jogadores podem lê-lo: de verbete oculto, "Item desconhecido", com o de
 * verdade guardado (`regras/nomeDoVerbete.ts`). Prelúdio ainda não lido por aqui: fechado, e abre sozinho.
 */
function comoOsJogadoresPodemLer(coisa: CoisaDoVerbete): CoisaDoVerbete {
  if (coisa.o !== 'item') return coisa
  const { mesa } = usePreludioNaMesa.getState()
  const rumoDe = (verbeteId: string) => {
    const rumo = rumoDoNome(mesa, verbeteId)
    return rumo === 'fica' ? 'esconde' : rumo
  }
  return { ...coisa, item: itemEmDia(coisa.item, rumoDe) }
}

/** O verbete inteiro, pelo tipo (E3): a mesa prepara a ficha, o item ou a imagem (`verbeteNaMesa.ts`). */
export async function porVerbeteNaMesa(pedido: number, fonte: VerbeteParaOMapa, como: ComoVaiAoMapa, ficha: LigaFicha | null): Promise<string | null> {
  if (!haMapaNaTela()) return SEM_MAPA
  ligarReveladoNaMesa()
  contarIdaAoMapa()
  const preparado = await prepararVerbeteNaMesa(fonte, como, ficha)
  if (!preparado.ok) return preparado.motivo
  comecarColocacao({ pedido, kind: 'exclamacao', nome: preparado.nome, coisa: comoOsJogadoresPodemLer(preparado.coisa) })
  return null
}

/** Uma seção (P3): lida do disco, no próprio verbete (o texto nunca vem de quem pede), conferindo que existe e não é segredo. */
export async function porSecaoNaMesa(pedido: number, fonte: SecaoParaOMapa, kind: TipoParaOMapa): Promise<string | null> {
  if (!haMapaNaTela()) return SEM_MAPA
  const preludio = usePreludio.getState()
  if (preludio.carga.t === 'pronta') await preludio.relerDoDisco({ o: 'verbete', id: fonte.verbeteId })
  else await preludio.carregar()
  const { carga, verbetes } = usePreludio.getState()
  if (carga.t !== 'pronta') return 'A janela do mapa não conseguiu ler o Prelúdio.'
  const situacao = situacaoDaFonte(fonte, verbetes)
  if (situacao.t === 'sumiu') return `${situacao.o === 'verbete' ? 'Este verbete' : 'Esta seção'} ainda não está no disco. Espere o Prelúdio gravar e tente de novo.`
  if (situacao.t === 'segredo') return 'Seção de segredo não vai ao mapa.'
  // "?" da seção de um Personagem (P5): a entrada nasce "Fala", dita por ele.
  const quem = kind === 'interrogacao' ? quemDizEmDia(fonte.verbeteId, verbetes) : null
  // Quem já leu o Prelúdio sabe se o texto está oculto: a pergunta sai junto com o pino.
  ligarReveladoNaMesa()
  comecarColocacao({
    pedido,
    fonte: { ...fonte, verbete: situacao.verbete, secao: situacao.secao, soRevelado: true },
    kind,
    texto: situacao.texto,
    nome: situacao.verbete.slice(0, PIN_NOME_MAX_LENGTH).trim(),
    ...(quem === null ? {} : { quem: { verbeteId: fonte.verbeteId, nome: quem } }),
  })
  return null
}
