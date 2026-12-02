const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const path = require("path");

const parse = require("../src/parse");

describe("CSON parse", function () {
  describe("string literals", function () {
    it("decodes double-quoted escape sequences", function () {
      assert.deepEqual(parse('a: "x\\ny"'), { a: "x\ny" });
      assert.deepEqual(parse('a: "tab\\there"'), { a: "tab\there" });
      assert.deepEqual(parse('a: "\\r\\b\\f\\v\\0"'), { a: "\r\b\f\v\0" });
      assert.deepEqual(parse('a: "back\\\\slash"'), { a: "back\\slash" });
      assert.deepEqual(parse('a: "quote\\"inside"'), { a: 'quote"inside' });
    });

    it("decodes single-quoted strings", function () {
      assert.deepEqual(parse("a: 'plain'"), { a: "plain" });
      assert.deepEqual(parse("a: 'it\\'s'"), { a: "it's" });
    });

    it("decodes hexadecimal and Unicode escapes", function () {
      assert.deepEqual(parse('a: "\\x41"'), { a: "A" });
      assert.deepEqual(parse('a: "\\u00e9"'), { a: "\u00e9" });
      assert.deepEqual(parse('a: "\\u{1F600}"'), { a: "\u{1F600}" });
    });

    it("treats unknown escapes as the escaped character", function () {
      assert.deepEqual(parse('a: "\\q"'), { a: "q" });
      assert.deepEqual(parse('a: "\\ "'), { a: " " });
    });

    it("decodes heredocs into multi-line strings", function () {
      assert.deepEqual(parse('a: """\n  multi\n  line\n"""'), { a: "multi\nline" });
      assert.deepEqual(parse("a: '''\n  multi\n  line\n'''"), { a: "multi\nline" });
    });

    it("decodes quoted keys", function () {
      assert.deepEqual(parse("'a b': 1"), { "a b": 1 });
      assert.deepEqual(parse('"a\\nb": 1'), { "a\nb": 1 });
    });

    it("rejects interpolation", function () {
      assert.throws(function () {
        parse('a: "x#{1}"');
      }, SyntaxError);
    });
  });

  describe("regular expression literals", function () {
    it("decodes patterns and flags", function () {
      assert.deepEqual(parse("a: /ab+c/gi"), { a: /ab+c/gi });
      assert.deepEqual(parse("a: /ab\\/c/"), { a: /ab\/c/ });
    });

    it("decodes heregexes", function () {
      assert.deepEqual(parse("a: /// ab c ///i"), { a: /abc/i });
    });
  });

  describe("other values", function () {
    it("parses numbers, booleans, null, and expressions", function () {
      assert.deepEqual(parse("a: 0x10"), { a: 16 });
      assert.deepEqual(parse("a: 1 + 2"), { a: 3 });
      assert.deepEqual(parse("a: true\nb: null"), { a: true, b: null });
    });

    it("parses nested objects and arrays", function () {
      assert.deepEqual(parse('a:\n  b: [1, 2]\n  c:\n    d: "e"'), {
        a: { b: [1, 2], c: { d: "e" } },
      });
    });

    it("ignores standalone comments", function () {
      assert.deepEqual(parse("# leading\na: 1"), { a: 1 });
      assert.deepEqual(parse("###\nblock\n###\na: 1"), { a: 1 });
      assert.deepEqual(parse("a: 1\n# mid\nb: 2"), { a: 1, b: 2 });
      assert.deepEqual(parse("a: [\n  1\n  # between items\n  2\n]"), { a: [1, 2] });
      assert.throws(function () {
        parse("# only a comment");
      }, SyntaxError);
    });
  });

  describe("module loading", function () {
    it("never loads the coffeescript package entry, its repl, or cson-parser", function () {
      parse('a: "b"');
      const packageMain = path.join("coffeescript", "lib", "coffeescript", "index.js");
      const repl = path.join("coffeescript", "lib", "coffeescript", "repl.js");
      const csonParser = path.join("node_modules", "cson-parser");
      const offenders = Object.keys(require.cache).filter(function (file) {
        return file.endsWith(packageMain) || file.endsWith(repl) || file.includes(csonParser);
      });
      assert.deepEqual(offenders, []);
    });
  });
});
