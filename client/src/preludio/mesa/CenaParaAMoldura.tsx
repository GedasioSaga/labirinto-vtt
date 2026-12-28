import { useEffect, useMemo, useRef, useState } from 'react'
import { compararTitulos } from '../../lib/preparo/enciclopedia'
import { donoDaCena, type MapaDaMoldura, type QualMoldura } from '../../lib/preparo/mapaDaMoldura'
import type { LigaCena } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { nomesDaMoldura, useQuadros } from '../quadro/estadoDosQuadros'
import { cenaUnica, raizDoMapa, type MapaNoCatalogo } from './catalogo'

/**
 * QUAL CENA PARA A MOLDURA (28/12/2026): o segundo passo do "Usar um mapa meu",
 * na mesma janela da lista de mapas. Cada cena é de uma moldura só: a que já tem
 * dona diz qual é, e trocar pergunta antes. Quem grava é quem abriu a pergunta.
 */

interface Troca {
  readonly cena: LigaCena
  readonly dono: MapaDaMoldura
}

interface CenaParaAMolduraProps {
  mapa: MapaNoCatalogo
  daMoldura: QualMoldura
  aoEscolher: (alvo: LigaCena) => void
  aoVoltar: () => void
}

export function CenaParaAMoldura({ mapa, daMoldura, aoEscolher, aoVoltar }: CenaParaAMolduraProps) {
  const registros = usePreludio((estado) => estado.mapasDasMolduras)
  const quadros = useQuadros((estado) => estado.lista)
  const unica = cenaUnica(mapa)
  const raiz = raizDoMapa(mapa)
  const trocaDa = (cena: LigaCena): Troca | null => {
    const dono = donoDaCena(registros, cena.chave, cena.sceneId, raiz, daMoldura)
    return dono === undefined ? null : { cena, dono }
  }
  const [troca, setTroca] = useState<Troca | null>(() => (unica === null ? null : trocaDa(unica)))
  const cenas = useMemo(() => [...(mapa.cenas ?? [])].sort((a, b) => compararTitulos(a.trilha, b.trilha)), [mapa])

  // O passo troca dentro da mesma janela, e o botão clicado some: sem isto o foco cairia na página de trás.
  const passo = useRef<HTMLDivElement>(null)
  useEffect(() => {
    passo.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [troca])

  if (troca !== null) {
    const { moldura, quadro } = nomesDaMoldura(quadros, troca.dono)
    return (
      <div ref={passo} className="pr-qual-cena">
        <p className="pr-qual-cena__dona">
          {unica === null ? 'Esta cena' : 'Este mapa'} já é da moldura {moldura}
          {quadro === null ? '' : ` (do quadro ${quadro})`}. Se trocar, a moldura {moldura} fica sem mapa.
        </p>
        <div className="pr-qual-cena__pe">
          <button type="button" className="gr-bt gr-bt--latao" onClick={() => aoEscolher(troca.cena)}>
            Trocar para esta moldura
          </button>
          <button type="button" className="gr-bt gr-bt--fantasma" onClick={() => (unica === null ? setTroca(null) : aoVoltar())}>
            Escolher outra
          </button>
        </div>
      </div>
    )
  }

  const escolher = (cena: LigaCena) => {
    const daOutra = trocaDa(cena)
    if (daOutra === null) aoEscolher(cena)
    else setTroca(daOutra)
  }
  return (
    <div ref={passo} className="pr-qual-cena">
      <ul className="pr-escolha pr-qual-mapa" aria-label="Cenas">
        {cenas.map(({ id, trilha }) => {
          const cena: LigaCena = { chave: mapa.chave, sceneId: id }
          const daOutra = trocaDa(cena)
          return (
            <li key={id}>
              <button type="button" className="pr-escolha__item pr-qual-mapa__item" onClick={() => escolher(cena)}>
                <span className="pr-qual-mapa__nome">{trilha || 'Cena sem nome'}</span>
                {daOutra !== null && <span className="pr-escolha__detalhe">Da moldura {nomesDaMoldura(quadros, daOutra.dono).moldura}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="pr-qual-cena__pe">
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoVoltar}>
          Voltar aos mapas
        </button>
      </div>
    </div>
  )
}
