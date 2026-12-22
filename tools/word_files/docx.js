// Which essay a Word file belongs to: the mark Study Buddy puts in it (a custom property, which Word and LibreOffice keep)
async function docxEssay(buf){ const x = await docxPart(buf, 'docProps/custom.xml'); const m = x && /name="StudyBuddyEssay"[^>]*>\s*<vt:lpwstr>([^<]*)<\/vt:lpwstr>/.exec(x); return m ? m[1].replace(/&amp;/g, '&') : ''; }
async function docxText(buf){ let xml = await docxPart(buf, 'word/document.xml'); if (xml == null) throw new Error('no text');
  const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (m, h, n) => { try { return String.fromCodePoint(parseInt(n, h ? 16 : 10)); } catch(e) { return ''; } }).replace(/&amp;/g, '&');
  xml = xml.replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/g, '').replace(/<w:p(?:\s[^>]*)?\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>|<w:cr\/>/g, '\n').replace(/<w:noBreakHyphen\/>/g, '-');
  let out = ''; const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<[^>]+>|([\n\t])/g; let m;   // only the words themselves: deleted (tracked) words and field codes are left out
  while ((m = re.exec(xml))) { if (m[1] !== undefined) out += un(m[1]); else if (m[2]) out += m[2]; }
  return out.replace(/\n{3,}/g, '\n\n'); }
