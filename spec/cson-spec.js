const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { beforeEach, describe, it } = require("node:test");
const { setImmediate } = require("node:timers/promises");
const { isDeepStrictEqual } = require("node:util");
const temp = require("./helpers/temp");
const runNodeCase = require("./helpers/run-node-case");
const CSON = require("../src/cson");
const parser = require("../src/cson-parser");

const fixtures = path.join(__dirname, "fixtures");

async function callbackArguments(start) {
  let calls = 0;
  const args = await new Promise((resolve) => {
    start((...values) => {
      calls++;
      resolve(values);
    });
  });
  await setImmediate();
  assert.equal(calls, 1);
  return args;
}

function readFile(filePath, ...options) {
  return callbackArguments((callback) => {
    assert.equal(CSON.readFile(filePath, ...options, callback), undefined);
  });
}

describe("CSON", function () {
  beforeEach(function () {
    CSON.setCacheDir(null);
    return CSON.resetCacheStats();
  });
  describe(".stringify(object)", function () {
    describe("when the object is undefined", function () {
      it("returns undefined", function () {
        assert.equal(CSON.stringify(void 0), void 0);
      });
    });
    describe("when the object is a function", function () {
      it("returns undefined", function () {
        assert.equal(
          CSON.stringify(function () {
            return "function";
          }),
          void 0,
        );
      });
    });
    describe("when the object contains a function", function () {
      it("it gets filtered away, when not providing a visitor function", function () {
        assert.equal(
          CSON.stringify({
            a: function () {
              return "function";
            },
          }),
          "{}",
        );
      });
    });
    describe("when formatting an undefined key", function () {
      it("does not include the key in the formatted CSON", function () {
        assert.equal(
          CSON.stringify({
            b: 1,
            c: void 0,
          }),
          "b: 1",
        );
      });
    });
    describe("when formatting a string", function () {
      it("returns formatted CSON", function () {
        assert.equal(
          CSON.stringify({
            a: "b",
          }),
          "a: 'b'",
        );
      });
      it("doesn't escape single quotes", function () {
        assert.equal(
          CSON.stringify({
            a: "'b'",
          }),
          `a: "'b'"`,
        );
      });
      it("escapes double quotes", function () {
        assert.equal(
          CSON.stringify({
            a: '"b"',
          }),
          "a: '\"b\"'",
        );
      });
      it("turns strings with newlines into triple-apostrophe strings", function () {
        assert.equal(
          CSON.stringify("a\nb"),
          `'''
  a
  b
'''`,
        );
      });
      it("escapes triple-apostrophes in triple-apostrophe strings", function () {
        assert.equal(
          CSON.stringify("a\n'''"),
          `'''
  a
  \\'''
'''`,
        );
      });
    });
    describe("when formatting a boolean", function () {
      it("returns formatted CSON", function () {
        assert.equal(CSON.stringify(true), "true");
        assert.equal(CSON.stringify(false), "false");
        assert.equal(
          CSON.stringify({
            a: true,
          }),
          "a: true",
        );
        assert.equal(
          CSON.stringify({
            a: false,
          }),
          "a: false",
        );
      });
    });
    describe("when formatting a number", function () {
      it("returns formatted CSON", function () {
        assert.equal(CSON.stringify(54321.012345), "54321.012345");
        assert.equal(
          CSON.stringify({
            a: 14,
          }),
          "a: 14",
        );
        assert.equal(
          CSON.stringify({
            a: 1.23,
          }),
          "a: 1.23",
        );
      });
    });
    describe("when formatting null", function () {
      it("returns formatted CSON", function () {
        assert.equal(CSON.stringify(null), "null");
        assert.equal(
          CSON.stringify({
            a: null,
          }),
          "a: null",
        );
      });
    });
    describe("when formatting an array", function () {
      describe("when the array is empty", function () {
        it("puts the array on a single line", function () {
          assert.equal(CSON.stringify([]), "[]");
        });
      });
      it("returns formatted CSON", function () {
        assert.equal(
          CSON.stringify({
            a: ["b"],
          }),
          `a: [
  'b'
]`,
        );
        assert.equal(
          CSON.stringify({
            a: ["b", 4],
          }),
          `a: [
  'b'
  4
]`,
        );
      });
      describe("when the array has an undefined value", function () {
        it("formats the undefined value as null", function () {
          assert.equal(
            CSON.stringify(["a", void 0, "b"]),
            `[
  'a'
  null
  'b'
]`,
          );
        });
      });
      describe("when the array contains an object", function () {
        it("wraps the object in {}", function () {
          assert.equal(
            CSON.stringify([
              {
                a: "b",
                a1: "b1",
              },
              {
                c: "d",
              },
            ]),
            `[
  {
    a: 'b'
    a1: 'b1'
  }
  {
    c: 'd'
  }
]`,
          );
        });
      });
    });
    describe("when formatting an object", function () {
      describe("when the object is empty", function () {
        it("returns {}", function () {
          assert.equal(CSON.stringify({}), "{}");
        });
      });
      it("returns formatted CSON", function () {
        assert.equal(
          CSON.stringify({
            a: {
              b: "c",
            },
          }),
          `a:
  b: 'c'`,
        );
        assert.equal(
          CSON.stringify({
            a: {},
          }),
          "a: {}",
        );
        assert.equal(
          CSON.stringify({
            a: [],
          }),
          "a: []",
        );
      });
      it("escapes object keys", function () {
        assert.equal(
          CSON.stringify({
            "\\t": 3,
          }),
          "'\\\\t': 3",
        );
      });
    });
  });
  describe("when converting back to an object", function () {
    it("produces the original object", function () {
      var CSONParser, cson, evaledObject, object;
      object = {
        a: true,
        b: 20,
        c: {
          d: ["a", "b"],
        },
        e: {
          f: true,
        },
      };
      cson = CSON.stringify(object);
      CSONParser = require("../src/cson-parser");
      evaledObject = CSONParser.parse(cson);
      assert.deepEqual(evaledObject, object);
    });
  });
  describe(".parse", function () {
    it("returns the javascript value", function () {
      assert.deepEqual(CSON.parse('a: "b"'), {
        a: "b",
      });
    });
  });
  describe(".isObjectPath(objectPath)", function () {
    it("returns true if the path has an object extension", function () {
      assert.equal(CSON.isObjectPath("/test2.json"), true);
      assert.equal(CSON.isObjectPath("/test3.jsonc"), true);
      assert.equal(CSON.isObjectPath("/a/b.cson"), true);
      assert.equal(CSON.isObjectPath(), false);
      assert.equal(CSON.isObjectPath(null), false);
      assert.equal(CSON.isObjectPath(""), false);
      assert.equal(CSON.isObjectPath("a/b/c.txt"), false);
    });
  });
  describe(".resolve(objectPath)", function () {
    it("returns the path to the object file", function () {
      var file1, file2, file3, file4, folder1, objectDir;
      objectDir = temp.mkdirSync("season-object-dir-");
      file1 = path.join(objectDir, "file1.json");
      file2 = path.join(objectDir, "file2.cson");
      file3 = path.join(objectDir, "file3.json");
      file4 = path.join(objectDir, "file4.jsonc");
      folder1 = path.join(objectDir, "folder1.json");
      fs.mkdirSync(folder1);
      fs.writeFileSync(file1, "{}");
      fs.writeFileSync(file2, "{}");
      fs.writeFileSync(file3, "{}");
      fs.writeFileSync(file4, "{}");
      assert.equal(CSON.resolve(file1), file1);
      assert.equal(CSON.resolve(file2), file2);
      assert.equal(CSON.resolve(file3), file3);
      assert.equal(CSON.resolve(file4), file4);
      assert.equal(CSON.resolve(path.join(objectDir, "file4")), file4);
      assert.equal(CSON.resolve(path.join(objectDir, "file5")), null);
      assert.equal(CSON.resolve(folder1), null);
      assert.equal(CSON.resolve(), null);
      assert.equal(CSON.resolve(null), null);
      assert.equal(CSON.resolve(""), null);
    });
  });
  describe(".writeFile(objectPath, object, callback)", function () {
    const object = { a: 1, b: 2 };

    describe("when called with a .json path", function () {
      it("writes the object and calls back", async function () {
        const jsonPath = path.join(temp.mkdirSync("season-object-dir-"), "file1.json");
        await callbackArguments((callback) => CSON.writeFile(jsonPath, object, callback));
        assert.deepEqual(CSON.readFileSync(jsonPath), object);
      });
    });

    describe("when called with a .cson path", function () {
      it("writes the object and calls back", async function () {
        const csonPath = path.join(temp.mkdirSync("season-object-dir-"), "file1.cson");
        await callbackArguments((callback) => CSON.writeFile(csonPath, object, callback));
        assert.deepEqual(CSON.readFileSync(csonPath), object);
      });
    });
  });

  describe("caching", function () {
    describe("synchronous reads", function () {
      it("caches the contents of the compiled CSON files", function ({ mock }) {
        const samplePath = path.join(fixtures, "sample.cson");
        CSON.setCacheDir(temp.mkdirSync("cache-dir"));
        CSON.resetCacheStats();
        const parse = mock.method(parser, "parse");

        assert.equal(CSON.getCacheHits(), 0);
        assert.equal(CSON.getCacheMisses(), 0);
        assert.deepEqual(CSON.readFileSync(samplePath), { a: 1, b: { c: true } });
        assert.equal(parse.mock.callCount(), 1);
        assert.equal(CSON.getCacheHits(), 0);
        assert.equal(CSON.getCacheMisses(), 1);

        parse.mock.resetCalls();
        assert.deepEqual(CSON.readFileSync(samplePath), { a: 1, b: { c: true } });
        assert.equal(parse.mock.callCount(), 0);
        assert.equal(CSON.getCacheHits(), 1);
        assert.equal(CSON.getCacheMisses(), 1);
      });
    });

    describe("asynchronous reads", function () {
      it("caches the contents of the compiled CSON files", async function ({ mock }) {
        const samplePath = path.join(fixtures, "sample.cson");
        CSON.setCacheDir(temp.mkdirSync("cache-dir"));
        CSON.resetCacheStats();
        const parse = mock.method(parser, "parse");
        const writeFile = fs.writeFile;
        const cacheWritten = new Promise((resolve) => {
          mock.method(fs, "writeFile", (filePath, value, options, callback) => {
            writeFile(filePath, value, options, (error) => {
              callback(error);
              resolve(error);
            });
          });
        });

        assert.equal(CSON.getCacheHits(), 0);
        assert.equal(CSON.getCacheMisses(), 0);
        const [, sample] = await readFile(samplePath);
        assert.deepEqual(sample, { a: 1, b: { c: true } });
        assert.equal(parse.mock.callCount(), 1);
        assert.equal(CSON.getCacheHits(), 0);
        assert.equal(CSON.getCacheMisses(), 1);

        // A read completes before its asynchronous cache write.
        assert.equal(await cacheWritten, null);
        parse.mock.resetCalls();
        const [, cachedSample] = await readFile(samplePath);
        assert.ok(cachedSample != null);
        assert.equal(parse.mock.callCount(), 0);
        assert.equal(CSON.getCacheHits(), 1);
        assert.equal(CSON.getCacheMisses(), 1);
      });
    });
  });

  describe("readFileSync", function () {
    it("returns null for files that are all whitespace", function () {
      assert.equal(CSON.readFileSync(path.join(__dirname, "fixtures", "empty.cson")), null);
      assert.equal(CSON.readFileSync(path.join(__dirname, "fixtures", "empty.json")), null);
      assert.equal(CSON.readFileSync(path.join(__dirname, "fixtures", "empty-line.cson")), null);
      assert.equal(CSON.readFileSync(path.join(__dirname, "fixtures", "empty-line.json")), null);
    });
    it("reads comments and trailing commas from .json and .jsonc files", function () {
      assert.deepEqual(CSON.readFileSync(path.join(__dirname, "fixtures", "comments.json")), {
        a: 1,
        b: true,
      });
      assert.deepEqual(CSON.readFileSync(path.join(__dirname, "fixtures", "sample.jsonc")), {
        a: 1,
        b: {
          c: true,
        },
      });
    });
    it("returns null for JSONC files that are all comments", function () {
      assert.equal(
        CSON.readFileSync(path.join(__dirname, "fixtures", "comments-only.jsonc")),
        null,
      );
    });
    it("throws errors for invalid .cson files", function () {
      var error, errorPath, parseError;
      errorPath = path.join(__dirname, "fixtures", "syntax-error.cson");
      parseError = null;
      try {
        CSON.readFileSync(errorPath);
      } catch (error1) {
        error = error1;
        parseError = error;
      }
      assert.equal(parseError.path, errorPath);
      assert.equal(parseError.filename, errorPath);
      assert.equal(parseError.location.first_line, 0);
      assert.equal(parseError.location.first_column, 3);
    });
    it("throws errors for invalid .json files", function () {
      var error, errorPath, parseError;
      errorPath = path.join(__dirname, "fixtures", "syntax-error.json");
      parseError = null;
      try {
        CSON.readFileSync(errorPath);
      } catch (error1) {
        error = error1;
        parseError = error;
      }
      assert.equal(parseError.path, errorPath);
      assert.equal(parseError.filename, errorPath);
    });
    it("does not increment the cache stats when .json files are read", function () {
      assert.equal(CSON.getCacheHits(), 0);
      assert.equal(CSON.getCacheMisses(), 0);
      CSON.readFileSync(path.join(__dirname, "fixtures", "sample.json"));
      assert.equal(CSON.getCacheHits(), 0);
      assert.equal(CSON.getCacheMisses(), 0);
    });
    describe("when the allowDuplicateKeys option is set to false", function () {
      it("throws errors if objects contain duplicate keys", function () {
        assert.throws(
          function () {
            return CSON.readFileSync(path.join(__dirname, "fixtures", "duplicate-keys.cson"), {
              allowDuplicateKeys: false,
            });
          },
          (error) => error instanceof Error && error.message === "Duplicate key 'foo'",
        );
        assert.deepEqual(
          CSON.readFileSync(path.join(__dirname, "fixtures", "sample.cson"), {
            allowDuplicateKeys: false,
          }),
          {
            a: 1,
            b: {
              c: true,
            },
          },
        );
        assert.throws(
          function () {
            return CSON.readFileSync(path.join(__dirname, "fixtures", "duplicate-keys.json"), {
              allowDuplicateKeys: false,
            });
          },
          (error) => error instanceof Error && error.message === "Duplicate key 'foo'",
        );
        assert.deepEqual(
          CSON.readFileSync(path.join(__dirname, "fixtures", "duplicate-keys.cson")),
          {
            foo: 3,
            bar: 2,
          },
        );
      });
    });
  });
  describe("readFile", function () {
    it("calls back with null for files that are all whitespace", async function () {
      const files = ["empty.cson", "empty.json", "empty-line.cson", "empty-line.json"];
      const results = await Promise.all(files.map((file) => readFile(path.join(fixtures, file))));
      for (const [error, content] of results) {
        assert.equal(error, null);
        assert.equal(content, null);
      }
    });

    it("calls back with an error for files that do no exist", async function () {
      const files = ["this-file-does-not-exist.cson", "this-file-does-not-exist.json"];
      const results = await Promise.all(files.map((file) => readFile(path.join(fixtures, file))));
      for (const [error, content] of results) {
        assert.notEqual(error, null);
        assert.equal(content, undefined);
      }
    });

    it("calls back with null for files that are all comments", async function () {
      const files = ["single-comment.cson", "multi-comment.cson", "comments-only.jsonc"];
      const results = await Promise.all(files.map((file) => readFile(path.join(fixtures, file))));
      for (const [error, content] of results) {
        assert.equal(error, null);
        assert.equal(content, null);
      }
    });

    it("calls back with an error for invalid files", async function () {
      const errorPath = path.join(fixtures, "invalid.cson");
      const [error, content] = await readFile(errorPath);
      assert.notEqual(error, null);
      assert.equal(error.path, errorPath);
      assert.ok(error.message.includes(errorPath));
      assert.equal(content, undefined);
    });

    it("calls back with location information for .cson files with syntax errors", async function () {
      const errorPath = path.join(fixtures, "syntax-error.cson");
      const [parseError] = await readFile(errorPath);
      assert.equal(parseError.path, errorPath);
      assert.equal(parseError.filename, errorPath);
      assert.equal(parseError.location.first_line, 0);
      assert.equal(parseError.location.first_column, 3);
    });

    it("calls back with path information for .json files with syntax errors", async function () {
      const errorPath = path.join(fixtures, "syntax-error.json");
      const [parseError] = await readFile(errorPath);
      assert.equal(parseError.path, errorPath);
      assert.equal(parseError.filename, errorPath);
    });

    describe("when the allowDuplicateKeys option is set to false", function () {
      it("calls back with an error if objects contain duplicate keys", async function () {
        const fixturePath = path.join(fixtures, "duplicate-keys.cson");
        const [error, content] = await readFile(fixturePath, { allowDuplicateKeys: false });
        assert.ok(error.message.includes("Duplicate key 'foo'"));
        assert.equal(content, undefined);

        const [, defaultContent] = await readFile(fixturePath);
        assert.deepEqual(defaultContent, { foo: 3, bar: 2 });
      });
    });

    describe("when an error is thrown by the callback", function () {
      it("only calls the callback once when it throws an error", function () {
        // Keep intentional uncaught exceptions away from the test runner.
        runNodeCase(
          `
            const assert = require("node:assert/strict");
            const { setImmediate } = require("node:timers/promises");
            const [sourcePath, fixturePath] = process.argv.slice(1);
            const CSON = require(sourcePath);
            let called = 0;
            let uncaught = 0;
            const caught = new Promise(resolve => process.once("uncaughtException", () => {
              uncaught++;
              resolve();
            }));
            CSON.readFile(fixturePath, () => {
              called++;
              throw new Error("called");
            });
            caught.then(async () => {
              await setImmediate();
              assert.equal(called, 1);
              assert.equal(uncaught, 1);
              console.log("callback case passed");
            }).catch(error => {
              console.error(error);
              process.exitCode = 1;
            });
          `,
          "callback case passed",
          [require.resolve("../src/cson"), path.join(fixtures, "sample.cson")],
        );
      });
    });
  });

  describe("when options are provided for the underlying fs call", function () {
    it("passes options to the readFileSync call", function ({ mock }) {
      const read = mock.method(fs, "readFileSync", () => "{}");
      const parse = mock.method(parser, "parse");
      CSON.readFileSync("/foo/blarg.cson", {
        encoding: "cuneiform",
        allowDuplicateKeys: false,
      });

      assert.ok(
        read.mock.calls.some((call) =>
          isDeepStrictEqual(call.arguments, ["/foo/blarg.cson", { encoding: "cuneiform" }]),
        ),
      );
      assert.equal(parse.mock.calls[0].arguments[0], "{}");
      assert.equal(typeof parse.mock.calls[0].arguments[1], "function");
    });

    it("passes options to the readFile call", async function ({ mock }) {
      const parse = mock.method(parser, "parse");
      const read = mock.method(fs, "readFile", (filePath, fsOptions, callback) => {
        assert.equal(filePath, "/bar/blarg.cson");
        assert.deepEqual(fsOptions, { encoding: "cuneiform" });
        callback(null, "{}");
      });

      const args = await readFile("/bar/blarg.cson", {
        encoding: "cuneiform",
        allowDuplicateKeys: false,
      });
      assert.ok(read.mock.callCount() > 0);
      assert.equal(parse.mock.calls[0].arguments[0], "{}");
      assert.equal(typeof parse.mock.calls[0].arguments[1], "function");
      assert.deepEqual(args, [null, {}]);
    });

    it("passes options to the writeFileSync call", function ({ mock }) {
      const filePath = path.join(temp.mkdirSync("season-options-"), "stuff.cson");
      const write = mock.method(fs, "writeFileSync", (writtenPath, payload, fileOptions) => {
        assert.equal(writtenPath, filePath);
        assert.deepEqual(fileOptions, { mode: 0o755 });
      });

      CSON.writeFileSync(filePath, { data: "yep" }, { mode: 0o755 });
      assert.ok(write.mock.callCount() > 0);
      assert.deepEqual(write.mock.calls[0].arguments[2], { mode: 0o755 });
    });

    it("passes options to the writeFile call", async function ({ mock }) {
      const filePath = path.join(temp.mkdirSync("season-options-"), "stuff.cson");
      const write = mock.method(fs, "writeFile", (writtenPath, payload, fileOptions, callback) => {
        assert.equal(writtenPath, filePath);
        assert.deepEqual(fileOptions, { flag: "x" });
        callback(null);
      });

      const args = await callbackArguments((callback) =>
        CSON.writeFile(filePath, {}, { flag: "x" }, callback),
      );
      assert.equal(write.mock.callCount(), 1);
      assert.deepEqual(args, [null]);
    });
  });
});
