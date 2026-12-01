/**
 * PDF·PNG 내보내기 — 외부 서비스 없이 브라우저 안에서 생성한다.
 *  - PDF: 화면에 렌더된 A4 페이지(.a4-page)를 이미지로 캡처해 jsPDF로 묶는다(한글 폰트 깨짐 없음).
 *  - 인쇄: 웹에서는 window.print() + 인쇄 전용 CSS 도 함께 제공한다.
 *  - PNG: 공유 카드 DOM 을 캡처한다.
 */
import { saveFile, openPdfInToss, isToss } from './platform';

const ymd = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

export const pdfFileName = () => `AI직업팔자_커리어리포트_${ymd()}.pdf`;
export const pngFileName = (ratio: string) => `AI직업팔자_결과카드_${ratio.replace(':', 'x')}_${ymd()}.png`;

async function capture(el: HTMLElement, pixelRatio: number): Promise<string> {
  const { toJpeg } = await import('html-to-image');
  await document.fonts?.ready;
  return toJpeg(el, { quality: 0.92, pixelRatio, backgroundColor: '#F7F5F0', cacheBust: true });
}

export async function buildPdf(pages: HTMLElement[], onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  for (let i = 0; i < pages.length; i++) {
    const img = await capture(pages[i], 2);
    if (i > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(img, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    onProgress?.(i + 1, pages.length);
  }
  pdf.setProperties({ title: 'AI직업팔자 커리어 리포트', creator: 'AI직업팔자' });
  return pdf.output('blob');
}

export async function exportPdf(container: HTMLElement, onProgress?: (done: number, total: number) => void): Promise<string> {
  const pages = Array.from(container.querySelectorAll<HTMLElement>('.a4-page'));
  if (!pages.length) throw new Error('리포트 페이지를 찾지 못했습니다.');
  const blob = await buildPdf(pages, onProgress);
  const name = pdfFileName();
  const r = await saveFile(blob, name, 'application/pdf');
  if (isToss()) {
    try {
      await openPdfInToss(blob, name);
    } catch {
      /* 뷰어 미지원이어도 저장은 완료 */
    }
  }
  return r === 'saved' ? `${name} 파일을 기기에 저장했어요.` : `${name} 다운로드를 시작했어요.`;
}

export async function exportPng(el: HTMLElement, ratio: '4:5' | '1:1'): Promise<string> {
  const { toBlob } = await import('html-to-image');
  await document.fonts?.ready;
  const width = el.offsetWidth || 360;
  const blob = await toBlob(el, { pixelRatio: 1080 / width, cacheBust: true, backgroundColor: '#F7F5F0' });
  if (!blob) throw new Error('이미지를 만들지 못했습니다.');
  const name = pngFileName(ratio);
  const r = await saveFile(blob, name, 'image/png');
  return r === 'saved' ? '이미지를 기기에 저장했어요.' : `${name} 다운로드를 시작했어요.`;
}

export async function exportJson(json: string): Promise<string> {
  const name = `AI직업팔자_백업_${ymd()}.json`;
  const r = await saveFile(new Blob([json], { type: 'application/json' }), name, 'application/json');
  return r === 'saved' ? '백업 파일을 기기에 저장했어요.' : `${name} 다운로드를 시작했어요.`;
}
