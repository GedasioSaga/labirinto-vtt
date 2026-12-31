/**
 * A LISTA "ONDE CADA UM ESTÁ" da aba População (Cidade viva, parte 2, B8, 27/12/2026): cada pessoa da cidade, o que faz agora e onde, com o
 * "Ir" que leva o mapa até ela. Quem o grupo conhece vem primeiro; a gente de fundo não tem nome e vem por sala. Só do mestre. Fechada, a
 * ficha não monta o miolo e a conta não roda. O DIA, TARDE E NOITE (30/12/2026) abre na hora do mapa; nas outras duas, a lista diz onde cada um
 * estaria, sem mexer no mapa.
 */
import { useMemo, useState } from 'react'
import { horaDaCena } from '../../lib/periodo'
import { nomeParaBusca } from '../../lib/mobilia/doGrupoDoObjeto/busca'
import { moradiaDaCena } from '../../regras/moradia/quemMoraOnde'
import type { OndeEsta } from '../../regras/populacao/ondeEsta'
import { resumoDaHora } from '../../regras/populacao/ondeEstaria'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, cenasDaVida } from '../../stores/vidaStore'
import type { Periodo } from '../../types/map'
import type { Cidade } from '../../types/populacao'
import { PEGAR_O_PINCEL } from '../gente/rotulosDaZona'
import { Botao } from '../grimorio/Botao'
import { CampoSeg } from '../grimorio/CampoSeg'
import { CampoTexto } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { useCidadeQueAindaConta } from './cenaDaqui'
import './eventos.css'
import { CenaContadaNoutra } from './EventosDaCidade'
import { irAteOLugar, useOndeCadaUmEsta } from './ondeEstao'
import { pegarOPincelZona } from './pegarOPincel'
import * as O from './rotulosDeOndeEsta'

/** Quantas linhas de cada vez: a vila cheia passa de 200, e a lista se refaz a cada 2 s. */
const LINHAS_POR_VEZ = 60
const BUSCA_MAX = 60

export function OndeCadaUmEsta({ cidade }: { cidade: Cidade }) {
  return (
    <FichaDaPagina id="pop-onde" titulo={O.ONDE_CADA_UM_ESTA} icone="mira" padrao={false} lazy>
      <Lista key={cidade.id} cidade={cidade} />
    </FichaDaPagina>
  )
}

/** Uma linha pronta para a tela e para a busca. */
interface Linha {
  readonly chave: string
  readonly nome: string
  readonly conhecida: boolean
  /** O ofício da pessoa, ou quantos são na sala. */
  readonly oficio: string
  readonly agora: string
  readonly onde: OndeEsta | null
}

function Lista({ cidade }: { cidade: Cidade }) {
  const doGrupo = useAdventureStore(periodoDaSessao)
  const daqui = horaDaCena({ periodoFixo: useMapStore((s) => s.map.periodoFixo) }, doGrupo)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  // `null` = acompanha a hora da cena aberta.
  const [escolhida, setEscolhida] = useState<Periodo | null>(null)
  const hora = escolhida ?? daqui
  const lista = useOndeCadaUmEsta(cidade, hora)
  const resumo = useMemo(() => (populacao === undefined ? null : resumoDaHora(lista, cidade, populacao, cenasDaVida(), hora, hora === daqui ? (map) => horaDaCena(map, doGrupo) : undefined)), [lista, cidade, populacao, hora, daqui, doGrupo])
  const cenas = useAdventureStore((s) => s.adventure?.scenes)
  const contadaNoutra = useCidadeQueAindaConta(cidade) !== null
  const [busca, setBusca] = useState('')
  const [quantas, setQuantas] = useState(LINHAS_POR_VEZ)
  const { pessoas, gente } = useMemo(() => {
    const aberta = cenaAbertaDaVida()
    const moradias = new Map(cenasDaVida().map((c) => [c.sceneId, moradiaDaCena(c.map)]))
    // "Casa da Rosa", com a cena no fim quando não é a aberta.
    const lugarEscrito = ({ sceneId, lugar }: OndeEsta): string => {
      const moradia = moradias.get(sceneId)
      const nome = moradia === undefined ? '' : O.nomeDoLugarDeAgora(lugar, moradia)
      const cena = sceneId === aberta ? '' : (cenas?.find((c) => c.id === sceneId)?.name ?? '')
      return [nome, cena].filter((parte) => parte !== '').join(' · ')
    }
    return {
      pessoas: lista.pessoas.map((p): Linha => {
        const agora = p.onde === null ? O.FORA_DAS_CENAS : p.onde.destino === null ? O.CASA_ABERTA : O.agoraDaPessoa(p, lugarEscrito(p.onde), p.onde.lugar.tipo === 'rua')
        return { chave: p.chave, nome: p.nome, conhecida: p.conhecida, oficio: p.oficio, agora, onde: p.onde }
      }),
      gente: lista.gente.map((g): Linha => ({ chave: g.chave, nome: lugarEscrito(g.onde), conhecida: false, oficio: O.pessoas(g.quantos), agora: '', onde: g.onde })),
    }
  }, [lista, cenas])
  const alvo = nomeParaBusca(busca)
  const passa = (l: Linha): boolean => alvo === '' || nomeParaBusca(`${l.nome} ${l.oficio} ${l.agora}`).includes(alvo)
  const achadas = pessoas.filter(passa)
  const salas = gente.filter(passa)
  if (pessoas.length + gente.length === 0 && hora === daqui) {
    if (contadaNoutra) return <CenaContadaNoutra cidade={cidade} />
    return <Nota ir={{ rotulo: PEGAR_O_PINCEL, onClick: () => pegarOPincelZona() }}>{O.NINGUEM_AQUI}</Nota>
  }
  const buscar = (texto: string): void => {
    setBusca(texto)
    setQuantas(LINHAS_POR_VEZ)
  }
  return (
    <div className="pop-onde">
      <CenaContadaNoutra cidade={cidade} />
      <CampoSeg rotulo={O.HORA} opcoes={O.HORAS} valor={hora} onChange={(nova) => setEscolhida(nova === daqui ? null : nova)} />
      {resumo !== null && <Nota>{`${O.resumoEscrito(resumo)} ${hora === daqui ? O.AGORA_NO_MAPA : O.OUTRA_HORA}`}</Nota>}
      <CampoTexto rotulo={O.BUSCAR} valor={busca} onChange={buscar} placeholder={O.DICA_DA_BUSCA} maxLength={BUSCA_MAX} />
      {achadas.length + salas.length === 0 && busca.trim() !== '' && <p className="pop-vazio">{O.nadaCom(busca.trim())}</p>}
      {achadas.length > 0 && <Linhas rotulo={O.ONDE_CADA_UM_ESTA} linhas={achadas.slice(0, quantas)} />}
      {achadas.length > quantas && (
        <Botao variante="fantasma" tamanho="p" onClick={() => setQuantas(quantas + LINHAS_POR_VEZ)}>
          {O.mostrarMais(achadas.length - quantas)}
        </Botao>
      )}
      {salas.length > 0 && (
        <>
          <h4 className="pop-subtitulo">{O.GENTE_DE_PASSAGEM}</h4>
          <Linhas rotulo={O.GENTE_DE_PASSAGEM} linhas={salas} />
        </>
      )}
    </div>
  )
}

function Linhas({ rotulo, linhas }: { rotulo: string; linhas: readonly Linha[] }) {
  return (
    <ul className="pop-pessoas" aria-label={rotulo}>
      {linhas.map(({ chave, nome, conhecida, oficio, agora, onde }) => (
        <li key={chave} className="pop-pessoa">
          <span className="pop-moradia__ponto" data-estado={conhecida ? 'mora' : 'vazia'} aria-hidden="true" />
          <span className="pop-pessoa__txt">
            <b>{nome}</b>
            <small>{conhecida ? `${oficio} · ${O.O_GRUPO_CONHECE}` : oficio}</small>
            {agora !== '' && <small className="pop-onde__agora">{agora}</small>}
          </span>
          {onde !== null && onde.destino !== null && (
            <Botao tamanho="p" aria-label={O.irAte(nome)} onClick={() => irAteOLugar(onde)}>
              {O.IR}
            </Botao>
          )}
        </li>
      ))}
    </ul>
  )
}
