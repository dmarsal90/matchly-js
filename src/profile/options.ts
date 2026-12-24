const list = (values: string) => values.split(',');

export const CURRENCIES = list('USD,EUR,GBP,CAD,AUD,CHF,BRL,MXN,ARS,COP,CLP,INR,PLN,SEK,NOK,DKK,JPY');
export const LANGUAGE_LEVELS = list('A1,A2,B1,B2,C1,C2,native');
export const SALARY_PERIODS = list('hour,day,week,month,year');
export const REGIONS = list('EUROPE,EU,EMEA,NORTH_AMERICA,LATAM,AMERICAS,APAC,ASIA,AFRICA,MIDDLE_EAST,OCEANIA');
export const DEALBREAKERS = list('remote_only,salary_disclosed,salary_floor,employment_type_strict,region_strict');
export const STEPS = list('role,skills,languages,location,conditions');
export const MAX_SKILLS = 40;
export const MAX_CV_KILOBYTES = 10_240;
export const MAX_CVS = 5;
