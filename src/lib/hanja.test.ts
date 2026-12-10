import { expect, it } from "vitest";
import { withoutHanja } from "./hanja";

it.each([
  ["예약(豫約)하다", "예약하다"],
  ["단념(斷念)하다, 염단(念斷)하다", "단념하다, 염단하다"],
  ["뒤흔들기, 휘저어 뒤섞기, 교반 (攪拌)", "뒤흔들기, 휘저어 뒤섞기, 교반"],
  ["(배[船]의) 측면.", "(배의) 측면."],
  ["상대 말〔馬〕에 의해서", "상대 말에 의해서"],
  ["전진 (前鎮）", "전진"],
  ["(격식) 무형의(無形~)", "(격식) 무형의"],
  ["새로운, 새-, 신- (新).", "새로운, 새-, 신-."],
  ["아직 (도) , 상금 (尙今) , 지금까지도", "아직 (도) , 상금, 지금까지도"],
])("removes the Hanja spelling after a Korean word: %s", (gloss, expected) => {
  expect(withoutHanja(gloss)).toBe(expected);
});

it.each([
  ["조류 (藻類; 수중 광합성 생물).", "조류 (수중 광합성 생물)."],
  [
    "속(屬). 과 (科, family)와 종(種, species)의 중간.",
    "속. 과 (family)와 종(species)의 중간.",
  ],
  [
    "earthenware(토기, 土器), stoneware(석기, 石器)",
    "earthenware(토기), stoneware(석기)",
  ],
  ["취안저우, 泉州", "취안저우"],
])("keeps the explanation around a Hanja spelling: %s", (gloss, expected) => {
  expect(withoutHanja(gloss)).toBe(expected);
});

it("tidies what the removal leaves behind", () => {
  expect(withoutHanja("수도원, 수원, 승원, 승원(僧園))")).toBe(
    "수도원, 수원, 승원",
  );
  expect(withoutHanja("덧붙이다, 부연(敷衍)하다, 부연(敷演)하다")).toBe(
    "덧붙이다, 부연하다",
  );
  expect(
    withoutHanja("관습, 방식. (특히 복수형으로) 관례, 관습, 실례(實例)"),
  ).toBe("관습, 방식. (특히 복수형으로) 관례, 관습, 실례");
});

it.each([
  "(특히 英) (사람을) 고용하다.",
  "(美구어)(사건 따위가) 일어나다.",
  "(英) 사기꾼[범]",
  "책, 도서",
  "A collection of sheets (1,000 pages).",
])("leaves Hanja labels and other text alone: %s", (gloss) => {
  expect(withoutHanja(gloss)).toBe(gloss);
});
