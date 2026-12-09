# Proxy da conversa ao vivo da Marie 3D

A página `sophia-ao-vivo/marie-3d/` nunca guarda chave. Ela fala com este proxy, que guarda a chave da OpenAI no servidor.

Rotas: `GET /health`, `POST /api/stt` (áudio -> texto, `gpt-transcribe`), `POST /api/reply` (texto -> resposta curta em JSON, `gpt-6-luna`), `POST /api/tts` (texto -> mp3, `gpt-4o-mini-tts` voz `marin`, instruções "profissional").
Proteções: código de acesso no cabeçalho `X-SPLA-Token`, CORS restrito, limite por hora e por dia, tamanho máximo de áudio e texto.

- `server.mjs`: Node 18+, sem dependências. `OPENAI_API_KEY=... MARIE_TOKEN=... PORT=8797 node server.mjs`
  - trocar modelos: `MARIE_STT`, `MARIE_LLM`, `MARIE_TTS`; trocar a voz por Kokoro auto-hospedado: `MARIE_TTS_PROV=kokoro KOKORO_URL=...`
  - `gpt-4o-mini-tts` sai do ar em 06/01/2027: por isso o provedor de voz é trocável.
- `supabase-edge.ts`: mesma API para Supabase Edge Functions (precisa do OK do Joël para publicar e dos segredos no painel).

Na página: `config.js` (`modo`, `api`) ou pela URL `?modo=demo`, `?api=https://...`, `#t=codigo`.

## Etapa 13 (08/12/2026): versão de produção
- O prompt da Marie fica em `marie-prompt.mjs` (fonte única, usada pelo servidor local e pela função do Supabase).
- Nova rota `/api/turno`: recebe o áudio (base64) + histórico + nível e devolve transcrição, resposta, humor (feliz / corrigindo / neutro) e cartão de correção com dica em português, num só pedido.
- Publicado no Supabase: projeto **spla-app-teste** (`plfvazseezorfjjcvejt`), função **marie-proxy**, endereço `https://plfvazseezorfjjcvejt.supabase.co/functions/v1/marie-proxy` (código em `supabase/functions/marie-proxy/`).
- Segredos: `OPENAI_API_KEY` (Edge Functions > Secrets, ou Vault com o nome `openai_api_key`) e `MARIE_TOKEN` (já está no Vault como `marie_token`). A função SQL `public.marie_segredo` lê o Vault e só o service_role pode chamá-la.
- Testes: `/workspace/marie/etapa13/conversas-teste.md`.
