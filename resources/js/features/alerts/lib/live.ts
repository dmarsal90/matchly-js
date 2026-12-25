// The notices of the signed-in person as they happen.
import type { AppNotification } from '@/features/alerts/types';
import { onUnmounted } from 'vue';

export type LiveNotice = AppNotification['data'] & { id: string };

export function useLiveNotifications(handle: (notice: LiveNotice) => void): void {
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let wait = 2000;
    let stopped = false;

    function connect(): void {
        const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
        socket = new WebSocket(`${scheme}://${window.location.host}/live`);
        socket.onopen = () => (wait = 2000);
        socket.onmessage = (event: MessageEvent<string>) =>
            handle(JSON.parse(event.data) as LiveNotice);
        socket.onclose = () => {
            if (stopped) return;
            retry = setTimeout(connect, wait);
            wait = Math.min(wait * 2, 60_000);
        };
    }

    connect();
    onUnmounted(() => {
        stopped = true;
        clearTimeout(retry);
        socket?.close();
    });
}
