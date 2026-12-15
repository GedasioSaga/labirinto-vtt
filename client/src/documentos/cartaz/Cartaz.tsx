import type { CSSProperties } from 'react'
import type { ResolverDeImagem } from '../../lib/midia'
import { recorteDoPapel } from '../desenhoDoPapel'
import { sementeDoTexto } from '../resolver'
import type { DocumentoNoFio } from '../tipos'
import { fundoDasManchasDoCartaz } from './desenhoDoCartaz'
import { cartazPadrao, LETRA_DO_CARTAZ, moedaVisivel, RODAPE_PADRAO_DO_CARTAZ, textoVisivel, tintaDoCartaz, TITULO_DO_CARTAZ_SEM_NOME, TITULO_PADRAO_DO_CARTAZ, valorComPontos } from './regrasDoCartaz'
import './cartaz.css'

/**
 * O DESENHO DO CARTAZ DE PROCURADO (pedido do dono de 14/12/2026; plano
 * `docs/planos/mecanicas-novas/PLANO.md` §4). Desenho próprio de cartaz
 * antigo: o papel na cor do mestre, a moldura de fio duplo, o título em letra
 * de cartaz, o retrato com borda, o rodapé entre fios, o nome e o valor. Só
 * fontes do sistema, nenhum emblema, símbolo de moeda nem texto de obra.
 *
 * Desenha SÓ o que o host mandou (`DocumentoNoFio`), como o `Papel`. Tudo se
 * mede pela largura do cartaz (`cqi`), então a prévia do mestre é o mesmo
 * cartaz em ponto menor. O desgaste do papel (manchas, dobras, borda queimada,
 * rasgos) usa as camadas do `Papel`, com a mancha e o tom próprios do cartaz
 * (`desenhoDoCartaz.ts` e `cartaz.css`).
 */

interface CartazProps {
  documento: DocumentoNoFio
  resolver: ResolverDeImagem
  tamanho?: 'cheio' | 'previa'
  /** Id do título, para o diálogo da leitura se nomear por ele. */
  idDoTitulo?: string
}

/** O retrato vazio: a silhueta de busto, na tinta do cartaz. */
function SemRetrato() {
  return (
    <svg className="cartaz__sem-retrato" viewBox="0 0 60 64" aria-hidden="true" focusable="false">
      <circle cx="30" cy="24" r="11" />
      <path d="M8 64c1.5-14 10-21 22-21s20.5 7 22 21" />
    </svg>
  )
}

export function Cartaz({ documento, resolver, tamanho = 'cheio', idDoTitulo }: CartazProps) {
  const cartaz = documento.cartaz ?? cartazPadrao()
  const { desgaste } = documento.extras
  const semente = sementeDoTexto(documento.docId)
  const retrato = resolver(documento.imagemDoPapel)
  const titulo = textoVisivel(cartaz.titulo, TITULO_PADRAO_DO_CARTAZ)
  const rodape = textoVisivel(cartaz.rodape, RODAPE_PADRAO_DO_CARTAZ)
  const moeda = moedaVisivel(cartaz)
  const nome = cartaz.nome.trim()
  const valor = cartaz.valor === '' ? '—' : valorComPontos(cartaz.valor)
  const recortado = desgaste.bordaQueimada || desgaste.rasgos
  const tituloDoDocumento = documento.titulo.trim() === '' ? TITULO_DO_CARTAZ_SEM_NOME : documento.titulo

  // As cores vão em variáveis: o CSS tira delas os fios, a sombra da tinta e o brilho do papel.
  const estilo: CSSProperties & Record<'--cartaz-papel' | '--cartaz-tinta', string> = { '--cartaz-papel': cartaz.cor, '--cartaz-tinta': tintaDoCartaz(cartaz) }
  if (recortado) estilo.clipPath = recorteDoPapel(semente, desgaste, documento.papel)

  const classesDaFolha = ['folha', 'cartaz-folha', recortado && 'folha--recortada', tamanho === 'previa' && 'folha--previa'].filter((classe) => classe !== false).join(' ')
  return (
    <div className={classesDaFolha}>
      {/* A semente das manchas fica à vista no DOM: as provas a põem no nome do print. */}
      <article className={`cartaz${tamanho === 'previa' ? ' cartaz--previa' : ''}`} style={estilo} data-semente={semente}>
        <span className="papel__grao" aria-hidden="true" />
        {desgaste.manchas > 0 && <span className="papel__manchas" aria-hidden="true" style={{ background: fundoDasManchasDoCartaz(semente, desgaste.manchas) }} />}
        {desgaste.dobras && <span className="papel__dobras" aria-hidden="true" />}
        {desgaste.bordaQueimada && <span className="papel__queima" aria-hidden="true" />}
        <span className="cartaz__prego cartaz__prego--esq" aria-hidden="true" />
        <span className="cartaz__prego cartaz__prego--dir" aria-hidden="true" />
        {idDoTitulo !== undefined && (
          <h2 className="papel__so-leitor" id={idDoTitulo}>
            {tituloDoDocumento}
          </h2>
        )}
        <div className="cartaz__moldura">
          {titulo !== null && (
            <p className="cartaz__titulo" style={{ fontSize: `${LETRA_DO_CARTAZ.titulo(titulo)}cqi` }}>
              {titulo}
            </p>
          )}
          <div className="cartaz__retrato">{retrato === null ? <SemRetrato /> : <img src={retrato} alt="Retrato do procurado" draggable={false} />}</div>
          {rodape !== null && (
            <p className="cartaz__rodape" style={{ fontSize: `${LETRA_DO_CARTAZ.rodape(rodape)}cqi` }}>
              <span>{rodape}</span>
            </p>
          )}
          {nome !== '' && (
            <p className="cartaz__nome" style={{ fontSize: `${LETRA_DO_CARTAZ.nome(nome)}cqi` }}>
              {nome}
            </p>
          )}
          <p className="cartaz__valor">
            <span className="cartaz__numero" style={{ fontSize: `${LETRA_DO_CARTAZ.valor(valor)}cqi` }}>
              {valor}
            </span>
            {moeda !== null && <span className="cartaz__moeda">{moeda}</span>}
          </p>
        </div>
      </article>
    </div>
  )
}
