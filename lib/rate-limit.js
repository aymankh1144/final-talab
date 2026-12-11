/**
 * Create a lightweight sliding/fixed-window in-memory rate limiter middleware.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxAttempts = 10,
  message = "تم إرسال محاولات كثيرة جداً، يرجى الانتظار والمحاولة لاحقاً.",
  onlyCountFailures = false,
} = {}) {
  const hits = new Map();

  const cleanupExpired = (now) => {
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) hits.delete(key);
    }
  };

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    if (hits.size > 500) cleanupExpired(now);

    const key = req.ip || req.socket?.remoteAddress || "unknown";
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    if (entry.count >= maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        ok: false,
        error: message,
        description: message,
      });
    }

    if (onlyCountFailures) {
      res.on("finish", () => {
        if (res.statusCode >= 400 && res.statusCode < 500 && res.statusCode !== 429) {
          entry.count += 1;
        } else if (res.statusCode >= 200 && res.statusCode < 300) {
          hits.delete(key);
        }
      });
    } else {
      entry.count += 1;
    }

    return next();
  };
}

module.exports = {
  createRateLimiter,
};
