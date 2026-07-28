"use client";

export default function AppError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="app-error" role="alert">
      <section className="panel">
        <h1>页面需要重新加载</h1>
        <p>系统刚刚更新或连接暂时中断。已填写内容会从本机草稿恢复。</p>
        <button type="button" onClick={() => window.location.reload()}>
          重新加载并恢复草稿
        </button>
        {error.digest ? <small>错误编号：{error.digest}</small> : null}
      </section>
    </main>
  );
}
