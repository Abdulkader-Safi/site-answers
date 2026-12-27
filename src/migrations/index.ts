import * as migration_20261227_054919_first from './20261227_054919_first';
import * as migration_20261227_065357_messages from './20261227_065357_messages';
import * as migration_20261227_065529_entry_fields from './20261227_065529_entry_fields';
import * as migration_20261227_070716_conversations from './20261227_070716_conversations';

export const migrations = [
  {
    up: migration_20261227_054919_first.up,
    down: migration_20261227_054919_first.down,
    name: '20261227_054919_first',
  },
  {
    up: migration_20261227_065357_messages.up,
    down: migration_20261227_065357_messages.down,
    name: '20261227_065357_messages',
  },
  {
    up: migration_20261227_065529_entry_fields.up,
    down: migration_20261227_065529_entry_fields.down,
    name: '20261227_065529_entry_fields',
  },
  {
    up: migration_20261227_070716_conversations.up,
    down: migration_20261227_070716_conversations.down,
    name: '20261227_070716_conversations'
  },
];
