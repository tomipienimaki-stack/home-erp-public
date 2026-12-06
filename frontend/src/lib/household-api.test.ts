import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from './api';

describe('apiErrorMessage', () => {
  it('poimii Nestin virheviestin', () => {
    const e = new Error('HTTP 409: {"message":"Tällä sähköpostilla on jo tunnus.","statusCode":409}');
    expect(apiErrorMessage(e, 'x')).toBe('Tällä sähköpostilla on jo tunnus.');
  });
  it('yhdistää validointivirheet', () => {
    const e = new Error('HTTP 400: {"message":["email must be an email","password too short"]}');
    expect(apiErrorMessage(e, 'x')).toBe('email must be an email, password too short');
  });
  it('palauttaa oletuksen, jos viesti ei ole JSONia', () => {
    expect(apiErrorMessage(new Error('HTTP 500: boom'), 'oletus')).toBe('oletus');
  });
});
