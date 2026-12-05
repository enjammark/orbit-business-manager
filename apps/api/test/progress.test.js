import test from"node:test";import assert from"node:assert/strict";const p=(done,total)=>total>0?Math.min(100,Math.round(done*100/total)):0;
test("empty progress is zero",()=>assert.equal(p(0,0),0));test("progress rounds",()=>assert.equal(p(2,3),67));test("progress caps at 100",()=>assert.equal(p(8,4),100));
