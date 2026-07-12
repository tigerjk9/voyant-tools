// 사용 가이드 (5-1) — 교사용 학교급별(초·중·고) 수업 시나리오 3종 탑재
export function GuideSection() {
  return (
    <details className="guide">
      <summary>👁️✨ 사용 가이드 — 수업에서 이렇게 사용해 보세요!</summary>
      <div className="guide-body">
        <section className="guide-intro">
          <h3>기본 사용법</h3>
          <ol>
            <li>텍스트를 붙여넣거나 파일(.txt, .docx, .hwpx, .pdf)을 업로드 대기 영역에 끌어다 놓습니다.</li>
            <li>
              <strong>분석하기</strong>를 누르면 로컬 브라우저에서 형태소 분석이 진행됩니다.
              <br />
              <small>※ "학교가·학교를·학교에서" 같은 어절이 <strong>'학교'</strong>라는 형태소 하나로 정확히 정렬되어 집계됩니다.</small>
            </li>
            <li>워드클라우드에서 특정 단어를 클릭하면 Trends, KWIC, 원문 리더가 해당 단어 기준으로 즉시 동기화됩니다.</li>
            <li>결과는 CSV 데이터나 PNG 이미지로 내보내거나, 프로젝트 파일(.json) 또는 해시 링크로 복사하여 동료와 즉시 공유할 수 있습니다.</li>
          </ol>
        </section>

        <hr className="guide-divider" />

        <section className="guide-scenario">
          <div className="scenario-card elementary">
            <span className="badge-level">초등학교급</span>
            <h4>교과: 국어 (중심 단어로 이야기의 핵심 인물 및 사건 찾기)</h4>
            <div className="scenario-details">
              <p><strong>📌 추천 텍스트:</strong> 전래동화 「흥부전」 또는 「토끼전」</p>
              <p><strong>💡 수업 진행 시나리오 (1차시):</strong></p>
              <ol>
                <li>예시 목록에서 전래동화를 불러오거나 교사가 준비한 흥부전 텍스트를 분석합니다.</li>
                <li><strong>발문 및 탐색:</strong> 워드클라우드에서 가장 크게 보이는 단어 5개를 찾게 합니다. ("흥부, 놀부, 제비, 박, 돈" 등)</li>
                <li><strong>인물 성격 분석:</strong> '흥부'와 '놀부'를 각각 클릭한 뒤, 우측 **'연어(공기어)'** 탭을 관찰합니다. '흥부'와 함께 나타나는 단어(가난, 매, 눈물)와 '놀부'와 함께 나타나는 단어(욕심, 밥, 쫓아내다)를 비교하여 인물의 성격 카드를 채워봅니다.</li>
                <li><strong>스토리맵 그리기:</strong> 가장 빈도가 높은 '박'을 클릭하고 **'문색(KWIC)'** 패널을 활용해 흥부가 켠 박에서 무엇이 나왔고 놀부가 켠 박에서 무엇이 나왔는지 핵심 사건의 단서를 모아 발표합니다.</li>
              </ol>
              <p className="teacher-tip"><strong>🏫 교사 지도 팁:</strong> 단어의 단순 크기가 이야기 속 중요도를 반영한다는 점을 알려주고, 학생들이 퀴즈를 풀듯 텍스트 마이닝에 흥미를 느끼게 유도하세요.</p>
            </div>
          </div>

          <div className="scenario-card middle">
            <span className="badge-level">중학교급</span>
            <h4>교과: 국어 (문학 작품 속 인물 간 갈등 전개 추적하기)</h4>
            <div className="scenario-details">
              <p><strong>📌 추천 텍스트:</strong> 김유정 「동백꽃」 (예시 코퍼스 제공)</p>
              <p><strong>💡 수업 진행 시나리오 (1차시):</strong></p>
              <ol>
                <li>예시 목록에서 <strong>동백꽃</strong> 코퍼스를 원클릭으로 로드합니다.</li>
                <li><strong>소설 구성 단계 추적:</strong> 워드클라우드에서 갈등의 중심 매개체인 **'닭'**을 클릭합니다.</li>
                <li>**'추이'** 패널에서 가로축(1~10구간)의 그래프 흐름을 확인합니다. 소설 구성 5단계(발단-전개-위기-절정-결말) 중 '닭'이 집중적으로 분포하는 구간이 어디인지 토론해봅니다. (위기~절정부에서 빈도가 치솟는 현상 확인)</li>
                <li><strong>문맥 속 감정 탐색:</strong> '점순'을 클릭하고 **'문맥(Contexts/KWIC)'** 패널을 통해 '점순'이 서술자('나')에게 취한 행동들을 전후 맥락(감자, 찌르다, 울다)으로 비교하며 점순이의 간접적인 심리 상태를 논리적으로 서술해 봅니다.</li>
              </ol>
              <p className="teacher-tip"><strong>🏫 교사 지도 팁:</strong> 1인칭 관찰자/주인공 시점 소설에서 드러나지 않는 상대방의 심리와 갈등의 심화를 '단어 빈도 추이'라는 정량적 궤적으로 시각화하여 확인하는 융합적 사고를 유도합니다.</p>
            </div>
          </div>

          <div className="scenario-card high">
            <span className="badge-level">고등학교급</span>
            <h4>교과: 국어(매체/독서) 또는 사회 (다중 문서 비교를 통한 시대적 가치 읽기)</h4>
            <div className="scenario-details">
              <p><strong>📌 추천 텍스트:</strong> 제헌헌법 전문 vs 현대 현행헌법 전문 (또는 시대별 취임사)</p>
              <p><strong>💡 수업 진행 시나리오 (1~2차시):</strong></p>
              <ol>
                <li>제헌헌법과 현행헌법 텍스트 파일을 한 번에 업로드 대기 영역에 넣고 **분석하기**를 누릅니다.</li>
                <li><strong>요약 패널 분석:</strong> 분석 완료 후 요약 패널 하단의 **'분석 대상 문서 상세 목록'**을 보고, 두 문서의 고유 단어 수 및 어휘 다양성(TTR) 지표를 확인하여 분량과 표현의 다양성 차이를 비교합니다.</li>
                <li><strong>문서 비교 분석:</strong> 추이 패널의 **'비교'** 탭을 클릭하여 두 헌법 전문을 나란히 두고 핵심 키워드인 '국민', '민주', '평화', '자유'의 상대빈도를 대조합니다.</li>
                <li><strong>비판적 매체 분석:</strong> 제헌헌법에는 없었으나 현행헌법에 새롭게 높게 나타나는 가치 단어가 무엇인지 탐구하고, **'문맥'** 패널을 활용해 그 단어가 헌법 조항 내에서 어떤 구체적인 문맥적 권리로 정립되었는지 파악하여 '시대를 담은 법의 변화' 분석 보고서를 작성합니다.</li>
              </ol>
              <p className="teacher-tip"><strong>🏫 교사 지도 팁:</strong> 단순 정독으로 놓치기 쉬운 어휘의 양적/질적 가치 변천사를 두 텍스트의 나란히 보기(Comparison View) 기능을 통해 데이터 기반으로 비판적 읽기를 훈련하도록 지도합니다.</p>
            </div>
          </div>
        </section>

        <p className="guide-note">
          🔒 <strong>프라이버시 보장:</strong> 글눈은 외부 서버 데이터 전송 없이 100% 학생의 로컬 PC 브라우저 내에서만 연산이 수행되므로, 학생이 직접 작성한 개인적인 글이나 수행평가 원문을 넣어도 보안상 안전합니다.
        </p>
      </div>
    </details>
  );
}
