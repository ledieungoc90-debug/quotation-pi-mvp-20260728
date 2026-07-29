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
  const [failedVersion, setFailedVersion] = useState<number>();
  if (!selectedVersion) return null;

  const baseUrl = `/documents/${documentId}/versions/${selectedVersion}`;
  const pdfPreviewUrl = `${baseUrl}/pdf?disposition=inline`;
  const pdfDownloadUrl = `${baseUrl}/pdf`;
  const xlsxDownloadUrl = `${baseUrl}/xlsx`;
  const imagePreviewUrl = `${baseUrl}/preview`;
  const imageFailed = failedVersion === selectedVersion;

  return (
    <section
      className="document-preview-section"
      aria-labelledby="pdf-preview-heading"
    >
      <div className="document-preview-toolbar">
        <div>
          <h2 id="pdf-preview-heading">最终 PDF 预览</h2>
          <p>首图由最终 PDF 直接生成，点击可打开完整文件。</p>
        </div>
        <div className="document-preview-downloads">
          <a href={pdfDownloadUrl}>下载 PDF</a>
          <a href={xlsxDownloadUrl}>下载 Excel</a>
          <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">
            打开完整 PDF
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

      {imageFailed ? (
        <div className="document-preview-error" role="status">
          <strong>预览图加载失败</strong>
          <p>完整 PDF 仍可正常打开和下载。</p>
          <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">
            在新窗口打开完整 PDF
          </a>
        </div>
      ) : (
        <a
          className="document-preview-image-link"
          href={pdfPreviewUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="查看完整 PDF"
        >
          <img
            className="document-preview-image"
            title="PI PDF 第一页预览"
            alt={`版本 ${selectedVersion} 的 PI PDF 第一页`}
            src={imagePreviewUrl}
            width={893}
            height={1263}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onError={() => setFailedVersion(selectedVersion)}
          />
        </a>
      )}
    </section>
  );
}
