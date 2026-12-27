import * as migration_20261227_054052_first from './20261227_054052_first';

export const migrations = [
  {
    up: migration_20261227_054052_first.up,
    down: migration_20261227_054052_first.down,
    name: '20261227_054052_first'
  },
];
