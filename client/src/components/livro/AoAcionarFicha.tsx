/**
 * "AO ACIONAR" (automação dos acionáveis, fatia d1, 19/12/2026; plano `docs/design/mecanicas/automacao-dos-acionaveis/
 * PLANO.md` §4): a seção da ficha da alavanca, da válvula, da roda, do painel, do disjuntor e do pino Alavanca.
 * De cima para baixo, na ordem em que o olho lê:
 * 1. a frase pronta ("Ao puxar: fechar a Grande Comporta. Puxar de novo: abre.");
 * 2. a lista, uma linha por evento (o verbo que alterna, o número, o interruptor, o "⋯");
 * 3. "Ligar a um evento": o próximo clique no mapa escolhe o alvo, e o menu junto dele, a frase;
 * 4. "Quem aciona" e o "Mais opções" fechado.
 * Só edita: rodar a lista ("Acionar agora", o toque do jogador) é da fatia (e).
 */
import { useShallow } from 'zustand/react/shallow'
import { fraseDaLista, partesDoEfeito, type GestoDoAcionavel } from '../../regras/automacao/frases'
import { EFEITOS_MAX } from '../../regras/automacao/limites'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { useAdventureStore } from '../../stores/adventureStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { automacaoDe, useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import { armarLigacao, desarmarLigacao, DONO_DA_LIGACAO } from '../aoAcionar/ligarAoEvento'
import { LinhaDoEfeito } from '../aoAcionar/LinhaDoEfeito'
import { OpcoesDoAcionavel } from '../aoAcionar/OpcoesDoAcionavel'
import * as R from '../aoAcionar/rotulosDoAoAcionar'
import { IconeDoLivro } from './icones'
import '../aoAcionar/aoAcionar.css'

/** Separa o verbo do resto dentro da lista de textos (nenhum dos dois tem este caractere). */
const SEPARADOR = '\u0000'
const SEM_ESTADOS: readonly EstadoDoMundo[] = []

export interface AoAcionarFichaProps {
  acionavel: AcionavelDoMapa
  gesto: GestoDoAcionavel
}

export function AoAcionarFicha({ acionavel, gesto }: AoAcionarFichaProps) {
  const automacao = useMapStore((s) => automacaoDe(s.map, acionavel))
  const estados = useAdventureStore((s) => s.adventure?.estados) ?? SEM_ESTADOS
  // Só textos (comparados um a um): o tique da vida troca o mapa a toda hora e a ficha não precisa refazer à toa.
  const [frase, ...linhas] = useMapStore(
    useShallow((s) => {
      const a = automacaoDe(s.map, acionavel)
      const nomeDe = (efeito: Parameters<typeof nomeDoAlvo>[1]) => nomeDoAlvo(s.map, efeito, { estados })
      return [fraseDaLista(a, nomeDe, gesto), ...(a?.efeitos ?? []).map((efeito) => {
        const { verbo, resto } = partesDoEfeito(efeito, nomeDe(efeito))
        return `${verbo}${SEPARADOR}${resto}`
      })]
    }),
  )
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_LIGACAO)
  const efeitos = automacao?.efeitos ?? []
  const cheio = efeitos.length >= EFEITOS_MAX
  return (
    <section className="lb-section lb-ao-acionar">
      <p className="lb-ao-acionar__frase" aria-live="polite">
        {frase}
      </p>
      {efeitos.length === 0 && <p className="lb-ao-acionar__dica">{R.dicaSemEvento(gesto)}</p>}
      {efeitos.length > 0 && (
        <ol className="lb-ao-acionar__lista">
          {efeitos.map((efeito, indice) => {
            const [verbo = '', resto = ''] = (linhas[indice] ?? '').split(SEPARADOR)
            return <LinhaDoEfeito key={`${indice}-${efeito.tipo}-${efeito.alvo}`} acionavel={acionavel} indice={indice} efeito={efeito} verbo={verbo} resto={resto} estados={estados} />
          })}
        </ol>
      )}
      <button
        type="button"
        data-ligar-evento=""
        className={armado ? 'gr-bt gr-bt--latao' : 'gr-bt'}
        disabled={cheio && !armado}
        aria-describedby={cheio ? 'lb-ao-acionar-cheio' : undefined}
        onClick={() => (armado ? desarmarLigacao() : armarLigacao(acionavel))}
      >
        <IconeDoLivro nome={armado ? 'x' : 'elo'} />
        {armado ? R.CANCELAR : efeitos.length === 0 ? R.LIGAR : R.LIGAR_MAIS}
      </button>
      {cheio && (
        <p className="lb-field__hint" id="lb-ao-acionar-cheio">
          {R.NO_TETO}
        </p>
      )}
      <OpcoesDoAcionavel acionavel={acionavel} automacao={automacao} gesto={gesto} estados={estados} />
    </section>
  )
}
