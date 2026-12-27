import { gravarTempo, gravarVerbete, lerTempo, lerVerbete } from '../../lib/preparo/disco'
import { juntarTempos, juntarVerbetes } from '../../lib/preparo/juntarMudancas'
import type { Tempo, Verbete } from '../../lib/preparo/tipos'
import { avisarDuasVersoes } from './duasVersoes'
import { umaPorVezNoApp } from './umaPorVezNoApp'

/**
 * GRAVAR SEM PASSAR POR CIMA DA OUTRA JANELA. O Livro do mestre e o Prelúdio em
 * janela própria têm cada um a sua memória, e a gravação espera 800 ms: nesse
 * meio, o arquivo já pode ser outro. Antes de gravar, relê o disco e junta as
 * duas mudanças (`lib/preparo/juntarMudancas.ts`), uma gravação de cada vez
 * entre as janelas do app. O mesmo parágrafo mudado nas duas fica com as duas
 * versões, e o mestre é avisado.
 */

/** Cada verbete como esta janela o viu no disco pela última vez: é a partir dele que se sabe o que mudou aqui e o que mudou lá. */
const vistosNoDisco = new Map<string, Verbete>()

export function lembrarDoDisco(verbete: Verbete): void {
  vistosNoDisco.set(verbete.id, verbete)
}

/** Esquece tudo, menos o que ainda não foi gravado: esse ainda vai se juntar ao disco. */
export function esquecerODisco(menos: ReadonlySet<string> = new Set()): void {
  for (const id of [...vistosNoDisco.keys()]) if (!menos.has(id)) vistosNoDisco.delete(id)
}

/** `naTela` lê a memória de agora; `porNaTela` recebe o que a outra janela tinha mudado, já junto com o que se digitou no meio. */
export function gravarVerbeteJunto(id: string, naTela: () => Verbete | undefined, porNaTela: (junto: Verbete) => void): Promise<void> {
  return umaPorVezNoApp(`verbete:${id}`, async () => {
    const lido = await lerVerbete(id)
    // Um Labirinto mais novo gravou por cima: este não sabe escrever aquele formato.
    if (lido.estado === 'somenteLeitura') throw new Error(lido.aviso)
    const minha = naTela()
    if (minha === undefined) return
    const base = vistosNoDisco.get(id)
    let bateu = false
    const aoBater = () => {
      bateu = true
    }
    const junto = base === undefined || lido.estado !== 'ok' || lido.valor.id !== id ? minha : juntarVerbetes(base, minha, lido.valor, aoBater)
    await gravarVerbete(junto)
    vistosNoDisco.set(id, junto)
    const agora = naTela()
    const naTelaJunto = agora === undefined ? undefined : juntarVerbetes(minha, agora, junto, aoBater)
    if (naTelaJunto !== undefined && naTelaJunto !== agora) porNaTela(naTelaJunto)
    if (bateu) avisarDuasVersoes(junto.titulo || 'Sem nome')
  })
}

/** A mudança (`de` → `para`) entra no que está no disco agora. Devolve o que ficou gravado. */
export function gravarTempoJunto(de: Tempo, para: Tempo): Promise<Tempo> {
  return umaPorVezNoApp('tempo', async () => {
    const lido = await lerTempo()
    if (lido.estado === 'somenteLeitura') throw new Error(lido.aviso)
    const junto = lido.estado === 'ok' ? juntarTempos(de, para, lido.valor) : para
    await gravarTempo(junto)
    return junto
  })
}
