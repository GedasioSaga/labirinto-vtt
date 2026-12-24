import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { lerIndiceDasPastas, type PastaDeMapas } from '../../lib/pastasDeMapas'
import { pastaDeMesmoNome } from '../../lib/preparo/doVerbeteParaOMapa'
import type { Campanha } from '../../lib/preparo/tipos'
import type { PedidoDeMapa } from '../janela/protocolo'
import { urlDaMidia, useRaizDaMidia } from '../midia'
import type { ConteudoDaMoldura } from './fazerMapaDaMoldura'

/**
 * A PERGUNTA DO "FAZER UM MAPA DAQUI": só o que o app não tem como saber. A
 * imagem grande da moldura é a planta? E, com a campanha ainda sem pasta de
 * mapas, onde o mapa mora (a escolhida passa a ser a da campanha). O padrão das
 * duas já vem marcado: um clique basta.
 */

export type RespostaDoMapa = Pick<PedidoDeMapa, 'pasta' | 'fundo'>

const NENHUMA = 'nenhuma'
const NOVA = 'nova'
const PASTA = 'pasta:'

export interface PerguntaDoMapaProps {
  nome: string
  conteudo: ConteudoDaMoldura
  campanha: Campanha | null
  /** Faz o mapa. Devolve o motivo quando não deu. */
  aoFazer: (resposta: RespostaDoMapa) => Promise<string | null>
  aoDispensar: () => void
}

export function PerguntaDoMapa({ nome, conteudo, campanha, aoFazer, aoDispensar }: PerguntaDoMapaProps) {
  const { fundo } = conteudo
  const [comFundo, setComFundo] = useState(fundo?.parecePlanta === true)
  const [pastas, setPastas] = useState<readonly PastaDeMapas[] | null>(null)
  /** `null` = o mestre não mexeu: vale o padrão. */
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [fazendo, setFazendo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const titulo = useId()
  const raiz = useRaizDaMidia()
  const imagem = raiz === null || fundo === null ? null : urlDaMidia(raiz, fundo.midia)

  useEffect(() => {
    let vivo = true
    void lerIndiceDasPastas().then(({ indice }) => {
      if (vivo) setPastas(indice.pastas)
    })
    return () => {
      vivo = false
    }
  }, [])

  // A pasta da campanha pode ter sido apagada na lista de mapas: aí a pergunta volta.
  const daCampanha = pastas?.find((pasta) => pasta.id === campanha?.pastaId)
  const mesmoNome = campanha === null || pastas === null ? null : pastaDeMesmoNome(pastas, campanha.nome)
  const padrao = mesmoNome !== null ? `${PASTA}${mesmoNome.id}` : campanha === null ? NENHUMA : NOVA
  const valor = escolhida ?? padrao

  const pasta = (): RespostaDoMapa['pasta'] => {
    if (daCampanha !== undefined) return { id: daCampanha.id }
    if (valor === NOVA && campanha !== null) return { nova: campanha.nome }
    return valor.startsWith(PASTA) ? { id: valor.slice(PASTA.length) } : null
  }

  const fazer = async () => {
    if (fazendo || pastas === null) return
    setFazendo(true)
    setErro(null)
    const motivo = await aoFazer({ pasta: pasta(), fundo: comFundo && fundo !== null ? fundo.midia : null })
    // Deu certo: quem abriu a pergunta já a fechou.
    if (motivo === null) return
    setFazendo(false)
    setErro(motivo)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'Escape' || fazendo) return
    evento.preventDefault()
    evento.stopPropagation()
    aoDispensar()
  }

  return (
    <div className="pr-pergunta pr-pergunta-do-mapa" role="dialog" aria-labelledby={titulo} onKeyDown={aoTeclar}>
      <p id={titulo} className="pr-pergunta__texto">
        A moldura vira o mapa <b>{nome}</b>.
      </p>
      <form
        onSubmit={(evento) => {
          evento.preventDefault()
          void fazer()
        }}
      >
        {fundo !== null && (
          <label className="pr-pergunta-do-mapa__fundo">
            {imagem !== null && <img src={imagem} alt="" draggable={false} />}
            <input type="checkbox" checked={comFundo} disabled={fazendo} onChange={(evento) => setComFundo(evento.target.checked)} />
            <span>
              Usar esta imagem de fundo
              <small>Serve para planta ou mapa. Os jogadores não a veem até você mostrar o fundo.</small>
            </span>
          </label>
        )}
        {pastas !== null && daCampanha === undefined && (
          <label className="pr-campo">
            <span className="pr-campo__rotulo">{campanha === null ? 'Pasta de mapas' : `Pasta de mapas de ${campanha.nome}`}</span>
            <select className="pr-campo__entrada" value={valor} disabled={fazendo} onChange={(evento) => setEscolhida(evento.target.value)}>
              {campanha !== null && mesmoNome === null && <option value={NOVA}>Criar a pasta {campanha.nome}</option>}
              {pastas.map((uma) => (
                <option key={uma.id} value={`${PASTA}${uma.id}`}>
                  {uma.nome}
                </option>
              ))}
              <option value={NENHUMA}>Fora das pastas</option>
            </select>
          </label>
        )}
        <div className="pr-pergunta__linha pr-pergunta-do-mapa__pe">
          <button type="submit" className="gr-bt gr-bt--p gr-bt--primario" autoFocus disabled={fazendo || pastas === null} aria-busy={fazendo}>
            {fazendo ? 'Fazendo o mapa…' : 'Fazer o mapa'}
          </button>
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" disabled={fazendo} onClick={aoDispensar}>
            Agora não
          </button>
        </div>
      </form>
      {erro !== null && (
        <p className="pr-pergunta__erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
