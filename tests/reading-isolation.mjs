import assert from "node:assert/strict";

// Exercise the built server route; the upstream is a local stub, so no API key is used.
process.env.DEEPSEEK_API_KEY = "local-test-placeholder";
const routeBundle = await import("../.next/server/app/api/reading/route.js");
const POST = routeBundle.default.routeModule.userland.POST;
const calls = [];
let omitTranslations = false;
globalThis.fetch = async (_url, options) => {
  const body = JSON.parse(options.body);
  calls.push(body);
  const requested = body.messages[1].content;
  const symbol = requested.includes("正位关键词") ? "Tarot" : "I Ching";
  const passages = requested.split(/(?:^|\n)\d+\. 第/).slice(1);
  const content =
    symbol === "Tarot"
      ? {
          answer: "TAROT-ONLY-ANSWER",
          cardReadings: ["First card reading", "Second card reading", "Third card reading"],
          synthesis: "Whole reading",
        }
      : {
          answer: "ICHING-ONLY-ANSWER",
          hexReading: "The selected Chinese lines and notes are considered at length. ".repeat(3),
          synthesis:
            "This application to the question keeps the limits of the text in view. ".repeat(3),
          passageTranslations: omitTranslations
            ? []
            : passages.map((p) => ({
                original: "An independent English rendering of the selected source.",
                wangbi: p.includes("未录直接对应的王弼注")
                  ? null
                  : "An independent English rendering of the supplied note.",
              })),
        };
  return Response.json({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
  });
};
const question = "如果接受这份实习的 return offer，会怎样？";
const base = { question, daily: false, date: "2026-09-29", locale: "en" };
const tarot = {
  ...base,
  kind: "tarot",
  cards: [
    { index: 0, reversed: false },
    { index: 16, reversed: true },
    { index: 61, reversed: false },
  ],
};
const iching = { ...base, kind: "iching", cast: { lines: [6, 7, 8, 9, 7, 8] } };
const post = async (value) =>
  POST(new Request("http://local/api/reading", { method: "POST", body: JSON.stringify(value) }));
assert.equal((await (await post(tarot)).json()).answer, "TAROT-ONLY-ANSWER");
const ichingResponse = await (await post(iching)).json();
assert.equal(ichingResponse.answer, "ICHING-ONLY-ANSWER");
assert.equal(ichingResponse.passageTranslations.length, 2);
assert.equal(
  (
    await (
      await post({
        ...tarot,
        cards: [
          { index: 1, reversed: true },
          { index: 8, reversed: false },
          { index: 44, reversed: true },
        ],
      })
    ).json()
  ).answer,
  "TAROT-ONLY-ANSWER",
);
assert.equal(calls.length, 3);
for (const call of calls) {
  assert.equal(call.messages.length, 2);
  assert.equal(call.messages[0].role, "system");
  assert.equal(call.messages[1].role, "user");
  assert(!call.messages[1].content.includes("TAROT-ONLY-ANSWER"));
  assert(!call.messages[1].content.includes("ICHING-ONLY-ANSWER"));
  assert.match(call.messages[0].content, /natural, graceful English/);
  assert.match(call.messages[0].content, /actual cards|selected hexagram/);
}
assert.match(calls[0].messages[1].content, /愚者/);
assert.match(calls[0].messages[1].content, /高塔/);
assert.match(calls[1].messages[1].content, /朱熹变占取辞/);
assert.match(calls[1].messages[1].content, /经文/);
assert(!calls[1].messages[1].content.includes("愚者"));
assert.notEqual(calls[0].messages[1].content, calls[2].messages[1].content);
const daily = await (
  await post({ ...iching, daily: true, cast: { lines: [7, 7, 8, 8, 7, 8] } })
).json();
assert.equal(daily.answer, "ICHING-ONLY-ANSWER");
assert.equal(daily.passageTranslations.length, 1);
omitTranslations = true;
const incomplete = await post(iching);
assert.equal(incomplete.status, 502);
console.log(
  "Isolated readings, exact passage counts, daily English renderings, and rejection of missing translations passed.",
);
