const likelyEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isLikelyEmail(value: string) {
  const normalized = value.trim();
  return normalized === "" || likelyEmailPattern.test(normalized);
}
