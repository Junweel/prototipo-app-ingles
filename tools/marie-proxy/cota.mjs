// Módulo compartilhado de cota global, limite de gasto e duração máxima no servidor (D22 / #179 / #278).
// Compatível com Deno (Supabase Edge Functions) e Node.js (proxy local e testes). Zero dependências externas.

export const ROTAS_PAGAS = Object.freeze(['/api/stt', '/api/turno', '/api/reply', '/api/tts']);
const ROTAS_SET = new Set(ROTAS_PAGAS);

export function normalizarRota(pathname) {
  let raw = String(pathname || '/');
  try { raw = decodeURIComponent(raw); } catch { return '/__invalida__'; }
  if (raw.includes('..') || raw.includes('\\')) return '/__invalida__';
  raw = raw.replace(/^.*marie-proxy(?=\/|$)/i, '');
  raw = raw.replace(/\/+/g, '/');
  if (!raw.startsWith('/')) raw = '/' + raw;
  if (raw.length > 1 && raw.endsWith('/')) raw = raw.slice(0, -1);
  return raw.toLowerCase();
}

export function ehRotaPaga(rota) {
  return ROTAS_SET.has(rota);
}

function numPositivo(val, padrao) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : padrao;
}

export function configCota(env = {}) {
  const get = (k) => (typeof env === 'function' ? env(k) : env[k]);
  const tetoUsdDia = numPositivo(get('MARIE_TETO_USD_DIA'), 5.0);
  const tetoUsdMes = numPositivo(get('MARIE_TETO_USD_MES'), 50.0);
  return {
    limHora: Math.floor(numPositivo(get('MARIE_LIM_HORA'), 120)),
    limDia: Math.floor(numPositivo(get('MARIE_LIM_DIA'), 300)),
    tetoUsdDia,
    tetoUsdMes,
    tetoMicroUsdDia: Math.round(tetoUsdDia * 1_000_000),
    tetoMicroUsdMes: Math.round(tetoUsdMes * 1_000_000),
    maxSessaoSeg: Math.floor(numPositivo(get('MARIE_MAX_SESSAO_SEG'), 300)),   // 5 min por sessão (#179)
    maxMinDia: numPositivo(get('MARIE_MAX_MIN_DIA'), 10),                      // 5 a 10 min/dia (#278)
    maxMinMes: numPositivo(get('MARIE_MAX_MIN_MES'), 150),                     // teto 150 min/mês (#278)
    maxSegDia: Math.floor(numPositivo(get('MARIE_MAX_MIN_DIA'), 10) * 60),
    maxSegMes: Math.floor(numPositivo(get('MARIE_MAX_MIN_MES'), 150) * 60),
  };
}

// Estimativa conservadora no servidor (nunca confia em duração enviada pelo cliente).
// Valores em microdólares USD (1 USD = 1_000_000 microUSD) e segundos equivalentes de conversa.
export function estimarConsumo(rota, meta = {}) {
  const bytesAudio = Math.max(0, Number(meta.bytesAudio) || 0);
  const charsTexto = Math.max(0, Number(meta.charsTexto) || 0);
  switch (rota) {
    case '/api/stt': {
      const seg = Math.min(120, Math.max(15, Math.ceil(bytesAudio / 8000)));
      const microUsd = Math.max(3000, Math.ceil((seg / 60) * 6000));
      return { microUsd, segundos: seg };
    }
    case '/api/reply': {
      const extra = Math.ceil(charsTexto / 500) * 500;
      return { microUsd: 2000 + extra, segundos: 10 };
    }
    case '/api/turno': {
      const segAudio = Math.min(120, Math.max(15, Math.ceil(bytesAudio / 8000)));
      const seg = Math.min(120, segAudio + 5);
      const microUsd = Math.max(5000, Math.ceil((segAudio / 60) * 6000) + 2000);
      return { microUsd, segundos: seg };
    }
    case '/api/tts': {
      const seg = Math.min(60, Math.max(5, Math.ceil(charsTexto / 15)));
      const microUsd = 3000 + Math.ceil(charsTexto / 100) * 500;
      return { microUsd, segundos: seg };
    }
    default:
      return { microUsd: 5000, segundos: 15 };
  }
}

export function sanitizarId(val, fallback = 'anon') {
  const s = String(val || '').trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
  return s || fallback;
}

function janelasTempo(agoraMs) {
  const d = new Date(agoraMs);
  const iso = d.toISOString();
  const hora = iso.slice(0, 13);   // YYYY-MM-DDTHH (UTC)
  const dia = iso.slice(0, 10);    // YYYY-MM-DD (UTC)
  const mes = iso.slice(0, 7);     // YYYY-MM (UTC)
  const segProxHora = Math.max(1, 3600 - (d.getUTCMinutes() * 60 + d.getUTCSeconds()));
  const segProxDia = Math.max(1, 86400 - (d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds()));
  const proxMes = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  const segProxMes = Math.max(1, Math.ceil((proxMes - agoraMs) / 1000));
  return { hora, dia, mes, segProxHora, segProxDia, segProxMes };
}

// Armazém em memória (usado em testes determinísticos e como base do armazém em arquivo no proxy local).
export function criarArmazemMemoria(estadoInicial = null) {
  const estado = estadoInicial && typeof estadoInicial === 'object'
    ? estadoInicial
    : { buckets: {}, sessoes: {} };
  if (!estado.buckets) estado.buckets = {};
  if (!estado.sessoes) estado.sessoes = {};

  const getBucket = (k) => estado.buckets[k] || { chamadas: 0, microUsd: 0, segundos: 0 };

  return {
    modo: 'memoria',
    estado,
    async consumir({ cfg, rota, agoraMs, sessaoId, alunoId, microUsd, segundos }) {
      const j = janelasTempo(agoraMs);
      const kHora = 'global:hora:' + j.hora;
      const kDia = 'global:dia:' + j.dia;
      const kMes = 'global:mes:' + j.mes;
      const kAlunoDia = 'aluno:' + alunoId + ':dia:' + j.dia;
      const kAlunoMes = 'aluno:' + alunoId + ':mes:' + j.mes;
      const kSessao = 'sessao:' + sessaoId;

      const bHora = getBucket(kHora);
      const bDia = getBucket(kDia);
      const bMes = getBucket(kMes);
      const bAlunoDia = getBucket(kAlunoDia);
      const bAlunoMes = getBucket(kAlunoMes);
      const sessao = estado.sessoes[kSessao];

      const resumoUso = {
        hora_chamadas: bHora.chamadas,
        dia_chamadas: bDia.chamadas,
        dia_usd: Number((bDia.microUsd / 1_000_000).toFixed(4)),
        mes_usd: Number((bMes.microUsd / 1_000_000).toFixed(4)),
        aluno_dia_seg: bAlunoDia.segundos,
        aluno_mes_seg: bAlunoMes.segundos,
        sessao_seg: sessao ? Math.floor((agoraMs - sessao.inicioMs) / 1000) : 0,
      };
      const limites = {
        lim_hora: cfg.limHora,
        lim_dia: cfg.limDia,
        teto_usd_dia: cfg.tetoUsdDia,
        teto_usd_mes: cfg.tetoUsdMes,
        max_sessao_seg: cfg.maxSessaoSeg,
        max_seg_dia: cfg.maxSegDia,
        max_seg_mes: cfg.maxSegMes,
      };

      const negar = (motivo, retryAfterSeg) => ({
        permitido: false,
        status: 429,
        motivo,
        rota,
        retryAfterSeg,
        uso: resumoUso,
        limites,
      });

      // 1. Limite global de chamadas por hora
      if (bHora.chamadas + 1 > cfg.limHora) return negar('limite_hora', j.segProxHora);
      // 2. Limite global de chamadas por dia
      if (bDia.chamadas + 1 > cfg.limDia) return negar('limite_dia', j.segProxDia);
      // 3. Teto global de gasto diário (USD estimado)
      if (bDia.microUsd + microUsd > cfg.tetoMicroUsdDia) return negar('teto_gasto_dia', j.segProxDia);
      // 4. Teto global de gasto mensal (USD estimado)
      if (bMes.microUsd + microUsd > cfg.tetoMicroUsdMes) return negar('teto_gasto_mes', j.segProxMes);
      // 5. Duração máxima da sessão no servidor (#179)
      if (sessao && (agoraMs - sessao.inicioMs) >= cfg.maxSessaoSeg * 1000) {
        return negar('duracao_sessao', 60);
      }
      // 6. Teto diário de minutos por aluno/escopo (#278: 5 a 10 min/dia)
      if (bAlunoDia.segundos + segundos > cfg.maxSegDia) return negar('limite_min_dia', j.segProxDia);
      // 7. Teto mensal de minutos por aluno/escopo (#278: 150 min/mês)
      if (bAlunoMes.segundos + segundos > cfg.maxSegMes) return negar('limite_min_mes', j.segProxMes);

      // Todos os tetos passaram -> grava atomicamente
      estado.buckets[kHora] = { chamadas: bHora.chamadas + 1, microUsd: bHora.microUsd + microUsd, segundos: bHora.segundos + segundos };
      estado.buckets[kDia] = { chamadas: bDia.chamadas + 1, microUsd: bDia.microUsd + microUsd, segundos: bDia.segundos + segundos };
      estado.buckets[kMes] = { chamadas: bMes.chamadas + 1, microUsd: bMes.microUsd + microUsd, segundos: bMes.segundos + segundos };
      estado.buckets[kAlunoDia] = { chamadas: bAlunoDia.chamadas + 1, microUsd: bAlunoDia.microUsd + microUsd, segundos: bAlunoDia.segundos + segundos };
      estado.buckets[kAlunoMes] = { chamadas: bAlunoMes.chamadas + 1, microUsd: bAlunoMes.microUsd + microUsd, segundos: bAlunoMes.segundos + segundos };
      if (!sessao) estado.sessoes[kSessao] = { inicioMs: agoraMs };

      return {
        permitido: true,
        status: 200,
        rota,
        uso: {
          hora_chamadas: estado.buckets[kHora].chamadas,
          dia_chamadas: estado.buckets[kDia].chamadas,
          dia_usd: Number((estado.buckets[kDia].microUsd / 1_000_000).toFixed(4)),
          mes_usd: Number((estado.buckets[kMes].microUsd / 1_000_000).toFixed(4)),
          aluno_dia_seg: estado.buckets[kAlunoDia].segundos,
          aluno_mes_seg: estado.buckets[kAlunoMes].segundos,
          sessao_seg: Math.floor((agoraMs - estado.sessoes[kSessao].inicioMs) / 1000),
        },
        limites,
      };
    },
  };
}

// Armazém compartilhado via Supabase Postgres RPC (public.marie_consumir_cota).
// Fail-closed: se o RPC falhar ou der timeout, retorna 503 e bloqueia a chamada paga.
export function criarArmazemSupabase({ url, serviceRoleKey, fetchImpl = fetch, timeoutMs = 4000 }) {
  const endpoint = String(url || '').replace(/\/$/, '') + '/rest/v1/rpc/marie_consumir_cota';
  return {
    modo: 'compartilhado_supabase',
    async consumir({ cfg, rota, agoraMs, sessaoId, alunoId, microUsd, segundos }) {
      const j = janelasTempo(agoraMs);
      const payload = {
        p_rota: rota,
        p_janela_hora: j.hora,
        p_janela_dia: j.dia,
        p_janela_mes: j.mes,
        p_sessao_id: sessaoId,
        p_aluno_id: alunoId,
        p_micro_usd: microUsd,
        p_segundos: segundos,
        p_lim_hora: cfg.limHora,
        p_lim_dia: cfg.limDia,
        p_teto_micro_usd_dia: cfg.tetoMicroUsdDia,
        p_teto_micro_usd_mes: cfg.tetoMicroUsdMes,
        p_max_sessao_seg: cfg.maxSessaoSeg,
        p_max_seg_dia: cfg.maxSegDia,
        p_max_seg_mes: cfg.maxSegMes,
      };
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        const r = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            apikey: serviceRoleKey,
            Authorization: 'Bearer ' + serviceRoleKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          ...(ctrl ? { signal: ctrl.signal } : {}),
        });
        if (timer) clearTimeout(timer);
        if (!r.ok) {
          return {
            permitido: false,
            erroInfra: true,
            status: 503,
            motivo: 'cota_indisponivel',
            rota,
            retryAfterSeg: 30,
          };
        }
        const data = await r.json();
        if (!data || typeof data.permitido !== 'boolean') {
          return {
            permitido: false,
            erroInfra: true,
            status: 503,
            motivo: 'cota_resposta_invalida',
            rota,
            retryAfterSeg: 30,
          };
        }
        if (!data.permitido) {
          const retryMap = {
            limite_hora: j.segProxHora,
            limite_dia: j.segProxDia,
            teto_gasto_dia: j.segProxDia,
            teto_gasto_mes: j.segProxMes,
            duracao_sessao: 60,
            limite_min_dia: j.segProxDia,
            limite_min_mes: j.segProxMes,
          };
          return {
            permitido: false,
            status: 429,
            motivo: String(data.motivo || 'limite_atingido'),
            rota,
            retryAfterSeg: retryMap[data.motivo] ?? 60,
            uso: data.uso || {},
            limites: data.limites || {},
          };
        }
        return {
          permitido: true,
          status: 200,
          rota,
          uso: data.uso || {},
          limites: data.limites || {},
        };
      } catch {
        return {
          permitido: false,
          erroInfra: true,
          status: 503,
          motivo: 'cota_indisponivel',
          rota,
          retryAfterSeg: 30,
        };
      }
    },
  };
}

export async function verificarEConsumirCota({
  store,
  cfg,
  rota,
  agoraMs = Date.now(),
  sessaoId = 'anon',
  alunoId = 'anon',
  bytesAudio = 0,
  charsTexto = 0,
}) {
  if (!ehRotaPaga(rota)) {
    return { permitido: false, status: 404, motivo: 'rota_desconhecida', rota, retryAfterSeg: 0 };
  }
  const { microUsd, segundos } = estimarConsumo(rota, { bytesAudio, charsTexto });
  return await store.consumir({
    cfg,
    rota,
    agoraMs,
    sessaoId: sanitizarId(sessaoId, 'anon'),
    alunoId: sanitizarId(alunoId, 'anon'),
    microUsd,
    segundos,
  });
}
