import assert from "node:assert/strict";
import {
  uploadCommitArg,
  writeModeArg,
} from "../src/sync/dropbox-write-mode.js";

const REV = "016634804449cac00000003513f4141";

assert.equal(writeModeArg("add"), "add");
assert.equal(writeModeArg("overwrite"), "overwrite");

// Dropbox models update as a tagged union with a value; a bare "update"
// string is rejected with HTTP 400 on files/upload.
assert.deepEqual(writeModeArg("update", REV), {
  ".tag": "update",
  update: REV,
});
assert.equal(writeModeArg("update", ""), "overwrite");
assert.equal(writeModeArg("update", "  "), "overwrite");

const add = uploadCommitArg("/Apps/Daftar/ledgers/l_1/state.enc", {
  mode: "add",
});
assert.equal(add.mode, "add");
assert.equal(add.strict_conflict, true);
assert.equal(add.autorename, false);
assert.equal(add.mute, true);

const update = uploadCommitArg("/Apps/Daftar/ledgers/l_1/state.enc", {
  mode: "update",
  rev: REV,
});
assert.deepEqual(update.mode, { ".tag": "update", update: REV });
assert.equal("strict_conflict" in update, false);
assert.equal(
  "rev" in update,
  false,
  "rev must live inside mode, not at the top",
);

const addWithoutRev = uploadCommitArg("/p", { mode: "update" });
assert.equal(addWithoutRev.mode, "overwrite");

console.log("ok - Dropbox write modes use the tagged union shape");
