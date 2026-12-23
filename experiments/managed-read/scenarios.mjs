// The host in these cross-engine policy checks is entirely synthetic.
export async function scenarios({connect}) {
  const scope = '0123456789abcdef0123456789abcdef';
  const other = '1123456789abcdef0123456789abcdef';
  const max = (1n << 64n) - 1n;
  const grant = {scope,sequence:1n,revision:1n};
  function expect(condition,step) { if (!condition) throw Error(step); }
  let calls = 0, deliveries = 0;
  let current = grant;
  const consume = bytes => { deliveries++; expect(bytes[0] === 7,'payload'); };
  let borrowed;
  const host = {
    current: () => current,
    async receive(g) {
      calls++;
      borrowed = Uint8Array.of(7);
      return {...g,bytes:borrowed};
    }
  };
  const options = {profile:'managed-online',scope,lastSequence:0n,minimumRevision:1n};
  for (const change of [{profile:undefined},{profile:'device-offline'},{profile:'rsa'},
    {minimumRevision:0n},{minimumRevision:undefined},{minimumRevision:max+1n},{lastSequence:-1n}]) {
    let rejected = false;
    try { connect(host,{...options,...change}); } catch { rejected = true; }
    expect(rejected && calls === 0,'invalid session configuration');
  }
  const session = connect(host,options);
  expect(await session.read(consume),'valid');
  expect(borrowed[0] === 0,'cleanup');
  expect(!await session.read(consume) && calls === 1,'replay');
  current = {...grant,sequence:2n,revision:max};
  expect(await session.read(consume),'full revision');
  current = {...grant,sequence:3n};
  expect(!await session.read(consume) && calls === 2,'rollback');
  session.dispose();
  expect(!await session.read(consume),'disposed');
  const resumed = connect(host,{...options,lastSequence:2n,minimumRevision:max});
  expect(!await resumed.read(consume) && calls === 2,'rollback after restart');
  current = {...grant,sequence:2n,revision:max};
  expect(!await resumed.read(consume) && calls === 2,'replay after restart');
  resumed.dispose();
  current = null;
  const denied = connect(host,options);
  expect(!await denied.read(consume) && calls === 2,'missing grant');
  denied.dispose();
  for (const change of [{scope:other},{sequence:2n},{revision:2n},{sequence:max+2n},
      {bytes:new Uint8Array(0)}, {bytes:new Uint8Array(1048577)}]) {
    current = grant;
    const client = connect({...host, async receive(g) {
      borrowed = Uint8Array.of(7);
      return {...g,bytes:borrowed,...change};
    }},options);
    expect(!await client.read(consume),'modified response');
    if (!change.bytes) expect(borrowed[0] === 0,'rejected cleanup');
    client.dispose();
  }
  for (const event of ['revoke','dispose','timeout','outage']) {
    current = grant;
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const data = Uint8Array.of(7);
    const client = connect({...host,async receive(g) {
      if (event === 'outage') throw Error('private');
      await wait;
      return {...g,bytes:data};
    }},options,event === 'timeout' ? 10 : 2000);
    const pending = client.read(consume);
    expect(!await client.read(consume),'concurrent');
    if (event === 'revoke') current = null;
    if (event === 'dispose') client.dispose();
    if (event === 'revoke') release();
    expect(!await pending,event);
    release();
    await new Promise(resolve => setTimeout(resolve,0));
    if (event !== 'outage') expect(data[0] === 0,'late cleanup');
    client.dispose();
  }
  expect(deliveries === 2,'unauthorized delivery');

  let dispatches = 0;
  const slow = connect({
    current() {
      const start = performance.now();
      while (performance.now() - start < 15) { /* simulate synchronous delay */ }
      return grant;
    },
    async receive(g) { dispatches++; return {...g,bytes:Uint8Array.of(7)}; }
  },options,3);
  expect(!await slow.read(consume) && dispatches === 0,'expired before dispatch');
  slow.dispose();

  for (const action of ['return','throw','dispose']) {
    const pool = Uint8Array.of(11,7,22);
    const view = pool.subarray(1,2);
    Object.defineProperty(view,'length',{value:999});
    const client = connect({current:()=>grant, async receive(g) {
      return {...g,bytes:view};
    }},options);
    let received, isolated = false;
    const result = await client.read(bytes => {
      received = bytes;
      isolated = bytes.buffer.byteLength === 1 && bytes.length === 1 &&
        bytes[0] === 7 && bytes.byteOffset === 0 && pool[1] === 0;
      if (action === 'dispose') client.dispose();
      if (action === 'throw') throw Error('synthetic consumer failure');
    });
    expect(isolated && received[0] === 0 && pool[0] === 11 && pool[2] === 22,'isolated cleanup');
    expect(result === (action !== 'throw'),'callback completion');
    client.dispose();
  }
}
