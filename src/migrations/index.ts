import * as migration_20261227_054919_first from './20261227_054919_first';
import * as migration_20261227_065357_messages from './20261227_065357_messages';

export const migrations = [
  {
    up: migration_20261227_054919_first.up,
    down: migration_20261227_054919_first.down,
    name: '20261227_054919_first',
  },
  {
    up: migration_20261227_065357_messages.up,
    down: migration_20261227_065357_messages.down,
    name: '20261227_065357_messages'
  },
];
