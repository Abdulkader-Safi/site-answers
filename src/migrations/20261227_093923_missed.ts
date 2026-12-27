import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_missed_questions_status" AS ENUM('open', 'resolved', 'dismissed');
  CREATE TYPE "public"."enum_missed_questions_reason" AS ENUM('unknown', 'notHelpful');
  CREATE TABLE "missed_questions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"text" varchar NOT NULL,
  	"answered_by_id" integer,
  	"resolved_entry_id" integer,
  	"status" "enum_missed_questions_status" DEFAULT 'open' NOT NULL,
  	"reason" "enum_missed_questions_reason" NOT NULL,
  	"count" numeric DEFAULT 1 NOT NULL,
  	"last_asked_at" timestamp(3) with time zone NOT NULL,
  	"normalized" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "missed_questions" ADD CONSTRAINT "missed_questions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "missed_questions" ADD CONSTRAINT "missed_questions_answered_by_id_entries_id_fk" FOREIGN KEY ("answered_by_id") REFERENCES "public"."entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "missed_questions" ADD CONSTRAINT "missed_questions_resolved_entry_id_entries_id_fk" FOREIGN KEY ("resolved_entry_id") REFERENCES "public"."entries"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "missed_questions_project_idx" ON "missed_questions" USING btree ("project_id");
  CREATE INDEX "missed_questions_answered_by_idx" ON "missed_questions" USING btree ("answered_by_id");
  CREATE INDEX "missed_questions_resolved_entry_idx" ON "missed_questions" USING btree ("resolved_entry_id");
  CREATE INDEX "missed_questions_status_idx" ON "missed_questions" USING btree ("status");
  CREATE INDEX "missed_questions_updated_at_idx" ON "missed_questions" USING btree ("updated_at");
  CREATE INDEX "missed_questions_created_at_idx" ON "missed_questions" USING btree ("created_at");
  CREATE UNIQUE INDEX "project_normalized_reason_idx" ON "missed_questions" USING btree ("project_id","normalized","reason");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "missed_questions" CASCADE;
  DROP TYPE "public"."enum_missed_questions_status";
  DROP TYPE "public"."enum_missed_questions_reason";`)
}
