import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "connections" ADD COLUMN "full_access" boolean DEFAULT false;
  ALTER TABLE "oauth_codes" ADD COLUMN "full_access" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "connections" DROP COLUMN "full_access";
  ALTER TABLE "oauth_codes" DROP COLUMN "full_access";`)
}
