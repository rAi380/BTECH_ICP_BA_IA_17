export function ok(res, data, message = undefined, status = 200) {
  const payload = { success: true, data };
  if (message) payload.message = message;
  return res.status(status).json(payload);
}

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function escapeRegex(text = '') {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
