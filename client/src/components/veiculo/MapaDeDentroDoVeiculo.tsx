import { useId, useState } from 'react'
import { useAdventureStore } from '../../stores/adventureStore'
import type { VeiculoNoPainel } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { avisarCorpoNaParede } from '../../stores/avisoDoCorpoNaParede'
import { useFollowStore } from '../../stores/followStore'
import { useMapStore } from '../../stores/mapStore'
import { porOConves } from '../../stores/megaestruturas/fazerAMega'
import { useToastStore } from '../../stores/toastStore'
import type { Token } from '../../types/map'
import { irParaAMesa } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import { Toggle } from '../Toggle'
import { ViagemDoVeiculo } from './ViagemDoVeiculo'
import './veiculo.css'

interface MapaDeDentroProps {
  token: Token
  painel: VeiculoNoPainel
  caminhoDoMapa: string | null
}

const fichas = (n: number): string => (n === 1 ? '1 pessoa' : `${n} pessoas`)
const nomeDe = (token: Token): string => (token.name.trim() === '' ? 'Ficha sem nome' : token.name)

/**
 * O MAPA DE DENTRO DO VEÍCULO (V1, 26/12/2026): criar a cena de dentro ou usar uma que já existe, ir para ela, ver quem está
 * lá e tirar todos. A porta nasce presa no veículo e anda com ele. O que não dá para fazer agora diz ali mesmo por quê, com o
 * botão que resolve.
 */
export function MapaDeDentroDoVeiculo({ token, painel, caminhoDoMapa }: MapaDeDentroProps) {
  return (
    <section className="lb-section lb-dentro" aria-label="Mapa de dentro">
      <span className="lb-label">Mapa de dentro</span>
      {painel.dentro === null ? <SemMapa token={token} painel={painel} caminhoDoMapa={caminhoDoMapa} /> : <ComMapa token={token} painel={painel} dentro={painel.dentro} />}
    </section>
  )
}

function SemMapa({ token, painel, caminhoDoMapa }: MapaDeDentroProps) {
  const [escolhendo, setEscolhendo] = useState(false)
  const [levantando, setLevantando] = useState(false)
  const [escolhida, setEscolhida] = useState('')
  const avisar = useToastStore.getState().push
  const cena = painel.cenas.find((c) => c.sceneId === escolhida) ?? painel.cenas[0]

  const nome = token.name.trim() === '' ? 'Dentro do veículo' : `${token.name.trim()} por dentro`
  const ehCidade = token.corpo?.objeto.mobilia === 'cidadeQueAnda'

  const criarOConves = async () => {
    setLevantando(true)
    const deu = await porOConves(token, nome, caminhoDoMapa)
    setLevantando(false)
    avisar(deu ? 'info' : 'error', deu ? `Cena "${nome}" criada, com o convés, as casas, a casa das máquinas e a ponte de comando.` : 'Não deu para criar o convés.')
  }
  const criar = () => {
    if (useAdventureStore.getState().criarMapaDeDentro(token.id, nome, caminhoDoMapa) === null) {
      avisar('error', 'Não deu para criar o mapa de dentro.')
      return
    }
    avisar('info', `Cena "${nome}" criada. A entrada está presa no veículo e anda com ele.`)
  }
  const usar = () => {
    if (cena === undefined) return
    if (useAdventureStore.getState().usarCenaDeDentro(token.id, cena.sceneId)) avisar('info', `"${cena.nome}" agora é o mapa de dentro. A saída é o pino "Saída" que está nela.`)
    else avisar('error', `Não deu para usar "${cena.nome}".`)
  }

  return (
    <>
      <p className="lb-dentro__texto">
        {painel.portaPerdida
          ? 'A entrada não leva mais a lugar nenhum: ela ou a cena de dentro foi apagada. Crie outro mapa ou escolha uma cena.'
          : ehCidade
            ? 'Um lugar para os jogadores andarem enquanto a cidade anda por aqui. O convés pronto usa o tamanho, o estado e a cor dela, e o resto das escolhas de Megaestruturas.'
            : 'Um lugar para os jogadores andarem enquanto o veículo anda por aqui. Você desenha como qualquer cena.'}
      </p>
      {ehCidade && (
        <button type="button" className="lb-btn lb-btn--primary lb-btn--block" disabled={levantando} onClick={() => void criarOConves()}>
          {levantando ? 'Levantando…' : 'Criar o convés pronto'}
        </button>
      )}
      <button type="button" className={ehCidade ? 'lb-btn lb-btn--block' : 'lb-btn lb-btn--primary lb-btn--block'} disabled={levantando} onClick={criar}>
        {ehCidade ? 'Criar uma cena vazia' : 'Criar mapa de dentro'}
      </button>
      {painel.cenas.length === 0 ? (
        <>
          <span className="lb-label">Para usar uma cena que já existe, crie outra em Cenas primeiro.</span>
          <LinkDoLivro rotulo="Ir para Cenas" aoClicar={irParaAMesa('cenas')} />
        </>
      ) : escolhendo ? (
        <div className="lb-dentro__escolha">
          <label className="lb-field">
            <span className="lb-label">Cena que vira o mapa de dentro</span>
            <select className="lb-input" autoFocus value={cena?.sceneId ?? ''} onChange={(event) => setEscolhida(event.target.value)}>
              {painel.cenas.map((c) => (
                <option key={c.sceneId} value={c.sceneId}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="lb-dentro__botoes">
            <button type="button" className="lb-btn" onClick={usar}>
              Usar esta cena
            </button>
            <button type="button" className="lb-btn lb-btn--ghost" onClick={() => setEscolhendo(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="lb-btn lb-btn--block" onClick={() => setEscolhendo(true)}>
          Usar uma cena que já existe
        </button>
      )}
    </>
  )
}

function ComMapa({ token, painel, dentro }: Omit<MapaDeDentroProps, 'caminhoDoMapa'> & { dentro: NonNullable<VeiculoNoPainel['dentro']> }) {
  const presoId = useId()
  const tripulacaoId = useId()
  const { lotacao, nomeDaCena, jogadoresDentro } = painel
  const contaTripulacao = token.veiculo?.contaTripulacao === true

  const irParaDentro = () => {
    // Trocar de cena à mão desliga o "Seguir", como na lista de Cenas.
    useFollowStore.getState().stop()
    useAdventureStore.getState().switchScene(dentro.sceneId)
  }
  const tirarTodos = () => {
    const quantos = useAdventureStore.getState().tirarTodosDoVeiculo(token.id)
    // Quem não saiu não está na cena de fora: o aviso só olha quem está.
    avisarCorpoNaParede(useAdventureStore.getState().activeSceneId, lotacao.dentro.map(({ token: quem }) => quem.id))
    useToastStore.getState().push(quantos === 0 ? 'error' : 'info', quantos === 0 ? 'Não deu para tirar ninguém.' : `${fichas(quantos)} ao lado do veículo.`)
  }

  return (
    <>
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={irParaDentro}>
        Ir para dentro
      </button>
      <span className="lb-label">Cena: {dentro.nome}. Os jogadores entram pela porta presa no veículo.</span>
      <ViagemDoVeiculo token={token} fundo={dentro.fundo} irParaDentro={irParaDentro} />
      <span className="lb-label">Dentro agora</span>
      {lotacao.dentro.length === 0 ? (
        <span className="lb-label">Ninguém.</span>
      ) : (
        <ul className="lb-dentro__lista">
          {lotacao.dentro.map(({ token: quem, cena, conta }) => (
            <li key={`${cena.sceneId ?? ''}-${quem.id}`}>
              <span className="lb-party__name">{nomeDe(quem)}</span>
              <small>
                {cena.sceneId !== dentro.sceneId && nomeDaCena(cena.sceneId)}
                {cena.sceneId !== dentro.sceneId && !conta && ' · '}
                {!conta && 'tripulação'}
              </small>
            </li>
          ))}
        </ul>
      )}
      <Toggle
        label="Contar a tripulação"
        checked={contaTripulacao}
        describedBy={tripulacaoId}
        onChange={(conta) => useMapStore.getState().contarTripulacao(token.id, conta)}
      />
      <span className="lb-label" id={tripulacaoId}>
        {contaTripulacao ? 'NPC lá dentro também ocupa lugar.' : 'Só ficha de jogador ocupa lugar lá dentro.'}
      </span>
      {jogadoresDentro > 0 && (
        <button type="button" className="lb-btn lb-btn--block" onClick={tirarTodos}>
          Tirar todos aqui
        </button>
      )}
      <button
        type="button"
        className="lb-btn lb-btn--ghost lb-btn--block"
        disabled={jogadoresDentro > 0}
        aria-describedby={presoId}
        onClick={() => useAdventureStore.getState().desligarMapaDeDentro(token.id)}
      >
        Desligar o mapa de dentro
      </button>
      <span className="lb-label" id={presoId}>
        {jogadoresDentro > 0 ? `Para desligar, use Tirar todos aqui: ${fichas(jogadoresDentro)} de jogador lá dentro.` : 'A cena continua na aventura, só sem a entrada.'}
      </span>
    </>
  )
}
