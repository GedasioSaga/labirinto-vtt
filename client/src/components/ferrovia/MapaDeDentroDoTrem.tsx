import { useId } from 'react'
import { comMudancaNaViagem, viagemDe } from '../../regras/veiculo/viagem'
import { useAdventureStore } from '../../stores/adventureStore'
import { dentroDoTremNoPainel, type DentroDoTremNoPainel } from '../../stores/aventura/fatiaDoDentroDoTrem'
import { avisarCorpoNaParede } from '../../stores/avisoDoCorpoNaParede'
import { useFollowStore } from '../../stores/followStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Trem } from '../../types/mapa/trens'
import { Toggle } from '../Toggle'
import { Regua } from '../TrilhosControls'
import '../veiculo/veiculo.css'

/**
 * O MAPA DE DENTRO DO METRÔ (28/12/2026), em Montar: criar a cena dos vagões, ir para ela, ver quem está lá, tirar todos, e o que se sente
 * na viagem. Os jogadores entram e saem pela porta do trem; não há pino nenhum para o mestre cuidar.
 */
interface Props {
  trem: Trem
  /** Só do mapa solto, que vira aventura ao ganhar a segunda cena. */
  caminhoDoMapa: string | null
}

const FORCAS = [
  { qual: 'fundo', nome: 'Paredes do túnel passando' },
  { qual: 'balanco', nome: 'Balanço lá dentro' },
  { qual: 'som', nome: 'Som lá dentro' },
] as const

const pessoas = (n: number): string => (n === 1 ? '1 jogador' : `${n} jogadores`)

export function MapaDeDentroDoTrem({ trem, caminhoDoMapa }: Props) {
  const map = useMapStore((s) => s.map)
  const adventure = useAdventureStore((s) => s.adventure)
  const activeSceneId = useAdventureStore((s) => s.activeSceneId)
  const cache = useAdventureStore((s) => s.cache)
  const pasta = useAdventureStore((s) => s.pasta)
  const dentro = dentroDoTremNoPainel({ adventure, activeSceneId, cache, pasta }, map, trem)

  const criar = (): void => {
    const nome = trem.nome === undefined || trem.nome.trim() === '' ? 'Dentro do metrô' : `${trem.nome.trim()} por dentro`
    const criada = useAdventureStore.getState().criarDentroDoTrem(trem.id, nome, caminhoDoMapa)
    useToastStore.getState().push(criada === null ? 'error' : 'info', criada === null ? 'Não deu para criar o mapa de dentro.' : `Cena "${nome}" criada, com uma sala por vagão.`)
  }

  return (
    <section className="lb-section lb-dentro" aria-label="Mapa de dentro">
      <span className="lb-label">Mapa de dentro</span>
      {dentro === null ? (
        <>
          <p className="lb-dentro__texto">Uma cena com os vagões, para os jogadores andarem de um ao outro enquanto o metrô roda. Eles entram e saem pela porta aberta, na estação.</p>
          <button type="button" className="lb-btn lb-btn--compact" onClick={criar}>
            Criar mapa de dentro
          </button>
        </>
      ) : (
        <ComMapa trem={trem} dentro={dentro} />
      )}
    </section>
  )
}

function ComMapa({ trem, dentro }: { trem: Trem; dentro: DentroDoTremNoPainel }) {
  const presoId = useId()
  const andandoId = useId()
  const { mudarTrem } = useMapStore.getState()
  const { jogadores, quem } = dentro
  const viagem = viagemDe(trem.viagem)

  const irParaDentro = (): void => {
    // Trocar de cena à mão desliga o "Seguir", como na lista de Cenas.
    useFollowStore.getState().stop()
    useAdventureStore.getState().switchScene(dentro.sceneId)
  }
  const tirarTodos = (): void => {
    const quantos = useAdventureStore.getState().tirarTodosDoTrem(trem.id)
    // Quem não saiu não está na cena de fora: o aviso só olha quem está.
    avisarCorpoNaParede(useAdventureStore.getState().activeSceneId, quem.map(({ token }) => token.id))
    useToastStore.getState().push(quantos === 0 ? 'error' : 'info', quantos === 0 ? 'Não deu para tirar ninguém.' : `${pessoas(quantos)} ao lado do metrô.`)
  }

  return (
    <>
      <div className="lb-trem__linha">
        <button type="button" className="lb-btn lb-btn--compact" onClick={irParaDentro}>
          Ir para dentro
        </button>
        {jogadores > 0 && (
          <button type="button" className="lb-btn lb-btn--compact" onClick={tirarTodos}>
            Tirar todos aqui
          </button>
        )}
      </div>
      <span className="lb-label">Cena: {dentro.nome}</span>
      {quem.length === 0 ? (
        <span className="lb-label">Ninguém lá dentro agora.</span>
      ) : (
        <ul className="lb-dentro__lista" aria-label="Quem está lá dentro">
          {quem.map(({ token, vagao }) => (
            <li key={token.id}>
              <span className="lb-party__name">{token.name.trim() === '' ? 'Ficha sem nome' : token.name}</span>
              <small>Vagão {vagao + 1}</small>
            </li>
          ))}
        </ul>
      )}
      {dentro.carroSemSala && <p className="lb-field__hint">Há carro que entrou no trem depois, sem sala lá dentro: quem entra por ele cai no vagão mais perto.</p>}
      <Toggle label="Deixar sair com o trem andando" checked={trem.saiAndando === true} describedBy={andandoId} onChange={(liga) => mudarTrem(trem.id, ({ saiAndando: _antes, ...resto }) => (liga ? { ...resto, saiAndando: true } : resto))} />
      <span className="lb-label" id={andandoId}>
        {trem.saiAndando === true ? 'Eles saem quando quiserem, menos dentro do túnel.' : 'Só com o metrô parado e a porta aberta.'}
      </span>
      {FORCAS.map(({ qual, nome }) => (
        <Regua
          key={qual}
          id={`lb-trem-dentro-${qual}`}
          rotulo={nome}
          valor={viagem[qual]}
          min={0}
          max={100}
          passo={10}
          texto={viagem[qual] === 0 ? 'Desligado' : `${viagem[qual]}%`}
          onChange={(valor) => mudarTrem(trem.id, ({ viagem: antes, ...resto }) => comAViagem(resto, comMudancaNaViagem(antes, { [qual]: valor })), `dentro-${qual}`)}
        />
      ))}
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={jogadores > 0} aria-describedby={presoId} onClick={() => useAdventureStore.getState().desligarDentroDoTrem(trem.id)}>
        Desligar o mapa de dentro
      </button>
      <span className="lb-label" id={presoId}>
        {jogadores > 0 ? `Para desligar, use Tirar todos aqui: ${pessoas(jogadores)} lá dentro.` : 'A cena continua na aventura, só sem a entrada.'}
      </span>
    </>
  )
}

/** Igual à fábrica em tudo, o campo não fica no arquivo. */
const comAViagem = (trem: Trem, viagem: Trem['viagem']): Trem => (viagem === undefined ? trem : { ...trem, viagem })
