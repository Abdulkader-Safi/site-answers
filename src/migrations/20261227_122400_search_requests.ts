import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "submissions" ADD COLUMN "search_text" varchar;
   UPDATE "submissions" SET "search_text" = (SELECT string_agg("value", ' ') FROM jsonb_each_text("data")) WHERE jsonb_typeof("data") = 'object';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "submissions" DROP COLUMN "search_text";`)
}
