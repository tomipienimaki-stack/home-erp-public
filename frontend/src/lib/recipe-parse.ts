import { MEAL_TYPE_LABELS, PANTRY_UNITS, type MealType, type PantryCategory, type PantryUnit } from '../types';
import type { RecipeFormValues } from '../components/RecipeForm';

/** Olemassa oleva aines, jonka nimellä tunnistetaan kategoria ja kirjoitusasu. */
export interface KnownIngredient {
  name: string;
  category: PantryCategory;
}

const INGREDIENT_HEADERS = /^(ainekset|ainesosat|aineosat|tarvikkeet|tarvitset|ingredients)$/;
const INSTRUCTION_HEADERS = /^(ohje|ohjeet|valmistus|valmistusohje|työvaiheet|tee näin|näin teet|instructions|method)$/;

/** Muut yksiköt muunnetaan sovelluksen yksiköiksi; alkuperäinen määrä jää huomautukseksi. */
const UNIT_CONVERSIONS: Record<string, { unit: PantryUnit; factor: number; keepNote: boolean }> = {
  rkl: { unit: 'dl', factor: 0.15, keepNote: true },
  ruokalusikka: { unit: 'dl', factor: 0.15, keepNote: true },
  ruokalusikallinen: { unit: 'dl', factor: 0.15, keepNote: true },
  tl: { unit: 'dl', factor: 0.05, keepNote: true },
  teelusikka: { unit: 'dl', factor: 0.05, keepNote: true },
  teelusikallinen: { unit: 'dl', factor: 0.05, keepNote: true },
  mm: { unit: 'dl', factor: 0.01, keepNote: true },
  maustemitta: { unit: 'dl', factor: 0.01, keepNote: true },
  ml: { unit: 'dl', factor: 0.01, keepNote: false },
  cl: { unit: 'dl', factor: 0.1, keepNote: false },
  litra: { unit: 'l', factor: 1, keepNote: false },
  litraa: { unit: 'l', factor: 1, keepNote: false },
  desi: { unit: 'dl', factor: 1, keepNote: false },
  gramma: { unit: 'g', factor: 1, keepNote: false },
  grammaa: { unit: 'g', factor: 1, keepNote: false },
  gr: { unit: 'g', factor: 1, keepNote: false },
  kilo: { unit: 'kg', factor: 1, keepNote: false },
  kiloa: { unit: 'kg', factor: 1, keepNote: false },
  kappale: { unit: 'kpl', factor: 1, keepNote: false },
  kappaletta: { unit: 'kpl', factor: 1, keepNote: false },
  paketti: { unit: 'pkt', factor: 1, keepNote: false },
  pakettia: { unit: 'pkt', factor: 1, keepNote: false },
  pss: { unit: 'pkt', factor: 1, keepNote: true },
  purkki: { unit: 'prk', factor: 1, keepNote: false },
  purkkia: { unit: 'prk', factor: 1, keepNote: false },
  tölkki: { unit: 'tlk', factor: 1, keepNote: false },
  tölkkiä: { unit: 'tlk', factor: 1, keepNote: false },
};

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125,
};

/** Poistaa WhatsApp/Markdown-muotoilun reunoilta: *lihava*, _kursiivi_, # otsikko. */
function stripFormatting(s: string): string {
  return s
    .trim()
    .replace(/^#+\s*/, '')
    .replace(/^[*_~]+/, '')
    .replace(/[*_~]+$/, '')
    .trim();
}

function headerKey(line: string): string {
  return stripFormatting(line).replace(/:$/, '').trim().toLowerCase();
}

function isBullet(line: string): boolean {
  return /^\s*([-•–]|\*\s)/.test(line);
}

function parseNumber(raw: string): number | null {
  let s = raw.trim();
  let total = 0;
  for (const [ch, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (s.endsWith(ch)) {
      total += val;
      s = s.slice(0, -ch.length).trim();
    }
  }
  if (!s) return total || null;
  const range = s.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (range) return Number(range[2].replace(',', '.')) + total;
  const frac = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (frac) return (frac[1] ? Number(frac[1]) : 0) + Number(frac[2]) / Number(frac[3]) + total;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n + total : null;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const QTY_RE = /^((?:\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?|\d+\s+\d+\/\d+|\d+\/\d+)?\s*[½¼¾⅓⅔⅛]?)\s*/;

export interface ParsedIngredient {
  name: string;
  quantity: number;
  unit: PantryUnit;
  notes: string;
}

/** "400 g lohi (kuutioina)", "2 rkl voita", "½ sipulia", "suolaa" */
export function parseIngredientLine(rawLine: string): ParsedIngredient | null {
  let line = rawLine.trim().replace(/^([-•*–]|\d+\s*[.)])\s*/, '').trim();
  if (!line) return null;

  let notes = '';
  const paren = line.match(/\s*\(([^()]*)\)\s*$/);
  if (paren) {
    notes = paren[1].trim();
    line = line.slice(0, paren.index).trim();
  }
  const comma = line.match(/^(.+?),\s+(.+)$/);
  if (comma && !/\d$/.test(comma[1])) {
    line = comma[1].trim();
    notes = [comma[2].trim(), notes].filter(Boolean).join(', ');
  }

  const m = line.match(QTY_RE);
  const qtyText = m?.[1]?.trim() ?? '';
  const quantity = qtyText ? parseNumber(qtyText) : null;
  let rest = qtyText ? line.slice(m![0].length) : line;

  let unit: PantryUnit = 'kpl';
  let qty = quantity ?? 0;
  if (quantity !== null) {
    const unitMatch = rest.match(/^([a-zåäö]+)\.?(?:\s+|$)/i);
    const word = unitMatch?.[1].toLowerCase();
    if (word && (PANTRY_UNITS as readonly string[]).includes(word)) {
      unit = word as PantryUnit;
      rest = rest.slice(unitMatch![0].length);
    } else if (word && UNIT_CONVERSIONS[word]) {
      const conv = UNIT_CONVERSIONS[word];
      unit = conv.unit;
      qty = round(quantity * conv.factor);
      if (conv.keepNote) notes = [`${qtyText} ${word}`, notes].filter(Boolean).join(', ');
      rest = rest.slice(unitMatch![0].length);
    }
  }

  const name = stripFormatting(rest);
  if (!name) return null;
  return { name: name.charAt(0).toUpperCase() + name.slice(1), quantity: qty || 1, unit, notes };
}

function parseMeta(line: string, out: Partial<RecipeFormValues>): boolean {
  const lower = stripFormatting(line).toLowerCase();
  let hit = false;
  const serv = lower.match(/(\d+)\s*(annos|annosta|hengelle|henkilölle|hlö)/) ?? lower.match(/annoksia:?\s*(\d+)/);
  if (serv) {
    out.servings = Number(serv[1]);
    hit = true;
  }
  const prep = lower.match(/esivalmistelu:?\s*(\d+)\s*min/);
  if (prep) {
    out.prep_time_min = Number(prep[1]);
    hit = true;
  }
  const cook = lower.match(/(kypsennys|valmistusaika|paistoaika|keittoaika):?\s*(\d+)\s*min/);
  if (cook) {
    out.cook_time_min = Number(cook[2]);
    hit = true;
  }
  for (const [type, label] of Object.entries(MEAL_TYPE_LABELS)) {
    if (new RegExp(`(^|[\\s·|])${label.toLowerCase()}($|[\\s·|])`).test(lower)) {
      out.meal_type = type as MealType;
      hit = true;
    }
  }
  return hit;
}

/**
 * Jäsentää jaetun reseptitekstin lomakkeen arvoiksi. Ymmärtää Home ERP:n
 * Jaa-napin muodon tarkasti ja tavallisen reseptitekstin parhaansa mukaan.
 * Palauttaa null, jos tekstistä ei löydy edes nimeä.
 */
export function parseRecipeText(text: string, known: KnownIngredient[] = []): RecipeFormValues | null {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const head: string[] = [];
  const ingredientLines: string[] = [];
  const instructionLines: string[] = [];
  let section: 'head' | 'ingredients' | 'instructions' = 'head';
  let sawIngredientHeader = false;

  for (const raw of lines) {
    const key = headerKey(raw);
    if (INGREDIENT_HEADERS.test(key)) {
      section = 'ingredients';
      sawIngredientHeader = true;
      continue;
    }
    if (INSTRUCTION_HEADERS.test(key)) {
      section = 'instructions';
      continue;
    }
    if (section === 'head') head.push(raw);
    else if (section === 'ingredients') {
      if (raw.trim() === '') continue;
      // Ilman ohje-otsikkoa ensimmäinen ei-listarivi aineslistan jälkeen aloittaa ohjeen.
      if (!isBullet(raw) && ingredientLines.length > 0 && !/^\s*\d/.test(raw)) {
        section = 'instructions';
        instructionLines.push(raw);
      } else ingredientLines.push(raw);
    } else instructionLines.push(raw);
  }

  // Ilman ainekset-otsikkoa: listarivit päästä ovat aineksia, loput ohjetta.
  const out: Partial<RecipeFormValues> = {};
  const headText: string[] = [];
  for (const raw of head) {
    if (!raw.trim()) continue;
    if (!sawIngredientHeader && isBullet(raw) && headText.length > 0) {
      ingredientLines.push(raw);
      continue;
    }
    if (!sawIngredientHeader && ingredientLines.length > 0) {
      instructionLines.push(raw);
      continue;
    }
    if (headText.length > 0 && parseMeta(raw, out)) continue;
    headText.push(raw);
  }

  const name = headText[0] ? stripFormatting(headText[0]) : '';
  if (!name) return null;
  const description = headText.slice(1).map(stripFormatting).filter(Boolean).join(' ');

  const instructions = instructionLines
    .join('\n')
    .trim()
    .split('\n')
    // Jaa-nappi lisää loppuun huomautuksen skaalauksesta; se ei kuulu ohjeeseen.
    .filter((l) => !/^_?Ohjeen määrät ovat alkuperäisen .* mukaan\._?$/.test(l.trim()))
    .join('\n')
    .trim();

  const byName = new Map(known.map((k) => [k.name.trim().toLowerCase(), k]));
  const ingredients = ingredientLines
    .map(parseIngredientLine)
    .filter((i): i is ParsedIngredient => i !== null)
    .map((i) => {
      const match = byName.get(i.name.toLowerCase());
      return {
        name: match?.name ?? i.name,
        quantity: i.quantity,
        unit: i.unit,
        category: match?.category ?? ('muu' as PantryCategory),
        notes: i.notes,
      };
    });

  return {
    name,
    description,
    servings: out.servings ?? 2,
    prep_time_min: out.prep_time_min ?? '',
    cook_time_min: out.cook_time_min ?? '',
    meal_type: out.meal_type ?? 'paivallinen',
    instructions,
    tags: [],
    ingredients,
  };
}
