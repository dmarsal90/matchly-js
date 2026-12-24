import type { Source } from '../source.js';
import { employers } from './ats.js';
import { boards } from './boards.js';
import { accounts } from './keyed.js';

export const allSources = (env: NodeJS.ProcessEnv = process.env): Source[] => [...boards, ...accounts(env), ...employers];

/** On unless `JOBS_<KEY>_ENABLED` says no; those needing keys stay off without them. */
export function enabled(source: Source, env: NodeJS.ProcessEnv): boolean {
    const flag = env[`JOBS_${source.key.toUpperCase()}_ENABLED`]?.toLowerCase();
    if (flag === 'false' || flag === '0') return false;
    return (source.needs ?? []).every((name) => env[name]);
}
