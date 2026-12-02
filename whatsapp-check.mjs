const version = process.env.WHATSAPP_GRAPH_VERSION;
const account = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
const token = process.env.WHATSAPP_ACCESS_TOKEN;

if (!/^v\d+\.\d+$/.test(version ?? '') || !/^\d+$/.test(account ?? '') || !token) {
  console.error('Set WHATSAPP_GRAPH_VERSION, WHATSAPP_BUSINESS_ACCOUNT_ID, and WHATSAPP_ACCESS_TOKEN privately.');
  process.exit(1);
}

try {
  const url = new URL(`https://graph.facebook.com/${version}/${account}`);
  url.searchParams.set('fields', 'id');
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    console.error(`Meta rejected the account check (HTTP ${response.status}).`);
    process.exitCode = 1;
  } else if ((await response.json()).id !== account) {
    console.error('Meta returned an unexpected account.');
    process.exitCode = 1;
  } else {
    console.log('The token can read the configured WhatsApp Business Account.');
  }
} catch {
  console.error('Could not verify the WhatsApp Business Account.');
  process.exitCode = 1;
}
