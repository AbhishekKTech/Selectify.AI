export async function extractPdf(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  try {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(content.items.map(item => "str" in item ? item.str : "").join(" "));
    }
    const text = pages.join("\n").trim();
    if (!text) throw new Error("No selectable PDF text");
    return text;
  } finally {
    await doc.destroy();
  }
}
