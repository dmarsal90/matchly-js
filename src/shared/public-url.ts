import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// Addresses a fetched page must never lead us to.
const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) {
    blocked.addSubnet(net, bits);
}
// For IPv6 only public unicast is let through, less the ranges that wrap other addresses.
const unicast = new BlockList();
unicast.addSubnet('2000::', 3, 'ipv6');
const wrapped = new BlockList();
for (const [net, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]] as const) wrapped.addSubnet(net, bits, 'ipv6');

export function isPublicIp(ip: string): boolean {
    if (isIP(ip) === 4) return !blocked.check(ip);
    return isIP(ip) === 6 && unicast.check(ip, 'ipv6') && !wrapped.check(ip, 'ipv6');
}

const INTERNAL = ['localhost', 'local', 'internal', 'localdomain', 'home.arpa', 'lan'];

/** Parses an address that may be followed, without asking DNS; null if it may not. */
export function publicTarget(url: string): URL | null {
    if (!URL.canParse(url)) return null;
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) return null;
    if (!['', '80', '443', '8080', '8443'].includes(parsed.port)) return null;
    if (isIP(host)) return isPublicIp(host) ? parsed : null;
    return host.includes('.') && !INTERNAL.some((name) => host === name || host.endsWith(`.${name}`)) ? parsed : null;
}

export const looksPublic = (url: string) => publicTarget(url) !== null;

/** The address to connect to, only if every address of the name is public. */
export async function resolvePublic(host: string, resolve = (name: string) => lookup(name, { all: true })) {
    const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await resolve(host);
    if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) throw new Error(`${host} is not a public host`);
    return addresses[0];
}
