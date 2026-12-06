/**
 * Kotitalous: kaikki tieto on omistajan (SINGLE_USER_ID) alla, ja muut jäsenet
 * käyttävät samaa dataa omilla tunnuksillaan. Jäsenyys on Supabase-tunnuksen
 * app_metadatassa, jota vain palvelinavain voi muuttaa.
 */
export const HOUSEHOLD_META_KEY = 'home_erp_household';

export interface AuthUserLike {
  id: string;
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
}

export function isHouseholdMember(user: AuthUserLike | null | undefined, ownerId: string): boolean {
  if (!user) return false;
  return user.id === ownerId || user.app_metadata?.[HOUSEHOLD_META_KEY] === ownerId;
}

/** Pyyntöön liitetty kirjautunut käyttäjä. API-avaimella tullut pyyntö toimii omistajana. */
export interface RequestUser {
  id: string;
  email: string | null;
  viaApiKey?: boolean;
}

export const REQUEST_USER_KEY = 'homeErpUser';
