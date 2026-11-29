# Créditos: abertura "Máscara em chamas"

`video.webm` (VP9 1280x720, 30 fps, 4,2 s, mudo) é o vídeo aprovado de
`docs/design/mascara-baldwin-fogo/`, copiado sem recodificar. `som.webm` (Opus
48 kHz estéreo, 192 kbps, 4,5 s) é o `som.wav` aprovado da mesma pasta,
codificado com o ffmpeg (`-c:a libopus -b:a 192k`), na mesma linha do tempo
(atraso 0 amostra contra o wav). Os scripts que geram tudo (`cena.py`,
`som.py`, `post.py`) e o `CREDITOS.md` completo estão lá.

## Modelo 3D (crédito obrigatório)

O modelo da máscara está sob a licença **Creative Commons Atribuição 4.0
(CC BY 4.0)**: <https://creativecommons.org/licenses/by/4.0/>

| Uso na cena | Título | Autor | Link |
|---|---|---|---|
| A máscara | Baldwin IV's mask | ibuki123 | <https://sketchfab.com/3d-models/baldwin-ivs-mask-6f273a51d2494a52aab1ce0bf56d10f2> |

Linha pronta:

> "Baldwin IV's mask" por ibuki123
> (https://sketchfab.com/3d-models/baldwin-ivs-mask-6f273a51d2494a52aab1ce0bf56d10f2),
> licença CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificado.

## Alterações (exigência da CC BY 4.0: indicar mudanças)

- A máscara foi posta em pé, reescalada e centrada; a malha não foi alterada.
- A cor da textura foi escurecida (aço escuro) e a rugosidade trocada.
- Brasa emissiva nos olhos e na borda acrescentada no material.
- O plano de chão que vinha no arquivo foi tirado.
- A cena foi renderizada em vídeo (WebM VP9, 1280x720, 30 fps, 4,2 s).

## Fogo, fumaça, faíscas, luz e som

Feitos do zero por script, sem asset nem amostra de terceiros: fogo e fumaça
na simulação Mantaflow do Blender, faíscas em partículas, luz por luzes
pontuais, som sintetizado em numpy/scipy.

## Onde o crédito aparece

- Num canto da própria abertura, em texto pequeno, durante toda a animação
  (`CREDITOS_DA_ABERTURA` em `../mascara-em-chamas.ts`). Vale no mestre, no
  jogador e na TV, e no movimento reduzido.
- No módulo do pacote de animações (`batalha-mascara-em-chamas.js`), que leva
  o mesmo texto.
- Neste arquivo.

## Aviso de propriedade intelectual

A máscara é a do rei Balduíno IV como aparece no filme *Kingdom of Heaven*
(2005). A CC BY cobre o modelo 3D do autor, não o desenho do figurino do
filme. Uso pessoal e no RPG sem venda.
