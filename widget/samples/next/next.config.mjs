import path from 'node:path'

/** Uses the packages of the repository it sits in. */
export default { turbopack: { root: path.resolve(import.meta.dirname, '../../..') } }
