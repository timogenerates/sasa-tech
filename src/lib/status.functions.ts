import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { SasaStatus } from "@/lib/sasa-prompt";
import type { Json } from "@/integrations/supabase/types";
import { loadUserAssessment } from "@/lib/assessment.server";
import { mergeGeneratedAnalysis } from "@/lib/sasa-assessment";

export type SnapshotRow = {
  id: string;
  chat_id: string | null;
  data: SasaStatus;
  overall: number | null;
  status: string | null;
  created_at: string;
};

export const saveStatusSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { chatId?: string | null; data: SasaStatus }) =>
    z
      .object({
        chatId: z.string().uuid().nullable().optional(),
        data: z.any(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }): Promise<{ id: string; data: SasaStatus }> => {
    const { supabase, userId } = context;
    const generated = data.data as SasaStatus;
    // Scores are always rebuilt from owned history. The client may contribute
    // presentation prose, but cannot save arbitrary numbers into the archive.
    const assessment = await loadUserAssessment(supabase, userId);
    if (!assessment.complete) throw new Error("Couldn't verify assessment history. Try again.");
    const canonical = mergeGeneratedAnalysis(assessment.status, generated);
    const { data: row, error } = await supabase
      .from("status_snapshots")
      .insert({
        user_id: userId,
        chat_id: data.chatId ?? null,
        data: canonical as unknown as NonNullable<Json>,
        overall: canonical.overall,
        status: canonical.status,
      })
      .select("id")
      .single();
    if (error || !row) { console.error("[status] save", error); throw new Error("Couldn't save snapshot."); }
    return { id: row.id, data: canonical };
  });

export const listStatusSnapshots = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SnapshotRow[]> => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("status_snapshots")
      .select("id,chat_id,data,overall,status,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) { console.error("[status] list", error); throw new Error("Couldn't load snapshots."); }
    return (data ?? []) as unknown as SnapshotRow[];
  });