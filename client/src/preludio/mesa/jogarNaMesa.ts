import { sessaoGuardada } from '../../lib/preparo/sessaoDoMapa'
import type { LigaCena, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { raizLida } from './catalogo'
import { cenasQueAbrem } from './mapasDaSessao'
import type { MesaAgora } from './mesaAgora'
import { perguntarQualMapa } from './perguntas'
import { abrirNaMesaPeloPreludio } from './ponte'

/**
 * "JOGAR ESTA SESSÃO" ABRE O MAPA (24/12/2026): marca a sessão em jogo e abre a
 * primeira cena ligada que ainda existe. Sem nenhuma, pergunta "Qual mapa?",
 * liga o escolhido à sessão e abre. O mapa que não abriu, ou a pergunta de que
 * o mestre desistiu, deixa tudo como estava: nada ligado, nada em jogo.
 */

function mesmoLugar(a: LigaCena, b: LigaCena): boolean {
  return a.chave === b.chave && a.sceneId === b.sceneId && a.pinoId === b.pinoId
}

/** Liga a cena à sessão, uma vez só. */
export function ligarCena(sessaoId: string, cena: LigaCena): void {
  usePreludio.getState().mudarVerbete(sessaoId, (atual) => {
    const cenas = atual.liga?.cenas ?? []
    return cenas.some((uma) => mesmoLugar(uma, cena)) ? atual : { ...atual, liga: { fichas: atual.liga?.fichas ?? [], cenas: [...cenas, cena] } }
  })
}

/** Tira a cena que este Jogar ligou: o mapa não abriu. */
function desligarCena(sessaoId: string, cena: LigaCena): void {
  usePreludio.getState().mudarVerbete(sessaoId, (atual) =>
    atual.liga === undefined ? atual : { ...atual, liga: { ...atual.liga, cenas: atual.liga.cenas.filter((uma) => !mesmoLugar(uma, cena)) } },
  )
}

/** Voltar a um mapa da sessão que já está na mesa (ou foi o último) não tira o mestre da cena em que ele parou. */
function ondeParou(cenas: readonly LigaCena[], mesa: MesaAgora): LigaCena | undefined {
  if (mesa.t !== 'aberto' && mesa.t !== 'ultimo') return undefined
  const { alvo } = mesa.cena
  return cenas.some((cena) => cena.chave === alvo.chave) ? alvo : undefined
}

const NAO_GRAVOU = 'O Prelúdio ainda não gravou o que você escreveu, e por isso o mapa não abriu. Veja o aviso do rodapé e tente de novo.'

/** Joga (ou volta a jogar) a sessão. Devolve o motivo quando não deu; `null` = abriu, ou o mestre desistiu. */
export async function jogarNaMesa(sessao: Verbete, mesa: MesaAgora): Promise<string | null> {
  const loja = usePreludio.getState
  // O Prelúdio de tela cheia sai quando o mapa abre: nada pode ficar por gravar.
  if (!(await loja().salvarPendentes())) return NAO_GRAVOU
  const jaEmJogo = loja().emJogo
  const ligadas = loja().verbetes.get(sessao.id)?.liga?.cenas ?? []
  const parou = jaEmJogo === sessao.id ? ondeParou(ligadas, mesa) : undefined
  // A cena em que ele parou vem antes; a que está na tela agora nem precisa de disco.
  const { cenas, porQue } = parou !== undefined && mesa.t === 'aberto' ? { cenas: [parou], porQue: null } : await cenasQueAbrem(parou === undefined ? ligadas : [parou, ...ligadas])
  const escolhida =
    porQue === null
      ? null
      : await perguntarQualMapa({ titulo: 'Qual mapa?', descricao: `${porQue} O que você escolher fica ligado a ela, e o próximo Jogar já abre nele.`, sessaoId: sessao.id })
  const alvo = escolhida ?? cenas.at(0)
  if (alvo === undefined) return null

  const onde = { chave: alvo.chave, cena: alvo.sceneId, raiz: raizLida(alvo.chave) }
  const sessaoDeAntes = sessaoGuardada(loja(), onde)
  const jaLigada = ligadas.some((cena) => mesmoLugar(cena, alvo))
  /** Só o que este Jogar mudou volta. */
  const desfazer = async (): Promise<string | null> => {
    if (escolhida !== null && !jaLigada) desligarCena(sessao.id, alvo)
    const daSessao = sessaoGuardada(loja(), onde) === sessao.id && sessaoDeAntes !== sessao.id ? await loja().ligarSessaoAoMapa(alvo.chave, sessaoDeAntes, onde) : null
    const doJogo = loja().emJogo === sessao.id && jaEmJogo !== sessao.id ? await loja().jogarSessao(jaEmJogo) : null
    return daSessao ?? doJogo
  }
  const desistir = async (motivo: string): Promise<string> => {
    await desfazer()
    return motivo
  }

  if (escolhida !== null) ligarCena(sessao.id, escolhida)
  // O mestre escolheu o mapa para esta sessão: o Roteiro dele abre nela. Senão, só o mapa que ainda não tem sessão.
  if (escolhida !== null || sessaoDeAntes === null) {
    const motivo = await loja().ligarSessaoAoMapa(alvo.chave, sessao.id, onde)
    if (motivo !== null) return desistir(motivo)
  }
  if (!(await loja().salvarPendentes())) return desistir(NAO_GRAVOU)
  if (jaEmJogo !== sessao.id) {
    const motivo = await loja().jogarSessao(sessao.id)
    if (motivo !== null) return desistir(motivo)
  }
  return (await abrirNaMesaPeloPreludio(alvo)) === 'abriu' ? null : desfazer()
}
