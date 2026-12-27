/** The answer engine. Based on the design of PyBot (https://github.com/huggingface/pybot, Apache-2.0), rewritten. */
export { answer, type AnswerInput } from './answer'
export { ANSWER, ASK, currentStep, isEmail } from './modules'
export { buildIndex, readLine, type ProjectIndex } from './project-index'
export { findClashes, rankEntries, scoreAction } from './score'
export type * from './types'
export { stem, words } from './understand'
