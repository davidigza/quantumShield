// One immutable enrollment per synthetic channel. All values come from the host.
const fields = ['tenant','principal','record','purpose','generation','scope'];
export function bindGrant(fingerprint, grant, enrollment, current) {
  if (typeof fingerprint !== 'string' || fingerprint.length !== 95 ||
      !/^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(fingerprint) ||
      typeof current !== 'function') throw Error('Invalid enrollment');
  const expected = Object.freeze({...enrollment});
  if (fields.some(k => typeof expected[k] !== 'string' || !expected[k].trim()) ||
      expected.scope !== grant.scope) throw Error('Invalid grant binding');
  return peer => {
    if (peer !== fingerprint) return false;
    const live = current(peer);
    return !!live && fields.every(k => live[k] === expected[k]);
  };
}
