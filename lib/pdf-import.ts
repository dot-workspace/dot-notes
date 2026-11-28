export interface ImportedPdf {
  title: string;
  pageCount: number;
  extractedPages: number;
  markdown: string;
}

const MAX_PAGES = 40;

export async function extractPdfToMarkdown(
  file: File,
  onProgress?: (done: number, total: number) => void,
): Promise<ImportedPdf> {
  // Read File bytes immediately before any async import or input reset
  const buffer = await file.arrayBuffer();
  if (!buffer || buffer.byteLength === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes). Please choose a valid PDF file.`);
  }

  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
  }

  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
  const pageCount = doc.numPages;
  const limit = Math.min(pageCount, MAX_PAGES);
  const sections: string[] = [];

  for (let i = 1; i <= limit; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      sections.push(`## Page ${i}\n\n${text}`);
    }
    onProgress?.(i, limit);
  }

  const title = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported PDF';
  const footer =
    pageCount > MAX_PAGES
      ? `\n\n> Note: Imported first ${MAX_PAGES} of ${pageCount} pages locally in your browser.`
      : '';
  const body =
    sections.length > 0
      ? sections.join('\n\n') + footer
      : '> No selectable text was found in this PDF (it may be a scanned image PDF).';

  return {
    title,
    pageCount,
    extractedPages: limit,
    markdown: `# ${title}\n\n*Imported from ${file.name} (${pageCount} page${pageCount === 1 ? '' : 's'})*\n\n${body}`,
  };
}
