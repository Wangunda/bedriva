import test from 'node:test';
import assert from 'node:assert/strict';
import { getLoginActionState, getRequestActionState } from '../src/utils/screenState';

test('getLoginActionState blocks submit while signing in', () => {
  const state = getLoginActionState({
    loading: true,
    isInternetReachable: true,
    isBackendReachable: true,
  });

  assert.equal(state.disabled, true);
  assert.equal(state.notice, 'Signing you in securely.');
});

test('getLoginActionState surfaces connectivity problems before validation', () => {
  const state = getLoginActionState({
    loading: false,
    isInternetReachable: false,
    isBackendReachable: null,
    validationError: 'Resolve the highlighted fields to continue.',
  });

  assert.equal(state.disabled, true);
  assert.equal(state.notice, 'Connection unavailable. Reconnect before signing in.');
});

test('getRequestActionState blocks submit during route preview refresh', () => {
  const state = getRequestActionState({
    loading: false,
    previewLoading: true,
    isInternetReachable: true,
    isBackendReachable: true,
  });

  assert.equal(state.disabled, true);
  assert.equal(state.notice, 'Refreshing route quote and ETA.');
});

test('getRequestActionState uses validation message when network is healthy', () => {
  const state = getRequestActionState({
    loading: false,
    previewLoading: false,
    isInternetReachable: true,
    isBackendReachable: true,
    validationError: 'Select an available driver before sending the request.',
  });

  assert.equal(state.disabled, true);
  assert.equal(state.notice, 'Select an available driver before sending the request.');
});

test('getRequestActionState unlocks submit when request is ready', () => {
  const state = getRequestActionState({
    loading: false,
    previewLoading: false,
    isInternetReachable: true,
    isBackendReachable: true,
  });

  assert.equal(state.disabled, false);
  assert.equal(state.notice, null);
});
