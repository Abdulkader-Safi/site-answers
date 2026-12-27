import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE INDEX "projects_texts_parent_idx" ON "projects_texts" USING btree ("parent_id");
  CREATE INDEX "entries_texts_parent_idx" ON "entries_texts" USING btree ("parent_id");
  CREATE INDEX "_entries_v_texts_parent_idx" ON "_entries_v_texts" USING btree ("parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "projects_texts_parent_idx";
  DROP INDEX "entries_texts_parent_idx";
  DROP INDEX "_entries_v_texts_parent_idx";`)
}
