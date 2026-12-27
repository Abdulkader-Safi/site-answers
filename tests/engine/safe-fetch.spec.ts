import { createServer } from 'node:http'
import type { AddressInfo, LookupFunction } from 'node:net'
import { gzipSync, type Gunzip } from 'node:zlib'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { download, isPublicAddress, MAX_BYTES, safeFetch } from '@/lib/safeFetch'

const unpackers: Gunzip[] = vi.hoisted(() => [])
vi.mock('node:zlib', async (original) => {
  const zlib = await original<typeof import('node:zlib')>()
  const createGunzip = () => {
    const made = zlib.createGunzip()
    unpackers.push(made)
    return made
  }
  return { ...zlib, createGunzip }
})

const HOSTS = ['example.com', 'www.example.com', '127.0.0.1', '[::1]', 'localhost']

it('knows public addresses from private ones', () => {
  for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect(isPublicAddress(ip), ip).toBe(true)
  for (const ip of [
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.46', '169.254.169.254', '100.64.0.1', '0.0.0.0', '255.255.255.255', '224.0.0.1',
    '::1', '::', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::', 'fe80::1', 'fd00::1', 'ff02::1', 'nonsense', '',
  ]) expect(isPublicAddress(ip), ip).toBe(false)
})

it('asks only for https pages of the allowed websites', async () => {
  const never = () => Promise.reject(new Error('asked anyway'))
  for (const url of [
    'http://example.com/', 'https://evil.com/', 'https://example.com.evil.com/', 'https://example.com:8443/', 'https://user@example.com/', 'file:///etc/passwd',
    'https://127.0.0.1/', 'https://2130706433/', 'https://0x7f.1/', 'https://[::1]/',
  ]) await expect(safeFetch(url, HOSTS, never), url).rejects.toThrow(/Only https|not one of|not a number/)
  // A name that leads to this machine is refused when it is looked up.
  await expect(safeFetch('https://localhost/', HOSTS)).rejects.toThrow('not on the public internet')
})

it('checks the address again after a redirect', async () => {
  const to = (location: string) => async (url: URL) =>
    url.pathname === '/start' ? { status: 301, location, body: '' } : { status: 200, body: 'fine' }
  expect(await safeFetch('https://example.com/start', HOSTS, to('/next'))).toEqual({ status: 200, body: 'fine', url: 'https://example.com/next' })
  expect((await safeFetch('https://example.com/start', HOSTS, to('https://www.example.com/x'))).url).toBe('https://www.example.com/x')
  for (const bad of ['http://example.com/next', 'https://evil.com/', 'https://169.254.169.254/latest', '//127.0.0.1/']) {
    await expect(safeFetch('https://example.com/start', HOSTS, to(bad)), bad).rejects.toThrow()
  }
  await expect(safeFetch('https://example.com/start', HOSTS, to('/start'))).rejects.toThrow('too many times')
})

const server = createServer((request, response) => {
  if (request.url === '/slow') return void response.write('a')
  if (request.url === '/slow-packed') return void response.writeHead(200, { 'Content-Encoding': 'gzip' }).write(gzipSync('a').subarray(0, 12))
  if (request.url === '/big') return void response.end('x'.repeat(MAX_BYTES + 1))
  if (request.url === '/bomb') return void response.setHeader('Content-Encoding', 'gzip').end(gzipSync('x'.repeat(MAX_BYTES * 10)))
  if (request.url === '/gone') return void response.writeHead(404).end('no')
  response.setHeader('Content-Encoding', 'gzip').end(gzipSync('packed \u00e9'))
})
let base: string
beforeAll(() => new Promise<void>((done) => server.listen(0, '127.0.0.1', () => {
  base = `http://test.local:${(server.address() as AddressInfo).port}`
  done()
})))
afterAll(() => server.closeAllConnections())

it('stops at the limits for time and size', async () => {
  const lookup = ((_, options, callback) => options.all ? callback(null, [{ address: '127.0.0.1', family: 4 }]) : callback(null, '127.0.0.1', 4)) as LookupFunction
  const get = (path: string) => download(new URL(base + path), { lookup, timeout: 300 })
  expect(await get('/')).toEqual({ status: 200, body: 'packed \u00e9' })
  expect(await get('/gone')).toMatchObject({ status: 404, body: '' })
  await expect(get('/slow')).rejects.toThrow('within 0.3 seconds')
  await expect(get('/big')).rejects.toThrow('larger than 2 MB')
  for (const [path, reason] of [['/bomb', 'larger than 2 MB'], ['/slow-packed', 'within 0.3 seconds']]) {
    await expect(get(path)).rejects.toThrow(reason)
    expect(unpackers.at(-1)!.destroyed, path).toBe(true)
    expect(unpackers.at(-1)!.bytesWritten).toBeLessThan(MAX_BYTES)
  }
})
