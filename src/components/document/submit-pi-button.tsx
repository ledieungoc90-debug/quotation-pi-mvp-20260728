"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function SubmitPiButton({ id }: { id: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [formalCreated, setFormalCreated] = useState(false);

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/documents/${id}/submit`, { method: "POST" });
      const result = (await response.json()) as {
        error?: string;
        issues?: Array<{ message?: string }>;
        feishuSynced?: boolean;
      };
      if (!response.ok) {
        setError(
          [
            result.error ?? "PI 提交失败",
            ...(result.issues ?? []).map((issue) => issue.message).filter(Boolean),
          ].join("；"),
        );
        return;
      }
      if (result.feishuSynced === false) {
        setFormalCreated(true);
        setError("正式 PI 已生成，但飞书同步失败。请稍后重试同步。");
        return;
      }
      router.push(`/documents/${id}`);
      router.refresh();
    } catch {
      setError("网络异常，未能确认提交结果，请刷新后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="draft-submit">
      <button type="button" disabled={submitting} onClick={submit}>
        {submitting ? "正在生成正式 PI…" : "确认提交并生成正式 PI"}
      </button>
      {error ? <p className="error" role="alert">{error}</p> : null}
      {formalCreated ? (
        <Link href={`/documents/${id}`}>查看已经生成的正式 PI</Link>
      ) : null}
    </div>
  );
}
