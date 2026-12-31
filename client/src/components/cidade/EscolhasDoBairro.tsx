import { PALETAS_DO_IMPERIO } from '../../regras/cidade/imperio/estilos'
import { PALETAS } from '../../regras/cidade/modelos'
import { useMapStore } from '../../stores/mapStore'
import type { EscolhasDoBairro as Escolhas, PaletaDoBairro } from '../../types/mapa/cidade'
import { Toggle } from '../Toggle'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'


function CorDosTelhados({ valor, aoMudar }: { readonly valor: PaletaDoBairro; readonly aoMudar: (paleta: PaletaDoBairro) => void }) {
  // Cada império tem os telhados da terra dele.
  const estilo = useMapStore((s) => s.map.cidade?.imperio?.estilo)
  const paletas = estilo === undefined ? PALETAS : PALETAS_DO_IMPERIO.filter((p) => p.estilo === estilo)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">
        Cor dos telhados
        <output>{paletas.find((p) => p.id === valor)?.nome}</output>
      </p>
      <GrupoDeEscolha
        rotulo="Cor dos telhados"
        className="lb-cidade-cores"
        opcaoClassName="lb-cidade-cor"
        opcoes={paletas.map((p) => ({ valor: p.id, nome: p.nome }))}
        valor={valor}
        aoEscolher={aoMudar}
        desenhar={(id) => (
          <span className="lb-cidade-cor__tons" aria-hidden="true">
            {paletas.find((p) => p.id === id)?.tons.slice(0, 4).map(([, cor], i) => <span key={i} style={{ background: cor }} />)}
          </span>
        )}
      />
    </div>
  )
}

export function EscolhasDoBairro({ chave, valor, paleta, novo = false, semCor = false, aoMudar, aoTrocarACor }: {
  /** Outro bairro escolhido: as réguas começam de novo, com os valores dele. */
  readonly chave: string
  readonly valor: Escolhas
  readonly paleta: PaletaDoBairro
  /** O cartão do próximo bairro: o campo em volta ainda não está decidido. */
  readonly novo?: boolean
  /** A cor sai de outra escolha, como a classe do bairro da capital. */
  readonly semCor?: boolean
  readonly aoMudar: (muda: Partial<Escolhas>, juntar?: string) => void
  readonly aoTrocarACor: (paleta: PaletaDoBairro) => void
}) {
  // Na cidade branca e azul a cor é uma só, a do cartão da cidade.
  const deTelhas = useMapStore((s) => s.map.cidade?.estilo === undefined)
  return (
    <>
      {deTelhas && !semCor && <CorDosTelhados valor={paleta} aoMudar={aoTrocarACor} />}
      <Regua key={`aperto-${chave}`} id="lb-cidade-distancia" rotulo="Distância" menos="Espaçado" mais="Apertado" valor={valor.aperto} aoMudar={(aperto, juntar) => aoMudar({ aperto }, juntar)} />
      <Regua key={`torto-${chave}`} id="lb-cidade-tracado" rotulo="Traçado" menos="Reto" mais="Torto" valor={valor.torto} aoMudar={(torto, juntar) => aoMudar({ torto }, juntar)} />
      <Regua key={`tamanho-${chave}`} id="lb-cidade-tamanho" rotulo="Tamanho das casas" menos="Pequenas" mais="Grandes" valor={valor.tamanho} aoMudar={(tamanho, juntar) => aoMudar({ tamanho }, juntar)} />
      <div className="lb-field">
        <Toggle label="Becos" checked={valor.becos} describedBy="lb-cidade-becos-dica" onChange={(becos) => aoMudar({ becos })} />
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-becos-dica">Caminhos de terra pelo meio do quarteirão</p>
      </div>
      <div className="lb-field">
        <Toggle label="Pátio" checked={valor.patio} describedBy="lb-cidade-patio-dica" onChange={(patio) => aoMudar({ patio })} />
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-patio-dica">Largo calçado onde sobra espaço; sem ele, vira pomar</p>
      </div>
      <div className="lb-field">
        <Toggle label="Praça" checked={valor.praca === true} describedBy="lb-cidade-praca-dica" onChange={(praca) => aoMudar({ praca })} />
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-praca-dica">Fonte, bancos e feira onde as ruas se cruzam no meio</p>
      </div>
      <div className="lb-field">
        <Toggle label="Campo em volta" checked={valor.campo ?? novo} describedBy="lb-cidade-campo-dica" onChange={(campo) => aoMudar({ campo })} />
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-campo-dica">{novo && valor.campo === undefined ? 'Roças e árvores no capim livre. Perto de outras coisas, nasce desligado' : 'Roças e árvores no capim livre, nunca em cima do que já está no mapa'}</p>
      </div>
    </>
  )
}
