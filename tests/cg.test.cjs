const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const script = fs.readFileSync(path.join(__dirname, "../tools/lyzbcy-cg/scripts/scan.js"), "utf8");

async function run(query, names = ["示例课 春季", "示例课 秋季"], wrongMenu = false) {
  const visits = [];
  const base = "https://school.example/";
  const ctx = vm.createContext({
    URL, AbortSignal,
    document: {querySelectorAll: () => names.map((textContent, index) => ({
      textContent, getAttribute: () => "courselist.jsp?courseID=" + (10 + index),
    }))},
    fetch: async url => {
      if (url.pathname.endsWith("courselist.jsp")) visits.push(url.searchParams.get("courseID"));
      return {ok:true, url:base + "main.jsp", text:async () => "synthetic course page".repeat(3)};
    },
    DOMParser: class {
      parseFromString() {
        const menu = {
          classList: {contains: () => true},
          parentElement: {querySelectorAll: () => wrongMenu
            ? [{getAttribute: () => "?courseID=99&assignID=1"}] : []},
          querySelectorAll: () => [],
        };
        return {querySelectorAll: () => [{textContent:"当前作业", nextElementSibling:menu}]};
      }
    },
  });
  await vm.runInContext(script, ctx)(base, query);
  return {visits, state:ctx.cgHomeworkScan};
}

test("only switch to the uniquely matched term or exact ID", async () => {
  for (const query of [" 示例课  秋季 ", "11"]) {
    const {visits, state} = await run(query);
    assert.deepEqual(visits, ["11"]);
    assert.equal(state.courses[0].name, "示例课 秋季");
    assert.equal(state.scan_incomplete, false);
  }
});
test("ambiguous, absent, empty and unavailable never switch courses", async () => {
  for (const [q, code, names] of [["示例课","ambiguous_course"], ["1","course_not_found"],
    ["  ","invalid_course"], ["示例课","course_list_unavailable",[]]]) {
    const {visits,state} = await run(q,names);
    assert.deepEqual(visits, []);
    assert.equal(state.done, true);
    assert.equal(state.error.code, code);
  }
});
test("default scan retains order and marks mismatched menus as incomplete", async () => {
  const {visits,state} = await run(undefined, undefined, true);
  assert.deepEqual(visits, ["10","11"]);
  assert.equal(state.scan_incomplete, true);
  assert.ok(state.courses.every(c => c.error && !c.assignments.length));
});
