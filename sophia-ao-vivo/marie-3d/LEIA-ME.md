# Conversa ao vivo com a Marie 3D (beta)

Turno em etapas (não é tempo real): microfone -> voz em texto -> resposta curta da Marie -> voz marin -> boca sincronizada.

- `motor3d.js`: Marie 3D (GLB v4: 15 visemas, sobrancelhas, gestos, respiração, piscar) e a biblioteca de estados:
  neutro, feliz, incentivando, pensativo, surpreso, ouvindo, falando, corrigindo, piscando.
- `conversa3d.js`: o turno, a medição de tempo por etapa (botão ⏱) e a troca de modo.
- `labios.js`: boca das respostas ao vivo (dicionário CMU compacto + energia do áudio).
- `roteiro.js` + `falas/`: modo demonstração (respostas prontas, gravadas com a voz marin, visemas calculados localmente).
- `config.js`: `modo` ('auto' | 'openai' | 'demo') e `api` (endereço do proxy). Pela URL: `?modo=demo`, `?api=...`, `#t=codigo`.
- Proxy (chaves só no servidor): `tools/marie-proxy/`.

Modo IA ao vivo: precisa do proxy no ar. Modo demonstração: funciona sem servidor (reconhecimento de voz do Chrome no Android, ou digitando).
