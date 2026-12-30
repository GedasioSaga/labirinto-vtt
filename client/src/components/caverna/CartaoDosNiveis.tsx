import type { ReactNode } from 'react'
import type { NivelDaCaverna } from '../../regras/caverna/niveis'
import { DEGRAU_DE_FABRICA } from '../../regras/relevo/comACaverna'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { CavernaDoMapa, DegrauDaCaverna } from '../../types/mapa/caverna'
import { Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'

/** OS CARTÕES DOS NÍVEIS (tecla 6) E DO ABISMO (tecla 7): o que o próximo traço pinta, e o que vale para a caverna inteira. */

const ANDARES: readonly { readonly valor: NivelDaCaverna; readonly nome: string }[] = [
  { valor: 'alto', nome: 'Alto' },
  { valor: 'maisAlto', nome: 'Mais alto' },
  { valor: 'fundo', nome: 'Fundo' },
  { valor: 'chao', nome: 'Chão' },
]
const DEGRAUS: readonly { readonly valor: DegrauDaCaverna; readonly nome: string }[] = [{ valor: 1, nome: 'Baixo' }, { valor: 2, nome: 'Médio' }, { valor: 3, nome: 'Alto' }]

export function CartaoDosNiveis({ caverna, children }: { readonly caverna: CavernaDoMapa | undefined; readonly children: ReactNode }) {
  const nivel = useFerramentaDaCaverna((s) => s.nivel)
  const setNivel = useFerramentaDaCaverna((s) => s.setNivel)
  const dizer = useFerramentaDaCaverna((s) => s.dizer)
  const mudarODegrau = useMapStore((s) => s.mudarODegrauDaCaverna)
  return (
    <>
      <Cabeca titulo="Níveis">Vale para a próxima pincelada</Cabeca>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Pintar</p>
        <GrupoDeEscolha rotulo="Nível para pintar" className="lb-seg lb-seg--grid" opcaoClassName="lb-seg__option" opcoes={ANDARES} valor={nivel} aoEscolher={setNivel} />
      </div>
      {children}
      {caverna !== undefined && (
        <div className="lb-field">
          <p className="lb-label lb-cidade-titulo">Altura do degrau</p>
          <GrupoDeEscolha<DegrauDaCaverna> rotulo="Altura do degrau" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={DEGRAUS} valor={caverna.degrau ?? DEGRAU_DE_FABRICA} aoEscolher={(degrau) => dizer(mudarODegrau(degrau))} />
          <p className="lb-field__hint">Vale para todos os níveis desta caverna. O degrau segura a ficha; do alto se vê embaixo, e de baixo se vê a parede.</p>
        </div>
      )}
      <p className="lb-field__hint">Começando na rocha, ele também cava. Começando no chão, fica só no que já está aberto.</p>
    </>
  )
}

export function CartaoDoAbismo({ caverna, children }: { readonly caverna: CavernaDoMapa | undefined; readonly children: ReactNode }) {
  const daMao = useFerramentaDaCaverna((s) => s.aparencia)
  const setAparencia = useFerramentaDaCaverna((s) => s.setAparencia)
  const mudarACaverna = useMapStore((s) => s.mudarACaverna)
  const patamares = (caverna?.aparencia ?? daMao).patamares ?? 1
  return (
    <>
      <Cabeca titulo="Abismo">Vale para a próxima pincelada</Cabeca>
      {children}
      <div>
        <p className="lb-label lb-caverna-rotulo" aria-hidden="true">Beira</p>
        <Regua
          id="lb-caverna-patamares"
          rotulo="Degraus da beira"
          menos="Paredão"
          mais="Em degraus"
          valor={patamares}
          aoMudar={(novo, juntar) => (caverna === undefined ? setAparencia({ patamares: novo }) : mudarACaverna({ aparencia: { patamares: novo } }, juntar))}
        />
      </div>
      <p className="lb-field__hint">O abismo segura a ficha, e quem é empurrado cai. A pincelada desvia de quem já está no chão. Água e lava pintadas dentro dele ficam lá no fundo.</p>
    </>
  )
}
