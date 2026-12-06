import { formatQuantity } from './cn';
import { MEAL_TYPE_LABELS, type MealType } from '../types';

export interface ShareableRecipe {
  name: string;
  description?: string | null;
  servings?: number | null;
  meal_type?: MealType | null;
  prep_time_min?: number | null;
  cook_time_min?: number | null;
  instructions?: string | null;
}

export interface ShareableIngredient {
  quantity: number | string;
  unit?: string | null;
  notes?: string | null;
  ingredient?: { name?: string | null } | null;
}

/**
 * Muotoilee reseptin jaettavaksi tekstiksi (WhatsApp-muotoilu: *lihava*, _kursiivi_).
 * Ainesmäärät skaalataan annosmäärän mukaan; ohjeteksti jaetaan sellaisenaan.
 */
export function formatRecipeText(
  recipe: ShareableRecipe,
  ingredients: ShareableIngredient[],
  servings?: number,
): string {
  const base = recipe.servings || 1;
  const target = servings ?? base;
  const factor = target / base;
  const lines: string[] = [];

  lines.push(`*${recipe.name.trim()}*`);
  if (recipe.description?.trim()) lines.push(`_${recipe.description.trim()}_`);

  const meta: string[] = [];
  if (recipe.meal_type && MEAL_TYPE_LABELS[recipe.meal_type]) meta.push(MEAL_TYPE_LABELS[recipe.meal_type]);
  meta.push(target === 1 ? '1 annos' : `${target} annosta`);
  if (recipe.prep_time_min) meta.push(`esivalmistelu ${recipe.prep_time_min} min`);
  if (recipe.cook_time_min) meta.push(`kypsennys ${recipe.cook_time_min} min`);
  lines.push('', meta.join(' · '));

  if (ingredients.length > 0) {
    lines.push('', '*Ainekset*');
    for (const ri of ingredients) {
      const qty = Number(ri.quantity) * factor;
      const amount = qty > 0 ? `${formatQuantity(qty)}${ri.unit ? ` ${ri.unit}` : ''} ` : '';
      const name = ri.ingredient?.name?.trim() ?? '';
      const notes = ri.notes?.trim() ? ` (${ri.notes.trim()})` : '';
      lines.push(`- ${amount}${name}${notes}`);
    }
  }

  if (recipe.instructions?.trim()) {
    lines.push('', '*Ohje*', recipe.instructions.trim());
    if (factor !== 1) {
      lines.push('', `_Ohjeen määrät ovat alkuperäisen ${base} annoksen mukaan._`);
    }
  }

  return lines.join('\n');
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Avaa laitteen jakovalikon (puhelimella WhatsApp ym.), muuten kopioi leikepöydälle. */
export async function shareText(title: string, text: string): Promise<ShareResult> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Muut virheet (esim. ei tuettu tässä yhteydessä): yritetään leikepöytää.
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return 'copied';
    }
  } catch {
    // jatketaan vanhaan tapaan
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
