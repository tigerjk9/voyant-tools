import { ingestPastedText, ingestTxtFile } from './txt';

describe('ingestPastedText (1-1)', () => {
  it('붙여넣은 텍스트를 문서 입력으로 변환한다', () => {
    const doc = ingestPastedText('학교가 학교를');
    expect(doc.text).toBe('학교가 학교를');
    expect(doc.title).toBe('붙여넣은 텍스트');
    expect(doc.id).toBeTruthy();
  });

  it('BOM을 제거한다', () => {
    const doc = ingestPastedText('﻿본문');
    expect(doc.text).toBe('본문');
  });

  it('호출마다 고유 id를 만든다', () => {
    expect(ingestPastedText('a').id).not.toBe(ingestPastedText('a').id);
  });
});

describe('ingestTxtFile (1-1)', () => {
  it('.txt 파일을 읽어 확장자를 뗀 제목을 붙인다', async () => {
    const file = new File(['파일 내용입니다'], '수업자료.txt', { type: 'text/plain' });
    const doc = await ingestTxtFile(file);
    expect(doc.text).toBe('파일 내용입니다');
    expect(doc.title).toBe('수업자료');
  });

  it('BOM 있는 파일도 정상 처리한다', async () => {
    const file = new File(['﻿내용'], 'bom.txt', { type: 'text/plain' });
    const doc = await ingestTxtFile(file);
    expect(doc.text).toBe('내용');
  });
});
