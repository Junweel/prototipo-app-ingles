---
name: animacao-personagem-2d
description: Método de atuação e animação de personagem 2D (emoções, timing, "estar viva", revisão quadro a quadro), adaptado do ClaudeAnimationBase para a Marie, tutora da SPLA. Use ao criar ou revisar expressões, gestos, estados de conversa ou cenas animadas da Marie, no 2D ou como referência para o 3D.
---

# Animação de personagem 2D (método para a Marie)

Base: o guia `referencia/ANIMATION_GUIDE.md`, do projeto ClaudeAnimationBase de John Heibel (github.com/JohnHeibel/ClaudeAnimationBase, commit 0ac8bf2, licença MIT em `referencia/LICENSE`).

## Regra principal

O guia original foi escrito para o Clawd, personagem da Anthropic. **O Clawd não pode aparecer em nenhum material da SPLA.** Aproveite só o método e aplique tudo à Marie (identidade "Criativa": chanel ondulado, blusa amarelo Mirthes #E6AF2E). Os arquivos do Clawd (`clawd.js`, `sheets.js`, a cena de demonstração e as imagens) foram deixados de fora; por isso o código em `referencia/src/` é só referência e não roda sozinho.

## Como usar

1. Leia `referencia/ANIMATION_GUIDE.md` inteiro, em especial: os três objetivos, as regras (algo acontece em toda cena, timing pensando em quem assiste, personagem sempre viva, transições sempre) e o ciclo de revisão (folha de contato, tiras quadro a quadro, recortes em resolução cheia).
2. Traduza cada emoção que a Marie precisa (lista no brief do Grok: 9 estados de conversa, 16 expressões, 16 gestos) para poses-chave, tempos e transições, seguindo o método do guia.
3. Na conversa ao vivo, use o método para desenhar os estados e as transições entre eles (ouvindo, pensando, falando, comemorando, corrigindo com gentileza), sem atrasar a resposta.
4. Revise o resultado quadro a quadro antes de entregar, como o guia manda.

## Limites

- Este kit renderiza vídeo; não é um motor de conversa ao vivo. Para o ao vivo, ele serve como guia de atuação e de timing.
- Não reproduzir personagens, marcas ou obras de terceiros.
