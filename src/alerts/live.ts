// New notices reach the open app over a websocket, served by this same process.
import { ServerResponse, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const PER_USER = 10;
// Signing out elsewhere or changing the password takes effect when the socket is opened again.
const LIFETIME = 10 * 60_000;

// shortcut: in this process; several servers would need the notices passed between them.
const sockets = new Map<number, Set<WebSocket>>();

export function publish(userId: number, notice: object): void {
    for (const socket of sockets.get(userId) ?? []) socket.send(JSON.stringify(notice));
}

/** Only our own pages may open it: another site's would carry the visitor's cookie too. */
function sameOrigin(req: IncomingMessage): boolean {
    const { origin, host } = req.headers;
    if (!origin || !URL.canParse(origin)) return false;
    return new URL(origin).host === host || (!!process.env.APP_URL && new URL(origin).origin === new URL(process.env.APP_URL).origin);
}

/** Signs the upgrade request in with the same session the pages use. */
const run = (handler: RequestHandler, req: Request, res: Response) => new Promise<void>((done, fail) => void handler(req, res, ((error) => (error ? fail(error) : done())) as NextFunction));

export function serveLive(server: Server, session: RequestHandler, user: RequestHandler): () => void {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });

    const open = (socket: WebSocket, userId: number) => {
        const own = sockets.get(userId) ?? new Set();
        sockets.set(userId, own.add(socket));
        if (own.size > PER_USER) own.values().next().value!.terminate();
        let alive = true;
        const ping = setInterval(() => {
            if (!alive) return socket.terminate();
            alive = false;
            socket.ping();
        }, 30_000);
        const expires = setTimeout(() => socket.close(4000), LIFETIME);
        socket.on('pong', () => (alive = true));
        socket.on('error', () => socket.terminate());
        socket.on('close', () => {
            clearInterval(ping);
            clearTimeout(expires);
            own.delete(socket);
            if (!own.size) sockets.delete(userId);
        });
    };

    server.on('upgrade', (req: IncomingMessage, stream: Duplex, head: Buffer) => {
        const refuse = () => stream.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        stream.on('error', () => stream.destroy());
        if (req.url !== '/live' || !sameOrigin(req)) return refuse();
        const request = req as Request;
        const response = new ServerResponse(req) as Response;
        run(session, request, response)
            .then(() => run(user, request, response))
            .then(() => {
                const signedIn = request.user;
                if (!signedIn?.emailVerifiedAt || !signedIn.realtime) return refuse();
                wss.handleUpgrade(req, stream, head, (socket) => open(socket, signedIn.id));
            })
            .catch(refuse);
    });
    return () => {
        for (const socket of wss.clients) socket.terminate();
    };
}
