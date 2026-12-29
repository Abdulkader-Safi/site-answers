import * as migration_20261227_054919_first from './20261227_054919_first';
import * as migration_20261227_065357_messages from './20261227_065357_messages';
import * as migration_20261227_065529_entry_fields from './20261227_065529_entry_fields';
import * as migration_20261227_070716_conversations from './20261227_070716_conversations';
import * as migration_20261227_072815_texts_parent_index from './20261227_072815_texts_parent_index';
import * as migration_20261227_081103_business_in_replies from './20261227_081103_business_in_replies';
import * as migration_20261227_083236_sources from './20261227_083236_sources';
import * as migration_20261227_083730_jobs from './20261227_083730_jobs';
import * as migration_20261227_085119_actions from './20261227_085119_actions';
import * as migration_20261227_090409_deliver from './20261227_090409_deliver';
import * as migration_20261227_093923_missed from './20261227_093923_missed';
import * as migration_20261227_101523_connections from './20261227_101523_connections';
import * as migration_20261227_105418_button from './20261227_105418_button';
import * as migration_20261227_115526_payload_mcp from './20261227_115526_payload_mcp';
import * as migration_20261227_122400_search_requests from './20261227_122400_search_requests';
import * as migration_20261229_183543_full_access from './20261229_183543_full_access';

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
    name: '20261227_070716_conversations',
  },
  {
    up: migration_20261227_072815_texts_parent_index.up,
    down: migration_20261227_072815_texts_parent_index.down,
    name: '20261227_072815_texts_parent_index',
  },
  {
    up: migration_20261227_081103_business_in_replies.up,
    down: migration_20261227_081103_business_in_replies.down,
    name: '20261227_081103_business_in_replies',
  },
  {
    up: migration_20261227_083236_sources.up,
    down: migration_20261227_083236_sources.down,
    name: '20261227_083236_sources',
  },
  {
    up: migration_20261227_083730_jobs.up,
    down: migration_20261227_083730_jobs.down,
    name: '20261227_083730_jobs',
  },
  {
    up: migration_20261227_085119_actions.up,
    down: migration_20261227_085119_actions.down,
    name: '20261227_085119_actions',
  },
  {
    up: migration_20261227_090409_deliver.up,
    down: migration_20261227_090409_deliver.down,
    name: '20261227_090409_deliver',
  },
  {
    up: migration_20261227_093923_missed.up,
    down: migration_20261227_093923_missed.down,
    name: '20261227_093923_missed',
  },
  {
    up: migration_20261227_101523_connections.up,
    down: migration_20261227_101523_connections.down,
    name: '20261227_101523_connections',
  },
  {
    up: migration_20261227_105418_button.up,
    down: migration_20261227_105418_button.down,
    name: '20261227_105418_button',
  },
  {
    up: migration_20261227_115526_payload_mcp.up,
    down: migration_20261227_115526_payload_mcp.down,
    name: '20261227_115526_payload_mcp',
  },
  {
    up: migration_20261227_122400_search_requests.up,
    down: migration_20261227_122400_search_requests.down,
    name: '20261227_122400_search_requests',
  },
  {
    up: migration_20261229_183543_full_access.up,
    down: migration_20261229_183543_full_access.down,
    name: '20261229_183543_full_access'
  },
];
