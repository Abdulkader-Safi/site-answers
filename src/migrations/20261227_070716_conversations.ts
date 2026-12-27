import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_messages_role" AS ENUM('visitor', 'bot');
  CREATE TYPE "public"."enum_messages_outcome" AS ENUM('answered', 'choices', 'unknown', 'action', 'smalltalk');
  CREATE TYPE "public"."enum_messages_helpful" AS ENUM('yes', 'no');
  CREATE TABLE "conversations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"started_on" varchar,
  	"last_message_at" timestamp(3) with time zone NOT NULL,
  	"visitor_token" varchar NOT NULL,
  	"state" jsonb DEFAULT '{}'::jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"conversation_id" integer NOT NULL,
  	"client_message_id" varchar NOT NULL,
  	"role" "enum_messages_role" NOT NULL,
  	"text" varchar,
  	"outcome" "enum_messages_outcome",
  	"source" varchar,
  	"entry_id" integer,
  	"score" numeric,
  	"helpful" "enum_messages_helpful",
  	"extras" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "conversations" ADD CONSTRAINT "conversations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "conversations_project_idx" ON "conversations" USING btree ("project_id");
  CREATE INDEX "conversations_last_message_at_idx" ON "conversations" USING btree ("last_message_at");
  CREATE INDEX "conversations_updated_at_idx" ON "conversations" USING btree ("updated_at");
  CREATE INDEX "conversations_created_at_idx" ON "conversations" USING btree ("created_at");
  CREATE INDEX "conversations_deleted_at_idx" ON "conversations" USING btree ("deleted_at");
  CREATE UNIQUE INDEX "project_visitorToken_idx" ON "conversations" USING btree ("project_id","visitor_token");
  CREATE INDEX "messages_project_idx" ON "messages" USING btree ("project_id");
  CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id");
  CREATE INDEX "messages_outcome_idx" ON "messages" USING btree ("outcome");
  CREATE INDEX "messages_entry_idx" ON "messages" USING btree ("entry_id");
  CREATE INDEX "messages_updated_at_idx" ON "messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "conversation_clientMessageId_role_idx" ON "messages" USING btree ("conversation_id","client_message_id","role");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "conversations" CASCADE;
  DROP TABLE "messages" CASCADE;
  DROP TYPE "public"."enum_messages_role";
  DROP TYPE "public"."enum_messages_outcome";
  DROP TYPE "public"."enum_messages_helpful";`)
}
