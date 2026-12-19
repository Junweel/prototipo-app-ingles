# Marie 3D (GLB) · visemas, expressões, gestos e estados

Demo experimental, 100% gratuita e no aparelho. Não substitui nada no app ainda: fica em `/marie-3d-glb/` para o Joël avaliar.

## O que tem
- `modelo/marie_v4_visemas.glb` (3,2 MB): a Marie 3D atual (etapa 7) com
  - 15 visemas padrão Oculus: `viseme_sil, PP, FF, TH, DD, kk, CH, SS, nn, RR, aa, E, I, O, U` (I/O/U = ih/oh/ou), no corpo, na cavidade da boca, nos dentes de baixo e na língua (mesmos nomes em todas as malhas);
  - expressões: `browInnerUp, browDownLeft/Right, browOuterUpLeft/Right, mouthFrownLeft/Right, mouthPucker, mouthClose` + as que já existiam (`jawOpen, mouthSmileLeft/Right, eyeBlinkLeft/Right`);
  - animações de ossos: `idle_respirar` (loop 4 s), `aceno_cabeca`, `inclinar_cabeca`, `gesto_mao_aberta` (+ `aceno_teste` antigo);
  - correção do `jawOpen` da etapa 7 (a borda do lábio de baixo ficava parada e serrilhava ao abrir).
- `audio/marie-linha.mp3`: fala já gerada antes (arquivo da pasta de vozes, sem gasto novo).
- `audio/marie-linha.visemas.json`: tempo de cada visema, calculado localmente: Whisper tiny.en no próprio computador (tempo das palavras) + dicionário CMU (fonemas) + pesos de duração por fonema.
- `marie3d-glb.js`: motor (three.js local em `vendor/`, sem CDN). Estados: ouvindo, pensando, falando, feliz/elogio, corrigindo com gentileza, surpresa, incentivando. Piscar aleatório (às vezes duplo), respiração, micro movimentos de cabeça, molas com leve overshoot, antecipação na surpresa, gestos ancorados em palavras da fala.
- Botão "Voz do navegador" (experimental): usa `speechSynthesis` e os eventos de fronteira de palavra para gerar visemas aproximados por letra.

## Parâmetros
- `?debug=1` painel com todos os morphs (arrastar fixa, duplo clique solta) e botões dos gestos.
- `?auto=1` roda o roteiro de demonstração (estados e fala).
- `?render=1` modo quadro a quadro usado para gravar o mp4 (`window.__quadro(t)`).

## Refazer
Blender 5.3 em modo fundo: `fonte/build_visemas.py` → `fonte/build_anims.py` → `fonte/export.py`. Tempo dos visemas: `fonte/timing.py`.

## Limites conhecidos
- Os olhos são malhas presas ao osso da cabeça: ainda não há olhar direcionado.
- Cantos da boca mostram uma pequena cunha escura quando a boca abre (vem do corte da boca da etapa 7).
- O gesto de mão aberta aparece na borda esquerda no enquadramento de celular.
