import { isWeek, loadWeek } from './genrank.mjs';

const HOUR = 3600000;
const wait = (error, now) => now + 1000 * Math.max(900, Math.min(86400, error.retryAfter || 0));
const descriptions = {
  INCOMPLETE: '아직 네 질문의 답이 다 모이지 않았어요.',
  UNDIVIDED: '새 자료에 여섯 AI가 같은 답을 고른 질문이 있어요.',
  DUPLICATE: '새 자료에서 네 답이 모두 같은 AI가 둘 이상이에요.',
  TIMEOUT: '새 답을 받는 데 시간이 걸려요.',
  LIMIT: '이번 조회 한도에 닿았어요.',
};

export async function archive(db, seed, week) {
  if (!isWeek(week)) return null;
  const row = db && await db.prepare('SELECT body FROM neoji_editions WHERE week = ?').bind(week).first();
  return row ? JSON.parse(row.body) : seed.week === week ? seed : null;
}

export async function stored(db, seed) {
  const row = db && await db.prepare(`SELECT week, body, checked_at, due_at, message
    FROM neoji_editions LEFT JOIN neoji_status ON neoji_status.id = 1
    ORDER BY week DESC LIMIT 1`).first();
  if (!row || row.week < seed.week) return { data: seed, checkedAt: 0, due: 0, message: '' };
  return {
    data: JSON.parse(row.body), checkedAt: row.checked_at || 0,
    due: row.due_at || 0, message: row.message || '',
  };
}

// The lease lasts longer than two upstream timeouts. A late worker cannot replace another worker's result.
async function remember(db, data, lease) {
  await db.prepare(`INSERT OR IGNORE INTO neoji_editions (week, body)
    SELECT ?, ? FROM neoji_status WHERE id = 1 AND due_at = ?`)
    .bind(data.week, JSON.stringify(data), lease).run();
}

export async function readWeekly({ db, key, seed, request = fetch, clock = Date.now }) {
  const saved = await stored(db, seed);
  const now = clock();
  if (saved.due > now) return saved;
  if (!db || !key) return { ...saved, message: '저장한 주차로 플레이하고 있어요.' };
  const lease = now + 60_000;
  const claim = await db.prepare(`INSERT INTO neoji_status(id, checked_at, due_at, message)
    VALUES(1, 0, ?, '') ON CONFLICT(id) DO UPDATE SET due_at = excluded.due_at
    WHERE neoji_status.due_at <= ?`).bind(lease, now).run();
  if (!claim.meta.changes) return stored(db, seed);
  // Archive the bundled week even if the first visit happens months after deployment.
  await remember(db, seed, lease);
  let checkedAt = saved.checkedAt, due, message = '', data;
  try {
    data = await loadWeek({ key, seed: saved.data, request });
    checkedAt = clock();
    due = checkedAt + 3 * HOUR;
  } catch (error) {
    due = wait(error, clock());
    message = (descriptions[error.code] || '새 답을 확인하지 못했어요.') + ' 저장된 주차로 계속할 수 있어요.';
  }
  if (data && data.week > saved.data.week) await remember(db, data, lease);
  await db.prepare(`UPDATE neoji_status SET checked_at = ?, due_at = ?, message = ?
    WHERE id = 1 AND due_at = ?`).bind(checkedAt, due, message, lease).run();
  return stored(db, seed);
}
