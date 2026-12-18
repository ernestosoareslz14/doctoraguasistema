-- Migration: Rastreamento de ferramenta e consumo de tokens no Assistente Gerencial de IA

ALTER TABLE "ai_assistant_queries" ADD COLUMN "userName" TEXT;
ALTER TABLE "ai_assistant_queries" ADD COLUMN "userRole" TEXT;
ALTER TABLE "ai_assistant_queries" ADD COLUMN "unitName" TEXT NOT NULL DEFAULT 'Matriz São Luís';
ALTER TABLE "ai_assistant_queries" ADD COLUMN "toolName" TEXT;
ALTER TABLE "ai_assistant_queries" ADD COLUMN "toolParamsJson" TEXT;
ALTER TABLE "ai_assistant_queries" ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'GEMINI';
ALTER TABLE "ai_assistant_queries" ADD COLUMN "tokensUsed" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "ai_assistant_queries_userId_idx" ON "ai_assistant_queries"("userId");
CREATE INDEX "ai_assistant_queries_createdAt_idx" ON "ai_assistant_queries"("createdAt");
