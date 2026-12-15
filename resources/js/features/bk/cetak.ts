/** Cetak isi elemen surat lewat iframe tersembunyi (style inline ikut terbawa). */
export function cetakElemen(el: HTMLElement, judul: string): void {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(
        `<!doctype html><html><head><title>${judul}</title><style>@page{size:A4;margin:16mm}body{margin:0}</style></head><body>${el.outerHTML}</body></html>`,
    );
    doc.close();
    const jalan = () => {
        iframe.contentWindow!.focus();
        iframe.contentWindow!.print();
        setTimeout(() => iframe.remove(), 1000);
    };
    // Tunggu logo termuat dulu
    const img = doc.querySelector('img');
    if (img && !img.complete) img.onload = img.onerror = jalan;
    else setTimeout(jalan, 50);
}
