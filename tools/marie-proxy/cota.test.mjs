import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ROTAS_PAGAS,
  configCota,
  criarArmazemMemoria,
  criarArmazemSupabase,
  ehRotaPaga,
  normalizarRota,
} from './cota.mjs';
import { criarHandler } from '../../supabase/functions/marie-proxy/index.ts';
import { criarArmazemArquivo, criarServidor } from './server.mjs';

function criarFetchMockOpenAI() {
  const chamadas = [];
  const fetchImpl = async (url, init) => {
    const u = String(url);
    chamadas.push({ url: u, method: init?.method || 'GET' });
    if (u.includes('/audio/transcriptions')) {
      return new Response(JSON.stringify({ text: 'Hello Marie' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('/chat/completions')) {
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ reply: 'Hi! Ready to practice?', emotion: 'happy', correction: null }) } }],
        usage: { total_tokens: 42 },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('/audio/speech')) {
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x03]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
    }
    throw new Error('URL inesperada no mock: ' + u);
  };
  return { fetchImpl, chamadas };
}

function makeEnv(overrides = {}) {
  const map = {
    OPENAI_API_KEY: 'sk-test-fake-key-never-real',
    MARIE_TOKEN: 'tok-teste-seguro',
    MARIE_COTA_MODO: 'memoria',
    MARIE_LIM_HORA: '4',
    MARIE_LIM_DIA: '10',
    MARIE_TETO_USD_DIA: '5',
    MARIE_TETO_USD_MES: '50',
    MARIE_MAX_SESSAO_SEG: '300',
    MARIE_MAX_MIN_DIA: '10',
    MARIE_MAX_MIN_MES: '150',
    ...overrides,
  };
  return (k) => map[k];
}

function makeReq(rota, body, extraHeaders = {}) {
  const isStt = rota.toLowerCase().includes('/api/stt');
  const headers = {
    'X-SPLA-Token': 'tok-teste-seguro',
    'X-SPLA-Session': 'sess-1',
    'X-SPLA-User': 'aluno-1',
    ...(isStt ? { 'Content-Type': 'audio/webm' } : { 'Content-Type': 'application/json' }),
    ...extraHeaders,
  };
  return new Request('https://exemplo.supabase.co/functions/v1/marie-proxy' + rota, {
    method: 'POST',
    headers,
    body: isStt ? body : JSON.stringify(body),
  });
}

const AUDIO_FAKE = new Uint8Array(3000).fill(7);
const AUDIO_B64 = Buffer.from(AUDIO_FAKE).toString('base64');

test('1. normalizarRota e ehRotaPaga cobrem as 4 rotas pagas e caminhos alternativos', () => {
  assert.deepEqual([...ROTAS_PAGAS], ['/api/stt', '/api/turno', '/api/reply', '/api/tts']);
  assert.equal(normalizarRota('/functions/v1/marie-proxy/api/stt'), '/api/stt');
  assert.equal(normalizarRota('/functions/v1/marie-proxy/api/tts/'), '/api/tts');
  assert.equal(normalizarRota('/functions/v1/marie-proxy//API/REPLY///'), '/api/reply');
  assert.equal(normalizarRota('/api/turno/'), '/api/turno');
  assert.equal(ehRotaPaga(normalizarRota('/api/tts/')), true);
  assert.equal(ehRotaPaga(normalizarRota('/api/desconhecida')), false);
  assert.equal(ehRotaPaga(normalizarRota('/api/../api/tts')), false);
});

test('2. Edge Function protege TODAS as 4 rotas pagas e bloqueia no teto com HTTP 429 sem chamar OpenAI', async () => {
  const { fetchImpl, chamadas } = criarFetchMockOpenAI();
  const store = criarArmazemMemoria();
  const handler = criarHandler({
    env: makeEnv({ MARIE_LIM_HORA: '4' }),
    fetchImpl,
    store,
    agoraMs: () => Date.UTC(2026, 11, 17, 22, 0, 0),
  });

  // 1) /api/stt
  const r1 = await handler(makeReq('/api/stt', AUDIO_FAKE));
  assert.equal(r1.status, 200);
  // 2) /api/turno
  const r2 = await handler(makeReq('/api/turno', { audio: AUDIO_B64, tipo: 'audio/webm', nivel: 'B1' }));
  assert.equal(r2.status, 200);
  // 3) /api/reply (antes sem proteção!)
  const r3 = await handler(makeReq('/api/reply', { texto: 'Hello Marie', nivel: 'B1' }));
  assert.equal(r3.status, 200);
  // 4) /api/tts (antes sem proteção!)
  const r4 = await handler(makeReq('/api/tts', { texto: 'Hi! Ready to practice?' }));
  assert.equal(r4.status, 200);

  const chamadasAntesBloqueio = chamadas.length;
  assert.ok(chamadasAntesBloqueio >= 5, 'Deve ter chamado OpenAI nas 4 rotas');

  // 5+) Teto atingido (4/4): TODAS as 4 rotas + caminhos alternativos devem devolver 429 e ZERO novas chamadas à OpenAI
  for (const [rota, payload] of [
    ['/api/stt', AUDIO_FAKE],
    ['/api/turno', { audio: AUDIO_B64, tipo: 'audio/webm' }],
    ['/api/reply', { texto: 'Should block' }],
    ['/api/tts', { texto: 'Should block' }],
    ['/api/tts/', { texto: 'Trailing slash bypass attempt' }],
    ['//API/REPLY', { texto: 'Uppercase double slash bypass attempt' }],
  ]) {
    const rb = await handler(makeReq(rota, payload));
    assert.equal(rb.status, 429, 'Rota ' + rota + ' deveria retornar 429');
    assert.equal(rb.headers.get('X-SPLA-Cota-Motivo'), 'limite_hora');
    assert.ok(Number(rb.headers.get('Retry-After')) > 0);
    const jb = await rb.json();
    assert.equal(jb.motivo, 'limite_hora');
  }

  assert.equal(chamadas.length, chamadasAntesBloqueio, 'Nenhuma chamada paga à OpenAI pode ocorrer após o bloqueio');
});

test('3. Contador compartilhado entre múltiplas instâncias da Edge Function', async () => {
  const { fetchImpl, chamadas } = criarFetchMockOpenAI();
  const storeCompartilhado = criarArmazemMemoria();
  const agora = () => Date.UTC(2026, 11, 17, 22, 10, 0);

  const instanciaA = criarHandler({ env: makeEnv({ MARIE_LIM_HORA: '2' }), fetchImpl, store: storeCompartilhado, agoraMs: agora });
  const instanciaB = criarHandler({ env: makeEnv({ MARIE_LIM_HORA: '2' }), fetchImpl, store: storeCompartilhado, agoraMs: agora });

  assert.equal((await instanciaA(makeReq('/api/reply', { texto: 'Um' }))).status, 200);
  assert.equal((await instanciaB(makeReq('/api/tts', { texto: 'Dois' }))).status, 200);

  const chamadasAntes = chamadas.length;
  const r3 = await instanciaA(makeReq('/api/reply', { texto: 'Três' }));
  assert.equal(r3.status, 429);
  assert.equal(chamadas.length, chamadasAntes);
});

test('4. Teto de gasto diário (USD) bloqueia com motivo teto_gasto_dia', async () => {
  const { fetchImpl, chamadas } = criarFetchMockOpenAI();
  const handler = criarHandler({
    env: makeEnv({ MARIE_LIM_HORA: '100', MARIE_LIM_DIA: '100', MARIE_TETO_USD_DIA: '0.006' }),
    fetchImpl,
    store: criarArmazemMemoria(),
    agoraMs: () => Date.UTC(2026, 11, 17, 22, 15, 0),
  });

  // /api/turno custa >= $0.005 (5000 microUSD)
  assert.equal((await handler(makeReq('/api/turno', { audio: AUDIO_B64, tipo: 'audio/webm' }))).status, 200);
  const antes = chamadas.length;
  // Próximo /api/tts ($0.0035) ultrapassa $0.006 -> 429 teto_gasto_dia
  const r2 = await handler(makeReq('/api/tts', { texto: 'Hello world' }));
  assert.equal(r2.status, 429);
  assert.equal(r2.headers.get('X-SPLA-Cota-Motivo'), 'teto_gasto_dia');
  assert.equal(chamadas.length, antes);
});

test('5. Duração máxima da sessão no servidor (#179) bloqueia após MARIE_MAX_SESSAO_SEG', async () => {
  const { fetchImpl, chamadas } = criarFetchMockOpenAI();
  let t = Date.UTC(2026, 11, 17, 22, 20, 0);
  const handler = criarHandler({
    env: makeEnv({ MARIE_LIM_HORA: '100', MARIE_MAX_SESSAO_SEG: '300' }),
    fetchImpl,
    store: criarArmazemMemoria(),
    agoraMs: () => t,
  });

  assert.equal((await handler(makeReq('/api/reply', { texto: 'Start' }))).status, 200);
  t += 299 * 1000;
  assert.equal((await handler(makeReq('/api/reply', { texto: 'Still inside 5 min' }))).status, 200);

  const antes = chamadas.length;
  t += 2 * 1000; // 301s >= 300s
  const r3 = await handler(makeReq('/api/tts', { texto: 'Expired session' }));
  assert.equal(r3.status, 429);
  assert.equal(r3.headers.get('X-SPLA-Cota-Motivo'), 'duracao_sessao');
  assert.equal(chamadas.length, antes);
});

test('6. Teto diário (5 min/dia) e mensal (150 min/mês, #278) bloqueiam corretamente', async () => {
  const { fetchImpl } = criarFetchMockOpenAI();
  const storeDia = criarArmazemMemoria();
  const handlerDia = criarHandler({
    env: makeEnv({ MARIE_LIM_HORA: '100', MARIE_LIM_DIA: '100', MARIE_MAX_SESSAO_SEG: '3600', MARIE_MAX_MIN_DIA: '0.5' }), // 30s
    fetchImpl,
    store: storeDia,
    agoraMs: () => Date.UTC(2026, 11, 17, 22, 30, 0),
  });

  // /api/reply consome 10s cada -> 3 chamadas = 30s, 4a ultrapassa 30s
  assert.equal((await handlerDia(makeReq('/api/reply', { texto: '1' }))).status, 200);
  assert.equal((await handlerDia(makeReq('/api/reply', { texto: '2' }))).status, 200);
  assert.equal((await handlerDia(makeReq('/api/reply', { texto: '3' }))).status, 200);
  const rBloqDia = await handlerDia(makeReq('/api/reply', { texto: '4' }));
  assert.equal(rBloqDia.status, 429);
  assert.equal(rBloqDia.headers.get('X-SPLA-Cota-Motivo'), 'limite_min_dia');

  // Teto mensal 150 min (9000s): simula aluno já com 8995s acumulados no mês
  const storeMes = criarArmazemMemoria({
    buckets: { 'aluno:aluno-1:mes:2026-12': { chamadas: 500, microUsd: 1_000_000, segundos: 8995 } },
    sessoes: {},
  });
  const handlerMes = criarHandler({
    env: makeEnv({ MARIE_LIM_HORA: '100', MARIE_LIM_DIA: '100', MARIE_MAX_MIN_DIA: '10', MARIE_MAX_MIN_MES: '150' }),
    fetchImpl,
    store: storeMes,
    agoraMs: () => Date.UTC(2026, 11, 17, 22, 35, 0),
  });
  const rBloqMes = await handlerMes(makeReq('/api/reply', { texto: 'Passa de 150 min' }));
  assert.equal(rBloqMes.status, 429);
  assert.equal(rBloqMes.headers.get('X-SPLA-Cota-Motivo'), 'limite_min_mes');
});

test('7. Fail-closed: falha no RPC compartilhado do Supabase devolve 503 e não chama OpenAI', async () => {
  const { fetchImpl: openaiFetch, chamadas } = criarFetchMockOpenAI();
  const supaStore = criarArmazemSupabase({
    url: 'https://fake.supabase.co',
    serviceRoleKey: 'srk-fake',
    fetchImpl: async () => new Response('db down', { status: 500 }),
  });
  const handler = criarHandler({
    env: makeEnv(),
    fetchImpl: openaiFetch,
    store: supaStore,
  });

  const r = await handler(makeReq('/api/tts', { texto: 'Test fail-closed' }));
  assert.equal(r.status, 503);
  assert.equal(r.headers.get('X-SPLA-Cota-Motivo'), 'cota_indisponivel');
  assert.equal(chamadas.length, 0);
});

test('8. Servidor HTTP local (tools/marie-proxy/server.mjs) protege as 4 rotas e persiste cota em arquivo', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marie-cota-'));
  const arqCota = path.join(tmpDir, 'cota.json');
  const { fetchImpl, chamadas } = criarFetchMockOpenAI();
  const envBase = {
    OPENAI_API_KEY: 'sk-test-fake',
    MARIE_TOKEN: 'tok-local',
    MARIE_LIM_HORA: '4',
    MARIE_LIM_DIA: '10',
    MARIE_TETO_USD_DIA: '5',
    MARIE_TETO_USD_MES: '50',
    MARIE_MAX_SESSAO_SEG: '300',
    MARIE_MAX_MIN_DIA: '10',
    MARIE_MAX_MIN_MES: '150',
    MARIE_COTA_ARQUIVO: arqCota,
  };
  const agora = () => Date.UTC(2026, 11, 17, 22, 40, 0);

  const srv1 = criarServidor({ env: envBase, fetchImpl, agoraMs: agora, silencioso: true });
  await new Promise((ok) => srv1.listen(0, '127.0.0.1', ok));
  const port1 = srv1.address().port;
  const baseUrl = 'http://127.0.0.1:' + port1;
  const hdr = { 'X-SPLA-Token': 'tok-local', 'X-SPLA-Session': 's-local', 'X-SPLA-User': 'u-local' };

  try {
    const h = await fetch(baseUrl + '/health').then((r) => r.json());
    assert.equal(h.ok, true);
    assert.equal(h.cota.ativa, true);
    assert.deepEqual(h.cota.rotas_protegidas, ['/api/stt', '/api/turno', '/api/reply', '/api/tts']);

    assert.equal((await fetch(baseUrl + '/api/stt', { method: 'POST', headers: { ...hdr, 'Content-Type': 'audio/webm' }, body: AUDIO_FAKE })).status, 200);
    assert.equal((await fetch(baseUrl + '/api/turno', { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: AUDIO_B64, tipo: 'audio/webm' }) })).status, 200);
    assert.equal((await fetch(baseUrl + '/api/reply', { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: 'Hi' }) })).status, 200);
    assert.equal((await fetch(baseUrl + '/api/tts', { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: 'Hello' }) })).status, 200);
  } finally {
    await new Promise((ok) => srv1.close(ok));
  }

  // Simula reinício do servidor lendo o mesmo arquivo persistido -> 5a chamada já nasce bloqueada com 429!
  const chamadasAntesReinicio = chamadas.length;
  const srv2 = criarServidor({ env: envBase, fetchImpl, store: criarArmazemArquivo(arqCota), agoraMs: agora, silencioso: true });
  await new Promise((ok) => srv2.listen(0, '127.0.0.1', ok));
  const port2 = srv2.address().port;
  try {
    const r5 = await fetch('http://127.0.0.1:' + port2 + '/api/tts/', {
      method: 'POST',
      headers: { ...hdr, 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto: 'Deve bloquear apos reinicio' }),
    });
    assert.equal(r5.status, 429);
    assert.equal(r5.headers.get('X-SPLA-Cota-Motivo'), 'limite_hora');
    assert.equal(chamadas.length, chamadasAntesReinicio);
  } finally {
    await new Promise((ok) => srv2.close(ok));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
