// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findQuoteSections, findSection, parseHeading, splitSections } from '../src/core/sections.js';
import { loadSources } from './helpers/repo.js';

const main = splitSections(loadSources('columbus').main);

/**
 * The quotes of "The crossing" (plan §9.2) and the heading each must sit under. M6 moves them
 * into content/columbus/chapters/; this test then reads them from there.
 */
const CROSSING_QUOTES = [
  ['First voyage (1492–1493)', 'Final provisions were secured, and on 6 September the ships departed San Sebastián de La Gomera for what turned out to be a five-week-long westward voyage across the Atlantic.'],
  ['First landing in the Americas', 'After 29 days out of sight of land, on 7 October 1492, the crew spotted "[i]mmense flocks of birds", some of which his sailors trapped … Columbus changed course to follow their flight.'],
  ['First landing in the Americas', 'On 10 October, Columbus quelled a mutiny by sailors who wanted to abandon the search and return to Spain.'],
  ['First landing in the Americas', 'On the next day, they saw several artefacts floating up the sea, which caused them to believe that land was nearby.'],
  ['First landing in the Americas', 'At around 10:00 PM on 11 October, Columbus thought he saw a light "like a little wax candle rising and falling".'],
  ['First landing in the Americas', 'Four hours later, land was sighted by a sailor named Rodrigo de Triana (also known as Juan Rodríguez Bermejo) aboard the Pinta. Triana immediately alerted the rest of the crew with a shout'],
  ['First landing in the Americas', "the ship's captain, Martín Alonso Pinzón, verified the land sighting and alerted Columbus by firing a lombard."],
  ['First landing in the Americas', 'Columbus would later assert that he had first seen land, thus earning the promised annual reward of 10,000 maravedís.'],
];

test('sections: parses wiki-style headings of any level', () => {
  assert.deepEqual(parseHeading('=== First voyage (1492–1493) ==='), { level: 3, title: 'First voyage (1492–1493)' });
  assert.deepEqual(parseHeading('==Ships=='), { level: 2, title: 'Ships' });
  assert.equal(parseHeading('== Unbalanced ==='), null);
  assert.equal(parseHeading('a == b == c'), null);
});

test('sections: splits the lead and nested sections, with CRLF', () => {
  const text = 'Lead.\r\n\r\n== A ==\r\nIn A.\r\n=== B ===\r\nIn B.\r\n== C ==\r\nIn C.';
  const sections = splitSections(text);
  assert.deepEqual(sections.map((s) => [s.title, s.level, s.path.join('/'), s.body]), [
    ['', 1, '', 'Lead.'], ['A', 2, 'A', 'In A.'], ['B', 3, 'A/B', 'In B.'], ['C', 2, 'C', 'In C.'],
  ]);
});

test('sections: finds the main article headings with their paths', () => {
  const landing = findSection(main, 'First landing in the Americas');
  assert.deepEqual(landing?.path, ['History', 'First voyage (1492–1493)', 'First landing in the Americas']);
  assert.equal(findSection(main, 'Trade winds')?.path.join(' / '), 'Background / Navigation plans / Trade winds');
});

test('sections: every quote of "The crossing" sits under the heading it names', () => {
  const problems = CROSSING_QUOTES.flatMap(([heading, quote]) => {
    const found = findQuoteSections(main, quote).map((s) => s.title);
    return found.length === 1 && found[0] === heading ? [] : [`expected "${heading}", found ${JSON.stringify(found)}: ${quote}`];
  });
  assert.deepEqual(problems, []);
});

test('sections: a quote under another heading, or spanning two, is not found there', () => {
  const [briefingHeading, briefing] = CROSSING_QUOTES[0];
  assert.notEqual(briefingHeading, 'First landing in the Americas');
  assert.ok(!findSection(main, 'First landing in the Americas')?.body.includes('Final provisions'));
  assert.deepEqual(findQuoteSections(main, `${briefing} … Columbus quelled a mutiny`), []);
});
