import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { SasaStatus } from "./sasa-prompt";
import {
  buildAssessmentPromptContext,
  buildSasaAssessment,
  type AssessmentMessage,
} from "./sasa-assessment";

export type LoadedAssessment = {
  status: SasaStatus;
  promptContext: string;
  messageCount: number;
  complete: boolean;
};

/**
 * Builds account-wide context from user-owned rows. Only user messages become
 * scoring evidence; assistant output can explain a reading but cannot inflate it.
 */
export async function loadUserAssessment(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<LoadedAssessment> {
  const [messagesResult, snapshotsResult, chatsResult] = await Promise.all([
    supabase
      .from("messages")
      .select("role,content,created_at")
      .eq("user_id", userId)
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(600),
    supabase
      .from("status_snapshots")
      .select("data,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("chats")
      .select("summary")
      .eq("user_id", userId)
      .eq("archived", false)
      .neq("summary", "")
      .order("updated_at", { ascending: false })
      .limit(25),
  ]);

  if (messagesResult.error) console.error("[assessment] load messages", messagesResult.error);
  if (snapshotsResult.error) console.error("[assessment] load prior snapshot", snapshotsResult.error);
  if (chatsResult.error) console.error("[assessment] load summaries", chatsResult.error);

  const messages: AssessmentMessage[] = (messagesResult.data ?? [])
    .reverse()
    .map((row) => ({
      role: "user" as const,
      content: row.content,
      createdAt: row.created_at,
    }));
  const latest = snapshotsResult.data?.[0];
  const previous = latest?.data && typeof latest.data === "object"
    ? latest.data as unknown as SasaStatus
    : null;
  const status = buildSasaAssessment({ messages, previous });
  const summaries = (chatsResult.data ?? []).map((chat) => chat.summary).filter(Boolean);
  return {
    status,
    promptContext: buildAssessmentPromptContext(status, messages, summaries),
    messageCount: messages.length,
    complete: !messagesResult.error,
  };
}
