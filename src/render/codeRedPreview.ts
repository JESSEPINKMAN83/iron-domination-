/** Local A/B diagnostics only; compiled to false in production. */
export const legacyModelPreview = import.meta.env.DEV && typeof location !== 'undefined'
  && new URLSearchParams(location.search).get('model-baseline') === '1';

/** Local visual trial on every map. The comparison links can opt out. */
export const battlefieldPolishPreview = import.meta.env.DEV && typeof location !== 'undefined'
  && new URLSearchParams(location.search).get('battlefield-polish') !== '0'
  && new URLSearchParams(location.search).get('battlefield-baseline') !== '1';
