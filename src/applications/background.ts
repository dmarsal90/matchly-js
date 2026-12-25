import { Logger } from '@nestjs/common';

const running = new Set<Promise<void>>();
/** For tests: waits for everything being written. */
export const writingIdle = () => Promise.all(running);

/** shortcut: in this process, as free hosts have no workers; what a restart cuts off shows as failed and can be retried. */
export function later(label: string, work: Promise<void>): void {
    const task = work
        .catch((error: unknown) => new Logger('Background').error(`${label} not saved: ${(error as Error).name}`))
        .then(() => {
            running.delete(task);
        });
    running.add(task);
}
