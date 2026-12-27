import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  redirects: async () => [{ source: '/', destination: '/admin', permanent: false }],
  headers: async () => [
    {
      source: '/widget.js',
      headers: [
        { key: 'Cache-Control', value: 'public, max-age=3600' },
        // Websites that isolate themselves only load scripts that allow it.
        { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
      ],
    },
  ],
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
