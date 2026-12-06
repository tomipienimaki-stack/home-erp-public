import { describe, expect, it } from 'vitest';
import { parseIngredientLine, parseRecipeText } from './recipe-parse';
import { formatRecipeText } from './recipe-share';

const recipe = {
  name: 'Lohikeitto',
  description: 'Kermainen klassikko',
  servings: 4,
  meal_type: 'lounas' as const,
  prep_time_min: 15,
  cook_time_min: 25,
  instructions: '1. Keitä perunat.\n2. Lisää lohi.',
};
const ingredients = [
  { quantity: 400, unit: 'g', notes: 'kuutioina', ingredient: { name: 'Lohi' } },
  { quantity: 2, unit: 'dl', notes: null, ingredient: { name: 'Kerma' } },
  { quantity: 1.5, unit: 'kpl', notes: null, ingredient: { name: 'Sipuli' } },
];

describe('parseRecipeText', () => {
  it('lukee Jaa-napin tuottaman tekstin takaisin samaksi reseptiksi', () => {
    const parsed = parseRecipeText(formatRecipeText(recipe, ingredients));
    expect(parsed).toMatchObject({
      name: 'Lohikeitto',
      description: 'Kermainen klassikko',
      servings: 4,
      meal_type: 'lounas',
      prep_time_min: 15,
      cook_time_min: 25,
      instructions: '1. Keitä perunat.\n2. Lisää lohi.',
    });
    expect(parsed!.ingredients).toEqual([
      { name: 'Lohi', quantity: 400, unit: 'g', category: 'muu', notes: 'kuutioina' },
      { name: 'Kerma', quantity: 2, unit: 'dl', category: 'muu', notes: '' },
      { name: 'Sipuli', quantity: 1.5, unit: 'kpl', category: 'muu', notes: '' },
    ]);
  });

  it('jättää pois skaalaushuomautuksen ja käyttää jaettua annosmäärää', () => {
    const parsed = parseRecipeText(formatRecipeText(recipe, ingredients, 2));
    expect(parsed!.servings).toBe(2);
    expect(parsed!.ingredients[0].quantity).toBe(200);
    expect(parsed!.instructions).toBe('1. Keitä perunat.\n2. Lisää lohi.');
  });

  it('käyttää olemassa olevan aineksen nimeä ja kategoriaa', () => {
    const parsed = parseRecipeText(formatRecipeText(recipe, ingredients), [
      { name: 'lohi', category: 'kala_ja_liha' as any },
    ]);
    expect(parsed!.ingredients[0]).toMatchObject({ name: 'lohi', category: 'kala_ja_liha' });
  });

  it('ymmärtää tavallisen reseptitekstin ilman otsikoita', () => {
    const parsed = parseRecipeText(
      'Pannukakku\nHelppo ja hyvä\n\n- 1 l maitoa\n- 3 munaa\n- 2,5 dl vehnäjauhoja\n- ½ tl suolaa\n\nSekoita ainekset ja paista 225 asteessa.',
    );
    expect(parsed!.name).toBe('Pannukakku');
    expect(parsed!.description).toBe('Helppo ja hyvä');
    expect(parsed!.ingredients.map((i) => [i.name, i.quantity, i.unit])).toEqual([
      ['Maitoa', 1, 'l'],
      ['Munaa', 3, 'kpl'],
      ['Vehnäjauhoja', 2.5, 'dl'],
      ['Suolaa', 0.025, 'dl'],
    ]);
    expect(parsed!.instructions).toBe('Sekoita ainekset ja paista 225 asteessa.');
  });

  it('tunnistaa otsikot kaksoispisteellä ja Markdown-muodossa', () => {
    const parsed = parseRecipeText('# Chili\n\nAinekset:\n400 g jauhelihaa\n1 tlk tomaattimurskaa\n\nOhjeet:\nRuskista liha.');
    expect(parsed!.name).toBe('Chili');
    expect(parsed!.ingredients).toHaveLength(2);
    expect(parsed!.ingredients[1]).toMatchObject({ quantity: 1, unit: 'tlk' });
    expect(parsed!.instructions).toBe('Ruskista liha.');
  });

  it('palauttaa null tyhjälle tekstille', () => {
    expect(parseRecipeText('  \n  ')).toBeNull();
  });
});

describe('parseIngredientLine', () => {
  it('muuntaa rkl:n desilitroiksi ja säilyttää alkuperäisen huomautuksena', () => {
    expect(parseIngredientLine('- 2 rkl voita')).toEqual({ name: 'Voita', quantity: 0.3, unit: 'dl', notes: '2 rkl' });
  });
  it('erottaa pilkun jälkeisen tarkenteen huomautukseksi', () => {
    expect(parseIngredientLine('- 1 sipuli, hienonnettuna')).toEqual({ name: 'Sipuli', quantity: 1, unit: 'kpl', notes: 'hienonnettuna' });
  });
  it('aines ilman määrää saa määrän 1 kpl', () => {
    expect(parseIngredientLine('- suolaa')).toEqual({ name: 'Suolaa', quantity: 1, unit: 'kpl', notes: '' });
  });
});
