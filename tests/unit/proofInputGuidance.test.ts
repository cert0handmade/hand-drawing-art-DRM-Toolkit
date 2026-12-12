import { describe, expect, it } from 'vitest';
import {
  classifyProofFetchFailure,
  diagnoseProofInput,
} from '../../src/core/verify/proofInputGuidance';

describe('proof input diagnosis', () => {
  it('accepts the formats the verifier actually supports', () => {
    // base64url proof token
    expect(diagnoseProofInput('AXESIA_sOmEtOkEn')).toBeNull();
    // #proof= fragment link
    expect(diagnoseProofInput('https://www.certified-handmade.com/verify#proof=AXESIA')).toBeNull();
    // online proof URL
    expect(diagnoseProofInput('https://www.certified-handmade.com/p/#AXESIA')).toBeNull();
    // portable bundle JSON
    expect(diagnoseProofInput('{"format":"certified-handmade-proof-bundle"}')).toBeNull();
    // CID
    expect(diagnoseProofInput('bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy')).toBeNull();
  });

  it('explains an empty or whitespace-broken paste', () => {
    expect(diagnoseProofInput('   ')?.kind).toBe('empty');
    expect(diagnoseProofInput('ABC 123')?.kind).toBe('whitespace');
  });

  it('recognises a remote image/file URL and names the fix', () => {
    expect(diagnoseProofInput('https://example.com/art/final.png')?.kind).toBe('remote-image-url');
    expect(diagnoseProofInput('https://example.com/a.clip?v=2')?.kind).toBe('remote-image-url');
  });

  it('recognises a plain web page URL', () => {
    expect(diagnoseProofInput('https://example.com/gallery/123')?.kind).toBe('remote-page-url');
  });

  it('recognises an artwork hash pasted instead of a proof', () => {
    const issue = diagnoseProofInput('a'.repeat(64));
    expect(issue?.kind).toBe('artwork-hash');
  });

  it('rejects absurdly long input before it reaches the worker', () => {
    expect(diagnoseProofInput('A'.repeat(9000))?.kind).toBe('too-long');
  });
});

describe('proof fetch failure classification', () => {
  it('reports offline first, even if the message says something else', () => {
    const result = classifyProofFetchFailure(new Error('whatever'), { online: false });
    expect(result.kind).toBe('offline');
  });

  it('separates conflicting publications from a plain miss', () => {
    expect(
      classifyProofFetchFailure(
        new Error('Multiple conflicting proofs are published under this lookup. Refusing to choose one'),
      ).kind,
    ).toBe('conflicting');

    expect(
      classifyProofFetchFailure(new Error('Online proof unavailable or unreadable. Please try again later.'))
        .kind,
    ).toBe('not-found');
  });

  it('flags undecryptable events as their own case', () => {
    expect(
      classifyProofFetchFailure(
        new Error('Online proof events were found under this lookup but none could be decrypted.'),
      ).kind,
    ).toBe('undecryptable');
  });

  it('detects browser-level network failures', () => {
    expect(classifyProofFetchFailure(new TypeError('Failed to fetch')).kind).toBe('network');
  });

  it('keeps the original message for unknown errors', () => {
    const result = classifyProofFetchFailure(new Error('boom'));
    expect(result.kind).toBe('unknown');
    expect(result.message).toBe('boom');
  });
});
