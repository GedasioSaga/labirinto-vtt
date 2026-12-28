import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { noOcioso } from '../../lib/noOcioso'
import { preparoLigado } from '../../lib/preparo/chave'
import { ouvirALista } from './listaMudou'
import { useMapaNaTela } from './mapaNaTela'

/**
 * "PARA POSICIONAR" no editor (24/12/2026, plano P6): só isto mora no pacote
 * principal. O índice do Prelúdio (um arquivo pequeno) diz, com o editor já
 * folgado, se o mapa aberto é de uma moldura e ainda tem o que pôr; só
 * então a lista e o Prelúdio baixam. Abrir um mapa qualquer não paga nada.
 */

const PRAZO_DO_OCIOSO_MS = 1500

const Lista = lazy<ComponentType<{ chave: string }>>(() =>
  import('./ParaPosicionar').then(
    (modulo) => ({ default: modulo.ParaPosicionar }),
    // O pedaço não veio (o app foi atualizado com ele aberto): a lista espera a próxima abertura.
    () => ({ default: () => null }),
  ),
)

/** O mapa deste arquivo na lista do Prelúdio; `null` = não é de moldura nenhuma, ou já está tudo posto. */
async function chaveComPendencia(caminho: string): Promise<string | null> {
  const { lerIndiceDoPreparo } = await import('../../lib/preparo/disco')
  const lido = await lerIndiceDoPreparo()
  if (lido.estado !== 'ok' && lido.estado !== 'somenteLeitura') return null
  const pastas = new Set(caminho.split(/[\\/]/))
  return lido.valor?.mapasDasMolduras?.find((um) => um.itens.length > 0 && pastas.has(um.chave))?.chave ?? null
}

export function ParaPosicionarNoEditor() {
  const caminho = useMapaNaTela((tela) => tela.caminho)
  const [chave, setChave] = useState<string | null>(null)
  const ligado = preparoLigado()
  useEffect(() => {
    setChave(null)
    if (!ligado || caminho === null) return
    let vivo = true
    const conferir = () => {
      void chaveComPendencia(caminho).then(
        (achada) => {
          if (vivo) setChave(achada)
        },
        // Sem o índice não há lista: o editor segue como sempre.
        () => undefined,
      )
    }
    const desistir = noOcioso(conferir, PRAZO_DO_OCIOSO_MS)
    // O mestre volta da janela do Prelúdio: a moldura pode ter mandado mais um cartão para o mapa já aberto.
    window.addEventListener('focus', conferir)
    // E o Prelúdio ao lado do mapa, nesta mesma janela, acabou de ligar o mapa a uma moldura.
    const pararDeOuvir = ouvirALista(conferir)
    return () => {
      vivo = false
      desistir()
      pararDeOuvir()
      window.removeEventListener('focus', conferir)
    }
  }, [ligado, caminho])
  if (chave === null) return null
  return (
    <Suspense fallback={null}>
      <Lista key={chave} chave={chave} />
    </Suspense>
  )
}
