import { createRoot } from 'react-dom/client'
import { documentoNovo } from '../../biblioteca'
import { Papel } from '../../Papel'
import { documentoNoFio, sementeDoTexto } from '../../resolver'
import { MANCHAS_DO_PAPEL } from '../../tipos'
import { manchasDoCartaz } from '../desenhoDoCartaz'
import { comoCartazNovo, CORES_DO_CARTAZ } from '../regrasDoCartaz'

/**
 * VITRINE DO CARTAZ DE PROCURADO — só para desenvolvimento e provas, fora do
 * build (não está nas entradas do vite.config.ts). Mostra um cartaz com a
 * semente e o nível de manchas escolhidos, para a prova ampliada das manchas
 * (`e2e/cartaz-manchas-ampliadas.spec.ts`).
 *
 *   npm run dev  ->  http://localhost:1420/src/documentos/cartaz/vitrine/vitrine.html
 *   ?doc=doc_prova (o id do documento: a semente sai dele)   &nivel=0 | 1 | 2 | 3   &cor=Areia | Sálvia | ...
 */

const parametros = new URLSearchParams(location.search)
const docId = parametros.get('doc') ?? 'doc_prova'
const nivel = MANCHAS_DO_PAPEL.find((n) => String(n) === parametros.get('nivel')) ?? 1
const cor = CORES_DO_CARTAZ.find((c) => c.nome === parametros.get('cor')) ?? CORES_DO_CARTAZ[0]
const semente = sementeDoTexto(docId)

const novo = comoCartazNovo(documentoNovo(0, docId))
const cartaz = novo.cartaz === undefined ? undefined : { ...novo.cartaz, cor: cor?.valor ?? novo.cartaz.cor, valor: '1500000', nome: 'Ruivo das Docas' }
const documento = { ...novo, cartaz, extras: { ...novo.extras, desgaste: { ...novo.extras.desgaste, manchas: nivel } } }
// Os lados que têm borrão: a prova ampliada fotografa só eles.
const lados = [...new Set(manchasDoCartaz(semente, nivel).map((p) => (p.x < 50 ? 'esquerda' : 'direita')))].join(',')

const raiz = document.getElementById('raiz')
if (raiz !== null) {
  createRoot(raiz).render(
    <div style={{ padding: 24 }} data-semente={semente} data-nivel={nivel} data-lados={lados}>
      <Papel documento={documentoNoFio(documento, new Set())} pagina={0} resolver={() => null} />
    </div>,
  )
}
