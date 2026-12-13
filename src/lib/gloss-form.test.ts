import { expect, it } from "vitest";
import { wordbookForm } from "./gloss-form";

// Left: what Chrome's on-device translator returned for a short English gloss.
it.each([
  ["공식적으로 승인합니다", "공식적으로 승인하다"],
  ["강제로 압축합니다.", "강제로 압축하다"],
  ["무언가를 받으십시오", "무언가를 받다"],
  ["무언가로 때리십시오", "무언가로 때리다"],
  ["집에서 휴가를 보내십시오", "집에서 휴가를 보내다"],
  ["누군가를 부드럽게 밀어주세요", "누군가를 부드럽게 밀어주다"],
  ["무게가 낮습니다", "무게가 낮다"],
  ["과도하게 과장되었습니다", "과도하게 과장되었다"],
  ["주제에 대해 많이 알고 있습니다", "주제에 대해 많이 알고 있다"],
  ["빠르고 갑자기 움직입니다", "빠르고 갑자기 움직이다"],
  ["시간이 지남에 따라 작아집니다", "시간이 지남에 따라 작아지다"],
  ["땅을 따라 무언가를 당깁니다", "땅을 따라 무언가를 당기다"],
  ["물건을 모으십시오", "물건을 모으다"],
])("turns %s into the plain form", (translated, entry) => {
  expect(wordbookForm(translated)).toBe(entry);
});

it("reads a present-tense ending as a verb only when the word is a verb", () => {
  expect(wordbookForm("장난스럽게 돌아다닌다", "verb")).toBe(
    "장난스럽게 돌아다니다",
  );
  expect(wordbookForm("밥을 먹는다", "verb")).toBe("밥을 먹다");
  expect(wordbookForm("자이언트 판다", "noun")).toBe("자이언트 판다");
  expect(wordbookForm("넓은 베란다")).toBe("넓은 베란다");
});

it("restores a stem that lost its final consonant", () => {
  expect(wordbookForm("더 작은 것을 만드십시오")).toBe("더 작은 것을 만들다");
  expect(wordbookForm("천천히 문을 엽니다")).toBe("천천히 문을 열다");
  expect(wordbookForm("무언가를 만든다", "verb")).toBe("무언가를 만들다");
  expect(wordbookForm("세게 흔듭니다")).toBe("세게 흔들다");
});

it("treats each part of a gloss on its own", () => {
  expect(wordbookForm("공식적으로 승인합니다. 허락을 주십시오")).toBe(
    "공식적으로 승인하다; 허락을 주다",
  );
  expect(wordbookForm("장난스럽게 돌아다닌다; 돌아다니다", "verb")).toBe(
    "장난스럽게 돌아다니다; 돌아다니다",
  );
});

it.each([
  "불규칙한 표시",
  "짧은 물결선",
  "무작위로 부주의하게",
  "비뚤어진, 불안정한",
  "스위스의 도시",
  "즐거움을 위해 돌아다니다",
  "아이를 안다",
  "신발을 신다",
])("leaves %s as it is", (entry) => {
  expect(wordbookForm(entry, "verb")).toBe(entry);
});
