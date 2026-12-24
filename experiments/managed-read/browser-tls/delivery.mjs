// Executed in Firefox. The host supplies the fixed synthetic grant.
export async function delivery({grant,checkpoint,expected,kind,installed}) {
  const api = installed ? await import('/dist/managed.js') : await import('/dist/records.js');
  const policy = installed ? await api.initManaged() :
    await (await import('/dist/client.js')).initializePolicy(
      new Uint8Array(await (await fetch('/policy.wasm')).arrayBuffer()));
  const host = api[(kind ?? 'cents')+'Host'](()=>grant);
  let borrowed, valid = false, calls = 0;
  const outcomes = [];
  for (let i=0;i<2;i++) {
    const client = policy.connect(host,checkpoint);
    try {
      outcomes.push(await client.read(bytes => {
        calls++;
        borrowed = bytes;
        if (kind==='bytes') valid = bytes.length===expected.length && bytes.every((v,i)=>v===expected[i]);
        else if (kind==='text') valid = api.decodeText(bytes)===expected;
        else if (kind==='json') valid = JSON.stringify(api.decodeJson(bytes))===expected;
        else valid = JSON.parse(new TextDecoder().decode(bytes)).cents === expected;
      }));
    } finally { client.dispose(); }
  }
  return {outcomes,calls,valid,wiped:borrowed?.every(b=>b===0)};
}
