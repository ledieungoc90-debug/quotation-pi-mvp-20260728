export const customerPasteFields = [
  "company",
  "address",
  "contact",
  "email",
  "phone",
  "country",
  "destination",
] as const;

export type CustomerPasteField = (typeof customerPasteFields)[number];
export type CustomerPasteFields = Record<CustomerPasteField, string>;
export type ParsedCustomerInfo = {
  values: Partial<CustomerPasteFields>;
  recognized: CustomerPasteField[];
};

const labelPatterns: Record<CustomerPasteField, RegExp> = {
  company: /^(?:company|empresa|公司|客户公司)\s*[:：-]\s*(.+)$/i,
  address: /^(?:address|direcci[oó]n|地址)\s*[:：-]\s*(.+)$/i,
  contact: /^(?:contact|name|contacto|联系人|姓名)\s*[:：-]\s*(.+)$/i,
  email: /^(?:e-?mail|correo|邮箱)\s*[:：-]\s*(.+)$/i,
  phone: /^(?:phone|tel(?:ephone)?|tel[eé]fono|mobile|whatsapp|电话|手机)\s*[:：-]\s*(.+)$/i,
  country: /^(?:country|pa[ií]s|国家(?:\/地区)?)\s*[:：-]\s*(.+)$/i,
  destination: /^(?:destination|city|ciudad|目的地|城市)\s*[:：-]\s*(.+)$/i,
};

const countries = [
  { pattern: /\b(?:México|Mexico)\b/i, value: "México" },
  { pattern: /\b(?:España|Spain)\b/i, value: "Spain" },
  { pattern: /\b(?:United States|USA)\b/i, value: "United States" },
  { pattern: /\b(?:United Kingdom|UK)\b/i, value: "United Kingdom" },
  { pattern: /\bChina\b|中国/i, value: "China" },
];

function compact(value: string) {
  return value.replace(/\s+/g, " ").trim().replace(/^[-,;\s]+|[-,;\s]+$/g, "");
}

function removeExactDuplicateBlock(value: string) {
  const normalized = value.trim();
  if (normalized.length % 2 !== 0) return normalized;

  const midpoint = normalized.length / 2;
  return normalized.slice(0, midpoint) === normalized.slice(midpoint)
    ? normalized.slice(0, midpoint)
    : normalized;
}

function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

function normalizePhone(value: string) {
  const digits = phoneDigits(value);
  const countryCode = ["52", "34", "44", "86", "1"].find((code) =>
    digits.startsWith(code),
  );
  if (!countryCode) return `+${digits}`;

  const local = digits.slice(countryCode.length);
  if (local.length === 10) {
    return `+${countryCode} ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  if (local.length === 9) {
    return `+${countryCode} ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return `+${countryCode} ${local}`.trim();
}

function addValue(
  result: ParsedCustomerInfo,
  field: CustomerPasteField,
  value: string | undefined,
) {
  const cleaned = value ? compact(value) : "";
  if (!cleaned || result.values[field] !== undefined) return;
  result.values[field] = cleaned;
  result.recognized.push(field);
}

export function parsePastedCustomerInfo(text: string): ParsedCustomerInfo {
  const source = removeExactDuplicateBlock(text.replace(/\r\n?/g, "\n"));
  const result: ParsedCustomerInfo = { values: {}, recognized: [] };
  if (!source) return result;

  for (const line of source.split("\n").map(compact).filter(Boolean)) {
    for (const field of customerPasteFields) {
      const match = line.match(labelPatterns[field]);
      if (match) addValue(result, field, match[1]);
    }
  }

  const email = source.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  addValue(result, "email", email);

  const phoneCandidate = source
    .match(/(?:\+\s*|\()\d[\d()\s-]{7,}\d/g)
    ?.find((candidate) => phoneDigits(candidate).length >= 9);
  if (phoneCandidate) addValue(result, "phone", normalizePhone(phoneCandidate));

  const country = countries.find(({ pattern }) => pattern.test(source));
  addValue(result, "country", country?.value);

  const labelledDestination = result.values.destination;
  const mexicoDestination = source.match(/\b(Tijuana)\s+(Baja California)\b/i);
  const parenthesizedRegionCity = source.match(
    /^(?:Spain\s*,\s*)?\(([^)]+)\)\s+([\p{L}][\p{L} .'-]*?)(?=\s+(?:CP(?:\s*[:.]|\s)|Postal Code|ZIP)\b)/iu,
  );
  if (!labelledDestination && mexicoDestination) {
    addValue(
      result,
      "destination",
      `${mexicoDestination[1]}, ${mexicoDestination[2]}`,
    );
  } else if (!labelledDestination && parenthesizedRegionCity) {
    addValue(
      result,
      "destination",
      `${parenthesizedRegionCity[2]}, ${parenthesizedRegionCity[1]}`,
    );
  }

  const trailingName = source.match(/(?:^|\s[-–—]\s*)([\p{L}][\p{L}'’. -]{1,60})$/u)?.[1];
  if (!result.values.contact && trailingName && trailingName.trim().split(/\s+/).length <= 4) {
    addValue(result, "contact", trailingName);
  }

  if (
    !result.values.address &&
    /\b(?:colonia|calle|CP(?:\s*[:.]|\s)|Postal Code|ZIP|avd\.?|avda\.?|avenida|street|st\.|road|rd\.|avenue|ave\.)/iu.test(source)
  ) {
    let address = source;
    if (phoneCandidate) address = address.replace(phoneCandidate, "");
    if (result.values.contact) {
      address = address.replace(new RegExp(`\\s*[-–—]\\s*${escapeRegExp(result.values.contact)}\\s*$`, "iu"), "");
    }
    if (parenthesizedRegionCity) {
      address = address.replace(parenthesizedRegionCity[0], "");
    }
    if (country && !parenthesizedRegionCity) {
      address = address.replace(country.pattern, "");
    }
    if (mexicoDestination) address = address.replace(mexicoDestination[0], "");
    addValue(result, "address", address);
  }

  if (result.values.phone) {
    result.values.phone = normalizePhone(result.values.phone);
  }

  return result;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function mergeRecognizedCustomerInfo<
  T extends Partial<CustomerPasteFields>,
>(current: T, parsed: ParsedCustomerInfo): T & Partial<CustomerPasteFields> {
  return parsed.recognized.reduce<T & Partial<CustomerPasteFields>>(
    (next, key) =>
      parsed.values[key] === undefined
        ? next
        : { ...next, [key]: parsed.values[key] },
    { ...current },
  );
}
