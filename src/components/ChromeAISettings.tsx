import { useEffect, useRef, useState } from "react";
import {
  chromeAIAvailability,
  prepareChromeAI,
  type Availability,
} from "../lib/chrome-ai";
import { t } from "../lib/i18n";

export function ChromeAISettings({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => Promise<void>;
}) {
  const [availability, setAvailability] = useState<Availability>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    void chromeAIAvailability().then(({ model }) => {
      if (active) setAvailability(model);
    });
    return () => {
      active = false;
      controller.current?.abort();
    };
  }, []);
  const prepare = async () => {
    const operation = new AbortController();
    controller.current = operation;
    setBusy(true);
    setNotice(
      t(
        "Preparing models… Keep this page open. The first download may take several minutes.",
        "모델 준비 중… 이 페이지를 열어 두세요. 첫 다운로드는 수 분 걸릴 수 있습니다.",
      ),
    );
    try {
      const result = await prepareChromeAI(operation.signal, setNotice);
      await onChange(true);
      if (operation.signal.aborted) return;
      setAvailability("available");
      setNotice(
        result.korean
          ? t(
              "Ready. Missing words will use Chrome AI, with Korean translation where available.",
              "준비되었습니다. 미등록 단어에 Chrome AI를 사용하고 가능한 페이지에서는 한국어로 번역합니다.",
            )
          : t(
              "English explanations are ready. Korean translation isn't available on this device yet.",
              "영어 뜻 설명이 준비되었습니다. 이 기기에서는 아직 한국어 번역을 사용할 수 없습니다.",
            ),
      );
    } catch (error) {
      if (!operation.signal.aborted)
        setNotice(
          error instanceof Error
            ? error.message
            : t(
                "Model setup failed. Please retry.",
                "모델 준비에 실패했습니다. 다시 시도해 주세요.",
              ),
        );
    } finally {
      if (!operation.signal.aborted) setBusy(false);
    }
  };
  return (
    <div className="chrome-ai-settings">
      <div className="setting-line">
        <div>
          <strong>
            {t("Chrome AI for missing words", "미등록 단어를 위한 Chrome AI")}
          </strong>
          <p>
            {t(
              "Gemini Nano explains missing words in English; Chrome translates them into Korean where supported. Runs on your device without an API key. AI explanations can be inaccurate.",
              "Gemini Nano가 미등록 단어의 영어 뜻을 설명하고 지원되는 페이지에서 Chrome이 한국어로 번역합니다. API 키 없이 기기에서 처리합니다. AI 설명은 부정확할 수 있습니다.",
            )}
          </p>
          <p>
            {availability === "unavailable"
              ? t(
                  "Unavailable here. Requires a supported desktop Chrome, sufficient memory and disk space. The bundled dictionary still works.",
                  "현재 사용할 수 없습니다. 지원되는 데스크톱 Chrome과 충분한 메모리·디스크 공간이 필요합니다. 기본 사전은 계속 사용할 수 있습니다.",
                )
              : t(
                  "Prepare the models once. Chrome may download several GB; downloads start only when you click the button below.",
                  "모델을 한 번 준비해 주세요. Chrome이 수 GB를 내려받을 수 있으며, 아래 버튼을 누를 때만 다운로드를 시작합니다.",
                )}
          </p>
        </div>
        {enabled && (
          <button
            disabled={busy}
            onClick={() => {
              void onChange(false)
                .then(() =>
                  setNotice(
                    t("Chrome AI turned off.", "Chrome AI를 껐습니다."),
                  ),
                )
                .catch(() =>
                  setNotice(
                    t(
                      "Could not save the setting.",
                      "설정을 저장하지 못했습니다.",
                    ),
                  ),
                );
            }}
          >
            {t("Turn off", "끄기")}
          </button>
        )}
      </div>
      <button disabled={busy} onClick={() => void prepare()}>
        {busy
          ? t("Preparing…", "준비 중…")
          : enabled
            ? t("Check / prepare models again", "모델 확인 · 다시 준비")
            : t("Prepare and enable Chrome AI", "Chrome AI 준비하고 켜기")}
      </button>
      {busy && (
        <button
          onClick={() => {
            controller.current?.abort();
            setBusy(false);
            setNotice(
              t(
                "Setup canceled. Chrome may retain already downloaded models.",
                "준비를 취소했습니다. 이미 내려받은 모델은 Chrome에 남을 수 있습니다.",
              ),
            );
          }}
        >
          {t("Cancel", "취소")}
        </button>
      )}
      <p role="status">
        {notice ||
          (enabled
            ? t(
                "Enabled · bundled dictionary first, then local AI, then the optional online dictionary.",
                "사용 중 · 기본 사전 → 로컬 AI → 선택형 온라인 사전 순으로 조회합니다.",
              )
            : "")}
      </p>
    </div>
  );
}
