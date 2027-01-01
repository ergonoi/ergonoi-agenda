import test from "node:test";
import assert from "node:assert/strict";
import { parse, toLine, checkTag, validate, get, has } from "../agenda-core.js";

const node = 'Pack the tent {{bring the pegs}} #facet-none #link-from-0388092781282164739 #edge-label-0388092781282164739-"Before  July" #edge-dashed-0388092781282164739 #at-5300,-4300,pinned #id-0388092781282164741 #rev-0388092781282164741';

test("a node of a map keeps its quoted label whole, with its letters as written", () => {
  const e = parse(node);
  assert.equal(e.text, "Pack the tent");
  assert.equal(e.note, "bring the pegs");
  assert.deepEqual(e.tags.filter(t => t.dim === "edge").map(t => t.val), ['label-0388092781282164739-"Before July"', "dashed-0388092781282164739"]);
  assert.equal(get(e, "at"), "5300,-4300,pinned");
});

test("the tags of maps are valid, a node line passes validate unchanged", () => {
  const e = parse(node), before = toLine(e);
  validate(e);
  assert.equal(has(e, "review"), false);
  assert.equal(toLine(e), before);
  assert.equal(parse(toLine(e)).tags.length, parse(node).tags.length);
});

test("checkTag for edge and at", () => {
  assert.ok(checkTag("edge", "dashed-0388092781282164739"));
  assert.ok(checkTag("edge", 'label-0388092781282164739-"a b"'));
  assert.ok(!checkTag("edge", "label-0388092781282164739-unquoted"));
  assert.ok(checkTag("at", "5222,4092"));
  assert.ok(checkTag("at", "-10.5,3,pinned"));
  assert.ok(!checkTag("at", "5222"));
});

test("writing a line reads back the same", () => {
  const e = parse(node);
  assert.equal(toLine(parse(toLine(e))), toLine(e));
  assert.match(toLine(e), /#edge-label-0388092781282164739-"Before July"/);
});

test("a stored node that begins with a dash keeps it; a typed line loses the list marker", () => {
  assert.equal(parse("- Wissensdurst #facet-none #at-1,2 #id-0389734580904325205 #rev-0389734580904325205").text, "- Wissensdurst");
  assert.equal(parse("- Call the plumber #facet-home").text, "Call the plumber");
});
