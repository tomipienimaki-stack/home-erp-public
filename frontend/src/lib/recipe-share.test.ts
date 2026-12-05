import { describe, expect, it } from 'vitest';
import { formatRecipeText } from './recipe-share';

const recipe = {
  name: 'Lohikeitto',
  description: 'Kermainen klassikko',
  servings: 4,
  prep_time_min: 15,
  cook_time_min: 25,
  instructions: '1. Keitä perunat.\n2. Lisää lohi.',
};
const ingredients = [
  { quantity: 400, unit: 'g', notes: 'kuutioina', ingredient: { name: 'Lohi' } },
  { quantity: 2, unit: 'dl', notes: null, ingredient: { name: 'Kerma' } },
];

describe('formatRecipeText', () => {
  it('muotoilee reseptin WhatsApp-tekstiksi', () => {
    const text = formatRecipeText(recipe, ingredients);
    expect(text).toContain('*Lohikeitto*');
    expect(text).toContain('_Kermainen klassikko_');
    expect(text).toContain('4 annosta · esivalmistelu 15 min · kypsennys 25 min');
    expect(text).toContain('- 400 g Lohi (kuutioina)');
    expect(text).toContain('- 2 dl Kerma');
    expect(text).toContain('*Ohje*\n1. Keitä perunat.');
    expect(text).not.toContain('alkuperäisen');
  });

  it('skaalaa ainesmäärät annosmäärän mukaan', () => {
    const text = formatRecipeText(recipe, ingredients, 2);
    expect(text).toContain('2 annosta');
    expect(text).toContain('- 200 g Lohi');
    expect(text).toContain('- 1 dl Kerma');
    expect(text).toContain('alkuperäisen 4 annoksen mukaan');
  });

  it('kestää puuttuvat kentät', () => {
    const text = formatRecipeText({ name: 'Leipä' }, []);
    expect(text).toBe('*Leipä*\n\n1 annos');
  });
});
