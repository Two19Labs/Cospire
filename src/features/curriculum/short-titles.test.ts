import { expect, it } from "vitest";

import { shortTitles } from "./short-titles";

it("drops the words every mock's title starts with", () => {
  expect(shortTitles(["MUSAT DSAI Mock 1", "MUSAT DSAI Mock 2"])).toEqual(["Mock 1", "Mock 2"]);
  expect(shortTitles(["MU Mock 1", "Ashoka Mock 1"])).toEqual(["MU Mock 1", "Ashoka Mock 1"]);
  expect(shortTitles(["MU Mock 1"])).toEqual(["MU Mock 1"]);
  expect(shortTitles(["Mock 1", "Mock 2"])).toEqual(["Mock 1", "Mock 2"]);
  expect(shortTitles(["MU Paper", "MU Paper"])).toEqual(["Paper", "Paper"]);
});
