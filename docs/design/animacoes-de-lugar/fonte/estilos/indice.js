// AS CATORZE ANIMAÇÕES, na ordem da bandeja.
import * as casa from './deCasa.js'
import * as fora from './deFora.js'
import * as forca from './deForca.js'
import { LETREIRO } from '../pintura/letreiros.js'
import { MATERIAIS } from '../pintura/materiais.js'
import { PROGRAMAS_BASE, TELA } from '../pintura/base.js'

const em = (apelido, estilo) => ({ apelido, ...estilo })
export const ESTILOS = [em('moldura', casa.moldura), em('mapa', casa.mapa), em('nevoa', fora.nevoa), em('caverna', fora.caverna), em('porta', casa.porta), em('cidade', fora.cidade), em('mar', fora.mar), em('floresta', fora.floresta), em('ruina', forca.ruina), em('vitral', forca.vitral), em('perigo', forca.perigo), em('maquina', forca.maquina), em('sonho', forca.sonho), em('lembranca', casa.lembranca)]

/** Menos movimento: a luz chega por planos, do perto para o longe. Nada anda. */
const calma = `${TELA} uniform float uAbre;
void main(){ vec2 uv=clamp(naImagem(px),0.,1.); float d=caixa(px,uR,0.); vec3 f=foto(uv); float o=longe(uv)*.55+.10*(1.-claro(f)); float a=smoothstep(o-.05,o+.40,uAbre*1.05); vec3 s=mix(uCor*.18,uCor*.5,claro(f)); f=mix(mix(vec3(.03,.026,.022),s,smoothstep(0.,.35,uAbre)),f,a); cor=vec4(mix(f,leito(px,.4)*uAbre,clamp(d+.5,0.,1.)),1.); }`
export const PROGRAMAS = Object.assign({ calma, letreiro: LETREIRO, graos: PROGRAMAS_BASE.grao }, MATERIAIS, ...ESTILOS.map((e) => e.programas))
export const estiloDe = (id) => ESTILOS.find((e) => e.info.id === id) ?? ESTILOS[0]
