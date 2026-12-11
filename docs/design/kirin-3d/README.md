# Kirin 3D: do desenho ao modelo da cena

O modelo sai inteiro de script, sem abrir o Blender. Entradas: o traço do desenho
(`client/src/animacoes/golpe/kirin/traco.json`) e a imagem de referência.

| Etapa | Script | O que faz |
|---|---|---|
| M1 | `modelar.py` | Formas: peças grossas infladas da silhueta, tubos das peças finas, linhas assentadas |
| M2 | `armar.py` | Ossos, pesos e a boca que fecha por dentro. Não cria forma nova |
| M2 | `exportar.py` | `modelo.json` para a cena Three.js |
| M1 e M2 | `provar.py` | Renders e medidas (`--poses` = provas da M2) |

## Comandos, na ordem

Rode em `docs/design/kirin-3d`. `B` é o Blender sem janela; a variante da cena é a **B** ("mais miolo").

```bash
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
T=../../../client/src/animacoes/golpe/kirin/traco.json
R="C:/Users/gedasio.filho/Animações/referencias/kirin-sasuke/ref-01-quadro-anime.png"
P="C:/Users/gedasio.filho/Animações/saida/kirin-3d/m2"

# 1. formas (M1)
"$B" --background --factory-startup --python modelar.py -- $T "$R" kirin-b.blend pecas-b.json --variante b
# 2. ossos e pesos
"$B" --background --factory-startup --python armar.py -- kirin-b.blend pecas-b.json $T kirin-b-armado.blend armacao-b.json --variante b
# 3. modelo da cena
"$B" --background --factory-startup --python exportar.py -- kirin-b-armado.blend pecas-b.json armacao-b.json $T ../../../client/src/animacoes/golpe/kirin-3d/modelo.json
# 4. provas: poses.png, boca-aberta.png, pesos.png, medidas.json
"$B" --background --factory-startup --python provar.py -- --poses kirin-b-armado.blend pecas-b.json armacao-b.json "$P" --modelo ../../../client/src/animacoes/golpe/kirin-3d/modelo.json
# 5. leitor do modelo
(cd ../../../client && npx vitest run src/animacoes/golpe/_modeloDoKirin3d.test.ts && rtk proxy npx tsc --noEmit)
```

Variante A (a reserva): os mesmos passos sem `--variante b`, com `kirin.blend`, `pecas.json`,
`kirin-armado.blend`, `armacao.json`, o modelo em `docs/design/kirin-3d/modelo-a.json` e
`--sufixo -a` no `provar.py` (as provas saem como `poses-a.png`, `medidas-a.json`...).
Para a A virar a variante da cena, basta exportar a A para `client/.../kirin-3d/modelo.json`.

Ajuste fino sem editar arquivo: `armar.py ... --param NOME=valor` troca um parâmetro do topo
(por exemplo `--param RECUO_DA_DOBRADICA=0.05`).

## Ossos (31)

Todos os ossos seguem a mesma regra, para a cena animar por número:

- **Y local** aponta ao longo do osso;
- **X local é a dobra**: ângulo positivo traz a ponta do osso para a câmera. Na mandíbula, abre a boca;
- **Z local é o balanço** no plano do desenho: positivo gira no sentido anti-horário para quem olha de frente;
- em `raiz`, `corpo`, `cabeca` e `mandibula` os eixos locais são os do modelo: y vira para os lados.

Os ângulos são Euler XYZ em radianos, como em `osso.rotation.set(x, y, z)` do three.js
(no Blender é o modo `ZYX`). Os limites sugeridos, em graus, vão no `modelo.json`.

```
raiz
└─ corpo
   ├─ cabeca ─ mandibula
   ├─ crista
   ├─ bigode_esq_1 ─ bigode_esq_2          (e bigode_dir_*)
   ├─ pata_frente_esq_ombro ─ _cotovelo ─ _garra   (e pata_frente_dir_*)
   ├─ membro_alto_esq_1 ─ _2 ─ _3           (e membro_alto_dir_*)
   └─ galhada_N_base ─ galhada_N_ponta      (N de 1 a 5)
```

## O que saber antes de animar

- **A cabeça é um relevo apoiado no corpo.** A borda de cima fica colada no corpo e só o miolo
  (focinho, olho, boca) acompanha o osso por inteiro. Virar 30° de uma vez estica as linhas da
  testa 1,29x; até 25° de giro e 12° de inclinação fica dentro de 1,25x.
- **Crista e bigodes são filhos do `corpo`, não da `cabeca`.** Eles nascem na borda colada da
  cabeça; pendurados no osso da cabeça, afundavam no corpo quando ela virava. A raiz do bigode
  acompanha o focinho em parte. Para trocar: `--param PAI_DOS_APENDICES_DA_CABECA=cabeca`.
- **Galhada, bigodes e crista estão deitados numa superfície curva.** Balançar só em Z faz parte
  dos tubos entrar no corpo; some um pouco de X junto (a pose de teste "galhada 15° levantando 6°").
- **Riscos soltos** seguem a peça vizinha: os traços 75 e 117 andam com a pata da frente esquerda
  e o 141 com o membro do alto direito (lista em `armacao.json`, campo `riscosSoltos`).
- **O membro do alto esquerdo só encosta no corpo** (a M1 não o cortou do corpo): não há emenda ali.
- **Pesos são função da posição**, não da peça: os dois lados de uma emenda recebem o mesmo peso.

## Arquivos gerados

`kirin*.blend`, `pecas*.json` (M1); `kirin*-armado.blend` (dá para abrir e posar a armadura
`ossos_do_kirin`), `armacao*.json` (ossos, pesos, poses de teste) e `modelo-a.json` (M2).
O formato do `modelo.json` está descrito no topo do `exportar.py`; quem lê é
`client/src/animacoes/golpe/_modeloDoKirin3d.ts`.
