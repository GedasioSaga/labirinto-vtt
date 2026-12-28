import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { guardarAdiados, lerAdiados } from '../../lib/livros/adiadosDaSaude'
import { agruparSaude, type CartaDoLote, type FilaDaSaude } from '../../lib/livros/gruposDaSaude'
import type { AntesDaCarta, RespostaDoLote } from '../../lib/livros/respostasDaSaude'
import type { AchadoDaSaude } from '../../lib/livros/saude'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { confirmarCorrecao, desfazerCorrecao } from '../../stores/correcaoEmLote'
import { useToastStore } from '../../stores/toastStore'
import { contarCartas, contarFichas, PerguntaDoLote } from './PerguntaDoLote'
import './corrigirEmLote.css'

/**
 * "CORRIGIR EM LOTE" da Saúde da ficha (o dono, 31/10: "você vai fazer em lote,
 * pegando o que mais se parece um com outro e vai me perguntando qual é a ideia
 * por trás"): os textos que a batalha não lê, de todas as fichas, juntados por
 * semelhança, UMA pergunta por vez. Cada resposta grava o grupo inteiro de uma
 * vez, com um Desfazer só. Parar no meio não perde nada: o respondido já está
 * gravado e o pulado fica lembrado neste computador.
 */
export interface CorrigirEmLoteProps {
  achados: readonly AchadoDaSaude[]
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg
  pastaId: string
  onParar: () => void
}

/** O último grupo gravado: o que o Desfazer devolve. */
interface UltimoGrupo {
  antes: readonly AntesDaCarta[]
  fichas: number
  /** As cartas que ficaram de fora dele e foram para depois: o Desfazer as traz de volta à pergunta. */
  adiadas: readonly string[]
}

export function CorrigirEmLote({ achados, personagens, sistema, pastaId, onParar }: CorrigirEmLoteProps) {
  const [adiados, setAdiados] = useState(() => lerAdiados(pastaId))
  const [passadas, setPassadas] = useState(0)
  const [ultimo, setUltimo] = useState<UltimoGrupo | null>(null)
  const [recado, setRecado] = useState('')
  /** Gravando: a fila de antes fica na tela, parada, até tudo mudar junto (senão a pergunta piscava com o resto do grupo). */
  const [parada, setParada] = useState<FilaDaSaude | null>(null)
  const tituloRef = useRef<HTMLHeadingElement>(null)
  // Parada, não reagrupa: as fichas novas chegam no meio da gravação, e a fila delas só aparece depois.
  const fila = useMemo(() => parada ?? agruparSaude(achados, personagens, sistema, adiados), [parada, achados, personagens, sistema, adiados])
  const { grupos, puladas } = fila
  const grupo = grupos.at(0)
  const chave = grupo?.chave

  // Pergunta nova (ou o fim da fila): o leitor de tela e o teclado começam pelo título dela.
  useEffect(() => tituloRef.current?.focus(), [chave])

  const adiar = (marcas: ReadonlySet<string>) => setAdiados(guardarAdiados(pastaId, marcas, achados))

  /**
   * Um passo que mexe no disco: trava a tela, mantém o foco nela e conta a falha
   * com a pergunta como estava. `passo` devolve o que a tela mostra depois.
   */
  const gravando = async (passo: () => Promise<() => void>, falha: string) => {
    if (parada !== null) return
    setParada(fila)
    tituloRef.current?.focus()
    let mostrar = () => {}
    try {
      mostrar = await passo()
    } catch (erro) {
      useToastStore.getState().push('error', `${falha}: ${motivoDaFalhaDeDisco(erro)}`)
    }
    // Gravar, reler as fichas e desenhar a pergunta nova de uma vez só travava a tela: a pergunta fica para o passo seguinte.
    await new Promise((pronto) => setTimeout(pronto))
    mostrar()
    setParada(null)
  }

  const aplicar = (cartas: readonly CartaDoLote[], fora: readonly CartaDoLote[], resposta: RespostaDoLote) =>
    gravando(async () => {
      const antes = await confirmarCorrecao(pastaId, personagens, sistema, cartas, resposta)
      if (antes.length === 0) return () => setRecado('Nada gravado: o texto destas cartas mudou enquanto você respondia.')
      const adiadas = fora.map((carta) => carta.marca)
      return () => {
        if (adiadas.length > 0) adiar(new Set([...adiados, ...adiadas]))
        setUltimo({ antes, adiadas, fichas: new Set(antes.map((deAntes) => deAntes.personagemId)).size })
        setPassadas(passadas + 1)
        setRecado('')
      }
    }, 'Não deu para gravar a correção')

  const desfazer = (grupoGravado: UltimoGrupo) =>
    gravando(async () => {
      const voltaram = await desfazerCorrecao(pastaId, grupoGravado.antes)
      return () => {
        if (grupoGravado.adiadas.length > 0) adiar(new Set([...adiados].filter((marca) => !grupoGravado.adiadas.includes(marca))))
        setUltimo(null)
        setPassadas(Math.max(0, passadas - 1))
        setRecado(voltaram === 0 ? 'Nada a desfazer: estas cartas já mudaram depois.' : `Desfeito: ${contarCartas(voltaram)} como antes.`)
      }
    }, 'Não deu para desfazer')

  const pular = (cartas: readonly CartaDoLote[]) => {
    adiar(new Set([...adiados, ...cartas.map((carta) => carta.marca)]))
    setPassadas(passadas + 1)
    setRecado('')
  }

  const reverAsPuladas = () => {
    adiar(new Set())
    setPassadas(0)
    setRecado('')
  }

  /** O Esc é do lote: volta para a Saúde, e o livro não fecha atrás (`MundoDoLivro` olha o `defaultPrevented`). */
  const aoTeclar = (evento: KeyboardEvent<HTMLElement>) => {
    if (evento.key !== 'Escape' || evento.defaultPrevented) return
    evento.preventDefault()
    if (parada === null) onParar()
  }

  return (
    <div className="mu-lote" onKeyDown={aoTeclar}>
      <div className="mu-lote__estado" role="status">
        {ultimo !== null && (
          <p className="mu-lote__feito">
            Gravado em {contarCartas(ultimo.antes.length)} de {contarFichas(ultimo.fichas)} (cópia de antes: rpg.json.antes-da-correcao).{' '}
            <button type="button" className="mu-bt mu-bt--p" disabled={parada !== null} onClick={() => void desfazer(ultimo)}>
              Desfazer
            </button>
          </p>
        )}
        {recado !== '' && <p className="mu-lote__feito">{recado}</p>}
      </div>
      {grupo === undefined ? (
        <section className="mu-cartao mu-lote__fim" aria-labelledby="mu-lote-fim">
          <h3 className="mu-lote__fim-tit" id="mu-lote-fim" ref={tituloRef} tabIndex={-1}>
            {puladas === 0 ? 'Acabou' : `Você pulou ${contarCartas(puladas)}`}
          </h3>
          <p className="mu-pg-nota">{puladas === 0 ? 'A batalha automática já lê tudo o que está nas fichas desta pasta.' : 'Elas continuam como estavam. Dá para rever agora ou voltar outro dia: o app lembra quais são.'}</p>
          <div className="mu-pg-acoes">
            {puladas > 0 && (
              <button type="button" className="mu-bt mu-bt--latao" disabled={parada !== null} onClick={reverAsPuladas}>
                Rever as puladas
              </button>
            )}
            <button type="button" className="mu-bt" onClick={onParar}>
              Voltar à Saúde
            </button>
          </div>
        </section>
      ) : (
        <PerguntaDoLote
          key={grupo.chave}
          grupo={grupo}
          sistema={sistema}
          numero={passadas + 1}
          total={passadas + grupos.length}
          parada={parada !== null}
          tituloRef={tituloRef}
          onAplicar={(cartas, fora, resposta) => void aplicar(cartas, fora, resposta)}
          onPular={pular}
          onParar={onParar}
        />
      )}
    </div>
  )
}
