export function parseColorOptions(value = "") {
  return [
    ...new Set(
      value
        .split(/[、，,\/\r\n]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}
