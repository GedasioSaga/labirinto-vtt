import { useId } from 'react'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { jeitoDe, JEITOS_DE_ANDAR } from '../../regras/movimento/jeito'
import { FAIXA_DA_ALTURA, JEITOS_ESPECIAIS } from '../../regras/movimento/leitura'
import { NOME_DO_JEITO, resumoDoMovimento } from '../../regras/movimento/rotulo'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import type { JeitoDeAndar, JeitoEspecial } from '../../types/mapa/movimento'
import type { CartaoDoToken } from '../livro/FichaDoToken'
import { ehFichaDeJogador } from '../vida/soltarJeito'
import { CampoDeCasas } from './CampoDeCasas'
import './movimento.css'

/** O que muda na mesa com cada jeito. A parede segura todos: por isso ela só aparece no voo, onde alguém duvidaria. */
const O_QUE_ELA_ATRAVESSA: Readonly<Record<JeitoDeAndar, string>> = {
  andar: 'Água que barra, barranco, abismo e móvel no caminho seguram a ficha.',
  nadar: 'Passa pela água que barra. Na lava, não.',
  voar: 'Passa por cima de água, barranco, abismo e do que não for mais alto que ela. Parede segura.',
  escalar: 'Sobe barranco e móvel de até 1 casa. Água que barra e abismo seguram.',
}

const VERBO: Readonly<Record<JeitoEspecial, string>> = { nadar: 'Nadar', voar: 'Voar', escalar: 'Escalar' }

/** A ficha é, ou pode vir a ser, de quem joga? O NPC do mestre não troca de jeito pela tela de ninguém. */
function podeSerDeJogador(token: Token): boolean {
  return token.npc !== true || ehFichaDeJogador(token)
}

/** Jeito de andar e altura da ficha (22/12/2026, item 22). */
export function MovimentoDaFichaControls({ token }: { token: Token }) {
  const mudar = useMapStore((s) => s.mudarMovimentoDaFicha)
  const id = useId()
  const jeito = jeitoDe(token)
  const doDono = token.movimento?.doDono ?? []

  function trocarJeito(novo: JeitoDeAndar): void {
    if (novo === jeito) return
    // Pousou: a altura do voo sai junto, senão a ficha ficava parada no ar.
    mudar(token.id, { jeito: novo === 'andar' ? undefined : novo, ...(jeito === 'voar' ? { altura: undefined } : {}) })
  }

  return (
    <div className="lb-movimento">
      <div className="lb-field">
        <span className="lb-label" id={`${id}-jeito`}>
          Como a ficha anda
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={`${id}-jeito`} aria-describedby={`${id}-frase`}>
          {JEITOS_DE_ANDAR.map((opcao) => (
            <button key={opcao} type="button" role="radio" aria-checked={opcao === jeito} className="lb-seg__option" onClick={() => trocarJeito(opcao)}>
              {NOME_DO_JEITO[opcao]}
            </button>
          ))}
        </div>
        <p className="lb-movimento__frase" id={`${id}-frase`}>
          {O_QUE_ELA_ATRAVESSA[jeito]}
        </p>
      </div>

      <CampoDeCasas
        rotulo="Altura (casas)"
        valor={alturaDaFicha(token)}
        // Quem voa está sempre no ar; as outras descem até o chão.
        minimo={jeito === 'voar' ? FAIXA_DA_ALTURA.minimo : 0}
        maximo={FAIXA_DA_ALTURA.maximo}
        passo={1}
        onChange={(altura) => mudar(token.id, { altura: altura > 0 ? altura : undefined }, `altura:${token.id}`)}
      />

      {podeSerDeJogador(token) && (
        <div className="lb-field">
          <span className="lb-label" id={`${id}-dono`}>
            O jogador pode ligar
          </span>
          <div className="lb-seg" role="group" aria-labelledby={`${id}-dono`}>
            {JEITOS_ESPECIAIS.map((opcao) => (
              <button
                key={opcao}
                type="button"
                aria-pressed={doDono.includes(opcao)}
                className="lb-seg__option"
                onClick={() => mudar(token.id, { doDono: doDono.includes(opcao) ? doDono.filter((j) => j !== opcao) : [...doDono, opcao] })}
              >
                {VERBO[opcao]}
              </button>
            ))}
          </div>
          <p className="lb-movimento__frase">
            {doDono.length === 0 ? 'Marcado, o jogador liga e desliga no botão direito da ficha dele.' : 'Ele liga e desliga no botão direito da ficha dele.'}
          </p>
        </div>
      )}
    </div>
  )
}

/** O cartão "Movimento" da ficha do token. */
export function cartaoDoMovimento(token: Token): CartaoDoToken[] {
  return [
    {
      id: 'movimento',
      rotulo: 'Movimento',
      icone: 'seta',
      resumo: resumoDoMovimento(token),
      ligado: token.movimento !== undefined,
      corpo: <MovimentoDaFichaControls token={token} />,
    },
  ]
}
