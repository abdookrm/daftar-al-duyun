export const createSyncGuard = ({
  maxFailures = 20,
  windowMs = 60 * 1000,
} = {}) => {
  let failures = 0;
  let resetAt = 0;

  const reset = () => {
    failures = 0;
    resetAt = 0;
  };

  return {
    verify(valid, now = Date.now()) {
      if (resetAt && now >= resetAt) reset();
      if (failures >= maxFailures) return "limited";
      if (!valid) {
        failures += 1;
        if (!resetAt) resetAt = now + windowMs;
        return "rejected";
      }
      reset();
      return "ok";
    },
    reset,
  };
};
