# Protótipo do relevo

Abra o `index.html` com dois cliques (Chrome ou Edge). Não precisa de internet nem de programa ligado.

O que dá para fazer:

1. **Trocar o jeito de ver:** os três botões no alto do mapa, ou a tecla V. Penhasco pintado, Montanha em andares e
   Vista inclinada mostram o mesmo relevo, e tudo o que está aqui embaixo funciona nos três.
2. **Montanha:** aperte e puxe. No cartão mudam a altura, os andares, o tamanho, a beira, o material e as escadas.
   "Sorteio novo" troca só essa montanha.
3. **Subir e descer:** pinte para erguer ou afundar o chão. Alt inverte. O chão vai de -5 a +20.
4. **Penhasco:** puxe a linha da beira. A tecla F vira o lado alto.
5. **Passagem:** escada, rampa, ponte de pedra ou ponte de corda. A ficha passa por cima da ponte e também por baixo
   (segure Shift ao soltar a ficha para deixá-la embaixo). Um traço que cruza vários andares faz uma escada em cada um, e
   o recado diz qual não coube.
6. **Água:** puxe o rio pelos andares e ele cai em cachoeira. O lago fica num andar só.
7. **Material:** seis chãos. "Neve só no alto" embranquece os topos e deixa o resto como está.
8. **Fichas:** arraste. Elas só mudam de andar por escada, rampa ou ponte, e perto da beira aparece o tamanho da queda.
9. **Ver como jogadora:** as setas andam, e o clique leva até onde ela já viu, também para cima de uma ponte. Embaixo ela
   vê só a parede; no alto vê longe e vê quem está embaixo.
10. **O mapa** (nada selecionado): as três cenas prontas, a hora do dia, a névoa e a altura escrita, que só você vê.

Ctrl+Z desfaz cada gesto e Ctrl+Y refaz. "Começar vazio" limpa o mapa e deixa só as três fichas. "Mapa grande" é o teste de peso.

Três perguntas para você responder depois de brincar:

1. Qual dos três jeitos de ver vai para o programa? Pode ser mais de um.
2. A altura se sente sem ler número? Em que ponto ela some?
3. O que falta para você fazer as suas montanhas aqui?

---

Para quem mexe no código: `node docs/design/relevo/fonte/montar.cjs` refaz o `index.html`,
`node docs/design/relevo/fonte/folha.cjs <pasta>` pinta as fotos sem navegador e
`node --test docs/design/relevo/relevo.test.mjs` confere as contas (200 sorteios por regra).
