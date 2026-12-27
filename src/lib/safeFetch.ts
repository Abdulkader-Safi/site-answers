import { lookup as dnsLookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import type { Readable } from 'node:stream'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { createBrotliDecompress, createGunzip } from 'node:zlib'

export const MAX_BYTES = 2_000_000
const TIMEOUT = 10_000
const MAX_REDIRECTS = 3

/** A reason that can be shown to the owner as it is. */
export class FetchError extends Error {}

const closed = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
  ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) closed.addSubnet(net, bits, 'ipv4')
// Ranges inside the public part of IPv6 that lead to an IPv4 address, or nowhere.
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) closed.addSubnet(net, bits, 'ipv6')
const open = new BlockList()
open.addSubnet('2000::', 3, 'ipv6')

/** An address on the internet, not one of this machine, its network or a cloud provider's inside. */
export const isPublicAddress = (address: string): boolean => {
  const family = isIP(address)
  if (family === 4) return !closed.check(address, 'ipv4')
  return family === 6 && open.check(address, 'ipv6') && !closed.check(address, 'ipv6')
}

/** Looks a name up and gives only public addresses. The connection uses the same answer, so it cannot change in between. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) return callback(new FetchError('The website was not found.'), '')
    if (!found.length || !found.every(({ address }) => isPublicAddress(address))) {
      return callback(new FetchError('That address is not on the public internet.'), '')
    }
    if (options.all) callback(null, found)
    else callback(null, found[0].address, found[0].family)
  })
}

type Download = { status: number; location?: string; body: string }

/** The parts of an address that are checked before a request. A name is checked again when it is looked up. */
export function checkAddress(url: URL) {
  if (url.protocol !== 'https:') throw new FetchError('Only https addresses can be used.')
  if (url.username || url.password || url.port) throw new FetchError('Use an address without a port or a password.')
  if (isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new FetchError('Use the name of the website, not a number.')
}

const readable = (error: Error, timeout: number) => {
  const late = error.name === 'AbortError' || error.name === 'TimeoutError'
  return late ? new FetchError(`No full reply within ${timeout / 1000} seconds.`) : error instanceof FetchError ? error : new FetchError('The connection failed.')
}

/** Sends a request and gives the status of the reply. Its text is not read, and redirects are not followed. */
export const send = (
  url: URL,
  { method, headers, body }: { method: string; headers: Record<string, string>; body: string },
  { lookup = publicLookup, timeout = TIMEOUT }: { lookup?: LookupFunction; timeout?: number } = {},
) =>
  new Promise<number>((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).request(url, {
      method, lookup, agent: false, signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': 'SiteAnswers/1.0', ...headers, 'Content-Length': String(Buffer.byteLength(body)) },
    })
    request.on('error', (error) => reject(readable(error, timeout)))
    request.on('response', (response) => {
      resolve(response.statusCode ?? 0)
      response.destroy()
    })
    request.end(body)
  })

/** One request, with a limit on its time and its size after unpacking. */
export const download = (url: URL, { lookup = publicLookup, timeout = TIMEOUT }: { lookup?: LookupFunction; timeout?: number } = {}) =>
  new Promise<Download>((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).get(url, {
      lookup,
      agent: false,
      signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': 'SiteAnswers/1.0 (website import)', Accept: 'text/html,application/xml;q=0.9,*/*;q=0.5', 'Accept-Encoding': 'br, gzip' },
    })
    let stream: Readable | undefined
    const fail = (error: Error) => {
      request.destroy()
      // The unpacker too, or it goes on with what it already has.
      stream?.destroy()
      reject(readable(error, timeout))
    }
    request.on('error', fail)
    request.on('response', (response) => {
      const status = response.statusCode ?? 0
      if (status !== 200) {
        response.destroy()
        return resolve({ status, location: response.headers.location, body: '' })
      }
      response.on('error', fail)
      const encoding = response.headers['content-encoding']
      const packed = encoding === 'br' ? createBrotliDecompress() : encoding === 'gzip' ? createGunzip() : undefined
      stream = packed ? response.pipe(packed) : response
      const chunks: Buffer[] = []
      let size = 0
      stream.on('error', fail)
      stream.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > MAX_BYTES) return fail(new FetchError('The page is larger than 2 MB.'))
        chunks.push(chunk)
      })
      stream.on('end', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8') }))
    })
  })

/**
 * Reads a page of one of the given hosts, over https only. The address is checked before the request and
 * again after each redirect, so that nobody can use the import to look inside the server's own network.
 */
export async function safeFetch(address: string, hosts: string[], get: (url: URL) => Promise<Download> = download) {
  let url = new URL(address)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (url.protocol !== 'https:') throw new FetchError('Only https addresses can be read.')
    if (url.username || url.password || url.port || !hosts.includes(url.hostname)) {
      throw new FetchError(`${url.host} is not one of the project's allowed websites.`)
    }
    // A name is checked when it is looked up. A plain number never is.
    if (isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new FetchError('Use the name of the website, not a number.')
    const { status, location, body } = await get(url)
    if (![301, 302, 303, 307, 308].includes(status)) return { status, body, url: url.href }
    if (!location || !URL.canParse(location, url)) throw new FetchError('The page sends visitors to an address that does not work.')
    url = new URL(location, url)
  }
  throw new FetchError('The page redirects too many times.')
}
