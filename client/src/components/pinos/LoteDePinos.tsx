/** VÁRIOS PINOS ESCOLHIDOS, na lista ou no mapa (o laço e o Shift+clique): a tira que muda todos de uma vez, num passo só do desfazer. */
import { CORES_DO_PINO_NOVO, GRUPOS_DE_PINOS } from '../../regras/pinos/intencoes'
import { comRegra, mudarPinos } from '../../regras/pinos/mudar'
import { colarEstiloNosPinos, pinosEscolhidos } from '../../stores/gestosDosPinos'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import type { Pin } from '../../types/map'
import { corDe } from './AparenciaDoPino'
import { BotaoDePino, BotaoDeTraco } from './pecas'

/** As cores que cabem na tira. */
const CORES_NA_TIRA = 6

export function LoteDePinos() {
  const [daLista, noMapa] = [useMaoDosPinos((s) => s.escolhidos), useMapStore((s) => s.selection)]
  const ids = pinosEscolhidos(daLista, noMapa)
  const copiado = useMaoDosPinos((s) => s.copiado !== null)
  const pins = useMapStore((s) => s.map.pins)
  const escolhidos = pins.filter(({ id, estilo }) => estilo !== undefined && ids.includes(id))
  if (escolhidos.length < 2) return null
  const daqui = escolhidos.map(({ id }) => id)
  const todos = (muda: (pin: Pin) => Pin): void => useMapStore.getState().mudarPinosNoMapa((map) => mudarPinos(map, daqui, muda))
  const escondidos = escolhidos.every(({ regra }) => regra?.escondido !== undefined)
  return (
    <div className="pn-lote" role="toolbar" aria-label="Pinos escolhidos" style={{ pointerEvents: 'auto' }}>
      <strong className="pn-lote__conta">{daqui.length} pinos</strong>
      <div className="pn-cores">
        {CORES_DO_PINO_NOVO.slice(0, CORES_NA_TIRA).map((cor) => (
          <button key={cor} type="button" className="pn-cor" aria-label={`Cor ${cor}`} style={corDe(cor)} onClick={() => todos((pin) => ({ ...pin, cor }))} />
        ))}
      </div>
      <select
        className="pn-gr-texto"
        aria-label="Mudar a camada de pinos"
        value=""
        onChange={(e) => {
          const grupo = GRUPOS_DE_PINOS.find(({ id }) => id === e.target.value)?.id
          if (grupo !== undefined) todos((pin) => comRegra(pin, { grupo }))
        }}
      >
        <option value="">Camada</option>
        {GRUPOS_DE_PINOS.map(({ id, nome }) => (
          <option key={id} value={id}>
            {nome}
          </option>
        ))}
      </select>
      <BotaoDePino mini traco={escondidos ? 'olho' : 'cego'} onClick={() => todos((pin) => comRegra(pin, { escondido: escondidos ? undefined : { casas: 2 } }))}>
        {escondidos ? 'Mostrar' : 'Esconder'}
      </BotaoDePino>
      <BotaoDePino mini traco="pincel" disabled={!copiado} onClick={() => colarEstiloNosPinos(daqui)}>
        Colar estilo
      </BotaoDePino>
      <BotaoDePino mini traco="lixo" onClick={() => useMapStore.getState().mudarPinosNoMapa((map) => ({ ...map, pins: map.pins.filter(({ id, locked }) => locked === true || !daqui.includes(id)) }))}>
        Apagar
      </BotaoDePino>
      <BotaoDeTraco mini nome="Largar os pinos escolhidos" traco="fechar" onClick={() => (daLista.length > 0 ? useMaoDosPinos.getState().escolher([]) : useMapStore.getState().setSelection([]))} />
    </div>
  )
}
