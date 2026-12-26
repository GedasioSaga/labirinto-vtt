import { CampanhasESistemas } from './campanhas/CampanhasESistemas'
import { ListaDeVerbetes } from './enciclopedia/ListaDeVerbetes'
import { LugaresEmRegioes } from './enciclopedia/pastas/LugaresEmRegioes'
import { TIPOS_COM_PASTAS, VerbetesEmPastas } from './enciclopedia/pastas/VerbetesEmPastas'
import { PaginaDoVerbete } from './enciclopedia/PaginaDoVerbete'
import { Escrita } from './escrita/Escrita'
import { usePreludio, type Lugar } from './estado/preludio'
import { Quadros } from './quadro/Quadros'
import { Sessoes } from './sessoes/Sessoes'
import { Teia } from './teia/Teia'
import { LinhaDoTempo } from './tempo/LinhaDoTempo'

/**
 * O PALCO: a página de cada lugar do Prelúdio, menos o Início (que é de cada
 * tela: a cheia tem a importação e a cópia, o painel ao lado do mapa tem a
 * lista). A mesma na tela cheia, na janela e no painel.
 */
export type LugarDoPalco = Exclude<Lugar, { readonly secao: 'inicio' }>

/**
 * O quadro (da lista ou o da sessão) e a Teia ocupam o palco inteiro: quem rola e aproxima são eles. A sessão aberta
 * também (F3c): lado a lado, cada lado rola por conta própria; em abas, o roteiro rola dentro da sessão.
 */
export function classeDoPalco(lugar: Lugar): string {
  const inteiro = lugar.secao === 'teia' || (lugar.secao === 'quadros' && lugar.quadroId !== null) || (lugar.secao === 'sessoes' && lugar.sessaoId !== null)
  return `pr-palco${inteiro ? ' pr-palco--quadro' : ''}`
}

export function Palco({ lugar, naJanela }: { lugar: LugarDoPalco; naJanela: boolean }) {
  const carga = usePreludio((estado) => estado.carga)
  if (carga.t !== 'pronta') {
    return (
      <p className="pr-quieto pr-palco__abrindo" role="status">
        {carga.t === 'falhou' ? carga.aviso : 'Abrindo o Prelúdio…'}
      </p>
    )
  }
  switch (lugar.secao) {
    case 'enciclopedia':
      if (lugar.verbeteId !== null) return <PaginaDoVerbete key={lugar.verbeteId} id={lugar.verbeteId} />
      if (lugar.tipo === 'lugar') return <LugaresEmRegioes key={lugar.tipo} />
      if (lugar.tipo !== 'todos' && TIPOS_COM_PASTAS.includes(lugar.tipo)) return <VerbetesEmPastas key={lugar.tipo} tipo={lugar.tipo} />
      return <ListaDeVerbetes key={lugar.tipo} tipo={lugar.tipo} />
    case 'sessoes':
      return <Sessoes sessaoId={lugar.sessaoId} aba={lugar.aba} alvo={lugar.alvo} />
    case 'quadros':
      return <Quadros quadroId={lugar.quadroId} alvo={lugar.alvo} />
    case 'campanhas':
      return <CampanhasESistemas naJanela={naJanela} />
    case 'tempo':
      return <LinhaDoTempo />
    case 'teia':
      return <Teia />
    case 'escrita':
      return <Escrita paginaId={lugar.paginaId} />
  }
}
