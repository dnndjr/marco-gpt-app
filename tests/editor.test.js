import test from 'node:test';
import assert from 'node:assert/strict';
import {edit} from '../editor.js';
test('editing refuses an absent media file',async()=>assert.rejects(edit({}),/Invalid/));
