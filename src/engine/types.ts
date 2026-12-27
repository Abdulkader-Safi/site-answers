export type Entry = {
  id: string
  title: string
  topic?: string
  answer: string
  questions: string[]
  /** One match per group for a full score. The first group is the subject and must be said. */
  keyGroups?: string[][]
  avoid?: string[]
  /** Hand-written 2, imported 0. */
  priority?: number
  link?: Link
  /** Entry IDs. */
  suggestions?: string[]
  /** ID of an action the answer offers. */
  action?: string
}

export type Link = { url: string; label?: string }

export type FieldType = 'text' | 'longtext' | 'email' | 'phone' | 'choice' | 'datetime'

export type Field = {
  name: string
  label: string
  prompt: string
  type: FieldType
  required?: boolean
  options?: string[]
}

export type Action = {
  id: string
  name: string
  enabled?: boolean
  /** One word from every group must appear. */
  keyGroups?: string[][]
  /** Any one of these starts the action. */
  phrases?: string[]
  avoid?: string[]
  priority?: number
  intro?: string
  fields: Field[]
  successText: string
}

export type SmallTalk = 'greeting' | 'thanks' | 'goodbye' | 'aboutBot'

/** Every sentence the engine can say that is not in an entry or an action. */
export type Messages = Record<
  | SmallTalk
  | 'unknown'
  | 'choices'
  | 'summary'
  | 'cancelled'
  | 'required'
  | 'invalidEmail'
  | 'invalidPhone'
  | 'invalidChoice',
  string
>

export type Settings = {
  botName: string
  messages: Messages
  suggestedEntries?: string[]
  contactAction?: string
  synonyms?: { word: string; alternatives: string[] }[]
}

export type ActionState = {
  id: string
  /** Index of the field being asked. Equal to the number of fields on the summary. */
  step: number
  answers: Record<string, string>
}

export type State = {
  lastEntry?: string
  name?: string
  email?: string
  action?: ActionState
}

export type Choice = { id: string; label: string }

export type Outcome = 'answered' | 'choices' | 'unknown' | 'action' | 'smalltalk'

export type ActionReply = {
  id: string
  status: 'asking' | 'summary' | 'confirmed' | 'cancelled'
  field?: Field
  /** A remembered name or email to offer for this field. */
  suggested?: string
  error?: string
  answers: Record<string, string>
}

/** What the widget shows for an action in progress: the detail it asks for, or everything it collected. */
export type Step = {
  first?: boolean
  field?: Pick<Field, 'type' | 'prompt' | 'options' | 'required'>
  suggested?: string
  details?: { label: string; value: string }[]
}

export type Reply = {
  outcome: Outcome
  text: string
  link?: Link
  choices?: Choice[]
  suggestions?: Choice[]
  action?: ActionReply
  /** An action the visitor can start from here. */
  offerAction?: Choice
  /** `entry:<id>`, `action:<id>` or `settings:<message>`. */
  sourceId: string
  score: number
  state: State
}

export type Command = 'start' | 'cancel' | 'back' | 'confirm'
