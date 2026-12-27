import path from 'node:path'

/** Uses the packages of the repository it sits in. */
const config = { turbopack: { root: path.resolve(import.meta.dirname, '../../..') } }
export default config
