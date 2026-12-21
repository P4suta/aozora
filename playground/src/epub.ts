import { strToU8, zipSync } from 'fflate';

export function epub(page: DocumentFragment, serializer: XMLSerializer) {
  const title = (page.querySelector('h1')?.textContent?.trim() || '青空文庫')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const html = (body: string) =>
    strToU8(`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="ja">
<head><title>${title}</title></head><body>${body}</body></html>`);
  const bytes = zipSync({
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml':
      strToU8(`<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="package.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`),
    'package.opf':
      strToU8(`<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">urn:uuid:${crypto.randomUUID()}</dc:identifier>
<dc:title>${title}</dc:title><dc:language>ja</dc:language>
<meta property="dcterms:modified">${modified}</meta>
</metadata>
<manifest>
<item id="book" href="book.xhtml" media-type="application/xhtml+xml"/>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
</manifest>
<spine><itemref idref="book"/></spine>
</package>`),
    'book.xhtml': html(serializer.serializeToString(page)),
    'nav.xhtml': html(
      `<nav epub:type="toc"><h1>目次</h1><ol><li><a href="book.xhtml">${title}</a></li></ol></nav>`,
    ),
  });
  return new Blob([new Uint8Array(bytes)], { type: 'application/epub+zip' });
}
