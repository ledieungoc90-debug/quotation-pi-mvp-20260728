"use client";

import { useState } from "react";

export type DocumentExportVersion = {
  version: number;
  createdAt: string;
};

type DocumentPdfPreviewProps = {
  documentId: string;
  versions: DocumentExportVersion[];
};

function formatExportTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export function DocumentPdfPreview({
  documentId,
  versions,
}: DocumentPdfPreviewProps) {
  const [selectedVersion, setSelectedVersion] = useState(versions[0]?.version);
  if (!selectedVersion) return null;

  const baseUrl = `/documents/${documentId}/versions/${selectedVersion}`;
  const pdfPreviewUrl = `${baseUrl}/pdf?disposition=inline`;
  const pdfDownloadUrl = `${baseUrl}/pdf`;
  const xlsxDownloadUrl = `${baseUrl}/xlsx`;

  return (
    <section
      className="document-preview-section"
      aria-labelledby="pdf-preview-heading"
    >
      <div className="document-preview-toolbar">
        <div>
          <h2 id="pdf-preview-heading">最终 PDF 预览</h2>
          <p>页面展示与最终下载文件完全相同。</p>
        </div>
        <div className="document-preview-downloads">
          <a href={pdfDownloadUrl}>下载 PDF</a>
          <a href={xlsxDownloadUrl}>下载 Excel</a>
          <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">
            在新窗口预览
          </a>
        </div>
      </div>

      <div className="document-version-list" aria-label="导出版本">
        {versions.map((item) => (
          <button
            className="document-version-button"
            type="button"
            key={item.version}
            aria-pressed={item.version === selectedVersion}
            onClick={() => setSelectedVersion(item.version)}
          >
            版本 {item.version} · {formatExportTime(item.createdAt)}
          </button>
        ))}
      </div>

      <iframe
        className="document-pdf-frame"
        title="PI PDF 预览"
        src={pdfPreviewUrl}
      />
      <p className="document-preview-fallback">
        如果浏览器没有显示 PDF，请
        <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">
          单独打开
        </a>
        或<a href={pdfDownloadUrl}>下载文件</a>。
      </p>
    </section>
  );
}
