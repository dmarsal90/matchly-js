const list = (codes: string) => codes.split(' ');

const EU = list('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE');
const EUROPE = [...EU, ...list('GB NO CH IS LI UA RS BA ME MK AL MD XK AD MC SM VA BY GE AM TR')];
const NORTH_AMERICA = list('US CA MX');
const LATAM = list('MX AR BO BR CL CO CR CU DO EC SV GT HN NI PA PY PE PR UY VE JM TT BZ GY SR HT BS BB');
const ASIA = list('CN JP KR IN PK BD LK NP ID MY SG TH VN PH KH LA MM TW HK MO MN KZ UZ KG TJ TM AZ');
const OCEANIA = list('AU NZ FJ PG WS TO');
const MIDDLE_EAST = list('AE SA QA KW BH OM IL JO LB IQ IR YE SY PS EG TR');
const AFRICA = list('ZA NG KE GH EG MA TN DZ ET UG TZ RW SN CI CM ZW ZM MZ AO NA BW MU');

const MEMBERS: Record<string, string[]> = {
    EU,
    EUROPE,
    EMEA: [...EUROPE, ...MIDDLE_EAST, ...AFRICA],
    NORTH_AMERICA,
    LATAM,
    AMERICAS: [...NORTH_AMERICA, ...LATAM],
    APAC: [...ASIA, ...OCEANIA],
    ASIA,
    AFRICA,
    MIDDLE_EAST,
    OCEANIA,
};

const PARENTS: Record<string, string[]> = {
    EU: ['EUROPE', 'EMEA'], EUROPE: ['EMEA'], AFRICA: ['EMEA'], MIDDLE_EAST: ['EMEA'],
    NORTH_AMERICA: ['AMERICAS'], LATAM: ['AMERICAS'], ASIA: ['APAC'], OCEANIA: ['APAC'],
};

export const inRegion = (region: string, country: string) => MEMBERS[region]?.includes(country.toUpperCase()) ?? false;
export const within = (inner: string, outer: string) => inner === outer || (PARENTS[inner]?.includes(outer) ?? false);
