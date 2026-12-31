/** MAIS ESCOLHAS, aba Caminho: o fio que liga pinos em ordem, com número, até onde o grupo passou e o que as jogadoras veem dele. */
import { useMemo } from 'react'
import { CORES_DE_TRILHA } from '../../regras/pinos/intencoes'
import { MOSTRAR_A_TRILHA, ligarNaTrilha, mudarTrilha, novaTrilha, passosDaTrilha, porTrilha, progressoDaTrilha, tirarTrilha } from '../../regras/pinos/trilha'
import { PIN_NOME_MAX_LENGTH } from '../../lib/pins'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import { trilhasDasOutrasCenas, ultimoPassoNasOutrasCenas } from '../../stores/trilhasDasCenas'
import type { Pin } from '../../types/map'
import { corDe } from './AparenciaDoPino'
import { BotaoDePino, BotaoDeTraco, Escolha } from './pecas'

const nomeDo = (pin: Pin | undefined): string => pin?.nome?.trim() || 'pino sem nome'

export function CaminhosDoPino({ pin, irAte }: { pin: Pin; irAte: (pinId: string) => void }) {
  const [trilhas, pins] = [useMapStore((s) => s.map.trilhasDePinos), useMapStore((s) => s.map.pins)]
  const ligando = useMaoDosPinos((s) => s.ligando)
  const { mudarPinosNoMapa: mudar } = useMapStore.getState()
  const criar = (): void => {
    const nova = novaTrilha(crypto.randomUUID(), `Caminho ${(trilhas?.length ?? 0) + 1}`, trilhas?.length ?? 0)
    mudar((map) => ligarNaTrilha(porTrilha(map, nova), nova.id, pin.id))
    useMaoDosPinos.getState().ligar(nova.id)
  }
  const [adventure, activeSceneId, cache] = [useAdventureStore((s) => s.adventure), useAdventureStore((s) => s.activeSceneId), useAdventureStore((s) => s.cache)]
  const deFora = useMemo(() => {
    const daqui = new Set((trilhas ?? []).map(({ id }) => id))
    const vistas = new Map(trilhasDasOutrasCenas({ adventure, activeSceneId, cache }).filter(({ trilha }) => !daqui.has(trilha.id)).map((uma) => [uma.trilha.id, uma]))
    return [...vistas.values()]
  }, [adventure, activeSceneId, cache, trilhas])
  /** O mesmo caminho nesta cena: a cara é a dele, e o número segue de onde parou lá. */
  const continuar = (id: string): void => {
    const vinda = deFora.find(({ trilha }) => trilha.id === id)?.trilha
    if (vinda !== undefined) mudar((map) => ligarNaTrilha(porTrilha(map, { ...vinda, passos: [] }), id, pin.id, ultimoPassoNasOutrasCenas(id)))
  }
  return (
    <>
      <p className="pn-gr-nota">Um caminho liga pinos em ordem, com um fio e números. Serve para uma trilha de pistas ou os passos de uma missão.</p>
      {(trilhas ?? []).map((trilha) => {
        const passos = passosDaTrilha(trilha, pins)
        const { feitos, total, proximo } = progressoDaTrilha(trilha, pins)
        const nesta = ligando === trilha.id
        return (
          <section key={trilha.id} className="pn-trilha" style={corDe(trilha.cor)}>
            <div className="pn-trilha__topo">
              <input className="pn-gr-texto pn-trilha__nome" value={trilha.nome} maxLength={PIN_NOME_MAX_LENGTH} aria-label="Nome do caminho" onChange={(e) => mudar((map) => mudarTrilha(map, trilha.id, { nome: e.target.value }), `trilha-nome:${trilha.id}`)} />
              <BotaoDeTraco
                mini
                nome="Apagar o caminho"
                traco="lixo"
                onClick={() => {
                  if (nesta) useMaoDosPinos.getState().ligar(null)
                  mudar((map) => tirarTrilha(map, trilha.id))
                }}
              />
            </div>
            <div className="pn-trilha__anda">
              {passos.map(({ pin: passo, n }) => {
                const feito = (passo.mesa?.abriram?.length ?? 0) > 0
                return (
                  <button key={passo.id} type="button" className="pn-trilha__passo" data-feito={feito ? '' : undefined} data-aqui={passo.id === pin.id ? '' : undefined} onClick={() => irAte(passo.id)}>
                    <i>{n}</i>
                    <span>{nomeDo(passo)}</span>
                    <small>{feito ? 'passaram' : ''}</small>
                  </button>
                )
              })}
            </div>
            <p className="pn-gr-nota">
              {total === 0
                ? 'Vazio. Ligue os pinos na ordem.'
                : feitos === total
                  ? 'O grupo passou por todos.'
                  : `O grupo passou por ${feitos} de ${total}. O próximo é “${nomeDo(pins.find(({ id }) => id === proximo))}”.`}
            </p>
            <div className="pn-linha">
              <BotaoDePino mini onClick={() => mudar((map) => ligarNaTrilha(map, trilha.id, pin.id, ultimoPassoNasOutrasCenas(trilha.id)))}>
                {trilha.passos.some(({ pinId }) => pinId === pin.id) ? 'Tirar este pino' : 'Pôr este pino no fim'}
              </BotaoDePino>
              <BotaoDePino mini traco={nesta ? 'certo' : 'fio'} aria-pressed={nesta} onClick={() => useMaoDosPinos.getState().ligar(nesta ? null : trilha.id)}>
                {nesta ? 'Pronto' : 'Ligar clicando no mapa'}
              </BotaoDePino>
            </div>
            <Escolha nome="O que eles veem do fio" valor={trilha.mostrar} opcoes={MOSTRAR_A_TRILHA.map(({ id, nome }) => [id, nome] as const)} aoMudar={(mostrar) => mudar((map) => mudarTrilha(map, trilha.id, { mostrar }))} />
            <div className="pn-cores pn-cores--mini">
              {CORES_DE_TRILHA.map((cor) => (
                <button key={cor} type="button" className="pn-cor" aria-label={`Cor do fio ${cor}`} aria-pressed={trilha.cor === cor} style={corDe(cor)} onClick={() => mudar((map) => mudarTrilha(map, trilha.id, { cor }))} />
              ))}
            </div>
          </section>
        )
      })}
      <BotaoDePino traco="mais" onClick={criar}>
        Novo caminho
      </BotaoDePino>
      {deFora.length > 0 && (
        <label className="pn-gr-campo">
          <span className="pn-gr-campo__rot">Continuar um caminho de outra cena</span>
          <select className="pn-gr-texto" value="" onChange={(e) => continuar(e.target.value)}>
            <option value="">Escolha o caminho</option>
            {deFora.map(({ cena, trilha }) => (
              <option key={trilha.id} value={trilha.id}>
                {`${trilha.nome} (${cena})`}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  )
}
