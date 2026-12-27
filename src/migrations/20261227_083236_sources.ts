import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "sources" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"sitemap_url" varchar NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"last_run_at" timestamp(3) with time zone,
  	"last_result" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sources_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  ALTER TABLE "entries" ADD COLUMN "source_id" integer;
  ALTER TABLE "_entries_v" ADD COLUMN "version_source_id" integer;
  ALTER TABLE "sources" ADD CONSTRAINT "sources_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sources_texts" ADD CONSTRAINT "sources_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "sources_project_idx" ON "sources" USING btree ("project_id");
  CREATE INDEX "sources_updated_at_idx" ON "sources" USING btree ("updated_at");
  CREATE INDEX "sources_created_at_idx" ON "sources" USING btree ("created_at");
  CREATE INDEX "sources_texts_order_parent" ON "sources_texts" USING btree ("order","parent_id");
  CREATE INDEX "sources_texts_parent_idx" ON "sources_texts" USING btree ("parent_id");
  ALTER TABLE "entries" ADD CONSTRAINT "entries_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_entries_v" ADD CONSTRAINT "_entries_v_version_source_id_sources_id_fk" FOREIGN KEY ("version_source_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "entries_source_idx" ON "entries" USING btree ("source_id");
  CREATE INDEX "_entries_v_version_version_source_idx" ON "_entries_v" USING btree ("version_source_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sources_texts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sources" CASCADE;
  DROP TABLE "sources_texts" CASCADE;
  ALTER TABLE "entries" DROP CONSTRAINT "entries_source_id_sources_id_fk";
  
  ALTER TABLE "_entries_v" DROP CONSTRAINT "_entries_v_version_source_id_sources_id_fk";
  
  DROP INDEX "entries_source_idx";
  DROP INDEX "_entries_v_version_version_source_idx";
  ALTER TABLE "entries" DROP COLUMN "source_id";
  ALTER TABLE "_entries_v" DROP COLUMN "version_source_id";`)
}
